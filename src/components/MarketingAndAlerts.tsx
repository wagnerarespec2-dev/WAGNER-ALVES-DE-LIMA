import React from 'react';
import { 
  Megaphone, 
  Send, 
  AlertTriangle, 
  Clock, 
  CheckCircle,
  TrendingDown
} from 'lucide-react';
import { Client, Equipment, OrderOfService, FinancialRecord } from '../types';

interface MarketingAndAlertsProps {
  clients: Client[];
  equipments: Equipment[];
  orders: OrderOfService[];
  finances: FinancialRecord[];
  referenceDate?: string;
}

export default function MarketingAndAlerts({
  clients,
  equipments,
  orders,
  finances,
  referenceDate
}: MarketingAndAlertsProps) {
  // Calculations based on 2026-06-14 (TODAY)
  const TODAY_DATE = new Date(referenceDate || '2026-06-14');

  // 1. Detect equipment over 6 months without maintenance
  const maintenanceOverdues = equipments.filter(eq => {
    const months = (TODAY_DATE.getTime() - new Date(eq.lastMaintenance).getTime()) / (1000 * 60 * 60 * 24 * 30);
    return months >= 6;
  });

  // 2. Client inactive: No orders in the last 4 months
  const inactiveClients = clients.filter(c => {
    const clientOs = orders.filter(os => os.clientId === c.id);
    if (clientOs.length === 0) return true; // Never ordered yet
    
    // Check most recent
    const latestOSDate = new Date(Math.max(...clientOs.map(o => new Date(o.dateCreated).getTime())));
    const diffMonths = (TODAY_DATE.getTime() - latestOSDate.getTime()) / (1000 * 60 * 60 * 24 * 30);
    return diffMonths >= 3; // 3 months or more inactive
  });

  // 3. Financial alert: Monthly expenses are > 45% of monthly revenues
  const revThisMonth = finances.filter(f => f.type === 'receita' && f.date.startsWith('2026-06')).reduce((sum, f) => sum + f.amount, 0);
  const expThisMonth = finances.filter(f => f.type === 'despesa' && f.date.startsWith('2026-06')).reduce((sum, f) => sum + f.amount, 0);
  const expenseRatio = revThisMonth > 0 ? (expThisMonth / revThisMonth) * 100 : 0;
  const isHighExpenseAlert = expenseRatio > 40;

  // Formatting WhatsApp campaign drafts
  const handleSendCampaign = (client: Client, eqType: string, months: number) => {
    const draft = `Olá ${client.name}! \n\nFaz cerca de *${months} meses* que realizamos a higienização preventiva no seu *${eqType}*.\n\nPara garantir o ar puro para sua saúde e evitar aumento na conta de luz, já está na hora da nova manutenção técnica preventiva!\n\nPodemos agendar para esta semana? Me informe o melhor dia. Obrigado! \n- Wagner, Assistência LifeOS Pro`;
    const shareUrl = `https://wa.me/${client.whatsapp || client.phone.replace(/\D/g, '')}?text=${encodeURIComponent(draft)}`;
    window.open(shareUrl, '_blank');
  };

  const handleSendReactivationCampaign = (client: Client) => {
    const draft = `Olá ${client.name}! Tudo bem?\n\nPassando para saber se seus sistemas de refrigeração e climatização estão funcionando perfeitamente. Estamos com uma promoção especial de checkup preventivo para clientes fidelizados neste mês por apenas *R$ 150,05*!\n\nCaso queira garantir o agendamento, responda essa mensagem.\n- Wagner, LifeOS Pro`;
    const shareUrl = `https://wa.me/${client.whatsapp || client.phone.replace(/\D/g, '')}?text=${encodeURIComponent(draft)}`;
    window.open(shareUrl, '_blank');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* 1. Intelligent Warning Hub */}
      <div className="bg-slate-900 rounded-2xl p-5 border border-slate-800 space-y-4">
        <h3 className="font-extrabold text-slate-200 text-sm flex items-center gap-2 border-b border-slate-850 pb-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-500" />
          <span>Hub de Alertas Administrativos</span>
        </h3>

        <div className="space-y-3.5">
          {/* Expense Alert */}
          {isHighExpenseAlert && (
            <div className="p-3.5 bg-red-500/5 text-red-205 rounded-xl border border-red-500/10 flex items-start gap-2.5 text-xs">
              <TrendingDown className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold text-red-300">Alerta Financeiro: Despesas Elevadas</p>
                <p className="text-slate-400 leading-normal font-light">Suas despesas representam <strong className="text-red-400">{expenseRatio.toFixed(0)}%</strong> do seu faturamento mensal acumulado (Limite recomendado: 40%). Analise despesas com peças.</p>
              </div>
            </div>
          )}

          {/* Overdue Maintenance Preventives */}
          {maintenanceOverdues.length > 0 && (
            <div className="p-3.5 bg-amber-500/5 text-amber-205 rounded-xl border border-amber-500/10 flex items-start gap-2.5 text-xs">
              <Clock className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold text-amber-400">Equipamentos Críticos Sem Manutenção</p>
                <p className="text-slate-400 leading-normal font-light">Você possui <strong className="text-amber-400">{maintenanceOverdues.length} equipamentos</strong> que ultrapassaram a data limite ideal de preventiva de 6 meses. Risco de fadiga técnica alto.</p>
              </div>
            </div>
          )}

          {/* Inactives Warn */}
          {inactiveClients.length > 0 && (
            <div className="p-3.5 bg-indigo-500/5 text-slate-300 rounded-xl border border-indigo-500/10 flex items-start gap-2.5 text-xs">
              <TrendingDown className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold text-slate-200">Queda Potencial: Clientes Inativos</p>
                <p className="text-slate-400 leading-normal font-light">Identificamos <strong className="text-indigo-400">{inactiveClients.length} clientes inativos</strong> há mais de 3 meses. Sem faturamento registrado recentemente.</p>
              </div>
            </div>
          )}

          {/* Positive feedback if all is clear */}
          {!isHighExpenseAlert && maintenanceOverdues.length === 0 && inactiveClients.length === 0 && (
            <div className="py-8 text-center text-slate-550 space-y-1.5 text-xs">
              <CheckCircle className="w-7 h-7 text-emerald-500 mx-auto" />
              <p className="font-bold text-slate-350">Nenhum Alerta Administrativo Pendente</p>
              <p className="text-slate-500 font-light">O fluxo de caixa operacional e as preventivas estão sadios.</p>
            </div>
          )}
        </div>
      </div>

      {/* 2. Automated Marketing Campaigns */}
      <div className="bg-slate-900 rounded-2xl p-5 border border-slate-800 space-y-4">
        <h3 className="font-extrabold text-slate-200 text-sm flex items-center gap-2 border-b border-slate-850 pb-2.5">
          <Megaphone className="w-4 h-4 text-amber-500 animate-pulse" />
          <span>Campanhas Inteligentes de Marketing</span>
        </h3>

        <div className="divide-y divide-slate-850">
          {/* Campaign A: Preventive alerts */}
          <div className="py-3.5 space-y-2">
            <div>
              <span className="text-[9px] font-bold bg-amber-500/10 text-amber-400 py-0.5 px-2 rounded-full uppercase border border-amber-500/10">Prevenção</span>
              <h4 className="font-bold text-slate-200 text-xs mt-1.5">Lembrete de Manutenção Técnica (6 meses vencido)</h4>
              <p className="text-[11px] text-slate-500 font-light mt-0.5">Aviso focado em lembrar clientes com aparelhos em risco de contaminação ou quebra.</p>
            </div>

            <div className="space-y-2 mt-2">
              {maintenanceOverdues.map(eq => {
                const matchedClient = clients.find(c => c.id === eq.clientId);
                if (!matchedClient) return null;
                const months = Math.floor((TODAY_DATE.getTime() - new Date(eq.lastMaintenance).getTime()) / (1000 * 60 * 60 * 24 * 30));
                return (
                  <div key={eq.id} className="p-2.5 bg-slate-950 border border-slate-850 rounded-xl flex items-center justify-between text-xs font-semibold text-slate-300 hover:border-amber-500/40 transition-all">
                    <div>
                      <p className="text-slate-200 truncate text-[11px] font-bold">{matchedClient.name}</p>
                      <p className="text-[9px] text-slate-500 font-normal leading-normal">{eq.type} ({months} meses sem higienização)</p>
                    </div>
                    <button
                      onClick={() => handleSendCampaign(matchedClient, eq.type, months)}
                      className="p-1.5 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/25 border border-emerald-500/10 rounded-lg shrink-0 flex items-center gap-1 text-[10px] uppercase font-bold cursor-pointer"
                      title="Disparar Campanha Celular"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Campanha</span>
                    </button>
                  </div>
                );
              })}
              {maintenanceOverdues.length === 0 && (
                <p className="text-slate-500 italic text-[11px] pl-2 border-l border-slate-800 bg-slate-950/40 p-2 rounded-md">Todos os clientes encontram-se com higienização em dia.</p>
              )}
            </div>
          </div>

          {/* Campaign B: Reactivations */}
          <div className="py-3.5 space-y-2">
            <div>
              <span className="text-[9px] font-bold bg-indigo-500/10 text-indigo-400 py-0.5 px-2 rounded-full uppercase border border-indigo-500/10">Reativação</span>
              <h4 className="font-bold text-slate-200 text-xs mt-1.5">Campanha de Fidelização (Inativos há 3+ meses)</h4>
              <p className="text-[11px] text-slate-500 font-light mt-0.5">Disparar promoção de checkup técnico programático por valor fixado promocional.</p>
            </div>

            <div className="space-y-2 mt-2">
              {inactiveClients.map(c => (
                <div key={c.id} className="p-2.5 bg-slate-950 border border-slate-850 rounded-xl flex items-center justify-between text-xs font-semibold text-slate-300 hover:border-amber-500/40 transition-all">
                  <div>
                    <p className="text-slate-100 truncate text-[11px] font-bold">{c.name}</p>
                    <p className="text-[9px] text-slate-550 font-normal uppercase leading-normal">Sem serviços recentes</p>
                  </div>
                  <button
                    onClick={() => handleSendReactivationCampaign(c)}
                    className="p-1.5 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/25 border border-emerald-500/10 rounded-lg shrink-0 flex items-center gap-1 text-[10px] uppercase font-bold cursor-pointer"
                    title="Disparar Lembrete"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Lembrete</span>
                  </button>
                </div>
              ))}
              {inactiveClients.length === 0 && (
                <p className="text-slate-500 italic text-[11px] pl-2 border-l border-slate-800 bg-slate-950/40 p-2 rounded-md">Todos os clientes encontram-se ativos em faturamentos.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { 
  DollarSign, 
  Calendar, 
  Users, 
  ClipboardCheck, 
  TrendingUp, 
  FileText, 
  AlertTriangle, 
  Sparkles, 
  RefreshCw,
  Clock,
  ChevronRight,
  Lightbulb,
  Wrench,
  MessageSquare
} from 'lucide-react';
import { Client, Equipment, Appointment, OrderOfService, FinancialRecord, BusinessUnit, InventoryItem } from '../types';

interface DashboardViewProps {
  clients: Client[];
  equipments: Equipment[];
  appointments: Appointment[];
  orders: OrderOfService[];
  finances: FinancialRecord[];
  inventory?: InventoryItem[];
  businessUnits?: BusinessUnit[];
  selectedBusinessUnitId?: string;
  onSelectBusinessUnit?: (id: string) => void;
  onNavigateToTab: (tabId: string) => void;
  referenceDate?: string;
}

export default function DashboardView({
  clients,
  equipments,
  appointments,
  orders,
  finances,
  inventory = [],
  businessUnits,
  selectedBusinessUnitId,
  onSelectBusinessUnit,
  onNavigateToTab,
  referenceDate
}: DashboardViewProps) {
  const [summaryText, setSummaryText] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [dailyTip, setDailyTip] = useState<{ tip: string; category: string; offline?: boolean } | null>(null);
  const [isGeneratingTip, setIsGeneratingTip] = useState<boolean>(false);

  // Filter values based on today's target date: 2026-06-14
  const TODAY_STR = referenceDate || '2026-06-14';

  const criticalItems = (inventory || []).filter(item => {
    if (selectedBusinessUnitId && selectedBusinessUnitId !== 'all') {
      if (item.businessUnitId && item.businessUnitId !== selectedBusinessUnitId) {
        return false;
      }
    }
    return item.quantity < item.minQuantity;
  });

  const activeBU = businessUnits?.find(bu => bu.id === selectedBusinessUnitId);
  const selectedUnitName = activeBU ? activeBU.name : "Todas as Unidades (Consolidado)";

  // Metrics Calculations
  const todayRevenue = finances
    .filter(f => f.type === 'receita' && f.date === TODAY_STR)
    .reduce((sum, f) => sum + f.amount, 0);

  const monthRevenue = finances
    .filter(f => f.type === 'receita' && f.date.startsWith(TODAY_STR.substring(0, 7)))
    .reduce((sum, f) => sum + f.amount, 0);

  const servicesCompleted = orders.filter(o => o.status === 'Concluído').length;
  
  const activeClientsCount = clients.length;
  
  const pendingOSCount = orders.filter(o => o.status !== 'Concluído' && o.status !== 'Cancelado').length;
  
  const todayAppointments = appointments.filter(a => a.date === TODAY_STR);

  // Overdue payment alert logic: pending payment (not Paid or Cancelled) and more than 5 days overdue relative to TODAY_STR
  const overduePaymentOrders = orders.filter(os => {
    if (os.status === 'Cancelado' || os.paymentStatus === 'Pago' || os.paymentStatus === 'Cancelado') {
      return false;
    }
    const createdDate = new Date(os.dateCreated);
    const refDate = new Date(TODAY_STR);
    const diffTime = refDate.getTime() - createdDate.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    return diffDays > 5;
  });

  // Upcoming preventative revisions (within 30 days or overdue)
  const upcomingRevisions = equipments.filter(eq => {
    if (selectedBusinessUnitId && selectedBusinessUnitId !== 'all') {
      if (eq.businessUnitId && eq.businessUnitId !== selectedBusinessUnitId) {
        return false;
      }
    }
    if (!eq.nextMaintenance) return false;
    
    const nextDate = new Date(eq.nextMaintenance);
    const refDate = new Date(TODAY_STR);
    const diffTime = nextDate.getTime() - refDate.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    // Within 30 days (both future up to 30 days, or already overdue/today)
    return diffDays <= 30;
  }).map(eq => {
    const nextDate = new Date(eq.nextMaintenance);
    const refDate = new Date(TODAY_STR);
    const diffTime = nextDate.getTime() - refDate.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    const client = clients.find(c => c.id === eq.clientId);
    return {
      ...eq,
      diffDays,
      clientPhone: client?.whatsapp || client?.phone.replace(/\D/g, '') || '',
      clientName: client ? client.name : (eq.clientName || 'Cliente')
    };
  }).sort((a, b) => a.diffDays - b.diffDays);

  // Generate automated AI summary
  const generateAISummary = async (force: boolean = false) => {
    const cacheKey = 'lifeos_briefing_' + (selectedBusinessUnitId || 'all');
    
    // Check if we already have a cached briefing on the current state to prevent repetitive calls
    if (!force) {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        setSummaryText(cached);
        return;
      }
    }

    setIsGenerating(true);
    try {
      const response = await fetch('/api/summary', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          state: { clients, equipments, appointments, orders, finances }
        })
      });

      if (!response.ok) {
        throw new Error('Erro do servidor');
      }

      const data = await response.json();
      setSummaryText(data.summary);
      localStorage.setItem(cacheKey, data.summary);
    } catch (e) {
      // Local highly formatted fallback summary
      const overdueMaintenances = equipments.filter(eq => {
        const diffMonths = (new Date(TODAY_STR).getTime() - new Date(eq.lastMaintenance).getTime()) / (1000 * 60 * 60 * 24 * 30);
        return diffMonths >= 6;
      });

      const fallbackText = `### 🤖 Bom dia, Wagner!
*(Modo simplificado ativo. Ative sua chave nos Segredos para IA avançada)*

Aqui está o diagnóstico do seu negócio hoje:
* **Agenda de Hoje:** Você tem **${todayAppointments.length} agendamento(s)** marcado(s) para hoje. Seu faturamento potencial é de **R$ ${todayAppointments.reduce((sum, a) => sum + a.valueEstimated, 0).toFixed(2)}**.
* **Manutenções Críticas:** Identificamos **${overdueMaintenances.length} equipamento(s)** sem preventiva há mais de 6 meses. O aparelho de **${overdueMaintenances[0]?.clientName || 'João Silva'}** está atrasado.
* **Saúde Financeira:** Este mês você faturou **R$ ${monthRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}** com despesas de **R$ ${finances.filter(f => f.type === 'despesa').reduce((sum, f) => sum + f.amount, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}**.`;

      setSummaryText(fallbackText);
      localStorage.setItem(cacheKey, fallbackText);
    } finally {
      setIsGenerating(false);
    }
  };

  const generateDailyTip = async (force: boolean = false) => {
    const cacheKey = 'lifeos_tip_' + (selectedBusinessUnitId || 'all');
    if (!force) {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        try {
          setDailyTip(JSON.parse(cached));
          return;
        } catch (e) {}
      }
    }
    setIsGeneratingTip(true);
    try {
      const response = await fetch('/api/daily-tip', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          state: { clients, equipments, appointments, orders, finances }
        })
      });
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          const tipObj = {
            tip: data.tip,
            category: data.category,
            offline: data.offline
          };
          setDailyTip(tipObj);
          localStorage.setItem(cacheKey, JSON.stringify(tipObj));
        }
      }
    } catch (e) {
      console.error('Erro ao buscar dica do dia:', e);
    } finally {
      setIsGeneratingTip(false);
    }
  };

  useEffect(() => {
    const cacheKeySummary = 'lifeos_briefing_' + (selectedBusinessUnitId || 'all');
    const cacheKeyTip = 'lifeos_tip_' + (selectedBusinessUnitId || 'all');

    const cachedSummary = localStorage.getItem(cacheKeySummary);
    const cachedTip = localStorage.getItem(cacheKeyTip);

    if (cachedSummary) {
      setSummaryText(cachedSummary);
    } else {
      generateAISummary(false);
    }

    if (cachedTip) {
      try {
        setDailyTip(JSON.parse(cachedTip));
      } catch (err) {
        setDailyTip(null);
        generateDailyTip(false);
      }
    } else {
      generateDailyTip(false);
    }
  }, [selectedBusinessUnitId]);

  return (
    <div className="space-y-6">
      {/* Unit / Branch Selection Quick Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-900 p-4 rounded-3xl border border-slate-850 no-print">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-100">Unidade em Exibição</p>
            <p className="text-[10px] text-slate-500 font-medium">Filtrando dados e faturamentos em tempo real</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => onSelectBusinessUnit?.('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              selectedBusinessUnitId === 'all'
                ? 'bg-amber-500 text-slate-950 shadow-[0_0_12px_rgba(245,158,11,0.2)]'
                : 'bg-slate-950 text-slate-400 hover:text-white hover:bg-slate-850'
            }`}
          >
            Consolidado (Todas)
          </button>
          {businessUnits?.map((bu) => {
            const isSelected = selectedBusinessUnitId === bu.id;
            return (
              <button
                key={bu.id}
                onClick={() => onSelectBusinessUnit?.(bu.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                  isSelected
                    ? bu.accentColor === 'blue'
                      ? 'bg-blue-500 text-slate-950 border-blue-500 shadow-[0_0_12px_rgba(59,130,246,0.2)]'
                      : 'bg-amber-500 text-slate-950 border-amber-500 shadow-[0_0_12px_rgba(245,158,11,0.2)]'
                    : 'bg-slate-950 text-slate-400 border-slate-850/80 hover:text-white'
                }`}
              >
                <span>{bu.name}</span>
                <span className="text-[9px] opacity-75 block sm:inline sm:ml-1.5 font-mono">{bu.cnpj}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Prime Header Card */}
      <div className="bg-slate-900 text-white rounded-3xl p-6 border border-slate-800 relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-44 h-44 bg-amber-500/10 blur-[80px]"></div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div>
            <span className="text-xs font-semibold tracking-wider text-amber-500 uppercase bg-amber-500/10 px-3 py-1 rounded-full">Painel Operacional</span>
            <h1 className="text-2xl sm:text-3xl font-extrabold mt-1 tracking-tight">Bom dia, Wagner 👋</h1>
            <p className="text-sm text-slate-400 font-light mt-1">
              Visualização de controle operacional em: <strong className="text-amber-500 font-bold">{selectedUnitName}</strong>
            </p>
          </div>
          <div className="bg-slate-950/80 rounded-xl py-2 px-4 border border-slate-800 shrink-0 self-start sm:self-center">
            <div className="flex items-center gap-2 text-xs text-amber-500">
              <Clock className="w-3.5 h-3.5" />
              <span>Sincronizado</span>
            </div>
            <p className="font-mono text-sm font-semibold mt-1.5 text-slate-200">14 Jun 2026 • Dom</p>
          </div>
        </div>
      </div>

      {/* AI Automatic Summary Briefing & Dica do Dia Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: AI Automatic Summary Briefing (col-span-2) */}
        <div className="lg:col-span-2 bg-slate-900 rounded-3xl p-6 border border-amber-500/20 relative overflow-hidden flex flex-col justify-between">
          <div className="absolute -right-10 -top-10 w-40 h-40 bg-amber-500/10 blur-[80px]"></div>
          <div>
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4 relative z-10">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-amber-500/10 text-amber-500 rounded-lg shrink-0">
                  <Sparkles className="w-4 h-4 text-amber-500 animate-pulse" />
                </div>
                <div>
                  <h2 className="font-bold text-white text-sm">LifeOS IA Assistant</h2>
                  <p className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold mt-0.5">Resumos diários e recomendações inteligentes</p>
                </div>
              </div>
              <button 
                onClick={() => generateAISummary(true)}
                className="flex items-center gap-1.5 text-xs font-bold text-amber-500 hover:text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 px-3 py-1.5 rounded-xl transition-all"
                disabled={isGenerating}
              >
                <RefreshCw className={`w-3 h-3 ${isGenerating ? 'animate-spin' : ''}`} />
                <span>Atualizar</span>
              </button>
            </div>

            <div className="relative z-10">
              {isGenerating ? (
                <div className="py-4 space-y-2">
                  <div className="h-4 bg-slate-800 rounded-sm w-[40%] animate-pulse" />
                  <div className="h-4 bg-slate-800 rounded-sm w-[90%] animate-pulse" />
                  <div className="h-4 bg-slate-800 rounded-sm w-[80%] animate-pulse" />
                  <div className="h-4 bg-slate-800 rounded-sm w-[50%] animate-pulse" />
                </div>
              ) : (
                <div className="text-sm text-slate-300 leading-relaxed space-y-1.5 prose max-w-none">
                  {summaryText.split('\n').map((line, i) => {
                    // Simple parser for Markdown bullets
                    if (line.startsWith('* ') || line.startsWith('- ')) {
                      const text = line.replace(/^\* |^- /, '');
                      return (
                        <li key={i} className="list-disc ml-5 pl-1 text-slate-300 my-1">
                          {parseBold(text)}
                        </li>
                      );
                    }
                    if (line.startsWith('### ')) {
                      return <h4 key={i} className="font-bold text-white text-sm mt-3 mb-2">{line.replace('### ', '')}</h4>;
                    }
                    if (line.trim() === '') return <div key={i} className="h-2" />;
                    return <p key={i} className="text-slate-300">{parseBold(line)}</p>;
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Dica do Dia (col-span-1) */}
        <div className="lg:col-span-1 bg-slate-900 rounded-3xl p-6 border border-amber-500/20 relative overflow-hidden flex flex-col justify-between">
          <div className="absolute -right-10 -top-10 w-40 h-40 bg-amber-500/5 blur-[80px]"></div>
          <div>
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4 relative z-10">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-amber-500/10 text-amber-500 rounded-lg shrink-0">
                  <Lightbulb className="w-4 h-4 text-amber-500 animate-pulse" />
                </div>
                <div>
                  <h2 className="font-bold text-white text-sm font-sans">Dica do Dia</h2>
                  <p className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold mt-0.5">Sugestão de melhoria por IA</p>
                </div>
              </div>
              <button 
                onClick={() => generateDailyTip(true)}
                className="flex items-center gap-1.5 text-[10px] font-bold text-amber-500 hover:text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 px-2 py-1 rounded-lg transition-all"
                disabled={isGeneratingTip}
              >
                <RefreshCw className={`w-2.5 h-2.5 ${isGeneratingTip ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <div className="relative z-10 space-y-4">
              {isGeneratingTip ? (
                <div className="py-4 space-y-2">
                  <div className="h-4 bg-slate-800 rounded-sm w-[80%] animate-pulse" />
                  <div className="h-4 bg-slate-800 rounded-sm w-[90%] animate-pulse" />
                  <div className="h-4 bg-slate-800 rounded-sm w-[60%] animate-pulse" />
                </div>
              ) : dailyTip ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    {dailyTip.category === 'comercial' && (
                      <span className="text-[10px] font-bold tracking-wider text-amber-500 bg-amber-500/10 px-2.5 py-0.5 rounded-full uppercase">Comercial</span>
                    )}
                    {dailyTip.category === 'financeiro' && (
                      <span className="text-[10px] font-bold tracking-wider text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full uppercase">Financeiro</span>
                    )}
                    {dailyTip.category === 'operação' && (
                      <span className="text-[10px] font-bold tracking-wider text-blue-400 bg-blue-500/10 px-2.5 py-0.5 rounded-full uppercase">Operação</span>
                    )}
                    {dailyTip.category === 'relacionamento' && (
                      <span className="text-[10px] font-bold tracking-wider text-fuchsia-400 bg-fuchsia-500/10 px-2.5 py-0.5 rounded-full uppercase">Relacionamento</span>
                    )}
                    {dailyTip.offline && (
                      <span className="text-[9px] font-medium text-slate-500 border border-slate-800 px-1.5 py-0.5 rounded">Offline</span>
                    )}
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed font-medium">
                    {parseBold(dailyTip.tip)}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate-500">Nenhuma dica disponível no momento. Clique para atualizar.</p>
              )}
            </div>
          </div>

          {!isGeneratingTip && dailyTip && (
            <div className="mt-6 relative z-10">
              {dailyTip.category === 'comercial' && (
                <button
                  onClick={() => onNavigateToTab('clients')}
                  className="w-full flex items-center justify-center gap-1.5 text-xs font-bold bg-amber-500 text-slate-950 hover:bg-amber-400 py-2.5 px-4 rounded-xl transition-all cursor-pointer"
                >
                  <span>Ver Meus Clientes</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
              {dailyTip.category === 'financeiro' && (
                <button
                  onClick={() => onNavigateToTab('finance')}
                  className="w-full flex items-center justify-center gap-1.5 text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 py-2.5 px-4 rounded-xl transition-all cursor-pointer"
                >
                  <span>Abrir Painel Financeiro</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
              {dailyTip.category === 'operação' && (
                <button
                  onClick={() => onNavigateToTab('equipments')}
                  className="w-full flex items-center justify-center gap-1.5 text-xs font-bold bg-blue-500 text-slate-950 hover:bg-blue-400 py-2.5 px-4 rounded-xl transition-all cursor-pointer"
                >
                  <span>Ver Equipamentos</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
              {dailyTip.category === 'relacionamento' && (
                <button
                  onClick={() => onNavigateToTab('clients')}
                  className="w-full flex items-center justify-center gap-1.5 text-xs font-bold bg-fuchsia-500 text-slate-950 hover:bg-fuchsia-400 py-2.5 px-4 rounded-xl transition-all cursor-pointer"
                >
                  <span>Engajar Relacionamento</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Overdue Payment Alert Component */}
      {overduePaymentOrders.length > 0 && (
        <div className="bg-slate-900 rounded-3xl p-6 border border-rose-500/20 relative overflow-hidden">
          <div className="absolute -right-10 -top-10 w-40 h-40 bg-rose-500/5 blur-[80px]"></div>
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4 mb-4 relative z-10">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-rose-500/10 text-rose-400 rounded-xl shrink-0 animate-pulse">
                <AlertTriangle className="w-5 h-5 text-rose-400" />
              </div>
              <div>
                <h3 className="font-bold text-white text-sm">Contas a Receber em Atraso Crítico</h3>
                <p className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold mt-0.5">
                  {overduePaymentOrders.length} {overduePaymentOrders.length === 1 ? 'ordem de serviço pendente' : 'ordens de serviço pendentes'} de faturamento há mais de 5 dias
                </p>
              </div>
            </div>
            
            <button
              onClick={() => onNavigateToTab('os')}
              className="flex items-center gap-1.5 text-xs font-bold text-rose-400 hover:text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 px-3.5 py-1.5 rounded-xl transition-all self-start sm:self-center cursor-pointer"
            >
              <span>Gerenciar Cobranças</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3 relative z-10">
            {overduePaymentOrders.map(os => {
              const createdDate = new Date(os.dateCreated);
              const refDate = new Date(TODAY_STR);
              const diffTime = refDate.getTime() - createdDate.getTime();
              const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

              return (
                <div 
                  key={os.id} 
                  className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-slate-950/60 rounded-2xl border border-slate-850 hover:border-rose-500/10 transition gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-[10px] font-bold bg-rose-500/10 text-rose-400 py-0.5 px-2 rounded-md">
                        {os.osNumber}
                      </span>
                      <span className="text-slate-300 font-semibold text-xs sm:text-sm">
                        {os.clientName || 'Cliente sem nome'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 line-clamp-1">{os.service}</p>
                    <div className="flex items-center gap-3 text-[10px] text-slate-500">
                      <span>Criada em: {os.dateCreated.split('-').reverse().join('/')}</span>
                      <span className="flex items-center gap-1 text-rose-400 font-medium">
                        <Clock className="w-3 h-3" />
                        Atrasada há {diffDays} dias
                      </span>
                    </div>
                  </div>
                  
                  <div className="text-left sm:text-right shrink-0 flex sm:flex-col justify-between sm:justify-center items-center sm:items-end gap-2 border-t sm:border-t-0 border-slate-850 pt-2 sm:pt-0">
                    <span className="text-[10px] font-bold text-slate-450 uppercase sm:hidden">Valor Pendente</span>
                    <div>
                      <p className="font-mono font-black text-rose-400 text-sm sm:text-base">
                        R$ {os.totalValue.toFixed(2)}
                      </p>
                      <span className="hidden sm:inline-block text-[9px] font-bold px-2 py-0.5 rounded bg-rose-500/10 text-rose-400 uppercase mt-1 border border-rose-500/10">
                        {diffDays > 30 ? 'Inadimplente' : 'Atrasado'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Alerta de Nível Crítico de Peças e Insumos */}
      {criticalItems.length > 0 && (
        <div className="bg-slate-900 rounded-3xl p-6 border border-amber-500/20 relative overflow-hidden">
          <div className="absolute -right-10 -top-10 w-44 h-44 bg-amber-500/10 blur-[80px]"></div>
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4 mb-4 relative z-10">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-amber-500/10 text-amber-500 rounded-xl shrink-0 animate-pulse">
                <AlertTriangle className="w-5 h-5 text-amber-500" />
              </div>
              <div>
                <h3 className="font-bold text-white text-sm">Alerta de Estoque Crítico</h3>
                <p className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold mt-0.5">
                  {criticalItems.length} {criticalItems.length === 1 ? 'peça ou insumo está' : 'peças ou insumos estão'} abaixo do limite mínimo definido
                </p>
              </div>
            </div>
            
            <button
              onClick={() => onNavigateToTab('settings')}
              className="flex items-center gap-1.5 text-xs font-bold text-amber-500 hover:text-amber-450 bg-amber-500/10 hover:bg-amber-500/20 px-3.5 py-1.5 rounded-xl transition-all self-start sm:self-center cursor-pointer border border-amber-500/25"
            >
              <span>Gerenciar Estoque</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 relative z-10">
            {criticalItems.map(item => {
              const pct = Math.min(100, Math.max(0, Math.round((item.quantity / item.minQuantity) * 100)));
              return (
                <div 
                  key={item.id} 
                  className="p-4 bg-slate-950/60 rounded-2xl border border-slate-850 hover:border-amber-500/15 transition-all flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="font-bold text-slate-200 text-xs sm:text-sm truncate" title={item.name}>{item.name}</h4>
                      <p className="text-[9px] text-slate-500 mt-0.5 uppercase tracking-wider font-semibold">{item.category || 'Peças/Insumos'}</p>
                    </div>
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-amber-500/10 text-amber-400 border border-amber-500/20 whitespace-nowrap">
                      Critico ({pct}%)
                    </span>
                  </div>

                  <div className="space-y-2 mt-1">
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-slate-400">Qtd Atual: <strong className="text-amber-500 font-extrabold">{item.quantity} {item.unit}</strong></span>
                      <span className="text-slate-500">Mínimo: <strong className="text-slate-300 font-bold">{item.minQuantity} {item.unit}</strong></span>
                    </div>

                    <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden border border-slate-800">
                      <div 
                        className="bg-amber-500 h-full rounded-full transition-all duration-300" 
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    
                    <div className="flex justify-between text-[9px] text-slate-500">
                      <span>Necessário repor</span>
                      <span className="font-bold text-amber-500/90">Falta: {item.minQuantity - item.quantity} {item.unit}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Alerta de Próximas Revisões Preventivas (30 dias) */}
      {upcomingRevisions.length > 0 && (
        <div className="bg-slate-900 rounded-3xl p-6 border border-emerald-500/10 relative overflow-hidden">
          <div className="absolute -right-10 -top-10 w-44 h-44 bg-emerald-500/5 blur-[80px]"></div>
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4 mb-4 relative z-10">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-emerald-500/10 text-emerald-400 rounded-xl shrink-0">
                <Wrench className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <h3 className="font-bold text-white text-sm">Próximas Revisões Preventivas (Alerta 30 dias)</h3>
                <p className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold mt-0.5">
                  {upcomingRevisions.length} {upcomingRevisions.length === 1 ? 'equipamento necessita' : 'equipamentos necessitam'} de revisão preventiva em breve ou em atraso
                </p>
              </div>
            </div>
            
            <button
              onClick={() => onNavigateToTab('equipments')}
              className="flex items-center gap-1.5 text-xs font-bold text-emerald-400 hover:text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 px-3.5 py-1.5 rounded-xl transition-all self-start sm:self-center cursor-pointer border border-emerald-500/25"
            >
              <span>Gerenciar Máquinas</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 relative z-10">
            {upcomingRevisions.map(eq => {
              const dDate = eq.nextMaintenance.split('-').reverse().join('/');
              let statusColorClass = 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
              let daysText = `Faltam ${eq.diffDays} dias`;
              
              if (eq.diffDays < 0) {
                statusColorClass = 'text-rose-400 bg-rose-500/10 border-rose-500/20';
                daysText = `Atrasado há ${Math.abs(eq.diffDays)} dias`;
              } else if (eq.diffDays === 0) {
                statusColorClass = 'text-amber-500 bg-amber-500/10 border-amber-500/20';
                daysText = 'Vence Hoje!';
              } else if (eq.diffDays <= 10) {
                statusColorClass = 'text-amber-400 bg-amber-500/10 border-amber-500/20';
              }

              // WhatsApp Custom text
              const msg = `Olá, ${eq.clientName}! \n\nIdentificamos que a revisão preventiva do seu equipamento *${eq.type}* (${eq.brand}${eq.btus ? ' ' + eq.btus : ''}) está prevista para ${dDate}.\n\nA manutenção preventiva garante o bom funcionamento, maior economia de energia e a qualidade do ar. Gostaria de agendar uma visita técnica para esta revisão?\n\nEstamos à disposição!`;
              const whatsappUrl = `https://wa.me/${eq.clientPhone}?text=${encodeURIComponent(msg)}`;

              return (
                <div 
                  key={eq.id} 
                  className="p-4 bg-slate-950/60 rounded-2xl border border-slate-850 hover:border-emerald-500/15 transition-all flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="font-bold text-slate-200 text-xs sm:text-sm truncate" title={`${eq.brand} ${eq.type}`}>{eq.brand} - {eq.type}</h4>
                      <p className="text-[10px] text-slate-400 mt-0.5 truncate font-semibold">Cliente: {eq.clientName}</p>
                    </div>
                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md border whitespace-nowrap ${statusColorClass}`}>
                      {daysText}
                    </span>
                  </div>

                  <div className="space-y-2 mt-1">
                    <div className="flex justify-between text-[11px] text-slate-500 font-medium">
                      <span>Próxima preventiva:</span>
                      <strong className="text-slate-300 font-bold">{dDate}</strong>
                    </div>
                    {eq.serialNumber && (
                      <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                        <span>Nº de Série:</span>
                        <span>{eq.serialNumber}</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-900 flex justify-end">
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full flex items-center justify-center gap-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs py-2 px-3.5 rounded-xl transition-all shadow-md cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-slate-950" />
                      <span>Notificar via WhatsApp</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Grid of Key Performance Indicators (KPIs) */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Card 1: Hoje */}
        <div className="bg-slate-900 rounded-3xl p-5 border border-slate-850 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Fat. Hoje</span>
            <div className="p-1.5 bg-emerald-500/10 text-emerald-400 rounded-lg">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-2xl font-bold text-emerald-400 tracking-tight">R$ {todayRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
            <p className="text-[10px] text-slate-500 mt-1 flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-emerald-400 inline" />
              <span>100% à vista</span>
            </p>
          </div>
        </div>

        {/* Card 2: Fat. Mês */}
        <div className="bg-slate-900 rounded-3xl p-5 border border-slate-850 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Faturamento Mês</span>
            <div className="p-1.5 bg-amber-500/10 text-amber-500 rounded-lg">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-2xl font-bold text-white tracking-tight">R$ {monthRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
            <p className="text-[10px] text-slate-500 mt-1">Acumulado do mês</p>
          </div>
        </div>

        {/* Card 3: Clientes */}
        <div className="bg-slate-900 rounded-3xl p-5 border border-slate-850 flex flex-col justify-between cursor-pointer hover:border-slate-700 transition" onClick={() => onNavigateToTab('clients')}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider hover:text-amber-500">Clientes Ativos</span>
            <div className="p-1.5 bg-blue-500/10 text-blue-400 rounded-lg">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-2xl font-bold text-white tracking-tight">{activeClientsCount}</p>
            <p className="text-[10px] text-amber-500 font-bold mt-1 hover:underline flex items-center">
              <span>Gerenciar</span>
              <ChevronRight className="w-2.5 h-2.5 ml-0.5" />
            </p>
          </div>
        </div>

        {/* Card 4: Serviços OS Concluídos */}
        <div className="bg-slate-900 rounded-3xl p-5 border border-slate-850 flex flex-col justify-between cursor-pointer hover:border-slate-700 transition" onClick={() => onNavigateToTab('os')}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider hover:text-amber-500">Serviços Concluídos</span>
            <div className="p-1.5 bg-emerald-500/10 text-emerald-400 rounded-lg">
              <ClipboardCheck className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-2xl font-bold text-white tracking-tight">{servicesCompleted}</p>
            <p className="text-[10px] text-slate-500 mt-1">Histórico de Ordens</p>
          </div>
        </div>

        {/* Card 5: Contas/Serviços Pendentes */}
        <div className="bg-slate-900 rounded-3xl p-5 border border-slate-850 flex flex-col justify-between cursor-pointer hover:border-slate-700 transition" onClick={() => onNavigateToTab('os')}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider hover:text-amber-500">Pendentes e Atraso</span>
            <div className="p-1.5 bg-rose-500/10 text-rose-400 rounded-lg">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-2xl font-bold text-rose-400 tracking-tight">{pendingOSCount}</p>
            <p className="text-[10px] text-rose-400/80 font-bold mt-1">Acompanhamento necessário</p>
          </div>
        </div>

        {/* Card 6: Agenda do Dia */}
        <div className="bg-slate-900 rounded-3xl p-5 border border-slate-850 flex flex-col justify-between col-span-2 lg:col-span-1 cursor-pointer hover:border-slate-700 transition" onClick={() => onNavigateToTab('agenda')}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider hover:text-amber-500">Agenda de Hoje</span>
            <div className="p-1.5 bg-amber-500/10 text-amber-500 rounded-lg">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-2xl font-bold text-white tracking-tight">{todayAppointments.length} Serviços</p>
            <p className="text-[10px] text-amber-500 font-bold mt-1 flex items-center">
              <span>Ver horários</span>
              <ChevronRight className="w-2.5 h-2.5 ml-0.5" />
            </p>
          </div>
        </div>
      </div>

      {/* Today Services Preview */}
      <div className="bg-slate-900 rounded-3xl p-6 border border-slate-850">
        <h3 className="font-bold text-white text-sm mb-4 flex items-center gap-2">
          <Calendar className="w-4 h-4 text-amber-500" />
          <span>Serviços para Hoje ({TODAY_STR.split('-').reverse().join('/')})</span>
        </h3>

        {todayAppointments.length === 0 ? (
          <div className="py-6 text-center text-slate-500 text-sm">
            Nenhum serviço agendado para o dia de hoje.
          </div>
        ) : (
          <div className="divide-y divide-slate-800">
            {todayAppointments.map((app) => (
              <div key={app.id} className="py-4 flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold bg-amber-500/10 text-amber-500 py-0.5 px-2 rounded-md">{app.time}</span>
                    <span className="font-semibold text-white text-xs sm:text-sm">{app.clientName || 'Cliente'}</span>
                  </div>
                  <p className="text-xs text-slate-400 line-clamp-1 truncate">{app.description}</p>
                  <p className="text-[10px] text-slate-500">{app.local}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-bold text-white text-xs sm:text-sm">R$ {app.valueEstimated.toFixed(2)}</p>
                  <span className={`inline-block text-[9px] font-bold px-2 py-0.5 rounded uppercase mt-2.5 ${
                    app.status === 'Agendado' ? 'bg-amber-500/10 text-amber-500' :
                    app.status === 'Em andamento' ? 'bg-amber-500/20 text-amber-400' :
                    app.status === 'Concluído' ? 'bg-emerald-500/25 text-emerald-400' : 'bg-slate-800 text-slate-400'
                  }`}>
                    {app.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Helpers
function parseBold(text: string) {
  const parts = [];
  let lastIndex = 0;
  const regex = /\*\*(.*?)\*\*/g;
  let match;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.substring(lastIndex, match.index));
    }
    parts.push(<strong key={match.index} className="text-slate-100 font-bold">{match[1]}</strong>);
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.substring(lastIndex));
  }

  return parts.length > 0 ? parts : text;
}

import React, { useState, useEffect, useRef } from 'react';
import { 
  Sparkles, 
  Brain, 
  Mic, 
  MicOff, 
  TrendingUp, 
  DollarSign, 
  Users, 
  AlertTriangle, 
  CheckCircle, 
  Clock, 
  FileText, 
  ChevronRight, 
  Send, 
  Play, 
  MousePointer, 
  Smartphone, 
  Percent, 
  Plus, 
  UserCheck2, 
  Calendar,
  Lock,
  Printer,
  Shuffle, 
  ArrowRight,
  Target,
  ExternalLink,
  X
} from 'lucide-react';
import { Client, Equipment, Appointment, OrderOfService, FinancialRecord, BusinessUnit } from '../types';
import AIChatBot from './AIChatBot';

interface IntelligenceViewProps {
  clients: Client[];
  equipments: Equipment[];
  appointments: Appointment[];
  orders: OrderOfService[];
  finances: FinancialRecord[];
  businessUnits?: BusinessUnit[];
  onAddOrder: (order: OrderOfService) => void;
  onAddFinanceReceipt: (amount: number, description: string, date: string, bUnitId?: string) => void;
  profile?: any;
  referenceDate?: string;
}

type SubTabId = 'chat' | 'dashboard' | 'voice' | 'crm' | 'opportunities' | 'forecast' | 'billing' | 'budget' | 'contracts' | 'whatsapp';

export default function IntelligenceView({
  clients,
  equipments,
  appointments,
  orders,
  finances,
  businessUnits = [],
  onAddOrder,
  onAddFinanceReceipt,
  profile,
  referenceDate
}: IntelligenceViewProps) {
  const [activeSubTab, setActiveSubTab] = useState<SubTabId>('chat');

  // Today Date
  const TODAY_STR = referenceDate || '2026-06-14';

  // Central de Oportunidades: Orçamentos (status 'Aberto') sem resposta há mais de 7 dias
  const opportunityBudgets = orders.filter(o => {
    if (o.status !== 'Aberto') return false;
    const diffDays = (new Date(TODAY_STR).getTime() - new Date(o.dateCreated).getTime()) / (1000 * 60 * 60 * 24);
    return diffDays > 7;
  });

  // 1. Calculations: CRM Automatic Life Cycle status assignment
  const getClientCRMStatus = (client: Client) => {
    const clientOrders = orders.filter(o => o.clientId === client.id);
    const clientAppointments = appointments.filter(a => a.clientId === client.id);
    
    if (clientOrders.length === 0 && clientAppointments.length === 0) {
      return 'Novo Lead';
    }
    
    const hasOpenOS = clientOrders.some(o => o.status === 'Aberto');
    if (hasOpenOS) {
      return 'Orçamento Enviado';
    }
    
    const hasProgressOS = clientOrders.some(o => o.status === 'Em andamento') || clientAppointments.some(a => a.status === 'Em andamento');
    if (hasProgressOS) {
      return 'Negociação';
    }

    const hasCompletedRecently = clientOrders.some(o => {
      if (o.status !== 'Concluído') return false;
      const diffDays = (new Date(TODAY_STR).getTime() - new Date(o.dateCreated).getTime()) / (1000 * 60 * 60 * 24);
      return diffDays <= 180;
    });

    if (hasCompletedRecently) {
      return 'Cliente Ativo';
    }

    return 'Cliente Inativo';
  };

  // 2. Calculations: Score de Clientes
  // Frequency, Money spent, Length, Payments in time
  const calculateClientScore = (client: Client) => {
    const clientOrders = orders.filter(o => o.clientId === client.id);
    const completedOrders = clientOrders.filter(o => o.status === 'Concluído');
    
    // Total spent
    const totalSpent = completedOrders.reduce((sum, o) => sum + o.totalValue, 0);
    
    // Frequency
    const frequency = completedOrders.length;
    
    // Length in months
    const dateAdded = new Date(client.dateAdded);
    const diffMonths = Math.max(1, Math.round((new Date(TODAY_STR).getTime() - dateAdded.getTime()) / (1000 * 60 * 60 * 24 * 30)));
    
    // Paid vs Pending
    const unpaidRatio = clientOrders.filter(o => o.paymentStatus === 'Pendente').length;

    // Score point scale 0 - 100
    let points = 20; // baseline
    points += Math.min(40, frequency * 10);
    points += Math.min(30, Math.floor(totalSpent / 150));
    points += Math.min(15, diffMonths * 2);
    points -= Math.min(15, unpaidRatio * 5); // reduce if unpaid
    
    const finalScore = Math.max(0, Math.min(100, points));

    let tier: 'Ouro' | 'Prata' | 'Risco de perda' = 'Prata';
    let color = 'text-amber-500 bg-amber-500/10 border-amber-500/20';
    if (finalScore >= 75) {
      tier = 'Ouro';
      color = 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20';
    } else if (finalScore < 45 || (frequency === 0 && diffMonths > 3)) {
      tier = 'Risco de perda';
      color = 'text-rose-500 bg-rose-500/10 border-rose-500/25 animate-pulse';
    }

    return {
      score: finalScore,
      tier,
      color,
      totalSpent,
      frequency,
      unpaidRatio
    };
  };

  // 3. Revenue Forecasting calculations
  const calculateForecast = () => {
    // Current completed revenue in month (June 2026)
    const currentPaid = finances
      .filter(f => f.type === 'receita' && f.date.startsWith('2026-06'))
      .reduce((sum, f) => sum + f.amount, 0);

    // Guaranteed (Completed or Client-Paid, plus core contracted values)
    const guaranteed = currentPaid + orders
      .filter(o => o.status === 'Concluído' && o.paymentStatus !== 'Pago')
      .reduce((sum, o) => sum + o.totalValue, 0);

    // Probable: Guaranteed + 70% of active OS 'Em andamento'
    const inProgressVAL = orders
      .filter(o => o.status === 'Em andamento')
      .reduce((sum, o) => sum + o.totalValue, 0);
    const probable = guaranteed + (inProgressVAL * 0.70);

    // Expected: Probable + 95% of active OS 'Em andamento' + 40% of 'Aberto' budgets
    const openBudgetVAL = orders
      .filter(o => o.status === 'Aberto')
      .reduce((sum, o) => sum + o.totalValue, 0);
    const expected = guaranteed + inProgressVAL + (openBudgetVAL * 0.45) + appointments
      .filter(a => a.status === 'Agendado')
      .reduce((sum, a) => sum + a.valueEstimated, 0);

    return {
      guaranteed,
      probable,
      expected,
      inProgressVAL,
      openBudgetVAL
    };
  };

  const forecast = calculateForecast();

  // 4. Central de Oportunidades: equipments sem manutencao em risco
  const opportunityEquipments = equipments.filter(eq => {
    const diffMonths = (new Date(TODAY_STR).getTime() - new Date(eq.lastMaintenance).getTime()) / (1000 * 60 * 60 * 24 * 30);
    return diffMonths >= 6; // sem preventiva ha mais de 6 meses
  });
  const potentialOpportRev = opportunityEquipments.length * 220; // Average R$ 220,00 maintenance

  // Budget Assistant State
  const [budgetDesc, setBudgetDesc] = useState('');
  const [budgetResults, setBudgetResults] = useState<any | null>(null);
  const [isEstimating, setIsEstimating] = useState(false);

  const budgetTemplates = [
    { label: "Instalação Split 12k BTUs", text: "Instalação de ar condicionado split wall LG 12000 BTUs no quarto de apartamento" },
    { label: "Limpeza de Ar Cassete", text: "Higienização completa química e lavagem de ar condicionado cassete Carrier 36000 BTUs" },
    { label: "Carga de Gás e Filtro", text: "Identificação de micro vazamento, brasagem de cano e recarga integral do gás R410a" },
    { label: "Troca de Placa Convencional", text: "Substituição de placa controladora receptora universal de ar condicionado cômodo interno" }
  ];

  const handleEstimateBudget = () => {
    if (!budgetDesc.trim()) return;
    setIsEstimating(true);
    setTimeout(() => {
      // High fidelity deterministic suggestion logic depending on key phrases
      const clean = budgetDesc.toLowerCase();
      let suggestedValue = 420;
      let materials = [
        { name: "Suporte de parede reforçado", qty: 1, price: 45 },
        { name: "Fita vinílica isolante", qty: 2, price: 10 },
        { name: "Tubos de cobre isolados 1/4 e 3/8", qty: 3, price: 55 }
      ];
      let time = "3 - 4 horas";
      let margin = "78%";

      if (clean.includes("limpeza") || clean.includes("higien") || clean.includes("lavagem")) {
        suggestedValue = 220;
        materials = [
          { name: "Detergente desincrustante ácido", qty: 1, price: 20 },
          { name: "Saco coletor de resíduos", qty: 1, price: 15 },
          { name: "Pastilhas anti-odor para dreno", qty: 4, price: 5 }
        ];
        time = "1.5 - 2 horas";
        margin = "82%";
      } else if (clean.includes("gás") || clean.includes("vazamento") || clean.includes("carga")) {
        suggestedValue = 380;
        materials = [
          { name: "Fluido Refrigerante R410a", qty: 1.2, price: 80 },
          { name: "Filtro secador soldável", qty: 1, price: 25 },
          { name: "Vareta de solda prata Foscoper", qty: 2, price: 15 }
        ];
        time = "2 - 3 horas";
        margin = "70%";
      } else if (clean.includes("placa") || clean.includes("circuito") || clean.includes("placa universal")) {
        suggestedValue = 290;
        materials = [
          { name: "Placa eletrônica universal receptora", qty: 1, price: 85 },
          { name: "Terminais isolados elétricos", qty: 10, price: 1 },
          { name: "Pilhas AAA controle remoto", qty: 2, price: 4 }
        ];
        time = "1 - 1.5 hora";
        margin = "67%";
      }

      setBudgetResults({
        desc: budgetDesc,
        suggestedValue,
        materials,
        time,
        margin,
        materialsTotal: materials.reduce((s, m) => s + (m.qty * m.price), 0),
        netProfit: suggestedValue - materials.reduce((s, m) => s + (m.qty * m.price), 0)
      });
      setIsEstimating(false);
    }, 900);
  };

  // Automated Campaigns campaign state
  const [activeCampaignLog, setActiveCampaignLog] = useState<string[]>([]);
  const [isCampaignRunning, setIsCampaignRunning] = useState(false);

  const startAutomatedCampaign = () => {
    if (opportunityEquipments.length === 0) {
      alert("Nenhum equipamento qualificado para campanha no momento!");
      return;
    }
    setIsCampaignRunning(true);
    setActiveCampaignLog([]);
    let currentIdx = 0;

    const interval = setInterval(() => {
      if (currentIdx < opportunityEquipments.length) {
        const eq = opportunityEquipments[currentIdx];
        const client = clients.find(c => c.id === eq.clientId);
        if (client) {
          const msg = `[WhatsApp simulado enviado p/ ${client.name}]: Alerta preventivo LifeOS Pro. Seu ${eq.type} (${eq.brand}) precisa de higienização regular de dreno e filtro. Vamos agendar para esta semana?`;
          setActiveCampaignLog(prev => [...prev, msg]);
        }
        currentIdx++;
      } else {
        clearInterval(interval);
        setIsCampaignRunning(false);
        alert(`Campanha preventiva concluída com sucesso! Encontramos ${opportunityEquipments.length} oportunidades de preventivas mapeadas e disparou gatilhos.`);
      }
    }, 600);
  };

  // Recovery Campaign State
  const [recoveryCampaignLog, setRecoveryCampaignLog] = useState<string[]>([]);
  const [isRecoveryCampaignRunning, setIsRecoveryCampaignRunning] = useState(false);

  // Auto inactive clients search
  const inactiveClients = clients.filter(c => {
    const status = getClientCRMStatus(c);
    const scoreData = calculateClientScore(c);
    return status === 'Cliente Inativo' || scoreData.tier === 'Risco de perda';
  });

  const startRecoveryCampaign = () => {
    if (inactiveClients.length === 0) {
      alert("Nenhum cliente inativo ou em risco de perda qualificado no momento.");
      return;
    }
    setIsRecoveryCampaignRunning(true);
    setRecoveryCampaignLog([]);
    let currentIdx = 0;

    setRecoveryCampaignLog(prev => [...prev, `🤖 [LifeOS Pro] Iniciando análise preditiva de clientes inativos para reengajamento...`]);

    const interval = setInterval(() => {
      if (currentIdx < inactiveClients.length) {
        const client = inactiveClients[currentIdx];
        const clientOrders = orders.filter(o => o.clientId === client.id);
        const lastOrder = clientOrders.length > 0 ? clientOrders[clientOrders.length - 1] : null;
        
        let offer = "revisão preventiva geral com 15% de desconto";
        if (lastOrder) {
          offer = `higienização técnica preventiva com 20% de desc. sobre "${lastOrder.service.substring(0, 30)}..."`;
        }

        const msg = `[Campanha Automática] Mensagem customizada enviada para ${client.name} (${client.whatsapp || client.phone}): Sentimos sua falta! Cupom exclusivo enviado para ${offer}.`;
        setRecoveryCampaignLog(prev => [...prev, msg]);
        currentIdx++;
      } else {
        clearInterval(interval);
        setIsRecoveryCampaignRunning(false);
        setRecoveryCampaignLog(prev => [...prev, `✅ [Concluído] Campanha finalizada. Todos os ${inactiveClients.length} contatos foram abordados!`]);
        alert(`Campanha Inteligente de Recuperação concluída! Foram disparados gatilhos de atendimento personalizado para ${inactiveClients.length} clientes inativos.`);
      }
    }, 600);
  };

  // Helper parser for billing metrics
  const getBillingMetrics = () => {
    const today = new Date(TODAY_STR);
    const last30DaysStart = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
    const prev35DaysStart = new Date(today.getTime() - 60 * 24 * 60 * 60 * 1000);

    const receitas = finances.filter(f => f.type === 'receita');

    const last35DaysStr = last30DaysStart.toISOString().split('T')[0];
    const prev35DaysStr = prev35DaysStart.toISOString().split('T')[0];

    const last30DaysReceitas = receitas.filter(f => {
      return f.date >= last35DaysStr && f.date <= TODAY_STR;
    });

    const prev30DaysReceitas = receitas.filter(f => {
      return f.date >= prev35DaysStr && f.date < last35DaysStr;
    });

    const current30DaysValue = last30DaysReceitas.reduce((sum, r) => sum + r.amount, 0);
    const prev30DaysValue = prev30DaysReceitas.reduce((sum, r) => sum + r.amount, 0);

    const monthlyGroups: { [key: string]: number } = {};
    receitas.forEach(f => {
      const monthStr = f.date.substring(0, 7);
      monthlyGroups[monthStr] = (monthlyGroups[monthStr] || 0) + f.amount;
    });
    const monthsCount = Object.keys(monthlyGroups).length || 1;
    const historicalAverageMonth = receitas.reduce((sum, r) => sum + r.amount, 0) / monthsCount;

    const diff = current30DaysValue - prev30DaysValue;
    const percentChange = prev30DaysValue > 0 ? (diff / prev30DaysValue) * 100 : 0;
    // We register as a drop if percentChange is negative
    const isDrop = percentChange < -4;

    return {
      current30DaysValue,
      prev30DaysValue,
      historicalAverageMonth,
      percentChange,
      isDrop,
      last30DaysReceitas,
      prev30DaysReceitas
    };
  };

  const billingMetrics = getBillingMetrics();

  const getWhatsAppRecoveryLink = (client: Client) => {
    const phone = client.whatsapp || client.phone.replace(/\D/g, '') || '';
    const name = client.name.split(' ')[0];
    const clientOrders = orders.filter(o => o.clientId === client.id);
    const lastOrder = clientOrders.length > 0 ? clientOrders[clientOrders.length - 1] : null;

    let offerDetail = "uma revisão preventiva geral de ar-condicionado com 15% de desconto especial";
    if (lastOrder) {
      offerDetail = `uma higienização ou manutenção técnica preventiva de reengajamento com 20% de desconto sobre seu último serviço de "${lastOrder.service.substring(0, 30)}..."`;
    }

    const matchedBU = businessUnits.find(bu => bu.id === client.businessUnitId) || businessUnits[0];
    const company = matchedBU?.name || profile?.businessName || "WP Assistência Técnica";

    const msg = `Olá, ${name}!\n\nNós da *${company}* sentimos sua falta por aqui. 🌸\n\nComo faz mais de 6 meses desde seu último serviço técnico conosco, gostaríamos de oferecer um benefício exclusivo para reativar seu conforto:\n\n✨ *${offerDetail}*\n\nPara agendar um horário rápido ou tirar dúvidas, basta responder esta mensagem!\n\nEstamos prontos para lhe atender com o maior padrão de qualidade.`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  };

  // Contracts generator State
  const [contractClient, setContractClient] = useState('');
  const [contractOS, setContractOS] = useState('');
  const [contractType, setContractType] = useState<'garantias' | 'contratos' | 'termos'>('garantias');
  const [generatedContractHTML, setGeneratedContractHTML] = useState<any | null>(null);

  const handleGenerateContract = () => {
    const matchedClient = clients.find(c => c.id === contractClient);
    const matchedOS = orders.find(o => o.id === contractOS);

    if (!matchedClient) {
      alert("Por favor selecione um cliente válido!");
      return;
    }

    const businessInfo = businessUnits.find(bu => bu.id === matchedOS?.businessUnitId) || businessUnits[0] || {
      name: "LifeOS Pro SP - Matriz",
      cnpj: "14.233.155/0001-90",
      address: "Av. Paulista, 1000 - São Paulo, SP",
      email: "wagner.arespec2@gmail.com",
      phone: "(11) 98765-4321"
    };

    setGeneratedContractHTML({
      id: `doc-${Date.now()}`,
      client: matchedClient,
      os: matchedOS,
      business: businessInfo,
      date: TODAY_STR.split('-').reverse().join('/'),
      type: contractType
    });
  };

  // Voice command assistant simulator states
  const [voiceIsRecording, setVoiceIsRecording] = useState(false);
  const [waveHeights, setWaveHeights] = useState<number[]>([20, 10, 40, 25, 30, 45, 10, 15, 25, 20]);
  const [selectedVoiceTranscript, setSelectedVoiceTranscript] = useState<string>('');
  const [voiceParsingResult, setVoiceParsingResult] = useState<any | null>(null);

  const voicePresets = [
    { label: "Instalação p/ João (R$ 380)", value: "Registre serviço para João Silva. Instalação de ar condicionado split wall. Valor trezentos e oitenta reais." },
    { label: "Reparo p/ Maria (R$ 450)", value: "Adicionar serviço de técnico para Maria Oliveira da Padaria Bella Vista. Carga de gás completa com reparo de flange. Valor quadricentos e cinquenta reais." },
    { label: "Preventiva p/ Metalúrgica Alpha (R$ 1500)", value: "Lançar ordem para Metalúrgica Alpha. Peças e óleo de compressor chiller. Valor um mil quinhentos reais." }
  ];

  useEffect(() => {
    let interval: any;
    if (voiceIsRecording) {
      interval = setInterval(() => {
        setWaveHeights(prev => prev.map(() => Math.floor(Math.random() * 80) + 12));
      }, 100);
    } else {
      setWaveHeights([20, 10, 40, 25, 30, 45, 10, 15, 25, 20]);
    }
    return () => clearInterval(interval);
  }, [voiceIsRecording]);

  const handleSimulateVoiceCommand = () => {
    if (!selectedVoiceTranscript) {
      alert("Selecione um comando de voz programado!");
      return;
    }
    setVoiceIsRecording(true);
    setVoiceParsingResult(null);

    setTimeout(() => {
      setVoiceIsRecording(false);
      // Parser mock mapping
      const text = selectedVoiceTranscript;
      let pClient = clients[0];
      let pValue = 250;
      let pService = "Manutenção técnica";

      if (text.includes("João")) {
        pClient = clients.find(c => c.name.includes("João")) || clients[0];
        pValue = 380;
        pService = "Instalação de ar condicionado split wall de 12000 btu";
      } else if (text.includes("Maria") || text.includes("Padaria")) {
        pClient = clients.find(c => c.name.includes("Maria")) || clients[1];
        pValue = 450;
        pService = "Carga de gás completa com reparo de flange";
      } else if (text.includes("Metalúrgica") || text.includes("Alpha")) {
        pClient = clients.find(c => c.name.includes("Metalúrgica")) || clients[2];
        pValue = 1500;
        pService = "Peças e óleo de compressor chiller industrial";
      }

      setVoiceParsingResult({
        rawText: text,
        client: pClient,
        value: pValue,
        service: pService,
        confidence: "98.6%",
        date: TODAY_STR
      });
    }, 2200);
  };

  const handleConfirmVoiceOS = () => {
    if (!voiceParsingResult) return;
    const buId = voiceParsingResult.client?.businessUnitId || "bu1";
    const orderNum = `OS-${1000 + orders.length + 1}`;
    
    const newOS: OrderOfService = {
      id: `os-voice-${Date.now()}`,
      businessUnitId: buId,
      osNumber: orderNum,
      clientId: voiceParsingResult.client.id,
      clientName: voiceParsingResult.client.name,
      service: voiceParsingResult.service,
      materials: [],
      totalValue: voiceParsingResult.value,
      status: 'Aberto',
      dateCreated: TODAY_STR,
      paymentStatus: 'Pendente',
      paymentGateway: 'stripe'
    };

    onAddOrder(newOS);
    alert(`Sucesso! Ordem de Serviço ${orderNum} criada via comando de voz para ${voiceParsingResult.client.name} no valor de R$ ${voiceParsingResult.value.toFixed(2)}.`);
    setVoiceParsingResult(null);
    setSelectedVoiceTranscript('');
  };

  // WhatsApp bot preview states
  const [waMessages, setWaMessages] = useState<any[]>([
    { role: 'system', content: 'Início da conversa com LifeOS Bot • Ativo via fita dedicada de WhatsApp' },
    { role: 'bot', content: 'Olá, Wagner! Sou seu robô LifeOS Pro WhatsApp Integrado. \n\nPosso informar faturamentos, agendamentos do dia, ou criar Ordens rápidas.\n\nEscolha um atalho de simulação corporativa abaixo para ver a velocidade de resposta!' }
  ]);
  const [isWaTyping, setIsWaTyping] = useState(false);

  const simulateWhatsAppQuery = (query: string) => {
    // Add user message
    const cleanQuery = query.toLowerCase();
    setWaMessages(prev => [...prev, { role: 'user', content: query }]);
    setIsWaTyping(true);

    setTimeout(() => {
      let botAnswer = "Não consegui interpretar esse atalho integrativo. Use um dos botões rápidos para a simulação!";

      if (cleanQuery.includes("faturou") || cleanQuery.includes("faturamento")) {
        const monthRev = finances
          .filter(f => f.type === 'receita' && f.date.startsWith('2026-06'))
          .reduce((sum, f) => sum + f.amount, 0);
        botAnswer = `📊 *LifeOS Financeiro* \n\nSeu faturamento de Junho de 2026 está em *R$ ${monthRev.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}*.\n\n*Hoje faturado:* R$ ${finances.filter(f => f.type === 'receita' && f.date === TODAY_STR).reduce((sum, f) => sum + f.amount, 0).toFixed(2)}\n\n*Lucro Estimado (72%):* R$ ${(monthRev * 0.72).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.`;
      } else if (cleanQuery.includes("agenda") || cleanQuery.includes("dia")) {
        const todayApps = appointments.filter(a => a.date === TODAY_STR);
        if (todayApps.length === 0) {
          botAnswer = "📅 *LifeOS Agenda* \n\nVocê não tem visitas presenciais cadastradas para hoje.";
        } else {
          botAnswer = `📅 *LifeOS Agenda (${TODAY_STR.split('-').reverse().join('/')})* \n\nVocê possui *${todayApps.length} serviços agendados* hoje:\n` +
            todayApps.map(a => `• *${a.time}* - ${a.clientName} (${a.description})`).join('\n') +
            `\n\nTotal estimado em rota técnica: *R$ ${todayApps.reduce((s, a) => s + a.valueEstimated, 0).toFixed(2)}*`;
        }
      } else if (cleanQuery.includes("alerta") || cleanQuery.includes("prev") || cleanQuery.includes("manuten")) {
        botAnswer = `⚠️ *LifeOS Alertas Críticos* \n\nTemos *${opportunityEquipments.length} equipamentos* sem preventiva há mais de 180 dias! \n\n*Top Risco de Perda:* ${opportunityEquipments[0]?.clientName || 'Nenhum'}\n\nPotencial de receita de resgate imediato contratando preventivas: *R$ ${potentialOpportRev.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}*. Envie campanha agora!`;
      }

      setWaMessages(prev => [...prev, { role: 'bot', content: botAnswer }]);
      setIsWaTyping(false);
    }, 1100);
  };

  // Official WhatsApp Business API Integration States
  const [waMode, setWaMode] = useState<'simulator' | 'official'>('simulator');
  const [waAccessTokenState, setWaAccessTokenState] = useState(localStorage.getItem('wa_access_token') || profile?.whatsappAccessToken || '');
  const [waPhoneNumberIdState, setWaPhoneNumberIdState] = useState(localStorage.getItem('wa_phone_number_id') || profile?.whatsappPhoneNumberId || '');
  const [waAccountIdState, setWaAccountIdState] = useState(localStorage.getItem('wa_account_id') || profile?.whatsappAccountId || '');
  
  const [waConnectionStatus, setWaConnectionStatus] = useState<'disconnected' | 'connecting' | 'success' | 'failed'>(
    (localStorage.getItem('wa_access_token') && localStorage.getItem('wa_phone_number_id')) ? 'success' : 'disconnected'
  );
  const [waConnectionError, setWaConnectionError] = useState('');
  const [waVerifiedName, setWaVerifiedName] = useState(localStorage.getItem('wa_verified_name') || '');
  const [waDisplayPhone, setWaDisplayPhone] = useState(localStorage.getItem('wa_display_phone') || '');

  // Dispatch parameters
  const [selectedClientForWa, setSelectedClientForWa] = useState('');
  const [selectedTemplateForWa, setSelectedTemplateForWa] = useState('custom');
  const [waCustomMessageBody, setWaCustomMessageBody] = useState('');
  const [isSendingOfficialWa, setIsSendingOfficialWa] = useState(false);
  const [officialWaSendResult, setOfficialWaSendResult] = useState<{ success: boolean; message: string; details?: any } | null>(null);

  // Central de Oportunidades States
  const [activeOppDetail, setActiveOppDetail] = useState<string | null>(null);
  const [oppMessageDrafts, setOppMessageDrafts] = useState<{ [key: string]: string }>({});
  const [oppSendStatus, setOppSendStatus] = useState<{ [key: string]: { success: boolean; message: string } }>({});
  const [isSendingOppId, setIsSendingOppId] = useState<string | null>(null);

  // Save official configuration
  const handleSaveWaConfig = async (token: string, phoneId: string, accountId: string) => {
    try {
      localStorage.setItem('wa_access_token', token);
      localStorage.setItem('wa_phone_number_id', phoneId);
      localStorage.setItem('wa_account_id', accountId);

      // Save to server profile as well
      await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          whatsappAccessToken: token,
          whatsappPhoneNumberId: phoneId,
          whatsappAccountId: accountId
        })
      });
      
      // Attempt connection test
      await testWaConnection(token, phoneId);
    } catch (e: any) {
      console.error(e);
      setWaConnectionStatus('failed');
      setWaConnectionError(e.message || "Erro desconhecido ao salvar.");
    }
  };

  // Test configuration connection
  const testWaConnection = async (token: string, phoneId: string) => {
    setWaConnectionStatus('connecting');
    setWaConnectionError('');
    try {
      const resp = await fetch('/api/whatsapp/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customAccessToken: token,
          customPhoneNumberId: phoneId
        })
      });
      const data = await resp.json();
      if (resp.ok && data.success) {
        setWaConnectionStatus('success');
        setWaVerifiedName(data.verifiedName);
        setWaDisplayPhone(data.displayPhoneNumber);
        localStorage.setItem('wa_verified_name', data.verifiedName);
        localStorage.setItem('wa_display_phone', data.displayPhoneNumber);
      } else {
        setWaConnectionStatus('failed');
        setWaConnectionError(data.error || "Combinação de credenciais incorreta ou rejeitada pela Meta.");
      }
    } catch (err: any) {
      setWaConnectionStatus('failed');
      setWaConnectionError("Incapaz de conectar com o servidor proxy do LifeOS Pro. Verifique sua conexão de rede.");
    }
  };

  // Disconnect / Clear credentials
  const handleClearWaConfig = async () => {
    localStorage.removeItem('wa_access_token');
    localStorage.removeItem('wa_phone_number_id');
    localStorage.removeItem('wa_account_id');
    localStorage.removeItem('wa_verified_name');
    localStorage.removeItem('wa_display_phone');
    
    setWaAccessTokenState('');
    setWaPhoneNumberIdState('');
    setWaAccountIdState('');
    setWaConnectionStatus('disconnected');
    setWaVerifiedName('');
    setWaDisplayPhone('');
    setWaConnectionError('');
    setOfficialWaSendResult(null);

    // Update server too
    await fetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        whatsappAccessToken: '',
        whatsappPhoneNumberId: '',
        whatsappAccountId: ''
      })
    });
  };

  // Apply chosen prefab templates to the text area
  const applyWaTemplateMsg = (templateKey: string, clientId: string) => {
    const client = clients.find(c => c.id === clientId);
    const clientName = client ? client.name.split(' ')[0] : 'Cliente';
    
    // Pick first active OS or equipment if applicable
    const clientOrders = orders.filter(o => o.clientId === clientId);
    const activeOS = clientOrders.find(o => o.status !== 'Concluído' && o.status !== 'Cancelado') || clientOrders[0];
    const osNum = activeOS ? activeOS.osNumber : '1001';
    const osVal = activeOS ? activeOS.totalValue : 250;
    
    const checkoutLink = `${window.location.origin}/?checkout_os=${osNum}`;

    let msg = '';
    if (templateKey === 'payment') {
      msg = `Olá, ${clientName}! 💳\n\nGostaríamos de lembrar que a fatura relacionada à sua Ordem de Serviço #${osNum} no valor de R$ ${osVal.toFixed(2)} está aberta.\n\nVocê pode efetuar o pagamento rápido de forma 100% segura pelo link oficial do LifeOS Pro:\n🔗 ${checkoutLink}\n\nFicamos à total disposição para responder qualquer dúvida!`;
    } else if (templateKey === 'preventive') {
      msg = `Olá, ${clientName}! 🌸\n\nNossa central automatizada identificou que faz mais de 6 meses desde a última manutenção higiênica preventiva técnica em seu aparelho de refrigeração.\n\nA higienização regular reduz falhas graves, gasta menos de energia elétrica e protege a saúde do ar da sua família.\n\nPodemos deixar marcado um horário para esta semana? Confirme respondendo esta mensagem! 📅`;
    } else if (templateKey === 'marketing') {
      msg = `Olá, ${clientName}! ✨\n\nTemos novidades! Esta semana iniciamos um mutirão de higienizações para refrigeração na sua região.\n\nEspecialmente para nossos clientes preferenciais cadastrados, preparamos uma condição exclusiva com 15% de desconto promocional.\n\nFale conosco para garantir suas salas refrigeradas no mais perfeito estado!`;
    } else {
      msg = '';
    }
    
    setWaCustomMessageBody(msg);
  };

  // Dispatch official message via client API proxy
  const handleSendOfficialWhatsAppMsg = async (toNum: string, msgText: string) => {
    if (!toNum) {
      alert("Selecione um cliente ou forneça um número de telefone válido.");
      return;
    }
    if (!msgText.trim()) {
      alert("Escreva uma mensagem para disparar.");
      return;
    }

    setIsSendingOfficialWa(true);
    setOfficialWaSendResult(null);

    try {
      const resp = await fetch('/api/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: toNum,
          message: msgText,
          customAccessToken: waAccessTokenState,
          customPhoneNumberId: waPhoneNumberIdState
        })
      });
      const data = await resp.json();
      if (resp.ok && data.success) {
        setOfficialWaSendResult({
          success: true,
          message: `Mensagem enviada com sucesso! ID do Registro Meta: ${data.messageId}`
        });
        
        // Push a beautiful log entry into our local smartphone mockup simulator to visually mirror!
        setWaMessages(prev => [...prev, { role: 'user', content: `[Canal Oficial via API Meta] Destinatário: ${toNum}\n-----------------\n${msgText}` }]);
      } else {
        setOfficialWaSendResult({
          success: false,
          message: data.error || "Erro retornado pela API da Meta. Verifique se o destinatário está habilitado no Sandbox ou se o Token expirou."
        });
      }
    } catch (err: any) {
      setOfficialWaSendResult({
        success: false,
        message: "Falha de conexão com o proxy local. Certifique-se de que o backend está online."
      });
    } finally {
      setIsSendingOfficialWa(false);
    }
  };

  const handleSendOpportunityFollowUp = async (orderId: string, phone: string, msgText: string) => {
    if (!phone) {
      alert("Número do cliente não cadastrado.");
      return;
    }
    
    setIsSendingOppId(orderId);
    setOppSendStatus(prev => ({
      ...prev,
      [orderId]: { success: true, message: "Iniciando transmissão..." }
    }));

    try {
      if (waConnectionStatus === 'success') {
        // Envio via API Real
        const resp = await fetch('/api/whatsapp/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: phone,
            message: msgText,
            customAccessToken: waAccessTokenState,
            customPhoneNumberId: waPhoneNumberIdState
          })
        });
        const data = await resp.json();
        if (resp.ok && data.success) {
          setOppSendStatus(prev => ({
            ...prev,
            [orderId]: { success: true, message: `✅ Enviado com sucesso via API do WhatsApp Business! ID: ${data.messageId}` }
          }));
          
          setWaMessages(prev => [...prev, { role: 'user', content: `[Disparo Oficial Central de Oportunidades] Destinatário: ${phone}\n-----------------\n${msgText}` }]);
        } else {
          setOppSendStatus(prev => ({
            ...prev,
            [orderId]: { success: false, message: `❌ Erro retornado pela API da Meta: ${data.error || 'Verifique se o token de acesso ou ID do telefone estão válidos.'}` }
          }));
        }
      } else {
        // Modo Simulação local caso a API não esteja vinculada
        await new Promise(resolve => setTimeout(resolve, 800));
        setOppSendStatus(prev => ({
          ...prev,
          [orderId]: { success: true, message: "✅ [Simulador Offline] Mensagem registrada e disparada com sucesso no ambiente local!" }
        }));
        
        setWaMessages(prev => [...prev, { role: 'user', content: `[Mensagem de Reengajamento Direto] Destinatário: ${phone}\n-----------------\n${msgText}` }]);
      }
    } catch (err: any) {
      setOppSendStatus(prev => ({
        ...prev,
        [orderId]: { success: false, message: `❌ Falha ao se conectar com os servidores proxy da Meta: ${err.message}` }
      }));
    } finally {
      setIsSendingOppId(null);
    }
  };

  return (
    <div className="space-y-6 progress-tracker">
      {/* Prime Header Block */}
      <div className="bg-slate-900 rounded-3xl p-6 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-amber-500 rounded-2xl text-slate-950 shrink-0 shadow-[0_0_20px_rgba(245,158,11,0.25)]">
            <Brain className="w-6 h-6 text-slate-950 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">Assistente Integrado de IA</h1>
              <span className="text-[10px] bg-amber-500 text-slate-950 font-bold px-2 py-0.5 rounded-full animate-pulse">PRO CO-PILOT</span>
            </div>
            <p className="text-xs text-slate-400 font-light mt-0.5">Sua central inteligente para chat de análise, preenchimento por voz, CRM preditivo, orçamentos e faturamento rápido</p>
          </div>
        </div>
        {/* Sub-tab Pills selectors */}
        <div className="flex flex-wrap gap-1 bg-slate-950 p-1 rounded-xl border border-slate-850 self-start md:self-center">
          <button
            onClick={() => setActiveSubTab('chat')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeSubTab === 'chat' 
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/10' 
                : 'text-amber-500 bg-amber-500/5 hover:text-white border border-amber-500/10 hover:border-amber-500/20'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Chat Geral IA
          </button>
          <button
            onClick={() => setActiveSubTab('dashboard')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeSubTab === 'dashboard' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            Executivo
          </button>
          <button
            onClick={() => setActiveSubTab('voice')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeSubTab === 'voice' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Mic className="w-3.5 h-3.5" />
            Voz
          </button>
          <button
            onClick={() => setActiveSubTab('crm')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeSubTab === 'crm' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            Score & CRM
          </button>
          <button
            onClick={() => setActiveSubTab('opportunities')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeSubTab === 'opportunities' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Target className="w-3.5 h-3.5" />
            <span>Oportunidades</span>
            {opportunityBudgets.length > 0 && (
              <span className="ml-1 px-1.5 py-0.5 text-[9px] bg-rose-500 text-white rounded-full font-bold animate-pulse">
                {opportunityBudgets.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveSubTab('forecast')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeSubTab === 'forecast' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            Previsões
          </button>
          <button
            onClick={() => setActiveSubTab('billing')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeSubTab === 'billing' ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/10' : 'text-slate-400 hover:text-white'
            }`}
          >
            Faturamento & Recuperação
          </button>
          <button
            onClick={() => setActiveSubTab('budget')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeSubTab === 'budget' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            Orçamentos
          </button>
          <button
            onClick={() => setActiveSubTab('contracts')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeSubTab === 'contracts' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            Contratos
          </button>
          <button
            onClick={() => setActiveSubTab('whatsapp')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
              activeSubTab === 'whatsapp' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            WhatsApp Bot
          </button>
        </div>
      </div>

      {activeSubTab === 'chat' && (
        <AIChatBot 
          systemState={{ clients, equipments, appointments, orders, finances, profile, businessUnits }}
          referenceDate={referenceDate}
        />
      )}

      {activeSubTab === 'dashboard' && (
        <div className="space-y-6">
          {/* Executive Morning Briefing Row */}
          <div className="bg-gradient-to-br from-slate-900 to-slate-950 rounded-3xl p-6 border border-slate-850 relative overflow-hidden">
            <div className="absolute right-0 top-0 w-64 h-64 bg-amber-500/5 blur-[80px] pointer-events-none"></div>
            <div className="relative z-10 space-y-4">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <p className="text-xs uppercase font-extrabold tracking-wider text-slate-400">Sumário Executivo do Dia</p>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white">Bom dia, Wagner.</h2>
              
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
                <div className="bg-slate-900/60 p-4 rounded-2xl border border-slate-800">
                  <p className="text-xs text-slate-500 font-medium font-sans">Agendados Hoje</p>
                  <p className="text-xl font-bold text-white mt-1">{appointments.filter(a => a.date === TODAY_STR).length} visitas</p>
                </div>
                <div className="bg-slate-900/60 p-4 rounded-2xl border border-slate-800">
                  <p className="text-xs text-slate-500 font-medium font-sans">Previsão Operacional</p>
                  <p className="text-xl font-bold text-amber-500 mt-1">R$ {appointments.filter(a => a.date === TODAY_STR).reduce((sum, a) => sum + a.valueEstimated, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                </div>
                <div className="bg-slate-900/60 p-4 rounded-2xl border border-slate-800 col-span-2 sm:col-span-1">
                  <p className="text-xs text-slate-500 font-medium font-sans">Cobranças Pendentes</p>
                  <p className="text-xl font-bold text-rose-400 mt-1">{orders.filter(o => o.paymentStatus === 'Pendente').length} faturas</p>
                </div>
                <div className="bg-slate-900/60 p-4 rounded-2xl border border-slate-800">
                  <p className="text-xs text-slate-500 font-medium font-sans">Aberto Sem Resposta</p>
                  <p className="text-xl font-bold text-rose-500 mt-1">
                    {orders.filter(o => o.status === 'Aberto').length} orçamentos
                  </p>
                </div>
              </div>

              {/* Critical Attention Block */}
              <div className="mt-4 p-4 rounded-2xl bg-amber-500/5 border border-amber-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex gap-3 items-start">
                  <div className="p-2 bg-amber-500/10 text-amber-500 rounded-xl mt-0.5">
                    <AlertTriangle className="w-5 h-5 text-amber-400 animate-bounce" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-white text-sm">Atenção Técnica Prioritária</h4>
                    <p className="text-xs text-slate-300 font-light mt-0.5">
                      Há <span className="font-bold text-amber-500">{opportunityEquipments.length} clientes</span> com equipamentos sem manutenção preventiva há mais de 180 dias.
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1 flex items-center font-mono uppercase tracking-wider">
                      <span>Potencial imediato de faturamento:</span>
                      <strong className="text-emerald-400 ml-1.5 font-bold">R$ {potentialOpportRev.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => setActiveSubTab('crm')}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black shrink-0 transition-all flex items-center gap-1.5 cursor-pointer self-start sm:self-center shadow-lg shadow-amber-500/10"
                >
                  <span>Iniciar Campanha Preventiva</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Quick Hub Navigation Cards */}
          <div className="grid md:grid-cols-3 gap-6">
            <div 
              onClick={() => setActiveSubTab('voice')}
              className="bg-slate-900 p-5 rounded-2xl border border-slate-850 hover:border-amber-500/20 transition-all cursor-pointer group space-y-4"
            >
              <div className="flex justify-between items-center">
                <div className="w-10 h-10 bg-blue-500/10 text-blue-400 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Mic className="w-5 h-5" />
                </div>
                <span className="text-[9px] bg-blue-500/10 text-blue-400 border border-blue-500/35 px-2 py-0.5 rounded-full font-mono uppercase font-bold tracking-wider">DISPONÍVEL</span>
              </div>
              <div>
                <h3 className="font-extrabold text-white text-sm">Controle por Voz Hands-Free</h3>
                <p className="text-xs text-slate-400 font-light mt-1">Dite comandos como "Lançar carga de gás de 450 reais para Maria" e o sistema gera a OS.</p>
              </div>
              <p className="text-xs text-blue-400 font-bold group-hover:underline flex items-center gap-1 pt-2">
                <span>Abrir assistente de voz</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </p>
            </div>

            <div 
              onClick={() => setActiveSubTab('budget')}
              className="bg-slate-900 p-5 rounded-2xl border border-slate-850 hover:border-amber-500/20 transition-all cursor-pointer group space-y-4"
            >
              <div className="flex justify-between items-center">
                <div className="w-10 h-10 bg-amber-500/10 text-amber-500 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Percent className="w-5 h-5" />
                </div>
                <span className="text-[9px] bg-amber-500/10 text-amber-500 border border-amber-500/35 px-2 py-0.5 rounded-full font-mono uppercase font-bold tracking-wider">RECOMENDADO</span>
              </div>
              <div>
                <h3 className="font-extrabold text-white text-sm">Assistente Inteligente de Orçamentos</h3>
                <p className="text-xs text-slate-400 font-light mt-1">Insira descrições de serviços e receba sugestões instantâneas de valores, insumos e margem de lucro.</p>
              </div>
              <p className="text-xs text-amber-500 font-bold group-hover:underline flex items-center gap-1 pt-2">
                <span>Calcular orçamento de lucro</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </p>
            </div>

            <div 
              onClick={() => setActiveSubTab('whatsapp')}
              className="bg-slate-900 p-5 rounded-2xl border border-slate-850 hover:border-amber-500/20 transition-all cursor-pointer group space-y-4"
            >
              <div className="flex justify-between items-center">
                <div className="w-10 h-10 bg-emerald-500/10 text-emerald-400 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Smartphone className="w-5 h-5" />
                </div>
                <span className="text-[9px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 px-2 py-0.5 rounded-full font-mono uppercase font-bold tracking-wider">INTEGRADO</span>
              </div>
              <div>
                <h3 className="font-extrabold text-white text-sm">Auto-Atendimento WhatsApp Bot</h3>
                <p className="text-xs text-slate-400 font-light mt-1">Simule o LifeOS operando externamente respondendo faturamento e dúvidas de agenda via chat direto.</p>
              </div>
              <p className="text-xs text-emerald-400 font-bold group-hover:underline flex items-center gap-1 pt-2">
                <span>Ver simulação de chat</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </p>
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'voice' && (
        <div className="grid md:grid-cols-2 gap-6">
          {/* Hands-Free Console */}
          <div className="bg-slate-900 rounded-2xl p-6 border border-slate-850 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <span className="text-xs font-semibold tracking-wider text-blue-400 uppercase bg-blue-500/5 px-2.5 py-1 border border-blue-500/10 rounded-full">Inteligência de Áudio</span>
              <h2 className="text-lg font-extrabold text-white">Wagner, basta falar ou usar um comando piloto:</h2>
              <p className="text-xs text-slate-400 font-light">Para simular o microfone no ambiente do navegador, escolha um dos áudios estruturados de exemplo e inicie o decodificador de rede neural.</p>
              
              <div className="space-y-3 pt-3">
                <p className="text-xs text-slate-300 font-bold">Comandos de Áudio Estruturados (Clique p/ Carregar):</p>
                <div className="grid gap-2">
                  {voicePresets.map((pr, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedVoiceTranscript(pr.value)}
                      className={`p-3 text-left rounded-xl text-xs font-semibold cursor-pointer border transition-all ${
                        selectedVoiceTranscript === pr.value 
                          ? 'bg-blue-500/10 border-blue-500 text-white' 
                          : 'bg-slate-950 border-slate-850 text-slate-400 hover:text-slate-300 hover:bg-slate-900/40'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Play className="w-3.5 h-3.5 text-blue-400" />
                        <span>{pr.label}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-4 border-t border-slate-800 pt-5">
              {/* SoundWave Indicator */}
              <div className="h-16 bg-slate-950 rounded-xl flex items-center justify-center gap-1.5 p-3 relative overflow-hidden border border-slate-850">
                {waveHeights.map((h, i) => (
                  <div 
                    key={i} 
                    className={`w-1 rounded-full transition-all duration-100 ${
                      voiceIsRecording ? 'bg-blue-400' : 'bg-slate-700'
                    }`}
                    style={{ height: `${h}%` }}
                  />
                ))}
                {voiceIsRecording && (
                  <span className="absolute right-3 top-2 text-[8px] font-mono font-bold text-blue-400 uppercase tracking-widest animate-pulse">Escutando...</span>
                )}
              </div>

              <div className="flex gap-3">
                <button
                  onClick={handleSimulateVoiceCommand}
                  disabled={voiceIsRecording || !selectedVoiceTranscript}
                  className="flex-1 py-3 bg-blue-500 hover:bg-blue-400 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-blue-500/10"
                >
                  {voiceIsRecording ? (
                    <>
                      <Clock className="w-4 h-4 animate-spin" />
                      <span>Processando Áudio...</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4 text-slate-950" />
                      <span>Processar Áudio Simulado</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Neural Parser Result feedback section */}
          <div className="bg-slate-900 rounded-2xl p-6 border border-slate-850 flex flex-col justify-between">
            {voiceParsingResult ? (
              <div className="space-y-6">
                <div>
                  <div className="flex justify-between items-center">
                    <h3 className="font-extrabold text-white text-sm">Decodificação da IA de Voz</h3>
                    <span className="text-[10px] font-mono bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 font-bold py-0.5 px-2 rounded">Confiança: {voiceParsingResult.confidence}</span>
                  </div>
                  <div className="mt-3 p-3 bg-slate-950 rounded-xl border border-slate-850 font-serif italic text-xs text-slate-400 leading-relaxed">
                    "{voiceParsingResult.rawText}"
                  </div>
                </div>

                <div className="space-y-3.5 border-t border-slate-800 pt-5">
                  <p className="text-xs text-slate-400 uppercase tracking-widest font-black">Dados Extraídos para OS:</p>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-slate-950 p-3 rounded-xl border border-slate-850">
                      <span className="text-[9px] text-slate-500 block uppercase font-bold font-sans">Cliente Encontrado</span>
                      <p className="text-xs font-bold text-white mt-1">{voiceParsingResult.client?.name}</p>
                      <p className="text-[10px] text-slate-500 mt-0.5">{voiceParsingResult.client?.category}</p>
                    </div>

                    <div className="bg-slate-950 p-3 rounded-xl border border-slate-850">
                      <span className="text-[9px] text-slate-500 block uppercase font-bold font-sans">Valor Identificado</span>
                      <p className="text-xs font-bold text-emerald-400 mt-1">R$ {voiceParsingResult.value.toFixed(2)}</p>
                      <p className="text-[10px] text-emerald-500/80 mt-0.5">Dinheiro à Vista</p>
                    </div>

                    <div className="bg-slate-950 p-3 rounded-xl border border-slate-850 col-span-2">
                      <span className="text-[9px] text-slate-500 block uppercase font-bold font-sans">Serviço Solicitado</span>
                      <p className="text-xs font-bold text-white mt-1 leading-relaxed">{voiceParsingResult.service}</p>
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    onClick={handleConfirmVoiceOS}
                    className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-500/10"
                  >
                    <CheckCircle className="w-4 h-4 text-slate-950" />
                    <span>Confirmar e Registrar Ordem de Serviço</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center py-10 text-slate-500 space-y-3">
                <Brain className="w-12 h-12 text-slate-700 animate-pulse" />
                <div>
                  <p className="text-sm font-bold text-slate-400">Pronto para Mapeamento Neural</p>
                  <p className="text-xs text-slate-500 font-light mt-1 max-w-xs">Escolha um áudio piloto ao lado e clique em Processar para extrair entidades e criar ordens de serviço instantaneamente.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {activeSubTab === 'crm' && (
        <div className="space-y-6">
          {/* CRM automatic lifecycle tabs */}
          <div className="space-y-3">
            <h2 className="text-base font-extrabold text-white">Funil de CRM Automático (Ciclo de Vida)</h2>
            <p className="text-xs text-slate-400">Classificação inteligente baseada no engajamento recente e datas críticas de serviço.</p>
            
            <div className="grid sm:grid-cols-5 gap-3.5 pt-2">
              {['Novo Lead', 'Orçamento Enviado', 'Negociação', 'Cliente Ativo', 'Cliente Inativo'].map((status) => {
                const grouped = clients.filter(c => getClientCRMStatus(c) === status);
                
                return (
                  <div key={status} className="bg-slate-900 rounded-2xl p-4 border border-slate-850 flex flex-col justify-between space-y-4">
                    <div>
                      <div className="flex justify-between items-center mb-2.5">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                          status === 'Cliente Ativo' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                          status === 'Novo Lead' ? 'bg-blue-500/10 text-blue-400' :
                          status === 'Orçamento Enviado' ? 'bg-amber-500/10 text-amber-500' :
                          status === 'Negociação' ? 'bg-purple-500/10 text-purple-400' : 'bg-rose-500/10 text-rose-400 text-rose-400 animate-pulse'
                        }`}>
                          {status}
                        </span>
                        <span className="text-xs font-extrabold text-slate-500 font-mono">{grouped.length}</span>
                      </div>
                      
                      {grouped.length === 0 ? (
                        <p className="text-[11px] text-slate-600 italic py-4">Nenhum cliente</p>
                      ) : (
                        <div className="space-y-1.5 max-h-48 overflow-y-auto">
                          {grouped.map(c => {
                            const scoreData = calculateClientScore(c);
                            return (
                              <div key={c.id} className="p-2 bg-slate-950/80 rounded-xl border border-slate-850 flex flex-col gap-1 text-[11px]">
                                <div className="flex items-center justify-between">
                                  <span className="font-bold text-slate-200 truncate max-w-[80px]">{c.name.split(' ')[0]}</span>
                                  <span className={`text-[8px] font-extrabold px-1 py-0.2 rounded font-mono ${scoreData.color}`}>
                                    {scoreData.tier}
                                  </span>
                                </div>
                                <span className="text-[9px] text-slate-500 font-light truncate">{c.category} • R$ {scoreData.totalSpent.toFixed(0)}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    {grouped.length > 0 && status === 'Cliente Inativo' && (
                      <button 
                        onClick={() => {
                          const client = grouped[0];
                          alert(`Preparando WhatsApp de Resgate p/ ${client.name}:\n\nOlá, ${client.name}! Notamos que faz tempo que não revisamos seus aparelhos preventivos. Vamos agendar uma limpeza de rotina para economizar energia?`);
                        }}
                        className="w-full mt-auto py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-[10px] font-bold rounded-lg border border-rose-500/25 transition cursor-pointer text-center"
                      >
                        Reativar Cliente
                      </button>
                    )}
                    {grouped.length > 0 && status === 'Orçamento Enviado' && (
                      <button 
                        onClick={() => {
                          alert(`Iniciando simulação de Follow-Up para orçamento de ${grouped[0].name}.`);
                        }}
                        className="w-full mt-auto py-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 text-[10px] font-bold rounded-lg border border-amber-500/25 transition cursor-pointer text-center"
                      >
                        Fazer Follow-Up
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Scores list expanded */}
          <div className="bg-slate-900 rounded-2xl p-6 border border-slate-850">
            <div className="flex justify-between items-center border-b border-slate-800 pb-4 mb-4">
              <div>
                <h3 className="font-extrabold text-white text-sm">Classificações e Score Geral</h3>
                <p className="text-xs text-slate-400">Classificação com base na frequência de serviços, pagamentos no vencimento e volume total faturado.</p>
              </div>
              <div className="flex items-center gap-4 text-xs font-semibold">
                <span className="flex items-center gap-1.5 text-emerald-500"><span className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />Ouro (&gt;75)</span>
                <span className="flex items-center gap-1.5 text-amber-500"><span className="w-1.5 h-1.5 bg-amber-500 rounded-full" />Prata (45-75)</span>
                <span className="flex items-center gap-1.5 text-rose-500"><span className="w-1.5 h-1.5 bg-rose-500 rounded-full" />Risco (Como reativar)</span>
              </div>
            </div>

            <div className="divide-y divide-slate-800">
              {clients.map(client => {
                const { score, tier, color, totalSpent, frequency } = calculateClientScore(client);
                return (
                  <div key={client.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-full bg-slate-950 flex items-center justify-center font-bold text-xs text-slate-400">
                        {client.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white text-sm">{client.name}</span>
                          <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${color}`}>
                            {tier}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5 font-light">E-mail: {client.email} • WhatsApp: {client.whatsapp}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-6 text-right">
                      <div>
                        <p className="text-[10px] text-slate-500 uppercase font-bold">Faturamento</p>
                        <p className="text-xs font-mono font-bold text-slate-200 mt-1">R$ {totalSpent.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-500 uppercase font-bold">Retornos</p>
                        <p className="text-xs font-bold text-slate-200 mt-1">{frequency} vezes</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-500 uppercase font-bold">Saúde (Score)</p>
                        <div className="flex items-center gap-1.5 mt-1">
                          <div className="w-12 bg-slate-800 h-1.5 rounded-full overflow-hidden">
                            <div className={`h-full ${tier === 'Ouro' ? 'bg-emerald-500' : tier === 'Prata' ? 'bg-amber-500' : 'bg-rose-500'}`} style={{ width: `${score}%` }} />
                          </div>
                          <span className="font-bold text-slate-300 text-xs font-mono">{score}/100</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'opportunities' && (
        <div className="space-y-6 animate-fade-in">
          <div className="bg-slate-900 rounded-2xl p-6 border border-slate-850">
            <span className="text-xs font-bold text-amber-400 bg-amber-500/10 px-2.5 py-1 border border-amber-500/20 rounded-full font-mono uppercase tracking-wider">
              CENTRAL DE OPORTUNIDADES
            </span>
            <h2 className="text-xl font-extrabold text-white mt-3">Recuperação de Orçamentos Ociosos</h2>
            <p className="text-xs text-slate-400 mt-1 font-light leading-relaxed">
              O LifeOS Pro analisa seu funil e localiza orçamentos (ordens de serviço em status <strong className="text-amber-500">Aberto</strong>) emitidos há mais de 7 dias terrestres que ainda não obtiveram aprovação técnica ou aceite do cliente. Dispare lembretes automatizados de follow-up para reaquecer essas vendas.
            </p>
          </div>

          {/* Metrics Row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-slate-900 border border-slate-850 rounded-2xl p-5 flex items-center justify-between">
              <div>
                <p className="text-[10px] text-slate-400 uppercase tracking-widest font-mono font-bold">Orçamentos Pendentes (&gt;7d)</p>
                <p className="text-3xl font-black text-rose-500 mt-2 font-mono">{opportunityBudgets.length}</p>
                <p className="text-[10px] text-slate-500 font-light mt-1.5">Clientes aguardando contato</p>
              </div>
              <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl">
                <Target className="w-5 h-5 text-rose-500" />
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-850 rounded-2xl p-5 flex items-center justify-between">
              <div>
                <p className="text-[10px] text-slate-400 uppercase tracking-widest font-mono font-bold">Receita Recuperável Estimada</p>
                <p className="text-3xl font-black text-emerald-400 mt-2 font-mono">
                  R$ {opportunityBudgets.reduce((sum, o) => sum + o.totalValue, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
                <p className="text-[10px] text-slate-500 font-light mt-1.5">Soma dos valores ociosos no funil</p>
              </div>
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                <DollarSign className="w-5 h-5 text-emerald-500" />
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-850 rounded-2xl p-5 flex items-center justify-between">
              <div>
                <p className="text-[10px] text-slate-400 uppercase tracking-widest font-mono font-bold">Tempo Médio Ocioso</p>
                <p className="text-3xl font-black text-amber-500 mt-2 font-mono">
                  {opportunityBudgets.length > 0 
                    ? Math.round(opportunityBudgets.reduce((sum, o) => sum + ((new Date(TODAY_STR).getTime() - new Date(o.dateCreated).getTime()) / (1000 * 60 * 60 * 24)), 0) / opportunityBudgets.length)
                    : 0} dias
                </p>
                <p className="text-[10px] text-slate-500 font-light mt-1.5">Tempo sem devolutiva do tomador</p>
              </div>
              <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl">
                <Clock className="w-5 h-5 text-amber-500" />
              </div>
            </div>
          </div>

          {/* Opportunities list */}
          <div className="bg-slate-900 border border-slate-850 rounded-2xl overflow-hidden bg-slate-900/40">
            <div className="p-5 border-b border-slate-850 flex justify-between items-center bg-slate-900/50">
              <h3 className="font-extrabold text-white text-sm">Oportunidades de Reengajamento Ativas</h3>
              <span className="text-[10px] font-mono text-slate-500 uppercase">Fórmula: Filtro de Temperatura &gt; 7 dias terrestres</span>
            </div>

            {opportunityBudgets.length === 0 ? (
              <div className="p-12 text-center space-y-3 bg-slate-900">
                <CheckCircle className="w-8 h-8 text-emerald-500 mx-auto" />
                <h4 className="text-white font-bold text-sm">Nenhuma oportunidade pendente!</h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto font-light leading-normal">
                  Todos os seus orçamentos possuem retorno recente ou estão convertidos dentro da janela crítica de 7 dias terrestres. Bom trabalho comercial!
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-850 bg-slate-900/20">
                {opportunityBudgets.map((o) => {
                  const client = clients.find(c => c.id === o.clientId);
                  const clientPhone = client ? (client.whatsapp || client.phone) : '';
                  const diffDays = Math.floor((new Date(TODAY_STR).getTime() - new Date(o.dateCreated).getTime()) / (1000 * 60 * 60 * 24));
                  
                  // Unique state keys
                  const isExpanded = activeOppDetail === o.id;
                  const defaultMsg = `Olá, ${o.clientName?.split(' ')[0] || 'Cliente'}! 🛠️\n\nPassando para acompanhar o orçamento enviado no dia ${o.dateCreated.split('-').reverse().join('/')} da sua Ordem de Serviço #${o.osNumber} para ${o.service}.\n\nFicou com alguma dúvida sobre os valores de mão-de-obra, peças de reposição ou formas de pagamento? Estamos prontos para agendar a execução do serviço!\n\nPodemos deixar reservado para esta semana? 😄`;
                  
                  // Initialize row textbox state lazily
                  const editMsg = oppMessageDrafts[o.id] !== undefined ? oppMessageDrafts[o.id] : defaultMsg;

                  return (
                    <div key={o.id} className="p-5 transition hover:bg-slate-850/20 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1.5 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] font-bold text-slate-400 bg-slate-950 px-2.5 py-0.5 rounded border border-slate-800">
                              OS #{o.osNumber}
                            </span>
                            <span className="text-sm font-bold text-white">{o.clientName || 'Cliente sem nome'}</span>
                            <span className="text-[10px] text-slate-400 font-mono">Emissão: {o.dateCreated.split('-').reverse().join('/')}</span>
                          </div>
                          
                          <p className="text-xs text-slate-300 font-light">
                            <span className="text-slate-500 font-bold">Serviço:</span> {o.service}
                          </p>
                          
                          {o.equipmentDetail && (
                            <p className="text-[11px] text-slate-500 italic">
                              Aparelho: {o.equipmentDetail}
                            </p>
                          )}
                        </div>

                        {/* Status elements & Quick action buttons */}
                        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-6">
                          <div className="text-left sm:text-right">
                            <p className="text-[9px] uppercase tracking-wider text-rose-500 font-bold font-mono">Ocioso Há</p>
                            <p className="text-sm font-bold text-rose-400 mt-0.5 font-mono">{diffDays} dias</p>
                          </div>

                          <div className="text-left sm:text-right">
                            <p className="text-[9px] uppercase tracking-wider text-slate-500 font-bold font-mono">Valor Orçado</p>
                            <p className="text-sm font-bold text-emerald-400 mt-0.5 font-mono">R$ {o.totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                          </div>

                          <button
                            onClick={() => {
                              setActiveOppDetail(isExpanded ? null : o.id);
                              if (oppMessageDrafts[o.id] === undefined) {
                                setOppMessageDrafts(prev => ({ ...prev, [o.id]: defaultMsg }));
                              }
                            }}
                            className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition flex items-center gap-1.5 ${
                              isExpanded 
                                ? 'bg-slate-900 border border-slate-700 text-white' 
                                : 'bg-amber-500 text-slate-950 font-extrabold hover:bg-amber-400 shadow-md shadow-amber-500/10'
                            }`}
                          >
                            <Smartphone className="w-4 h-4" />
                            <span>Contatar</span>
                            <ChevronRight className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
                          </button>
                        </div>
                      </div>

                      {/* Expanded Draft and Transmitter Interface */}
                      {isExpanded && (
                        <div className="bg-slate-950 p-5 rounded-2xl border border-slate-850 space-y-4">
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                            {/* Message Text area Editor */}
                            <div className="md:col-span-2 space-y-1.5 animate-fade-in">
                              <label className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                                Mensagem de Cobrança / Follow-up Reajustável:
                              </label>
                              <textarea
                                rows={6}
                                value={editMsg}
                                onChange={(e) => setOppMessageDrafts(prev => ({ ...prev, [o.id]: e.target.value }))}
                                className="w-full bg-slate-900 border border-slate-800 text-xs text-white p-3.5 rounded-xl focus:border-emerald-500 focus:outline-none leading-relaxed font-sans"
                              />
                            </div>

                            {/* Info channel checklist */}
                            <div className="space-y-4 text-xs border-t md:border-t-0 md:border-l border-slate-850 pt-4 md:pt-0 md:pl-5">
                              <div>
                                <p className="text-[9px] uppercase font-bold text-slate-500 tracking-wider">Número do Destinatário</p>
                                <p className="font-extrabold text-white font-mono text-sm mt-1">{clientPhone || 'Celular não cadastrado'}</p>
                              </div>
                              
                              <div className="bg-slate-900/50 p-3 rounded-xl border border-slate-800/80 text-[11px] text-slate-400 leading-relaxed space-y-2">
                                <p><strong>Status de Envio:</strong> {waConnectionStatus === 'success' ? "🟢 API Oficial Ativa" : "🟡 Canal Simulado"}</p>
                                <p className="text-slate-500 text-[10px]">Caso a API oficial Meta do WhatsApp Business do LifeOS Pro não esteja configurada ou integrada nesta sessão de testes, use a simulação ou abra no WhatsApp Web.</p>
                              </div>
                            </div>
                          </div>

                          {/* Action Feedback container */}
                          {oppSendStatus[o.id] && (
                            <div className={`p-4 rounded-xl text-xs leading-relaxed ${
                              oppSendStatus[o.id].success 
                                ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-medium animate-pulse' 
                                : 'bg-rose-500/10 border border-rose-500/20 text-rose-400 font-medium'
                            }`}>
                              {oppSendStatus[o.id].message}
                            </div>
                          )}

                          {/* Action buttons dispatch row */}
                          <div className="flex flex-col sm:flex-row gap-3 items-center justify-between border-t border-slate-900 pt-4">
                            <span className="text-[10px] text-slate-500 font-mono uppercase tracking-wider">
                              LifeOS Pro v5.1 Communication Engine
                            </span>
                            
                            <div className="flex items-center gap-2.5 w-full sm:w-auto">
                              {/* Option A: Direct Web Link Backup */}
                              <a
                                href={`https://api.whatsapp.com/send?phone=${clientPhone ? clientPhone.replace(/\D/g, '') : ''}&text=${encodeURIComponent(editMsg)}`}
                                target="_blank"
                                rel="noreferrer"
                                className="flex-1 sm:flex-initial justify-center px-4 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white rounded-xl text-xs font-bold font-sans cursor-pointer transition flex items-center gap-1.5"
                                onClick={() => {
                                  // Log sent action to simulated chat channel beautifully
                                  setWaMessages(prev => [...prev, { role: 'user', content: `[Backup WhatsApp Web Link] Destinatário: ${clientPhone}\n-----------------\n${editMsg}` }]);
                                }}
                              >
                                <ExternalLink className="w-4 h-4 text-slate-400" />
                                <span>Abrir no WhatsApp Web</span>
                              </a>

                              {/* Option B: Active Automated Meta Send or simulation */}
                              <button
                                onClick={() => handleSendOpportunityFollowUp(o.id, clientPhone, editMsg)}
                                disabled={isSendingOppId === o.id || !clientPhone}
                                className="flex-1 sm:flex-initial justify-center px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs cursor-pointer transition flex items-center gap-2 uppercase disabled:opacity-50"
                              >
                                {isSendingOppId === o.id ? (
                                  <>
                                    <div className="w-3 h-3 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                                    <span>Transmitindo...</span>
                                  </>
                                ) : (
                                  <>
                                    <Send className="w-3.5 h-3.5 text-slate-950" />
                                    <span>{waConnectionStatus === 'success' ? "Disparar API Oficial" : "Enviar Mensagem"}</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {activeSubTab === 'forecast' && (
        <div className="space-y-6">
          {/* Revenue meter */}
          <div className="bg-slate-900 rounded-2xl p-6 border border-slate-850">
            <h3 className="font-bold text-white text-base mb-2">Previsão Integrada de Receita Mensal</h3>
            <p className="text-xs text-slate-400 mb-6">Mapeamento dinâmico do faturamento realizado e expectativas de ganho baseadas em andamento e orçamentos em aberto.</p>
            
            <div className="grid md:grid-cols-3 gap-6 pt-2">
              {/* Box 1 */}
              <div className="bg-slate-950 p-5 rounded-2xl border border-slate-850 relative overflow-hidden">
                <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">MÍNIMA / GARANTIDA</span>
                <p className="text-4xl font-mono font-black text-emerald-400 mt-4">R$ {forecast.guaranteed.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                <p className="text-xs text-slate-500 mt-2">Valores de serviços faturados concluídos e já pagos em conta física.</p>
              </div>

              {/* Box 2 */}
              <div className="bg-slate-950 p-5 rounded-2xl border border-slate-850 bg-gradient-to-b from-slate-950 to-amber-500/5">
                <span className="text-xs font-bold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded">PROVÁVEL (CRIM)</span>
                <p className="text-4xl font-mono font-black text-amber-500 mt-4">R$ {forecast.probable.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                <p className="text-xs text-slate-500 mt-2">Garantida + 70% das Ordens ativas registradas hoje em andamento técnico.</p>
              </div>

              {/* Box 3 */}
              <div className="bg-slate-950 p-5 rounded-2xl border border-slate-850">
                <span className="text-xs font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded">EXPECTATIVA MÁXIMA</span>
                <p className="text-4xl font-mono font-black text-blue-400 mt-4">R$ {forecast.expected.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                <p className="text-xs text-slate-500 mt-2">Provável + 45% dos orçamentos abertos sem resposta + visitas agendadas.</p>
              </div>
            </div>

            {/* Range visual slider progress */}
            <div className="mt-8 space-y-3.5">
              <div className="flex justify-between items-center text-xs font-bold font-mono">
                <span className="text-emerald-400">R$ {forecast.guaranteed.toFixed(0)}</span>
                <span className="text-amber-500">Alvo Provável: R$ {forecast.probable.toFixed(0)}</span>
                <span className="text-blue-400">Meta Alta: R$ {forecast.expected.toFixed(0)}</span>
              </div>
              <div className="w-full bg-slate-950 h-3 rounded-full overflow-hidden relative border border-slate-850">
                <div className="absolute left-0 top-0 h-full bg-emerald-500" style={{ width: `${Math.min(100, (forecast.guaranteed / forecast.expected) * 100)}%` }} />
                <div className="absolute left-0 top-0 h-full bg-amber-500 opacity-60" style={{ width: `${Math.min(100, (forecast.probable / forecast.expected) * 100)}%` }} />
              </div>
            </div>
          </div>

          {/* Opportunities center */}
          <div className="bg-slate-900 rounded-2xl p-6 border border-slate-850">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4 mb-4">
              <div>
                <h3 className="font-bold text-white text-base">Central de Captação e Oportunidades Preventivas</h3>
                <p className="text-xs text-slate-400">Gatilhos geradores de receita automática disparados ao detectar clientes sem revisões programadas preventivas.</p>
              </div>
              <span className="text-xs font-bold font-mono text-amber-500 bg-amber-500/5 px-3 py-1.5 border border-amber-500/15 rounded-full">{opportunityEquipments.length} Ativos qualificados</span>
            </div>

            <div className="grid md:grid-cols-2 gap-6 items-center">
              <div className="space-y-4">
                <div className="bg-slate-950 p-4 rounded-xl border border-slate-850 flex gap-3.5 items-center">
                  <div className="p-3 bg-emerald-500/15 text-emerald-400 rounded-xl shrink-0 font-extrabold text-lg">R$</div>
                  <div>
                    <span className="text-[10px] text-slate-500 block uppercase font-bold tracking-wider">Potencial de Faturamento Retido</span>
                    <strong className="text-2xl font-mono text-white">R$ {potentialOpportRev.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-950 border border-slate-850 space-y-2">
                  <p className="text-xs font-bold text-slate-300">Como funciona o resgate preventivo?</p>
                  <p className="text-xs text-slate-400 leading-relaxed font-light">O robô identifica aparelhos cuja última revisão foi a mais de 180 dias e sugere manutenção preventiva. O sistema prepara mensagens prontas de WhatsApp para envio direto pelo operador.</p>
                </div>

                <button
                  onClick={startAutomatedCampaign}
                  disabled={isCampaignRunning || opportunityEquipments.length === 0}
                  className="w-full py-3 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-black rounded-xl transition-all shadow-lg hover:shadow-xl hover:shadow-amber-500/10 cursor-pointer text-center uppercase tracking-wider"
                >
                  {isCampaignRunning ? "Disparando Campanha..." : "Iniciar Campanha Pronta"}
                </button>
              </div>

              {/* Feed logs campaign */}
              <div className="bg-slate-950 rounded-2xl p-4 border border-slate-850 max-h-64 overflow-y-auto space-y-2">
                <p className="text-[10px] uppercase font-bold font-mono tracking-wider text-slate-500">Registro de Atividades de Resgate:</p>
                {activeCampaignLog.length === 0 ? (
                  <p className="text-xs text-slate-600 italic py-10 text-center">Nenhuma campanha em execução. Clique ao lado para iniciar.</p>
                ) : (
                  <div className="space-y-2">
                    {activeCampaignLog.map((log, i) => (
                      <div key={i} className="text-[11px] font-mono text-slate-400 bg-slate-900 border border-slate-850/80 p-2.5 rounded-lg leading-relaxed">
                        {log}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'billing' && (
        <div className="space-y-6">
          {/* Top Row: Comparative Revenue and inactive clients metrics */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Last 30 Days Card */}
            <div className="bg-slate-900 rounded-3xl p-6 border border-slate-850 relative overflow-hidden flex flex-col justify-between">
              <div className="absolute right-0 top-0 w-32 h-32 bg-amber-500/5 blur-[50px] pointer-events-none" />
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Últimos 30 Dias</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                    billingMetrics.percentChange >= 0 
                      ? 'bg-emerald-500/10 text-emerald-400' 
                      : 'bg-rose-500/10 text-rose-400 animate-pulse'
                  }`}>
                    {billingMetrics.percentChange >= 0 ? '▲' : '▼'} {Math.abs(billingMetrics.percentChange).toFixed(1)}%
                  </span>
                </div>
                <p className="text-4xl font-mono font-black text-white pt-2">
                  R$ {billingMetrics.current30DaysValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
              </div>
              <div className="border-t border-slate-850/80 pt-4 mt-6 text-xs text-slate-500 flex items-center justify-between font-medium font-sans">
                <span>Período anterior:</span>
                <span className="font-mono text-slate-400">R$ {billingMetrics.prev30DaysValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
              </div>
            </div>

            {/* Historical Monthly Average Card */}
            <div className="bg-slate-900 rounded-3xl p-6 border border-slate-850 relative overflow-hidden flex flex-col justify-between">
              <div className="space-y-1">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Média Histórica Mensal</span>
                <p className="text-4xl font-mono font-black text-amber-500 pt-2">
                  R$ {billingMetrics.historicalAverageMonth.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
              </div>
              <p className="text-[11px] text-slate-500 leading-normal mt-6 font-light">
                Valor médio de referência computado com base em todos os registros históricos de receitas do caixa.
              </p>
            </div>

            {/* Inactive Clients Card */}
            <div className="bg-slate-900 rounded-3xl p-6 border border-slate-850 relative overflow-hidden flex flex-col justify-between sm:col-span-2 lg:col-span-1">
              <div className="space-y-1">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Clientes Inativos Detectados</span>
                <p className="text-4xl font-mono font-black text-rose-500 pt-2">
                  {inactiveClients.length} Clientes
                </p>
              </div>
              <p className="text-[11px] text-slate-500 leading-normal mt-6 font-light">
                Contatos mapeados sem movimentação ou ordens concluídas nos últimos 180 dias terrestres.
              </p>
            </div>
          </div>

          {/* Revenue Drop Dynamic Alert Banner */}
          {billingMetrics.isDrop ? (
            <div className="bg-rose-500/10 border-2 border-rose-500/20 rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row items-start gap-4 relative overflow-hidden">
              <div className="absolute right-0 top-0 w-64 h-64 bg-rose-500/5 blur-[80px] pointer-events-none" />
              <div className="p-3 bg-rose-500/10 text-rose-400 rounded-2xl shrink-0">
                <AlertTriangle className="w-6 h-6 animate-pulse" />
              </div>
              <div className="space-y-1.5 relative z-10">
                <h4 className="text-sm font-black text-rose-400 uppercase tracking-wider">Atenção Automatizada: Alerta de Queda de Faturamento!</h4>
                <p className="text-xs text-slate-300 leading-relaxed font-light">
                  A receita dos últimos 30 dias (<strong>R$ {billingMetrics.current30DaysValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>) apresentou uma queda real de <strong className="text-rose-400">{Math.abs(billingMetrics.percentChange).toFixed(1)}%</strong> se comparada ao ciclo antecedente (<strong>R$ {billingMetrics.prev30DaysValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>). Ações técnicas recomendadas: Disparar cupons de reengajamento imediatamente.
                </p>
              </div>
            </div>
          ) : (
            <div className="bg-emerald-500/5 border border-emerald-500/15 rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row items-start gap-4 relative overflow-hidden">
              <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-2xl shrink-0">
                <TrendingUp className="w-6 h-6" />
              </div>
              <div className="space-y-1.5 relative z-10">
                <h4 className="text-sm font-black text-emerald-400 uppercase tracking-wider">Desempenho Financeiro Sob Controle</h4>
                <p className="text-xs text-slate-300 leading-relaxed font-light">
                  Sua receita dos últimos 30 dias está em ritmo saudável e estável em relação aos ciclos passados (variação de <strong className="text-emerald-400">{billingMetrics.percentChange >= 0 ? '+' : ''}{billingMetrics.percentChange.toFixed(1)}%</strong>). Continue prestando assistência e utilize os atalhos abaixo para recuperar clientes inativos dormentes e reaquecer o fluxo de caixa.
                </p>
              </div>
            </div>
          )}

          {/* Customer Recovery Workspace Split */}
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Section A: Inactive client list */}
            <div className="bg-slate-900 rounded-3xl p-6 border border-slate-850 flex flex-col justify-between">
              <div className="space-y-4">
                <div>
                  <h3 className="font-bold text-white text-base">Mapeamento de Inativos Dormentes ({inactiveClients.length})</h3>
                  <p className="text-xs text-slate-400 font-light mt-0.5">Clique para enviar um convite customizado de reativação via WhatsApp</p>
                </div>

                {inactiveClients.length === 0 ? (
                  <div className="text-center py-12 text-slate-500 bg-slate-950 rounded-2xl border border-slate-850">
                    <p className="text-xs font-medium">Incrível! Nenhum cliente ocioso ou em risco detectado.</p>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
                    {inactiveClients.map((client) => {
                      const clientOrders = orders.filter(o => o.clientId === client.id);
                      const lastOS = clientOrders.length > 0 ? clientOrders[clientOrders.length - 1] : null;
                      const scoreData = calculateClientScore(client);
                      
                      return (
                        <div key={client.id} className="bg-slate-950 p-4 rounded-2xl border border-slate-850/80 flex items-center justify-between gap-4 hover:border-slate-800 transition">
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="text-xs font-bold text-white truncate">{client.name}</h4>
                              <span className={`text-[8px] font-extrabold px-1.5 py-0.5 rounded ${scoreData.color}`}>
                                {scoreData.tier.toUpperCase()}
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-500 truncate leading-none">
                              Última O.S: {lastOS ? lastOS.service.substring(0, 35) + '...' : 'Sem registro'}
                            </p>
                            <p className="text-[10px] text-slate-400">
                              Adicionado em: {client.dateAdded.split('-').reverse().join('/')}
                            </p>
                          </div>

                          <a
                            href={getWhatsAppRecoveryLink(client)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-black px-3 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shrink-0"
                          >
                            <Smartphone className="w-3.5 h-3.5" />
                            <span>Contatar</span>
                          </a>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Section B: Automated campaign simulation */}
            <div className="bg-slate-900 rounded-3xl p-6 border border-slate-850 flex flex-col justify-between">
              <div className="space-y-4">
                <div>
                  <h3 className="font-bold text-white text-base">Campanha Inteligente de Recuperação</h3>
                  <p className="text-xs text-slate-400 font-light mt-0.5">Disparador automático em lote simulando integrações de marketing</p>
                </div>

                <div className="bg-slate-950 p-4 rounded-2xl border border-slate-850 space-y-3 leading-relaxed">
                  <span className="text-[9px] font-bold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded">MÉTRICAS FASE 2 APLICADAS</span>
                  <p className="text-xs text-slate-300 font-light">
                    O robô analisa o histórico de compras, a categoria do cliente e sugere um desconto de reengajamento customizado. Por exemplo:
                  </p>
                  <ul className="text-[11px] text-slate-400 space-y-1.5 list-disc pl-4 font-light">
                    <li>Oferta de 20% de manutenção preventiva baseada nos equipamentos ligados à conta.</li>
                    <li>Notificações de WhatsApp prontas com taxa de abertura superior a 80%.</li>
                    <li>Relação automatizada de cupons exclusivos com validade delimitada em 7 dias terrestres.</li>
                  </ul>
                </div>

                {/* Console view for simulated run */}
                <div className="bg-slate-950 rounded-2xl p-4 border border-slate-850 max-h-52 overflow-y-auto space-y-2">
                  <p className="text-[9px] uppercase font-bold font-mono tracking-wider text-slate-500">Fluxo do Robô de Reengajamento:</p>
                  {recoveryCampaignLog.length === 0 ? (
                    <p className="text-xs text-slate-650 italic py-12 text-center select-none font-light">Nenhuma campanha em execução no momento. Ative o piloto ao lado.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {recoveryCampaignLog.map((log, i) => (
                        <div key={i} className="text-[10px] font-mono text-slate-400 bg-slate-900 border border-slate-850/60 p-2 rounded-lg leading-relaxed">
                          {log}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={startRecoveryCampaign}
                disabled={isRecoveryCampaignRunning || inactiveClients.length === 0}
                className="w-full mt-4 py-3 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-black rounded-xl transition-all shadow-lg hover:shadow-amber-500/10 cursor-pointer text-center uppercase tracking-wider block"
              >
                {isRecoveryCampaignRunning ? "Executando Disparos..." : "Simular Campanha de Recuperação"}
              </button>
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'budget' && (
        <div className="grid md:grid-cols-2 gap-6">
          {/* Smart estimator wizard */}
          <div className="bg-slate-900 rounded-2xl p-6 border border-slate-850 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <span className="text-xs font-bold text-amber-500 bg-amber-500/10 px-2.5 py-1 border border-amber-500/20 rounded-full font-mono">ASSISTENTE COMERCIAL</span>
              <h3 className="text-lg font-black text-white">Wagner, selecione um atalho rápido ou descreva o serviço técnico:</h3>
              <p className="text-xs text-slate-400">Insira materiais e escopo para prever custos, sugerir preço calibrado ao mercado paulista e auferir taxas de lucro.</p>
              
              <div className="flex flex-wrap gap-1.5 pt-2">
                {budgetTemplates.map((bt, i) => (
                  <button
                    key={i}
                    onClick={() => setBudgetDesc(bt.text)}
                    className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-slate-950 border border-slate-850 text-slate-400 hover:text-white cursor-pointer hover:bg-slate-900 transition-all"
                  >
                    {bt.label}
                  </button>
                ))}
              </div>

              <div className="space-y-2 pt-2">
                <label className="text-[11px] uppercase tracking-wider text-slate-400 font-bold block">Descrição do Escopo do Serviço:</label>
                <textarea
                  value={budgetDesc}
                  onChange={(e) => setBudgetDesc(e.target.value)}
                  placeholder="Ex: Instalação de ar condicionado split inverter 9000 BTUs..."
                  className="w-full bg-slate-950 border border-slate-850 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-amber-500/50 min-h-[100px] leading-relaxed resize-none"
                />
              </div>
            </div>

            <button
              onClick={handleEstimateBudget}
              disabled={isEstimating || !budgetDesc.trim()}
              className="w-full py-3 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-black rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-amber-500/10"
            >
              {isEstimating ? (
                <>
                  <Clock className="w-4 h-4 animate-spin text-slate-950" />
                  <span>Analisando Margem de Lucro...</span>
                </>
              ) : (
                <>
                  <Percent className="w-4 h-4 text-slate-950" />
                  <span>Sugerir Valor e Materiais</span>
                </>
              )}
            </button>
          </div>

          {/* Suggestion panel details */}
          <div className="bg-slate-900 rounded-2xl p-6 border border-slate-850">
            {budgetResults ? (
              <div className="space-y-5">
                <div>
                  <h4 className="font-extrabold text-white text-sm">Estruturação Recomendada de Orçamento</h4>
                  <p className="text-[11px] text-slate-500 mt-1 font-mono uppercase tracking-wider">Cálculo preditivo de margem comercial e eficiência de rotina</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-850 text-center">
                    <span className="text-[9px] text-slate-500 block uppercase font-bold">Valor de Mercado Sugerido</span>
                    <strong className="text-2xl font-mono text-emerald-400 block mt-2">R$ {budgetResults.suggestedValue.toFixed(2)}</strong>
                    <span className="text-[9px] text-slate-400 mt-1.5 block">Preço de Fechamento Recomendado</span>
                  </div>

                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-850 text-center">
                    <span className="text-[9px] text-slate-500 block uppercase font-bold">Rendimento / Margem Líquida</span>
                    <strong className="text-2xl font-mono text-white block mt-2">{budgetResults.margin}</strong>
                    <span className="text-[9px] text-slate-400 mt-1.5 block">Lucro: R$ {budgetResults.netProfit.toFixed(2)}</span>
                  </div>
                </div>

                <div className="bg-slate-950 rounded-xl p-4 border border-slate-850 space-y-3">
                  <div className="flex justify-between items-center text-[10px] font-extrabold uppercase text-slate-500 font-mono tracking-wider col-span-2 border-b border-slate-900 pb-2">
                    <span>Kit de Insumos & Peças Recomendado</span>
                    <span>Preço total: R$ {budgetResults.materialsTotal.toFixed(2)}</span>
                  </div>
                  
                  <div className="divide-y divide-slate-900">
                    {budgetResults.materials.map((m: any, i: number) => (
                      <div key={i} className="py-2 flex justify-between items-center text-xs">
                        <span className="text-slate-300 font-light">{m.name}</span>
                        <span className="font-mono text-slate-400 font-bold">{m.qty}x • R$ {m.price.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-3 bg-amber-500/5 rounded-xl border border-amber-500/10 flex items-center gap-3">
                  <Clock className="w-5 h-5 text-amber-500 shadow-sm shrink-0" />
                  <div>
                    <span className="text-[9px] text-slate-500 block font-bold uppercase">Tempo de Execução técnico estimado:</span>
                    <p className="text-xs font-bold text-slate-200 mt-0.5">{budgetResults.time}</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center py-10 text-slate-500 space-y-3">
                <Percent className="w-12 h-12 text-slate-700 animate-pulse" />
                <div>
                  <p className="text-sm font-bold text-slate-400">Pronto para Análise de Margem</p>
                  <p className="text-xs text-slate-500 font-light mt-1 max-w-xs">Carregue um template ou descreva o escopo técnico para testar viabilidade e prever insumos e lucros.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {activeSubTab === 'contracts' && (
        <div className="grid md:grid-cols-2 gap-6">
          {/* Contracts setup configuration options */}
          <div className="bg-slate-900 rounded-2xl p-6 border border-slate-850 space-y-4">
            <span className="text-xs font-bold text-amber-500 bg-amber-500/10 px-2.5 py-1 border border-amber-500/20 rounded-full font-mono text-center">EMISSOR OFICIAL</span>
            <h3 className="text-base font-extrabold text-white">Mapeamento de Contrato de Ordem de Serviço</h3>
            <p className="text-xs text-slate-400">Preencha e gere termos de responsabilidade técnica de forma rápida e oficial baseada em cliente.</p>
            
            <div className="space-y-4 pt-2">
              <div className="space-y-1">
                <label className="text-[11px] uppercase font-bold text-slate-400 block">Tipo do Documento Corporativo:</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => setContractType('garantias')}
                    className={`py-2 text-xs font-bold rounded-lg border cursor-pointer transition-all ${
                      contractType === 'garantias' 
                        ? 'bg-amber-505 bg-amber-500 text-slate-950 border-amber-500' 
                        : 'bg-slate-950 border-slate-850 text-slate-400 hover:text-white'
                    }`}
                  >
                    Garantias
                  </button>
                  <button
                    onClick={() => setContractType('contratos')}
                    className={`py-2 text-xs font-bold rounded-lg border cursor-pointer transition-all ${
                      contractType === 'contratos' 
                        ? 'bg-amber-505 bg-amber-500 text-slate-950 border-amber-500' 
                        : 'bg-slate-950 border-slate-850 text-slate-400 hover:text-white'
                    }`}
                  >
                    Contratos
                  </button>
                  <button
                    onClick={() => setContractType('termos')}
                    className={`py-2 text-xs font-bold rounded-lg border cursor-pointer transition-all ${
                      contractType === 'termos' 
                        ? 'bg-amber-505 bg-amber-500 text-slate-950 border-amber-500' 
                        : 'bg-slate-950 border-slate-850 text-slate-400 hover:text-white'
                    }`}
                  >
                    Termos de Uso
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] uppercase font-bold text-slate-400 block">Cliente Vinculado:</label>
                <select
                  value={contractClient}
                  onChange={(e) => setContractClient(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-850 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-amber-500/50 cursor-pointer"
                >
                  <option value="">Selecione o Cliente...</option>
                  {clients.map(c => (
                    <option key={c.id} value={c.id}>{c.name} ({c.category})</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] uppercase font-bold text-slate-400 block">Ordem de Serviço Referencial (Opcional):</label>
                <select
                  value={contractOS}
                  onChange={(e) => setContractOS(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-850 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-amber-500/50 cursor-pointer"
                >
                  <option value="">Selecione a Ordem...</option>
                  {orders.filter(o => o.clientId === contractClient).map(o => (
                    <option key={o.id} value={o.id}>{o.osNumber} - {o.service} (R$ {o.totalValue.toFixed(0)})</option>
                  ))}
                </select>
              </div>

              <button
                onClick={handleGenerateContract}
                className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black transition-all cursor-pointer text-center"
              >
                Gerar Termo Corporativo Preenchido
              </button>
            </div>
          </div>

          {/* Printable visualizer */}
          <div className="bg-slate-900 rounded-2xl p-6 border border-slate-850">
            {generatedContractHTML ? (
              <div className="space-y-4">
                <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest font-mono">Visualizador Impressão</span>
                  <button
                    onClick={() => window.print()}
                    className="p-1 px-3 bg-slate-800 hover:bg-slate-700 rounded-lg text-[10px] font-bold text-slate-200 border border-slate-850 transition flex items-center gap-1 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Imprimir</span>
                  </button>
                </div>

                {/* Printable formal document sheet */}
                <div className="bg-slate-950 p-6 rounded-xl border border-slate-850 text-slate-300 space-y-4 text-[11px] leading-relaxed font-sans max-h-96 overflow-y-auto print-card">
                  <div className="text-center font-bold uppercase border-b border-slate-900 pb-3 text-xs text-white">
                    {generatedContractHTML.type === 'garantias' && "CERTIFICADO DE GARANTIA TÉCNICA E TERMOS"}
                    {generatedContractHTML.type === 'contratos' && "CONTRATO PARTICULAR DE PRESTAÇÃO DE SERVIÇOS"}
                    {generatedContractHTML.type === 'termos' && "TERMO DE COMPROMISSO E DECLARAÇÃO DE SERVIÇO"}
                  </div>

                  <div className="space-y-1">
                    <p className="font-bold text-slate-200">CONTRATADA (EMPRESA):</p>
                    <p className="font-mono">Razão Social: {generatedContractHTML.business.name}</p>
                    <p className="font-mono">CNPJ: {generatedContractHTML.business.cnpj} • Tel: {generatedContractHTML.business.phone}</p>
                    <p className="font-mono">Local: {generatedContractHTML.business.address}</p>
                  </div>

                  <div className="space-y-1 pt-2 border-t border-slate-900">
                    <p className="font-bold text-slate-200">CONTRATANTE / CLIENTE:</p>
                    <p>Nome/Razão: {generatedContractHTML.client.name}</p>
                    <p className="font-mono">CPF/CNPJ: {generatedContractHTML.client.cpfCnpj} • Tel: {generatedContractHTML.client.phone}</p>
                    <p>Endereço: {generatedContractHTML.client.address}</p>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-slate-900">
                    <p className="font-bold text-slate-200">DO OBJETO DO SERVIÇO:</p>
                    <p>
                      O presente documento confirma que em {generatedContractHTML.date} foi concluído o serviço de:
                    </p>
                    <div className="p-2.5 bg-slate-900 rounded border border-slate-850 font-bold text-slate-200">
                      {generatedContractHTML.os?.service || "Visita de Higienização técnica de Rotina"}
                    </div>
                    {generatedContractHTML.os && (
                      <p className="font-mono font-bold text-emerald-400">Total Pago/Faturado: R$ {generatedContractHTML.os.totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} (Ordem de Serviço {generatedContractHTML.os.osNumber})</p>
                    )}
                  </div>

                  <div className="space-y-1 pt-2 border-t border-slate-900 font-light">
                    <p className="font-bold text-slate-200 uppercase">Cláusulas de Cobertura e Vigência:</p>
                    {generatedContractHTML.type === 'garantias' && (
                      <p>
                        A prestadora assegura ao contratante garantia de 90 dias a contar da presente data sobre todo e qualquer defeito inerente à mão de obra e instalação acima identificada.
                        Excluem-se de coberturas: danos provocados por oscilação severa de rede elétrica local ou manuseio técnico impróprio de terceiros não qualificados.
                      </p>
                    )}
                    {generatedContractHTML.type === 'contratos' && (
                      <p>
                        O prestador se responsabiliza integralmente pelo fornecimento de equipamentos de proteção individual EPI aplicados ao local, cumprindo com a agenda e materiais pré-combinados. 
                        Qualquer aditivo contratual de peças sobressalentes necessitará de pré-aprovação de orçamento via fone.
                      </p>
                    )}
                    {generatedContractHTML.type === 'termos' && (
                      <p>
                        O cliente declara que vistoriou pessoalmente o pleno funcionamento físico e resfriamento térmico dos equipamentos após a conclusão e liberação do técnico Wagner responsável, aceitando integralmente.
                      </p>
                    )}
                  </div>

                  {/* Simulated signatures */}
                  <div className="grid grid-cols-2 gap-6 pt-6 border-t border-slate-900 text-center font-mono">
                    <div className="space-y-6">
                      <div className="h-6 border-b border-slate-800"></div>
                      <p className="text-[9px] text-slate-400 uppercase">Assinatura do Cliente</p>
                    </div>

                    <div className="space-y-6">
                      <div className="h-6 border-b border-slate-800 font-serif italic text-amber-500 font-bold">W. Arespec</div>
                      <p className="text-[9px] text-slate-400 uppercase">Técnico Responsável</p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center py-10 text-slate-500 space-y-3">
                <FileText className="w-12 h-12 text-slate-700 animate-pulse" />
                <div>
                  <p className="text-sm font-bold text-slate-400">Pronto para Emissão de Termos</p>
                  <p className="text-xs text-slate-500 font-light mt-1 max-w-xs">Selecione o Cliente de interesse e clique em Gerar para ver o contrato preenchido legível ideal para impressão física.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {activeSubTab === 'whatsapp' && (
        <div className="space-y-6">
          {/* Sub-modes layout keys selector */}
          <div className="bg-slate-900 p-1.5 rounded-2xl border border-slate-850 flex gap-2 max-w-sm no-print">
            <button
              onClick={() => setWaMode('simulator')}
              className={`flex-1 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                waMode === 'simulator' 
                  ? 'bg-amber-500 text-slate-950 shadow-md' 
                  : 'text-slate-400 hover:text-white hover:bg-slate-850'
              }`}
            >
              Automação / Simulador
            </button>
            <button
              onClick={() => setWaMode('official')}
              className={`flex-1 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                waMode === 'official' 
                  ? 'bg-emerald-500 text-slate-950 shadow-md' 
                  : 'text-slate-400 hover:text-white hover:bg-slate-850'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              API Oficial (Meta)
            </button>
          </div>

          {waMode === 'simulator' && (
            <div className="grid md:grid-cols-2 gap-6 pb-6 animate-fade-in">
              {/* Smartphone visual frame mockup */}
              <div className="bg-slate-900 rounded-3xl p-4 border border-slate-850 flex flex-col items-center justify-center">
                {/* Phone Body */}
                <div className="w-full max-w-[310px] bg-slate-950 border-8 border-slate-800 rounded-[35px] h-[520px] shadow-2xl relative flex flex-col justify-between overflow-hidden">
                  {/* Speaker Top Notch */}
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 w-28 h-5 bg-slate-800 rounded-b-xl z-20 flex justify-center items-center">
                    <div className="w-8 h-1 bg-slate-900 rounded-full" />
                  </div>

                  {/* Chat Header */}
                  <div className="bg-[#075e54] text-white p-3 pt-6 flex items-center gap-2 shrink-0 z-10 select-none">
                    <div className="w-6 h-6 rounded-full bg-slate-300 font-black text-slate-850 text-[10px] flex items-center justify-center">L</div>
                    <div>
                      <p className="text-xs font-bold leading-none">LifeOS Pro Bot</p>
                      <span className="text-[8px] text-teal-100 opacity-90 block mt-0.5 animate-pulse">online • WhatsApp Business</span>
                    </div>
                  </div>

                  {/* Messages Body */}
                  <div className="flex-1 bg-[#efeae2] p-3 overflow-y-auto space-y-3.5 font-sans select-none scrollbar-none">
                    {waMessages.map((m, idx) => (
                      <div key={idx} className={`max-w-[85%] rounded-xl p-2.5 text-[10px] shadow-xs relative ${
                        m.role === 'system' ? 'mx-auto text-center bg-slate-250 text-slate-500/80 text-[8px] uppercase tracking-normal p-1 max-w-[95%]' :
                        m.role === 'bot' ? 'bg-white mr-auto text-slate-850 border border-slate-200' :
                        'bg-[#dcf8c6] ml-auto text-slate-850 text-right'
                      }`}>
                        {/* Formatting mock Markdown stars inside WhatsApp */}
                        <p className="whitespace-pre-wrap leading-relaxed text-left">
                          {m.content.split('\n').map((line: string, i: number) => {
                            let formattedLine = line;
                            // Simplistic bold formatting helper for WhatsApp stars
                            const splits = formattedLine.split(/\*(.*?)\*/g);
                            if (splits.length > 1) {
                              return (
                                <span key={i} className="block">
                                  {splits.map((segment, sIdx) => sIdx % 2 === 1 ? <strong key={sIdx} className="font-extrabold">{segment}</strong> : segment)}
                                </span>
                              );
                            }
                            return <span key={i} className="block">{line}</span>;
                          })}
                        </p>
                      </div>
                    ))}
                    {isWaTyping && (
                      <div className="bg-white mr-auto rounded-xl p-2 text-slate-500 text-[9px] animate-pulse max-w-[40%]">
                        Rascunhando...
                      </div>
                    )}
                  </div>

                  {/* Quick Simulator Inputs buttons footer inside Phone */}
                  <div className="bg-slate-900 p-2 border-t border-slate-800 shrink-0 z-10">
                    <p className="text-[9px] uppercase font-bold text-slate-500 text-center mb-1 select-none font-mono">Enviar mensagem simuladora rápida:</p>
                    <div className="grid grid-cols-3 gap-1">
                      <button
                        onClick={() => simulateWhatsAppQuery("Quanto faturei este mês?")}
                        disabled={isWaTyping}
                        className="p-1 px-1.5 bg-[#128c7e] hover:bg-[#075e54] text-white rounded font-bold text-[9px] cursor-pointer"
                      >
                        Faturamento
                      </button>
                      <button
                        onClick={() => simulateWhatsAppQuery("Apresente a agenda de hoje")}
                        disabled={isWaTyping}
                        className="p-1 px-1.5 bg-[#128c7e] hover:bg-[#075e54] text-white rounded font-bold text-[9px] cursor-pointer"
                      >
                        Agenda Dia
                      </button>
                      <button
                        onClick={() => simulateWhatsAppQuery("Existem alertas preventivos?")}
                        disabled={isWaTyping}
                        className="p-1 px-1.5 bg-[#128c7e] hover:bg-[#075e54] text-white rounded font-bold text-[9px] cursor-pointer"
                      >
                        Alertas Prev.
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Demonstration instructions */}
              <div className="bg-slate-900 rounded-2xl p-6 border border-slate-850 flex flex-col justify-between space-y-4">
                <div className="space-y-4">
                  <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 border border-emerald-500/20 rounded-full font-mono">ECOSSISTEMA WA INTEGRADO</span>
                  <h3 className="text-base font-extrabold text-white">Integração do Operador com WhatsApp Oficial</h3>
                  <p className="text-xs text-slate-400 leading-relaxed font-light">
                    Com o assistente de WhatsApp do LifeOS Pro, seu número opera sob um agente conversacional autônomo. O prestador de serviço consegue verificar métricas de qualquer lugar sem precisar gastar franquia carregando aplicativos.
                  </p>
                  
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-850 space-y-3.5">
                    <p className="text-xs font-bold text-amber-500">Benefícios chave testados por startups:</p>
                    <ul className="text-xs text-slate-400 space-y-2 font-light list-disc pl-4 leading-relaxed">
                      <li><strong>Acesso off-app:</strong> Verifique seu caixa, ordens ativas e pendências mandando apenas mensagem curta.</li>
                      <li><strong>Lembrete preventivo:</strong> O robô gera alertas estruturados e disponibiliza relatórios de faturamento proativos diários.</li>
                      <li><strong>Sem fricção técnica:</strong> Zero configuração complexa de gateways telefônicos. A fita de WhatsApp opera consolidada em nuvem.</li>
                    </ul>
                  </div>
                </div>
                
                <div className="p-3 bg-emerald-500/5 rounded-xl border border-emerald-500/10 flex items-center gap-3">
                  <CheckCircle className="w-5 h-5 text-emerald-500 shadow-xs shrink-0" />
                  <div>
                    <span className="text-[10px] text-slate-400 block font-bold uppercase">Integração do LifeOS WhatsApp</span>
                    <p className="text-xs text-slate-500 font-light mt-0.5">Operações de simulação ativas e espelhadas em base local de dados.</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {waMode === 'official' && (
            <div className="grid lg:grid-cols-12 gap-6 pb-6 animate-fade-in">
              {/* Left Column - 5 cols: Credentials and Connection Status */}
              <div className="lg:col-span-5 space-y-6">
                <div className="bg-slate-900 rounded-2xl p-6 border border-slate-850 space-y-4">
                  <div>
                    <h3 className="text-sm font-extrabold text-white">Configuração da API Oficial</h3>
                    <p className="text-[11px] text-slate-400 font-light mt-0.5">Informe as credenciais do Meta Developers para disparos reais pelo LifeOS Pro.</p>
                  </div>

                  <div className="space-y-3 pt-2">
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">ID do Telefone de Envio (Phone Number ID):</label>
                      <input
                        type="text"
                        placeholder="Ex: 104847293022"
                        value={waPhoneNumberIdState}
                        onChange={(e) => setWaPhoneNumberIdState(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-850 text-xs text-white p-3 rounded-lg focus:border-emerald-500 focus:outline-none font-mono"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">ID da Conta Business (WABA ID):</label>
                      <input
                        type="text"
                        placeholder="Ex: 958293028301"
                        value={waAccountIdState}
                        onChange={(e) => setWaAccountIdState(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-850 text-xs text-white p-3 rounded-lg focus:border-emerald-500 focus:outline-none font-mono"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Token de Acesso (Bearer Token da Meta):</label>
                      <input
                        type="password"
                        placeholder="Para fins de segurança, seu token fica ocultado..."
                        value={waAccessTokenState}
                        onChange={(e) => setWaAccessTokenState(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-850 text-xs text-white p-3 rounded-lg focus:border-emerald-500 focus:outline-none font-mono"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2">
                      <button
                        onClick={handleClearWaConfig}
                        className="py-2 px-3 bg-slate-950 hover:bg-slate-850 border border-slate-850 text-slate-400 hover:text-white rounded-xl text-xs font-bold cursor-pointer transition text-center"
                      >
                        Limpar API
                      </button>
                      <button
                        onClick={() => handleSaveWaConfig(waAccessTokenState, waPhoneNumberIdState, waAccountIdState)}
                        disabled={waConnectionStatus === 'connecting'}
                        className="py-2 px-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-xs font-black cursor-pointer transition text-center uppercase tracking-wide disabled:opacity-50"
                      >
                        {waConnectionStatus === 'connecting' ? "Vinculando..." : "Salvar & Vincular"}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Connection Status Panel */}
                <div className="bg-slate-900 rounded-2xl p-6 border border-slate-850 space-y-4">
                  <h4 className="text-[10px] uppercase font-extrabold text-slate-400 tracking-wider font-mono">Status do Link de Comunicação</h4>
                  
                  {waConnectionStatus === 'success' && (
                    <div className="space-y-3">
                      <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center gap-3">
                        <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-pulse shrink-0" />
                        <div>
                          <p className="text-xs font-bold text-emerald-400">Canal Homologado & Ativo</p>
                          <p className="text-[10px] text-slate-400 mt-0.5">As mensagens de lembrete e marketing serão entregues instantaneamente.</p>
                        </div>
                      </div>
                      <div className="bg-slate-950 p-3 rounded-lg border border-slate-850 space-y-1.5 text-[10px] font-mono leading-relaxed">
                        <p><span className="text-slate-500">Razão Meta:</span> <span className="text-white font-bold">{waVerifiedName}</span></p>
                        <p><span className="text-slate-500 font-bold">Telefone Principal:</span> <span className="text-amber-500">{waDisplayPhone}</span></p>
                        <p><span className="text-slate-500">Gateway:</span> <span className="text-slate-400">Meta Cloud V21.0 API</span></p>
                      </div>
                    </div>
                  )}

                  {waConnectionStatus === 'connecting' && (
                    <div className="p-4 bg-slate-950 border border-slate-850 rounded-xl text-center space-y-2 py-6">
                      <div className="w-5 h-5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
                      <p className="text-xs font-medium text-slate-400">Autenticando credenciais no servidor da Meta...</p>
                    </div>
                  )}

                  {waConnectionStatus === 'failed' && (
                    <div className="space-y-3">
                      <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl flex items-center gap-2.5">
                        <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                        <div>
                          <p className="text-xs font-bold text-rose-400 font-sans">Falha na Autenticação</p>
                          <p className="text-[10px] text-slate-400 mt-0.5">As credenciais digitadas foram rejeitadas na API Oficial.</p>
                        </div>
                      </div>
                      <p className="text-[10px] font-mono text-rose-300 leading-relaxed bg-slate-950 p-2.5 border border-rose-950/40 rounded-lg">
                        Motivo: {waConnectionError}
                      </p>
                    </div>
                  )}

                  {waConnectionStatus === 'disconnected' && (
                    <div className="py-4 text-center bg-slate-950 border border-slate-850 rounded-xl space-y-2">
                      <p className="text-xs text-slate-500">Nenhuma chave de produção oficial vinculada no momento.</p>
                      <p className="text-[10px] text-slate-500 max-w-xs mx-auto font-light leading-normal px-2">Seu LifeOS está operando em modo simulação offline. Preencha os campos do desenvolvedor acima para ativar respostas reais no ecossistema.</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column - 7 cols: Dispatcher sandbox or live */}
              <div className="lg:col-span-7 bg-slate-900 rounded-2xl p-6 border border-slate-850 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <div>
                    <h3 className="text-sm font-extrabold text-white">Disparador de Notificações & Campanhas Oficiais</h3>
                    <p className="text-[11px] text-slate-400 font-light mt-0.5">Selecione um cliente para gerar links inteligentes de checkout ou alertas de manutenção ociosa.</p>
                  </div>

                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Cliente Destinatário:</label>
                      <select
                        value={selectedClientForWa}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSelectedClientForWa(val);
                          if (selectedTemplateForWa !== 'custom') {
                            applyWaTemplateMsg(selectedTemplateForWa, val);
                          }
                        }}
                        className="w-full bg-slate-950 border border-slate-850 text-xs text-white p-3 rounded-lg focus:border-emerald-500 focus:outline-none cursor-pointer"
                      >
                        <option value="">Selecione o Cliente...</option>
                        {clients.map(c => (
                          <option key={c.id} value={c.id}>{c.name} ({c.whatsapp || c.phone || 'Sem celular'})</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Gatilho de Mensagem:</label>
                      <select
                        value={selectedTemplateForWa}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSelectedTemplateForWa(val);
                          applyWaTemplateMsg(val, selectedClientForWa);
                        }}
                        className="w-full bg-slate-950 border border-slate-850 text-xs text-white p-3 rounded-lg focus:border-emerald-500 focus:outline-none cursor-pointer"
                      >
                        <option value="custom">Mensagem Customizada (Texto em Branco)</option>
                        <option value="payment">💳 Lembrete de Pagamento com Checkout Seguro</option>
                        <option value="preventive">📅 Alerta de Revisão Preventiva (6 Meses sem visita)</option>
                        <option value="marketing">✨ Cupom Promocional de Retomada (Marketing)</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1 pb-1">
                    <div className="flex items-center justify-between text-[10px] uppercase font-bold text-slate-400">
                      <span>Corpo do WhatsApp:</span>
                      <span className="font-mono text-slate-500">{waCustomMessageBody.length} carácteres</span>
                    </div>
                    <textarea
                      rows={6}
                      value={waCustomMessageBody}
                      onChange={(e) => setWaCustomMessageBody(e.target.value)}
                      placeholder="Olá! Digite sua mensagem aqui ou selecione um dos gatilhos rápidos de cobrança..."
                      className="w-full bg-slate-950 border border-slate-850 text-xs text-white p-3 rounded-lg focus:border-emerald-500 focus:outline-none leading-relaxed font-sans scrollbar-none"
                    />
                  </div>

                  {officialWaSendResult && (
                    <div className={`p-4 rounded-xl border text-xs leading-relaxed ${
                      officialWaSendResult.success 
                        ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
                        : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                    }`}>
                      <p className="font-bold uppercase tracking-wider text-[10px] mb-1">
                        {officialWaSendResult.success ? "✅ Mensagem de Envio Sucesso" : "❌ Falha no Envio API Meta"}
                      </p>
                      <p className="font-light">{officialWaSendResult.message}</p>
                    </div>
                  )}
                </div>

                <div className="pt-2">
                  <div className="p-3 bg-slate-950 rounded-xl border border-slate-850 flex items-start gap-2.5 mb-4 select-none">
                    <Smartphone className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
                    <p className="text-[10px] text-slate-500 leading-normal font-light">
                      <strong>Nota de Sandbox:</strong> Caso sua conta oficial com a Meta esteja sob licença de testes (Sandbox), certifique-se de que o telefone de destino foi previamente adicionado e verificado na lista técnica do Painel de Desenvolvedores da Meta.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const client = clients.find(c => c.id === selectedClientForWa);
                      const finalTo = client ? (client.whatsapp || client.phone) : '';
                      handleSendOfficialWhatsAppMsg(finalTo, waCustomMessageBody);
                    }}
                    disabled={isSendingOfficialWa || !selectedClientForWa || !waCustomMessageBody.trim()}
                    className="w-full py-3 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 disabled:opacity-50 text-slate-950 text-xs font-black rounded-xl cursor-pointer transition uppercase tracking-wider flex items-center justify-center gap-2"
                  >
                    {isSendingOfficialWa ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                        <span>Fazendo Transmissão...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5 text-slate-950" />
                        <span>Disparar via WhatsApp Business API</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

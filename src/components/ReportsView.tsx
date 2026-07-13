import React, { useState, useMemo } from 'react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  PieChart, 
  Pie, 
  Cell,
  AreaChart,
  Area
} from 'recharts';
import { 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  Users, 
  Wrench, 
  FileText, 
  Calendar, 
  Filter, 
  Download, 
  BarChart3, 
  PieChart as PieIcon, 
  AlertTriangle, 
  CheckCircle2, 
  Clock,
  Building,
  ArrowUpRight,
  ArrowDownRight,
  Search,
  Percent,
  Target
} from 'lucide-react';
import { Client, Equipment, OrderOfService, FinancialRecord, BusinessUnit } from '../types';
import jsPDF from 'jspdf';

interface ReportsViewProps {
  clients: Client[];
  equipments: Equipment[];
  orders: OrderOfService[];
  finances: FinancialRecord[];
  businessUnits: BusinessUnit[];
  selectedBusinessUnitId: string;
  onSelectBusinessUnit: (id: string) => void;
  referenceDate?: string;
}

type DateFilterType = 'dia' | 'semana' | 'mes' | 'ano' | 'tudo' | 'personalizado';
type ActiveTabType = 'overview' | 'billing' | 'expenses' | 'maintenance';

export default function ReportsView({
  clients,
  equipments,
  orders,
  finances,
  businessUnits,
  selectedBusinessUnitId,
  onSelectBusinessUnit,
  referenceDate
}: ReportsViewProps) {
  const [dateFilterType, setDateFilterType] = useState<DateFilterType>('tudo');
  
  // Reference date baseline is dynamic or defaults to 2026-07-03
  const REF_DATE_STR = referenceDate || '2026-07-03';
  const refDate = React.useMemo(() => new Date(REF_DATE_STR), [REF_DATE_STR]);

  const defaultStart = React.useMemo(() => {
    const ref = referenceDate || '2026-07-03';
    return ref.substring(0, 8) + '01';
  }, [referenceDate]);

  const defaultEnd = React.useMemo(() => {
    const ref = referenceDate || '2026-07-03';
    const lastDay = new Date(new Date(ref).getFullYear(), new Date(ref).getMonth() + 1, 0).getDate();
    return ref.substring(0, 8) + String(lastDay).padStart(2, '0');
  }, [referenceDate]);

  const [customStartDate, setCustomStartDate] = useState<string>(defaultStart);
  const [customEndDate, setCustomEndDate] = useState<string>(defaultEnd);

  React.useEffect(() => {
    setCustomStartDate(defaultStart);
    setCustomEndDate(defaultEnd);
  }, [defaultStart, defaultEnd]);

  const [activeTab, setActiveTab] = useState<ActiveTabType>('overview');
  const [maintenanceSearch, setMaintenanceSearch] = useState<string>('');
  const [maintenanceStatusFilter, setMaintenanceStatusFilter] = useState<string>('all');

  // 1. Helper to determine if a record's date fits the selected filter
  const isDateInRange = (recordDateStr: string, filterType: DateFilterType): boolean => {
    if (filterType === 'tudo') return true;
    if (!recordDateStr) return false;

    const recDate = new Date(recordDateStr);
    recDate.setHours(0,0,0,0);
    
    const today = new Date(refDate);
    today.setHours(0,0,0,0);

    switch (filterType) {
      case 'dia': {
        return recordDateStr === REF_DATE_STR || recDate.getTime() === today.getTime();
      }
      case 'semana': {
        // Current week of reference date: Monday through Sunday
        const dayOfWeek = today.getDay(); // 0 is Sunday, 1 is Monday...
        const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
        
        const startOfWeek = new Date(today);
        startOfWeek.setDate(today.getDate() + diffToMonday);
        startOfWeek.setHours(0,0,0,0);
        
        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(startOfWeek.getDate() + 6);
        endOfWeek.setHours(23,59,59,999);
        
        return recDate >= startOfWeek && recDate <= endOfWeek;
      }
      case 'mes': {
        const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
        const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59, 999);
        return recDate >= startOfMonth && recDate <= endOfMonth;
      }
      case 'ano': {
        const startOfYear = new Date(today.getFullYear(), 0, 1);
        const endOfYear = new Date(today.getFullYear(), 11, 31, 23, 59, 59, 999);
        return recDate >= startOfYear && recDate <= endOfYear;
      }
      case 'personalizado': {
        if (!customStartDate) return true;
        const start = new Date(customStartDate);
        start.setHours(0,0,0,0);
        const end = customEndDate ? new Date(customEndDate) : new Date();
        end.setHours(23,59,59,999);
        return recDate >= start && recDate <= end;
      }
      default:
        return true;
    }
  };

  // 2. Base Filtered Datasets based on Business Unit AND Date Range
  const filteredOrders = useMemo(() => {
    let dataset = orders;
    if (selectedBusinessUnitId !== 'all') {
      dataset = dataset.filter(o => o.businessUnitId === selectedBusinessUnitId);
    }
    return dataset.filter(o => isDateInRange(o.dateCreated, dateFilterType));
  }, [orders, selectedBusinessUnitId, dateFilterType, customStartDate, customEndDate]);

  const filteredFinances = useMemo(() => {
    let dataset = finances;
    if (selectedBusinessUnitId !== 'all') {
      dataset = dataset.filter(f => f.businessUnitId === selectedBusinessUnitId);
    }
    return dataset.filter(f => isDateInRange(f.date, dateFilterType));
  }, [finances, selectedBusinessUnitId, dateFilterType, customStartDate, customEndDate]);

  const filteredEquipments = useMemo(() => {
    let dataset = equipments;
    if (selectedBusinessUnitId !== 'all') {
      dataset = dataset.filter(e => e.businessUnitId === selectedBusinessUnitId);
    }
    // For maintenance report, we also filter scheduled nextMaintenances if filter is NOT 'tudo'
    if (dateFilterType !== 'tudo') {
      return dataset.filter(e => isDateInRange(e.nextMaintenance, dateFilterType));
    }
    return dataset;
  }, [equipments, selectedBusinessUnitId, dateFilterType, customStartDate, customEndDate]);

  // 3. Compute Metrics
  const metrics = useMemo(() => {
    // Total revenues from finances
    const revenues = filteredFinances
      .filter(f => f.type === 'receita')
      .reduce((sum, f) => sum + f.amount, 0);

    // Total expenses from finances
    const expenses = filteredFinances
      .filter(f => f.type === 'despesa')
      .reduce((sum, f) => sum + f.amount, 0);

    // Total billed via Completed or Paid Service Orders (OS)
    const osBilling = filteredOrders
      .filter(o => o.status === 'Concluído' || o.paymentStatus === 'Pago')
      .reduce((sum, o) => sum + o.totalValue, 0);

    const netCashFlow = revenues - expenses;
    const margin = revenues > 0 ? (netCashFlow / revenues) * 100 : 0;

    // Ticket Médio de OS Concluídas/Pagas
    const completedOrders = filteredOrders.filter(o => o.status === 'Concluído' || o.paymentStatus === 'Pago');
    const ticketMedio = completedOrders.length > 0
      ? completedOrders.reduce((sum, o) => sum + o.totalValue, 0) / completedOrders.length
      : 0;

    // Taxa de Conversão de Orçamentos (todas as OS iniciadas) para concluídas
    const totalBudgets = filteredOrders.length;
    const completedOrdersCount = filteredOrders.filter(o => o.status === 'Concluído').length;
    const conversionRate = totalBudgets > 0
      ? (completedOrdersCount / totalBudgets) * 100
      : 0;

    return {
      revenues,
      expenses,
      osBilling,
      netCashFlow,
      margin,
      ticketMedio,
      conversionRate
    };
  }, [filteredFinances, filteredOrders]);

  // 4. Data Grouping: Faturamento por Cliente (Top 8 clients)
  const billingByClientData = useMemo(() => {
    const clientMap: Record<string, { name: string; total: number; count: number }> = {};
    
    // Sum from completed/paid OS
    filteredOrders
      .filter(o => o.status === 'Concluído' || o.paymentStatus === 'Pago')
      .forEach(o => {
        const name = o.clientName || 'Cliente Indefinido';
        if (!clientMap[name]) {
          clientMap[name] = { name, total: 0, count: 0 };
        }
        clientMap[name].total += o.totalValue;
        clientMap[name].count += 1;
      });

    return Object.values(clientMap)
      .sort((a, b) => b.total - a.total)
      .slice(0, 8);
  }, [filteredOrders]);

  // Helper to categorize service type
  const getServiceTypeCategory = (serviceText: string): string => {
    const text = (serviceText || '').toLowerCase();
    if (text.includes('instala')) return 'Instalação';
    if (text.includes('preventiva') || text.includes('limpeza') || text.includes('higieniza') || text.includes('filtro')) {
      return 'Manutenção Preventiva';
    }
    if (text.includes('corretiva') || text.includes('reparo') || text.includes('substitui') || text.includes('conserto') || text.includes('vazamento') || text.includes('troca')) {
      return 'Conserto / Corretiva';
    }
    return 'Outros Serviços';
  };

  // 5. Data Grouping: Faturamento por Tipo de Serviço
  const billingByServiceTypeData = useMemo(() => {
    const serviceMap: Record<string, { name: string; value: number }> = {
      'Instalação': { name: 'Instalação', value: 0 },
      'Manutenção Preventiva': { name: 'Manutenção Preventiva', value: 0 },
      'Conserto / Corretiva': { name: 'Conserto / Corretiva', value: 0 },
      'Outros Serviços': { name: 'Outros Serviços', value: 0 }
    };

    filteredOrders
      .filter(o => o.status === 'Concluído' || o.paymentStatus === 'Pago')
      .forEach(o => {
        const cat = getServiceTypeCategory(o.service);
        serviceMap[cat].value += o.totalValue;
      });

    return Object.values(serviceMap).filter(item => item.value > 0);
  }, [filteredOrders]);

  // Colors for charts
  const COLORS = ['#f59e0b', '#3b82f6', '#10b981', '#a855f7', '#ec4899', '#3b82f6', '#06b6d4'];

  // 6. Data Grouping: Detalhamento de Despesas por Categoria
  const expensesByCategoryData = useMemo(() => {
    const catMap: Record<string, { name: string; value: number }> = {};
    
    filteredFinances
      .filter(f => f.type === 'despesa')
      .forEach(f => {
        const cat = f.category || 'Outros';
        if (!catMap[cat]) {
          catMap[cat] = { name: cat, value: 0 };
        }
        catMap[cat].value += f.amount;
      });

    return Object.values(catMap).sort((a, b) => b.value - a.value);
  }, [filteredFinances]);

  // 7. Data Grouping: Fluxo de Caixa Histórico (by date chronologically)
  const historicalCashFlowData = useMemo(() => {
    const dateMap: Record<string, { date: string; receitas: number; despesas: number; saldo: number }> = {};

    filteredFinances.forEach(f => {
      const dateKey = f.date; // YYYY-MM-DD
      if (!dateMap[dateKey]) {
        dateMap[dateKey] = { date: dateKey, receitas: 0, despesas: 0, saldo: 0 };
      }
      if (f.type === 'receita') {
        dateMap[dateKey].receitas += f.amount;
      } else {
        dateMap[dateKey].despesas += f.amount;
      }
      dateMap[dateKey].saldo = dateMap[dateKey].receitas - dateMap[dateKey].despesas;
    });

    // Format and sort dates
    return Object.values(dateMap)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(item => {
        // Format YYYY-MM-DD to DD/MM
        const parts = item.date.split('-');
        const formattedDate = parts.length === 3 ? `${parts[2]}/${parts[1]}` : item.date;
        return {
          ...item,
          formattedDate
        };
      });
  }, [filteredFinances]);

  // 8. Preventive Maintenance Status computation
  const equipmentMaintenanceList = useMemo(() => {
    return filteredEquipments.map(eq => {
      const client = clients.find(c => c.id === eq.clientId);
      const nextDate = eq.nextMaintenance ? new Date(eq.nextMaintenance) : null;
      
      let status: 'ok' | 'warning' | 'overdue' | 'not_set' = 'not_set';
      let statusLabel = 'Não definida';
      
      if (nextDate) {
        nextDate.setHours(0,0,0,0);
        const refDay = new Date(refDate);
        refDay.setHours(0,0,0,0);

        const diffTime = nextDate.getTime() - refDay.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays < 0) {
          status = 'overdue';
          statusLabel = 'Vencida';
        } else if (diffDays <= 30) {
          status = 'warning';
          statusLabel = 'Vencendo em Breve';
        } else {
          status = 'ok';
          statusLabel = 'Em Dia';
        }
      }

      return {
        ...eq,
        clientName: client ? client.name : eq.clientName || 'Cliente não encontrado',
        clientPhone: client ? client.phone : '',
        status,
        statusLabel,
        nextMaintenanceDate: eq.nextMaintenance || '-'
      };
    }).filter(item => {
      // Apply search keyword filter
      const keyword = maintenanceSearch.toLowerCase();
      const matchSearch = 
        item.clientName.toLowerCase().includes(keyword) || 
        item.type.toLowerCase().includes(keyword) || 
        item.brand.toLowerCase().includes(keyword) || 
        item.serialNumber.toLowerCase().includes(keyword);

      // Apply status filter
      if (maintenanceStatusFilter === 'all') return matchSearch;
      return matchSearch && item.status === maintenanceStatusFilter;
    });
  }, [filteredEquipments, clients, refDate, maintenanceSearch, maintenanceStatusFilter]);

  // Format Currency Utility
  const formatBRL = (val: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
  };

  // 9. PDF Export Report Generation
  const handleExportPDF = () => {
    const doc = new jsPDF();
    
    // Title & Header branding
    doc.setFillColor(15, 23, 42); // slate-900 background
    doc.rect(0, 0, 210, 45, 'F');
    
    doc.setTextColor(245, 158, 11); // amber-500
    doc.setFontSize(22);
    doc.setFont('helvetica', 'bold');
    doc.text('LifeOS Pro - Relatório Gerencial', 15, 20);
    
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    const unitName = selectedBusinessUnitId === 'all' 
      ? 'Todas as Unidades de Negócio' 
      : businessUnits.find(bu => bu.id === selectedBusinessUnitId)?.name || 'Unidade Filtrada';
    doc.text(`Unidade: ${unitName}`, 15, 28);
    doc.text(`Filtro de Data: ${dateFilterType.toUpperCase()} (Ref: 03/07/2026)`, 15, 33);
    doc.text(`Gerado em: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}`, 15, 38);

    // Summary Indicators
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('RESUMO FINANCEIRO DO PERÍODO', 15, 58);
    
    doc.setFontSize(11);
    doc.setFont('helvetica', 'normal');
    doc.text(`Total de Receitas Registradas: ${formatBRL(metrics.revenues)}`, 15, 68);
    doc.text(`Total de Despesas Registradas: ${formatBRL(metrics.expenses)}`, 15, 74);
    doc.text(`Saldo Líquido de Caixa: ${formatBRL(metrics.netCashFlow)}`, 15, 80);
    doc.text(`Margem de Lucro Operacional: ${metrics.margin.toFixed(1)}%`, 15, 86);
    doc.text(`Total Faturado em Ordens de Serviço: ${formatBRL(metrics.osBilling)}`, 15, 92);
    doc.text(`Ticket Médio por OS Concluída: ${formatBRL(metrics.ticketMedio)}`, 15, 98);
    doc.text(`Taxa de Conversão de Orçamentos: ${metrics.conversionRate.toFixed(1)}%`, 15, 104);

    // Line separator
    doc.setDrawColor(226, 232, 240);
    doc.line(15, 110, 195, 110);

    // Billing by Client
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('FATURAMENTO POR CLIENTE (TOP CLIENTES)', 15, 120);

    doc.setFontSize(10);
    let yIndex = 130;
    if (billingByClientData.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.text('Sem dados de faturamento para os filtros selecionados.', 15, yIndex);
      yIndex += 10;
    } else {
      doc.setFont('helvetica', 'bold');
      doc.text('Cliente', 15, yIndex);
      doc.text('Qtd OS', 120, yIndex);
      doc.text('Valor Total', 160, yIndex);
      yIndex += 6;
      doc.line(15, yIndex - 3, 195, yIndex - 3);

      doc.setFont('helvetica', 'normal');
      billingByClientData.forEach(item => {
        if (yIndex < 270) {
          doc.text(item.name, 15, yIndex);
          doc.text(String(item.count), 120, yIndex);
          doc.text(formatBRL(item.total), 160, yIndex);
          yIndex += 8;
        }
      });
    }

    // New page for expenses & maintenance
    doc.addPage();
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 210, 15, 'F');
    doc.setTextColor(245, 158, 11);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('LifeOS Pro - Relatório Gerencial (Continuação)', 15, 10);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(14);
    doc.text('DESPESAS POR CATEGORIA', 15, 30);
    
    let expY = 40;
    if (expensesByCategoryData.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.text('Nenhuma despesa registrada no período.', 15, expY);
      expY += 10;
    } else {
      doc.setFont('helvetica', 'bold');
      doc.text('Categoria', 15, expY);
      doc.text('Total Gasto', 160, expY);
      expY += 6;
      doc.line(15, expY - 3, 195, expY - 3);

      doc.setFont('helvetica', 'normal');
      expensesByCategoryData.forEach(item => {
        doc.text(item.name, 15, expY);
        doc.text(formatBRL(item.value), 160, expY);
        expY += 8;
      });
    }

    doc.line(15, expY + 5, 195, expY + 5);
    expY += 15;

    // Maintenance section
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('CRONOGRAMA DE MANUTENÇÃO PREVENTIVA', 15, expY);
    expY += 10;

    const maintenanceSummaryList = equipmentMaintenanceList.slice(0, 15); // Show top 15 on PDF
    if (maintenanceSummaryList.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.text('Nenhum equipamento cadastrado ou agendado no filtro.', 15, expY);
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text('Equipamento', 15, expY);
      doc.text('Cliente', 65, expY);
      doc.text('Próxima Maint.', 125, expY);
      doc.text('Status', 165, expY);
      expY += 6;
      doc.line(15, expY - 3, 195, expY - 3);

      doc.setFont('helvetica', 'normal');
      maintenanceSummaryList.forEach(item => {
        if (expY < 280) {
          const equipLabel = `${item.type} (${item.brand})`;
          doc.text(equipLabel.length > 25 ? equipLabel.substring(0, 24) + '...' : equipLabel, 15, expY);
          doc.text(item.clientName.length > 28 ? item.clientName.substring(0, 27) + '...' : item.clientName, 65, expY);
          doc.text(item.nextMaintenanceDate, 125, expY);
          doc.text(item.statusLabel, 165, expY);
          expY += 8;
        }
      });
    }

    // Save
    doc.save(`Relatorio_Gerencial_LifeOS_${dateFilterType}_${new Date().toISOString().substring(0, 10)}.pdf`);
  };

  return (
    <div className="space-y-6">
      {/* Upper header section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2 font-sans">
            <BarChart3 className="w-6 h-6 text-amber-500" />
            <span>Relatórios Gerenciais</span>
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">Analise o faturamento, despesas, fluxo de caixa e preventivas com precisão</p>
        </div>

        <button
          onClick={handleExportPDF}
          className="flex items-center justify-center gap-2 bg-amber-500 text-slate-950 hover:bg-amber-400 font-bold text-xs py-2.5 px-4 rounded-xl transition-all shadow-[0_0_15px_rgba(245,158,11,0.1)] cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Exportar PDF</span>
        </button>
      </div>

      {/* Date Filters & Business Units Panel */}
      <div className="bg-slate-900 rounded-3xl p-5 border border-slate-800 space-y-4 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          
          {/* Business Unit Selector */}
          <div className="flex items-center gap-3">
            <div className="p-2 bg-slate-800 text-slate-400 rounded-xl shrink-0">
              <Building className="w-4 h-4" />
            </div>
            <div className="flex-1 lg:w-48">
              <label className="block text-[10px] text-slate-500 font-semibold uppercase tracking-widest mb-1">Filial / Unidade</label>
              <select
                value={selectedBusinessUnitId}
                onChange={(e) => onSelectBusinessUnit(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg text-xs font-bold text-slate-200 px-3 py-1.5 focus:outline-none focus:border-amber-500 transition-all cursor-pointer"
              >
                <option value="all">Todas as Unidades</option>
                {businessUnits.map((bu) => (
                  <option key={bu.id} value={bu.id}>{bu.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Date Filter Preset Tabs */}
          <div className="space-y-1 flex-1">
            <span className="block text-[10px] text-slate-500 font-semibold uppercase tracking-widest mb-1">Período do Relatório</span>
            <div className="flex flex-wrap gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 w-fit">
              <button
                onClick={() => setDateFilterType('dia')}
                className={`text-[11px] font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  dateFilterType === 'dia' ? 'bg-amber-500 text-slate-950 font-black' : 'text-slate-400 hover:text-white hover:bg-slate-900'
                }`}
              >
                Dia
              </button>
              <button
                onClick={() => setDateFilterType('semana')}
                className={`text-[11px] font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  dateFilterType === 'semana' ? 'bg-amber-500 text-slate-950 font-black' : 'text-slate-400 hover:text-white hover:bg-slate-900'
                }`}
              >
                Semana
              </button>
              <button
                onClick={() => setDateFilterType('mes')}
                className={`text-[11px] font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  dateFilterType === 'mes' ? 'bg-amber-500 text-slate-950 font-black' : 'text-slate-400 hover:text-white hover:bg-slate-900'
                }`}
              >
                Mês
              </button>
              <button
                onClick={() => setDateFilterType('ano')}
                className={`text-[11px] font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  dateFilterType === 'ano' ? 'bg-amber-500 text-slate-950 font-black' : 'text-slate-400 hover:text-white hover:bg-slate-900'
                }`}
              >
                Ano
              </button>
              <button
                onClick={() => setDateFilterType('tudo')}
                className={`text-[11px] font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  dateFilterType === 'tudo' ? 'bg-amber-500 text-slate-950 font-black' : 'text-slate-400 hover:text-white hover:bg-slate-900'
                }`}
              >
                Tudo (Histórico)
              </button>
              <button
                onClick={() => setDateFilterType('personalizado')}
                className={`text-[11px] font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  dateFilterType === 'personalizado' ? 'bg-amber-500 text-slate-950 font-black' : 'text-slate-400 hover:text-white hover:bg-slate-900'
                }`}
              >
                Personalizado
              </button>
            </div>
          </div>
        </div>

        {/* Custom Date Picker Fields */}
        {dateFilterType === 'personalizado' && (
          <div className="flex flex-col md:flex-row items-end gap-3 p-4 bg-slate-950 rounded-2xl border border-slate-850 animate-fade-in">
            <div className="flex-1 w-full">
              <label className="block text-[10px] text-slate-500 font-bold mb-1 uppercase tracking-wider">Data Inicial</label>
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg text-xs font-semibold text-slate-200 px-3 py-2 focus:outline-none focus:border-amber-500"
              />
            </div>
            <div className="flex-1 w-full">
              <label className="block text-[10px] text-slate-500 font-bold mb-1 uppercase tracking-wider">Data Final</label>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg text-xs font-semibold text-slate-200 px-3 py-2 focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>
        )}
      </div>

      {/* Main KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {/* Card 1: Faturamento Geral */}
        <div className="bg-slate-900 rounded-3xl p-5 border border-slate-800/80 relative overflow-hidden shadow-lg">
          <div className="absolute right-0 top-0 translate-x-1 translate-y-1 p-8 opacity-5">
            <DollarSign className="w-24 h-24 text-slate-400" />
          </div>
          <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Receitas Totais</p>
          <h3 className="text-xl font-extrabold text-emerald-400 tracking-tight mt-1">{formatBRL(metrics.revenues)}</h3>
          <div className="flex items-center gap-1.5 mt-2 text-[11px] text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-md w-fit font-bold">
            <ArrowUpRight className="w-3.5 h-3.5" />
            <span>Faturamento Caixa</span>
          </div>
        </div>

        {/* Card 2: Total Faturado via OS */}
        <div className="bg-slate-900 rounded-3xl p-5 border border-slate-800/80 relative overflow-hidden shadow-lg">
          <div className="absolute right-0 top-0 translate-x-1 translate-y-1 p-8 opacity-5">
            <FileText className="w-24 h-24 text-slate-400" />
          </div>
          <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Faturado em OS</p>
          <h3 className="text-xl font-extrabold text-amber-500 tracking-tight mt-1">{formatBRL(metrics.osBilling)}</h3>
          <div className="flex items-center gap-1.5 mt-2 text-[11px] text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-md w-fit font-bold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Serviços Concluídos / Pagos</span>
          </div>
        </div>

        {/* Card 3: Ticket Médio por OS */}
        <div className="bg-slate-900 rounded-3xl p-5 border border-slate-800/80 relative overflow-hidden shadow-lg">
          <div className="absolute right-0 top-0 translate-x-1 translate-y-1 p-8 opacity-5">
            <Target className="w-24 h-24 text-slate-400" />
          </div>
          <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Ticket Médio por OS</p>
          <h3 className="text-xl font-extrabold text-blue-400 tracking-tight mt-1">{formatBRL(metrics.ticketMedio)}</h3>
          <div className="flex items-center gap-1.5 mt-2 text-[11px] text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-md w-fit font-bold">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Média por Serviço Pago</span>
          </div>
        </div>

        {/* Card 4: Taxa de Conversão */}
        <div className="bg-slate-900 rounded-3xl p-5 border border-slate-800/80 relative overflow-hidden shadow-lg">
          <div className="absolute right-0 top-0 translate-x-1 translate-y-1 p-8 opacity-5">
            <Percent className="w-24 h-24 text-slate-400" />
          </div>
          <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Conversão de Orçamentos</p>
          <h3 className="text-xl font-extrabold text-violet-400 tracking-tight mt-1">{metrics.conversionRate.toFixed(1)}%</h3>
          <div className="flex items-center gap-1.5 mt-2 text-[11px] text-violet-400 bg-violet-500/10 px-2 py-0.5 rounded-md w-fit font-bold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Orçamentos Aprovados</span>
          </div>
        </div>

        {/* Card 5: Despesas Totais */}
        <div className="bg-slate-900 rounded-3xl p-5 border border-slate-800/80 relative overflow-hidden shadow-lg">
          <div className="absolute right-0 top-0 translate-x-1 translate-y-1 p-8 opacity-5">
            <TrendingDown className="w-24 h-24 text-slate-400" />
          </div>
          <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Despesas Totais</p>
          <h3 className="text-xl font-extrabold text-rose-400 tracking-tight mt-1">{formatBRL(metrics.expenses)}</h3>
          <div className="flex items-center gap-1.5 mt-2 text-[11px] text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-md w-fit font-bold">
            <ArrowDownRight className="w-3.5 h-3.5" />
            <span>Gastos Operacionais</span>
          </div>
        </div>

        {/* Card 6: Saldo Líquido & Margem */}
        <div className="bg-slate-900 rounded-3xl p-5 border border-slate-800/80 relative overflow-hidden shadow-lg">
          <div className="absolute right-0 top-0 translate-x-1 translate-y-1 p-8 opacity-5">
            <TrendingUp className="w-24 h-24 text-slate-400" />
          </div>
          <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Saldo Líquido (Margem)</p>
          <h3 className={`text-xl font-extrabold tracking-tight mt-1 ${metrics.netCashFlow >= 0 ? 'text-teal-400' : 'text-rose-400'}`}>
            {formatBRL(metrics.netCashFlow)} 
            <span className="text-xs font-semibold ml-1">({metrics.margin.toFixed(0)}%)</span>
          </h3>
          <div className={`flex items-center gap-1.5 mt-2 text-[11px] px-2 py-0.5 rounded-md w-fit font-bold ${metrics.netCashFlow >= 0 ? 'text-teal-400 bg-teal-500/10' : 'text-rose-400 bg-rose-500/10'}`}>
            <span>{metrics.netCashFlow >= 0 ? 'Lucro no Período' : 'Déficit no Período'}</span>
          </div>
        </div>
      </div>

      {/* Reports Module View Tabs */}
      <div className="flex border-b border-slate-800">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-5 py-3 text-xs font-bold border-b-2 transition-all cursor-pointer ${
            activeTab === 'overview' ? 'border-amber-500 text-amber-500' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Visão Geral & Fluxo de Caixa
        </button>
        <button
          onClick={() => setActiveTab('billing')}
          className={`px-5 py-3 text-xs font-bold border-b-2 transition-all cursor-pointer ${
            activeTab === 'billing' ? 'border-amber-500 text-amber-500' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Faturamento por Cliente e Serviço
        </button>
        <button
          onClick={() => setActiveTab('expenses')}
          className={`px-5 py-3 text-xs font-bold border-b-2 transition-all cursor-pointer ${
            activeTab === 'expenses' ? 'border-amber-500 text-amber-500' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Despesas por Categoria
        </button>
        <button
          onClick={() => setActiveTab('maintenance')}
          className={`px-5 py-3 text-xs font-bold border-b-2 transition-all cursor-pointer ${
            activeTab === 'maintenance' ? 'border-amber-500 text-amber-500' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Manutenção Preventiva
        </button>
      </div>

      {/* Report Module Render Target */}
      <div className="space-y-6">
        
        {/* TAB 1: OVERVIEW & HISTORICAL FLOW */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Chart: Histórico de Fluxo de Caixa */}
            <div className="lg:col-span-2 bg-slate-900 rounded-3xl p-5 border border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-white text-sm">Histórico de Fluxo de Caixa</h3>
                  <p className="text-[10px] text-slate-500 font-semibold mt-0.5">Evolução de receitas, despesas e saldo líquido por dia</p>
                </div>
              </div>
              
              {historicalCashFlowData.length === 0 ? (
                <div className="h-64 flex flex-col items-center justify-center border border-dashed border-slate-800 rounded-2xl p-6 text-center">
                  <TrendingUp className="w-8 h-8 text-slate-600 mb-2" />
                  <p className="text-xs text-slate-500">Sem dados financeiros suficientes para exibir o fluxo de caixa histórico neste período.</p>
                </div>
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={historicalCashFlowData}
                      margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="colorReceitas" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.2}/>
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                        </linearGradient>
                        <linearGradient id="colorDespesas" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.2}/>
                          <stop offset="95%" stopColor="#f43f5e" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="formattedDate" stroke="#94a3b8" style={{ fontSize: 10 }} />
                      <YAxis stroke="#94a3b8" style={{ fontSize: 10 }} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', fontSize: 11 }}
                        labelStyle={{ color: '#ffffff', fontWeight: 'bold' }}
                      />
                      <Legend style={{ fontSize: 11 }} />
                      <Area type="monotone" dataKey="receitas" name="Receitas" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorReceitas)" />
                      <Area type="monotone" dataKey="despesas" name="Despesas" stroke="#f43f5e" strokeWidth={2} fillOpacity={1} fill="url(#colorDespesas)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Side summary info stats */}
            <div className="bg-slate-900 rounded-3xl p-5 border border-slate-800 flex flex-col justify-between">
              <div className="space-y-4">
                <h3 className="font-bold text-white text-sm">Resumo da Movimentação</h3>
                
                <div className="space-y-3.5">
                  <div className="flex justify-between items-center text-xs p-3 bg-slate-950 rounded-xl border border-slate-850">
                    <span className="text-slate-400 font-medium">Lançamentos de Receita</span>
                    <span className="font-bold text-emerald-400">{filteredFinances.filter(f => f.type === 'receita').length}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs p-3 bg-slate-950 rounded-xl border border-slate-850">
                    <span className="text-slate-400 font-medium">Lançamentos de Despesa</span>
                    <span className="font-bold text-rose-400">{filteredFinances.filter(f => f.type === 'despesa').length}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs p-3 bg-slate-950 rounded-xl border border-slate-850">
                    <span className="text-slate-400 font-medium">Ordens de Serviço Criadas</span>
                    <span className="font-bold text-amber-500">{filteredOrders.length}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs p-3 bg-slate-950 rounded-xl border border-slate-850">
                    <span className="text-slate-400 font-medium">OS Finalizadas com Sucesso</span>
                    <span className="font-bold text-blue-400">{filteredOrders.filter(o => o.status === 'Concluído').length}</span>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-800 text-[11px] text-slate-500 leading-relaxed font-medium">
                Dica: O fluxo de caixa histórico ajuda você a identificar padrões sazonais de faturamento e picos de despesas para preparar reservas preventivas.
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: BILLING BY CLIENT & SERVICE TYPE */}
        {activeTab === 'billing' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Report 2: Faturamento por Cliente */}
            <div className="bg-slate-900 rounded-3xl p-5 border border-slate-800 space-y-4">
              <div>
                <h3 className="font-bold text-white text-sm">Faturamento por Cliente (Top Clientes)</h3>
                <p className="text-[10px] text-slate-500 font-semibold mt-0.5">Soma faturada via ordens de serviço concluídas/pagas</p>
              </div>

              {billingByClientData.length === 0 ? (
                <div className="h-64 flex flex-col items-center justify-center text-center p-6">
                  <Users className="w-8 h-8 text-slate-600 mb-2" />
                  <p className="text-xs text-slate-500">Nenhum faturamento por cliente para o período selecionado.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={billingByClientData}
                        layout="vertical"
                        margin={{ top: 5, right: 10, left: 10, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis type="number" stroke="#94a3b8" style={{ fontSize: 10 }} />
                        <YAxis dataKey="name" type="category" stroke="#94a3b8" width={90} style={{ fontSize: 9 }} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', fontSize: 11 }}
                          formatter={(value) => [formatBRL(value as number), 'Total Faturado']}
                        />
                        <Bar dataKey="total" fill="#f59e0b" radius={[0, 8, 8, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Datatable list of client billing */}
                  <div className="overflow-x-auto rounded-xl border border-slate-850">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-950 text-slate-400 font-bold">
                          <th className="p-3">Cliente</th>
                          <th className="p-3 text-center">Ordens de Serviço</th>
                          <th className="p-3 text-right">Faturado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {billingByClientData.map((item, index) => (
                          <tr key={index} className="border-t border-slate-850 hover:bg-slate-950/40">
                            <td className="p-3 font-semibold text-slate-300">{item.name}</td>
                            <td className="p-3 text-center font-medium text-slate-400">{item.count} OS</td>
                            <td className="p-3 text-right font-black text-amber-500">{formatBRL(item.total)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* Report 3: Faturamento por Tipo de Serviço */}
            <div className="bg-slate-900 rounded-3xl p-5 border border-slate-800 space-y-4">
              <div>
                <h3 className="font-bold text-white text-sm">Faturamento por Tipo de Serviço</h3>
                <p className="text-[10px] text-slate-500 font-semibold mt-0.5">Distribuição do faturamento por categoria de atividade técnica</p>
              </div>

              {billingByServiceTypeData.length === 0 ? (
                <div className="h-64 flex flex-col items-center justify-center text-center p-6">
                  <Wrench className="w-8 h-8 text-slate-600 mb-2" />
                  <p className="text-xs text-slate-500">Nenhum faturamento de serviço para o período selecionado.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="h-60 flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={billingByServiceTypeData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={80}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {billingByServiceTypeData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', fontSize: 11 }}
                          formatter={(value) => [formatBRL(value as number), 'Valor Total']}
                        />
                        <Legend style={{ fontSize: 11 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Datatable list of service type billing */}
                  <div className="overflow-x-auto rounded-xl border border-slate-850">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-950 text-slate-400 font-bold">
                          <th className="p-3">Categoria de Serviço</th>
                          <th className="p-3 text-right">Faturado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {billingByServiceTypeData.map((item, index) => (
                          <tr key={index} className="border-t border-slate-850 hover:bg-slate-950/40">
                            <td className="p-3 font-semibold text-slate-300 flex items-center gap-2">
                              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                              <span>{item.name}</span>
                            </td>
                            <td className="p-3 text-right font-bold text-slate-200">{formatBRL(item.value)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

          </div>
        )}

        {/* TAB 3: EXPENSES BY CATEGORY */}
        {activeTab === 'expenses' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Chart list */}
            <div className="lg:col-span-2 bg-slate-900 rounded-3xl p-5 border border-slate-800 space-y-4">
              <div>
                <h3 className="font-bold text-white text-sm">Detalhamento de Despesas por Categoria</h3>
                <p className="text-[10px] text-slate-500 font-semibold mt-0.5">Analise onde estão concentrados os principais custos e despesas</p>
              </div>

              {expensesByCategoryData.length === 0 ? (
                <div className="h-64 flex flex-col items-center justify-center text-center p-6">
                  <TrendingDown className="w-8 h-8 text-slate-600 mb-2" />
                  <p className="text-xs text-slate-500">Nenhuma despesa registrada para o período selecionado.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={expensesByCategoryData}
                        margin={{ top: 10, right: 10, left: -20, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="name" stroke="#94a3b8" style={{ fontSize: 10 }} />
                        <YAxis stroke="#94a3b8" style={{ fontSize: 10 }} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', fontSize: 11 }}
                          formatter={(value) => [formatBRL(value as number), 'Valor Pago']}
                        />
                        <Bar dataKey="value" fill="#f43f5e" radius={[8, 8, 0, 0]}>
                          {expensesByCategoryData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[(index + 2) % COLORS.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-slate-850">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-950 text-slate-400 font-bold">
                          <th className="p-3">Categoria da Despesa</th>
                          <th className="p-3 text-right">Gasto Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {expensesByCategoryData.map((item, index) => (
                          <tr key={index} className="border-t border-slate-850 hover:bg-slate-950/40">
                            <td className="p-3 font-semibold text-slate-300 flex items-center gap-2">
                              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[(index + 2) % COLORS.length] }} />
                              <span>{item.name}</span>
                            </td>
                            <td className="p-3 text-right font-black text-rose-400">{formatBRL(item.value)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* Side insights about expenses */}
            <div className="bg-slate-900 rounded-3xl p-5 border border-slate-800 flex flex-col justify-between">
              <div className="space-y-4">
                <h3 className="font-bold text-white text-sm">Análise Orçamentária</h3>
                
                {expensesByCategoryData.length > 0 ? (
                  <div className="space-y-4 text-xs">
                    <p className="text-slate-400 leading-relaxed">
                      Sua maior linha de custo é <strong className="text-rose-400 font-black">{expensesByCategoryData[0].name}</strong>, representando <strong className="text-white font-black">{formatBRL(expensesByCategoryData[0].value)}</strong>.
                    </p>
                    
                    <div className="space-y-2 pt-2">
                      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Divisão Percentual</p>
                      {expensesByCategoryData.map((item, i) => {
                        const totalExpenses = metrics.expenses || 1;
                        const pct = (item.value / totalExpenses) * 100;
                        return (
                          <div key={i} className="space-y-1">
                            <div className="flex justify-between text-[11px] text-slate-400 font-medium">
                              <span>{item.name}</span>
                              <span className="font-bold text-slate-200">{pct.toFixed(1)}%</span>
                            </div>
                            <div className="h-1.5 bg-slate-950 rounded-full overflow-hidden">
                              <div className="h-full bg-rose-500 rounded-full" style={{ width: `${pct}%`, backgroundColor: COLORS[(i + 2) % COLORS.length] }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Nenhuma despesa para analisar.</p>
                )}
              </div>

              <div className="mt-6 pt-4 border-t border-slate-800 text-[11px] text-slate-500 leading-relaxed font-medium">
                Dica de Redução: Analise despesas recorrentes como insumos de Peças e combustível. Criar parcerias com fornecedores fixos ou otimizar rotas pode melhorar sua margem operacional em até 15%!
              </div>
            </div>

          </div>
        )}

        {/* TAB 4: PREVENTIVE MAINTENANCE SCHEDULES */}
        {activeTab === 'maintenance' && (
          <div className="bg-slate-900 rounded-3xl p-5 border border-slate-800 space-y-4 shadow-xl">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <h3 className="font-bold text-white text-sm">Cronograma de Manutenção Preventiva</h3>
                <p className="text-[10px] text-slate-500 font-semibold mt-0.5">Acompanhe prazos e previna falhas nos equipamentos dos seus clientes</p>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-2">
                {/* Search Bar */}
                <div className="relative w-full sm:w-60">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Buscar cliente, marca ou serial..."
                    value={maintenanceSearch}
                    onChange={(e) => setMaintenanceSearch(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-850 rounded-xl text-xs pl-9 pr-4 py-2.5 focus:outline-none focus:border-amber-500 text-slate-200 transition-all"
                  />
                </div>

                {/* Status Filter */}
                <select
                  value={maintenanceStatusFilter}
                  onChange={(e) => setMaintenanceStatusFilter(e.target.value)}
                  className="bg-slate-950 border border-slate-850 rounded-xl text-xs text-slate-300 font-bold px-3 py-2.5 focus:outline-none focus:border-amber-500 transition-all cursor-pointer w-full sm:w-auto"
                >
                  <option value="all">Todos os Status</option>
                  <option value="ok">Em Dia</option>
                  <option value="warning">Vencendo em breve</option>
                  <option value="overdue">Vencida</option>
                  <option value="not_set">Não definida</option>
                </select>
              </div>
            </div>

            {/* Quick Summary Counts of scheduled maintenance */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
              <div className="bg-slate-950 p-3 rounded-2xl border border-slate-850 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-500 font-semibold block uppercase">Total no Período</span>
                  <span className="text-base font-extrabold text-white">{equipmentMaintenanceList.length}</span>
                </div>
                <Wrench className="w-5 h-5 text-slate-600" />
              </div>

              <div className="bg-slate-950 p-3 rounded-2xl border border-slate-850 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-500 font-semibold block uppercase">Em Dia</span>
                  <span className="text-base font-extrabold text-teal-400">{equipmentMaintenanceList.filter(e => e.status === 'ok').length}</span>
                </div>
                <CheckCircle2 className="w-5 h-5 text-teal-500" />
              </div>

              <div className="bg-slate-950 p-3 rounded-2xl border border-slate-850 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-500 font-semibold block uppercase">Atenção (30 dias)</span>
                  <span className="text-base font-extrabold text-amber-500">{equipmentMaintenanceList.filter(e => e.status === 'warning').length}</span>
                </div>
                <AlertTriangle className="w-5 h-5 text-amber-500" />
              </div>

              <div className="bg-slate-950 p-3 rounded-2xl border border-slate-850 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-500 font-semibold block uppercase">Vencidas</span>
                  <span className="text-base font-extrabold text-rose-500">{equipmentMaintenanceList.filter(e => e.status === 'overdue').length}</span>
                </div>
                <Clock className="w-5 h-5 text-rose-500" />
              </div>
            </div>

            {/* Equipment Datatable list */}
            {equipmentMaintenanceList.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center text-center border border-dashed border-slate-800 rounded-3xl p-6">
                <Wrench className="w-10 h-10 text-slate-700 mb-2" />
                <p className="text-xs text-slate-400 font-semibold">Nenhum equipamento correspondente encontrado.</p>
                <p className="text-[10px] text-slate-500 mt-1 max-w-sm">Tente redefinir os termos de busca, alterar o filtro de status, ou escolher "Tudo" na barra de períodos de data.</p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-850">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-950 text-slate-400 font-bold border-b border-slate-850">
                      <th className="p-3.5">Cliente</th>
                      <th className="p-3.5">Equipamento</th>
                      <th className="p-3.5">Identificação / Serial</th>
                      <th className="p-3.5">Última Preventiva</th>
                      <th className="p-3.5">Próxima Preventiva</th>
                      <th className="p-3.5">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {equipmentMaintenanceList.map((item) => (
                      <tr key={item.id} className="border-t border-slate-850 hover:bg-slate-950/40">
                        <td className="p-3.5">
                          <p className="font-bold text-slate-200">{item.clientName}</p>
                          <p className="text-[10px] text-slate-500 mt-0.5">{item.clientPhone}</p>
                        </td>
                        <td className="p-3.5">
                          <p className="font-semibold text-slate-300">{item.type}</p>
                          <p className="text-[10px] text-slate-500 mt-0.5">{item.brand} {item.btus ? `- ${item.btus}` : ''}</p>
                        </td>
                        <td className="p-3.5 font-mono text-slate-400 font-bold">{item.serialNumber || 'N/A'}</td>
                        <td className="p-3.5 text-slate-400 font-medium">{item.lastMaintenance || '-'}</td>
                        <td className="p-3.5 font-bold text-slate-300">{item.nextMaintenanceDate}</td>
                        <td className="p-3.5">
                          {item.status === 'ok' && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full uppercase">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Em dia</span>
                            </span>
                          )}
                          {item.status === 'warning' && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-500 bg-amber-500/10 px-2.5 py-1 rounded-full uppercase animate-pulse">
                              <AlertTriangle className="w-3 h-3" />
                              <span>Vencendo</span>
                            </span>
                          )}
                          {item.status === 'overdue' && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-500 bg-rose-500/10 px-2.5 py-1 rounded-full uppercase">
                              <Clock className="w-3 h-3" />
                              <span>Vencida</span>
                            </span>
                          )}
                          {item.status === 'not_set' && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 bg-slate-500/10 px-2.5 py-1 rounded-full uppercase">
                              <span>N/D</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}

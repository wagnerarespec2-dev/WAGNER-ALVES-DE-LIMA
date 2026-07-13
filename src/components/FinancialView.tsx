import React, { useState } from 'react';
import { 
  DollarSign, 
  Search, 
  Plus, 
  Trash2, 
  ArrowUpRight, 
  ArrowDownRight, 
  Wallet, 
  Filter, 
  X,
  PieChart,
  Calendar,
  FileDown
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer 
} from 'recharts';
import { FinancialRecord, FinanceType, FinanceCategory } from '../types';

interface FinancialViewProps {
  finances: FinancialRecord[];
  onAddFinance: (record: FinancialRecord) => void;
  onDeleteFinance: (id: string) => void;
  referenceDate?: string;
}

type DateFilter = 'Hoje' | 'Semana' | 'Mês' | 'Ano' | 'Todos';

export default function FinancialView({
  finances,
  onAddFinance,
  onDeleteFinance,
  referenceDate
}: FinancialViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState<DateFilter>('Todos');
  const [selectedMonth, setSelectedMonth] = useState<string>('Todos');
  const [selectedYear, setSelectedYear] = useState<string>('Todos');
  const [isFormOpen, setIsFormOpen] = useState(false);

  // New Transaction Fields
  const [formType, setFormType] = useState<FinanceType>('receita');
  const [formAmount, setFormAmount] = useState('100.00');
  const [formDescription, setFormDescription] = useState('');
  const [formCategory, setFormCategory] = useState<FinanceCategory>('Outros');
  const [formDate, setFormDate] = useState(new Date().toISOString().split('T')[0]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Calculations based on TODAY_STR
  const TODAY_STR = referenceDate || '2026-06-14';
  const TODAY_MS = new Date(TODAY_STR + 'T00:00:00').getTime();

  const isToday = (dateStr: string) => dateStr === TODAY_STR;
  const isThisWeek = (dateStr: string) => {
    const diff = TODAY_MS - new Date(dateStr + 'T00:00:00').getTime();
    const days = diff / (1000 * 60 * 60 * 24);
    return days >= 0 && days <= 7;
  };
  const isThisMonth = (dateStr: string) => dateStr.startsWith(TODAY_STR.substring(0, 7));
  const isThisYear = (dateStr: string) => dateStr.startsWith(TODAY_STR.substring(0, 4));

  const monthNames = [
    'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
    'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'
  ];

  const getFilterLabel = () => {
    if (selectedMonth !== 'Todos' || selectedYear !== 'Todos') {
      const fullMonthNames = [
        'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
        'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
      ];
      const monthPart = selectedMonth !== 'Todos' ? fullMonthNames[parseInt(selectedMonth) - 1] : 'Qualquer Mês';
      const yearPart = selectedYear !== 'Todos' ? selectedYear : 'Qualquer Ano';
      return `${monthPart} / ${yearPart}`;
    }
    return dateFilter;
  };

  // Multi-timeline Filters
  const filteredFinances = finances.filter(f => {
    // Search descriptor
    const matchesSearch = f.description.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          f.category.toLowerCase().includes(searchTerm.toLowerCase());
    
    // Month & Year selectors filter
    let matchesMonth = true;
    let matchesYear = true;

    if (selectedMonth !== 'Todos') {
      const monthPart = f.date.split('-')[1];
      matchesMonth = monthPart === selectedMonth;
    }

    if (selectedYear !== 'Todos') {
      const yearPart = f.date.split('-')[0];
      matchesYear = yearPart === selectedYear;
    }

    // Timeline filter (fallback when both selectors are set to 'Todos')
    let matchesTime = true;
    if (selectedMonth === 'Todos' && selectedYear === 'Todos') {
      if (dateFilter === 'Hoje') matchesTime = isToday(f.date);
      else if (dateFilter === 'Semana') matchesTime = isThisWeek(f.date);
      else if (dateFilter === 'Mês') matchesTime = isThisMonth(f.date);
      else if (dateFilter === 'Ano') matchesTime = isThisYear(f.date);
    }

    return matchesSearch && matchesMonth && matchesYear && matchesTime;
  }).sort((a, b) => b.date.localeCompare(a.date));

  // Totals calculations based on active filtered items
  const totalRevenues = filteredFinances
    .filter(f => f.type === 'receita')
    .reduce((sum, f) => sum + f.amount, 0);

  const totalExpenses = filteredFinances
    .filter(f => f.type === 'despesa')
    .reduce((sum, f) => sum + f.amount, 0);

  const totalProfit = totalRevenues - totalExpenses;

  // Category summary calculations for visual charts
  const categorySummary = filteredFinances
    .filter(f => f.type === 'despesa')
    .reduce((acc, f) => {
      acc[f.category] = (acc[f.category] || 0) + f.amount;
      return acc;
    }, {} as Record<string, number>);

  // Monthly summary calculations for the Recharts BarChart (competency year)
  const chartYear = selectedYear !== 'Todos' ? selectedYear : '2026';

  const monthlyChartData = monthNames.map((name, index) => {
    const monthNumStr = String(index + 1).padStart(2, '0');
    const monthPrefix = `${chartYear}-${monthNumStr}`;
    
    // Filter all finances belonging to this month of chartYear
    const monthRecords = finances.filter(f => f.date.startsWith(monthPrefix));
    
    const receitas = monthRecords
      .filter(f => f.type === 'receita')
      .reduce((sum, f) => sum + f.amount, 0);
      
    const despesas = monthRecords
      .filter(f => f.type === 'despesa')
      .reduce((sum, f) => sum + f.amount, 0);

    return {
      name,
      Receitas: parseFloat(receitas.toFixed(2)),
      Despesas: parseFloat(despesas.toFixed(2)),
    };
  });

  const handleOpenAdd = () => {
    setFormType('receita');
    setFormAmount('150.00');
    setFormDescription('Serviço de limpeza e carga de gás.');
    setFormCategory('Outros');
    setFormDate(TODAY_STR);
    setIsFormOpen(true);
  };

  const handleTypeChange = (type: FinanceType) => {
    setFormType(type);
    if (type === 'despesa') {
      setFormCategory('Combustível');
      setFormDescription('Abastecimento combustível do automóvel');
    } else {
      setFormCategory('Outros');
      setFormDescription('Recebimento à vista de serviço de higienização');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formDescription.trim() || Number(formAmount) <= 0) return;

    const payload: FinancialRecord = {
      id: `fin-${Date.now()}`,
      type: formType,
      amount: Number(formAmount) || 0,
      date: formDate,
      description: formDescription,
      category: formCategory
    };

    onAddFinance(payload);
    setIsFormOpen(false);
  };

  const handleDelete = (id: string) => {
    onDeleteFinance(id);
  };

  const handleExportPDF = () => {
    const doc = new jsPDF();
    
    // 1. Filter current month finances (June 2026 as per base date 2026-06-14)
    const juneFinances = finances.filter(f => f.date.startsWith('2026-06'));
    const juneRevenues = juneFinances.filter(f => f.type === 'receita').reduce((sum, f) => sum + f.amount, 0);
    const juneExpenses = juneFinances.filter(f => f.type === 'despesa').reduce((sum, f) => sum + f.amount, 0);
    const juneProfit = juneRevenues - juneExpenses;

    const juneCategorySummary = juneFinances
      .filter(f => f.type === 'despesa')
      .reduce((acc, f) => {
        acc[f.category] = (acc[f.category] || 0) + f.amount;
        return acc;
      }, {} as Record<string, number>);

    // Formatting helpers
    const formatBRL = (val: number) => {
      return `R$ ${val.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    };

    // Header Banner
    doc.setFillColor(15, 23, 42); // deep slate
    doc.rect(15, 15, 180, 24, 'F');
    
    // Yellow Accent bar on the left
    doc.setFillColor(245, 158, 11); // amber
    doc.rect(15, 15, 4, 24, 'F');

    // Title & Subtitle
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(255, 255, 255);
    doc.text('LifeOS Pro - Demonstrativo Financeiro', 24, 25);
    
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text('REFRIGERAÇÃO, CLIMATIZAÇÃO & SERVIÇOS TÉCNICOS', 24, 31);

    // Right-aligned header metadata
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(245, 158, 11);
    doc.text('WAGNER SERVICE', 145, 25);
    
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text('Competência: Junho / 2026', 145, 31);
    doc.text('Emissão: 26/06/2026', 145, 35);

    // 2. Summary Cards
    // Draw 3 boxes (width 56mm each, gap 6mm)
    const cardWidth = 56;
    const cardHeight = 18;
    const yCards = 47;

    // Card 1: Receitas
    doc.setFillColor(248, 250, 252);
    doc.rect(15, yCards, cardWidth, cardHeight, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.rect(15, yCards, cardWidth, cardHeight, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('RECEITAS TOTAIS', 19, yCards + 5);
    doc.setFontSize(10.5);
    doc.setTextColor(16, 185, 129); // emerald
    doc.text(formatBRL(juneRevenues), 19, yCards + 12);

    // Card 2: Despesas
    doc.setFillColor(248, 250, 252);
    doc.rect(15 + cardWidth + 6, yCards, cardWidth, cardHeight, 'F');
    doc.rect(15 + cardWidth + 6, yCards, cardWidth, cardHeight, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('DESPESAS TOTAIS', 15 + cardWidth + 10, yCards + 5);
    doc.setFontSize(10.5);
    doc.setTextColor(239, 68, 68); // rose
    doc.text(formatBRL(juneExpenses), 15 + cardWidth + 10, yCards + 12);

    // Card 3: Saldo/Lucro
    doc.setFillColor(248, 250, 252);
    doc.rect(15 + (cardWidth * 2) + 12, yCards, cardWidth, cardHeight, 'F');
    doc.rect(15 + (cardWidth * 2) + 12, yCards, cardWidth, cardHeight, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('LUCRO LÍQUIDO', 15 + (cardWidth * 2) + 16, yCards + 5);
    doc.setFontSize(10.5);
    if (juneProfit >= 0) {
      doc.setTextColor(16, 185, 129);
    } else {
      doc.setTextColor(239, 68, 68);
    }
    doc.text(formatBRL(juneProfit), 15 + (cardWidth * 2) + 16, yCards + 12);

    // 3. Section 1: Breakdown by Category
    let currentY = 74;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('1. DESPESAS POR CATEGORIA DO MÊS', 15, currentY);
    
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.4);
    doc.line(15, currentY + 1.5, 195, currentY + 1.5);

    currentY += 8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('CATEGORIA', 15, currentY);
    doc.text('VALOR TOTAL', 110, currentY);
    doc.text('PARTICIPAÇÃO (%)', 155, currentY);

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(15, currentY + 1.5, 195, currentY + 1.5);

    currentY += 5.5;
    const categories = Object.entries(juneCategorySummary);
    if (categories.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text('Nenhuma despesa registrada nesta competência.', 15, currentY);
      currentY += 8;
    } else {
      categories.forEach(([cat, amt]) => {
        const percentage = juneExpenses > 0 ? (amt / juneExpenses) * 100 : 0;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(30, 41, 59);
        doc.text(cat, 15, currentY);
        
        doc.setFont('helvetica', 'bold');
        doc.text(formatBRL(amt), 110, currentY);
        doc.text(`${percentage.toFixed(1)}%`, 155, currentY);

        // Visual linear gauge bar
        doc.setFillColor(241, 245, 249);
        doc.rect(15, currentY + 1.5, 180, 1.2, 'F');
        doc.setFillColor(245, 158, 11); // amber bar
        doc.rect(15, currentY + 1.5, Math.max(1, (percentage / 100) * 180), 1.2, 'F');

        currentY += 7.5;
      });
    }

    // 4. Section 2: Full Ledger Transactions
    currentY += 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('2. RELATÓRIO DETALHADO DE LANÇAMENTOS', 15, currentY);
    
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.4);
    doc.line(15, currentY + 1.5, 195, currentY + 1.5);

    currentY += 8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('DATA', 15, currentY);
    doc.text('DESCRIÇÃO', 35, currentY);
    doc.text('CATEGORIA', 105, currentY);
    doc.text('TIPO', 145, currentY);
    doc.text('VALOR', 170, currentY);

    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.2);
    doc.line(15, currentY + 1.5, 195, currentY + 1.5);

    currentY += 5.5;
    const sortedJune = [...juneFinances].sort((a, b) => b.date.localeCompare(a.date));

    sortedJune.forEach((rec, idx) => {
      if (currentY > 270) {
        doc.addPage();
        
        // Secondary Header
        doc.setFillColor(15, 23, 42);
        doc.rect(15, 15, 180, 10, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(255, 255, 255);
        doc.text('Demonstrativo Financeiro - Junho / 2026 (Continuação)', 20, 21.5);

        currentY = 34;
        
        // Reprint headers
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        doc.text('DATA', 15, currentY);
        doc.text('DESCRIÇÃO', 35, currentY);
        doc.text('CATEGORIA', 105, currentY);
        doc.text('TIPO', 145, currentY);
        doc.text('VALOR', 170, currentY);

        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.2);
        doc.line(15, currentY + 1.5, 195, currentY + 1.5);

        currentY += 5.5;
      }

      // Zebra background striping
      if (idx % 2 === 0) {
        doc.setFillColor(248, 250, 252);
        doc.rect(15, currentY - 3.5, 180, 5, 'F');
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(30, 41, 59);

      // Format date DD/MM/YYYY
      const formattedDate = rec.date.split('-').reverse().join('/');
      doc.text(formattedDate, 15, currentY);

      const truncatedDesc = rec.description.length > 42 ? rec.description.substring(0, 39) + '...' : rec.description;
      doc.text(truncatedDesc, 35, currentY);
      doc.text(rec.category, 105, currentY);

      if (rec.type === 'receita') {
        doc.setTextColor(16, 185, 129);
        doc.text('ENTRADA', 145, currentY);
        doc.setFont('helvetica', 'bold');
        doc.text(`+ ${formatBRL(rec.amount)}`, 170, currentY);
      } else {
        doc.setTextColor(239, 68, 68);
        doc.text('SAÍDA', 145, currentY);
        doc.setFont('helvetica', 'bold');
        doc.text(`- ${formatBRL(rec.amount)}`, 170, currentY);
      }

      currentY += 5.5;
    });

    // Page numbering and footer decoration
    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.5);
      doc.line(15, 282, 195, 282);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(148, 163, 184);
      doc.text('Gerado de forma automatizada pelo LifeOS Pro - Wagner Service', 15, 287);
      doc.text(`Página ${i} de ${totalPages}`, 175, 287);
    }

    doc.save('Demonstrativo_Financeiro_Junho_2026.pdf');
  };

  return (
    <div className="space-y-6">
      {/* Date filter row with custom Month and Year selectors */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 p-4 rounded-2xl border border-slate-800 no-print">
        {/* Quick Filters */}
        <div className="space-y-1.5">
          <span className="text-[10px] text-slate-500 uppercase tracking-wider font-extrabold block">Filtro Rápido</span>
          <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-850 max-w-max">
            {(['Hoje', 'Semana', 'Mês', 'Ano', 'Todos'] as DateFilter[]).map((tab) => (
              <button
                key={tab}
                onClick={() => {
                  setDateFilter(tab);
                  setSelectedMonth('Todos');
                  setSelectedYear('Todos');
                }}
                className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  dateFilter === tab && selectedMonth === 'Todos' && selectedYear === 'Todos'
                    ? 'bg-amber-500 text-slate-950 shadow-xs' 
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Custom Period Selectors */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="space-y-1.5">
            <span className="text-[10px] text-slate-500 uppercase tracking-wider font-extrabold block">Mês Específico</span>
            <select
              value={selectedMonth}
              onChange={(e) => {
                setSelectedMonth(e.target.value);
                setDateFilter('Todos');
              }}
              className="bg-slate-950 border border-slate-800 text-slate-300 text-xs font-semibold rounded-xl px-3.5 py-2 outline-none focus:border-amber-500 transition-all cursor-pointer"
            >
              <option value="Todos">Qualquer Mês</option>
              <option value="01">Janeiro (01)</option>
              <option value="02">Fevereiro (02)</option>
              <option value="03">Março (03)</option>
              <option value="04">Abril (04)</option>
              <option value="05">Maio (05)</option>
              <option value="06">Junho (06)</option>
              <option value="07">Julho (07)</option>
              <option value="08">Agosto (08)</option>
              <option value="09">Setembro (09)</option>
              <option value="10">Outubro (10)</option>
              <option value="11">Novembro (11)</option>
              <option value="12">Dezembro (12)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <span className="text-[10px] text-slate-500 uppercase tracking-wider font-extrabold block">Ano Específico</span>
            <select
              value={selectedYear}
              onChange={(e) => {
                setSelectedYear(e.target.value);
                setDateFilter('Todos');
              }}
              className="bg-slate-950 border border-slate-800 text-slate-300 text-xs font-semibold rounded-xl px-3.5 py-2 outline-none focus:border-amber-500 transition-all cursor-pointer"
            >
              <option value="Todos">Qualquer Ano</option>
              <option value="2024">2024</option>
              <option value="2025">2025</option>
              <option value="2026">2026</option>
              <option value="2027">2027</option>
            </select>
          </div>

          {(selectedMonth !== 'Todos' || selectedYear !== 'Todos') && (
            <div className="space-y-1.5 self-end">
              <button
                onClick={() => {
                  setSelectedMonth('Todos');
                  setSelectedYear('Todos');
                  setDateFilter('Todos');
                }}
                className="text-xs text-rose-400 hover:text-rose-300 font-bold bg-rose-500/10 hover:bg-rose-500/20 px-3 py-2 rounded-xl transition cursor-pointer"
              >
                Limpar Período
              </button>
            </div>
          )}
        </div>
      </div>

      {/* KPI mini-dashboard cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Total Revenues */}
        <div className="bg-slate-900 p-5 rounded-2xl border border-slate-800 flex items-center gap-4">
          <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-xl">
            <ArrowUpRight className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Receitas Totais</span>
            <p className="text-xl font-extrabold text-white font-mono mt-0.5">R$ {totalRevenues.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
          </div>
        </div>

        {/* Total Expenses */}
        <div className="bg-slate-900 p-5 rounded-2xl border border-slate-800 flex items-center gap-4">
          <div className="p-3 bg-red-500/10 text-red-400 rounded-xl">
            <ArrowDownRight className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Despesas Totais</span>
            <p className="text-xl font-extrabold text-white font-mono mt-0.5">R$ {totalExpenses.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
          </div>
        </div>

        {/* Total Profit */}
        <div className={`p-5 rounded-2xl border flex items-center gap-4 ${
          totalProfit >= 0 ? 'bg-slate-900 border-emerald-500/20' : 'bg-slate-900 border-red-500/20'
        }`}>
          <div className={`p-3 rounded-xl ${
            totalProfit >= 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
          }`}>
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Saldo / Lucro Estimado</span>
            <p className={`text-xl font-black font-mono mt-0.5 ${
              totalProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
            }`}>R$ {totalProfit.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
          </div>
        </div>
      </div>

      {/* Grid: Charts + Transaction list */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Coluna de Gráficos e Comparativos */}
        <div className="space-y-6">
          {/* Expenses by Category Breakdown */}
          <div className="bg-slate-900 p-5 rounded-2xl border border-slate-800 space-y-4">
            <h3 className="font-bold text-slate-300 text-sm flex items-center gap-2 border-b border-slate-850 pb-2.5">
              <PieChart className="w-4 h-4 text-amber-500" />
              <span>Gasto por Categoria ({getFilterLabel()})</span>
            </h3>

            <div className="space-y-3 pt-1">
              {Object.keys(categorySummary).length === 0 ? (
                <p className="text-xs text-slate-500 italic text-center py-6">Nenhuma despesa lançada nesta linha do tempo.</p>
              ) : (
                Object.entries(categorySummary).map(([cat, amt]) => {
                  const percentage = totalExpenses > 0 ? (amt / totalExpenses) * 100 : 0;
                  return (
                    <div key={cat} className="space-y-1 text-xs">
                      <div className="flex justify-between items-center text-slate-400 font-medium">
                        <span>{cat}</span>
                        <span className="font-bold text-slate-200 font-mono">R$ {amt.toFixed(2)} ({percentage.toFixed(0)}%)</span>
                      </div>
                      {/* Visual Progress bar */}
                      <div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden">
                        <div 
                          className={`h-full rounded-full ${
                            cat === 'Combustível' ? 'bg-amber-500' :
                            cat === 'Peças' ? 'bg-blue-500' :
                            cat === 'Ferramentas' ? 'bg-purple-500' :
                            cat === 'Marketing' ? 'bg-pink-500' :
                            cat === 'Salários' ? 'bg-teal-500' : 'bg-slate-400'
                          }`}
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Monthly Comparison Bar Chart */}
          <div className="bg-slate-900 p-5 rounded-2xl border border-slate-800 space-y-4">
            <h3 className="font-bold text-slate-300 text-sm flex items-center gap-2 border-b border-slate-850 pb-2.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse" />
              <span>Comparativo de Fluxo de Caixa ({chartYear})</span>
            </h3>

            <div className="h-[210px] w-full pt-1">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={monthlyChartData}
                  margin={{ top: 10, right: 5, left: -25, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" opacity={0.2} vertical={false} />
                  <XAxis 
                    dataKey="name" 
                    stroke="#475569" 
                    fontSize={10} 
                    tickLine={false} 
                    axisLine={false} 
                  />
                  <YAxis 
                    stroke="#475569" 
                    fontSize={9} 
                    tickLine={false} 
                    axisLine={false} 
                    tickFormatter={(val) => val > 0 ? `R$${val}` : '0'}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#090d16',
                      borderColor: '#1e293b',
                      borderRadius: '12px',
                    }}
                    labelStyle={{ color: '#94a3b8', fontWeight: 'bold', fontSize: '10px' }}
                    itemStyle={{ fontSize: '10px', padding: '1px 0' }}
                    formatter={(value: any) => [`R$ ${Number(value).toFixed(2)}`, '']}
                  />
                  <Legend 
                    verticalAlign="top" 
                    height={28} 
                    iconType="circle"
                    iconSize={7}
                    wrapperStyle={{ fontSize: '10px', color: '#94a3b8' }}
                  />
                  <Bar 
                    dataKey="Receitas" 
                    name="Receitas"
                    fill="#10b981" 
                    radius={[3, 3, 0, 0]} 
                    maxBarSize={12}
                  />
                  <Bar 
                    dataKey="Despesas" 
                    name="Despesas"
                    fill="#f43f5e" 
                    radius={[3, 3, 0, 0]} 
                    maxBarSize={12}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Transactions list */}
        <div className="bg-slate-900 p-5 rounded-2xl border border-slate-800 lg:col-span-2 space-y-4.5">
          {/* List actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-850">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-500" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Pesquisar Transações..."
                className="w-full text-xs bg-slate-950 border border-slate-850 hover:border-slate-800 rounded-lg pl-8 pr-3 py-2 outline-hidden focus:ring-1 focus:ring-amber-500 transition-all text-slate-200"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleExportPDF}
                title="Exportar Demonstrativo Mensal (PDF)"
                className="bg-slate-800 hover:bg-slate-750 border border-slate-750 text-slate-200 font-bold text-[11px] uppercase py-2 px-3.5 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5 text-amber-500" />
                <span>Exportar PDF</span>
              </button>

              <button
                onClick={handleOpenAdd}
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] uppercase py-2 px-3.5 rounded-lg transition-colors flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-slate-950" />
                <span>Novo Lançamento</span>
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-850 max-h-[400px] overflow-y-auto pr-1">
            {filteredFinances.map((rec) => (
              <div key={rec.id} className="py-2.5 flex items-center justify-between gap-4 text-xs font-medium group">
                <div className="flex items-center gap-2.5">
                  <div className={`p-2 rounded-lg shrink-0 ${
                    rec.type === 'receita' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-500'
                  }`}>
                    {rec.type === 'receita' ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                  </div>
                  <div className="space-y-0.5">
                    <p className="font-extrabold text-slate-200">{rec.description}</p>
                    <div className="flex items-center gap-2 text-[10px] text-slate-500 font-light">
                      <span className="font-semibold bg-slate-950 text-slate-400 px-1.5 py-0.5 rounded-sm uppercase border border-slate-850">{rec.category}</span>
                      <span>•</span>
                      <span>{rec.date.split('-').reverse().join('/')}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className={`font-bold font-mono text-xs sm:text-sm ${
                    rec.type === 'receita' ? 'text-emerald-400' : 'text-red-400'
                  }`}>
                    {rec.type === 'receita' ? '+' : '-'} R$ {rec.amount.toFixed(2)}
                  </span>
                  
                  {confirmDeleteId === rec.id ? (
                    <div className="flex items-center gap-1.5 bg-rose-500/10 border border-rose-500/20 px-2 py-1 rounded-xl animate-in fade-in zoom-in-95 duration-100">
                      <span className="text-[9px] font-extrabold text-rose-400 uppercase font-sans">Excluir?</span>
                      <button
                        onClick={() => {
                          handleDelete(rec.id);
                          setConfirmDeleteId(null);
                        }}
                        className="bg-rose-500 hover:bg-rose-600 text-slate-950 text-[9px] font-extrabold px-1.5 py-0.5 rounded transition cursor-pointer"
                      >
                        Sim
                      </button>
                      <button
                        onClick={() => setConfirmDeleteId(null)}
                        className="text-slate-400 hover:text-white font-extrabold text-[9px] px-1 py-0.5 transition cursor-pointer"
                      >
                        Não
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmDeleteId(rec.id)}
                      className="p-1 text-slate-500 hover:text-rose-500 hover:bg-slate-850 rounded-lg transition-colors cursor-pointer"
                      title="Excluir Transação"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}

            {filteredFinances.length === 0 && (
              <p className="text-xs text-slate-500 italic text-center py-12">Nenhum lançamento cadastrado correspondente aos filtros.</p>
            )}
          </div>
        </div>
      </div>

      {/* Add Finance Transaction modal popup */}
      {isFormOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 rounded-3xl shadow-xl w-full max-w-md overflow-hidden border border-slate-850 animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="px-5 py-4 bg-slate-950 text-white flex items-center justify-between border-b border-slate-850">
              <h3 className="font-bold text-sm tracking-wide text-amber-500">Lançar Transação Financeira</h3>
              <button 
                onClick={() => setIsFormOpen(false)}
                className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {/* Type toggle selection */}
              <div className="grid grid-cols-2 bg-slate-950 p-1 rounded-xl gap-1 border border-slate-850">
                <button
                  type="button"
                  onClick={() => handleTypeChange('receita')}
                  className={`text-xs font-bold py-2 rounded-lg transition-all cursor-pointer ${
                    formType === 'receita' 
                      ? 'bg-emerald-500 text-slate-950' 
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Entrada (Receita)
                </button>
                <button
                  type="button"
                  onClick={() => handleTypeChange('despesa')}
                  className={`text-xs font-bold py-2 rounded-lg transition-all cursor-pointer ${
                    formType === 'despesa' 
                      ? 'bg-red-500 text-slate-950' 
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Saída (Despesa)
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Valor do Lançamento (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={formAmount}
                  onChange={(e) => setFormAmount(e.target.value)}
                  className="w-full text-sm bg-slate-955 border border-slate-800 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Categoria</label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value as FinanceCategory)}
                  className="w-full text-sm bg-slate-955 border border-slate-800 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                >
                  {formType === 'receita' ? (
                    <option value="Outros" className="bg-slate-900 text-slate-250">Serviços Executados</option>
                  ) : (
                    <>
                      <option value="Combustível" className="bg-slate-900 text-slate-250">Combustível</option>
                      <option value="Peças" className="bg-slate-900 text-slate-250">Peças e Gás de Reposição</option>
                      <option value="Ferramentas" className="bg-slate-900 text-slate-250">Ferramentas e Acessórios</option>
                      <option value="Marketing" className="bg-slate-900 text-slate-250">Anúncios e Propaganda</option>
                      <option value="Salários" className="bg-slate-900 text-slate-250">Ajudantes e Diárias</option>
                      <option value="Impostos" className="bg-slate-900 text-slate-250">Impostos (MEI/Simples)</option>
                      <option value="Outros" className="bg-slate-900 text-slate-250">Outras Despesas</option>
                    </>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Data Competência</label>
                <input
                  type="date"
                  required
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  className="w-full text-sm bg-slate-955 border border-slate-800 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Descrição do Lançamento</label>
                <input
                  type="text"
                  required
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Ex: Combustível Fiorino de serviço..."
                  className="w-full text-sm bg-slate-955 border border-slate-800 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-amber-500 outline-hidden text-slate-200 placeholder:text-slate-600"
                />
              </div>

              {/* CTAs */}
              <div className="border-t border-slate-850 pt-4 flex items-center justify-end gap-2.5 mt-4">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="bg-slate-800 hover:bg-slate-750 text-slate-300 text-xs font-bold px-4 py-2.5 rounded-xl transition-all cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold px-5 py-2.5 rounded-xl shadow-sm transition-all cursor-pointer"
                >
                  Confirmar Lançamento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

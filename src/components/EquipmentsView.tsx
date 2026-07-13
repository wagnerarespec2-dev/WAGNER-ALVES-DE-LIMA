import React, { useState } from 'react';
import { 
  Wrench, 
  Search, 
  Plus, 
  Trash2, 
  Edit2, 
  X, 
  AlertTriangle, 
  Calendar, 
  Activity, 
  Clock, 
  ShieldCheck, 
  User,
  PlusCircle,
  Bell
} from 'lucide-react';
import { Client, Equipment } from '../types';

interface EquipmentsViewProps {
  equipments: Equipment[];
  clients: Client[];
  onAddEquipment: (eq: Equipment) => void;
  onUpdateEquipment: (eq: Equipment) => void;
  onDeleteEquipment: (id: string) => void;
  onNavigateToTab: (tabId: string) => void;
  onAddAppointment: (app: any) => void;
  referenceDate?: string;
}

export default function EquipmentsView({
  equipments,
  clients,
  onAddEquipment,
  onUpdateEquipment,
  onDeleteEquipment,
  onNavigateToTab,
  onAddAppointment,
  referenceDate
}: EquipmentsViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEquipment, setEditingEquipment] = useState<Equipment | null>(null);
  const [confirmDeleteEquipmentId, setConfirmDeleteEquipmentId] = useState<string | null>(null);
  const [schedulingEquipment, setSchedulingEquipment] = useState<Equipment | null>(null);
  const [scheduleTime, setScheduleTime] = useState('10:00');

  // Form Fields
  const [formClientId, setFormClientId] = useState('');
  const [formType, setFormType] = useState('Ar-condicionado Split Wall');
  const [formBrand, setFormBrand] = useState('');
  const [formBtus, setFormBtus] = useState('');
  const [formInstallDate, setFormInstallDate] = useState('');
  const [formLastMaintenance, setFormLastMaintenance] = useState('');
  const [formNextMaintenance, setFormNextMaintenance] = useState('');
  const [formWarranty, setFormWarranty] = useState('');
  const [formSerialNumber, setFormSerialNumber] = useState('');

  // Handlers
  const handleOpenAdd = () => {
    setEditingEquipment(null);
    setFormClientId(clients[0]?.id || '');
    setFormType('Ar-condicionado Split Wall');
    setFormBrand('');
    setFormBtus('12.000 BTUs');
    setFormInstallDate(new Date().toISOString().split('T')[0]);
    setFormLastMaintenance(new Date().toISOString().split('T')[0]);
    setFormNextMaintenance(new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]); // + 6 months
    setFormWarranty('12 meses');
    setFormSerialNumber('');
    setIsFormOpen(true);
  };

  const handleOpenEdit = (eq: Equipment, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingEquipment(eq);
    setFormClientId(eq.clientId);
    setFormType(eq.type);
    setFormBrand(eq.brand);
    setFormBtus(eq.btus || '');
    setFormInstallDate(eq.installDate);
    setFormLastMaintenance(eq.lastMaintenance);
    setFormNextMaintenance(eq.nextMaintenance);
    setFormWarranty(eq.warranty);
    setFormSerialNumber(eq.serialNumber);
    setIsFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formClientId || !formBrand.trim()) return;

    const matchedClient = clients.find(c => c.id === formClientId);

    const payload: Equipment = {
      id: editingEquipment ? editingEquipment.id : `eq-${Date.now()}`,
      clientId: formClientId,
      clientName: matchedClient ? matchedClient.name : 'Cliente',
      type: formType,
      brand: formBrand,
      btus: formBtus,
      installDate: formInstallDate,
      lastMaintenance: formLastMaintenance,
      nextMaintenance: formNextMaintenance,
      warranty: formWarranty,
      serialNumber: formSerialNumber
    };

    if (editingEquipment) {
      onUpdateEquipment(payload);
    } else {
      onAddEquipment(payload);
    }
    setIsFormOpen(false);
  };

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onDeleteEquipment(id);
  };

  // Schedule Preventive Maintenance directly
  const handleQuickSchedule = (eq: Equipment, e: React.MouseEvent) => {
    e.stopPropagation();
    setSchedulingEquipment(eq);
    setScheduleTime('10:00');
  };

  // Calculations for Overdue Preventive Maintenance
  // Today count date
  const TODAY_DATE = new Date(referenceDate || '2026-06-14');
  
  const overdueAlerts = equipments.filter(eq => {
    const lastMaintDate = new Date(eq.lastMaintenance);
    const diffTime = TODAY_DATE.getTime() - lastMaintDate.getTime();
    const diffMonths = diffTime / (1000 * 60 * 60 * 24 * 30);
    return diffMonths >= 6; // 6 months or older without maintenance
  });

  const filteredEquipments = equipments.filter(eq => {
    return eq.brand.toLowerCase().includes(searchTerm.toLowerCase()) || 
           eq.type.toLowerCase().includes(searchTerm.toLowerCase()) || 
           (eq.clientName && eq.clientName.toLowerCase().includes(searchTerm.toLowerCase())) ||
           eq.serialNumber.toLowerCase().includes(searchTerm.toLowerCase());
  });

  return (
    <div className="space-y-6">
      {/* IA Alerts Section */}
      {overdueAlerts.length > 0 && (
        <div className="bg-amber-500/5 hover:bg-amber-500/10 rounded-3xl p-5 border border-amber-500/20 shadow-xs ring-4 ring-amber-500/5 transition-all">
          <div className="flex items-start gap-4">
            <div className="p-2.5 bg-amber-500/20 border border-amber-500/20 text-amber-400 rounded-xl shrink-0">
              <Bell className="w-5 h-5 text-amber-400 animate-bounce" />
            </div>
            <div className="space-y-1.5 flex-1 animate-in fade-in duration-200">
              <h3 className="font-bold text-amber-450 text-sm flex items-center gap-1.5">
                <span>Alertas de Manutenção Preventiva (Sugeridos pela IA)</span>
              </h3>
              <p className="text-xs text-slate-350 leading-relaxed font-light">
                Os seguintes equipamentos estão <strong className="text-amber-500 font-semibold">há mais de 6 meses sem manutenção preventiva</strong>. Higienizações regulares protegem a durabilidade e reduzem consumo energético:
              </p>
              
              <div className="pt-2 divide-y divide-slate-800/60 space-y-2">
                {overdueAlerts.map(eq => {
                  const monthsPassed = Math.floor((TODAY_DATE.getTime() - new Date(eq.lastMaintenance).getTime()) / (1000 * 60 * 60 * 24 * 30));
                  return (
                    <div key={eq.id} className="pt-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                      <div className="text-slate-300">
                        <span className="font-bold text-white">{eq.type} ({eq.brand})</span> do cliente <span className="font-semibold text-amber-500">{eq.clientName}</span> está há <strong className="text-rose-400 font-bold">{monthsPassed} meses</strong> sem higienização (Última: {eq.lastMaintenance.split('-').reverse().join('/')}).
                      </div>
                      <button
                        onClick={(e) => handleQuickSchedule(eq, e)}
                        className="self-start sm:self-center font-bold text-[10px] uppercase tracking-wider bg-amber-500 hover:bg-amber-400 text-slate-950 py-1.5 px-3 rounded-lg transition-colors text-nowrap"
                      >
                        Agendar Hoje (+R$180,00)
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 p-5 rounded-3xl border border-slate-800">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3.5 w-4 h-4 text-slate-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por marca, cliente, tipo de equipamento ou Nº de série..."
            className="w-full text-sm bg-slate-950 border border-slate-800 focus:bg-slate-950 rounded-xl pl-9 pr-4 py-2.5 outline-hidden focus:ring-2 focus:ring-amber-500 transition-all text-slate-200 placeholder:text-slate-500"
          />
        </div>

        <button
          onClick={handleOpenAdd}
          disabled={clients.length === 0}
          className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm transition-all disabled:opacity-40 shrink-0"
        >
          <PlusCircle className="w-4 h-4 pointer-events-none" />
          <span>Cadastrar Equipamento</span>
        </button>
      </div>

      {/* Grid of machines */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredEquipments.map((eq) => {
          const lastMDate = new Date(eq.lastMaintenance);
          const needsAlert = (TODAY_DATE.getTime() - lastMDate.getTime()) / (1000 * 60 * 60 * 24 * 30) >= 6;
          
          return (
            <div 
              key={eq.id}
              className={`bg-slate-900 rounded-3xl p-5 border shadow-sm hover:border-amber-500/35 transition-all flex flex-col justify-between group ${
                needsAlert ? 'border-amber-500/20 bg-amber-500/5' : 'border-slate-850'
              }`}
            >
              <div>
                {/* Header */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="space-y-0.5">
                    <span className="inline-block text-[9px] font-bold bg-slate-950 text-slate-400 px-2.5 py-0.5 rounded-md mb-2 border border-slate-800">
                      {eq.btus || 'Sem Capacidade'}
                    </span>
                    <h3 className="font-bold text-white text-sm tracking-tight">{eq.type}</h3>
                    <p className="text-xs font-semibold text-slate-400">{eq.brand}</p>
                  </div>

                  <div className="flex items-center gap-1 opacity-85 group-hover:opacity-100 transition-all">
                    <button 
                      onClick={(e) => handleOpenEdit(eq, e)}
                      className="p-1.5 hover:bg-slate-800 text-slate-400 hover:text-white rounded-lg transition-colors"
                      title="Editar Máquina"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    {confirmDeleteEquipmentId === eq.id ? (
                      <div className="flex items-center gap-1 bg-rose-500/10 border border-rose-500/20 px-2.0 py-0.5 rounded-lg animate-in fade-in zoom-in-95 duration-100" onClick={(e) => e.stopPropagation()}>
                        <span className="text-[9px] font-extrabold text-rose-455 uppercase font-sans">Excluir?</span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(eq.id, e);
                            setConfirmDeleteEquipmentId(null);
                          }}
                          className="bg-rose-500 hover:bg-rose-600 text-slate-950 font-black text-[9px] px-1.5 py-0.5 rounded transition cursor-pointer"
                        >
                          Sim
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteEquipmentId(null);
                          }}
                          className="text-slate-400 hover:text-white font-extrabold text-[9px] px-1 py-0.5 transition cursor-pointer"
                        >
                          Não
                        </button>
                      </div>
                    ) : (
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDeleteEquipmentId(eq.id);
                        }}
                        className="p-1.5 hover:bg-rose-500/15 text-slate-400 hover:text-rose-500 rounded-lg transition-colors cursor-pointer"
                        title="Excluir"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Client Link */}
                <div className="mt-4 flex items-center gap-1.5 text-xs text-slate-300 bg-slate-950/50 border border-slate-850 p-2.5 rounded-xl font-medium">
                  <User className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span className="truncate">Cliente: <strong className="text-amber-500 font-medium">{eq.clientName}</strong></span>
                </div>

                {/* Dates & Series */}
                <div className="mt-4 space-y-2 text-xs">
                  <div className="flex justify-between items-center text-slate-400">
                    <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-slate-500" />Instalação:</span>
                    <span className="font-medium text-white">{eq.installDate.split('-').reverse().join('/')}</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-400">
                    <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-slate-500" />Última preventiva:</span>
                    <span className={`font-semibold ${needsAlert ? 'text-amber-500' : 'text-slate-300'}`}>{eq.lastMaintenance.split('-').reverse().join('/')}</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-400">
                    <span className="flex items-center gap-1"><Activity className="w-3.5 h-3.5 text-slate-500" />Próxima preventiva:</span>
                    <span className={`font-bold ${needsAlert ? 'text-rose-450' : 'text-emerald-400'}`}>{eq.nextMaintenance.split('-').reverse().join('/')}</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-400">
                    <span className="flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5 text-slate-500" />Garantia fabricante:</span>
                    <span className="font-medium text-slate-300">{eq.warranty}</span>
                  </div>
                </div>
              </div>

              {/* Serial number */}
              <div className="mt-4 pt-3.5 border-t border-slate-850 flex items-center justify-between text-[11px] text-slate-500 font-mono">
                <span>Série: {eq.serialNumber || 'N/A'}</span>
                {needsAlert && (
                  <span className="flex items-center gap-1 font-bold text-amber-500 bg-amber-500/10 border border-amber-500/10 px-2.5 py-0.5 rounded-full text-[9px] uppercase">
                    <AlertTriangle className="w-3 h-3 text-amber-500" />
                    <span>OVERDUE</span>
                  </span>
                )}
              </div>
            </div>
          );
        })}

        {filteredEquipments.length === 0 && (
          <div className="col-span-full py-12 text-center text-slate-500">
            Nenhum equipamento correspondente à busca.
          </div>
        )}
      </div>

      {/* Add / Edit Machine Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 rounded-3xl shadow-xl w-full max-w-lg overflow-hidden border border-slate-850 animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="px-5 py-4 bg-slate-950 text-white flex items-center justify-between border-b border-slate-850">
              <h3 className="font-bold text-sm tracking-wide text-amber-500">
                {editingEquipment ? 'Editar Equipamento do Cliente' : 'Adicionar Equipamento ao Cliente'}
              </h3>
              <button 
                onClick={() => setIsFormOpen(false)}
                className="p-1 hover:bg-slate-800 rounded-lg text-slate-450"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Vincular ao Cliente *</label>
                  <select
                    required
                    value={formClientId}
                    onChange={(e) => setFormClientId(e.target.value)}
                    className="w-full text-sm bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 transition-all font-medium"
                  >
                    {clients.map(c => (
                      <option key={c.id} value={c.id} className="bg-slate-900 text-slate-200">{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Tipo de Aparelho</label>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value)}
                    className="w-full text-sm bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 transition-all"
                  >
                    <option value="Ar-condicionado Split Wall" className="bg-slate-900 text-slate-200">Split Wall</option>
                    <option value="Ar-condicionado Cassete" className="bg-slate-900 text-slate-200">Cassete</option>
                    <option value="Ar-condicionado Piso Teto" className="bg-slate-900 text-slate-200">Piso Teto</option>
                    <option value="Chiller Condensador" className="bg-slate-900 text-slate-200">Chiller Água Gelada</option>
                    <option value="Câmara Fria Refrigerada" className="bg-slate-900 text-slate-200">Câmara Fria</option>
                    <option value="Expositor Refrigerado" className="bg-slate-900 text-slate-200">Expositor de Bebidas</option>
                    <option value="Geladeira / Refrigerador" className="bg-slate-900 text-slate-200">Refrigerador Comercial</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Marca do Fabricante *</label>
                  <input
                    type="text"
                    required
                    value={formBrand}
                    onChange={(e) => setFormBrand(e.target.value)}
                    placeholder="LG, Carrier, Samsung, Elgin..."
                    className="w-full text-sm bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 placeholder:text-slate-650"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Capacidade (BTUs / Potência)</label>
                  <input
                    type="text"
                    value={formBtus}
                    onChange={(e) => setFormBtus(e.target.value)}
                    placeholder="Ex: 12.000 BTUs, 2 HP..."
                    className="w-full text-sm bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 placeholder:text-slate-655"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Número de Série</label>
                  <input
                    type="text"
                    value={formSerialNumber}
                    onChange={(e) => setFormSerialNumber(e.target.value)}
                    placeholder="S/N: 2983-ABC-02"
                    className="w-full text-sm bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 placeholder:text-slate-655"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Data da Instalação</label>
                  <input
                    type="date"
                    value={formInstallDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormInstallDate(val);
                      if (!editingEquipment && val) {
                        setFormLastMaintenance(val);
                        const parsed = new Date(val + 'T00:00:00');
                        if (!isNaN(parsed.getTime())) {
                          parsed.setMonth(parsed.getMonth() + 6);
                          setFormNextMaintenance(parsed.toISOString().split('T')[0]);
                        }
                      }
                    }}
                    className="w-full text-sm bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Garantia Técnica</label>
                  <input
                    type="text"
                    value={formWarranty}
                    onChange={(e) => setFormWarranty(e.target.value)}
                    placeholder="Ex: 12 meses, até 2026..."
                    className="w-full text-sm bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 placeholder:text-slate-655"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Última Higienização / Manut.</label>
                  <input
                    type="date"
                    value={formLastMaintenance}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormLastMaintenance(val);
                      if (val) {
                        const parsed = new Date(val + 'T00:00:00');
                        if (!isNaN(parsed.getTime())) {
                          parsed.setMonth(parsed.getMonth() + 6);
                          setFormNextMaintenance(parsed.toISOString().split('T')[0]);
                        }
                      }
                    }}
                    className="w-full text-sm bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Próxima Higienização (Sugerida)</label>
                  <input
                    type="date"
                    value={formNextMaintenance}
                    onChange={(e) => setFormNextMaintenance(e.target.value)}
                    className="w-full text-sm bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200"
                  />
                </div>
              </div>

              {/* CTAs */}
              <div className="border-t border-slate-850 pt-4 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-350 text-xs font-semibold px-4 py-2.5 rounded-xl transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold px-5 py-2.5 rounded-xl shadow-sm transition-all"
                >
                  {editingEquipment ? 'Salvar Alterações' : 'Concluir Cadastro'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Schedule Modal */}
      {schedulingEquipment && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 rounded-3xl shadow-xl w-full max-w-md overflow-hidden border border-slate-850 animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="px-5 py-4 bg-slate-950 text-white flex items-center justify-between border-b border-slate-850">
              <h3 className="font-bold text-sm tracking-wide text-amber-500">Agendar Visita Preventiva</h3>
              <button 
                onClick={() => setSchedulingEquipment(null)}
                className="p-1 hover:bg-slate-800 rounded-lg text-slate-450"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-slate-300">
              <p className="leading-relaxed">
                Você está agendando uma visita preventiva de higienização e manutenção de <strong className="text-white">{schedulingEquipment.type} ({schedulingEquipment.brand})</strong> para o cliente <strong className="text-amber-500">{schedulingEquipment.clientName}</strong>.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Horário Desejado para Hoje (HH:MM) *</label>
                <input
                  type="time"
                  value={scheduleTime}
                  onChange={(e) => setScheduleTime(e.target.value)}
                  className="w-full text-sm bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500"
                />
              </div>

              {/* CTAs */}
              <div className="border-t border-slate-850 pt-4 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setSchedulingEquipment(null)}
                  className="bg-slate-850 hover:bg-slate-700 text-slate-350 text-xs font-semibold px-4 py-2.5 rounded-xl transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const todayStr = referenceDate || '2026-06-14';
                    const newApp = {
                      id: `a-${Date.now()}`,
                      clientId: schedulingEquipment.clientId,
                      clientName: schedulingEquipment.clientName,
                      date: todayStr,
                      time: scheduleTime,
                      local: clients.find(c => c.id === schedulingEquipment.clientId)?.address || 'Endereço do cliente',
                      description: `Visita técnica de preventiva - ${schedulingEquipment.type} (${schedulingEquipment.brand}) Serie: ${schedulingEquipment.serialNumber || 'N/A'}. Manutenção após 6 meses vencida.`,
                      valueEstimated: 180.00,
                      status: 'Agendado' as const
                    };
                    onAddAppointment(newApp);
                    setSchedulingEquipment(null);
                    onNavigateToTab('agenda');
                  }}
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold px-5 py-2.5 rounded-xl shadow-sm transition-all"
                >
                  Confirmar Agendamento
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

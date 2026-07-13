import React, { useState, useEffect } from 'react';
import { 
  X, 
  UserPlus, 
  FileText, 
  Calendar, 
  Plus, 
  AlertTriangle,
  Info,
  Check,
  Building,
  User,
  Wrench,
  DollarSign,
  MapPin,
  Clock
} from 'lucide-react';
import { Client, Equipment, OrderOfService, Appointment, BusinessUnit, ClientCategory, OSStatus, AppointmentStatus } from '../types';

interface QuickCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab: 'client' | 'os' | 'appointment';
  clients: Client[];
  equipments: Equipment[];
  businessUnits: BusinessUnit[];
  selectedBusinessUnitId: string;
  onAddClient: (client: Client) => void;
  onAddOrder: (order: OrderOfService) => void;
  onAddAppointment: (app: Appointment) => void;
  referenceDate?: string;
}

export default function QuickCreateModal({
  isOpen,
  onClose,
  initialTab,
  clients,
  equipments,
  businessUnits,
  selectedBusinessUnitId,
  onAddClient,
  onAddOrder,
  onAddAppointment,
  referenceDate = '2026-06-14'
}: QuickCreateModalProps) {
  const [activeTab, setActiveTab] = useState<'client' | 'os' | 'appointment'>(initialTab);
  const TODAY_STR = referenceDate || new Date().toISOString().split('T')[0];

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  // General Notification feedback within modal
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // --- CLIENT FORM STATE ---
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientWhatsapp, setClientWhatsapp] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientAddress, setClientAddress] = useState('');
  const [clientCpfCnpj, setClientCpfCnpj] = useState('');
  const [clientCategory, setClientCategory] = useState<ClientCategory>('Residencial');
  const [clientNotes, setClientNotes] = useState('');
  const [clientBUId, setClientBUId] = useState('bu1');

  // --- OS FORM STATE ---
  const [osClientId, setOsClientId] = useState('');
  const [osEquipmentId, setOsEquipmentId] = useState('');
  const [osManualEquipment, setOsManualEquipment] = useState('');
  const [osService, setOsService] = useState('');
  const [osTotalValue, setOsTotalValue] = useState<number>(0);
  const [osStatus, setOsStatus] = useState<OSStatus>('Aberto');
  const [osDateCreated, setOsDateCreated] = useState(TODAY_STR);
  const [osBUId, setOsBUId] = useState('bu1');
  const [osWarrantyMonths, setOsWarrantyMonths] = useState<number>(3);
  const [showNewClientFormInOS, setShowNewClientFormInOS] = useState(false);

  // --- APPOINTMENT FORM STATE ---
  const [appClientId, setAppClientId] = useState('');
  const [appDate, setAppDate] = useState(TODAY_STR);
  const [appTime, setAppTime] = useState('09:00');
  const [appLocal, setAppLocal] = useState('');
  const [appDescription, setAppDescription] = useState('');
  const [appValueEstimated, setAppValueEstimated] = useState<number>(0);
  const [appStatus, setAppStatus] = useState<AppointmentStatus>('Agendado');
  const [appBUId, setAppBUId] = useState('bu1');
  const [showNewClientFormInApp, setShowNewClientFormInApp] = useState(false);

  // Reset fields
  const resetClientFields = () => {
    setClientName('');
    setClientPhone('');
    setClientWhatsapp('');
    setClientEmail('');
    setClientAddress('');
    setClientCpfCnpj('');
    setClientCategory('Residencial');
    setClientNotes('');
    setClientBUId(selectedBusinessUnitId === 'all' ? 'bu1' : selectedBusinessUnitId);
  };

  const resetOSFields = () => {
    setOsClientId('');
    setOsEquipmentId('');
    setOsManualEquipment('');
    setOsService('');
    setOsTotalValue(0);
    setOsStatus('Aberto');
    setOsDateCreated(TODAY_STR);
    setOsBUId(selectedBusinessUnitId === 'all' ? 'bu1' : selectedBusinessUnitId);
    setOsWarrantyMonths(3);
    setShowNewClientFormInOS(false);
  };

  const resetAppFields = () => {
    setAppClientId('');
    setAppDate(TODAY_STR);
    setAppTime('09:00');
    setAppLocal('');
    setAppDescription('');
    setAppValueEstimated(0);
    setAppStatus('Agendado');
    setAppBUId(selectedBusinessUnitId === 'all' ? 'bu1' : selectedBusinessUnitId);
    setShowNewClientFormInApp(false);
  };

  // Sync BU Id selection when modal opens
  useEffect(() => {
    const defaultBU = selectedBusinessUnitId === 'all' ? 'bu1' : selectedBusinessUnitId;
    setClientBUId(defaultBU);
    setOsBUId(defaultBU);
    setAppBUId(defaultBU);
  }, [selectedBusinessUnitId, isOpen]);

  // When OS Client selection changes, auto select/filter first equipment and fill manual equipment default
  useEffect(() => {
    if (osClientId) {
      const clientEqs = equipments.filter(e => e.clientId === osClientId);
      if (clientEqs.length > 0) {
        setOsEquipmentId(clientEqs[0].id);
        setOsManualEquipment('');
      } else {
        setOsEquipmentId('');
        setOsManualEquipment('Aparelho Geral');
      }
      // Also sync BU with Client's BU if any
      const clientObj = clients.find(c => c.id === osClientId);
      if (clientObj && clientObj.businessUnitId) {
        setOsBUId(clientObj.businessUnitId);
      }
    }
  }, [osClientId, equipments, clients]);

  // When Appointment Client changes, auto-fill address
  useEffect(() => {
    if (appClientId) {
      const clientObj = clients.find(c => c.id === appClientId);
      if (clientObj) {
        setAppLocal(clientObj.address || '');
        if (clientObj.businessUnitId) {
          setAppBUId(clientObj.businessUnitId);
        }
      }
    }
  }, [appClientId, clients]);

  if (!isOpen) return null;

  // --- SUBMIT HANDLERS ---
  const handleClientSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !clientPhone.trim() || !clientAddress.trim()) return;

    const newClient: Client = {
      id: `c-${Date.now()}`,
      name: clientName,
      phone: clientPhone,
      whatsapp: clientWhatsapp || clientPhone.replace(/\D/g, ''),
      email: clientEmail,
      address: clientAddress,
      cpfCnpj: clientCpfCnpj,
      dateAdded: TODAY_STR,
      category: clientCategory,
      notes: clientNotes,
      businessUnitId: clientBUId
    };

    onAddClient(newClient);
    triggerSuccess("Cliente cadastrado com sucesso!");
    resetClientFields();
  };

  const handleOSSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    let targetClientId = osClientId;
    let targetClientName = '';

    // If adding a quick client inline within OS
    if (showNewClientFormInOS) {
      if (!clientName.trim() || !clientPhone.trim() || !clientAddress.trim()) {
        alert("Por favor, preencha o nome, telefone e endereço do novo cliente.");
        return;
      }
      const quickClient: Client = {
        id: `c-${Date.now()}`,
        name: clientName,
        phone: clientPhone,
        whatsapp: clientWhatsapp || clientPhone.replace(/\D/g, ''),
        email: clientEmail,
        address: clientAddress,
        cpfCnpj: clientCpfCnpj,
        dateAdded: TODAY_STR,
        category: clientCategory,
        notes: "Cadastrado via fluxo rápido de OS",
        businessUnitId: osBUId
      };
      onAddClient(quickClient);
      targetClientId = quickClient.id;
      targetClientName = quickClient.name;
    } else {
      if (!osClientId) return;
      const clientObj = clients.find(c => c.id === osClientId);
      targetClientName = clientObj ? clientObj.name : 'Cliente Geral';
    }

    let eqDetail = osManualEquipment;
    if (osEquipmentId) {
      const eqObj = equipments.find(e => e.id === osEquipmentId);
      if (eqObj) {
        eqDetail = `${eqObj.brand} ${eqObj.type} ${eqObj.btus || ''}`;
      }
    }

    const newOS: OrderOfService = {
      id: `os-${Date.now()}`,
      osNumber: `OS-${Math.floor(100000 + Math.random() * 900000)}`,
      clientId: targetClientId,
      clientName: targetClientName,
      equipmentId: osEquipmentId || undefined,
      equipmentDetail: eqDetail,
      service: osService,
      materials: [],
      totalValue: osTotalValue,
      status: osStatus,
      dateCreated: osDateCreated,
      warrantyMonths: osWarrantyMonths,
      businessUnitId: osBUId,
      paymentStatus: 'Pendente'
    };

    onAddOrder(newOS);
    triggerSuccess(`Ordem de Serviço ${newOS.osNumber} criada!`);
    resetOSFields();
    resetClientFields();
  };

  const handleAppSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    let targetClientId = appClientId;
    let targetClientName = '';

    // If adding a quick client inline within Agenda
    if (showNewClientFormInApp) {
      if (!clientName.trim() || !clientPhone.trim() || !clientAddress.trim()) {
        alert("Por favor, preencha o nome, telefone e endereço do novo cliente.");
        return;
      }
      const quickClient: Client = {
        id: `c-${Date.now()}`,
        name: clientName,
        phone: clientPhone,
        whatsapp: clientWhatsapp || clientPhone.replace(/\D/g, ''),
        email: clientEmail,
        address: clientAddress,
        cpfCnpj: clientCpfCnpj,
        dateAdded: TODAY_STR,
        category: clientCategory,
        notes: "Cadastrado via fluxo rápido de Agendamento",
        businessUnitId: appBUId
      };
      onAddClient(quickClient);
      targetClientId = quickClient.id;
      targetClientName = quickClient.name;
    } else {
      if (!appClientId) return;
      const clientObj = clients.find(c => c.id === appClientId);
      targetClientName = clientObj ? clientObj.name : 'Cliente Geral';
    }

    const newApp: Appointment = {
      id: `app-${Date.now()}`,
      clientId: targetClientId,
      clientName: targetClientName,
      date: appDate,
      time: appTime,
      local: appLocal || clientAddress,
      description: appDescription,
      valueEstimated: appValueEstimated,
      status: appStatus,
      businessUnitId: appBUId
    };

    onAddAppointment(newApp);
    triggerSuccess(`Agendamento de visita confirmado!`);
    resetAppFields();
    resetClientFields();
  };

  const triggerSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => {
      setSuccessMsg(null);
      onClose();
    }, 2200);
  };

  const activeBUList = businessUnits.filter(bu => bu.isActive);

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-in fade-in duration-200 no-print">
      <div 
        className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl relative flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header decor splash */}
        <div className="absolute -right-12 -top-12 w-32 h-32 bg-amber-500/10 blur-[50px] rounded-full pointer-events-none"></div>

        {/* Top Header Row */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-900/60 relative z-10">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-500/10 text-amber-500 rounded-xl">
              <Plus className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <h2 className="font-extrabold text-white text-base">Criação Rápida Global</h2>
              <p className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold mt-0.5">Adicione registros de qualquer tela do sistema</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl transition cursor-pointer border border-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Selection Row */}
        <div className="bg-slate-950/60 p-2.5 flex gap-1 border-b border-slate-800/80">
          <button
            type="button"
            onClick={() => { setActiveTab('client'); setSuccessMsg(null); }}
            className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl font-bold text-xs transition cursor-pointer ${
              activeTab === 'client' 
                ? 'bg-amber-500 text-slate-950 shadow-md' 
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-850'
            }`}
          >
            <UserPlus className="w-4 h-4 shrink-0" />
            <span>Novo Cliente</span>
          </button>
          
          <button
            type="button"
            onClick={() => { setActiveTab('os'); setSuccessMsg(null); }}
            className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl font-bold text-xs transition cursor-pointer ${
              activeTab === 'os' 
                ? 'bg-amber-500 text-slate-950 shadow-md' 
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-850'
            }`}
          >
            <FileText className="w-4 h-4 shrink-0" />
            <span>Nova OS</span>
          </button>

          <button
            type="button"
            onClick={() => { setActiveTab('appointment'); setSuccessMsg(null); }}
            className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl font-bold text-xs transition cursor-pointer ${
              activeTab === 'appointment' 
                ? 'bg-amber-500 text-slate-950 shadow-md' 
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-850'
            }`}
          >
            <Calendar className="w-4 h-4 shrink-0" />
            <span>Agendamento</span>
          </button>
        </div>

        {/* Form area */}
        <div className="p-6 overflow-y-auto flex-1 relative min-h-[300px]">
          {/* SUCCESS MESSAGE OVERLAY */}
          {successMsg && (
            <div className="absolute inset-0 bg-slate-900/90 backdrop-blur-xs flex flex-col items-center justify-center text-center p-6 z-20 animate-in fade-in duration-200">
              <div className="w-16 h-16 bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded-2xl flex items-center justify-center mb-4 animate-bounce">
                <Check className="w-8 h-8" />
              </div>
              <h3 className="font-extrabold text-slate-100 text-lg mb-1">{successMsg}</h3>
              <p className="text-xs text-slate-400">Gravando alterações na nuvem offline local...</p>
            </div>
          )}

          {/* 1. CLIENT FORM */}
          {activeTab === 'client' && (
            <form onSubmit={handleClientSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Nome Completo / Razão Social *</label>
                  <input
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Nome do cliente ou empresa"
                    className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Celular / WhatsApp *</label>
                  <input
                    type="text"
                    required
                    value={clientPhone}
                    onChange={(e) => {
                      setClientPhone(e.target.value);
                      if (!clientWhatsapp) {
                        setClientWhatsapp(e.target.value.replace(/\D/g, ''));
                      }
                    }}
                    placeholder="Ex: (11) 99999-9999"
                    className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">E-mail</label>
                  <input
                    type="email"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="cliente@email.com"
                    className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">CPF ou CNPJ</label>
                  <input
                    type="text"
                    value={clientCpfCnpj}
                    onChange={(e) => setClientCpfCnpj(e.target.value)}
                    placeholder="CPF/CNPJ para notas e relatórios"
                    className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Categoria de Cliente</label>
                  <select
                    value={clientCategory}
                    onChange={(e) => setClientCategory(e.target.value as ClientCategory)}
                    className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                  >
                    <option value="Residencial">Residencial</option>
                    <option value="Comercial">Comercial</option>
                    <option value="Industrial">Industrial</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Unidade de Atendimento</label>
                  <select
                    value={clientBUId}
                    onChange={(e) => setClientBUId(e.target.value)}
                    className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                  >
                    {activeBUList.map(bu => (
                      <option key={bu.id} value={bu.id}>{bu.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Endereço Completo *</label>
                <input
                  type="text"
                  required
                  value={clientAddress}
                  onChange={(e) => setClientAddress(e.target.value)}
                  placeholder="Rua, Número, Bairro, Cidade - UF"
                  className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Observações / Histórico Inicial</label>
                <textarea
                  value={clientNotes}
                  onChange={(e) => setClientNotes(e.target.value)}
                  placeholder="Particularidades deste cliente..."
                  rows={2}
                  className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium resize-none"
                />
              </div>

              <div className="flex justify-end pt-4 border-t border-slate-800/60">
                <button
                  type="submit"
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs px-6 py-3 rounded-xl transition shadow-md cursor-pointer flex items-center gap-2"
                >
                  <UserPlus className="w-4 h-4 text-slate-950" />
                  <span>Gravar Cliente</span>
                </button>
              </div>
            </form>
          )}

          {/* 2. ORDER OF SERVICE FORM */}
          {activeTab === 'os' && (
            <form onSubmit={handleOSSubmit} className="space-y-4">
              {/* Toggle to create client directly */}
              <div className="flex items-center justify-between bg-slate-950/40 p-3 rounded-xl border border-slate-800">
                <div className="flex items-center gap-2">
                  <Info className="w-4 h-4 text-amber-500 shrink-0" />
                  <span className="text-xs text-slate-300">Cliente ainda não está cadastrado?</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewClientFormInOS(!showNewClientFormInOS)}
                  className="text-xs font-bold text-amber-500 hover:underline bg-transparent"
                >
                  {showNewClientFormInOS ? 'Selecionar cliente existente' : '+ Cadastrar novo cliente'}
                </button>
              </div>

              {showNewClientFormInOS ? (
                /* INLINE QUICK CLIENT FIELDS */
                <div className="p-4 bg-slate-950 rounded-2xl border border-amber-500/10 space-y-3">
                  <h4 className="text-xs font-extrabold text-amber-500 uppercase tracking-wider flex items-center gap-1.5 mb-2">
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Cadastro Expresso do Cliente</span>
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Nome *</label>
                      <input
                        type="text"
                        required
                        value={clientName}
                        onChange={(e) => setClientName(e.target.value)}
                        placeholder="Nome do cliente"
                        className="w-full text-xs bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-200 focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Telefone/WhatsApp *</label>
                      <input
                        type="text"
                        required
                        value={clientPhone}
                        onChange={(e) => setClientPhone(e.target.value)}
                        placeholder="(11) 99999-9999"
                        className="w-full text-xs bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-200 focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Endereço de Instalação *</label>
                    <input
                      type="text"
                      required
                      value={clientAddress}
                      onChange={(e) => setClientAddress(e.target.value)}
                      placeholder="Local do serviço"
                      className="w-full text-xs bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-200 focus:ring-1 focus:ring-amber-500"
                    />
                  </div>
                </div>
              ) : (
                /* CHOOSE CLIENT SELECT */
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Vincular Cliente *</label>
                  <select
                    required
                    value={osClientId}
                    onChange={(e) => setOsClientId(e.target.value)}
                    className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                  >
                    <option value="">-- Selecione o Cliente --</option>
                    {clients.map(c => (
                      <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Equipment Selection */}
              {!showNewClientFormInOS && osClientId && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Equipamento Cadastrado</label>
                    <select
                      value={osEquipmentId}
                      onChange={(e) => {
                        setOsEquipmentId(e.target.value);
                        if (e.target.value) setOsManualEquipment('');
                      }}
                      className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                    >
                      <option value="">-- Digitar Manualmente ou Nenhum --</option>
                      {equipments.filter(e => e.clientId === osClientId).map(e => (
                        <option key={e.id} value={e.id}>{e.brand} {e.type} ({e.serialNumber || 'S/N'})</option>
                      ))}
                    </select>
                  </div>

                  {!osEquipmentId && (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Descrever Equipamento / Modelo *</label>
                      <input
                        type="text"
                        required
                        value={osManualEquipment}
                        onChange={(e) => setOsManualEquipment(e.target.value)}
                        placeholder="Ex: Ar Split LG Dual Inverter 12k"
                        className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                      />
                    </div>
                  )}
                </div>
              )}

              {showNewClientFormInOS && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Equipamento / Aparelho do Serviço *</label>
                  <input
                    type="text"
                    required
                    value={osManualEquipment}
                    onChange={(e) => setOsManualEquipment(e.target.value)}
                    placeholder="Ex: Split Carrier XPower 18k BTUs"
                    className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                  />
                </div>
              )}

              {/* Service Details & Price */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Serviço a ser Prestado *</label>
                  <input
                    type="text"
                    required
                    value={osService}
                    onChange={(e) => setOsService(e.target.value)}
                    placeholder="Ex: Instalação e teste de estanqueidade"
                    className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Valor do Serviço (R$) *</label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-slate-500 text-xs font-bold">R$</span>
                    <input
                      type="number"
                      required
                      min="0"
                      step="any"
                      value={osTotalValue === 0 ? '' : osTotalValue}
                      onChange={(e) => setOsTotalValue(Number(e.target.value))}
                      placeholder="350,00"
                      className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-mono font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Status Inicial da OS</label>
                  <select
                    value={osStatus}
                    onChange={(e) => setOsStatus(e.target.value as OSStatus)}
                    className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                  >
                    <option value="Aberto">Aberto</option>
                    <option value="Em andamento">Em andamento</option>
                    <option value="Concluído">Concluído</option>
                    <option value="Cancelado">Cancelado</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Garantia Fornecida (Meses)</label>
                  <input
                    type="number"
                    min="0"
                    value={osWarrantyMonths}
                    onChange={(e) => setOsWarrantyMonths(Number(e.target.value))}
                    className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Data de Emissão</label>
                  <input
                    type="date"
                    required
                    value={osDateCreated}
                    onChange={(e) => setOsDateCreated(e.target.value)}
                    className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Filial Responsável</label>
                  <select
                    value={osBUId}
                    onChange={(e) => setOsBUId(e.target.value)}
                    className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                  >
                    {activeBUList.map(bu => (
                      <option key={bu.id} value={bu.id}>{bu.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end pt-4 border-t border-slate-800/60">
                <button
                  type="submit"
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs px-6 py-3 rounded-xl transition shadow-md cursor-pointer flex items-center gap-2"
                >
                  <FileText className="w-4 h-4 text-slate-950" />
                  <span>Emitir Ordem de Serviço</span>
                </button>
              </div>
            </form>
          )}

          {/* 3. APPOINTMENT FORM */}
          {activeTab === 'appointment' && (
            <form onSubmit={handleAppSubmit} className="space-y-4">
              {/* Toggle to create client directly */}
              <div className="flex items-center justify-between bg-slate-950/40 p-3 rounded-xl border border-slate-800">
                <div className="flex items-center gap-2">
                  <Info className="w-4 h-4 text-amber-500 shrink-0" />
                  <span className="text-xs text-slate-300">Cliente ainda não está cadastrado?</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewClientFormInApp(!showNewClientFormInApp)}
                  className="text-xs font-bold text-amber-500 hover:underline bg-transparent"
                >
                  {showNewClientFormInApp ? 'Selecionar cliente existente' : '+ Cadastrar novo cliente'}
                </button>
              </div>

              {showNewClientFormInApp ? (
                /* INLINE QUICK CLIENT FIELDS */
                <div className="p-4 bg-slate-950 rounded-2xl border border-amber-500/10 space-y-3">
                  <h4 className="text-xs font-extrabold text-amber-500 uppercase tracking-wider flex items-center gap-1.5 mb-2">
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Cadastro Expresso do Cliente</span>
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Nome *</label>
                      <input
                        type="text"
                        required
                        value={clientName}
                        onChange={(e) => setClientName(e.target.value)}
                        placeholder="Nome do cliente"
                        className="w-full text-xs bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-200 focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Telefone/WhatsApp *</label>
                      <input
                        type="text"
                        required
                        value={clientPhone}
                        onChange={(e) => setClientPhone(e.target.value)}
                        placeholder="(11) 99999-9999"
                        className="w-full text-xs bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-200 focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Endereço de Atendimento *</label>
                    <input
                      type="text"
                      required
                      value={clientAddress}
                      onChange={(e) => {
                        setClientAddress(e.target.value);
                        setAppLocal(e.target.value);
                      }}
                      placeholder="Rua, Numero, Bairro..."
                      className="w-full text-xs bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-200 focus:ring-1 focus:ring-amber-500"
                    />
                  </div>
                </div>
              ) : (
                /* CHOOSE CLIENT SELECT */
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Vincular Cliente *</label>
                  <select
                    required
                    value={appClientId}
                    onChange={(e) => setAppClientId(e.target.value)}
                    className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                  >
                    <option value="">-- Selecione o Cliente --</option>
                    {clients.map(c => (
                      <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Date, Time and Local */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Data da Visita *</label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
                    <input
                      type="date"
                      required
                      value={appDate}
                      onChange={(e) => setAppDate(e.target.value)}
                      className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Horário Marcado *</label>
                  <div className="relative">
                    <Clock className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
                    <input
                      type="time"
                      required
                      value={appTime}
                      onChange={(e) => setAppTime(e.target.value)}
                      className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-mono"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Local do Agendamento *</label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
                  <input
                    type="text"
                    required
                    value={appLocal}
                    onChange={(e) => setAppLocal(e.target.value)}
                    placeholder="Auto-preenche com o endereço do cliente ou digite aqui"
                    className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                  />
                </div>
              </div>

              {/* Description & Value */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Descrição do Atendimento *</label>
                  <input
                    type="text"
                    required
                    value={appDescription}
                    onChange={(e) => setAppDescription(e.target.value)}
                    placeholder="Ex: Orçamento de instalação de infra para Split"
                    className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Valor do Orçamento / Deslocamento (R$)</label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-slate-500 text-xs font-bold">R$</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={appValueEstimated === 0 ? '' : appValueEstimated}
                      onChange={(e) => setAppValueEstimated(Number(e.target.value))}
                      placeholder="Valor ou R$ 0 para visita de avaliação"
                      className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-mono font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Status Inicial</label>
                  <select
                    value={appStatus}
                    onChange={(e) => setAppStatus(e.target.value as AppointmentStatus)}
                    className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                  >
                    <option value="Agendado">Agendado (Confirmado)</option>
                    <option value="Em andamento">Em andamento (Técnico a caminho)</option>
                    <option value="Concluído">Concluído</option>
                    <option value="Cancelado">Cancelado</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Filial Responsável</label>
                  <select
                    value={appBUId}
                    onChange={(e) => setAppBUId(e.target.value)}
                    className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                  >
                    {activeBUList.map(bu => (
                      <option key={bu.id} value={bu.id}>{bu.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end pt-4 border-t border-slate-800/60">
                <button
                  type="submit"
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs px-6 py-3 rounded-xl transition shadow-md cursor-pointer flex items-center gap-2"
                >
                  <Calendar className="w-4 h-4 text-slate-950" />
                  <span>Confirmar Agendamento</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

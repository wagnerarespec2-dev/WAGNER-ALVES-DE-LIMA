import React, { useState } from 'react';
import { 
  Calendar, 
  Search, 
  Plus, 
  Trash2, 
  MapPin, 
  CheckCircle, 
  Clock, 
  X, 
  DollarSign, 
  Tag, 
  User as UserIcon, 
  FileText,
  AlertCircle,
  RefreshCw,
  Check,
  AlertTriangle
} from 'lucide-react';
import { Client, Appointment, AppointmentStatus } from '../types';
import { syncFromGoogleCalendar } from '../googleCalendarSync';

interface AppointmentsViewProps {
  appointments: Appointment[];
  clients: Client[];
  onAddAppointment: (app: Appointment) => void;
  onUpdateAppointment: (app: Appointment) => void;
  onDeleteAppointment: (id: string) => void;
  gcalUser: any;
  gcalToken: string | null;
  onConnectGcal: () => Promise<void>;
  onDisconnectGcal: () => Promise<void>;
  onImportAppointments: (imported: Appointment[]) => void;
  referenceDate?: string;
}

export default function AppointmentsView({
  appointments,
  clients,
  onAddAppointment,
  onUpdateAppointment,
  onDeleteAppointment,
  gcalUser,
  gcalToken,
  onConnectGcal,
  onDisconnectGcal,
  onImportAppointments,
  referenceDate
}: AppointmentsViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  
  // Sync state variables
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'success' | 'error' | null>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  
  // Form Fields
  const [formClientId, setFormClientId] = useState('');
  const [formDate, setFormDate] = useState('');
  const [formTime, setFormTime] = useState('');
  const [formLocal, setFormLocal] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formValueEstimated, setFormValueEstimated] = useState('150.00');
  const [formStatus, setFormStatus] = useState<AppointmentStatus>('Agendado');

  // Google Calendar manual sync handler
  const handleSyncGcal = async () => {
    if (!gcalToken) return;
    setIsSyncing(true);
    setSyncStatus(null);
    setSyncMessage(null);

    try {
      const result = await syncFromGoogleCalendar(gcalToken, appointments, clients);
      if (result.errors.length > 0) {
        setSyncStatus('error');
        setSyncMessage(`Erro ao sincronizar: ${result.errors.join(', ')}`);
      } else {
        setSyncStatus('success');
        if (result.imported.length > 0) {
          onImportAppointments(result.imported);
          setSyncMessage(`${result.imported.length} compromissos importados sem conflito!`);
        } else {
          setSyncMessage('Sincronização completa. Nenhum conflito ou novo compromisso detectado.');
        }
      }
    } catch (err: any) {
      setSyncStatus('error');
      setSyncMessage(`Erro inesperado ao sincronizar: ${err.message || String(err)}`);
    } finally {
      setIsSyncing(false);
      // Auto clear after 6 seconds
      setTimeout(() => {
        setSyncMessage(null);
        setSyncStatus(null);
      }, 6000);
    }
  };

  // Trigger quick edit / completion
  const handleToggleStatus = (app: Appointment, nextStatus: AppointmentStatus) => {
    const updated = { ...app, status: nextStatus };
    onUpdateAppointment(updated);
  };

  const handleOpenAdd = () => {
    setFormClientId(clients[0]?.id || '');
    setFormDate(new Date().toISOString().split('T')[0]);
    setFormTime('10:00');
    setFormLocal(clients[0]?.address || '');
    setFormDescription('Revisão geral de funcionamento e teste de gás.');
    setFormValueEstimated('150.00');
    setFormStatus('Agendado');
    setIsFormOpen(true);
  };

  const handleClientChange = (cId: string) => {
    setFormClientId(cId);
    const matched = clients.find(c => c.id === cId);
    if (matched) {
      setFormLocal(matched.address);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formClientId) return;

    const matchedClient = clients.find(c => c.id === formClientId);

    const payload: Appointment = {
      id: `app-${Date.now()}`,
      clientId: formClientId,
      clientName: matchedClient ? matchedClient.name : 'Cliente',
      date: formDate,
      time: formTime,
      local: formLocal,
      description: formDescription,
      valueEstimated: Number(formValueEstimated) || 0,
      status: formStatus
    };

    onAddAppointment(payload);
    setIsFormOpen(false);
  };

  const handleDelete = (id: string) => {
    onDeleteAppointment(id);
  };

  const filteredAppointments = appointments.filter(app => {
    return (app.clientName && app.clientName.toLowerCase().includes(searchTerm.toLowerCase())) || 
           app.description.toLowerCase().includes(searchTerm.toLowerCase()) || 
           app.local.toLowerCase().includes(searchTerm.toLowerCase());
  }).sort((a,b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

  // Separation for Today / Future / Past
  const TODAY_STR = referenceDate || '2026-06-14';

  const todayApps = filteredAppointments.filter(a => a.date === TODAY_STR);
  const futureApps = filteredAppointments.filter(a => a.date > TODAY_STR);
  const historyApps = filteredAppointments.filter(a => a.date < TODAY_STR);  return (
    <div className="space-y-6">
      {/* Google Calendar Integration Header */}
      <div className="bg-slate-900 border border-slate-850 p-5 rounded-3xl flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-amber-500/10 text-amber-500 rounded-2xl">
            <Calendar className="w-5 h-5 text-amber-500" />
          </div>
          <div>
            <h4 className="font-extrabold text-white text-sm tracking-wide">GOOGLE CALENDAR INTEGRAÇÃO</h4>
            <p className="text-xs text-slate-400">
              {gcalUser 
                ? `Conectado como ${gcalUser.email}` 
                : 'Sincronize visitas e agendamentos com seu Google Agenda de forma inteligente.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {gcalUser ? (
            <>
              <button
                onClick={handleSyncGcal}
                disabled={isSyncing}
                className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 px-4 py-2.5 rounded-xl text-xs font-bold transition-all disabled:opacity-40"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? 'Sincronizando...' : 'Sincronizar Agenda'}</span>
              </button>

              <button
                onClick={onDisconnectGcal}
                className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-xs font-bold px-4 py-2.5 rounded-xl transition-all border border-rose-500/20"
              >
                Desconectar
              </button>
            </>
          ) : (
            <button
              onClick={onConnectGcal}
              className="flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-slate-950 px-5 py-2.5 rounded-xl text-xs font-black shadow-sm transition-all"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M12.24 10.285V13.4h6.86c-.277 1.56-1.602 4.585-6.86 4.585-4.54 0-8.24-3.765-8.24-8.4s3.7-8.4 8.24-8.4c2.58 0 4.307 1.095 5.298 2.045l2.465-2.37C18.66 1.21 15.74 0 12.24 0 5.58 0 0 5.37 0 12s5.58 12 12.24 12c6.96 0 11.57-4.89 11.57-11.79 0-.795-.085-1.4-.195-1.925H12.24z"/>
              </svg>
              <span>Conectar Google Agenda</span>
            </button>
          )}
        </div>
      </div>

      {/* Sync Status Feedback Banner */}
      {syncMessage && (
        <div className={`p-4 rounded-2xl flex items-center gap-3 border ${
          syncStatus === 'success' 
            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
            : 'bg-rose-500/10 text-rose-450 border-rose-500/20'
        } animate-in fade-in slide-in-from-top-4 duration-200`}>
          {syncStatus === 'success' ? (
            <Check className="w-5 h-5 shrink-0 text-emerald-400" />
          ) : (
            <AlertTriangle className="w-5 h-5 shrink-0 text-rose-400" />
          )}
          <span className="text-xs font-medium">{syncMessage}</span>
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
            placeholder="Buscar por cliente, serviço ou local..."
            className="w-full text-sm bg-slate-950 border border-slate-800 focus:bg-slate-950 rounded-xl pl-9 pr-4 py-2.5 outline-hidden focus:ring-2 focus:ring-amber-500 transition-all text-slate-200 placeholder:text-slate-500"
          />
        </div>

        <button
          onClick={handleOpenAdd}
          disabled={clients.length === 0}
          className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm transition-all disabled:opacity-40 shrink-0"
        >
          <Plus className="w-4 h-4 pointer-events-none" />
          <span>Agendar Serviço</span>
        </button>
      </div>

      {/* Lists separated by timeline */}
      <div className="space-y-8">
        {/* Today section */}
        <div className="space-y-3.5">
          <div className="flex items-center gap-2 border-b border-slate-850 pb-2">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
            <h3 className="font-extrabold text-white text-sm tracking-wide">COMPROMISSOS DE HOJE</h3>
            <span className="text-[10px] bg-slate-950 text-slate-400 px-2.5 py-0.5 rounded-full font-mono border border-slate-800">{TODAY_STR.split('-').reverse().join('/')}</span>
          </div>

          <div className="space-y-3.5">
            {todayApps.map(app => (
              <AppointmentCard 
                key={app.id} 
                app={app} 
                onDelete={handleDelete} 
                onUpdateStatus={handleToggleStatus} 
              />
            ))}
            {todayApps.length === 0 && (
              <p className="text-xs text-slate-400 italic py-3 pl-4 border-l-2 border-amber-500 bg-slate-950/40 rounded-r-xl">Você não possui nenhuma visita e/ou manutenção programada para hoje.</p>
            )}
          </div>
        </div>

        {/* Future section */}
        <div className="space-y-3.5">
          <div className="flex items-center gap-2 border-b border-slate-850 pb-2">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
            <h3 className="font-extrabold text-white text-sm tracking-wide">PRÓXIMOS AGENDAMENTOS</h3>
          </div>

          <div className="space-y-3.5">
            {futureApps.map(app => (
              <AppointmentCard 
                key={app.id} 
                app={app} 
                onDelete={handleDelete} 
                onUpdateStatus={handleToggleStatus} 
              />
            ))}
            {futureApps.length === 0 && (
              <p className="text-xs text-slate-500 italic py-3 pl-4 border-l-2 border-slate-800 bg-slate-950/30 rounded-r-xl">Sem compromissos futuros adicionados.</p>
            )}
          </div>
        </div>

        {/* Past history section */}
        {historyApps.length > 0 && (
          <div className="space-y-3.5 opacity-70 hover:opacity-100 transition-opacity">
            <div className="flex items-center gap-2 border-b border-slate-850 pb-2">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-500" />
              <h3 className="font-extrabold text-slate-450 text-sm tracking-wide">HISTÓRICO RECENTE</h3>
            </div>

            <div className="space-y-3.5">
              {historyApps.map(app => (
                <AppointmentCard 
                  key={app.id} 
                  app={app} 
                  onDelete={handleDelete} 
                  onUpdateStatus={handleToggleStatus} 
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Create / Edit Appointment fields modal */}
      {isFormOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 rounded-3xl shadow-xl w-full max-w-lg overflow-hidden border border-slate-850 animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="px-5 py-4 bg-slate-950 text-white flex items-center justify-between border-b border-slate-850">
              <h3 className="font-bold text-sm tracking-wide text-amber-500">Agendar Atendimento Técnico</h3>
              <button 
                onClick={() => setIsFormOpen(false)}
                className="p-1 hover:bg-slate-800 rounded-lg text-slate-450"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Selecionar Cliente *</label>
                  <select
                    required
                    value={formClientId}
                    onChange={(e) => handleClientChange(e.target.value)}
                    className="w-full text-sm bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 transition-all font-medium"
                  >
                    {clients.map(c => (
                      <option key={c.id} value={c.id} className="bg-slate-900 text-slate-200">{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Data Agendada *</label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full text-sm bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-amber-500 outline-hidden text-slate-200"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Horário Previsto *</label>
                  <input
                    type="time"
                    required
                    value={formTime}
                    onChange={(e) => setFormTime(e.target.value)}
                    className="w-full text-sm bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-amber-500 outline-hidden text-slate-200"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Endereço da Execução</label>
                  <input
                    type="text"
                    value={formLocal}
                    onChange={(e) => setFormLocal(e.target.value)}
                    placeholder="Rua, Número, Referência..."
                    className="w-full text-sm bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 placeholder:text-slate-655"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Valor Estimado do Serviço (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formValueEstimated}
                    onChange={(e) => setFormValueEstimated(e.target.value)}
                    className="w-full text-sm bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Status Inicial</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as AppointmentStatus)}
                    className="w-full text-sm bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500"
                  >
                    <option value="Agendado" className="bg-slate-900 text-slate-200">Agendado</option>
                    <option value="Em andamento" className="bg-slate-900 text-slate-200">Em andamento</option>
                    <option value="Concluído" className="bg-slate-900 text-slate-200">Concluído</option>
                    <option value="Cancelado" className="bg-slate-900 text-slate-200">Cancelado</option>
                  </select>
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Descrição Detalhada do Serviço</label>
                  <textarea
                    required
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    rows={3}
                    placeholder="Ex: Instalação de compressor novo na câmara fria Elgin de laticínios..."
                    className="w-full text-sm bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 placeholder:text-slate-655"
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
                  Concluir Agendamento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// Subcomponent: Appointment Card
interface AppointmentCardProps {
  key?: string;
  app: Appointment;
  onDelete: (id: string) => void;
  onUpdateStatus: (app: Appointment, nextStatus: AppointmentStatus) => void;
}

function AppointmentCard({ app, onDelete, onUpdateStatus }: AppointmentCardProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  return (
    <div className="bg-slate-900 rounded-3xl p-5 border border-slate-850 hover:border-amber-500/30 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 group shadow-sm">
      <div className="flex gap-3 flex-1 min-w-0">
        {/* Timing Icon Display */}
        <div className={`p-2.5 rounded-2xl shrink-0 self-start mt-0.5 flex flex-col items-center justify-center text-center w-14 border ${
          app.status === 'Agendado' ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/10' :
          app.status === 'Em andamento' ? 'bg-amber-500/10 text-amber-500 border-amber-500/10' :
          app.status === 'Concluído' ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/10' : 'bg-slate-950 border-slate-800 text-slate-500'
        }`}>
          <Clock className="w-4 h-4 mb-1" />
          <span className="font-mono text-[10px] font-bold leading-none">{app.time}</span>
        </div>

        {/* Content details */}
        <div className="space-y-1.5 flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-extrabold text-white text-sm tracking-tight">{app.clientName}</span>
            <span className="text-[10px] text-slate-500 font-mono">({app.date.split('-').reverse().join('/')})</span>
          </div>

          <div className="text-xs text-slate-300 flex items-center gap-1.5 font-medium bg-slate-950/50 py-1.5 px-3 rounded-xl border border-slate-850/60 max-w-max">
            <Tag className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span className="truncate">{app.description}</span>
          </div>

          <p className="text-xs text-slate-400 flex items-center gap-1.5 font-light">
            <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span className="truncate">{app.local}</span>
          </p>
        </div>
      </div>

      {/* Prices & Actions */}
      <div className="flex items-center justify-between md:justify-end gap-5 border-t md:border-t-0 border-slate-850/60 pt-3 md:pt-0">
        <div className="text-left md:text-right">
          <span className="block text-[10px] text-slate-500">Preço Estimativo</span>
          <span className="font-bold text-white font-mono text-sm">R$ {app.valueEstimated.toFixed(2)}</span>
        </div>

        {/* Action controllers */}
        <div className="flex items-center gap-1.5 shrink-0">
          {app.status === 'Agendado' && (
            <button
              onClick={() => onUpdateStatus(app, 'Em andamento')}
              className="text-[10px] font-bold uppercase tracking-wider bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 py-1.5 px-3 rounded-lg transition-colors border border-amber-500/20"
            >
              Iniciar
            </button>
          )}

          {app.status === 'Em andamento' && (
            <button
              onClick={() => onUpdateStatus(app, 'Concluído')}
              className="text-[10px] font-bold uppercase tracking-wider bg-emerald-500 hover:bg-emerald-400 text-slate-950 py-1.5 px-3 rounded-lg transition-colors flex items-center gap-1 shadow-xs font-extrabold"
            >
              <CheckCircle className="w-3.5 h-3.5" />
              <span>Concluir</span>
            </button>
          )}

          {app.status === 'Concluído' && (
            <span className="text-[10px] font-bold tracking-wider text-emerald-400 bg-emerald-500/15 px-3 py-1.5 rounded-full uppercase border border-emerald-500/10">
              Serviço Feito
            </span>
          )}

          {app.status === 'Cancelado' && (
            <span className="text-[10px] font-medium text-slate-500 bg-slate-950 px-3 py-1.5 rounded-full uppercase border border-slate-850">
              Cancelado
            </span>
          )}

          {app.status !== 'Concluído' && app.status !== 'Cancelado' && (
            <button
              onClick={() => onUpdateStatus(app, 'Cancelado')}
              className="p-2 hover:bg-slate-800 text-slate-400 hover:text-slate-200 rounded-lg transition-colors"
              title="Cancelar Serviço"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {confirmDelete ? (
            <div className="flex items-center gap-1 bg-rose-500/10 border border-rose-500/20 px-2 py-1 rounded-xl animate-in fade-in zoom-in-95 duration-100">
              <span className="text-[9px] font-black text-rose-450 uppercase font-sans">Excluir?</span>
              <button
                onClick={() => {
                  onDelete(app.id);
                  setConfirmDelete(false);
                }}
                className="bg-rose-500 hover:bg-rose-600 text-slate-950 font-black text-[9px] px-1.5 py-0.5 rounded transition cursor-pointer"
              >
                Sim
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                className="text-slate-400 hover:text-white font-extrabold text-[9px] px-1.5 py-0.5 transition cursor-pointer"
              >
                Não
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmDelete(true)}
              className="p-2 hover:bg-rose-500/15 text-slate-450 hover:text-rose-450 rounded-lg transition-colors cursor-pointer"
              title="Excluir"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

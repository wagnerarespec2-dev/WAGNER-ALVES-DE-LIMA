import React, { useState } from 'react';
import { 
  Users, 
  Search, 
  Plus, 
  Phone, 
  Mail, 
  MapPin, 
  Briefcase, 
  Filter, 
  UserPlus, 
  Trash2, 
  Edit2, 
  Eye, 
  X,
  History,
  Info,
  Calendar
} from 'lucide-react';
import { Client, ClientCategory, Equipment, OrderOfService } from '../types';

interface ClientsViewProps {
  clients: Client[];
  equipments: Equipment[];
  orders: OrderOfService[];
  onAddClient: (client: Client) => void;
  onUpdateClient: (client: Client) => void;
  onDeleteClient: (id: string) => void;
}

export default function ClientsView({
  clients,
  equipments,
  orders,
  onAddClient,
  onUpdateClient,
  onDeleteClient
}: ClientsViewProps) {
  // States
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [viewingClient, setViewingClient] = useState<Client | null>(null);
  const [confirmDeleteClientId, setConfirmDeleteClientId] = useState<string | null>(null);

  // Form Fields
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formWhatsapp, setFormWhatsapp] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formCpfCnpj, setFormCpfCnpj] = useState('');
  const [formCategory, setFormCategory] = useState<ClientCategory>('Residencial');
  const [formNotes, setFormNotes] = useState('');

  // Handlers
  const handleOpenAdd = () => {
    setEditingClient(null);
    setFormName('');
    setFormPhone('');
    setFormWhatsapp('');
    setFormEmail('');
    setFormAddress('');
    setFormCpfCnpj('');
    setFormCategory('Residencial');
    setFormNotes('');
    setIsFormOpen(true);
  };

  const handleOpenEdit = (client: Client, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingClient(client);
    setFormName(client.name);
    setFormPhone(client.phone);
    setFormWhatsapp(client.whatsapp);
    setFormEmail(client.email);
    setFormAddress(client.address);
    setFormCpfCnpj(client.cpfCnpj);
    setFormCategory(client.category);
    setFormNotes(client.notes);
    setIsFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;

    const payload: Client = {
      id: editingClient ? editingClient.id : `c-${Date.now()}`,
      name: formName,
      phone: formPhone,
      whatsapp: formWhatsapp || formPhone.replace(/\D/g, ''),
      email: formEmail,
      address: formAddress,
      cpfCnpj: formCpfCnpj,
      dateAdded: editingClient ? editingClient.dateAdded : new Date().toISOString().split('T')[0],
      category: formCategory,
      notes: formNotes
    };

    if (editingClient) {
      onUpdateClient(payload);
    } else {
      onAddClient(payload);
    }
    setIsFormOpen(false);
  };

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onDeleteClient(id);
    if (viewingClient?.id === id) setViewingClient(null);
  };

  // Filter clients
  const filteredClients = clients.filter(client => {
    const matchesSearch = client.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          client.phone.includes(searchTerm) || 
                          client.address.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          client.cpfCnpj.includes(searchTerm);
    const matchesCategory = selectedCategory === 'All' || client.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  // Client Details Display Sub-Calculations
  const getClientEquipments = (clientId: string) => {
    return equipments.filter(eq => eq.clientId === clientId);
  };

  const getClientOrders = (clientId: string) => {
    return orders.filter(os => os.clientId === clientId);
  };

  return (
    <div className="space-y-6">
      {/* Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 p-5 rounded-3xl border border-slate-800">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3.5 w-4 h-4 text-slate-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por nome, telefone, CPF ou endereço..."
            className="w-full text-sm bg-slate-950/80 border border-slate-800 focus:bg-slate-950 rounded-xl pl-9 pr-4 py-2.5 outline-hidden focus:ring-2 focus:ring-amber-500 transition-all text-slate-200 placeholder:text-slate-500"
          />
        </div>

        {/* Buttons & Filter */}
        <div className="flex items-center gap-3">
          {/* Category Filter */}
          <div className="flex bg-slate-950 p-1.5 rounded-2xl border border-slate-800">
            {['All', 'Residencial', 'Comercial', 'Industrial'].map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`text-xs font-semibold px-2.5 py-1.5 rounded-lg transition-all ${
                  selectedCategory === cat 
                    ? 'bg-amber-500 text-slate-950 shadow-md font-bold' 
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {cat === 'All' ? 'Todos' : cat}
              </button>
            ))}
          </div>

          <button
            onClick={handleOpenAdd}
            className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm transition-all text-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 pointer-events-none" />
            <span>Novo Cliente</span>
          </button>
        </div>
      </div>

      {/* Grid of clients */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredClients.map((client) => {
          const clientEq = getClientEquipments(client.id);
          const clientServices = getClientOrders(client.id);
          
          return (
            <div 
              key={client.id}
              onClick={() => setViewingClient(client)}
              className="bg-slate-900 rounded-3xl p-5 border border-slate-850 hover:border-amber-500/30 transition-all cursor-pointer relative flex flex-col justify-between group"
            >
              <div>
                {/* Header info */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="space-y-0.5 max-w-[70%]">
                    <span className={`inline-block text-[9px] font-bold px-2 py-0.5 rounded-full mb-1.5 ${
                      client.category === 'Residencial' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/10' :
                      client.category === 'Comercial' ? 'bg-amber-500/10 text-amber-500 border border-amber-500/10' :
                      'bg-purple-500/15 text-purple-400 border border-purple-500/10'
                    }`}>
                      {client.category}
                    </span>
                    <h3 className="font-bold text-white text-sm tracking-tight line-clamp-1">{client.name}</h3>
                  </div>
                  
                  {/* Action Buttons */}
                  <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                    <button 
                      onClick={(e) => handleOpenEdit(client, e)}
                      className="p-1.5 hover:bg-slate-800 text-slate-400 hover:text-white rounded-lg transition-colors"
                      title="Editar"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    {confirmDeleteClientId === client.id ? (
                      <div className="flex items-center gap-1 bg-rose-500/10 border border-rose-500/20 px-2 py-0.5 rounded-lg animate-in fade-in zoom-in-95 duration-100" onClick={(e) => e.stopPropagation()}>
                        <span className="text-[9px] font-extrabold text-rose-450 uppercase font-sans">Excluir?</span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(client.id, e);
                            setConfirmDeleteClientId(null);
                          }}
                          className="bg-rose-500 hover:bg-rose-600 text-slate-950 font-black text-[9px] px-1.5 py-0.5 rounded transition cursor-pointer"
                        >
                          Sim
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteClientId(null);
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
                          setConfirmDeleteClientId(client.id);
                        }}
                        className="p-1.5 hover:bg-rose-500/15 text-slate-400 hover:text-rose-500 rounded-lg transition-colors cursor-pointer"
                        title="Remover"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Details list */}
                <div className="mt-4 space-y-2 text-xs text-slate-400">
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-slate-500" />
                    <span>{client.phone}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-slate-500" />
                    <span className="truncate">{client.email || 'Não informado'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span className="truncate">{client.address}</span>
                  </div>
                </div>
              </div>

              {/* Counters Footer */}
              <div className="mt-5 pt-3.5 border-t border-slate-800/60 flex items-center justify-between text-[11px] text-slate-500">
                <span className="font-mono bg-slate-950 border border-slate-800 py-0.5 px-2 rounded-md text-xs">
                  {client.cpfCnpj || 'Sem CPF/CNPJ'}
                </span>
                <div className="flex gap-2.5">
                  <span className="font-medium text-slate-400">{clientEq.length} eq.</span>
                  <span className="font-medium text-slate-400">{clientServices.length} serv.</span>
                </div>
              </div>
            </div>
          );
        })}

        {filteredClients.length === 0 && (
          <div className="col-span-full py-12 text-center text-slate-500">
            Nenhum cliente cadastrado ou correspondente aos termos de busca.
          </div>
        )}
      </div>

      {/* Add / Edit Form Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 rounded-3xl shadow-xl w-full max-w-lg overflow-hidden border border-slate-850 animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="px-5 py-4 bg-slate-950 text-white flex items-center justify-between border-b border-slate-850">
              <h3 className="font-bold text-sm tracking-wide text-amber-500">
                {editingClient ? 'Atualizar Cadastro de Cliente' : 'Cadastrar Novo Cliente'}
              </h3>
              <button 
                onClick={() => setIsFormOpen(false)}
                className="p-1 hover:bg-slate-800 rounded-lg text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form Fields */}
            <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Nome Completo / Razão Social *</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="João Silva S/C Ltda"
                    className="w-full text-sm bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 placeholder:text-slate-600 focus:ring-1 focus:ring-amber-500 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Telefone de Contato</label>
                  <input
                    type="text"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="(11) 99999-9999"
                    className="w-full text-sm bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 placeholder:text-slate-600 focus:ring-1 focus:ring-amber-500 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">CPF / CNPJ</label>
                  <input
                    type="text"
                    value={formCpfCnpj}
                    onChange={(e) => setFormCpfCnpj(e.target.value)}
                    placeholder="123.456.789-00 ou 12.345..."
                    className="w-full text-sm bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 placeholder:text-slate-600 focus:ring-1 focus:ring-amber-500 transition-all"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Link WhatsApp (Apenas Números com DDD)</label>
                  <input
                    type="text"
                    value={formWhatsapp}
                    onChange={(e) => setFormWhatsapp(e.target.value)}
                    placeholder="Ex: 5511999999999"
                    className="w-full text-sm bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 placeholder:text-slate-600 focus:ring-1 focus:ring-amber-500 transition-all"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Faturamento Email</label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="cliente@provedor.com"
                    className="w-full text-sm bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 placeholder:text-slate-600 focus:ring-1 focus:ring-amber-500 transition-all"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Endereço de Atendimento / Instalação</label>
                  <input
                    type="text"
                    value={formAddress}
                    onChange={(e) => setFormAddress(e.target.value)}
                    placeholder="Rua das Acácias, 100 - Bairro, Cidade - SP"
                    className="w-full text-sm bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 placeholder:text-slate-600 focus:ring-1 focus:ring-amber-500 transition-all"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Categoria de Atendimento</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as ClientCategory)}
                    className="w-full text-sm bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 transition-all"
                  >
                    <option value="Residencial">Residencial</option>
                    <option value="Comercial">Comercial</option>
                    <option value="Industrial">Industrial</option>
                  </select>
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Observações Internas (IA usará como contexto!)</label>
                  <textarea
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    rows={3}
                    placeholder="Preferências, horários, equipamentos adicionais, avisos importantes..."
                    className="w-full text-sm bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 placeholder:text-slate-600 focus:ring-1 focus:ring-amber-500 transition-all"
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
                  {editingClient ? 'Salvar Alterações' : 'Concluir Cadastro'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Details Drawer */}
      {viewingClient && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-end z-50">
          <div className="bg-slate-900 h-full w-full max-w-md shadow-xl flex flex-col justify-between overflow-hidden animate-in slide-in-from-right duration-200 border-l border-slate-800">
            {/* Header */}
            <div className="px-5 py-4 bg-slate-950 text-white flex items-center justify-between border-b border-slate-850">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-amber-500" />
                <div>
                  <h3 className="font-bold text-sm tracking-wide">Ficha Cadastral</h3>
                  <p className="text-[10px] text-slate-500">Membro desde {viewingClient.dateAdded}</p>
                </div>
              </div>
              <button 
                onClick={() => setViewingClient(null)}
                className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Profile Content */}
            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              {/* Badge Name & category */}
              <div className="space-y-1">
                <span className="text-[10px] font-bold bg-amber-500/10 text-amber-500 px-2.5 py-0.5 rounded-full inline-block border border-amber-500/10">
                  {viewingClient.category}
                </span>
                <h4 className="font-extrabold text-white text-lg leading-tight">{viewingClient.name}</h4>
              </div>

              {/* Fast Bio / Contact info */}
              <div className="bg-slate-950/50 rounded-2xl p-4 border border-slate-850 space-y-3.5 text-xs text-slate-300">
                <div className="flex items-start gap-2.5">
                  <Phone className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-slate-400">Contato / Celular</p>
                    <p className="mt-0.5 text-slate-200">{viewingClient.phone}</p>
                    <a 
                      href={`https://wa.me/${viewingClient.whatsapp}`} 
                      target="_blank" 
                      rel="noreferrer"
                      className="inline-block mt-1 text-emerald-400 font-bold hover:underline"
                    >
                      Enviar mensagem no WhatsApp
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Mail className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-slate-400">Email de Faturamento</p>
                    <p className="mt-0.5 text-slate-200">{viewingClient.email || 'Não informado'}</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-slate-400">Endereço de Atendimento</p>
                    <p className="mt-0.5 line-clamp-2 leading-relaxed text-slate-200">{viewingClient.address}</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-slate-400">CPF ou CNPJ</p>
                    <p className="mt-0.5 font-mono text-slate-200">{viewingClient.cpfCnpj || 'Isento / Não coletado'}</p>
                  </div>
                </div>
              </div>

              {/* Related equipments */}
              <div className="space-y-3">
                <h5 className="font-bold text-white text-xs tracking-wider uppercase border-b border-slate-850 pb-2 flex items-center justify-between">
                  <span>Equipamentos ({getClientEquipments(viewingClient.id).length})</span>
                </h5>
                <div className="space-y-2">
                  {getClientEquipments(viewingClient.id).map((eq) => (
                    <div key={eq.id} className="p-3 bg-slate-950/50 border border-slate-850 rounded-xl flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-white">{eq.type}</p>
                        <p className="text-slate-500">{eq.brand} - {eq.btus || 'Capacidade n/a'}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] text-slate-500 font-medium">Preventiva</p>
                        <p className="text-amber-500 font-semibold">{eq.nextMaintenance.split('-').reverse().join('/')}</p>
                      </div>
                    </div>
                  ))}
                  {getClientEquipments(viewingClient.id).length === 0 && (
                    <p className="text-slate-500 text-xs italic">Nenhum equipamento cadastrado para este cliente.</p>
                  )}
                </div>
              </div>

              {/* Os history */}
              <div className="space-y-3">
                <h5 className="font-bold text-white text-xs tracking-wider uppercase border-b border-slate-850 pb-2">
                  <span>Histórico de Serviços ({getClientOrders(viewingClient.id).length})</span>
                </h5>
                <div className="space-y-2">
                  {getClientOrders(viewingClient.id).map((os) => (
                    <div key={os.id} className="p-3 bg-slate-950/50 border border-slate-850 rounded-xl text-xs space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-white">{os.osNumber}</span>
                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${
                          os.status === 'Concluído' ? 'bg-emerald-500/20 text-emerald-400' :
                          os.status === 'Em andamento' ? 'bg-amber-500/10 text-amber-500' :
                          'bg-indigo-500/10 text-indigo-400'
                        }`}>{os.status}</span>
                      </div>
                      <p className="text-slate-400 italic line-clamp-1 truncate">{os.service}</p>
                      <div className="flex justify-between items-center text-[10px] text-slate-500 pt-1">
                        <span>Data: {os.dateCreated.split('-').reverse().join('/')}</span>
                        <span className="font-semibold text-slate-300">R$ {os.totalValue.toFixed(2)}</span>
                      </div>
                    </div>
                  ))}
                  {getClientOrders(viewingClient.id).length === 0 && (
                    <p className="text-slate-500 text-xs italic">Nenhuma Ordem de Serviço cadastrada.</p>
                  )}
                </div>
              </div>

              {/* Notes Context */}
              <div className="space-y-2">
                <h5 className="font-bold text-white text-xs tracking-wider uppercase pb-2 border-b border-slate-850">Dicas Gerais / Observações</h5>
                <p className="text-xs text-slate-300 leading-relaxed italic bg-amber-500/5 p-3 rounded-xl border border-amber-500/10 text-justify">
                  {viewingClient.notes || 'Nenhuma observação informada.'}
                </p>
              </div>
            </div>

            {/* CTAs Footer */}
            <div className="p-4 bg-slate-950 border-t border-slate-850 flex gap-2">
              <button
                onClick={(e) => {
                  handleOpenEdit(viewingClient, e);
                  setViewingClient(null);
                }}
                className="flex-1 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold py-2.5 rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Editar Dados</span>
              </button>
              <button
                onClick={() => setViewingClient(null)}
                className="flex-1 bg-slate-800 hover:bg-slate-700 border border-slate-750 text-slate-300 text-xs font-bold py-2.5 rounded-xl transition-all"
              >
                Fechar Ficha
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useState } from 'react';
import { 
  Building, 
  Mail, 
  Phone, 
  MapPin, 
  User, 
  CreditCard, 
  CheckCircle,
  HelpCircle,
  Key,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
  ExternalLink,
  Package,
  Trash2,
  Edit3,
  Plus,
  AlertTriangle,
  Bell,
  Send,
  Copy,
  Check
} from 'lucide-react';
import { BusinessUnit, InventoryItem } from '../types';
import { 
  initializeFCM, 
  getSavedFCMToken, 
  getNotificationSettings, 
  saveNotificationSettings, 
  getNotificationLogs, 
  clearNotificationLogs, 
  triggerNotification,
  NotificationLogEntry,
  NotificationSettings
} from '../firebaseMessaging';

export interface UserProfile {
  name: string;
  businessName: string;
  email: string;
  phone: string;
  address: string;
  gateway: 'stripe' | 'pagseguro' | 'mercadopago';
  stripeApiKey: string;
  pagseguroToken: string;
  mercadopagoAccessToken: string;
  isActiveOnlinePayments: boolean;
}

interface SettingsViewProps {
  profile: UserProfile;
  onSaveProfile: (updated: UserProfile) => void;
  businessUnits?: BusinessUnit[];
  onAddBusinessUnit?: (bu: BusinessUnit) => void;
  onUpdateBusinessUnit?: (bu: BusinessUnit) => void;
  onDeleteBusinessUnit?: (id: string) => void;
  inventory?: InventoryItem[];
  onAddInventoryItem?: (item: InventoryItem) => void;
  onUpdateInventoryItem?: (item: InventoryItem) => void;
  onDeleteInventoryItem?: (id: string) => void;
}

export default function SettingsView({ 
  profile, 
  onSaveProfile,
  businessUnits = [],
  onAddBusinessUnit,
  onUpdateBusinessUnit,
  onDeleteBusinessUnit,
  inventory = [],
  onAddInventoryItem,
  onUpdateInventoryItem,
  onDeleteInventoryItem
}: SettingsViewProps) {
  const [name, setName] = useState(profile.name || '');
  const [businessName, setBusinessName] = useState(profile.businessName || '');
  const [email, setEmail] = useState(profile.email || '');
  const [phone, setPhone] = useState(profile.phone || '');
  const [address, setAddress] = useState(profile.address || '');
  const [gateway, setGateway] = useState<'stripe' | 'pagseguro' | 'mercadopago'>(profile.gateway || 'stripe');
  const [stripeApiKey, setStripeApiKey] = useState(profile.stripeApiKey || '');
  const [pagseguroToken, setPagseguroToken] = useState(profile.pagseguroToken || '');
  const [mercadopagoAccessToken, setMercadopagoAccessToken] = useState(profile.mercadopagoAccessToken || '');
  const [isActiveOnlinePayments, setIsActiveOnlinePayments] = useState(profile.isActiveOnlinePayments ?? true);
  
  const [savedSuccess, setSavedSuccess] = useState(false);

  // FCM States
  const [fcmSettings, setFcmSettings] = useState<NotificationSettings>(getNotificationSettings());
  const [fcmToken, setFcmToken] = useState<string | null>(getSavedFCMToken());
  const [vapidKey, setVapidKey] = useState<string>(() => localStorage.getItem('lifeos_vapid_key') || '');
  const [permissionStatus, setPermissionStatus] = useState<string>(() => {
    return 'Notification' in window ? Notification.permission : 'not-supported';
  });
  const [fcmError, setFcmError] = useState<string | null>(null);
  const [fcmSuccess, setFcmSuccess] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);
  const [notifLogs, setNotifLogs] = useState<NotificationLogEntry[]>(() => getNotificationLogs());

  // Test Notification Form
  const [testTitle, setTestTitle] = useState('Alerta de Manutenção Preventiva');
  const [testBody, setTestBody] = useState('Atenção: O ar condicionado de Wagner necessita de revisão preventiva em 5 dias.');
  const [testType, setTestType] = useState<'appointment' | 'maintenance' | 'system'>('maintenance');

  // New Business Unit form states
  const [isAddingBU, setIsAddingBU] = useState(false);
  const [newBUName, setNewBUName] = useState('');
  const [newBUCnpj, setNewBUCnpj] = useState('');
  const [newBUAddress, setNewBUAddress] = useState('');
  const [newBUPhone, setNewBUPhone] = useState('');
  const [newBUEmail, setNewBUEmail] = useState('');
  const [newBUAccentColor, setNewBUAccentColor] = useState('amber');

  // Edit Business Unit states
  const [editingBUId, setEditingBUId] = useState<string | null>(null);
  const [isGeminiModalOpen, setIsGeminiModalOpen] = useState(false);
  const [editBUName, setEditBUName] = useState('');
  const [editBUCnpj, setEditBUCnpj] = useState('');
  const [editBUAddress, setEditBUAddress] = useState('');
  const [editBUPhone, setEditBUPhone] = useState('');
  const [editBUEmail, setEditBUEmail] = useState('');
  const [editBUAccentColor, setEditBUAccentColor] = useState('amber');
  const [confirmDeleteBUId, setConfirmDeleteBUId] = useState<string | null>(null);

  // Inventory form states
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [newItemCategory, setNewItemCategory] = useState('');
  const [newItemQuantity, setNewItemQuantity] = useState<number>(0);
  const [newItemMinQuantity, setNewItemMinQuantity] = useState<number>(1);
  const [newItemUnit, setNewItemUnit] = useState('un');
  const [newItemPrice, setNewItemPrice] = useState<number>(0);
  const [newItemBUId, setNewItemBUId] = useState('bu1');

  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editItemName, setEditItemName] = useState('');
  const [editItemCategory, setEditItemCategory] = useState('');
  const [editItemQuantity, setEditItemQuantity] = useState<number>(0);
  const [editItemMinQuantity, setEditItemMinQuantity] = useState<number>(1);
  const [editItemUnit, setEditItemUnit] = useState('un');
  const [editItemPrice, setEditItemPrice] = useState<number>(0);
  const [editItemBUId, setEditItemBUId] = useState('bu1');
  const [confirmDeleteItemId, setConfirmDeleteItemId] = useState<string | null>(null);

  const handleAddItemSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName || newItemQuantity < 0 || newItemMinQuantity < 0) return;
    onAddInventoryItem?.({
      id: `inv-${Date.now()}`,
      name: newItemName,
      quantity: newItemQuantity,
      minQuantity: newItemMinQuantity,
      unit: newItemUnit,
      price: newItemPrice,
      category: newItemCategory,
      businessUnitId: newItemBUId
    });
    setNewItemName('');
    setNewItemCategory('');
    setNewItemQuantity(0);
    setNewItemMinQuantity(1);
    setNewItemUnit('un');
    setNewItemPrice(0);
    setIsAddingItem(false);
  };

  const handleEditItemSubmit = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    if (!editItemName || editItemQuantity < 0 || editItemMinQuantity < 0) return;
    onUpdateInventoryItem?.({
      id,
      name: editItemName,
      quantity: editItemQuantity,
      minQuantity: editItemMinQuantity,
      unit: editItemUnit,
      price: editItemPrice,
      category: editItemCategory,
      businessUnitId: editItemBUId
    });
    setEditingItemId(null);
  };

  const handleAddBUSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBUName || !newBUCnpj || !newBUAddress || !newBUEmail) return;

    if (onAddBusinessUnit) {
      onAddBusinessUnit({
        id: `bu-${Date.now()}`,
        name: newBUName,
        cnpj: newBUCnpj,
        address: newBUAddress,
        phone: newBUPhone,
        email: newBUEmail,
        accentColor: newBUAccentColor as any,
        isActive: true
      });
    }

    // Reset fields
    setNewBUName('');
    setNewBUCnpj('');
    setNewBUAddress('');
    setNewBUPhone('');
    setNewBUEmail('');
    setIsAddingBU(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: UserProfile = {
      name,
      businessName,
      email,
      phone,
      address,
      gateway,
      stripeApiKey,
      pagseguroToken,
      mercadopagoAccessToken,
      isActiveOnlinePayments
    };
    onSaveProfile(updated);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Settings Intro */}
      <div className="bg-slate-900 text-white rounded-3xl p-6 border border-slate-800 relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-44 h-44 bg-amber-500/10 blur-[80px]"></div>
        <div className="relative z-10">
          <span className="text-xs font-semibold tracking-wider text-amber-500 uppercase bg-amber-500/10 px-3 py-1 bg-opacity-10 rounded-full">Configurações de Cadastro</span>
          <h1 className="text-2xl font-extrabold mt-1.5 tracking-tight">Dados de Cadastro & Gateway de Pagamentos</h1>
          <p className="text-sm text-slate-400 font-light mt-1">Configure as informações da sua assistência e ative gateways online de cobrança para orçamentos e faturas (Fase 2).</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Side: General Profile Data */}
        <div className="lg:col-span-1 bg-slate-900 rounded-3xl p-5 border border-slate-850 space-y-4">
          <h3 className="font-extrabold text-slate-200 text-sm flex items-center gap-2 border-b border-slate-850 pb-2.5">
            <User className="w-4 h-4 text-amber-500" />
            <span>Perfil Técnico / Assistência</span>
          </h3>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Seu Nome Profissional *</label>
              <div className="relative">
                <User className="absolute left-3 top-3 w-3.5 h-3.5 text-slate-550" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Wagner Soares"
                  className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl pl-8.5 pr-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Nome Fantasia da Assistência *</label>
              <div className="relative">
                <Building className="absolute left-3 top-3 w-3.5 h-3.5 text-slate-550" />
                <input
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Ex: WP Refrigeração e Climatização"
                  className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl pl-8.5 pr-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">E-mail para Orçamentos & Cobrança</label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 w-3.5 h-3.5 text-slate-550" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Ex: wagner.arespec2@gmail.com"
                  className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl pl-8.5 pr-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Contato WhatsApp / Telefone</label>
              <div className="relative">
                <Phone className="absolute left-3 top-3 w-3.5 h-3.5 text-slate-550" />
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Ex: (11) 98765-4321"
                  className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl pl-8.5 pr-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Localização (Cidade - UF)</label>
              <div className="relative">
                <MapPin className="absolute left-3 top-3 w-3.5 h-3.5 text-slate-550" />
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Ex: São Paulo - SP"
                  className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl pl-8.5 pr-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Gateway & Payment Phase 2 settings */}
        <div className="lg:col-span-2 bg-slate-900 rounded-3xl p-5 border border-slate-850 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-850 pb-2.5">
            <h3 className="font-extrabold text-slate-200 text-sm flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-amber-500" />
              <span>Gateway de Recebimento Online (Fase 2)</span>
            </h3>
            
            <label className="flex items-center gap-1.5 cursor-pointer text-xs">
              <input
                type="checkbox"
                checked={isActiveOnlinePayments}
                onChange={(e) => setIsActiveOnlinePayments(e.target.checked)}
                className="rounded text-amber-500 focus:ring-amber-500 bg-slate-950 border-slate-800"
              />
              <span className="text-slate-400 font-semibold select-none">Habilitar Link de Pagamento</span>
            </label>
          </div>

          {/* Quick Notice */}
          <div className="p-3.5 bg-amber-500/5 text-slate-300 rounded-2xl border border-amber-500/10 text-xs flex gap-2.5">
            <ShieldCheck className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold text-amber-500">Cobrança e Processamento Inteligente de Sandbox / Produção</p>
              <p className="text-slate-400 leading-relaxed font-light">Se os tokens de API estiverem vazios, o LifeOS Pro operará no modo <strong>Sandbox Educativo</strong>, permitindo gerar faturas interativas simuladas de checkout para seus clientes efetuarem o aval pelo celular.</p>
            </div>
          </div>

          <div className="space-y-4">
            {/* Preferred Gateway Selector */}
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-2">Selecione seu Processador Principal</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'stripe' as const, name: 'Stripe', logoLabel: 'Stripe Global' },
                  { id: 'mercadopago' as const, name: 'Mercado Pago', logoLabel: 'Pix & Cartão BR' },
                  { id: 'pagseguro' as const, name: 'PagSeguro', logoLabel: 'UOL Checkout' }
                ].map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGateway(g.id)}
                    className={`p-3 rounded-2xl border text-left flex flex-col justify-between h-20 transition-all cursor-pointer ${
                      gateway === g.id 
                        ? 'border-amber-500 bg-amber-500/5 shadow-[0_0_15px_rgba(245,158,11,0.05)]' 
                        : 'border-slate-800 bg-slate-950/50 hover:bg-slate-950 hover:border-slate-750'
                    }`}
                  >
                    <span className={`font-extrabold text-xs ${gateway === g.id ? 'text-amber-500' : 'text-slate-300'}`}>{g.name}</span>
                    <span className="text-[10px] text-slate-500 font-light leading-none">{g.logoLabel}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Config Fields depending on Selection */}
            <div className="p-4 bg-slate-950 border border-slate-850 rounded-2xl space-y-3.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-300 border-b border-slate-900 pb-2">
                <Key className="w-3.5 h-3.5 text-amber-500" />
                <span>Credenciais de Integração API - {gateway === 'stripe' ? 'Stripe' : gateway === 'mercadopago' ? 'Mercado Pago' : 'PagSeguro'}</span>
              </div>

              {gateway === 'stripe' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-400">Stripe Secret Key (sk_live_... / sk_test_...)</label>
                  <input
                    type="password"
                    value={stripeApiKey}
                    onChange={(e) => setStripeApiKey(e.target.value)}
                    placeholder="Chave secreta obtida no painel da Stripe..."
                    className="w-full text-xs bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-mono"
                  />
                  <p className="text-[10px] text-slate-500 font-light flex items-center gap-1">
                    <HelpCircle className="w-3 h-3 shrink-0" />
                    <span>Obtenha sua chave acessando stripe.com &gt; Developers &gt; API Keys</span>
                  </p>
                </div>
              )}

              {gateway === 'mercadopago' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-400">Mercado Pago Access Token (APP_USR-...)</label>
                  <input
                    type="password"
                    value={mercadopagoAccessToken}
                    onChange={(e) => setMercadopagoAccessToken(e.target.value)}
                    placeholder="Inicia com APP_USR-... obtido no painel de desenvolvedores"
                    className="w-full text-xs bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-mono"
                  />
                  <p className="text-[10px] text-slate-500 font-light flex items-center gap-1">
                    <HelpCircle className="w-3 h-3 shrink-0" />
                    <span>Obtenha seu Token de Acesso em mercado-pago.com &gt; Painel do Desenvolvedor</span>
                  </p>
                </div>
              )}

              {gateway === 'pagseguro' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-400">PagSeguro Auth Token</label>
                  <input
                    type="password"
                    value={pagseguroToken}
                    onChange={(e) => setPagseguroToken(e.target.value)}
                    placeholder="Token de segurança copiado do PagSeguro UOL"
                    className="w-full text-xs bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-mono"
                  />
                  <p className="text-[10px] text-slate-500 font-light flex items-center gap-1">
                    <HelpCircle className="w-3 h-3 shrink-0" />
                    <span>Acesse vendas-online no PagSeguro &gt; Integrações &gt; Gerar Token</span>
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Submit Actions */}
          <div className="border-t border-slate-850 pt-4 flex items-center justify-between">
            <div className="h-6">
              {savedSuccess && (
                <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-bold animate-in fade-in zoom-in-95 duration-100">
                  <CheckCircle className="w-4 h-4" />
                  <span>Configurações salvas e aplicadas!</span>
                </div>
              )}
            </div>
            
            <button
              type="submit"
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-5 py-2.5 rounded-xl transition-all cursor-pointer shadow-sm shadow-amber-500/10"
            >
              Salvar Configurações
            </button>
          </div>
        </div>
      </form>

      {/* AI Assistant Info Card block */}
      <div className="bg-slate-900 rounded-3xl p-6 border border-slate-850 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-850 pb-4 gap-4 pb-2">
          <div>
            <span className="text-[10px] font-bold text-amber-500 bg-amber-500/10 px-2.5 py-1 border border-amber-500/20 rounded-full font-mono uppercase tracking-wider">
              INTELIGÊNCIA ARTIFICIAL
            </span>
            <h3 className="font-extrabold text-slate-100 text-sm flex items-center gap-2 mt-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>Gerente Virtual Inteligente (Gemini AI)</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1 font-light leading-relaxed">
              Ative o assistente de IA avançado para fazer análises completas e automáticas do seu caixa, clientes e preventivas do LifeOS Pro.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsGeminiModalOpen(true)}
            className="flex items-center gap-1.5 text-xs font-bold text-slate-955 bg-amber-500 hover:bg-amber-400 px-4 py-2.5 rounded-xl transition cursor-pointer shadow-sm shadow-amber-500/10 font-sans shrink-0 self-start sm:self-center"
          >
            <Key className="w-4 h-4 text-slate-955" />
            <span>Passo-a-Passo de Ativação</span>
          </button>
        </div>

        <div className="flex items-start gap-4 p-4 rounded-2xl bg-slate-950 border border-slate-850">
          <div className="p-2.5 bg-amber-500/5 text-amber-400 rounded-xl border border-amber-500/10 shrink-0">
            <Sparkles className="w-5 h-5 text-amber-500 animate-pulse" />
          </div>
          <div className="text-xs space-y-1.5 leading-relaxed font-sans">
            <p className="font-extrabold text-slate-300">Como funciona o Gerente Virtual?</p>
            <p className="text-slate-400 font-light leading-relaxed">
              O assistente lê com segurança o fluxo financeiro atual de receitas e despesas cadastrados, carteira de clientes, agendamentos futuros e alertas de peças ou preventivas ociosas para fornecer insights acionáveis e responder a comandos personalizados.
            </p>
            <p className="text-[11px] text-amber-400 font-mono">
              Para liberar o potencial pleno com o modelo Gemini pelo servidor, siga as instruções para cadastrar a chave <span className="font-extrabold underline decoration-amber-500/30">GEMINI_API_KEY</span>.
            </p>
          </div>
        </div>
      </div>

      {/* Branch management block */}
      <div className="bg-slate-900 rounded-3xl p-6 border border-slate-850 mt-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-850 pb-4 gap-4">
          <div>
            <h3 className="font-extrabold text-slate-100 text-sm flex items-center gap-2">
              <Building className="w-4 h-4 text-amber-500" />
              <span>Gerenciar Filiais & Multi-CNPJ</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1 font-light">
              Módulos de negócio e filiais para faturamento, contratos e operações individualizadas.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsAddingBU(!isAddingBU)}
            className="flex items-center gap-1.5 text-xs font-bold text-amber-500 bg-amber-500/10 hover:bg-amber-500/20 px-4 py-2 rounded-xl transition"
          >
            <span>{isAddingBU ? 'Cancelar Cadastro' : '+ Cadastrar Unidade/Filial'}</span>
          </button>
        </div>

        {/* Branch Creation form */}
        {isAddingBU && (
          <form onSubmit={handleAddBUSubmit} className="bg-slate-950 p-4 border border-slate-850 rounded-2xl grid grid-cols-1 md:grid-cols-3 gap-4 animate-in fade-in slide-in-from-top-3 duration-150">
            <h4 className="col-span-1 md:col-span-3 text-xs font-bold text-amber-500 uppercase tracking-wider">Nova Unidade de Negócio</h4>
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Nome Fantasia / Filial *</label>
              <input
                type="text"
                required
                value={newBUName}
                onChange={(e) => setNewBUName(e.target.value)}
                placeholder="Ex: WP Refrigeração - Filial Campinas"
                className="w-full text-xs bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">CNPJ ou CPF da Filial *</label>
              <input
                type="text"
                required
                value={newBUCnpj}
                onChange={(e) => setNewBUCnpj(e.target.value)}
                placeholder="Ex: 14.233.155/0002-85"
                className="w-full text-xs bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Telefone de Contato</label>
              <input
                type="text"
                value={newBUPhone}
                onChange={(e) => setNewBUPhone(e.target.value)}
                placeholder="Ex: (19) 97654-3210"
                className="w-full text-xs bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-400 mb-1">Endereço Físico Completo *</label>
              <input
                type="text"
                required
                value={newBUAddress}
                onChange={(e) => setNewBUAddress(e.target.value)}
                placeholder="Ex: Av. Anchieta, 450 - Centro, Campinas, SP"
                className="w-full text-xs bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">E-mail Operacional *</label>
              <input
                type="email"
                required
                value={newBUEmail}
                onChange={(e) => setNewBUEmail(e.target.value)}
                placeholder="Ex: campinas.wagner@gmail.com"
                className="w-full text-xs bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Destaque Visual</label>
              <select
                value={newBUAccentColor}
                onChange={(e) => setNewBUAccentColor(e.target.value)}
                className="w-full text-xs bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
              >
                <option value="amber">Âmbar (Matriz / Principal)</option>
                <option value="blue">Azul (Campinas / Comercial)</option>
                <option value="emerald">Esmeralda (Eco / Sul)</option>
                <option value="purple">Roxo (Premium / Norte)</option>
              </select>
            </div>
            <div className="md:col-span-2 flex items-end justify-end">
              <button
                type="submit"
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-5 py-2.5 rounded-xl transition shadow-sm cursor-pointer"
              >
                Adicionar Nova Unidade
              </button>
            </div>
          </form>
        )}

        {/* Dynamic Branches Listing Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {businessUnits.map((bu) => {
            const isEditing = editingBUId === bu.id;

            if (isEditing) {
              return (
                <form 
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!editBUName || !editBUCnpj || !editBUAddress || !editBUEmail) return;
                    onUpdateBusinessUnit?.({
                      id: bu.id,
                      name: editBUName,
                      cnpj: editBUCnpj,
                      address: editBUAddress,
                      phone: editBUPhone,
                      email: editBUEmail,
                      accentColor: editBUAccentColor as any,
                      isActive: bu.isActive
                    });
                    setEditingBUId(null);
                  }}
                  key={bu.id} 
                  className={`p-5 bg-slate-950 border rounded-2xl space-y-3 relative transition ${
                    editBUAccentColor === 'blue' ? 'border-sky-500/30' :
                    editBUAccentColor === 'emerald' ? 'border-emerald-500/30' :
                    editBUAccentColor === 'purple' ? 'border-purple-500/30' :
                    'border-amber-500/30'
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-slate-900 pb-2">
                    <span className="text-[10px] uppercase font-bold text-amber-500 font-mono">Editando Unidade</span>
                    <span className="text-[9px] font-bold text-slate-500 font-mono">ID: {bu.id}</span>
                  </div>

                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">Nome / Identificação *</label>
                      <input
                        type="text"
                        required
                        value={editBUName}
                        onChange={(e) => setEditBUName(e.target.value)}
                        className="w-full text-xs bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">CNPJ / CPF *</label>
                        <input
                          type="text"
                          required
                          value={editBUCnpj}
                          onChange={(e) => setEditBUCnpj(e.target.value)}
                          className="w-full font-mono text-xs bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">Telefone</label>
                        <input
                          type="text"
                          value={editBUPhone}
                          onChange={(e) => setEditBUPhone(e.target.value)}
                          className="w-full text-xs bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">E-mail Operacional *</label>
                      <input
                        type="email"
                        required
                        value={editBUEmail}
                        onChange={(e) => setEditBUEmail(e.target.value)}
                        className="w-full text-xs bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">Endereço Completo *</label>
                      <input
                        type="text"
                        required
                        value={editBUAddress}
                        onChange={(e) => setEditBUAddress(e.target.value)}
                        className="w-full text-xs bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">Destaque Visual</label>
                      <select
                        value={editBUAccentColor}
                        onChange={(e) => setEditBUAccentColor(e.target.value)}
                        className="w-full text-xs bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                      >
                        <option value="amber">Âmbar (Matriz / Principal)</option>
                        <option value="blue">Azul (Campinas / Comercial)</option>
                        <option value="emerald">Esmeralda (Eco / Sul)</option>
                        <option value="purple">Roxo (Premium / Norte)</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 text-xs pt-2 border-t border-slate-900 mt-1">
                    <button
                      type="button"
                      onClick={() => setEditingBUId(null)}
                      className="p-1 px-3 bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white rounded-md transition text-[9px] font-bold uppercase cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="p-1 px-3.5 bg-emerald-500 text-slate-950 hover:bg-emerald-400 rounded-md transition text-[9px] font-black uppercase cursor-pointer"
                    >
                      Salvar
                    </button>
                  </div>
                </form>
              );
            }

            return (
              <div 
                key={bu.id} 
                className={`p-5 bg-slate-950 border rounded-2xl space-y-3 relative group transition ${
                  bu.accentColor === 'blue' ? 'border-sky-500/10 hover:border-sky-500/25' :
                  bu.accentColor === 'emerald' ? 'border-emerald-500/10 hover:border-emerald-500/25' :
                  bu.accentColor === 'purple' ? 'border-purple-500/10 hover:border-purple-500/25' :
                  'border-amber-500/10 hover:border-amber-500/25'
                }`}
              >
                <div className="flex items-center justify-between border-b border-slate-900 pb-2">
                  <div className="flex items-center gap-1.5">
                    <div className={`w-2 h-2 rounded-full ${
                      bu.accentColor === 'blue' ? 'bg-sky-500' :
                      bu.accentColor === 'emerald' ? 'bg-emerald-500' :
                      bu.accentColor === 'purple' ? 'bg-purple-500' :
                      'bg-amber-500'
                    }`} />
                    <span className="font-extrabold text-xs text-white leading-none">{bu.name}</span>
                  </div>
                  <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded uppercase ${
                    bu.accentColor === 'blue' ? 'bg-sky-500/10 text-sky-400' :
                    bu.accentColor === 'emerald' ? 'bg-emerald-500/10 text-emerald-400' :
                    bu.accentColor === 'purple' ? 'bg-purple-500/10 text-purple-400' :
                    'bg-amber-500/10 text-amber-500'
                  }`}>
                    {bu.id === 'bu1' ? 'Matriz' : 'Filial'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-[11px] text-slate-400 font-medium font-sans">
                  <div>
                    <span className="block text-[8.5px] text-slate-550 uppercase tracking-widest font-semibold mb-0.5">CNPJ / CPF</span>
                    <span className="font-mono text-slate-300 font-bold">{bu.cnpj}</span>
                  </div>
                  <div>
                    <span className="block text-[8.5px] text-slate-550 uppercase tracking-widest font-semibold mb-0.5">Telefone</span>
                    <span className="text-slate-300">{bu.phone || 'N/A'}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="block text-[8.5px] text-slate-550 uppercase tracking-widest font-semibold mb-0.5">Logradouro</span>
                    <span className="text-slate-300 line-clamp-1">{bu.address}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="block text-[8.5px] text-slate-550 uppercase tracking-widest font-semibold mb-0.5">E-mail Operacional</span>
                    <span className="text-slate-300">{bu.email}</span>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex items-center justify-end gap-2 text-xs pt-2 border-t border-slate-900/60 mt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingBUId(bu.id);
                      setEditBUName(bu.name || '');
                      setEditBUCnpj(bu.cnpj || '');
                      setEditBUAddress(bu.address || '');
                      setEditBUPhone(bu.phone || '');
                      setEditBUEmail(bu.email || '');
                      setEditBUAccentColor(bu.accentColor || 'amber');
                    }}
                    className="p-1 px-2.5 bg-slate-900 hover:bg-slate-850 text-amber-505 rounded-md transition text-[9px] font-bold uppercase cursor-pointer"
                  >
                    Editar
                  </button>
                  {businessUnits.length > 1 ? (
                    confirmDeleteBUId === bu.id ? (
                      <div className="flex items-center gap-1.5 bg-rose-500/10 border border-rose-500/20 px-2.5 py-1 rounded-xl animate-in fade-in zoom-in-95 duration-100">
                        <span className="text-[9px] font-extrabold text-rose-450 uppercase font-sans">Excluir?</span>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteBusinessUnit?.(bu.id);
                            setConfirmDeleteBUId(null);
                          }}
                          className="bg-rose-500 hover:bg-rose-600 text-slate-950 font-black text-[9px] px-2 py-0.5 rounded transition cursor-pointer"
                        >
                          Sim
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteBUId(null)}
                          className="text-slate-400 hover:text-white font-extrabold text-[9px] px-1.5 py-0.5 transition cursor-pointer"
                        >
                          Não
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteBUId(bu.id)}
                        className="p-1 px-2.5 text-rose-400 hover:bg-rose-550/15 rounded-md transition text-[9px] font-bold uppercase cursor-pointer"
                      >
                        Excluir
                      </button>
                    )
                  ) : (
                    <span className="text-[9.5px] text-slate-500 font-extrabold uppercase select-none p-1" title="A última unidade restante representa a Matriz da sua empresa e não pode ser excluída.">
                      Unidade Única (Matriz)
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Mapeamento de Estoque de Peças e Alertas */}
      <div className="bg-slate-900 rounded-3xl p-6 border border-slate-850 mt-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-850 pb-4 gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/10 text-amber-500 rounded-xl">
              <Package className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <h3 className="font-extrabold text-slate-100 text-sm flex items-center gap-2">
                <span>Controle de Estoque & Nível Crítico</span>
              </h3>
              <p className="text-xs text-slate-400 mt-1 font-light">
                Configure os itens de reposição e insumos, definindo o limite mínimo que dispara alertas automáticos no Painel Geral.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsAddingItem(!isAddingItem)}
            className="flex items-center gap-1.5 text-xs font-bold text-amber-500 bg-amber-500/10 hover:bg-amber-500/20 px-4 py-2 rounded-xl transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isAddingItem ? 'Cancelar' : 'Adicionar Item de Estoque'}</span>
          </button>
        </div>

        {/* Add Inventory Item form */}
        {isAddingItem && (
          <form onSubmit={handleAddItemSubmit} className="bg-slate-950 p-4 border border-slate-850 rounded-2xl grid grid-cols-1 md:grid-cols-4 gap-4 animate-in fade-in slide-in-from-top-3 duration-150">
            <h4 className="col-span-1 md:col-span-4 text-xs font-bold text-amber-500 uppercase tracking-wider flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              <span>Novo Componente/Insumo no Inventário</span>
            </h4>
            
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-400 mb-1">Nome da Peça / Insumo *</label>
              <input
                type="text"
                required
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                placeholder="Ex: Gás Refrigerante R134a, Capacitor 45uF..."
                className="w-full text-xs bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Categoria (Opcional)</label>
              <input
                type="text"
                value={newItemCategory}
                onChange={(e) => setNewItemCategory(e.target.value)}
                placeholder="Ex: Gases, Elétrica, Motores..."
                className="w-full text-xs bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Unidade de Medida *</label>
              <select
                value={newItemUnit}
                onChange={(e) => setNewItemUnit(e.target.value)}
                className="w-full text-xs bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
              >
                <option value="un">un (Unidades)</option>
                <option value="kg">kg (Quilogramas)</option>
                <option value="m">m (Metros)</option>
                <option value="litros">l (Litros)</option>
                <option value="conjunto">conjunto</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Quantidade Atual em Estoque *</label>
              <input
                type="number"
                required
                min="0"
                step="any"
                value={newItemQuantity === 0 ? '' : newItemQuantity}
                onChange={(e) => setNewItemQuantity(Number(e.target.value))}
                placeholder="Ex: 10"
                className="w-full text-xs bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-mono font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Limite Mínimo Crítico *</label>
              <input
                type="number"
                required
                min="1"
                step="any"
                value={newItemMinQuantity}
                onChange={(e) => setNewItemMinQuantity(Number(e.target.value))}
                placeholder="Ex: 5"
                className="w-full text-xs bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-mono font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Preço Unitário Estimado (R$)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={newItemPrice === 0 ? '' : newItemPrice}
                onChange={(e) => setNewItemPrice(Number(e.target.value))}
                placeholder="Ex: 45.00"
                className="w-full text-xs bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-mono font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Unidade / Filial</label>
              <select
                value={newItemBUId}
                onChange={(e) => setNewItemBUId(e.target.value)}
                className="w-full text-xs bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
              >
                <option value="all">Consolidado (Geral)</option>
                {businessUnits.map(bu => (
                  <option key={bu.id} value={bu.id}>{bu.name}</option>
                ))}
              </select>
            </div>

            <div className="col-span-1 md:col-span-4 flex items-end justify-end">
              <button
                type="submit"
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-5 py-2.5 rounded-xl transition shadow-sm cursor-pointer"
              >
                Salvar no Estoque
              </button>
            </div>
          </form>
        )}

        {/* Inventory list grid / table */}
        <div className="overflow-x-auto rounded-2xl border border-slate-850">
          <table className="w-full text-xs text-left border-collapse bg-slate-950/40">
            <thead className="bg-slate-950 text-[10px] uppercase font-bold text-slate-400 tracking-wider border-b border-slate-850">
              <tr>
                <th className="p-3.5">Nome / Categoria</th>
                <th className="p-3.5">Filial</th>
                <th className="p-3.5 text-center">Quantidade</th>
                <th className="p-3.5 text-center">Mín. Alerta</th>
                <th className="p-3.5 text-right">Preço Estimado</th>
                <th className="p-3.5 text-center">Status Alerta</th>
                <th className="p-3.5 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-850">
              {inventory.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-500 italic">
                    Nenhum item cadastrado no estoque de peças.
                  </td>
                </tr>
              ) : (
                inventory.map((item) => {
                  const isEditing = editingItemId === item.id;
                  const isCritical = item.quantity < item.minQuantity;
                  const itemBU = businessUnits.find(bu => bu.id === item.businessUnitId);

                  if (isEditing) {
                    return (
                      <tr key={item.id} className="bg-slate-900/50">
                        <td colSpan={7} className="p-4">
                          <form 
                            onSubmit={(e) => handleEditItemSubmit(e, item.id)}
                            className="grid grid-cols-1 md:grid-cols-6 gap-3 text-xs animate-in fade-in duration-100"
                          >
                            <div className="md:col-span-2">
                              <label className="block text-[10px] font-bold text-slate-400 mb-1 uppercase">Nome</label>
                              <input
                                type="text"
                                required
                                value={editItemName}
                                onChange={(e) => setEditItemName(e.target.value)}
                                className="w-full text-xs bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-200 outline-hidden focus:ring-1 focus:ring-amber-500"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-slate-400 mb-1 uppercase">Categoria</label>
                              <input
                                type="text"
                                value={editItemCategory}
                                onChange={(e) => setEditItemCategory(e.target.value)}
                                className="w-full text-xs bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-200 outline-hidden focus:ring-1 focus:ring-amber-500"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-slate-400 mb-1 uppercase">Qtd Atual</label>
                              <input
                                type="number"
                                required
                                min="0"
                                step="any"
                                value={editItemQuantity}
                                onChange={(e) => setEditItemQuantity(Number(e.target.value))}
                                className="w-full text-xs bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-200 outline-hidden focus:ring-1 focus:ring-amber-500 font-mono font-bold"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-slate-400 mb-1 uppercase">Mín. Alerta</label>
                              <input
                                type="number"
                                required
                                min="1"
                                step="any"
                                value={editItemMinQuantity}
                                onChange={(e) => setEditItemMinQuantity(Number(e.target.value))}
                                className="w-full text-xs bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-200 outline-hidden focus:ring-1 focus:ring-amber-500 font-mono font-bold"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-slate-400 mb-1 uppercase">Preço (R$)</label>
                              <input
                                type="number"
                                step="any"
                                value={editItemPrice}
                                onChange={(e) => setEditItemPrice(Number(e.target.value))}
                                className="w-full text-xs bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-200 outline-hidden focus:ring-1 focus:ring-amber-500 font-mono font-bold"
                              />
                            </div>
                            <div className="flex items-end justify-end gap-1.5 pt-4">
                              <button
                                type="button"
                                onClick={() => setEditingItemId(null)}
                                className="px-2.5 py-1.5 bg-slate-850 hover:bg-slate-800 text-slate-300 rounded-lg text-[10px] font-bold transition cursor-pointer"
                              >
                                Cancelar
                              </button>
                              <button
                                type="submit"
                                className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-lg text-[10px] font-black transition cursor-pointer"
                              >
                                Gravar
                              </button>
                            </div>
                          </form>
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr key={item.id} className="hover:bg-slate-900/20 transition-all font-sans font-medium">
                      <td className="p-3.5">
                        <div className="font-bold text-slate-200">{item.name}</div>
                        {item.category && (
                          <div className="text-[10px] text-slate-500 font-semibold uppercase mt-0.5">{item.category}</div>
                        )}
                      </td>
                      <td className="p-3.5 text-slate-400">
                        {itemBU ? (
                          <span className="bg-slate-900 px-2 py-1 rounded text-[10px] text-slate-300 font-bold border border-slate-850">
                            {itemBU.name.split('-')[1] || itemBU.name}
                          </span>
                        ) : (
                          <span className="text-slate-500 italic">Consolidado (Geral)</span>
                        )}
                      </td>
                      <td className="p-3.5 text-center font-mono font-bold text-slate-200">
                        <span className={isCritical ? 'text-amber-500 font-extrabold bg-amber-500/5 px-2.5 py-1 rounded-md border border-amber-500/15' : 'text-slate-300'}>
                          {item.quantity} <span className="text-[10.5px] opacity-70">{item.unit}</span>
                        </span>
                      </td>
                      <td className="p-3.5 text-center font-mono text-slate-400">
                        {item.minQuantity} <span className="text-[10.5px] opacity-70">{item.unit}</span>
                      </td>
                      <td className="p-3.5 text-right font-mono font-bold text-slate-300">
                        {item.price > 0 ? `R$ ${item.price.toFixed(2)}` : 'N/A'}
                      </td>
                      <td className="p-3.5 text-center">
                        {isCritical ? (
                          <span className="inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/25 animate-pulse uppercase tracking-wider font-mono">
                            <AlertTriangle className="w-2.5 h-2.5 text-amber-500 shrink-0" />
                            CRÍTICO
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/10 uppercase tracking-wider font-mono">
                            Abastecido
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingItemId(item.id);
                              setEditItemName(item.name || '');
                              setEditItemCategory(item.category || '');
                              setEditItemQuantity(item.quantity || 0);
                              setEditItemMinQuantity(item.minQuantity || 1);
                              setEditItemUnit(item.unit || 'un');
                              setEditItemPrice(item.price || 0);
                              setEditItemBUId(item.businessUnitId || 'bu1');
                            }}
                            className="p-1 px-2.5 bg-slate-900 hover:bg-slate-850 text-slate-300 rounded-lg transition text-[10px] font-bold uppercase cursor-pointer"
                          >
                            Editar
                          </button>
                          
                          {confirmDeleteItemId === item.id ? (
                            <div className="flex items-center gap-1.5 bg-rose-500/10 border border-rose-500/20 px-2 py-1 rounded-xl animate-in fade-in zoom-in-95 duration-100">
                              <span className="text-[9px] font-extrabold text-rose-450 uppercase font-sans">Apagar?</span>
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteInventoryItem?.(item.id);
                                  setConfirmDeleteItemId(null);
                                }}
                                className="bg-rose-500 hover:bg-rose-600 text-slate-950 font-black text-[9px] px-2 py-0.5 rounded transition cursor-pointer"
                              >
                                Sim
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteItemId(null)}
                                className="text-slate-400 hover:text-white font-extrabold text-[9px] px-1.5 py-0.5 transition cursor-pointer"
                              >
                                Não
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteItemId(item.id)}
                              className="p-1 px-2.5 text-rose-400 hover:bg-rose-550/10 rounded-lg transition text-[10px] font-bold uppercase cursor-pointer"
                            >
                              Excluir
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Notificações Push (Firebase FCM) & Alertas */}
      <div className="bg-slate-900 border border-slate-850 rounded-3xl p-6 md:p-8 space-y-6 shadow-xl no-print">
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-850 pb-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/10 border border-amber-500/25 rounded-2xl text-amber-500 shrink-0">
              <Bell className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-white">Notificações Push (Firebase Cloud Messaging)</h3>
              <p className="text-[11px] text-slate-400 font-light mt-0.5 font-sans">
                Alertas automáticos em tempo real sobre novos agendamentos e prazos de manutenção preventiva.
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <span className={`text-[9px] px-2.5 py-1 rounded-full font-bold uppercase border font-mono tracking-wider ${
              permissionStatus === 'granted' 
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                : permissionStatus === 'denied'
                ? 'bg-rose-500/10 text-rose-450 border-rose-500/20'
                : 'bg-amber-500/10 text-amber-500 border-amber-500/20'
            }`}>
              Permissão: {permissionStatus === 'granted' ? 'Permitido' : permissionStatus === 'denied' ? 'Negado' : 'Aguardando'}
            </span>
          </div>
        </div>

        {/* Success/Error Alerts */}
        {fcmError && (
          <div className="bg-rose-500/10 border border-rose-500/20 text-rose-450 p-4 rounded-2xl text-xs font-medium flex items-start gap-2.5 font-sans animate-in fade-in duration-200">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
            <div className="space-y-1">
              <p className="font-bold">Ocorreu um erro no FCM:</p>
              <p className="opacity-90">{fcmError}</p>
              <p className="text-[10px] text-slate-500 font-light">
                Dica: Como este aplicativo roda dentro do iFrame de desenvolvimento do AI Studio, as permissões do navegador podem ser bloqueadas pelo container. Abra o aplicativo em uma nova aba para testar notificações reais!
              </p>
            </div>
          </div>
        )}

        {fcmSuccess && (
          <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 p-4 rounded-2xl text-xs font-semibold flex items-center gap-2.5 font-sans animate-in fade-in duration-200">
            <Check className="w-4 h-4 shrink-0 text-emerald-500" />
            <span>{fcmSuccess}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-8">
          {/* Col 1: Preferences & Authorization */}
          <div className="space-y-6">
            <div className="bg-slate-950/40 border border-slate-850 rounded-2xl p-4 sm:p-5 space-y-4">
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono">Configuração de Dispositivo</h4>
              
              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider font-mono">Chave Pública VAPID (Opcional)</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={vapidKey}
                    onChange={(e) => {
                      setVapidKey(e.target.value);
                      localStorage.setItem('lifeos_vapid_key', e.target.value);
                    }}
                    placeholder="Chave VAPID gerada no console do Firebase"
                    className="flex-1 bg-slate-900 border border-slate-800 focus:border-amber-500/40 focus:ring-1 focus:ring-amber-500/10 rounded-xl px-3 py-2 text-xs font-semibold text-slate-100 placeholder-slate-600 outline-none transition"
                  />
                </div>
                <p className="text-[10px] text-slate-500 font-light leading-relaxed font-sans">
                  Usada para assinar as solicitações push com segurança. Se deixado vazio, tentaremos inicializar com o par de chaves padrão.
                </p>
              </div>

              <div className="pt-2 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={async () => {
                    setFcmError(null);
                    setFcmSuccess(null);
                    const result = await initializeFCM(vapidKey || undefined);
                    if (result.error) {
                      setFcmError(result.error);
                    } else if (result.token) {
                      setFcmToken(result.token);
                      setPermissionStatus('granted');
                      setFcmSuccess("Notificações FCM ativadas com sucesso para este dispositivo!");
                    }
                  }}
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs px-4 py-2.5 rounded-xl transition-all shadow-md hover:shadow-amber-500/10 flex items-center gap-2 cursor-pointer"
                >
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span>Ativar Notificações neste Dispositivo</span>
                </button>
              </div>

              {fcmToken && (
                <div className="pt-2 space-y-2 animate-in fade-in duration-200">
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider font-mono">Token de Registro FCM Atual</label>
                  <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-xl p-2 pl-3">
                    <span className="text-[10px] font-mono font-medium text-slate-400 truncate flex-1">
                      {fcmToken}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (fcmToken) {
                          navigator.clipboard.writeText(fcmToken);
                          setCopiedToken(true);
                          setTimeout(() => setCopiedToken(false), 2000);
                        }
                      }}
                      className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition cursor-pointer"
                      title="Copiar Token"
                    >
                      {copiedToken ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <p className="text-[9px] text-slate-500 font-mono italic">Você pode usar este token para enviar pushes manuais via Firebase Console ou ferramentas externas.</p>
                </div>
              )}
            </div>

            <div className="bg-slate-950/40 border border-slate-850 rounded-2xl p-4 sm:p-5 space-y-4">
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono">Preferências de Disparo</h4>
              
              <div className="space-y-3.5 font-sans">
                <label className="flex items-start gap-3 cursor-pointer group">
                  <input
                    type="checkbox"
                    checked={fcmSettings.newAppointments}
                    onChange={(e) => setFcmSettings({ ...fcmSettings, newAppointments: e.target.checked })}
                    className="mt-0.5 w-4 h-4 rounded border-slate-800 bg-slate-900 text-amber-500 focus:ring-amber-500/20 cursor-pointer"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-200 group-hover:text-amber-400 transition">Novos Agendamentos</span>
                    <p className="text-[10px] text-slate-500 font-light mt-0.5">Dispara alertas no navegador quando novos agendamentos forem inseridos de forma rápida ou pelo painel.</p>
                  </div>
                </label>

                <label className="flex items-start gap-3 cursor-pointer group">
                  <input
                    type="checkbox"
                    checked={fcmSettings.upcomingMaintenance}
                    onChange={(e) => setFcmSettings({ ...fcmSettings, upcomingMaintenance: e.target.checked })}
                    className="mt-0.5 w-4 h-4 rounded border-slate-800 bg-slate-900 text-amber-500 focus:ring-amber-500/20 cursor-pointer"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-200 group-hover:text-amber-400 transition">Prazos de Revisão Preventiva</span>
                    <p className="text-[10px] text-slate-500 font-light mt-0.5">Gera alertas push para equipamentos com datas de manutenção vencidas ou prestes a vencer.</p>
                  </div>
                </label>

                <div className="space-y-1.5 pt-1.5">
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider font-mono">Período de Alerta Preventivo (Dias)</label>
                  <div className="flex items-center gap-3">
                    <input
                      type="number"
                      min="1"
                      max="180"
                      value={fcmSettings.alertIntervalDays}
                      onChange={(e) => setFcmSettings({ ...fcmSettings, alertIntervalDays: parseInt(e.target.value) || 30 })}
                      className="w-20 bg-slate-900 border border-slate-800 focus:border-amber-500/40 focus:ring-1 focus:ring-amber-500/10 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-100 outline-none transition"
                    />
                    <span className="text-xs text-slate-400 font-medium">Dias de antecedência para enviar o alerta (Padrão: 30 dias)</span>
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    saveNotificationSettings(fcmSettings);
                    setFcmSuccess("Preferências de notificação gravadas localmente!");
                    setTimeout(() => setFcmSuccess(null), 4000);
                  }}
                  className="bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-slate-700 text-slate-200 hover:text-white font-extrabold text-xs px-4 py-2.5 rounded-xl transition cursor-pointer"
                >
                  Salvar Preferências
                </button>
              </div>
            </div>
          </div>

          {/* Col 2: Simulator & Notification Logs */}
          <div className="space-y-6">
            {/* FCM Notification Simulator */}
            <div className="bg-slate-950/40 border border-slate-850 rounded-2xl p-4 sm:p-5 space-y-4">
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono">Simulador de Notificações Push</h4>
              
              <div className="space-y-3 font-sans">
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Tipo de Notificação</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['appointment', 'maintenance', 'system'] as const).map(type => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => {
                          setTestType(type);
                          if (type === 'appointment') {
                            setTestTitle("Novo Agendamento Marcado");
                            setTestBody("Ar Condicionado split de 12000 BTUs do cliente Wagner agendado para 15:30 hoje.");
                          } else if (type === 'maintenance') {
                            setTestTitle("Alerta de Manutenção Preventiva");
                            setTestBody("Atenção: O ar condicionado de Wagner necessita de revisão preventiva em 5 dias.");
                          } else {
                            setTestTitle("Notificação Geral do Sistema");
                            setTestBody("Backup automático das ordens de serviço concluído com sucesso.");
                          }
                        }}
                        className={`py-1.5 px-2 rounded-xl text-[10px] font-bold uppercase transition border ${
                          testType === type
                            ? 'bg-amber-500/10 text-amber-500 border-amber-500/30'
                            : 'bg-slate-900 text-slate-400 border-slate-850 hover:bg-slate-850 hover:text-slate-300'
                        } cursor-pointer`}
                      >
                        {type === 'appointment' ? 'Agendamento' : type === 'maintenance' ? 'Revisão' : 'Geral'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Título do Alerta</label>
                  <input
                    type="text"
                    value={testTitle}
                    onChange={(e) => setTestTitle(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 focus:border-amber-500/40 focus:ring-1 focus:ring-amber-500/10 rounded-xl px-3 py-2 text-xs font-semibold text-slate-100 outline-none transition"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Corpo da Mensagem</label>
                  <textarea
                    value={testBody}
                    onChange={(e) => setTestBody(e.target.value)}
                    rows={2}
                    className="w-full bg-slate-900 border border-slate-800 focus:border-amber-500/40 focus:ring-1 focus:ring-amber-500/10 rounded-xl px-3 py-2 text-xs font-semibold text-slate-100 outline-none transition resize-none"
                  />
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      triggerNotification(testTitle, testBody, testType);
                      setNotifLogs(getNotificationLogs());
                    }}
                    className="w-full bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-amber-500/30 text-amber-500 hover:text-amber-400 font-extrabold text-xs px-4 py-2.5 rounded-xl transition flex items-center justify-center gap-2 cursor-pointer shadow-md"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Disparar Notificação de Teste</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Notification History Logs */}
            <div className="bg-slate-950/40 border border-slate-850 rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono">Log de Alertas Recentes</h4>
                {notifLogs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      clearNotificationLogs();
                      setNotifLogs([]);
                    }}
                    className="text-[10px] text-rose-400 hover:text-rose-300 font-bold transition flex items-center gap-1 cursor-pointer"
                  >
                    Limpar Logs
                  </button>
                )}
              </div>

              <div className="max-h-[220px] overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                {notifLogs.length === 0 ? (
                  <div className="text-center py-8 text-slate-600 text-xs font-medium italic font-sans">
                    Nenhum alerta registrado até o momento.
                  </div>
                ) : (
                  notifLogs.map(log => (
                    <div
                      key={log.id}
                      className="bg-slate-900/60 border border-slate-850 hover:border-slate-800/80 p-3 rounded-xl flex items-start gap-2.5 transition animate-in fade-in slide-in-from-bottom-2 duration-150"
                    >
                      <span className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                        log.type === 'appointment' ? 'bg-amber-500/10 text-amber-500' :
                        log.type === 'maintenance' ? 'bg-rose-500/10 text-rose-500' : 'bg-emerald-500/10 text-emerald-500'
                      }`}>
                        <Bell className="w-3.5 h-3.5" />
                      </span>
                      <div className="flex-1 min-w-0 font-sans">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-bold text-[11px] text-slate-200 truncate">{log.title}</span>
                          <span className="text-[9px] text-slate-500 shrink-0 font-mono font-medium">
                            {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className="text-[10.5px] text-slate-400 mt-1 leading-normal font-light">{log.body}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Gemini Step by Step Tutorial Modal */}
      {isGeminiModalOpen && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-slate-900 rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-800 animate-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="px-6 py-5 border-b border-slate-850 flex items-center justify-between bg-slate-920">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-amber-500/10 border border-amber-500/25 rounded-xl text-amber-500 shrink-0">
                  <Sparkles className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-white">Ativação do Gerente Virtual (Passo a Passo)</h3>
                  <p className="text-[11px] text-slate-400 font-light mt-0.5 font-sans">Como inserir sua chave GEMINI_API_KEY no painel de segredos</p>
                </div>
              </div>
              <button 
                onClick={() => setIsGeminiModalOpen(false)}
                className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content (Scrollable if needed) */}
            <div className="p-6 overflow-y-auto space-y-5">
              {/* Context Notice */}
              <div className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/10 text-xs text-slate-300 leading-relaxed space-y-2">
                <span className="text-[9px] uppercase tracking-wider bg-amber-500/15 text-amber-400 border border-amber-500/20 px-2.5 py-0.5 rounded-md font-bold font-mono">Por que configurar?</span>
                <p className="font-light font-sans">
                  A inteligência artificial avançada depende de uma chave de comunicação com a API do Gemini. Configurando a variável nos segredos do ambiente, o servidor central executará as análises exclusivas com precisão industrial e total segurança.
                </p>
              </div>

              {/* Steps vertical grid */}
              <div className="space-y-4">
                {[
                  {
                    step: "01",
                    title: "Obtenha sua Chave API Oficial",
                    desc: "Primeiramente, você precisa de uma chave de acesso (API Key) do Google Gemini. Caso não possua, você pode gerar uma chave gratuita clicando no botão abaixo.",
                    action: (
                      <a 
                        href="https://aistudio.google.com/app/apikey" 
                        target="_blank" 
                        rel="noreferrer" 
                        className="inline-flex items-center gap-1.5 text-[10px] font-bold text-amber-500 hover:text-amber-400 uppercase tracking-wider bg-amber-500/10 hover:bg-amber-500/15 border border-amber-500/25 px-3 py-1.5 rounded-lg mt-2 transition"
                      >
                        <span>Gerar Chave no Google AI Studio</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )
                  },
                  {
                    step: "02",
                    title: "Acesse o Painel de Configurações do Ambiente",
                    desc: "No ambiente ou console em que você está rodando o aplicativo, clique no botão de configurações do painel ou selecione o menu de segredos (também listado como 'Environment Variables' ou 'Secrets' no controle do painel de desenvolvimento)."
                  },
                  {
                    step: "03",
                    title: "Cadastre a Variável de Ambiente",
                    desc: "Crie um novo segredo (Secret) preenchendo o nome exatamente com as seguintes letras maiúsculas:",
                    highlight: "GEMINI_API_KEY"
                  },
                  {
                    step: "04",
                    title: "Insira a Chave no Campo de Valor",
                    desc: "Copie a chave que você gerou no Passo 1 (iniciando geralmente com 'AIzaSy...') e cole-a por inteiro no campo de valor correspondente à variável 'GEMINI_API_KEY', depois confirme a gravação de segredos."
                  },
                  {
                    step: "05",
                    title: "Inicie o Sucesso Total!",
                    desc: "Assim que salva, a chave é integrada pelo servidor de proxy local automaticamente. Volte à aba de Inteligência e as respostas avançadas estarão de imediato ativas para o seu negócio!"
                  }
                ].map((s, index) => (
                  <div key={index} className="flex gap-4 items-start p-4 bg-slate-950 rounded-2xl border border-slate-850/80 hover:border-slate-800 transition">
                    <div className="font-mono text-xs font-black text-amber-500 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-xl shrink-0">
                      {s.step}
                    </div>
                    <div className="text-xs space-y-1 font-sans">
                      <h4 className="font-bold text-white text-sm shrink">{s.title}</h4>
                      <p className="text-slate-400 font-light leading-relaxed">{s.desc}</p>
                      {s.highlight && (
                        <div className="mt-2 inline-block bg-slate-900 border border-slate-800 font-mono text-amber-400 font-bold px-3 py-1 rounded text-xs select-all">
                          {s.highlight}
                        </div>
                      )}
                      {s.action}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Close footer */}
            <div className="px-6 py-4 border-t border-slate-850 flex items-center justify-end bg-slate-950/40">
              <button
                onClick={() => setIsGeminiModalOpen(false)}
                className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white text-xs font-bold transition cursor-pointer"
              >
                Fechar Guia e Continuar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

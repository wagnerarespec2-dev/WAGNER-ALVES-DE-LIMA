import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  Users, 
  Wrench, 
  Calendar, 
  FileText, 
  DollarSign, 
  Megaphone,
  LayoutDashboard,
  Menu,
  X,
  CreditCard,
  UserCheck2,
  Lock,
  Moon,
  Brain,
  Settings as SettingsIcon,
  BarChart3,
  RefreshCw,
  Plus,
  UserPlus
} from 'lucide-react';
import { Client, Equipment, Appointment, OrderOfService, FinancialRecord, BusinessUnit, InventoryItem } from './types';
import { 
  INITIAL_CLIENTS, 
  INITIAL_EQUIPMENTS, 
  INITIAL_APPOINTMENTS, 
  INITIAL_ORDERS, 
  INITIAL_FINANCES,
  INITIAL_BUSINESS_UNITS,
  INITIAL_INVENTORY
} from './data/seedData';

// Component imports
import DashboardView from './components/DashboardView';
import ClientsView from './components/ClientsView';
import EquipmentsView from './components/EquipmentsView';
import AppointmentsView from './components/AppointmentsView';
import OSView from './components/OSView';
import FinancialView from './components/FinancialView';
import MarketingAndAlerts from './components/MarketingAndAlerts';
import SettingsView, { UserProfile } from './components/SettingsView';
import CheckoutSimulator from './components/CheckoutSimulator';
import IntelligenceView from './components/IntelligenceView';
import ReportsView from './components/ReportsView';
import QuickCreateModal from './components/QuickCreateModal';

// Firebase & Google Calendar imports
import { User } from 'firebase/auth';
import { initAuth, googleSignIn, logout } from './firebase';
import { 
  createGoogleCalendarEvent, 
  updateGoogleCalendarEvent, 
  deleteGoogleCalendarEvent 
} from './googleCalendarSync';
import { Bell } from 'lucide-react';
import { 
  subscribeToInAppNotifications, 
  triggerNotification, 
  getNotificationSettings 
} from './firebaseMessaging';

type TabId = 'dashboard' | 'clients' | 'equipments' | 'agenda' | 'os' | 'finance' | 'reports' | 'marketing' | 'settings' | 'intelligence';

export default function App() {
  // Navigation
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Google Calendar integration states
  const [gcalUser, setGcalUser] = useState<User | null>(null);
  const [gcalToken, setGcalToken] = useState<string | null>(null);

  // Active In-App Toasts State
  const [activeToasts, setActiveToasts] = useState<Array<{ id: string; title: string; body: string; type: string }>>([]);

  // Subscribe to push/local notifications
  useEffect(() => {
    const unsubscribe = subscribeToInAppNotifications((title, body, type) => {
      const id = `${Date.now()}-${Math.random()}`;
      setActiveToasts(prev => [...prev, { id, title, body, type }]);
      
      // Auto dismiss after 6 seconds
      setTimeout(() => {
        setActiveToasts(prev => prev.filter(t => t.id !== id));
      }, 6000);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  // App Reference Date (defaults to 14/06/2026, can be synchronized dynamically to system/Google real date)
  const [referenceDate, setReferenceDate] = useState<string>(() => {
    return localStorage.getItem('lifeos_reference_date') || '2026-06-14';
  });

  // Core States
  const [clients, setClients] = useState<Client[]>([]);
  const [equipments, setEquipments] = useState<Equipment[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [orders, setOrders] = useState<OrderOfService[]>([]);
  const [finances, setFinances] = useState<FinancialRecord[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [businessUnits, setBusinessUnits] = useState<BusinessUnit[]>([]);
  const [selectedBusinessUnitId, setSelectedBusinessUnitId] = useState<string>('all');

  // Check for upcoming maintenance alerts (revisões preventivas within 30 days) on app mount or equipment list load
  useEffect(() => {
    if (equipments.length === 0) return;
    const settings = getNotificationSettings();
    if (!settings.upcomingMaintenance) return;

    const todayStr = new Date().toISOString().split('T')[0];
    const refDate = new Date(todayStr);

    let notifiedIds: string[] = [];
    try {
      const stored = localStorage.getItem('lifeos_notified_maintenance_ids');
      if (stored) notifiedIds = JSON.parse(stored);
    } catch (err) {
      console.error("Error reading notified maintenance IDs:", err);
    }

    const currentNotifiedIds = [...notifiedIds];
    let triggeredAny = false;

    equipments.forEach(eq => {
      if (!eq.nextMaintenance) return;
      
      const nextDate = new Date(eq.nextMaintenance);
      const diffTime = nextDate.getTime() - refDate.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      // Trigger warning if within configured days or overdue, and not already notified
      if (diffDays <= settings.alertIntervalDays && !currentNotifiedIds.includes(eq.id)) {
        const clientName = clients.find(c => c.id === eq.clientId)?.name || eq.clientName || 'Cliente';
        const formattedDate = eq.nextMaintenance.split('-').reverse().join('/');
        
        let msg = `O equipamento ${eq.brand} - ${eq.type} do cliente ${clientName} necessita de revisão preventiva em ${diffDays} dias (${formattedDate}).`;
        if (diffDays < 0) {
          msg = `A revisão preventiva do equipamento ${eq.brand} - ${eq.type} de ${clientName} está atrasada há ${Math.abs(diffDays)} dias (Previsto: ${formattedDate}).`;
        } else if (diffDays === 0) {
          msg = `A revisão preventiva do equipamento ${eq.brand} - ${eq.type} de ${clientName} vence hoje!`;
        }

        triggerNotification(
          diffDays < 0 ? "Revisão Preventiva Atrasada!" : "Prazo de Manutenção Próximo",
          msg,
          'maintenance'
        );

        currentNotifiedIds.push(eq.id);
        triggeredAny = true;
      }
    });

    if (triggeredAny) {
      localStorage.setItem('lifeos_notified_maintenance_ids', JSON.stringify(currentNotifiedIds));
    }
  }, [equipments, clients]);

  // Initialize Firebase Auth / Google token listener
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGcalUser(user);
        setGcalToken(token);
        if (token) {
          const todayStr = new Date().toISOString().split('T')[0];
          setReferenceDate(todayStr);
          localStorage.setItem('lifeos_reference_date', todayStr);
        }
      },
      () => {
        setGcalUser(null);
        setGcalToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  // Profile and Checkout states
  const [profile, setProfile] = useState<UserProfile>({
    name: "Wagner Arespec",
    businessName: "Assistência Técnica e Refrigeração Wagner",
    email: "wagner.arespec2@gmail.com",
    phone: "(11) 98765-4321",
    address: "São Paulo - SP",
    gateway: "stripe",
    stripeApiKey: "",
    pagseguroToken: "",
    mercadopagoAccessToken: "",
    isActiveOnlinePayments: true
  });
  const [checkoutOSNum, setCheckoutOSNum] = useState<string | null>(null);

  // Global Quick Create FAB States
  const [isFabOpen, setIsFabOpen] = useState(false);
  const [isQuickCreateOpen, setIsQuickCreateOpen] = useState(false);
  const [quickCreateTab, setQuickCreateTab] = useState<'client' | 'os' | 'appointment'>('client');

  // 1. Initial State Loading from LocalStorage
  useEffect(() => {
    // Intercept checkout search parameter
    const params = new URLSearchParams(window.location.search);
    const checkout = params.get('checkout');
    if (checkout) {
      setCheckoutOSNum(checkout);
    }

    const localProfile = localStorage.getItem('lifeos_profile');
    if (localProfile) {
      try {
        setProfile(JSON.parse(localProfile));
      } catch (err) {
        console.error("Failed to parse local profile:", err);
      }
    }

    const localClients = localStorage.getItem('lifeos_clients');
    const localEquipments = localStorage.getItem('lifeos_equipments');
    const localAppointments = localStorage.getItem('lifeos_appointments');
    const localOrders = localStorage.getItem('lifeos_orders');
    const localFinances = localStorage.getItem('lifeos_finances');

    if (localClients) setClients(JSON.parse(localClients));
    else {
      setClients(INITIAL_CLIENTS);
      localStorage.setItem('lifeos_clients', JSON.stringify(INITIAL_CLIENTS));
    }

    if (localEquipments) setEquipments(JSON.parse(localEquipments));
    else {
      setEquipments(INITIAL_EQUIPMENTS);
      localStorage.setItem('lifeos_equipments', JSON.stringify(INITIAL_EQUIPMENTS));
    }

    if (localAppointments) setAppointments(JSON.parse(localAppointments));
    else {
      setAppointments(INITIAL_APPOINTMENTS);
      localStorage.setItem('lifeos_appointments', JSON.stringify(INITIAL_APPOINTMENTS));
    }

    if (localOrders) setOrders(JSON.parse(localOrders));
    else {
      setOrders(INITIAL_ORDERS);
      localStorage.setItem('lifeos_orders', JSON.stringify(INITIAL_ORDERS));
    }

    if (localFinances) setFinances(JSON.parse(localFinances));
    else {
      setFinances(INITIAL_FINANCES);
      localStorage.setItem('lifeos_finances', JSON.stringify(INITIAL_FINANCES));
    }

    const localInventory = localStorage.getItem('lifeos_inventory');
    if (localInventory) {
      try {
        setInventory(JSON.parse(localInventory));
      } catch (err) {
        setInventory(INITIAL_INVENTORY);
      }
    } else {
      setInventory(INITIAL_INVENTORY);
      localStorage.setItem('lifeos_inventory', JSON.stringify(INITIAL_INVENTORY));
    }

    const localBU = localStorage.getItem('lifeos_business_units');
    if (localBU) {
      try {
        setBusinessUnits(JSON.parse(localBU));
      } catch (err) {
        setBusinessUnits(INITIAL_BUSINESS_UNITS);
      }
    } else {
      setBusinessUnits(INITIAL_BUSINESS_UNITS);
      localStorage.setItem('lifeos_business_units', JSON.stringify(INITIAL_BUSINESS_UNITS));
    }

    const localSelectedBU = localStorage.getItem('lifeos_selected_bu') || 'all';
    setSelectedBusinessUnitId(localSelectedBU);
  }, []);

  // 2. Persisters
  const saveClients = (data: Client[]) => {
    setClients(data);
    localStorage.setItem('lifeos_clients', JSON.stringify(data));
  };

  const saveEquipments = (data: Equipment[]) => {
    setEquipments(data);
    localStorage.setItem('lifeos_equipments', JSON.stringify(data));
  };

  const saveAppointments = (data: Appointment[]) => {
    setAppointments(data);
    localStorage.setItem('lifeos_appointments', JSON.stringify(data));
  };

  const saveOrders = (data: OrderOfService[]) => {
    setOrders(data);
    localStorage.setItem('lifeos_orders', JSON.stringify(data));
  };

  const saveFinances = (data: FinancialRecord[]) => {
    setFinances(data);
    localStorage.setItem('lifeos_finances', JSON.stringify(data));
  };

  const saveProfile = (data: UserProfile) => {
    setProfile(data);
    localStorage.setItem('lifeos_profile', JSON.stringify(data));
  };

  const saveBusinessUnits = (data: BusinessUnit[]) => {
    setBusinessUnits(data);
    localStorage.setItem('lifeos_business_units', JSON.stringify(data));
  };

  const saveInventory = (data: InventoryItem[]) => {
    setInventory(data);
    localStorage.setItem('lifeos_inventory', JSON.stringify(data));
  };

  const handleAddInventoryItem = (item: InventoryItem) => {
    saveInventory([...inventory, item]);
  };

  const handleUpdateInventoryItem = (item: InventoryItem) => {
    saveInventory(inventory.map(i => i.id === item.id ? item : i));
  };

  const handleDeleteInventoryItem = (id: string) => {
    saveInventory(inventory.filter(i => i.id !== id));
  };

  const handleSelectBusinessUnit = (id: string) => {
    setSelectedBusinessUnitId(id);
    localStorage.setItem('lifeos_selected_bu', id);
  };

  const handleAddBusinessUnit = (bu: BusinessUnit) => {
    saveBusinessUnits([...businessUnits, bu]);
  };

  const handleUpdateBusinessUnit = (bu: BusinessUnit) => {
    saveBusinessUnits(businessUnits.map(b => b.id === bu.id ? bu : b));
  };

  const handleDeleteBusinessUnit = (id: string) => {
    const updated = businessUnits.filter(b => b.id !== id);
    saveBusinessUnits(updated);
    if (selectedBusinessUnitId === id) {
      handleSelectBusinessUnit('all');
    }
  };

  // 3. Sync with Express server-state for live multi-tab simulator
  useEffect(() => {
    if (orders.length === 0) return;
    
    let isSubscribed = true;

    const syncWithServer = async () => {
      try {
        // Sync profile to server variables first
        await fetch('/api/profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(profile)
        });

        // Sync orders
        const resp = await fetch('/api/sync-orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orders })
        });
        
        if (resp.ok && isSubscribed) {
          const data = await resp.json();
          if (data.orders && Array.isArray(data.orders)) {
            let hasChanges = false;
            let financesUpdated = [...finances];
            let financesChanged = false;

            const updatedOrders = orders.map(o => {
              const matched = data.orders.find((so: any) => so.id === o.id || so.osNumber === o.osNumber);
              if (matched && matched.paymentStatus === 'Pago' && o.paymentStatus !== 'Pago') {
                hasChanges = true;
                
                // Add automated income record
                const financeExists = financesUpdated.some(f => f.description === `Recebimento Ref: ${o.osNumber}`);
                if (!financeExists) {
                  const newRec: FinancialRecord = {
                    id: 'fin-' + Date.now() + Math.random().toString(36).substr(2, 4),
                    type: 'receita',
                    amount: o.totalValue,
                    category: 'Outros',
                    description: `Recebimento Ref: ${o.osNumber}`,
                    date: matched.paymentDate || new Date().toISOString().split('T')[0]
                  };
                  financesUpdated.push(newRec);
                  financesChanged = true;
                }

                return {
                  ...o,
                  paymentStatus: 'Pago' as const,
                  status: 'Concluído' as const, // auto transition to Concluído
                  paymentMethod: matched.paymentMethod,
                  paymentDate: matched.paymentDate
                };
              }
              return o;
            });
            
            if (hasChanges && isSubscribed) {
              setOrders(updatedOrders);
              localStorage.setItem('lifeos_orders', JSON.stringify(updatedOrders));
            }

            if (financesChanged && isSubscribed) {
              setFinances(financesUpdated);
              localStorage.setItem('lifeos_finances', JSON.stringify(financesUpdated));
            }
          }
        }
      } catch (err) {
        console.warn("Express Sync sandbox connection issue:", err);
      }
    };

    // Run first immediately, and poll to detect live client checkout simulator completions!
    syncWithServer();
    const interval = setInterval(syncWithServer, 4000);
    return () => {
      isSubscribed = false;
      clearInterval(interval);
    };
  }, [orders, profile, finances]);

  // State mutation operations

  // Clients
  const handleAddClient = (client: Client) => {
    const bId = selectedBusinessUnitId === 'all' ? 'bu1' : selectedBusinessUnitId;
    saveClients([{ ...client, businessUnitId: client.businessUnitId || bId }, ...clients]);
  };
  const handleUpdateClient = (client: Client) => {
    const updated = clients.map(c => c.id === client.id ? client : c);
    saveClients(updated);
    // Update linked items name cache
    const updatedEq = equipments.map(eq => eq.clientId === client.id ? { ...eq, clientName: client.name } : eq);
    saveEquipments(updatedEq);
    const updatedApp = appointments.map(app => app.clientId === client.id ? { ...app, clientName: client.name } : app);
    saveAppointments(updatedApp);
    const updatedOrders = orders.map(ord => ord.clientId === client.id ? { ...ord, clientName: client.name } : ord);
    saveOrders(updatedOrders);
  };
  const handleDeleteClient = (id: string) => {
    saveClients(clients.filter(c => c.id !== id));
  };

  // Equipments
  const handleAddEquipment = (eq: Equipment) => {
    const bId = selectedBusinessUnitId === 'all' ? 'bu1' : selectedBusinessUnitId;
    saveEquipments([{ ...eq, businessUnitId: eq.businessUnitId || bId }, ...equipments]);
  };
  const handleUpdateEquipment = (eq: Equipment) => {
    saveEquipments(equipments.map(e => e.id === eq.id ? eq : e));
  };
  const handleDeleteEquipment = (id: string) => {
    saveEquipments(equipments.filter(e => e.id !== id));
  };

  // Agenda (Appointments)
  const handleAddAppointment = async (app: Appointment) => {
    const bId = selectedBusinessUnitId === 'all' ? 'bu1' : selectedBusinessUnitId;
    const newApp = { ...app, businessUnitId: app.businessUnitId || bId };
    
    if (gcalToken) {
      try {
        const eventId = await createGoogleCalendarEvent(gcalToken, newApp);
        if (eventId) {
          newApp.googleEventId = eventId;
        }
      } catch (err) {
        console.error("Error creating Google Calendar event:", err);
      }
    }
    saveAppointments([newApp, ...appointments]);

    // Send push/in-app notification for new appointment
    const settings = getNotificationSettings();
    if (settings.newAppointments) {
      const clientName = clients.find(c => c.id === newApp.clientId)?.name || newApp.clientName || 'Cliente';
      const formattedDate = newApp.date.split('-').reverse().join('/');
      triggerNotification(
        "Novo Agendamento Marcado",
        `Agendamento para ${clientName} no dia ${formattedDate} às ${newApp.time} foi registrado com sucesso.`,
        'appointment'
      );
    }
  };
  const handleUpdateAppointment = async (app: Appointment) => {
    let updatedApp = { ...app };
    if (gcalToken) {
      try {
        if (app.googleEventId) {
          if (app.status === 'Cancelado') {
            await deleteGoogleCalendarEvent(gcalToken, app.googleEventId);
          } else {
            const ok = await updateGoogleCalendarEvent(gcalToken, app);
            if (!ok) {
              const eventId = await createGoogleCalendarEvent(gcalToken, app);
              if (eventId) {
                updatedApp.googleEventId = eventId;
              }
            }
          }
        } else {
          if (app.status !== 'Cancelado') {
            const eventId = await createGoogleCalendarEvent(gcalToken, app);
            if (eventId) {
              updatedApp.googleEventId = eventId;
            }
          }
        }
      } catch (err) {
        console.error("Error updating Google Calendar event:", err);
      }
    }
    saveAppointments(appointments.map(a => a.id === app.id ? updatedApp : a));
  };
  const handleDeleteAppointment = async (id: string) => {
    const matched = appointments.find(a => a.id === id);
    if (matched && matched.googleEventId && gcalToken) {
      try {
        await deleteGoogleCalendarEvent(gcalToken, matched.googleEventId);
      } catch (err) {
        console.error("Error deleting Google Calendar event:", err);
      }
    }
    saveAppointments(appointments.filter(a => a.id !== id));
  };

  // Google Calendar Callbacks
  const handleConnectGcal = async () => {
    try {
      const result = await googleSignIn();
      if (result) {
        setGcalUser(result.user);
        setGcalToken(result.accessToken);
        const todayStr = new Date().toISOString().split('T')[0];
        setReferenceDate(todayStr);
        localStorage.setItem('lifeos_reference_date', todayStr);
      }
    } catch (err) {
      console.error("Failed to login to Google:", err);
    }
  };
  const handleDisconnectGcal = async () => {
    try {
      await logout();
      setGcalUser(null);
      setGcalToken(null);
    } catch (err) {
      console.error("Failed to logout from Google:", err);
    }
  };
  const handleImportAppointments = (imported: Appointment[]) => {
    if (imported.length === 0) return;
    saveAppointments([...imported, ...appointments]);
  };

  // Orders of Service (OS)
  const handleAddOrder = (order: OrderOfService) => {
    const bId = selectedBusinessUnitId === 'all' ? 'bu1' : selectedBusinessUnitId;
    saveOrders([{ ...order, businessUnitId: order.businessUnitId || bId }, ...orders]);
  };
  const handleUpdateOrder = (order: OrderOfService) => {
    saveOrders(orders.map(o => o.id === order.id ? order : o));

    // Se a ordem foi concluída e tem equipamento vinculado, atualiza a data do aparelho!
    if (order.status === 'Concluído' && order.equipmentId) {
      const eq = equipments.find(e => e.id === order.equipmentId);
      if (eq) {
        // Usa a data atual ou a data da OS
        const todayStr = new Date().toISOString().split('T')[0];
        const lastM = order.dateCreated || todayStr;
        const nextMDate = new Date(lastM + 'T00:00:00');
        nextMDate.setMonth(nextMDate.getMonth() + 6);
        const nextM = nextMDate.toISOString().split('T')[0];

        const updatedEq = {
          ...eq,
          lastMaintenance: lastM,
          nextMaintenance: nextM
        };
        saveEquipments(equipments.map(e => e.id === eq.id ? updatedEq : e));
      }
    }
  };
  const handleDeleteOrder = (id: string) => {
    saveOrders(orders.filter(o => o.id !== id));
  };

  // Finances
  const handleAddFinance = (record: FinancialRecord) => {
    const bId = selectedBusinessUnitId === 'all' ? 'bu1' : selectedBusinessUnitId;
    saveFinances([{ ...record, businessUnitId: record.businessUnitId || bId }, ...finances]);
  };
  const handleDeleteFinance = (id: string) => {
    saveFinances(finances.filter(f => f.id !== id));
  };

  // Helper auto-triggered from OS Completion
  const handleAddFinanceReceipt = (amount: number, description: string, date: string, bUnitId?: string) => {
    const bId = bUnitId || (selectedBusinessUnitId === 'all' ? 'bu1' : selectedBusinessUnitId);
    const newRec: FinancialRecord = {
      id: `fin-${Date.now()}`,
      type: 'receita',
      amount,
      date,
      description,
      category: 'Outros',
      businessUnitId: bId
    };
    handleAddFinance(newRec);
  };

  // Mobile navigation trigger
  const navigateToTab = (tab: TabId) => {
    setActiveTab(tab);
    setIsSidebarOpen(false);
  };

  const menuItems: Array<{ id: TabId; label: string; icon: any; highlight?: boolean }> = [
    { id: 'dashboard', label: 'Painel Geral', icon: LayoutDashboard },
    { id: 'intelligence', label: 'Assistente de IA', icon: Sparkles, highlight: true },
    { id: 'clients', label: 'Clientes', icon: Users },
    { id: 'equipments', label: 'Equipamentos', icon: Wrench },
    { id: 'agenda', label: 'Agenda Diária', icon: Calendar },
    { id: 'os', label: 'Ordens de Serviço', icon: FileText },
    { id: 'finance', label: 'Fluxo de Caixa', icon: DollarSign },
    { id: 'reports', label: 'Relatórios Gerenciais', icon: BarChart3 },
    { id: 'marketing', label: 'Campanhas & Alertas', icon: Megaphone },
    { id: 'settings', label: 'Configurações', icon: SettingsIcon },
  ];

  // If we detect the checkout deep link, isolate the client page completely!
  if (checkoutOSNum) {
    return (
      <CheckoutSimulator 
        osNumber={checkoutOSNum} 
        onPaymentSuccess={() => {
          console.log("Online payment confirmed on checkout page!");
        }}
      />
    );
  }

  const filteredClients = selectedBusinessUnitId === 'all'
    ? clients
    : clients.filter(c => c.businessUnitId === selectedBusinessUnitId);

  const filteredEquipments = selectedBusinessUnitId === 'all'
    ? equipments
    : equipments.filter(e => e.businessUnitId === selectedBusinessUnitId);

  const filteredAppointments = selectedBusinessUnitId === 'all'
    ? appointments
    : appointments.filter(a => a.businessUnitId === selectedBusinessUnitId);

  const filteredOrders = selectedBusinessUnitId === 'all'
    ? orders
    : orders.filter(o => o.businessUnitId === selectedBusinessUnitId);

  const filteredFinances = selectedBusinessUnitId === 'all'
    ? finances
    : finances.filter(f => f.businessUnitId === selectedBusinessUnitId);

  const profileNameAbbr = profile.name ? profile.name.charAt(0).toUpperCase() : 'W';
  const profileFirstName = profile.name ? profile.name.split(' ')[0] : 'Wagner';

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col md:flex-row font-sans text-slate-200">
      {/* Mobile Header Top Panel - hidden on print */}
      <div className="md:hidden bg-slate-900 border-b border-slate-800 text-white p-4 flex items-center justify-between shadow-sm no-print">
        <div className="flex items-center gap-2">
          <div className="bg-amber-500 p-2 rounded-xl">
            <Sparkles className="w-4 h-4 text-slate-950" />
          </div>
          <div>
            <h1 className="font-extrabold text-sm tracking-wide leading-none text-amber-500">LifeOS Pro</h1>
            <span className="text-[9px] text-slate-400 font-medium">Assistente de {profileFirstName}</span>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              const todayStr = new Date().toISOString().split('T')[0];
              setReferenceDate(todayStr);
              localStorage.setItem('lifeos_reference_date', todayStr);
              alert(`Data do aplicativo sincronizada para hoje: ${todayStr.split('-').reverse().join('/')}`);
            }}
            className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-750 border border-slate-700/80 px-2 py-1 rounded-lg text-[9px] font-bold text-slate-200 transition-all"
            title="Sincronizar data do aplicativo"
          >
            <Calendar className="w-3 h-3 text-amber-500 shrink-0" />
            <span>{referenceDate.split('-').reverse().join('/')}</span>
            <RefreshCw className="w-2.5 h-2.5 text-slate-400 shrink-0" />
          </button>
          
          <button 
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="p-1.5 bg-slate-800 rounded-lg text-slate-300 pointer-events-auto"
          >
            {isSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Sidebar Nav Drawer - hidden on print */}
      <aside className={`fixed md:sticky top-0 left-0 h-full w-64 bg-slate-900 border-r border-slate-850 text-slate-300 z-40 transition-transform duration-200 shrink-0 flex flex-col justify-between no-print ${
        isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
      }`}>
        <div className="p-5 flex-1 flex flex-col space-y-6">
          {/* Logo Brand Brand */}
          <div className="hidden md:flex items-center gap-2.5">
            <div className="bg-amber-500 p-2 rounded-xl">
              <Sparkles className="w-5 h-5 text-slate-950 animate-pulse" />
            </div>
            <div>
              <h1 className="font-extrabold text-amber-500 text-base tracking-wide leading-none">LifeOS Pro</h1>
              <span className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold mt-1 inline-block">Assistente Inteligente</span>
            </div>
          </div>

          {/* Sincronização de Data Widget */}
          <div className="hidden md:block bg-slate-950/65 border border-slate-800/80 rounded-2xl p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Sincronização</span>
              <span className={`text-[8px] px-2 py-0.5 rounded-full font-bold tracking-wide uppercase ${
                referenceDate !== '2026-06-14' 
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                  : 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
              }`}>
                {referenceDate !== '2026-06-14' ? 'Tempo Real' : 'Simulado'}
              </span>
            </div>
            
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="text-xs font-semibold text-slate-200 truncate">
                  {referenceDate.split('-').reverse().join('/')}
                </span>
              </div>
              
              <button
                onClick={() => {
                  const todayStr = new Date().toISOString().split('T')[0];
                  setReferenceDate(todayStr);
                  localStorage.setItem('lifeos_reference_date', todayStr);
                  alert(`Data do aplicativo sincronizada para hoje: ${todayStr.split('-').reverse().join('/')}`);
                }}
                title="Sincronizar data com Google/Tempo Real"
                className="p-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg transition-all"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isSelected = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => navigateToTab(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isSelected 
                      ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20 shadow-[0_0_15px_rgba(245,158,11,0.05)]' 
                      : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className={`w-4 h-4 shrink-0 ${
                      isSelected ? 'text-amber-500' : 'text-slate-400'
                    }`} />
                    <span>{item.label}</span>
                  </div>
                  {item.highlight && (
                    <span className="text-[9px] bg-amber-500 text-slate-950 rounded-full px-2 py-0.5 animate-pulse font-bold tracking-wider">IA</span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* User Account / System context status footnote */}
        <div 
          onClick={() => navigateToTab('settings')}
          className="p-4 border-t border-slate-800 bg-slate-950 flex items-center justify-between text-[11px] text-slate-400 hover:bg-slate-900 transition-all cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center font-extrabold text-amber-500">{profileNameAbbr}</div>
            <div>
              <p className="font-semibold text-slate-300 leading-none">{profile.name || 'Wagner'}</p>
              <p className="text-[9px] text-slate-500 mt-0.5">Gestor Premium</p>
            </div>
          </div>
          <div className="p-1 px-2 border border-emerald-500/20 rounded-md text-[9px] font-mono leading-none text-emerald-500 bg-emerald-500/5">
            ATIVO
          </div>
        </div>
      </aside>

      {/* Backdrop overlay for mobile sidebar drawer */}
      {isSidebarOpen && (
        <div 
          onClick={() => setIsSidebarOpen(false)}
          className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs z-30 md:hidden no-print" 
        />
      )}

      {/* Primary Main workspace panel viewport */}
      <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-7xl mx-auto w-full transition-all print-card">
        {activeTab === 'dashboard' && (
          <DashboardView 
            clients={filteredClients}
            equipments={filteredEquipments}
            appointments={filteredAppointments}
            orders={filteredOrders}
            finances={filteredFinances}
            inventory={inventory}
            onNavigateToTab={navigateToTab}
            businessUnits={businessUnits}
            selectedBusinessUnitId={selectedBusinessUnitId}
            onSelectBusinessUnit={handleSelectBusinessUnit}
            referenceDate={referenceDate}
          />
        )}

        {activeTab === 'intelligence' && (
          <IntelligenceView 
            clients={clients}
            equipments={equipments}
            appointments={appointments}
            orders={orders}
            finances={finances}
            businessUnits={businessUnits}
            onAddOrder={handleAddOrder}
            onAddFinanceReceipt={handleAddFinanceReceipt}
            profile={profile}
            referenceDate={referenceDate}
          />
        )}

        {activeTab === 'clients' && (
          <ClientsView 
            clients={filteredClients}
            equipments={filteredEquipments}
            orders={filteredOrders}
            onAddClient={handleAddClient}
            onUpdateClient={handleUpdateClient}
            onDeleteClient={handleDeleteClient}
          />
        )}

        {activeTab === 'equipments' && (
          <EquipmentsView 
            equipments={filteredEquipments}
            clients={filteredClients}
            onAddEquipment={handleAddEquipment}
            onUpdateEquipment={handleUpdateEquipment}
            onDeleteEquipment={handleDeleteEquipment}
            onNavigateToTab={navigateToTab}
            onAddAppointment={handleAddAppointment}
            referenceDate={referenceDate}
          />
        )}

        {activeTab === 'agenda' && (
          <AppointmentsView 
            appointments={filteredAppointments}
            clients={filteredClients}
            onAddAppointment={handleAddAppointment}
            onUpdateAppointment={handleUpdateAppointment}
            onDeleteAppointment={handleDeleteAppointment}
            gcalUser={gcalUser}
            gcalToken={gcalToken}
            onConnectGcal={handleConnectGcal}
            onDisconnectGcal={handleDisconnectGcal}
            onImportAppointments={handleImportAppointments}
            referenceDate={referenceDate}
          />
        )}

        {activeTab === 'os' && (
          <OSView 
            orders={filteredOrders}
            clients={filteredClients}
            equipments={filteredEquipments}
            onAddOrder={handleAddOrder}
            onUpdateOrder={handleUpdateOrder}
            onDeleteOrder={handleDeleteOrder}
            onAddFinanceReceipt={handleAddFinanceReceipt}
            profile={profile}
            businessUnits={businessUnits}
            referenceDate={referenceDate}
          />
        )}

        {activeTab === 'finance' && (
          <FinancialView 
            finances={filteredFinances}
            onAddFinance={handleAddFinance}
            onDeleteFinance={handleDeleteFinance}
            referenceDate={referenceDate}
          />
        )}

        {activeTab === 'reports' && (
          <ReportsView 
            clients={clients}
            equipments={equipments}
            orders={orders}
            finances={finances}
            businessUnits={businessUnits}
            selectedBusinessUnitId={selectedBusinessUnitId}
            onSelectBusinessUnit={handleSelectBusinessUnit}
            referenceDate={referenceDate}
          />
        )}

        {activeTab === 'marketing' && (
          <MarketingAndAlerts 
            clients={filteredClients}
            equipments={filteredEquipments}
            orders={filteredOrders}
            finances={filteredFinances}
            referenceDate={referenceDate}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView 
            profile={profile}
            onSaveProfile={saveProfile}
            businessUnits={businessUnits}
            onAddBusinessUnit={handleAddBusinessUnit}
            onUpdateBusinessUnit={handleUpdateBusinessUnit}
            onDeleteBusinessUnit={handleDeleteBusinessUnit}
            inventory={inventory}
            onAddInventoryItem={handleAddInventoryItem}
            onUpdateInventoryItem={handleUpdateInventoryItem}
            onDeleteInventoryItem={handleDeleteInventoryItem}
          />
        )}
      </main>

      {/* Global Floating Action Button (FAB) and Expandable Menu */}
      <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-3 no-print">
        {/* Backdrop overlay for FAB menu when open */}
        {isFabOpen && (
          <div 
            onClick={() => setIsFabOpen(false)}
            className="fixed inset-0 bg-slate-950/20 backdrop-blur-xs z-30"
          />
        )}

        {/* Action Menu Options */}
        {isFabOpen && (
          <div className="flex flex-col items-end gap-2.5 z-40 animate-in slide-in-from-bottom duration-200">
            {/* Option 1: Novo Cliente */}
            <div className="flex items-center gap-2 group">
              <span className="bg-slate-900 border border-slate-850 px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-300 shadow-md group-hover:text-amber-400 group-hover:border-amber-500/30 transition-all">
                Novo Cliente
              </span>
              <button
                onClick={() => {
                  setQuickCreateTab('client');
                  setIsQuickCreateOpen(true);
                  setIsFabOpen(false);
                }}
                className="w-11 h-11 bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-amber-500 text-amber-500 hover:text-amber-400 rounded-full flex items-center justify-center shadow-lg transition duration-200 cursor-pointer"
                title="Cadastrar Novo Cliente"
              >
                <UserPlus className="w-4 h-4" />
              </button>
            </div>

            {/* Option 2: Nova OS */}
            <div className="flex items-center gap-2 group">
              <span className="bg-slate-900 border border-slate-850 px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-300 shadow-md group-hover:text-amber-400 group-hover:border-amber-500/30 transition-all">
                Nova Ordem de Serviço
              </span>
              <button
                onClick={() => {
                  setQuickCreateTab('os');
                  setIsQuickCreateOpen(true);
                  setIsFabOpen(false);
                }}
                className="w-11 h-11 bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-amber-500 text-amber-500 hover:text-amber-400 rounded-full flex items-center justify-center shadow-lg transition duration-200 cursor-pointer"
                title="Criar Nova OS"
              >
                <FileText className="w-4 h-4" />
              </button>
            </div>

            {/* Option 3: Novo Agendamento */}
            <div className="flex items-center gap-2 group">
              <span className="bg-slate-900 border border-slate-850 px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-300 shadow-md group-hover:text-amber-400 group-hover:border-amber-500/30 transition-all">
                Novo Agendamento
              </span>
              <button
                onClick={() => {
                  setQuickCreateTab('appointment');
                  setIsQuickCreateOpen(true);
                  setIsFabOpen(false);
                }}
                className="w-11 h-11 bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-amber-500 text-amber-500 hover:text-amber-400 rounded-full flex items-center justify-center shadow-lg transition duration-200 cursor-pointer"
                title="Novo Agendamento"
              >
                <Calendar className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Primary Main Toggle Button */}
        <button
          onClick={() => setIsFabOpen(!isFabOpen)}
          className={`w-14 h-14 rounded-full flex items-center justify-center shadow-2xl transition duration-300 transform hover:scale-105 cursor-pointer z-40 border ${
            isFabOpen 
              ? 'bg-slate-900 hover:bg-slate-850 border-slate-800 text-amber-500 hover:text-amber-400 rotate-45' 
              : 'bg-amber-500 hover:bg-amber-400 border-amber-600 text-slate-950 rotate-0'
          }`}
          title="Menu de Criação Rápida"
        >
          <Plus className="w-6 h-6 stroke-[2.5]" />
        </button>
      </div>

      {/* Global Quick Create Modal */}
      <QuickCreateModal
        isOpen={isQuickCreateOpen}
        onClose={() => setIsQuickCreateOpen(false)}
        initialTab={quickCreateTab}
        clients={clients}
        equipments={equipments}
        businessUnits={businessUnits}
        selectedBusinessUnitId={selectedBusinessUnitId}
        onAddClient={handleAddClient}
        onAddOrder={handleAddOrder}
        onAddAppointment={handleAddAppointment}
        referenceDate={referenceDate}
      />

      {/* Floating Notifications Toasts */}
      <div className="fixed top-6 right-6 z-50 flex flex-col gap-3 max-w-sm w-full pointer-events-none no-print">
        {activeToasts.map(toast => (
          <div
            key={toast.id}
            className="pointer-events-auto bg-slate-900 border border-slate-800 text-white rounded-2xl p-4 shadow-2xl flex items-start gap-3 relative overflow-hidden animate-in slide-in-from-right duration-300"
          >
            <div className={`absolute top-0 left-0 w-1.5 h-full ${
              toast.type === 'appointment' ? 'bg-amber-500' :
              toast.type === 'maintenance' ? 'bg-rose-500' : 'bg-emerald-500'
            }`}></div>
            <div className={`p-2 rounded-xl shrink-0 ${
              toast.type === 'appointment' ? 'bg-amber-500/10 text-amber-500' :
              toast.type === 'maintenance' ? 'bg-rose-500/10 text-rose-500' : 'bg-emerald-500/10 text-emerald-500'
            }`}>
              <Bell className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="font-extrabold text-xs sm:text-sm text-slate-100">{toast.title}</h4>
              <p className="text-[11px] text-slate-400 mt-1 leading-relaxed font-sans">{toast.body}</p>
            </div>
            <button
              onClick={() => setActiveToasts(prev => prev.filter(t => t.id !== toast.id))}
              className="text-slate-500 hover:text-white transition cursor-pointer self-start p-0.5 rounded-md hover:bg-slate-800"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export type ClientCategory = 'Residencial' | 'Comercial' | 'Industrial';

export interface BusinessUnit {
  id: string;
  name: string;      // e.g. "São Paulo - Matriz"
  cnpj: string;      // CNPJ or CPF of the branch
  address: string;   // Address of this branch
  phone: string;     // Contact phone
  email: string;     // Email
  isActive: boolean;
  accentColor?: string; // Tailwind color name like 'amber', 'emerald', 'blue'
}

export interface Client {
  id: string;
  businessUnitId?: string; // Optional reference to the branch/filial
  name: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  cpfCnpj: string;
  dateAdded: string; // ISO String or YYYY-MM-DD
  category: ClientCategory;
  notes: string;
}

export interface Equipment {
  id: string;
  businessUnitId?: string;
  clientId: string;
  clientName?: string; // Cache client name for easier displays
  type: string; // e.g. "Ar-condicionado Split", "Refrigerador", "Chuveiro"
  brand: string; // e.g. "LG", "Samsung", "Brastemp"
  btus?: string; // e.g. "12.000 BTUs", "9.000 BTUs" - optional for general
  installDate: string;
  lastMaintenance: string;
  nextMaintenance: string;
  warranty: string; // e.g. "12 meses" or YYYY-MM-DD
  serialNumber: string;
}

export type AppointmentStatus = 'Agendado' | 'Em andamento' | 'Concluído' | 'Cancelado';

export interface Appointment {
  id: string;
  businessUnitId?: string;
  clientId: string;
  clientName?: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  local: string;
  description: string;
  valueEstimated: number;
  status: AppointmentStatus;
  googleEventId?: string;
}

export type OSStatus = 'Aberto' | 'Em andamento' | 'Concluído' | 'Cancelado';

export interface OSMaterial {
  id: string;
  name: string;
  quantity: number;
  price: number;
}

export interface OrderOfService {
  id: string;
  businessUnitId?: string;
  osNumber: string;
  clientId: string;
  clientName?: string;
  equipmentId?: string;
  equipmentDetail?: string;
  service: string;
  materials: OSMaterial[];
  totalValue: number;
  signaturePic?: string; // Base64 data URL
  photos?: string[]; // Base64 data URL strings for budget/repair photos
  status: OSStatus;
  dateCreated: string; // YYYY-MM-DD
  warrantyMonths?: number;
  paymentStatus?: 'Pendente' | 'Pago' | 'Cancelado';
  paymentLink?: string;
  paymentGateway?: 'stripe' | 'pagseguro' | 'mercadopago';
  paymentMethod?: 'pix' | 'card' | 'boleto';
  paymentDate?: string;
}

export type FinanceType = 'receita' | 'despesa';
export type FinanceCategory = 'Combustível' | 'Peças' | 'Ferramentas' | 'Marketing' | 'Salários' | 'Impostos' | 'Outros';

export interface FinancialRecord {
  id: string;
  businessUnitId?: string;
  type: FinanceType;
  amount: number;
  date: string; // YYYY-MM-DD
  description: string;
  category: FinanceCategory;
}

export type ChatRole = 'user' | 'assistant' | 'system';

export interface Message {
  id: string;
  role: ChatRole;
  content: string;
  timestamp: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  quantity: number;
  minQuantity: number;
  unit: string; // e.g. "un", "kg", "m", "litros"
  price: number;
  category?: string;
  businessUnitId?: string; // Optional reference to business unit
}


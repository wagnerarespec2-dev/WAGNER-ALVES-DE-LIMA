import { Client, Equipment, Appointment, OrderOfService, FinancialRecord, BusinessUnit, InventoryItem } from '../types';

export const INITIAL_BUSINESS_UNITS: BusinessUnit[] = [
  {
    id: 'bu1',
    name: 'Assistência Wagner - Matriz SP',
    cnpj: '14.233.155/0001-90',
    address: 'Av. Paulista, 1000 - São Paulo, SP',
    phone: '(11) 98765-4321',
    email: 'wagner.arespec2@gmail.com',
    isActive: true,
    accentColor: 'amber'
  },
  {
    id: 'bu2',
    name: 'Assistência Wagner - Filial Campinas',
    cnpj: '14.233.155/0002-85',
    address: 'Av. Anchieta, 450 - Centro, Campinas, SP',
    phone: '(19) 97654-3210',
    email: 'campinas.wagner@gmail.com',
    isActive: true,
    accentColor: 'blue'
  }
];

export const INITIAL_CLIENTS: Client[] = [
  {
    id: 'c1',
    businessUnitId: 'bu1',
    name: 'João Silva',
    phone: '(11) 98765-4321',
    whatsapp: '5511987654321',
    email: 'joao.silva@gmail.com',
    address: 'Rua das Flores, 123, Apto 42 - Jardim Paulista, São Paulo - SP',
    cpfCnpj: '123.456.789-00',
    dateAdded: '2025-11-10',
    category: 'Residencial',
    notes: 'Cliente antigo, costuma pagar em dia e prefere atendimento no período da tarde.'
  },
  {
    id: 'c2',
    businessUnitId: 'bu1',
    name: 'Maria Oliveira - Padaria Bella Vista',
    phone: '(11) 97777-8888',
    whatsapp: '5511977778888',
    email: 'maria.bellavista@gmail.com',
    address: 'Av. Paulista, 1500 - Bela Vista, São Paulo - SP',
    cpfCnpj: '12.345.678/0001-99',
    dateAdded: '2025-12-15',
    category: 'Comercial',
    notes: 'Possui 3 expositores refrigerados e 2 ar-condicionados cassete. Manutenções mensais prioritárias.'
  },
  {
    id: 'c3',
    businessUnitId: 'bu2',
    name: 'Metalúrgica Alpha S/A',
    phone: '(19) 3333-4444',
    whatsapp: '551933334444',
    email: 'manutencao@metalalpha.com.br',
    address: 'Via Industrial, 5000 - Distrito Industrial, Campinas - SP',
    cpfCnpj: '98.765.432/0001-00',
    dateAdded: '2026-01-20',
    category: 'Industrial',
    notes: 'Precisa de agendamento prévio com o departamento de segurança do trabalho para acesso.'
  }
];

export const INITIAL_EQUIPMENTS: Equipment[] = [
  {
    id: 'e1',
    businessUnitId: 'bu1',
    clientId: 'c1',
    clientName: 'João Silva',
    type: 'Ar-condicionado Split Wall',
    brand: 'LG',
    btus: '12.000 BTUs',
    installDate: '2024-06-10',
    lastMaintenance: '2025-11-20',
    nextMaintenance: '2026-05-20',
    warranty: '2025-06-10',
    serialNumber: 'LG-SPLIT-99283-A'
  },
  {
    id: 'e2',
    businessUnitId: 'bu1',
    clientId: 'c2',
    clientName: 'Maria Oliveira - Padaria Bella Vista',
    type: 'Ar-condicionado Cassete',
    brand: 'Carrier',
    btus: '36.000 BTUs',
    installDate: '2025-01-05',
    lastMaintenance: '2026-05-15',
    nextMaintenance: '2026-08-15',
    warranty: '2026-01-05',
    serialNumber: 'CAR-CASS-33190-X'
  },
  {
    id: 'e3',
    businessUnitId: 'bu1',
    clientId: 'c2',
    clientName: 'Maria Oliveira - Padaria Bella Vista',
    type: 'Câmara Fria de Laticínios',
    brand: 'Elgin',
    btus: '2 HP - Trifásica',
    installDate: '2025-02-14',
    lastMaintenance: '2026-04-10',
    nextMaintenance: '2026-07-10',
    warranty: '2026-02-14',
    serialNumber: 'ELG-CAM-887711'
  },
  {
    id: 'e4',
    businessUnitId: 'bu2',
    clientId: 'c3',
    clientName: 'Metalúrgica Alpha S/A',
    type: 'Chiller de Água Industrial',
    brand: 'Hitachi',
    btus: '15 TR',
    installDate: '2025-05-20',
    lastMaintenance: '2025-11-20',
    nextMaintenance: '2026-05-20',
    warranty: '2026-05-20',
    serialNumber: 'HIT-CHILLER-771B'
  }
];

export const INITIAL_APPOINTMENTS: Appointment[] = [
  {
    id: 'a1',
    businessUnitId: 'bu1',
    clientId: 'c1',
    clientName: 'João Silva',
    date: '2026-06-14',
    time: '14:30',
    local: 'Rua das Flores, 123, Apto 42 - Jardim Paulista',
    description: 'Manutenção preventiva geral e higienização do filtro do ar Split LG.',
    valueEstimated: 250.00,
    status: 'Agendado'
  },
  {
    id: 'a2',
    businessUnitId: 'bu1',
    clientId: 'c2',
    clientName: 'Maria Oliveira - Padaria Bella Vista',
    date: '2026-06-14',
    time: '08:30',
    local: 'Av. Paulista, 1500 - Bela Vista',
    description: 'Diagnóstico de vazamento na câmara fria de laticínios.',
    valueEstimated: 450.00,
    status: 'Em andamento'
  },
  {
    id: 'a3',
    businessUnitId: 'bu2',
    clientId: 'c3',
    clientName: 'Metalúrgica Alpha S/A',
    date: '2026-06-15',
    time: '10:00',
    local: 'Via Industrial, 5000 - Distrito Industrial',
    description: 'Análise de chiller industrial de água gelada.',
    valueEstimated: 1200.00,
    status: 'Agendado'
  }
];

export const INITIAL_ORDERS: OrderOfService[] = [
  {
    id: 'os1',
    businessUnitId: 'bu1',
    osNumber: 'OS-1001',
    clientId: 'c1',
    clientName: 'João Silva',
    equipmentId: 'e1',
    equipmentDetail: 'LG Split Wall - 12.000 BTUs',
    service: 'Instalação de suporte anti-vibração e reposição de carga de refrigerante R410A.',
    materials: [
      { id: 'm1', name: 'Suporte metálico reforçado', quantity: 1, price: 80.00 },
      { id: 'm2', name: 'Gás refrigerante R410A (kg)', quantity: 0.8, price: 100.00 },
      { id: 'm3', name: 'Fita Isolante Térmica', quantity: 2, price: 15.00 }
    ],
    totalValue: 350.00,
    status: 'Concluído',
    dateCreated: '2025-11-20',
    warrantyMonths: 12
  },
  {
    id: 'os2',
    businessUnitId: 'bu1',
    osNumber: 'OS-1002',
    clientId: 'c2',
    clientName: 'Maria Oliveira - Padaria Bella Vista',
    equipmentId: 'e3',
    equipmentDetail: 'Câmara Fria Elgin',
    service: 'Substituição de pressostato de alta e limpeza química do condensador a ar.',
    materials: [
      { id: 'm4', name: 'Pressostato Elgin', quantity: 1, price: 210.00 },
      { id: 'm5', name: 'Detergente químico biodegradável 5L', quantity: 1, price: 90.05 }
    ],
    totalValue: 750.00,
    status: 'Em andamento',
    dateCreated: '2026-06-10',
    warrantyMonths: 6
  },
  {
    id: 'os3',
    businessUnitId: 'bu2',
    osNumber: 'OS-1003',
    clientId: 'c3',
    clientName: 'Metalúrgica Alpha S/A',
    equipmentId: 'e4',
    equipmentDetail: 'Chiller Hitachi - 15 TR',
    service: 'Revisão técnica de compressores de pistão e balanceamento de pressões mecânicas.',
    materials: [
      { id: 'm6', name: 'Válvula de expansão termostática', quantity: 1, price: 420.00 },
      { id: 'm7', name: 'Óleo lubrificante poliéster (L)', quantity: 2, price: 110.00 }
    ],
    totalValue: 1840.00,
    status: 'Aberto',
    dateCreated: '2026-06-13',
    warrantyMonths: 12
  }
];

export const INITIAL_FINANCES: FinancialRecord[] = [
  // Receitas (Revenues)
  {
    id: 'f1',
    businessUnitId: 'bu1',
    type: 'receita',
    amount: 350.00,
    date: '2026-06-10',
    description: 'Serviço executado na OS-1001 - João Silva',
    category: 'Outros'
  },
  {
    id: 'f2',
    businessUnitId: 'bu1',
    type: 'receita',
    amount: 450.00,
    date: '2026-06-11',
    description: 'Visita técnica de orçamento na Padaria Bella Vista (Maria Oliveira)',
    category: 'Outros'
  },
  {
    id: 'f3',
    businessUnitId: 'bu2',
    type: 'receita',
    amount: 1840.00,
    date: '2026-06-12',
    description: 'Reparo elétrico e mecânico preventiva no Chiller Alpha S/A',
    category: 'Outros'
  },
  // Despesas (Expenses)
  {
    id: 'f4',
    businessUnitId: 'bu1',
    type: 'despesa',
    amount: 180.00,
    date: '2026-06-11',
    description: 'Abastecimento carro de serviço (Gasolina) - Matriz SP',
    category: 'Combustível'
  },
  {
    id: 'f5',
    businessUnitId: 'bu1',
    type: 'despesa',
    amount: 320.00,
    date: '2026-06-12',
    description: 'Compra de Pressostato Elgin e Gás R410A de reposição',
    category: 'Peças'
  },
  {
    id: 'f6',
    businessUnitId: 'bu1',
    type: 'despesa',
    amount: 150.00,
    date: '2026-06-13',
    description: 'Anúncios no Instagram/Google Ads locais para serviços SP',
    category: 'Marketing'
  },
  {
    id: 'f7',
    businessUnitId: 'bu1',
    type: 'despesa',
    amount: 45.00,
    date: '2026-06-13',
    description: 'Compra de parafusos, buchas e broca 8mm de concreto',
    category: 'Ferramentas'
  },
  {
    id: 'f8',
    businessUnitId: 'bu2',
    type: 'despesa',
    amount: 130.00,
    date: '2026-06-13',
    description: 'Combustível veículo operacional - Regional Campinas',
    category: 'Combustível'
  }
];

export const INITIAL_INVENTORY: InventoryItem[] = [
  {
    id: 'inv-1',
    name: 'Gás Refrigerante R410A',
    quantity: 3,
    minQuantity: 5,
    unit: 'kg',
    price: 95.00,
    category: 'Gases',
    businessUnitId: 'bu1'
  },
  {
    id: 'inv-2',
    name: 'Capacitor de Partida 35uF 450VAC',
    quantity: 8,
    minQuantity: 4,
    unit: 'un',
    price: 25.00,
    category: 'Capacitadores',
    businessUnitId: 'bu1'
  },
  {
    id: 'inv-3',
    name: 'Placa Controladora Universal',
    quantity: 1,
    minQuantity: 3,
    unit: 'un',
    price: 135.00,
    category: 'Eletrônicos',
    businessUnitId: 'bu1'
  },
  {
    id: 'inv-4',
    name: 'Cabo PP 3x2.5mm Flexível',
    quantity: 15,
    minQuantity: 25,
    unit: 'm',
    price: 7.50,
    category: 'Elétrica',
    businessUnitId: 'bu1'
  },
  {
    id: 'inv-5',
    name: 'Contatora Triplo 32A 220V',
    quantity: 2,
    minQuantity: 4,
    unit: 'un',
    price: 68.00,
    category: 'Elétrica',
    businessUnitId: 'bu1'
  },
  {
    id: 'inv-6',
    name: 'Suporte de Parede Split 9k-12k BTUs',
    quantity: 6,
    minQuantity: 5,
    unit: 'un',
    price: 45.00,
    category: 'Instalação',
    businessUnitId: 'bu1'
  },
  {
    id: 'inv-7',
    name: 'Isolante Térmico Blindado 1/4',
    quantity: 4,
    minQuantity: 10,
    unit: 'un',
    price: 12.00,
    category: 'Isolamento',
    businessUnitId: 'bu2'
  }
];


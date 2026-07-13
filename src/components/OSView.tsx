import React, { useState, useRef } from 'react';
import { 
  FileText, 
  Search, 
  Plus, 
  Printer, 
  Share2, 
  X, 
  PlusCircle, 
  Trash2, 
  User, 
  Tag, 
  Package, 
  Check, 
  Send,
  Mic,
  MicOff,
  Sparkles,
  AlertCircle,
  Camera,
  Image
} from 'lucide-react';
import { Client, Equipment, OrderOfService, OSMaterial, OSStatus, BusinessUnit } from '../types';

interface OSViewProps {
  orders: OrderOfService[];
  clients: Client[];
  equipments: Equipment[];
  onAddOrder: (order: OrderOfService) => void;
  onUpdateOrder: (order: OrderOfService) => void;
  onDeleteOrder: (id: string) => void;
  onAddFinanceReceipt: (amount: number, description: string, date: string, bUnitId?: string) => void;
  profile?: any;
  businessUnits?: BusinessUnit[];
  referenceDate?: string;
}

export default function OSView({
  orders,
  clients,
  equipments,
  onAddOrder,
  onUpdateOrder,
  onDeleteOrder,
  onAddFinanceReceipt,
  profile,
  businessUnits = [],
  referenceDate
}: OSViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<OSStatus | 'All'>('All');
  const [viewingOS, setViewingOS] = useState<OrderOfService | null>(null);

  // New OS Form Fields
  const [formClientId, setFormClientId] = useState('');
  const [formEquipmentId, setFormEquipmentId] = useState('');
  const [formService, setFormService] = useState('');
  const [formMaterials, setFormMaterials] = useState<OSMaterial[]>([]);
  const [formWarrantyMonths, setFormWarrantyMonths] = useState(12);
  const [formLaborValue, setFormLaborValue] = useState<number>(180);
  const [formPhotos, setFormPhotos] = useState<string[]>([]);

  // Sub Form for single Material Addition
  const [matName, setMatName] = useState('');
  const [matQty, setMatQty] = useState('1');
  const [matPrice, setMatPrice] = useState('0.00');

  // Canvas Signature state
  const sigCanvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [signaturePic, setSignaturePic] = useState<string>('');

  // Voice Data Entry States
  const [isListening, setIsListening] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [voiceNotification, setVoiceNotification] = useState('');
  const recognitionRef = useRef<any>(null);

  // Helper parser: values/prices in speech text (Portuguese)
  const parseValueFromText = (text: string): number | null => {
    const clean = text.toLowerCase()
      .replace(/r\$\s?/g, '')
      .replace(/[\.,]00/g, '')
      .trim();

    // 1. Try to find direct numeric sequences (e.g. 450, 600, 1500)
    const numberMatches = clean.match(/\d+/g);
    if (numberMatches && numberMatches.length > 0) {
      for (const match of numberMatches) {
        const val = parseInt(match, 10);
        if (val > 0) return val;
      }
    }

    // 2. Lexical word-to-number parser
    const words = clean.split(/\s+/);
    let sum = 0;
    let foundAny = false;
    
    // PT numbers mapping helper
    const ptNumbers: { [key: string]: number } = {
      "zero": 0, "um": 1, "dois": 2, "tres": 3, "três": 3, "quatro": 4, "cinco": 5, "seis": 6, "sete": 7, "oito": 8, "nove": 9,
      "dez": 10, "onze": 11, "doze": 12, "treze": 13, "quatorze": 14, "quinze": 15, "dezesseis": 16, "dezessete": 17, "dezoito": 18, "dezenove": 19,
      "vinte": 20, "trinta": 30, "quarenta": 40, "cinquenta": 50, "sessenta": 60, "setenta": 70, "oitenta": 80, "noventa": 90,
      "cem": 100, "cento": 100, "duzentos": 200, "trezentos": 300, "quatrocentos": 400, "quinhentos": 500, "seiscentos": 600, "setecentos": 700, "oitocentos": 800, "novecentos": 900,
      "mil": 1000
    };

    for (const w of words) {
      if (ptNumbers[w] !== undefined) {
        foundAny = true;
        if (w === "mil") {
          if (sum === 0) sum = 1000;
          else sum *= 1000;
        } else {
          sum += ptNumbers[w];
        }
      }
    }

    return foundAny ? sum : null;
  };

  // Helper parser: extract service text (everything before "valor", "por", "preço" trigger words)
  const extractServiceFromText = (text: string): string => {
    const splitKeywords = [
      /\bno valor de\b/gi,
      /\bvalor de\b/gi,
      /\bvalor\b/gi,
      /\bpor\b/gi,
      /\bpreço de\b/gi,
      /\bpreço\b/gi,
      /\bcustou\b/gi,
      /\bcusta\b/gi
    ];
    
    let serviceText = text;
    for (const regex of splitKeywords) {
      const parts = text.split(regex);
      if (parts.length > 1) {
        serviceText = parts[0];
        break;
      }
    }
    
    serviceText = serviceText.replace(/^[\s,.;:]+|[\s,.;:]+$/g, '').trim();
    if (serviceText.length > 0) {
      serviceText = serviceText.charAt(0).toUpperCase() + serviceText.slice(1);
    }
    return serviceText;
  };

  // Voice recording triggers
  const startVoiceRecognition = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceNotification('API de Voz não é suportada neste navegador de forma nativa. Digite os dados ou use a simulação abaixo.');
      return;
    }

    try {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }

      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.lang = 'pt-BR';
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        setIsListening(true);
        setVoiceTranscript('');
        setVoiceNotification('Gravando áudio... Descreva o serviço e o valor.');
      };

      rec.onresult = (event: any) => {
        const resultText = event.results[0][0].transcript;
        setVoiceTranscript(resultText);
        
        const parsedVal = parseValueFromText(resultText);
        const parsedSvc = extractServiceFromText(resultText);

        if (parsedSvc) {
          setFormService(parsedSvc);
        }
        if (parsedVal !== null) {
          setFormLaborValue(parsedVal);
          setVoiceNotification(`Sucesso! Serviço preenchido e valor mapeado de R$ ${parsedVal.toFixed(2)}.`);
        } else {
          setVoiceNotification(`Serviço preenchido com sucesso. Não identificamos valor de faturamento.`);
        }
      };

      rec.onerror = (event: any) => {
        console.error(event);
        setVoiceNotification(`Falha: ${event.error}. Certifique-se de habilitar microfone.`);
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
      rec.start();
    } catch (e) {
      console.error(e);
      setVoiceNotification('Erro ao instanciar o gravador.');
      setIsListening(false);
    }
  };

  const stopVoiceRecognition = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
    }
  };

  // Handlers for Form
  const handleOpenAdd = () => {
    setFormClientId(clients[0]?.id || '');
    const clientEq = equipments.filter(e => e.clientId === clients[0]?.id);
    setFormEquipmentId(clientEq[0]?.id || '');
    setFormService('Higienização completa da evaporadora e condensadora, troca de fita isolante térmica e reposição de carga de refrigerante.');
    setFormMaterials([]);
    setFormWarrantyMonths(12);
    setFormLaborValue(180);
    setVoiceTranscript('');
    setVoiceNotification('');
    setSignaturePic('');
    setFormPhotos([]);
    setIsFormOpen(true);
  };

  const handleClientChange = (cId: string) => {
    setFormClientId(cId);
    const clientEq = equipments.filter(e => e.clientId === cId);
    setFormEquipmentId(clientEq[0]?.id || '');
  };

  const addMaterialRow = () => {
    if (!matName.trim() || Number(matQty) <= 0) return;
    const newMat: OSMaterial = {
      id: `mat-${Date.now()}`,
      name: matName,
      quantity: Number(matQty),
      price: Number(matPrice) || 0
    };
    setFormMaterials(prev => [...prev, newMat]);
    setMatName('');
    setMatQty('1');
    setMatPrice('0.00');
  };

  const removeMaterialRow = (id: string) => {
    setFormMaterials(prev => prev.filter(m => m.id !== id));
  };

  // Custom Canvas Drawing Methods (Signature)
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';

    const rect = canvas.getBoundingClientRect();
    let x, y;

    if ('touches' in e) {
      x = e.touches[0].clientX - rect.left;
      y = e.touches[0].clientY - rect.top;
    } else {
      x = e.clientX - rect.left;
      y = e.clientY - rect.top;
    }

    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    e.preventDefault();
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    let x, y;

    if ('touches' in e) {
      x = e.touches[0].clientX - rect.left;
      y = e.touches[0].clientY - rect.top;
    } else {
      x = e.clientX - rect.left;
      y = e.clientY - rect.top;
    }

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    saveSignature();
  };

  const clearCanvas = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setSignaturePic('');
  };

  const saveSignature = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    setSignaturePic(dataUrl);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>, isExistingOS = false) => {
    const files = e.target.files;
    if (!files) return;
    
    (Array.from(files) as File[]).forEach((file) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        if (isExistingOS && viewingOS) {
          const updatedPhotos = [...(viewingOS.photos || []), base64String];
          const updatedOS = { ...viewingOS, photos: updatedPhotos };
          setViewingOS(updatedOS);
          onUpdateOrder(updatedOS);
        } else {
          setFormPhotos(prev => [...prev, base64String]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleRemovePhoto = (index: number, isExistingOS = false) => {
    if (isExistingOS && viewingOS) {
      const updatedPhotos = (viewingOS.photos || []).filter((_, i) => i !== index);
      const updatedOS = { ...viewingOS, photos: updatedPhotos };
      setViewingOS(updatedOS);
      onUpdateOrder(updatedOS);
    } else {
      setFormPhotos(prev => prev.filter((_, i) => i !== index));
    }
  };

  const calculateMaterialsSum = (mList: OSMaterial[]) => {
    return mList.reduce((sum, m) => sum + (m.quantity * m.price), 0);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formClientId) return;

    const matchedClient = clients.find(c => c.id === formClientId);
    const matchedEq = equipments.find(eq => eq.id === formEquipmentId);

    const baseOSNum = 1000 + orders.length + 1;
    const osNumber = `OS-${baseOSNum}`;

    const totalMaterials = calculateMaterialsSum(formMaterials);
    // User dictated/edited labor cost + materials
    const totalValue = formLaborValue + totalMaterials; 

    const payload: OrderOfService = {
      id: `os-${Date.now()}`,
      osNumber,
      clientId: formClientId,
      clientName: matchedClient ? matchedClient.name : 'Cliente',
      equipmentId: formEquipmentId || undefined,
      equipmentDetail: matchedEq ? `${matchedEq.type} (${matchedEq.brand})` : undefined,
      service: formService,
      materials: formMaterials,
      totalValue,
      signaturePic: signaturePic || undefined,
      photos: formPhotos,
      status: 'Aberto',
      dateCreated: new Date().toISOString().split('T')[0],
      warrantyMonths: formWarrantyMonths
    };

    onAddOrder(payload);
    setIsFormOpen(false);
  };

  // Move OS status
  const handleUpdateStatus = (os: OrderOfService, newStatus: OSStatus) => {
    const updated = { ...os, status: newStatus };
    onUpdateOrder(updated);

    // If marked as Completed, automatically register the revenue receipt inside system Finances!
    if (newStatus === 'Concluído') {
      const todayStr = referenceDate || '2026-06-14';
      onAddFinanceReceipt(os.totalValue, `Serviço finalizado na ${os.osNumber} - ${os.clientName}`, todayStr, os.businessUnitId);
      alert(`Status da ${os.osNumber} alterado para Concluído! R$ ${os.totalValue.toFixed(2)} registrado automaticamente em receitas do caixa.`);
    }

    if (viewingOS?.id === os.id) {
      setViewingOS(updated);
    }
  };

  // WhatsApp Billing Draft Message
  const getWhatsAppBillingLink = (os: OrderOfService) => {
    const dDate = os.dateCreated.split('-').reverse().join('/');
    const checkoutUrl = window.location.origin + "?checkout=" + os.osNumber;
    const matchedBU = businessUnits.find(bu => bu.id === os.businessUnitId) || businessUnits[0];
    const company = matchedBU?.name || profile?.businessName || "WP Assistência Técnica";
    const msg = `Olá, ${os.clientName}! \n\nNós da *${company}* identificamos o faturamento da Ordem de Serviço *${os.osNumber}* realizada em ${dDate}.\n\n*Serviço executado:* ${os.service}\n\n*Valor Total:* R$ ${os.totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n\nPara efetuar o pagamento seguro via Pix ou Cartão online, por favor clique no link abaixo:\n${checkoutUrl}\n\nSe tiver dúvidas estamos à disposição. Obrigado!`;
    const encoded = encodeURIComponent(msg);
    const matchedClient = clients.find(c => c.id === os.clientId);
    const phone = matchedClient?.whatsapp || matchedClient?.phone.replace(/\D/g, '') || '';
    return `https://wa.me/${phone}?text=${encoded}`;
  };

  // PDF direct printing trigger
  const triggerPrint = () => {
    window.print();
  };

  const filteredOrders = orders.filter(os => {
    const matchesSearch = os.osNumber.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          (os.clientName && os.clientName.toLowerCase().includes(searchTerm.toLowerCase())) ||
                          os.service.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesTab = activeTab === 'All' || os.status === activeTab;
    return matchesSearch && matchesTab;
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 p-5 rounded-3xl border border-slate-800 shadow-sm no-print">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3.5 w-4 h-4 text-slate-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por Nº de O.S., Cliente ou Descrição do serviço..."
            className="w-full text-sm bg-slate-950 border border-slate-800 focus:bg-slate-950 rounded-xl pl-9 pr-4 py-2.5 outline-hidden focus:ring-2 focus:ring-amber-500 transition-all text-slate-200 placeholder:text-slate-500"
          />
        </div>

        {/* Buttons */}
        <button
          onClick={handleOpenAdd}
          disabled={clients.length === 0}
          className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm transition-all text-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4 pointer-events-none" />
          <span>Faturar Nova O.S.</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-850 gap-1 overflow-x-auto no-scrollbar pb-0.5 no-print">
        {['All', 'Aberto', 'Em andamento', 'Concluído', 'Cancelado'].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab as any)}
            className={`text-xs font-extrabold pb-2.5 px-3.5 border-b-2 transition-all shrink-0 ${
              activeTab === tab 
                ? 'border-amber-500 text-amber-500' 
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {tab === 'All' ? 'Todas Ordens' : tab}
          </button>
        ))}
      </div>

      {/* Grid count of OS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 no-print">
        {filteredOrders.map((os) => {
          const matSum = calculateMaterialsSum(os.materials);
          return (
            <div 
              key={os.id}
              onClick={() => setViewingOS(os)}
              className="bg-slate-900 rounded-3xl p-5 border border-slate-850 hover:border-amber-500/30 shadow-sm hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="flex justify-between items-start mb-3">
                  <div className="space-y-0.5">
                    <span className="font-mono text-xs font-bold text-slate-400">{os.osNumber}</span>
                    <h4 className="font-extrabold text-white text-sm tracking-tight">{os.clientName}</h4>
                  </div>
                  <span className={`text-[10px] font-bold uppercase tracking-wide px-2.5 py-0.5 rounded-full border ${
                    os.status === 'Aberto' ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/10' :
                    os.status === 'Em andamento' ? 'bg-amber-500/10 text-amber-400 border-amber-500/10' :
                    os.status === 'Concluído' ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/10' : 'bg-rose-500/10 text-rose-450 border border-rose-500/10'
                  }`}>
                    {os.status}
                  </span>
                </div>

                <p className="text-xs text-slate-400 italic line-clamp-2 leading-relaxed h-8 mb-4">{os.service}</p>
                
                {os.equipmentDetail && (
                  <div className="bg-slate-950 p-2.5 rounded-xl text-[11px] text-slate-300 mb-2 truncate border border-slate-855">
                    ⚙️ {os.equipmentDetail}
                  </div>
                )}
              </div>

              {/* Footer pricing */}
              <div className="border-t border-slate-850/60 pt-3 mt-4 flex items-center justify-between text-xs">
                <div>
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className="block text-[8px] text-slate-550 uppercase tracking-widest font-semibold">Faturamento</span>
                    {os.paymentStatus === 'Pago' ? (
                      <span className="text-[8px] font-bold px-1.5 py-0.1 leading-none rounded-xs bg-emerald-500/20 text-emerald-400 border border-emerald-500/25">PAGO</span>
                    ) : (
                      <span className="text-[8px] font-bold px-1.5 py-0.1 leading-none rounded-xs bg-amber-500/10 text-amber-500 border border-amber-500/20">PENDENTE</span>
                    )}
                  </div>
                  <p className="font-extrabold text-white font-mono text-xs sm:text-sm">R$ {os.totalValue.toFixed(2)}</p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const checkoutUrl = window.location.origin + "?checkout=" + os.osNumber;
                      navigator.clipboard.writeText(checkoutUrl);
                      alert(`Link de pagamento seguro para a ${os.osNumber} copiado!\nCole o link (ou abra em uma aba anônima) para testar a experiência real do cliente quitando via PIX ou Cartão.`);
                    }}
                    className="p-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 rounded-lg transition-colors border border-amber-500/20 flex items-center gap-1 text-[10px] font-bold uppercase cursor-pointer"
                    title="Copiar Link de Faturamento Online"
                  >
                    <span>Link</span>
                  </button>

                  <a
                    href={getWhatsAppBillingLink(os)}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="p-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 rounded-lg transition-colors border border-emerald-500/20 flex items-center gap-1 text-[10px] font-bold uppercase"
                    title="Enviar Cobrança por WhatsApp"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Cobrar</span>
                  </a>
                </div>
              </div>
            </div>
          );
        })}

        {filteredOrders.length === 0 && (
          <div className="col-span-full py-12 text-center text-slate-500 text-xs italic">
            Nenhuma Ordem de Serviço cadastrada nessa categoria.
          </div>
        )}
      </div>

      {/* OS PDF Full screen detailed template viewer */}
      {viewingOS && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto print-card">
          <div className="bg-slate-900 rounded-3xl w-full max-w-2xl overflow-hidden border border-slate-800 shadow-xl max-h-[90vh] flex flex-col justify-between print-card animate-in fade-in zoom-in-95 duration-100">
            {/* Nav controls */}
            <div className="px-5 py-3.5 bg-slate-950 text-white flex justify-between items-center no-print border-b border-slate-850">
              <span className="font-mono text-xs font-bold text-amber-500">DETALHES DA ORDEM DE SERVIÇO</span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={triggerPrint}
                  className="bg-slate-800 hover:bg-slate-700 text-amber-400 font-bold text-[10px] uppercase py-1.5 px-3 rounded-lg transition-colors flex items-center gap-1.5 border border-slate-750 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimir PDF / OS</span>
                </button>
                <button 
                  onClick={() => setViewingOS(null)}
                  className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Invoice Layout */}
            <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6 print-only select-text bg-slate-900 text-slate-200">
              {/* Custom Header Printable branding */}
              <div className="flex justify-between items-start border-b border-slate-800 pb-5">
                <div>
                  {(() => {
                    const matchedBU = businessUnits.find(bu => bu.id === viewingOS.businessUnitId) || businessUnits[0];
                    const buName = matchedBU?.name || profile?.businessName || "LifeOS Pro";
                    const buCnpj = matchedBU?.cnpj || "14.233.155/0001-90";
                    const buAddress = matchedBU?.address || profile?.address || "São Paulo - SP";
                    const buEmail = matchedBU?.email || profile?.email || "wagner.arespec2@gmail.com";
                    const buPhone = matchedBU?.phone || profile?.phone || "(11) 98765-4321";
                    
                    return (
                      <>
                        <h2 className="font-extrabold text-xl text-white">{buName}</h2>
                        <p className="text-xs text-slate-400 font-light mt-0.5">CNPJ: <span className="font-mono text-slate-300 font-medium">{buCnpj}</span> • Técnico: {profile?.name || "Wagner Arespec"}</p>
                        <p className="text-xs text-slate-400 font-light font-mono">{buEmail} • {buPhone} • {buAddress}</p>
                      </>
                    );
                  })()}
                </div>
                <div className="text-right">
                  <div className="flex items-center gap-1.5 justify-end mb-1">
                    <span className={`text-[10px] font-bold uppercase tracking-wide px-2.5 py-0.5 rounded-full border ${
                      viewingOS.status === 'Aberto' ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/10' :
                      viewingOS.status === 'Em andamento' ? 'bg-amber-500/10 text-amber-400 border-amber-500/10' :
                      viewingOS.status === 'Concluído' ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/10' : 'bg-rose-500/10 text-rose-450 border border-rose-500/10'
                    }`}>{viewingOS.status}</span>
                    
                    {viewingOS.paymentStatus === 'Pago' ? (
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/20 uppercase tracking-wider">PAGO</span>
                    ) : (
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/15 uppercase tracking-wider">PENDENTE</span>
                    )}
                  </div>
                  <h3 className="font-mono text-lg font-extrabold text-slate-100">{viewingOS.osNumber}</h3>
                  <p className="text-[10px] text-slate-500">Emissão: {viewingOS.dateCreated.split('-').reverse().join('/')}</p>
                </div>
              </div>

              {/* Client & Equipment info cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-4 bg-slate-950 rounded-2xl border border-slate-850 space-y-1">
                  <p className="font-bold text-[10px] tracking-wider text-slate-500 uppercase">DADOS DO CLIENTE</p>
                  <p className="font-extrabold text-white text-sm">{viewingOS.clientName}</p>
                  <p className="text-slate-400">{clients.find(c => c.id === viewingOS.clientId)?.address}</p>
                  <p className="text-slate-400 font-mono">Contato: {clients.find(c => c.id === viewingOS.clientId)?.phone}</p>
                  <p className="text-slate-400 font-mono">Doc: {clients.find(c => c.id === viewingOS.clientId)?.cpfCnpj || 'Não cadastrado'}</p>
                </div>

                <div className="p-4 bg-slate-950 rounded-2xl border border-slate-850 space-y-1">
                  <p className="font-bold text-[10px] tracking-wider text-slate-500 uppercase">DADOS DO EQUIPAMENTO</p>
                  {viewingOS.equipmentDetail ? (
                    <>
                      <p className="font-extrabold text-white text-sm">{viewingOS.equipmentDetail}</p>
                      <p className="text-slate-400 font-mono">Série: {equipments.find(e => e.id === viewingOS.equipmentId)?.serialNumber || 'N/A'}</p>
                      <p className="text-emerald-400">Última higienização preventiva em dia</p>
                      <p className="text-amber-500 font-semibold font-mono">Garantia OS: {viewingOS.warrantyMonths || 12} meses</p>
                    </>
                  ) : (
                    <p className="text-slate-500 italic">Serviço geral residencial, sem equipamento cadastrado.</p>
                  )}
                </div>
              </div>

              {/* Core description */}
              <div className="space-y-1.5 text-xs">
                <p className="font-bold text-[10px] tracking-wider text-slate-500 uppercase">DESCRIÇÃO DOS SERVIÇOS EXECUTADOS</p>
                <p className="text-slate-200 bg-slate-950 p-4 rounded-xl border border-slate-850 text-justify text-xs sm:text-sm italic leading-relaxed">
                  {viewingOS.service}
                </p>
              </div>

              {/* Materials table */}
              <div className="space-y-2.5 text-xs">
                <p className="font-bold text-[10px] tracking-wider text-slate-500 uppercase">MATERIAIS E COMPONENTES DE REPOSIÇÃO</p>
                
                <div className="border border-slate-800 rounded-2xl overflow-hidden shadow-xs">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-950 text-slate-300 font-bold border-b border-slate-800">
                        <th className="p-3 text-[10px] uppercase">Descrição da Peça</th>
                        <th className="p-3 text-[10px] uppercase text-center w-20">Qtd</th>
                        <th className="p-3 text-[10px] uppercase text-right w-24">Unitário</th>
                        <th className="p-3 text-[10px] uppercase text-right w-28">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-850 bg-slate-950/40">
                      <tr>
                        <td className="p-3 text-slate-200">Mão de obra qualificada e hora técnica</td>
                        <td className="p-3 text-center text-slate-400">1</td>
                        <td className="p-3 text-right text-slate-300">R$ {(viewingOS.totalValue - calculateMaterialsSum(viewingOS.materials)).toFixed(2)}</td>
                        <td className="p-3 text-right text-slate-200 font-mono">R$ {(viewingOS.totalValue - calculateMaterialsSum(viewingOS.materials)).toFixed(2)}</td>
                      </tr>
                      {viewingOS.materials.map((m) => (
                        <tr key={m.id}>
                          <td className="p-3 text-slate-200">{m.name}</td>
                          <td className="p-3 text-center text-slate-400">{m.quantity}</td>
                          <td className="p-3 text-right text-slate-300">R$ {m.price.toFixed(2)}</td>
                          <td className="p-3 text-right text-slate-200 font-mono">R$ {(m.quantity * m.price).toFixed(2)}</td>
                        </tr>
                      ))}
                      {viewingOS.materials.length === 0 && (
                        <tr>
                          <td colSpan={4} className="p-3 text-slate-500 italic text-center">Nenhum componente ou material de reposição faturado na O.S.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Total Calculation banner */}
              <div className="p-4 bg-slate-950 text-white rounded-2xl flex items-center justify-between border border-slate-800">
                <div>
                  <h4 className="font-bold text-xs uppercase tracking-widest text-amber-500">VALOR TOTAL DA ORDEM</h4>
                  <p className="text-[10px] text-slate-400 font-light">Mão de obra + Peças inclusas</p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-xl font-black text-amber-400">R$ {viewingOS.totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                </div>
              </div>

              {/* Fotos Anexas do Orçamento */}
              <div className="space-y-3 pt-4 border-t border-slate-800">
                <div className="flex justify-between items-center">
                  <div>
                    <h4 className="font-bold text-xs uppercase tracking-wider text-slate-400">Fotos do Orçamento / Equipamento</h4>
                    <span className="text-[10px] text-slate-500 font-light block">Registro visual para prestação de contas</span>
                  </div>
                  {/* Photo add button (no-print) */}
                  <label className="no-print bg-slate-950 hover:bg-slate-850 px-3 py-1.5 rounded-lg border border-slate-800 text-amber-500 hover:text-amber-400 font-bold text-[10px] uppercase cursor-pointer transition-colors flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5" />
                    <span>Adicionar Fotos</span>
                    <input 
                      type="file" 
                      accept="image/*" 
                      multiple 
                      onChange={(e) => handlePhotoUpload(e, true)} 
                      className="hidden" 
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {(viewingOS.photos || []).map((photo, pIdx) => (
                    <div key={pIdx} className="relative rounded-2xl bg-slate-950 border border-slate-800 h-28 overflow-hidden group">
                      <img 
                        src={photo} 
                        alt={`Equipamento Anexo ${pIdx + 1}`} 
                        className="w-full h-full object-cover" 
                      />
                      <button
                        type="button"
                        onClick={() => handleRemovePhoto(pIdx, true)}
                        className="no-print absolute top-1.5 right-1.5 p-1 bg-slate-950/80 hover:bg-rose-600 rounded-lg text-slate-300 hover:text-white transition-all cursor-pointer opacity-80 hover:opacity-100"
                        title="Remover Foto"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                      <div className="absolute bottom-1.5 left-1.5 text-[8px] font-mono bg-slate-950/80 text-slate-300 px-1 rounded">
                        FOTO {pIdx + 1}
                      </div>
                    </div>
                  ))}

                  {(!viewingOS.photos || viewingOS.photos.length === 0) && (
                    <div className="col-span-full py-4 text-center text-slate-500 italic text-[11px] border border-dashed border-slate-800 rounded-xl bg-slate-950/20">
                      Nenhuma foto atrelada a este orçamento ou ordem de serviço ainda.
                    </div>
                  )}
                </div>
              </div>

              {/* Signature display section */}
              {viewingOS.signaturePic && (
                <div className="pt-6 border-t border-slate-800 flex flex-col items-center justify-center space-y-1">
                  <div className="bg-white p-3 rounded-2xl border border-slate-800 flex items-center justify-center">
                    <img src={viewingOS.signaturePic} alt="Assinatura Cliente" className="h-16 object-contain mix-blend-multiply bg-transparent opacity-90" />
                  </div>
                  <div className="w-56 h-[1px] bg-slate-850 mt-1" />
                  <p className="font-bold text-[9px] text-slate-500 uppercase tracking-widest leading-none mt-1">AVAL COMPROVADO - CLIENTE</p>
                  <p className="text-[9px] text-slate-500 font-light">Assinado digitalmente por tela de toque</p>
                </div>
              )}
            </div>

            {/* Action footer drawer flow */}
            <div className="p-4 bg-slate-950 border-t border-slate-850 flex flex-wrap gap-2 justify-end no-print">
              {viewingOS.status === 'Aberto' && (
                <button
                  onClick={() => handleUpdateStatus(viewingOS, 'Em andamento')}
                  className="bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 font-bold text-xs px-4 py-2.5 rounded-xl transition-all border border-amber-500/20 cursor-pointer"
                >
                  Iniciar Serviço
                </button>
              )}
              {viewingOS.status === 'Em andamento' && (
                <button
                  onClick={() => handleUpdateStatus(viewingOS, 'Concluído')}
                  className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs px-4 py-2.5 rounded-xl transition-all shadow-xs cursor-pointer"
                >
                  Confirmar Como Concluído
                </button>
              )}
              <a
                href={getWhatsAppBillingLink(viewingOS)}
                target="_blank"
                rel="noreferrer"
                className="bg-emerald-650 hover:bg-emerald-600 text-white font-bold text-xs px-4 py-2.5 rounded-xl flex items-center gap-1.5 shadow-sm transition-all"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Cobrar pelo WhatsApp</span>
              </a>
              <button
                onClick={() => setViewingOS(null)}
                className="bg-slate-800 hover:bg-slate-705 text-slate-300 border border-slate-750 font-bold text-xs px-4 py-2.5 rounded-xl transition-all cursor-pointer"
              >
                Voltar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OS Creation Dialog */}
      {isFormOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 rounded-3xl shadow-xl w-full max-w-2xl overflow-hidden border border-slate-850 max-h-[85vh] flex flex-col justify-between animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="px-5 py-4 bg-slate-950 text-white flex items-center justify-between border-b border-slate-850">
              <h3 className="font-bold text-sm tracking-wide text-amber-500">Faturar Nova O.S. (Garantia inclusa)</h3>
              <button 
                onClick={() => setIsFormOpen(false)}
                className="p-1 hover:bg-slate-800 rounded-lg text-slate-450"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Core form */}
            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                {/* Client Link */}
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Cliente Solicitante *</label>
                  <select
                    required
                    value={formClientId}
                    onChange={(e) => handleClientChange(e.target.value)}
                    className="w-full text-sm bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                  >
                    {clients.map(c => (
                      <option key={c.id} value={c.id} className="bg-slate-900 text-slate-200">{c.name}</option>
                    ))}
                  </select>
                </div>

                {/* Machine Link */}
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Equipamento Vinculado</label>
                  <select
                    value={formEquipmentId}
                    onChange={(e) => setFormEquipmentId(e.target.value)}
                    className="w-full text-sm bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                  >
                    <option value="" className="bg-slate-900 text-slate-400">Nenhum / Geral</option>
                    {equipments.filter(e => e.clientId === formClientId).map(eq => (
                      <option key={eq.id} value={eq.id} className="bg-slate-900 text-slate-200">{eq.type} ({eq.brand})</option>
                    ))}
                  </select>
                </div>

                {/* Voice Input Integration */}
                <div className="col-span-2 bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${isListening ? 'bg-rose-500 animate-ping' : 'bg-amber-500'}`} />
                      <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                        <Mic className="w-3.5 h-3.5 text-amber-500" />
                        Entrada de Dados por Voz (Web Speech)
                      </span>
                    </div>
                    {isListening && (
                      <span className="text-[10px] font-mono text-rose-400 font-bold animate-pulse">Gravando...</span>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-400 leading-relaxed font-light">
                    Mantenha pressionado ou clique no microfone e narre o serviço realizado e o valor. O sistema transcreverá e preencherá automaticamente os campos de descrição e valor abaixo.
                  </p>

                  <div className="flex flex-col sm:flex-row gap-3.5 items-stretch pt-1">
                    {/* Recording button */}
                    <button
                      type="button"
                      onClick={isListening ? stopVoiceRecognition : startVoiceRecognition}
                      className={`flex-1 sm:flex-initial px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer ${
                        isListening 
                          ? 'bg-rose-500 hover:bg-rose-450 text-white animate-pulse' 
                          : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md shadow-amber-500/10'
                      }`}
                    >
                      {isListening ? (
                        <>
                          <MicOff className="w-4 h-4 text-white" />
                          <span>Parar Captura</span>
                        </>
                      ) : (
                        <>
                          <Mic className="w-4 h-4 text-slate-950" />
                          <span>Falar Serviço e Valor</span>
                        </>
                      )}
                    </button>

                    {/* Simulation presets for sandbox / iframe safety */}
                    <div className="flex-1 flex flex-wrap gap-1.5 justify-start items-center">
                      <span className="text-[10px] text-slate-500 font-bold block w-full sm:w-auto sm:mr-1">Simular:</span>
                      {[
                        { label: "Preventiva R$ 220", text: "Manutenção preventiva de ar condicionado feita no quarto de casal com carga de gás por duzentos e vinte reais" },
                        { label: "Placa Eletrônica R$ 450", text: "Substituição completa de placa eletrônica receptora queimada no valor de quatrocentos e cinquenta reais" },
                        { label: "Higienização R$ 180", text: "Higienização básica mecânica e química de condensadora cassete por cento de oitenta reais" }
                      ].map((preset, index) => (
                        <button
                          key={index}
                          type="button"
                          onClick={() => {
                            setVoiceTranscript(preset.text);
                            const val = parseValueFromText(preset.text);
                            const svc = extractServiceFromText(preset.text);
                            if (svc) setFormService(svc);
                            if (val !== null) {
                              setFormLaborValue(val);
                              setVoiceNotification(`Simulação: Campo de serviço preenchido e valor ajustado para R$ ${val.toFixed(2)}.`);
                            }
                          }}
                          className="bg-slate-900 hover:bg-slate-850 text-slate-300 border border-slate-800 text-[10px] px-2.5 py-1.5 rounded-lg font-medium transition cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Feedback line */}
                  {(voiceTranscript || voiceNotification) && (
                    <div className="p-3 bg-slate-900/60 rounded-xl border border-slate-850 space-y-1">
                      {voiceTranscript && (
                        <p className="text-[11px] text-slate-400 font-serif italic">
                          "{voiceTranscript}"
                        </p>
                      )}
                      {voiceNotification && (
                        <p className="text-[10px] text-amber-500 font-semibold flex items-center gap-1.5 leading-none pt-0.5">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>{voiceNotification}</span>
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Service Value (formLaborValue) edit field */}
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Valor da Mão de Obra / Serviço (R$)</label>
                  <input
                    type="number"
                    min="0"
                    step="5"
                    required
                    value={formLaborValue}
                    onChange={(e) => setFormLaborValue(Number(e.target.value) || 0)}
                    className="w-full text-sm bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium font-mono"
                  />
                </div>

                {/* Detailed description */}
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Descreva o Serviço Executado *</label>
                  <textarea
                    required
                    value={formService}
                    onChange={(e) => setFormService(e.target.value)}
                    rows={2.5}
                    placeholder="Quais ações técnicas de lubrificação, higienização, isolamento ou vedação foram feitas?"
                    className="w-full text-sm bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-amber-500 outline-hidden text-slate-200 placeholder:text-slate-655"
                  />
                </div>

                {/* Material rows list added */}
                <div className="col-span-2 border-t border-slate-850 pt-3">
                  <label className="block text-xs font-bold text-slate-450 mb-2 uppercase tracking-wide">Componentes de Reposição & Suprimentos</label>
                  <div className="space-y-2 mb-3.5">
                    {formMaterials.map((m) => (
                      <div key={m.id} className="p-2.5 bg-slate-950 border border-slate-850 rounded-xl flex items-center justify-between text-xs font-medium text-slate-300">
                        <div>
                          <span>{m.name}</span>
                          <span className="text-[10px] text-slate-500 font-mono ml-2">({m.quantity}x R$ {m.price.toFixed(2)})</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeMaterialRow(m.id)}
                          className="p-1.5 hover:bg-rose-500/15 text-slate-450 hover:text-rose-450 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.55" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Material inline form input */}
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 bg-slate-950 p-3 rounded-2xl border border-slate-850">
                    <div className="sm:col-span-2">
                      <input
                        type="text"
                        value={matName}
                        onChange={(e) => setMatName(e.target.value)}
                        placeholder="Nome da peça (ex: Capacitor 35uF)"
                        className="w-full text-xs bg-slate-900 border border-slate-800 text-slate-200 rounded-lg px-2.5 py-1.5 focus:ring-1 focus:ring-amber-500 outline-hidden placeholder:text-slate-500"
                      />
                    </div>
                    <div>
                      <input
                        type="number"
                        min="1"
                        value={matQty}
                        onChange={(e) => setMatQty(e.target.value)}
                        placeholder="Qtd"
                        className="w-full text-xs bg-slate-900 border border-slate-800 text-slate-200 rounded-lg px-2.5 py-1.5 focus:ring-1 focus:ring-amber-500 outline-hidden text-center"
                      />
                    </div>
                    <div>
                      <input
                        type="number"
                        step="0.01"
                        value={matPrice}
                        onChange={(e) => setMatPrice(e.target.value)}
                        placeholder="Preço R$"
                        className="w-full text-xs bg-slate-900 border border-slate-800 text-slate-200 rounded-lg px-2.5 py-1.5 focus:ring-1 focus:ring-amber-500 outline-hidden text-right"
                      />
                    </div>
                    <div className="sm:col-span-4 flex justify-end">
                      <button
                        type="button"
                        onClick={addMaterialRow}
                        className="bg-amber-500 text-slate-950 font-bold text-[10px] uppercase py-1 px-3 rounded-lg hover:bg-amber-400 transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <PlusCircle className="w-3.5 h-3.5 text-slate-950" />
                        <span>Adicionar Peça</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Contract / Warranty months */}
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Meses de Garantia</label>
                  <select
                    value={formWarrantyMonths}
                    onChange={(e) => setFormWarrantyMonths(Number(e.target.value))}
                    className="w-full text-sm bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-medium"
                  >
                    <option value={3} className="bg-slate-900 text-slate-200">3 meses (Garantia Legal)</option>
                    <option value={6} className="bg-slate-900 text-slate-200">6 meses</option>
                    <option value={12} className="bg-slate-900 text-slate-200">12 meses (Completo)</option>
                    <option value={24} className="bg-slate-900 text-slate-200">24 meses (Extendido)</option>
                  </select>
                </div>

                {/* Photo Upload Section */}
                <div className="col-span-2 border-t border-slate-850 pt-4 flex flex-col space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wide">Fotos do Equipamento / Diagnóstico (Opcional)</label>
                    <p className="text-[10px] text-slate-500 mt-0.5">Adicione fotos do local, defeito do aparelho ou estado inicial antes do reparo comercial.</p>
                  </div>
                  
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {/* Add Photo square button */}
                    <label className="border border-dashed border-slate-800 bg-slate-950 rounded-2xl h-24 flex flex-col items-center justify-center cursor-pointer hover:border-amber-500/60 hover:bg-amber-500/5 transition-all text-slate-400 hover:text-amber-400">
                      <Camera className="w-5 h-5 mb-1 text-slate-500" />
                      <span className="text-[10px] font-bold uppercase tracking-wider text-center px-2 leading-tight">Anexar Foto</span>
                      <input 
                        type="file" 
                        accept="image/*" 
                        multiple 
                        onChange={(e) => handlePhotoUpload(e, false)} 
                        className="hidden" 
                      />
                    </label>

                    {formPhotos.map((photo, pIdx) => (
                      <div key={pIdx} className="relative rounded-2xl bg-slate-950 border border-slate-800 h-24 overflow-hidden group">
                        <img 
                          src={photo} 
                          alt={`Prévia ${pIdx + 1}`} 
                          className="w-full h-full object-cover bg-slate-900" 
                        />
                        <button
                          type="button"
                          onClick={() => handleRemovePhoto(pIdx, false)}
                          className="absolute top-1.5 right-1.5 p-1 bg-slate-950/80 hover:bg-rose-600 rounded-lg text-slate-300 hover:text-white transition-all cursor-pointer opacity-80 hover:opacity-100"
                        >
                          <X className="w-3 h-3" />
                        </button>
                        <div className="absolute bottom-1.5 left-1.5 text-[8px] font-mono bg-slate-950/80 text-slate-300 px-1 rounded">
                          FOTO {pIdx + 1}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Digital / Tactile Signatures Pad utilizing Canvas */}
                <div className="col-span-2 border-t border-slate-850 pt-4 flex flex-col space-y-1">
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-xs font-bold text-slate-450 uppercase tracking-wide">Assinatura Digital Táctil (Rubrica na tela)</label>
                    <button
                      type="button"
                      onClick={clearCanvas}
                      className="text-[10px] font-semibold text-slate-300 hover:text-rose-500 bg-slate-800 py-1 px-2.5 rounded-md transition-colors cursor-pointer"
                    >
                      Limpar Quadro
                    </button>
                  </div>
                  
                  <div className="border border-dashed border-slate-805 bg-slate-950 rounded-2xl overflow-hidden h-28 relative flex items-center justify-center">
                    <canvas
                      ref={sigCanvasRef}
                      width={600}
                      height={112}
                      onMouseDown={startDrawing}
                      onMouseMove={draw}
                      onMouseUp={stopDrawing}
                      onMouseLeave={stopDrawing}
                      onTouchStart={startDrawing}
                      onTouchMove={draw}
                      onTouchEnd={stopDrawing}
                      className="w-full h-full cursor-crosshair relative z-10 touch-none text-amber-500"
                    />
                    {!signaturePic && (
                      <span className="absolute text-[10px] text-slate-500 font-light select-none pointer-events-none z-0">O cliente assina aqui com o dedo (Tinta Dourada)</span>
                    )}
                  </div>
                </div>
              </div>

              {/* CTAs */}
              <div className="border-t border-slate-850 pt-4 flex items-center justify-end gap-2.5 mt-4">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="bg-slate-800 hover:bg-slate-705 text-slate-300 text-xs font-bold px-4 py-2.5 rounded-xl transition-all cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold px-5 py-2.5 rounded-xl shadow-sm transition-all cursor-pointer"
                >
                  Gerar Ordem e Faturar (R$ {(formLaborValue + calculateMaterialsSum(formMaterials)).toFixed(2)})
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

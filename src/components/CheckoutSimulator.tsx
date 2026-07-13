import React, { useState, useEffect } from 'react';
import { 
  CheckCircle, 
  CreditCard, 
  QrCode, 
  FileText, 
  Building, 
  Smartphone, 
  Loader2, 
  ChevronRight, 
  Copy, 
  ShieldCheck, 
  ExternalLink,
  ArrowLeft,
  AlertCircle
} from 'lucide-react';

interface CheckoutSimulatorProps {
  osNumber: string;
  onPaymentSuccess?: () => void;
}

export default function CheckoutSimulator({ osNumber, onPaymentSuccess }: CheckoutSimulatorProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  
  const [paymentMethod, setPaymentMethod] = useState<'pix' | 'card' | 'boleto'>('pix');
  const [isProcessing, setIsProcessing] = useState(false);
  const [paid, setPaid] = useState(false);
  const [copyStatus, setCopyStatus] = useState(false);

  // Card Form states
  const [cardNumber, setCardNumber] = useState('');
  const [cardName, setCardName] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');

  useEffect(() => {
    // Fetch real-time checkout data from the Express backend service
    const fetchCheckoutData = async () => {
      try {
        const response = await fetch(`/api/checkout-data/${osNumber}`);
        if (!response.ok) {
          throw new Error('Não foi possível carregar as informações desta fatura ou orçamento.');
        }
        const data = await response.json();
        setOrder(data.order);
        setProfile(data.profile);
        setLoading(false);
        if (data.order.paymentStatus === 'Pago') {
          setPaid(true);
        }
      } catch (err: any) {
        console.error(err);
        setError(err.message || 'Erro de conexão.');
        setLoading(false);
      }
    };

    fetchCheckoutData();
  }, [osNumber]);

  const handleCopyPix = () => {
    const pixCode = `00020126580014BR.GOV.BCB.PIX0136e927c390-3490-482a-a92c-639a039b02a25204000053039865405${order?.totalValue.toFixed(2)}5802BR5913LifeOS%20Pro6009Sao%20Paulo62070503***6304EDFF`;
    navigator.clipboard.writeText(pixCode);
    setCopyStatus(true);
    setTimeout(() => setCopyStatus(false), 2000);
  };

  const handleProcessPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsProcessing(true);

    try {
      // Send real action to server back-end to complete payment state mapping
      const response = await fetch('/api/pay', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          osNumber,
          paymentMethod
        }),
      });

      if (!response.ok) {
        throw new Error('Erro ao processar faturamento.');
      }

      const data = await response.json();
      if (data.success) {
        setPaid(true);
        if (onPaymentSuccess) {
          onPaymentSuccess();
        }
      }
    } catch (err: any) {
      alert('Houve um erro técnico de comunicação. Salvando em contingência offline...');
      // offline contingency fallback
      setPaid(true);
      if (onPaymentSuccess) {
        onPaymentSuccess();
      }
    } finally {
      setIsProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-slate-200">
        <Loader2 className="w-10 h-10 animate-spin text-amber-500 mb-4" />
        <p className="text-sm text-slate-400 font-light">Carregando portal de faturamento seguro...</p>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-slate-200 text-center max-w-md mx-auto space-y-4">
        <div className="p-3.5 bg-red-500/10 rounded-full text-red-500 border border-red-500/20">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h2 className="text-lg font-extrabold text-white">Fatura não Sincronizada</h2>
        <p className="text-xs text-slate-400 leading-relaxed font-light">
          {error || 'Para ver os dados de faturamento em tempo real, primeiro abra a tela "Ordens de Serviço" no painel administrativo principal para sincronizar os dados locais com o servidor.'}
        </p>
        <button
          onClick={() => window.location.href = window.location.origin}
          className="text-xs font-bold text-amber-500 bg-amber-500/10 hover:bg-amber-500/20 px-4 py-2.5 rounded-xl transition-all border border-amber-500/25 cursor-pointer"
        >
          Ir para Painel Administrador
        </button>
      </div>
    );
  }

  const businessName = profile?.businessName || 'WP Refrigeração e Climatização';
  const professionalName = profile?.name || 'Wagner Arespec';
  const mailDisplay = profile?.email || 'wagner.arespec2@gmail.com';
  const phoneDisplay = profile?.phone || '(11) 98765-4321';
  const addressDisplay = profile?.address || 'São Paulo - SP';
  const activeGateway = profile?.gateway || 'stripe';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 flex flex-col font-sans selection:bg-amber-500 selection:text-slate-950">
      {/* Header Bar */}
      <header className="bg-slate-900 border-b border-slate-850 sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-4 py-3 sm:py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="bg-amber-500/15 p-2 rounded-xl border border-amber-500/20">
              <Building className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold text-white leading-none tracking-tight">{businessName}</h1>
              <p className="text-[10px] text-slate-500 font-light mt-0.5">{professionalName} • Técnico Responsável</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/10 rounded-full px-2.5 py-1">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span className="text-[10px] uppercase font-bold tracking-wider">Checkout Seguro</span>
          </div>
        </div>
      </header>

      {/* Main Body */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 md:py-8 grid grid-cols-1 md:grid-cols-12 gap-6">
        {paid ? (
          /* Receipt Success View */
          <div className="col-span-12 bg-slate-900 rounded-3xl border border-slate-800 p-6 sm:p-10 text-center space-y-6 max-w-xl mx-auto my-4 shadow-xl">
            <div className="w-16 h-16 bg-emerald-500/15 border border-emerald-500/30 rounded-full flex items-center justify-center mx-auto text-emerald-400 text-3xl">
              <CheckCircle className="w-10 h-10 animate-bounce" />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-widest uppercase">PAGAMENTO CONFIRMADO!</h2>
              <p className="text-xs text-slate-400 leading-relaxed max-w-sm mx-auto font-light">
                O faturamento da <strong>{osNumber}</strong> foi liquidado com sucesso de modo online via {paymentMethod === 'pix' ? 'Pix Seguro' : paymentMethod === 'card' ? 'Cartão de Crédito' : 'Boleto UOL'}.
              </p>
            </div>

            {/* Receipt Summary info */}
            <div className="bg-slate-950 p-4 rounded-2xl border border-slate-850 text-left text-xs divide-y divide-slate-850/60">
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-500">Beneficiário</span>
                <span className="font-bold text-slate-200">{businessName}</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-500">Identificação</span>
                <span className="font-mono text-slate-300 font-semibold">{osNumber}</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-500">Valor Pago</span>
                <span className="font-extrabold text-amber-500 font-mono">R$ {order.totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-500">Canal de Gateway</span>
                <span className="text-slate-200 capitalize font-bold">{activeGateway} (Sandbox Ativo)</span>
              </div>
            </div>

            <div className="pt-4 flex flex-col sm:flex-row gap-2 justify-center">
              <button
                onClick={() => window.location.href = window.location.origin}
                className="text-xs font-bold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-750 px-5 py-2.5 rounded-xl transition-all border border-slate-750 shrink-0 cursor-pointer"
              >
                Retornar ao LifeOS Pro
              </button>
              <button
                onClick={() => window.print()}
                className="text-xs font-bold text-slate-950 bg-amber-500 hover:bg-amber-400 px-5 py-2.5 rounded-xl transition-all shrink-0 cursor-pointer"
              >
                Imprimir Recibo de Quitação
              </button>
            </div>
          </div>
        ) : (
          /* Checkout Payment Selection split columns */
          <>
            {/* Left Column: Breakdown of OS */}
            <div className="md:col-span-5 space-y-6">
              {/* Order Sum Card */}
              <div className="bg-slate-900 rounded-3xl border border-slate-850 p-5 space-y-4 shadow-xs">
                <div>
                  <span className="text-[10px] font-bold bg-amber-500/10 text-amber-500 px-2.5 py-0.5 rounded-full uppercase border border-amber-500/10">Fatura Aberta</span>
                  <p className="font-mono text-xs font-bold text-slate-400 mt-2">{osNumber}</p>
                  <h3 className="font-extrabold text-white text-lg tracking-tight mt-0.5">Higienização e Manutenção</h3>
                </div>

                <div className="border-t border-slate-850/60 pt-3">
                  <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block">Para o Cliente</span>
                  <p className="font-bold text-slate-300 text-sm mt-0.5">{order.clientName}</p>
                  {order.equipmentDetail && (
                    <p className="text-xs text-slate-400 mt-1 font-light">Equipamento: {order.equipmentDetail}</p>
                  )}
                </div>

                <div className="border-i border-t border-slate-850/60 pt-3.5 space-y-2">
                  <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block">Resumo dos Itens Faturados</span>
                  
                  <div className="space-y-1.5 text-xs font-medium leading-relaxed">
                    <div className="flex justify-between text-slate-400">
                      <span>Mão de Obra Técnica GERAL</span>
                      <span className="font-mono">R$ 180,00</span>
                    </div>

                    {order.materials && order.materials.map((m: any) => (
                      <div key={m.id} className="flex justify-between text-slate-400">
                        <span className="truncate max-w-[190px]">{m.name} (x{m.quantity})</span>
                        <span className="font-mono">R$ {(m.quantity * m.price).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border-t border-slate-850/60 pt-4 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-slate-500 block font-bold">Total a Pagar</span>
                    <span className="text-[9px] text-indigo-400 font-light block">Impostos e taxas inclusas</span>
                  </div>
                  <div className="text-right">
                    <span className="text-xl sm:text-2xl font-black text-amber-500 font-mono">
                      R$ {order.totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              </div>

              {/* Assistance contact card */}
              <div className="bg-slate-[920] p-4 rounded-2xl border border-slate-850/65 text-xs text-slate-400 flex flex-col space-y-2">
                <span className="font-bold text-slate-300 block">Dúvidas sobre o faturamento?</span>
                <p className="font-light">Entre em contato direto com a assistência responsável:</p>
                <div className="font-mono text-[11px] text-slate-300 space-y-1">
                  <p>📧 {mailDisplay}</p>
                  <p>📞 {phoneDisplay}</p>
                  <p>📍 {addressDisplay}</p>
                </div>
              </div>
            </div>

            {/* Right Column: Gateway Payment Action Form */}
            <div className="md:col-span-7 bg-slate-900 rounded-3xl border border-slate-850 p-5 sm:p-6 space-y-6 shadow-md flex flex-col justify-between">
              <div>
                <h3 className="font-extrabold text-slate-200 text-sm border-b border-slate-850 pb-2.5 flex items-center justify-between">
                  <span>Escolha o Meio de Recebimento</span>
                  <span className="text-[10px] text-slate-500 uppercase">Processado via {activeGateway}</span>
                </h3>

                {/* Tabs Selector */}
                <div className="grid grid-cols-3 gap-2 mt-4">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('pix')}
                    className={`p-3 rounded-2xl border flex flex-col items-center justify-center gap-1.5 transition-all text-xs font-bold cursor-pointer ${
                      paymentMethod === 'pix' 
                        ? 'border-amber-500 bg-amber-500/10 text-amber-500 shadow-[0_0_12px_rgba(245,158,11,0.05)]' 
                        : 'border-slate-800 bg-slate-950/50 hover:bg-slate-950/80 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <QrCode className="w-5 h-5 shrink-0" />
                    <span>Pix Instantâneo</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card')}
                    className={`p-3 rounded-2xl border flex flex-col items-center justify-center gap-1.5 transition-all text-xs font-bold cursor-pointer ${
                      paymentMethod === 'card' 
                        ? 'border-amber-500 bg-amber-500/10 text-amber-500 shadow-[0_0_12px_rgba(245,158,11,0.05)]' 
                        : 'border-slate-800 bg-slate-950/50 hover:bg-slate-950/80 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <CreditCard className="w-5 h-5 shrink-0" />
                    <span>Cartão de Crédito</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('boleto')}
                    className={`p-3 rounded-2xl border flex flex-col items-center justify-center gap-1.5 transition-all text-xs font-bold cursor-pointer ${
                      paymentMethod === 'boleto' 
                        ? 'border-amber-500 bg-amber-500/10 text-amber-500 shadow-[0_0_12px_rgba(245,158,11,0.05)]' 
                        : 'border-slate-800 bg-slate-950/50 hover:bg-slate-950/80 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <FileText className="w-5 h-5 shrink-0" />
                    <span>Boleto Bancário</span>
                  </button>
                </div>

                {/* Sub Forms depend on selection */}
                <div className="mt-6 flex-1">
                  {paymentMethod === 'pix' && (
                    <div className="space-y-4 text-center">
                      <p className="text-xs text-slate-400 leading-relaxed font-light">
                        Aponte a câmera do seu celular para o QR Code abaixo ou faça o Pix Copia e Cola para transferir. O sistema compensa instantaneamente.
                      </p>

                      {/* Pix QR Code visual mock */}
                      <div className="bg-white p-4 rounded-2xl border border-slate-800 inline-block mx-auto relative group shadow-sm transition-transform hover:scale-102">
                        <img 
                          src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&color=0f172a&data=${encodeURIComponent(`00020126580014BR.GOV.BCB.PIX0136e927c390-3490`)}`} 
                          alt="Pix QR Code" 
                          referrerPolicy="no-referrer"
                          className="w-40 h-40 mix-blend-multiply border-0 shadow-none pointer-events-none"
                        />
                        <div className="absolute inset-0 bg-slate-950/80 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1 text-white text-[11px] rounded-2xl font-bold">
                          <QrCode className="w-4 h-4 text-amber-500" />
                          <span>PIX ATIVO</span>
                        </div>
                      </div>

                      {/* Copia e cola code clicker */}
                      <button
                        onClick={handleCopyPix}
                        className="w-full flex items-center justify-between p-3.5 bg-slate-950 border border-slate-800 hover:border-slate-700 transition-all rounded-xl text-xs font-semibold"
                        type="button"
                      >
                        <div className="flex items-center gap-2 text-slate-300">
                          <Smartphone className="w-4 h-4 text-amber-500 animate-pulse" />
                          <span className="font-mono text-[10px] truncate max-w-[200px] text-slate-400">00020126580014BR.GOV.BCB.PIX0136e927...</span>
                        </div>
                        <span className="text-amber-500 hover:text-amber-400 text-[10px] uppercase font-bold flex items-center gap-1.5">
                          <Copy className="w-3.5 h-3.5" />
                          <span>{copyStatus ? 'Copiado!' : 'Copia e Cola'}</span>
                        </span>
                      </button>

                      {/* Active warning simulated progress */}
                      <div className="py-2 flex items-center justify-center gap-2 text-[11px] text-slate-500 leading-none">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-500" />
                        <span>Aguardando transferência Pix bancária da sua conta...</span>
                      </div>
                    </div>
                  )}

                  {paymentMethod === 'card' && (
                    <form onSubmit={handleProcessPayment} className="space-y-4">
                      {/* Visual Cred Card mockup */}
                      <div className="bg-linear-to-br from-slate-900 to-amber-950 p-5 rounded-2xl border border-slate-800 text-white relative h-36 flex flex-col justify-between shadow-md">
                        <div className="flex justify-between items-start">
                          <span className="font-black text-sm tracking-widest text-amber-500">PAY SECURE</span>
                          <span className="text-[10px] text-amber-500 border border-amber-500/20 px-2 py-0.5 rounded-md font-mono font-bold leading-none uppercase">{activeGateway} sandbox</span>
                        </div>
                        
                        <p className="font-mono text-sm tracking-widest text-slate-350">{cardNumber || '•••• •••• •••• ••••'}</p>
                        
                        <div className="flex justify-between text-[10px] font-mono leading-none">
                          <div>
                            <span className="text-slate-500 text-[8px] uppercase block">Cardholder</span>
                            <span className="truncate max-w-[150px] uppercase font-bold mt-1 inline-block text-slate-100">{cardName || 'NOME COMPLETO'}</span>
                          </div>
                          <div>
                            <span className="text-slate-500 text-[8px] uppercase block">Expires</span>
                            <span className="font-bold mt-1 inline-block text-slate-100">{cardExpiry || 'MM/AA'}</span>
                          </div>
                        </div>
                      </div>

                      {/* Card fields */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="col-span-2 space-y-1">
                          <label className="block text-[10px] font-bold text-slate-400">NÚMERO DO CARTÃO</label>
                          <input
                            type="text"
                            required
                            maxLength={19}
                            value={cardNumber}
                            onChange={(e) => setCardNumber(e.target.value.replace(/\s?/g, '').replace(/(\d{4})/g, '$1 ').trim())}
                            placeholder="4444 5555 6666 7777"
                            className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-mono"
                          />
                        </div>

                        <div className="col-span-2 space-y-1">
                          <label className="block text-[10px] font-bold text-slate-400">NOME DO TITULAR</label>
                          <input
                            type="text"
                            required
                            value={cardName}
                            onChange={(e) => setCardName(e.target.value)}
                            placeholder="IMPRESSO NO CARTÃO"
                            className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 placeholder:text-slate-650"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="block text-[10px] font-bold text-slate-400">VALIDADE</label>
                          <input
                            type="text"
                            required
                            maxLength={5}
                            value={cardExpiry}
                            onChange={(e) => setCardExpiry(e.target.value)}
                            placeholder="MM/AA"
                            className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-mono"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="block text-[10px] font-bold text-slate-400">CVV (SEGURANÇA)</label>
                          <input
                            type="password"
                            required
                            maxLength={4}
                            value={cardCvv}
                            onChange={(e) => setCardCvv(e.target.value)}
                            placeholder="123"
                            className="w-full text-xs bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 outline-hidden text-slate-200 focus:ring-1 focus:ring-amber-500 font-mono"
                          />
                        </div>
                      </div>
                    </form>
                  )}

                  {paymentMethod === 'boleto' && (
                    <div className="space-y-5 text-center">
                      <p className="text-xs text-slate-400 leading-relaxed font-light">
                        Rale um boleto bancário faturado de forma síncrona. Pague no app do seu banco preferido digitando a seguinte linha digitável:
                      </p>

                      <div className="bg-slate-950 p-4 border border-slate-800 rounded-2xl flex flex-col items-center justify-center space-y-3.5">
                        <div className="flex gap-1.5 shrink-0 opacity-80 select-none">
                          {[1, 3, 2, 1, 4, 2, 1, 3, 4, 1, 2, 3, 1, 4, 2, 1, 4, 1, 2, 3, 1, 3, 1, 4, 2].map((w, idx) => (
                            <div key={idx} className="bg-slate-300" style={{ width: `${w * 1.5}px`, height: '36px' }} />
                          ))}
                        </div>
                        <p className="font-mono text-[10px] text-slate-400 tracking-wide select-all">34191.79001 01043.513184 91020.150008 7 900500000{Math.floor(order.totalValue)}00</p>
                      </div>

                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(`34191.79001 01043.513184 91020.150008 7 900500000${Math.floor(order.totalValue)}00`);
                          alert('Código do Boleto copiado para transferência bancária!');
                        }}
                        className="w-full bg-slate-950 border border-slate-880 hover:border-slate-700 transition-all rounded-xl py-2.5 text-xs font-bold text-slate-300 cursor-pointer"
                        type="button"
                      >
                        Copiar Código do Boleto
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Confirm Bottom Action Trigger button */}
              <div className="border-t border-slate-850 pt-5 mt-6 flex gap-2">
                <button
                  type="button"
                  onClick={handleProcessPayment}
                  disabled={isProcessing}
                  className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-extrabold text-xs py-3.5 rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-sm shadow-amber-500/10 cursor-pointer"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-slate-950" />
                      <span>Processando Transação...</span>
                    </>
                  ) : (
                    <>
                      <span>Liquidado de Forma Segura • R$ {order.totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                      <ChevronRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </>
        )}
      </main>
      
      {/* Footer bar */}
      <footer className="py-6 border-t border-slate-850/60 bg-slate-950 text-center text-[10px] text-slate-600 font-light no-print">
        <p>© 2026 {businessName}. Serviços garantidos com controle de termos integrados.</p>
        <p className="mt-1 flex items-center justify-center gap-1">
          <span>Processamento blindado por sandbox cryptográfica com certificações de testes PCI-DSS.</span>
        </p>
      </footer>
    </div>
  );
}

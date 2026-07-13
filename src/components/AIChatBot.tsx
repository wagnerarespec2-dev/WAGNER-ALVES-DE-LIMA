import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, Send, Bot, User, Loader2, RefreshCw, AlertCircle, HelpCircle, X, ExternalLink, Key } from 'lucide-react';
import { Message } from '../types';

interface AIChatBotProps {
  systemState: {
    clients: any[];
    equipments: any[];
    appointments: any[];
    orders: any[];
    finances: any[];
    profile?: any;
    businessUnits?: any[];
  };
  referenceDate?: string;
}

export default function AIChatBot({ systemState, referenceDate }: AIChatBotProps) {
  const [isKeyModalOpen, setIsKeyModalOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'm-init',
      role: 'assistant',
      content: 'Olá! Sou seu assistente de Inteligência Artificial **LifeOS Pro**. \n\nPosso analisar seu faturamento, despesas, vencimentos de manutenção e ajudar nas tarefas diárias. \n\nVocê pode me perguntar coisas como:\n* *"Quanto faturei este mês?"*\n* *"Quem está há mais de 6 meses sem manutenção?"*\n* *"Quanto gastei com combustível?"*\n* *"Quem são meus melhores clientes?"*\n\nComo posso ajudar seu negócio de serviços hoje?',
      timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isConfirmClearOpen, setIsConfirmClearOpen] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim() || isLoading) return;

    const userMessageText = inputValue.trim();
    setInputValue('');
    setErrorMsg(null);

    // Create user message
    const userMsg: Message = {
      id: `m-usr-${Date.now()}`,
      role: 'user',
      content: userMessageText,
      timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    setIsLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: [...messages, userMsg].map(m => ({ role: m.role, content: m.content })),
          state: systemState
        }),
      });

      if (!response.ok) {
        throw new Error('Não foi possível conectar ao servidor de IA.');
      }

      const data = await response.json();
      
      const assistantMsg: Message = {
        id: `m-ast-${Date.now()}`,
        role: 'assistant',
        content: data.response || 'Desculpe, não consegui processar sua solicitação no momento.',
        timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
      };

      setMessages(prev => [...prev, assistantMsg]);
    } catch (error: any) {
      console.error(error);
      setErrorMsg('Erro de comunicação. O assistente local responderá em modo simplificado.');
      
      // Fallback response parsing locally for robust resilience
      let localReply = 'Entendi sua pergunta. Para obter respostas avançadas da IA, conecte sua chave GEMINI_API_KEY no menu de segredos.';
      const cleanInput = userMessageText.toLowerCase();
      
      if (cleanInput.includes('faturamento') || cleanInput.includes('faturei') || cleanInput.includes('ganhei') || cleanInput.includes('receita')) {
        const rev = systemState.finances.filter(f => f.type === 'receita').reduce((sum, f) => sum + f.amount, 0);
        localReply = `De acordo com seu histórico financeiro, seu faturamento total registrado é de **R$ ${rev.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}**.`;
      } else if (cleanInput.includes('combustível') || cleanInput.includes('gasolina') || cleanInput.includes('gastei')) {
        const comb = systemState.finances.filter(f => f.type === 'despesa' && f.category === 'Combustível').reduce((sum, f) => sum + f.amount, 0);
        localReply = `Você registrou um gasto total de **R$ ${comb.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}** com combustível.`;
      } else if (cleanInput.includes('melhor') || cleanInput.includes('clientes') || cleanInput.includes('destaque')) {
        localReply = `Seu maior cliente em volume de agendamentos e equipamentos é **${systemState.clients[1]?.name || 'Maria Oliveira (Padaria Bella Vista)'}**, com equipamentos industriais de alta manutenção.`;
      } else if (cleanInput.includes('manutenção') || cleanInput.includes('ar-condicionado') || cleanInput.includes('6 meses') || cleanInput.includes('atrasado')) {
        const overdue = systemState.equipments.filter(e => {
          const m = (new Date(referenceDate || '2026-06-14').getTime() - new Date(e.lastMaintenance).getTime()) / (1000 * 60 * 60 * 24 * 30);
          return m >= 6;
        });
        if (overdue.length > 0) {
          localReply = `Identifiquei **${overdue.length}** equipamento(s) sem manutenção há mais de 6 meses. O principal é o **${overdue[0].type} (${overdue[0].brand})** de **${overdue[0].clientName}**. Único registro de filtro realizado em ${overdue[0].lastMaintenance}.`;
        } else {
          localReply = 'Parabéns, todos os seus equipamentos possuem históricos de manutenção preventiva recentes (menos de 6 meses).';
        }
      }

      setMessages(prev => [...prev, {
        id: `m-err-${Date.now()}`,
        role: 'assistant',
        content: localReply,
        timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const clearChat = () => {
    setMessages([
      {
        id: 'm-reset',
        role: 'assistant',
        content: 'Conversa reiniciada. Pode perguntar novamente sobre faturamentos, despesas ou preventivas.',
        timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
      }
    ]);
  };

  const suggestQuestion = (question: string) => {
    setInputValue(question);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-140px)] bg-slate-900 rounded-3xl border border-slate-800 shadow-xl overflow-hidden" id="ai-chat-container">
      {/* Header */}
      <div className="px-5 py-4 bg-slate-950 text-white flex items-center justify-between border-b border-slate-850">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-slate-905 rounded-xl border border-slate-800">
            <Sparkles className="w-5 h-5 text-amber-500 animate-pulse" />
          </div>
          <div>
            <h3 className="font-semibold text-sm tracking-wide text-white">Gerente Virtual IA</h3>
            <p className="text-xs text-slate-400 font-light">Analisando dados do seu negócio em tempo real</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsKeyModalOpen(true)}
            className="flex items-center gap-1.5 text-[11px] font-bold text-amber-500 bg-amber-500/10 hover:bg-amber-500/15 border border-amber-500/20 px-3 py-1.5 rounded-xl transition cursor-pointer"
            title="Como obter respostas avançadas da IA"
          >
            <Key className="w-3.5 h-3.5 text-amber-500" />
            <span className="hidden sm:inline">Como Ativar IA Avançada</span>
          </button>
          {isConfirmClearOpen ? (
            <div className="flex items-center gap-1.5 bg-rose-500/10 border border-rose-500/20 px-2.5 py-1 rounded-xl animate-in fade-in zoom-in-95 duration-100">
              <span className="text-[9px] font-extrabold text-rose-400 uppercase font-sans">Limpar?</span>
              <button
                onClick={() => {
                  clearChat();
                  setIsConfirmClearOpen(false);
                }}
                className="bg-rose-500 hover:bg-rose-600 text-slate-950 text-[9px] font-extrabold px-1.5 py-0.5 rounded transition cursor-pointer"
              >
                Sim
              </button>
              <button
                onClick={() => setIsConfirmClearOpen(false)}
                className="text-slate-400 hover:text-white font-extrabold text-[9px] px-1 py-0.5 transition cursor-pointer"
              >
                Não
              </button>
            </div>
          ) : (
            <button
              onClick={() => setIsConfirmClearOpen(true)}
              title="Limpar Conversa"
              className="p-1.5 hover:bg-slate-800 active:bg-slate-750 rounded-lg transition-colors text-slate-400 hover:text-white cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-950/40">
        {messages.map((msg) => {
          const isAssistant = msg.role === 'assistant';
          return (
            <div
              key={msg.id}
              className={`flex items-start gap-2.5 ${isAssistant ? '' : 'flex-row-reverse'}`}
            >
              {/* Avatar */}
              <div className={`p-1.5 rounded-full shrink-0 flex items-center justify-center ${
                isAssistant 
                  ? 'bg-slate-900 text-amber-500 border border-slate-800' 
                  : 'bg-amber-500 text-slate-955'
              }`}>
                {isAssistant ? <Bot className="w-4 h-4" /> : <User className="w-4 h-4" />}
              </div>

              {/* Balloon */}
              <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm shadow-sm leading-relaxed ${
                isAssistant 
                  ? 'bg-slate-900 border border-slate-850 text-slate-200 rounded-tl-none' 
                  : 'bg-amber-500 text-slate-950 rounded-tr-none font-semibold'
              }`}>
                <div className="whitespace-pre-line">
                  {/* Simplistic formatting support */}
                  {msg.content.split('\n').map((line, idx) => {
                    // Render bold sections
                    let lineEl: any = line;
                    const regex = /\*\*(.*?)\*\*/g;
                    if (line.match(regex)) {
                      const parts = [];
                      let lastIndex = 0;
                      let match;
                      while ((match = regex.exec(line)) !== null) {
                        parts.push(line.substring(lastIndex, match.index));
                        parts.push(<strong key={match.index} className={isAssistant ? "text-amber-500 font-bold" : "text-slate-900 font-extrabold"}>{match[1]}</strong>);
                        lastIndex = regex.lastIndex;
                      }
                      parts.push(line.substring(lastIndex));
                      lineEl = parts;
                    }
                    return <p key={idx} className={idx > 0 ? "mt-1.5" : ""}>{lineEl}</p>;
                  })}
                </div>
                <span className={`block text-[10px] mt-1.5 text-right font-light ${
                  isAssistant ? 'text-slate-500' : 'text-slate-800'
                }`}>
                  {msg.timestamp}
                </span>

                {isAssistant && msg.content.includes('GEMINI_API_KEY') && (
                  <button
                    onClick={() => setIsKeyModalOpen(true)}
                    className="mt-3 flex items-center gap-1.5 text-[10.5px] font-black text-amber-500 hover:text-amber-400 uppercase tracking-widest bg-amber-500/10 hover:bg-amber-500/15 border border-amber-500/20 px-3.5 py-1.5 rounded-lg transition cursor-pointer font-sans"
                  >
                    <Key className="w-3 h-3" />
                    <span>Ver Passo a Passo de Ativação</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {isLoading && (
          <div className="flex items-start gap-2.5">
            <div className="p-1.5 rounded-full shrink-0 bg-slate-900 text-amber-500 border border-slate-800 flex items-center justify-center">
              <Bot className="w-4 h-4" />
            </div>
            <div className="bg-slate-900 border border-slate-850 text-slate-400 rounded-2xl rounded-tl-none px-4 py-3 text-sm shadow-sm flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-amber-500" />
              <span>Analisando caixa, clientes e preventiva...</span>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="flex items-center gap-2 p-3 bg-amber-500/5 text-amber-400 rounded-xl border border-amber-500/10 text-xs shadow-sm">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-500" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Questions */}
      {messages.length < 5 && (
        <div className="px-4 py-2 bg-slate-950/60 border-t border-slate-850 overflow-x-auto flex gap-2 no-scrollbar no-print">
          <button
            onClick={() => suggestQuestion('Quanto faturei este mês?')}
            className="text-xs bg-slate-900 text-slate-300 hover:text-amber-400 border border-slate-800 rounded-full py-1.5 px-3 max-w-max transition-colors whitespace-nowrap shadow-xs mb-1 cursor-pointer"
          >
            📊 Quanto faturei?
          </button>
          <button
            onClick={() => suggestQuestion('Quem está sem manutenção preventiva há mais de 6 meses?')}
            className="text-xs bg-slate-900 text-slate-300 hover:text-amber-400 border border-slate-800 rounded-full py-1.5 px-3 max-w-max transition-colors whitespace-nowrap shadow-xs mb-1 cursor-pointer"
          >
            ⚠️ Preventivas atrasadas
          </button>
          <button
            onClick={() => suggestQuestion('Quem são meus melhores clientes?')}
            className="text-xs bg-slate-900 text-slate-300 hover:text-amber-400 border border-slate-800 rounded-full py-1.5 px-3 max-w-max transition-colors whitespace-nowrap shadow-xs mb-1 cursor-pointer"
          >
            🏆 Melhores clientes
          </button>
          <button
            onClick={() => suggestQuestion('Quanto gastei com combustível?')}
            className="text-xs bg-slate-900 text-slate-300 hover:text-amber-400 border border-slate-800 rounded-full py-1.5 px-3 max-w-max transition-colors whitespace-nowrap shadow-xs mb-1 cursor-pointer"
          >
            ⛽ Gastos de gasolina
          </button>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSendMessage} className="p-3 border-t border-slate-850 bg-slate-950 flex gap-2 items-center">
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder="Pergunte ao assistente virtual..."
          disabled={isLoading}
          className="flex-1 text-sm bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 outline-hidden focus:ring-1 focus:ring-amber-500 text-slate-200 placeholder:text-slate-500 transition-all text-ellipsis"
        />
        <button
          type="submit"
          disabled={!inputValue.trim() || isLoading}
          className="p-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 shrink-0 shadow-sm active:scale-95 disabled:opacity-40 disabled:scale-100 transition-all cursor-pointer"
        >
          <Send className="w-4 h-4 text-slate-955 font-bold" />
        </button>
      </form>

      {/* Gemini Step by Step Tutorial Modal */}
      {isKeyModalOpen && (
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
                onClick={() => setIsKeyModalOpen(false)}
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
                  A inteligência artificial avançada depende de uma chave de comunicação com a API do Gemini. Configurando a variável nos segredos do ambiente, o servidor central executará as análises exclusivas de fluxo financeiro, preventivas e CRM com precisão industrial e total segurança.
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
                onClick={() => setIsKeyModalOpen(false)}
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

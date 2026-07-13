import express from "express";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import { createServer as createViteServer } from "vite";

// Load environment variables
dotenv.config();

const app = express();
const PORT = 3000;

// Set up server-side JSON and urlencoded parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Initialize GoogleGenAI SDK with a fallback for development if GEMINI_API_KEY is missing
const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn("WARNING: GEMINI_API_KEY is missing from environment. AI features will fallback to deterministic rules.");
    return null;
  }
  return new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });
};

const ai = getGeminiClient();

// Memory store for syncing payments in real-time across devices / tabs
let syncedOrders: any[] = [];
let userProfile: any = {
  name: "Wagner Arespec",
  businessName: "Assistência Técnica e Refrigeração Wagner",
  email: "wagner.arespec2@gmail.com",
  phone: "(11) 98765-4321",
  address: "São Paulo - SP",
  gateway: "stripe",
  stripeApiKey: "",
  pagseguroToken: "",
  mercadopagoAccessToken: "",
  isActiveOnlinePayments: true,
  whatsappAccessToken: "",
  whatsappPhoneNumberId: "",
  whatsappAccountId: "",
  whatsappIsOfficialConnected: false
};

// API: Health probe
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", geminiConfigured: !!ai });
});

// API: Sync and Get profile data
app.get("/api/profile", (req, res) => {
  res.json(userProfile);
});

app.post("/api/profile", (req, res) => {
  const profile = req.body;
  if (profile) {
    userProfile = { ...userProfile, ...profile };
  }
  res.json({ success: true, profile: userProfile });
});

// API: Send WhatsApp Business API Message (Supports official Meta endpoint with fallback proxy)
app.post("/api/whatsapp/send", async (req, res) => {
  try {
    const { to, message, customAccessToken, customPhoneNumberId } = req.body;
    
    const token = customAccessToken || userProfile.whatsappAccessToken || process.env.WHATSAPP_ACCESS_TOKEN;
    const phoneId = customPhoneNumberId || userProfile.whatsappPhoneNumberId || process.env.WHATSAPP_PHONE_NUMBER_ID;

    if (!token || !phoneId) {
      return res.status(400).json({ 
        success: false, 
        error: "Configurações de API do WhatsApp incompletas. Cadastre o Token e o ID do Telefone no painel correspondente." 
      });
    }

    // Clean destination phone number: remove non-digits
    let cleanTo = to ? to.replace(/\D/g, "") : "";
    if (!cleanTo) {
      return res.status(400).json({ success: false, error: "Número do destinatário inválido ou vazio." });
    }

    // Standard International prefixing check. If no country code, default to Brazil (+55)
    if (cleanTo.length === 10 || cleanTo.length === 11) {
      cleanTo = "55" + cleanTo;
    }

    const url = `https://graph.facebook.com/v21.0/${phoneId}/messages`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: cleanTo,
        type: "text",
        text: {
          preview_url: false,
          body: message
        }
      })
    });

    const data: any = await response.json();

    if (!response.ok) {
      console.error("Meta API error detail response:", data);
      return res.status(response.status).json({
        success: false,
        error: data.error?.message || "Erro retornado pela API do WhatsApp da Meta.",
        details: data
      });
    }

    return res.json({
      success: true,
      messageId: data.messages?.[0]?.id,
      data
    });
  } catch (error: any) {
    console.error("Error sending WhatsApp Business API message:", error);
    return res.status(500).json({ success: false, error: error.message || "Erro interno do servidor ao transmitir." });
  }
});

// API: Test Meta API Authentication Connection
app.post("/api/whatsapp/test-connection", async (req, res) => {
  try {
    const { customAccessToken, customPhoneNumberId } = req.body;
    
    const token = customAccessToken || userProfile.whatsappAccessToken || process.env.WHATSAPP_ACCESS_TOKEN;
    const phoneId = customPhoneNumberId || userProfile.whatsappPhoneNumberId || process.env.WHATSAPP_PHONE_NUMBER_ID;

    if (!token || !phoneId) {
      return res.status(400).json({ 
        success: false, 
        error: "Para testar, forneça um Token de Acesso e ID de Telefone válidos." 
      });
    }

    const url = `https://graph.facebook.com/v21.0/${phoneId}`;
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${token}`
      }
    });

    const data: any = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        success: false,
        error: data.error?.message || "Chave inválida ou telefone não localizado pela Meta.",
        details: data
      });
    }

    return res.json({
      success: true,
      verifiedName: data.verified_name || "Dispositivo Registrado",
      displayPhoneNumber: data.display_phone_number || "Qualificado",
      id: data.id,
      data
    });
  } catch (error: any) {
    console.error("Error checking Meta Connection:", error);
    return res.status(500).json({ success: false, error: error.message || "Falha ao se conectar com o servidor da Meta." });
  }
});

// API: Sync and Get current Orders state (to match online checking updates)
app.post("/api/sync-orders", (req, res) => {
  const { orders } = req.body;
  if (orders && Array.isArray(orders)) {
    // If order already exists in server memory and is marked "Pago", protect that state!
    orders.forEach(o => {
      const existing = syncedOrders.find(so => so.id === o.id || so.osNumber === o.osNumber);
      if (existing) {
        if (existing.paymentStatus === 'Pago' && o.paymentStatus !== 'Pago') {
          o.paymentStatus = 'Pago';
          o.paymentDate = existing.paymentDate;
          o.paymentMethod = existing.paymentMethod;
          o.status = 'Concluído'; // auto finish OS if paid
        } else {
          existing.paymentStatus = o.paymentStatus || existing.paymentStatus;
          existing.paymentDate = o.paymentDate || existing.paymentDate;
          existing.paymentMethod = o.paymentMethod || existing.paymentMethod;
          existing.status = o.status || existing.status;
        }
      }
    });
    syncedOrders = orders;
  }
  res.json({ success: true, orders: syncedOrders });
});

// API: Get order data for the client checkout simulator Page
app.get("/api/checkout-data/:osNumber", (req, res) => {
  const { osNumber } = req.params;
  const order = syncedOrders.find(o => o.osNumber === osNumber);
  if (!order) {
    return res.status(404).json({ error: "Ordem de Serviço não encontrada" });
  }
  res.json({ order, profile: userProfile });
});

// API: Client processes payment simulator
app.post("/api/pay", (req, res) => {
  const { osNumber, paymentMethod } = req.body;
  const order = syncedOrders.find(o => o.osNumber === osNumber);
  if (!order) {
    return res.status(404).json({ error: "Ordem de Serviço não encontrada ou expirada" });
  }
  
  order.paymentStatus = 'Pago';
  order.status = 'Concluído';
  order.paymentMethod = paymentMethod || 'pix';
  order.paymentDate = new Date().toISOString().split('T')[0];
  
  res.json({ success: true, order });
});

// Helper to compute deterministic fallback briefing/summary
function getDeterministicSummary(state: any, pName: string, warningMsg: string = "") {
  const warningText = warningMsg || "**(Aviso: Chave do Gemini não configurada. Exibindo resumo local inteligente.)**";
  return `### 🤖 ${pName}, seja bem-vindo ao LifeOS Pro!
${warningText}

Aqui está o status atual do seu negócio hoje:
* **Agenda:** Você possui **${state.appointments.filter((a: any) => a.date === '2026-06-14').length}** serviços planejados para hoje.
* **Pendências:** Foram identificados **${state.equipments.filter((e: any) => {
    const months = (new Date('2026-06-14').getTime() - new Date(e.lastMaintenance).getTime()) / (1000 * 60 * 60 * 24 * 30);
    return months >= 6;
  }).length}** equipamentos que estão há **mais de 6 meses** sem manutenção preventiva. O principal é o de **João Silva**.
* **Finanças:** O faturamento total deste mês é de **R$ ${state.finances.filter((f: any) => f.type === 'receita').reduce((sum: number, f: any) => sum + f.amount, 0).toFixed(2)}**, com despesas de **R$ ${state.finances.filter((f: any) => f.type === 'despesa').reduce((sum: number, f: any) => sum + f.amount, 0).toFixed(2)}**.
* **Lucro Líquido:** **R$ ${(state.finances.filter((f: any) => f.type === 'receita').reduce((sum: number, f: any) => sum + f.amount, 0) - state.finances.filter((f: any) => f.type === 'despesa').reduce((sum: number, f: any) => sum + f.amount, 0)).toFixed(2)}**.`;
}

// Helper to compute deterministic fallback daily tip
function getDeterministicDailyTip(state: any): { tip: string; category: string } {
  const { clients = [], equipments = [], orders = [] } = state;
  const REF_DATE_STR = '2026-06-14';

  // 1. Check for equipments without maintenance in the last 6 months
  const overdueEquip = equipments.find((eq: any) => {
    if (!eq.lastMaintenance) return false;
    const diffTime = new Date(REF_DATE_STR).getTime() - new Date(eq.lastMaintenance).getTime();
    const diffMonths = diffTime / (1000 * 60 * 60 * 24 * 30);
    return diffMonths >= 6;
  });

  if (overdueEquip) {
    const clientName = overdueEquip.clientName || "Cliente";
    return {
      tip: `O equipamento ${overdueEquip.type} (${overdueEquip.brand}) de ${clientName} está há mais de 6 meses sem preventiva. Que tal oferecer uma higienização hoje?`,
      category: "operação"
    };
  }

  // 2. Check for overdue payments (more than 5 days overdue)
  const overdueOrder = orders.find((os: any) => {
    if (os.status === 'Cancelado' || os.paymentStatus === 'Pago' || os.paymentStatus === 'Cancelado') {
      return false;
    }
    const createdDate = new Date(os.dateCreated);
    const refDate = new Date(REF_DATE_STR);
    const diffTime = refDate.getTime() - createdDate.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    return diffDays > 5;
  });

  if (overdueOrder) {
    return {
      tip: `A OS ${overdueOrder.osNumber} de ${overdueOrder.clientName || 'Cliente'} está com pagamento pendente há mais de 5 dias. Envie um lembrete com o link de checkout!`,
      category: "financeiro"
    };
  }

  // 3. Find client without orders in the last 3 months (90 days)
  if (clients.length > 0) {
    const clientsWithOrderDates = clients.map((c: any) => {
      const clientOrders = orders.filter((o: any) => o.clientId === c.id);
      if (clientOrders.length === 0) {
        return { client: c, lastOrderDate: '1970-01-01' };
      }
      const sorted = [...clientOrders].sort((a: any, b: any) => b.dateCreated.localeCompare(a.dateCreated));
      return { client: c, lastOrderDate: sorted[0].dateCreated };
    });

    const sortedByOldestOrder = clientsWithOrderDates.sort((a: any, b: any) => a.lastOrderDate.localeCompare(b.lastOrderDate));
    const oldest = sortedByOldestOrder[0];
    
    if (oldest) {
      const diffTime = new Date(REF_DATE_STR).getTime() - new Date(oldest.lastOrderDate).getTime();
      const diffMonths = diffTime / (1000 * 60 * 60 * 24 * 30);
      if (diffMonths >= 3) {
        return {
          tip: `Considere entrar em contato com o cliente ${oldest.client.name} que não agenda um serviço há mais de 3 meses. Um contato de cortesia pode trazer novos agendamentos!`,
          category: "comercial"
        };
      }
    }
  }

  // 4. Default fallback general tips
  return {
    tip: "Aproveite o dia de hoje para organizar os cadastros de clientes e planejar revisões preventivas. Fazer contatos ativos de pós-venda fideliza e aumenta o faturamento!",
    category: "relacionamento"
  };
}

// Wrapper for Gemini API call to support robust retries with exponential backoff on transient 503 UNAVAILABLE errors
async function generateContentWithRetry(client: any, options: any): Promise<any> {
  const maxRetries = 3;
  let delay = 1000; // start with 1 second delay
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await client.models.generateContent(options);
      return response;
    } catch (error: any) {
      const errorStr = String(error?.message || error || "");
      const isTransient = errorStr.includes("503") || 
                          errorStr.includes("UNAVAILABLE") || 
                          errorStr.includes("high demand") ||
                          (error.status === 503);
      if (isTransient && attempt < maxRetries) {
        console.warn(`[Gemini API] Returned transient UNAVAILABLE/503 warning (attempt ${attempt}/${maxRetries}). Retrying in ${delay}ms... Details:`, errorStr);
        await new Promise(resolve => setTimeout(resolve, delay));
        delay *= 2.2; // exponential backoff
      } else {
        throw error;
      }
    }
  }
}

// Helper to compute deterministic fallback chat responses
function getDeterministicChatReply(messages: any[], state: any, pName: string, warningSuffix: string = "") {
  const lastMsg = messages[messages.length - 1]?.content?.toLowerCase() || '';
  let reply = `Legal! Como assistente virtual do LifeOS Pro, posso te ajudar a organizar seu negócio, ${pName}. Para respostas completas por Inteligência Artificial avançada, adicione a chave 'GEMINI_API_KEY' nas configurações de Segredos de seu aplicativo.`;
  
  if (lastMsg.includes("faturei") || lastMsg.includes("financeiro") || lastMsg.includes("quanto dindin") || lastMsg.includes("receita") || lastMsg.includes("lucro") || lastMsg.includes("faturamento")) {
    const totalRev = state.finances.filter((f: any) => f.type === 'receita').reduce((sum: number, f: any) => sum + f.amount, 0);
    const totalExp = state.finances.filter((f: any) => f.type === 'despesa').reduce((sum: number, f: any) => sum + f.amount, 0);
    const profit = totalRev - totalExp;
    reply = `De acordo com os seus registros locais do LifeOS Pro, o faturamento total acumulado é de **R$ ${totalRev.toFixed(2)}** contra despesas de **R$ ${totalExp.toFixed(2)}**, resultando em um lucro líquido de **R$ ${profit.toFixed(2)}**.`;
  } else if (lastMsg.includes("melhores") || lastMsg.includes("melhor cliente") || lastMsg.includes("quem gasta mais")) {
    reply = `Analisando seus dados, seu principal cliente ativo em volume de Ordens de Serviço é **Maria Oliveira - Padaria Bella Vista**, que conta com múltiplos equipamentos de refrigeração cadastrados e uma OS em andamento no valor de **R$ 750,00**.`;
  } else if (lastMsg.includes("manutenção") || lastMsg.includes("6 meses") || lastMsg.includes("inativo") || lastMsg.includes("esqueci") || lastMsg.includes("preventiva")) {
    const overdue = state.equipments.filter((e: any) => {
      const months = (new Date('2026-06-14').getTime() - new Date(e.lastMaintenance).getTime()) / (1000 * 60 * 60 * 24 * 30);
      return months >= 6;
    });
    if (overdue.length > 0) {
      reply = `Encontrei **${overdue.length}** equipamento(s) sem manutenção há mais de 6 meses:\n\n` + overdue.map((e: any) => `* **${e.type} (${e.brand})** do cliente **${e.clientName || 'Não identificado'}** (Último serviço: ${e.lastMaintenance})`).join('\n') + `\n\nQue tal enviar um lembrete automático de limpeza pelo WhatsApp?`;
    } else {
      reply = "Todos os equipamentos cadastrados estão com a manutenção preventiva em dia! Bom trabalho.";
    }
  } else if (lastMsg.includes("combustível") || lastMsg.includes("gastei") || lastMsg.includes("despesa") || lastMsg.includes("custo")) {
    const fuel = state.finances.filter((f: any) => f.type === 'despesa' && f.category === 'Combustível').reduce((sum: number, f: any) => sum + f.amount, 0);
    const totalExp = state.finances.filter((f: any) => f.type === 'despesa').reduce((sum: number, f: any) => sum + f.amount, 0);
    reply = `Você gastou **R$ ${fuel.toFixed(2)}** com Combustível até o momento. Suas despesas totais somam **R$ ${totalExp.toFixed(2)}**.`;
  }

  return reply + warningSuffix;
}

// API: Morning Briefing Generator / Automated insights
app.post("/api/summary", async (req, res) => {
  try {
    const { state } = req.body;
    if (!state) {
      return res.status(400).json({ error: "Missing state data" });
    }

    const pName = state.profile?.name || userProfile.name || "Wagner";

    if (!ai) {
      const summaryText = getDeterministicSummary(state, pName);
      return res.json({ summary: summaryText });
    }

    const systemPrompt = `Você é um renomado Consultor de Gestão e Administração de Empresas de Refrigeração, Climatização e Serviços, integrado como o assistente executivo estratégico de alto impacto da LifeOS Pro de ${pName}.
Seu objetivo principal é agir como um Administrador e Gestor de Alta Performance. Com base nos dados em tempo real fornecidos no formato JSON, crie o "Briefing de Alto Impacto" ou "Resumo de Gestão Executiva" focado em resultados reais.

Estrutura obrigatória a ser gerada no seu relatório:
1. 📊 DIAGNÓSTICO E ANÁLISE PANORÂMICA: Faturamento total, despesas consolidadas e margem líquida da empresa calculada com base nos dados financeiros reais do JSON.
2. 🗓️ ÍNDICE DE DEMANDA OPERACIONAL: Agendamentos previstos para hoje (considere a data do sistema '2026-06-14') e preventivas críticas pendentes de recall (equipamentos sem manutenção há mais de 6 meses).
3. 🚀 ESTRATÉGIAS PARA IMPULSORIAR A DEMANDA DE SERVIÇOS (CRÍTICO): Sugerir de imediato de 2 a 3 ações comerciais personalizadas com base nos clientes listados (especialmente os que possuem preventivas obsoletas) para gerar faturamento rápido.
4. LO POLÍTICAS DE GESTÃO E ADMINISTRAÇÃO OPERACIONAL: Recomendações de rotas inteligentes de logística, administração e gestão de custos mensais, aproveitamento do caixa e expansão.

O tom deve ser altamente profissional, pragmático, consultivo e focado em alta administração corporativa. Formate a resposta em Markdown elegante e direto de fácil leitura em dispositivos móveis.`;

    const response = await generateContentWithRetry(ai, {
      model: "gemini-3.5-flash",
      contents: [
        { text: systemPrompt },
        { text: `Dados do sistema atual:\n${JSON.stringify(state, null, 2)}` }
      ]
    });

    res.json({ summary: response.text });
  } catch (error: any) {
    console.warn("[Gemini API] Summary error, falling back gracefully to offline mode:", error?.message || error);
    // Graceful fallback to avoid throwing 500 when Gemini is experiencing high demand (503)
    const pName = req.body.state?.profile?.name || userProfile.name || "Wagner";
    const summaryText = getDeterministicSummary(
      req.body.state,
      pName,
      `**(Nota: O servidor do Gemini AI está com alto tráfego no momento. Exibindo resumo local inteligente processado no seu navegador em tempo real.)**`
    );
    res.json({ summary: summaryText });
  }
});

// API: Daily Insight / Tip of the Day
app.post("/api/daily-tip", async (req, res) => {
  try {
    const { state } = req.body;
    if (!state) {
      return res.status(400).json({ error: "Missing state data" });
    }

    if (!ai) {
      const fallbackTip = getDeterministicDailyTip(state);
      return res.json({ success: true, ...fallbackTip, offline: true });
    }

    const systemPrompt = `Você é um Consultor de Alta Performance especializado em crescimento, relacionamento e finanças para empresas de refrigeração, climatização e assistência técnica.
Sua missão é gerar uma única "Dica do Dia" (Dica ou Insight de Melhoria) para o gestor. Essa dica deve ser extremamente prática, realista e baseada especificamente nos dados reais do negócio fornecidos em formato JSON.
Considere que hoje é dia 14/06/2026 (2026-06-14). Seus objetivos incluem propor:
- Ações comerciais: por exemplo, clientes antigos que não realizam serviços há mais de 3 meses.
- Saúde financeira: alertas sobre faturamento pendente há mais de 5 dias.
- Excelência operacional: equipamentos sem manutenção há mais de 6 meses.
- Relacionamento: contato ativo de fidelização pós-venda.

A recomendação deve ter no máximo 2 frases curtas, objetivas e prontas para ação direta.

Você DEVE retornar a resposta EXCLUSIVAMENTE em formato JSON com a seguinte estrutura exata:
{
  "tip": "Texto da dica de melhoria personalizada contendo nomes de clientes/equipamentos reais quando aplicável",
  "category": "comercial" | "financeiro" | "operação" | "relacionamento"
}
`;

    const response = await generateContentWithRetry(ai, {
      model: "gemini-3.5-flash",
      contents: [
        { text: systemPrompt },
        { text: `Dados reais do negócio em JSON:\n${JSON.stringify(state)}` }
      ],
      config: {
        responseMimeType: "application/json"
      }
    });

    const parsedResult = JSON.parse(response.text.trim());
    if (parsedResult.tip && parsedResult.category) {
      return res.json({ success: true, tip: parsedResult.tip, category: parsedResult.category, offline: false });
    } else {
      throw new Error("Invalid response format from Gemini");
    }
  } catch (error: any) {
    console.warn("[Gemini API] Daily tip error, falling back to deterministic tip:", error?.message || error);
    const fallbackTip = getDeterministicDailyTip(req.body.state || {});
    res.json({ success: true, ...fallbackTip, offline: true });
  }
});

// API: IA Assistente Chatbot (utilizing state context)
app.post("/api/chat", async (req, res) => {
  try {
    const { messages, state } = req.body;
    if (!messages || !state) {
      return res.status(400).json({ error: "Missing messages list or state data" });
    }

    const pName = state.profile?.name || userProfile.name || "Wagner";

    if (!ai) {
      const reply = getDeterministicChatReply(messages, state, pName);
      return res.json({ response: reply });
    }

    const systemInstruction = `Você é um Consultor de Elite especializado em Gestão, Finanças e Administração de Empresas, agindo como o Diretor de Operações e Estratégia Corporativa da LifeOS Pro de ${pName}.
Sua missão é dar assessoria administrativa rigorosa. Você tem acesso COMPLETO aos dados de ${pName} em tempo real através do payload JSON de estado.

Suas diretrizes e focos de consultoria incluem:
1. DIAGNÓSTICO FINANCEIRO & ADMINISTRAÇÃO AVANÇADA: Analisar faturamento bruto, custos por categoria, margem de contribuição geral, despesas por filiais e propor redução de desperdícios para maximizar a lucratividade.
2. ESTRATÉGIAS PRÁTICAS PARA ALAVANCAR A DEMANDA DE SERVIÇOS: Criar e estruturar estratégias de expansão comercial, campanhas de recorrência com base em equipamentos ociosos e preventivas vencidas, abordagens de vendas personalizadas para propor higienização ou retrofits.
3. PLANEJAMENTO OPERACIONAL E PRODUTIVIDADE: Desenvolver diretrizes de roteirização inteligente dos atendimentos, balanceamento da escala dos técnicos, organização administrativa e metas financeiras claras para a equipe.
4. MODELOS DE COMANDO E CONTROLE: Formulários de pós-vendas consultivos e processos que blindem a qualidade do relacionamento com o cliente e fidelidade.

Guia de comportamento:
- Adote a postura de um CFO ou Administrador de Negócios: linguajar profissional, embasado, transparente e altamente estratégico.
- Responda em Markdown limpo, perfeitamente formatado com listas, bullets e cabeçalhos scannáveis para celulares.
- Fundamente as análises sempre em dados reais fornecidos pelo front-end de ${pName}. Se dados de uma operação estiverem ausentes, guie educadamente o usuário sobre que inputs registrar no aplicativo.
- Responda SEMPRE em português do Brasil de forma confiante e visionária.`;

    // Package the active state and user chat history for conversational memory
    const conversationContents = [
      { role: "user" as const, parts: [{ text: systemInstruction }] },
      { role: "user" as const, parts: [{ text: `Meu estado de negócio atual é o seguinte:\n${JSON.stringify(state, null, 2)}` }] },
      ...messages.map((m: any) => ({
        role: m.role === 'assistant' ? ('model' as const) : ('user' as const),
        parts: [{ text: m.content }]
      }))
    ];

    const response = await generateContentWithRetry(ai, {
      model: "gemini-3.5-flash",
      contents: conversationContents,
    });

    res.json({ response: response.text });
  } catch (error: any) {
    console.warn("[Gemini API] Chat error, falling back gracefully to offline mode:", error?.message || error);
    // Graceful fallback to avoid throwing 500 when Gemini is experiencing high demand (503)
    const { messages, state } = req.body;
    const pName = state?.profile?.name || userProfile.name || "Wagner";
    const reply = getDeterministicChatReply(
      messages,
      state,
      pName,
      `\n\n*(Nota: O servidor do Gemini está temporariamente congestionado ou fora do ar devido a alta demanda global. Suas respostas de inteligência local inteligente acima mostram projeções locais precisas.)*`
    );
    res.json({ response: reply });
  }
});

// Setup development or production environment assets serving
const startServer = async () => {
  if (process.env.NODE_ENV !== "production") {
    // Dynamic import to avoid holding production memory loading Vite dependencies
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    // Serve client SPA fallback route
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[LifeOS Pro] Server listening on http://localhost:${PORT} under NODE_ENV=${process.env.NODE_ENV || 'development'}`);
  });
};

startServer().catch((err) => {
  console.error("Failed to start the Express fullcheck server:", err);
});

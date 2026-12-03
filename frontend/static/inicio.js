// Preserva o destino de convites durante login e cadastro, restrito ao painel local.
const destinoInformado = new URLSearchParams(location.search).get("proximo");
const destinoAposLogin = destinoInformado && /^\/(?:painel|admin)(?:\/|\?|$)/.test(destinoInformado) && !/[\\\r\n]/.test(destinoInformado) ? destinoInformado : "/painel";
if (destinoInformado) sessionStorage.setItem("spectra-proximo", destinoAposLogin);
/* Spectra — tela de entrada: modais de acesso e widget do assistente.
 *
 * JavaScript puro, sem dependência. Todo texto que vem de fora entra por
 * textContent — nunca innerHTML — porque a mensagem do chat é escrita pelo
 * usuário e não pode virar injeção na própria página.
 */

const $ = (id) => document.getElementById(id);

/* ══════════════════════════════════════════════ modal de acesso */

const modal = $("modal");
const caixa = $("modal-caixa");
const abas = { entrar: $("aba-entrar"), cadastrar: $("aba-cadastrar") };
const paineis = { entrar: $("painel-entrar"), cadastrar: $("painel-cadastrar") };

const CLASSES_ABA_ATIVA = ["text-txt", "border-b-2", "border-marca", "bg-sup-2"];
const CLASSES_ABA_INATIVA = ["text-txt-3"];

let disparador = null; // quem abriu o modal — o foco volta para cá ao fechar

function selecionarAba(nome) {
  for (const [chave, aba] of Object.entries(abas)) {
    const ativa = chave === nome;
    aba.setAttribute("aria-selected", String(ativa));
    aba.classList.toggle("text-txt", ativa);
    aba.classList.toggle("bg-sup-2", ativa);
    aba.classList.toggle("text-txt-3", !ativa);
    paineis[chave].hidden = !ativa;
  }
  $("modal-titulo").textContent =
    nome === "entrar" ? "Acessar o Spectra" : "Criar conta no Spectra";
}

function focaveis() {
  return [...caixa.querySelectorAll(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  )].filter((el) => !el.disabled && el.offsetParent !== null);
}

function abrirModal(nome) {
  disparador = document.activeElement;
  selecionarAba(nome);
  modal.classList.remove("hidden");
  modal.classList.add("flex");
  document.body.style.overflow = "hidden";
  // Primeiro campo do painel visível, não a aba: quem abriu já quer digitar.
  const primeiro = paineis[nome].querySelector("input");
  if (primeiro) primeiro.focus();
}

function fecharModal() {
  modal.classList.add("hidden");
  modal.classList.remove("flex");
  document.body.style.overflow = "";
  limparAvisos();
  if (disparador) disparador.focus();
}

for (const botao of document.querySelectorAll("[data-abrir]")) {
  botao.addEventListener("click", () => abrirModal(botao.dataset.abrir));
}
abas.entrar.addEventListener("click", () => selecionarAba("entrar"));
abas.cadastrar.addEventListener("click", () => selecionarAba("cadastrar"));
$("fechar-modal").addEventListener("click", fecharModal);
$("modal-fundo").addEventListener("click", fecharModal);

document.addEventListener("keydown", (evento) => {
  if (modal.classList.contains("hidden")) return;

  if (evento.key === "Escape") {
    fecharModal();
    return;
  }
  // Prende o foco dentro do modal enquanto ele estiver aberto.
  if (evento.key === "Tab") {
    const lista = focaveis();
    if (!lista.length) return;
    const primeiro = lista[0];
    const ultimo = lista[lista.length - 1];
    if (evento.shiftKey && document.activeElement === primeiro) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && document.activeElement === ultimo) {
      evento.preventDefault();
      primeiro.focus();
    }
  }
});

/* ── mostrar / esconder senha */

for (const botao of document.querySelectorAll("[data-ver-senha]")) {
  botao.addEventListener("click", () => {
    const campo = $(botao.dataset.verSenha);
    const escondida = campo.type === "password";
    campo.type = escondida ? "text" : "password";
    botao.setAttribute("aria-label", escondida ? "Ocultar senha" : "Mostrar senha");
    campo.focus();
  });
}

/* ══════════════════════════════════════════════ validação */

const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function mostrarErro(idCampo, mensagem) {
  const campo = $(idCampo);
  const alvo = document.querySelector(`[data-erro-de="${idCampo}"]`);
  if (alvo) {
    alvo.textContent = mensagem;
    alvo.classList.toggle("hidden", !mensagem);
  }
  if (campo) {
    campo.setAttribute("aria-invalid", mensagem ? "true" : "false");
    campo.classList.toggle("border-perigo", Boolean(mensagem));
    campo.classList.toggle("border-linha", !mensagem);
  }
}

function limparAvisos() {
  for (const alvo of document.querySelectorAll(".erro")) {
    alvo.textContent = "";
    alvo.classList.add("hidden");
  }
  for (const campo of document.querySelectorAll("[aria-invalid='true']")) {
    campo.setAttribute("aria-invalid", "false");
    campo.classList.remove("border-perigo");
    campo.classList.add("border-linha");
  }
  for (const aviso of document.querySelectorAll(".aviso-form")) {
    aviso.classList.add("hidden");
  }
}

function avisarNoForm(form, texto) {
  const aviso = form.querySelector(".aviso-form");
  aviso.textContent = texto;
  aviso.classList.remove("hidden");
}

/* ── entrar */

paineis.entrar.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  limparAvisos();

  const email = $("entrar-email").value.trim();
  const senha = $("entrar-senha").value;
  let ok = true;

  if (!RE_EMAIL.test(email)) {
    mostrarErro("entrar-email", "Digite um e-mail válido.");
    ok = false;
  }
  if (!senha) {
    mostrarErro("entrar-senha", "Digite sua senha.");
    ok = false;
  }
  if (!ok) return;

  const botao = paineis.entrar.querySelector('button[type="submit"]');
  botao.disabled = true;
  botao.textContent = "Entrando…";

  try {
    const resp = await fetch("/api/auth/entrar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, senha }),
    });
    const corpo = await resp.json();

    if (resp.ok) {
      // Sessão criada em cookie HttpOnly pelo servidor — nada é guardado aqui.
      window.location.href = destinoAposLogin;
      return;
    }
    avisarNoForm(paineis.entrar, corpo.erro || corpo.detail || "Não foi possível entrar.");
  } catch (erro) {
    avisarNoForm(paineis.entrar, `Sem resposta do servidor: ${erro.message}`);
  } finally {
    botao.disabled = false;
    botao.textContent = "Entrar";
  }
});

/* ── cadastrar */

paineis.cadastrar.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  limparAvisos();

  const nome = $("cad-nome").value.trim();
  const email = $("cad-email").value.trim();
  const senha = $("cad-senha").value;
  const senha2 = $("cad-senha2").value;
  const termos = $("cad-termos").checked;
  let ok = true;

  if (nome.length < 3) {
    mostrarErro("cad-nome", "Digite seu nome completo.");
    ok = false;
  }
  if (!RE_EMAIL.test(email)) {
    mostrarErro("cad-email", "Digite um e-mail válido.");
    ok = false;
  }
  if (senha.length < 8) {
    mostrarErro("cad-senha", "A senha precisa de pelo menos 8 caracteres.");
    ok = false;
  }
  if (senha2 !== senha) {
    mostrarErro("cad-senha2", "As senhas não são iguais.");
    ok = false;
  }
  if (!termos) {
    mostrarErro("cad-termos", "É preciso aceitar os Termos de Uso para criar a conta.");
    ok = false;
  }
  if (!ok) return;

  const botao = paineis.cadastrar.querySelector('button[type="submit"]');
  botao.disabled = true;
  botao.textContent = "Criando conta…";

  try {
    const resp = await fetch("/api/auth/cadastrar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nome, email, senha }),
    });
    const corpo = await resp.json();

    if (resp.status === 201) {
      window.location.href = destinoAposLogin;
      return;
    }
    if (resp.status === 409) {
      mostrarErro("cad-email", "Já existe uma conta com este e-mail.");
      return;
    }
    avisarNoForm(paineis.cadastrar, corpo.erro || corpo.detail || "Não foi possível criar a conta.");
  } catch (erro) {
    avisarNoForm(paineis.cadastrar, `Sem resposta do servidor: ${erro.message}`);
  } finally {
    botao.disabled = false;
    botao.textContent = "Criar conta";
  }
});

/* ── esqueci minha senha */

$("esqueci").addEventListener("click", async () => {
  limparAvisos();
  const email = $("entrar-email").value.trim();
  if (!RE_EMAIL.test(email)) {
    mostrarErro("entrar-email", "Digite seu e-mail acima para receber o link.");
    $("entrar-email").focus();
    return;
  }
  // A resposta é a mesma exista ou não a conta — dizer "não existe" entregaria
  // a lista de e-mails válidos a quem estiver testando.
  try {
    const resp = await fetch("/api/auth/recuperar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const corpo = await resp.json();
    if (!resp.ok) {
      avisarNoForm(paineis.entrar, corpo.erro || "Recuperação indisponível. Tente novamente mais tarde.");
      return;
    }
    avisarNoForm(paineis.entrar, corpo.mensagem || "Pedido registrado.");
  } catch (erro) {
    avisarNoForm(paineis.entrar, `Sem resposta do servidor: ${erro.message}`);
  }
});

/* ══════════════════════════════════════════════ assistente */

const chat = $("chat");
const botaoChat = $("abrir-chat");
const mensagens = $("chat-mensagens");
const sugestoes = $("chat-sugestoes");

const BOAS_VINDAS = "Oi! Eu sou o Spec, o mascote do Spectra. Como posso te ajudar hoje?";

// Respostas por regra: só entram quando a IA do servidor não está disponível
// (sem chave configurada, rede fora). Os rótulos também viram as sugestões.
// Os gatilhos já vêm no formato de normalizar(): sem acento nem pontuação.
const RESPOSTAS = [
  {
    gatilho: ["cadastr", "criar conta", "conta nova", "registr"],
    rotulo: "Como me cadastrar?",
    texto:
      "Clique em Cadastrar-se, no topo ou no meio da página. Você preenche nome, " +
      "e-mail e senha e já entra direto no painel. Se o servidor tiver login com " +
      "Google configurado, dá para usar essa opção também.",
  },
  {
    gatilho: ["esqueci", "senha", "recuperar", "redefinir"],
    rotulo: "Esqueci minha senha",
    texto:
      "Abra Entrar, digite seu e-mail no campo e clique em “Esqueci minha senha”. " +
      "O link de redefinição vai para esse endereço. Se ele não chegar, fale com o suporte.",
  },
  {
    gatilho: ["como funciona", "plataforma", "o que e o spectra", "o que e spectra", "produto", "spectra faz", "o que faz", "para que serve", "pra que serve"],
    rotulo: "Como funciona a plataforma?",
    texto:
      "Você cola um link e o Spectra investiga no seu lugar: a estrutura do " +
      "endereço, o certificado, listas públicas de golpes, a idade do domínio e " +
      "uma visita controlada à página, sem executar nada. O resultado é um laudo " +
      "com nota de risco de 0 a 100 e a explicação de cada sinal em português simples.",
  },
  {
    gatilho: ["preco", "custo", "quanto custa", "plano", "gratis"],
    rotulo: "Quanto custa?",
    texto:
      "Ainda não tenho a tabela de planos para te passar. Assim que ela existir, " +
      "aparece aqui e na página. Enquanto isso, dá para criar conta e rodar a " +
      "primeira análise.",
  },
  {
    gatilho: ["golpe", "phishing", "suspeit", "fraude", "clonad", "link", "confiavel"],
    rotulo: "Recebi um link suspeito",
    texto:
      "Não clique nem digite nenhum dado até conferir. Crie uma conta, cole o endereço " +
      "em Verificar e o Spectra mostra a nota de risco e o que fazer. Desconfie de " +
      "pressa, prêmio fácil e endereços parecidos com os de empresas conhecidas.",
  },
  {
    gatilho: ["suporte", "contato", "atendente", "falar com", "whatsapp", "e mail", "email"],
    rotulo: "Falar com o suporte",
    texto:
      "O atendimento é feito aqui mesmo, pela plataforma: me pergunte o que precisar e, " +
      "com uma conta, você também pode publicar sua dúvida no Explorar ou mandar " +
      "mensagem em Conversas.",
  },
  {
    gatilho: ["posso fazer", "da pra fazer", "da para fazer", "funcionalidade", "recursos"],
    rotulo: "O que posso fazer aqui?",
    texto:
      "Com uma conta, você cola um link em Verificar e recebe um laudo com nota de risco " +
      "e explicação em português simples. Em Visão Geral vê os números das suas análises, " +
      "em Histórico encontra o que já verificou e em Aprender descobre como reconhecer " +
      "golpes. Explorar e Blog reúnem a comunidade, com publicações, conversas e desafios.",
  },
];

// Conversa curta. Vem depois dos assuntos: "oi, esqueci a senha" é sobre a senha.
// Palavra inteira, senão "oi" casaria com "dois" e "noite".
const CONVERSA = [
  {
    gatilho: /\b(oi+|ola|opa|e ai|eai|hey|hello|salve|bom dia|boa tarde|boa noite|tudo bem|tudo bom|como vai)\b/,
    texto:
      "Oi! Tudo bem? Posso explicar como o Spectra analisa links, ajudar com sua conta " +
      "ou dizer o que fazer com um link suspeito. Por onde quer começar?",
  },
  {
    gatilho: /\b(obrigad[oa]|brigad[oa]|valeu|vlw|agradeco|thanks)\b/,
    texto: "Por nada! Se surgir outra dúvida, é só perguntar.",
  },
  {
    gatilho: /\b(tchau|ate mais|ate logo|falou|flw|adeus)\b/,
    texto: "Até mais! Antes de clicar num link estranho, passe ele pelo Spectra.",
  },
  {
    gatilho: /\b(quem e (voce|vc|tu)|seu nome|(voce|vc) se chama|(voce|vc) e (uma |um )?(ia|robo|bot|humano|pessoa))\b/,
    texto:
      "Sou o Spec, o robô-guardião e assistente do Spectra. No momento respondo com um roteiro de perguntas " +
      "frequentes, então me saio melhor em dúvidas sobre a conta e sobre como a análise funciona.",
  },
  {
    gatilho: /\b(ajuda|ajudar|help|socorro|duvida)\b/,
    texto:
      "Claro! Posso explicar como o Spectra funciona, ajudar com cadastro e senha ou " +
      "orientar sobre um link suspeito. Qual desses é o seu caso?",
  },
  {
    gatilho: /^(ok|okay|beleza|blz|certo|entendi|legal|show|perfeito|otimo)$/,
    texto: "Combinado! Se precisar de mais alguma coisa, é só chamar.",
  },
];

const PADRAO =
  "Essa eu ainda não consigo responder por aqui. Posso explicar como o Spectra " +
  "funciona, ajudar com cadastro e senha ou orientar sobre um link suspeito. " +
  "Tente reformular a pergunta ou enviar de novo em instantes.";

function balao(texto, autor) {
  const linha = document.createElement("div");
  const bolha = document.createElement("div");

  bolha.textContent = texto;
  bolha.className =
    "max-w-[85%] whitespace-pre-wrap rounded-lg px-3.5 py-2.5 text-sm leading-relaxed " +
    (autor === "bot"
      ? "self-start bg-sup-2 text-txt-2 rounded-bl-sm"
      : "self-end bg-marca text-sobre-marca rounded-br-sm");

  linha.className = "flex flex-col";
  linha.append(bolha);
  mensagens.append(linha);
  mensagens.scrollTop = mensagens.scrollHeight;
  return bolha;
}

function digitando() {
  const bolha = balao("…", "bot");
  bolha.classList.add("text-txt-3");
  return bolha;
}

function normalizar(texto) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function responderPorRegra(pergunta) {
  const alvo = normalizar(pergunta);
  const achada =
    RESPOSTAS.find((r) => r.gatilho.some((g) => alvo.includes(g))) ||
    CONVERSA.find((r) => r.gatilho.test(alvo));
  return achada ? achada.texto : PADRAO;
}

// Conversa enviada à IA (/api/assistente), que responde em streaming.
const historicoIA = [];
// Vira falso no primeiro 503: daí em diante, só as regras locais.
let iaDisponivel = true;
let respondendo = false;

/* Pede a resposta à IA e escreve na bolha conforme o texto chega.
 * Devolve o texto completo, ou null quando é para usar as regras locais.
 * O texto entra sempre por textContent: o que o modelo gera nunca vira HTML. */
async function perguntarIA(bolha) {
  const resp = await fetch("/api/assistente", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contexto: "inicio",
      historico: historicoIA.slice(-16).map((m) => ({ papel: m.papel, texto: m.texto.slice(0, 8000) })),
    }),
  });
  if (resp.status === 503) {
    iaDisponivel = false;
    return null;
  }
  if (resp.status === 429) {
    const corpo = await resp.json().catch(() => ({}));
    return corpo.erro || "Muitas perguntas em pouco tempo. Aguarde alguns minutos.";
  }
  if (!resp.ok || !resp.body) return null;

  const leitor = resp.body.getReader();
  const decodificador = new TextDecoder();
  let texto = "";
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    texto += decodificador.decode(value, { stream: true });
    bolha.textContent = texto;
    bolha.classList.remove("text-txt-3");
    mensagens.scrollTop = mensagens.scrollHeight;
  }
  texto += decodificador.decode();
  return texto.trim() ? texto : null;
}

async function enviar(texto, opcoes = {}) {
  const pergunta = texto.trim();
  if (!pergunta || respondendo) return;

  balao(pergunta, "eu");
  $("chat-campo").value = "";
  historicoIA.push({ papel: "usuario", texto: pergunta });

  respondendo = true;
  // Leitor de tela espera a resposta terminar em vez de ler cada pedaço.
  mensagens.setAttribute("aria-busy", "true");
  const espera = digitando();
  let resposta = null;
  try {
    if (iaDisponivel) resposta = await perguntarIA(espera);
  } catch {
    resposta = null;  // rede fora: as regras locais respondem
  }
  if (resposta === null) {
    if (!iaDisponivel) await new Promise((r) => setTimeout(r, 450));
    resposta = responderPorRegra(pergunta);
  }
  espera.textContent = resposta;
  espera.classList.remove("text-txt-3");
  const ouvir = window.SpectraMascote?.ouvir(espera, resposta);
  // Perguntou falando: o Spec responde falando.
  if (opcoes.porVoz && ouvir) ouvir.click();
  historicoIA.push({ papel: "assistente", texto: resposta });
  mensagens.scrollTop = mensagens.scrollHeight;
  mensagens.removeAttribute("aria-busy");
  respondendo = false;
}

function montarSugestoes() {
  sugestoes.replaceChildren();
  for (const item of RESPOSTAS.slice(0, 3)) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.textContent = item.rotulo;
    chip.className =
      "rounded-full border border-linha-forte px-3 py-1.5 text-xs text-txt-2 " +
      "transition hover:border-marca hover:text-marca-claro " +
      "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-claro";
    chip.addEventListener("click", () => enviar(item.rotulo));
    sugestoes.append(chip);
  }
}

function alternarChat(abrir) {
  chat.hidden = !abrir;
  botaoChat.setAttribute("aria-expanded", String(abrir));
  if (abrir) {
    if (!mensagens.childElementCount) {
      window.SpectraMascote?.ouvir(balao(BOAS_VINDAS, "bot"), BOAS_VINDAS);
      montarSugestoes();
    }
    $("chat-campo").focus();
  } else {
    window.SpectraMascote?.parar();
    botaoChat.focus();
  }
}

botaoChat.addEventListener("click", () => alternarChat(chat.hidden));
$("fechar-chat").addEventListener("click", () => alternarChat(false));

// Falar com o Spec: o microfone fica ao lado do botão de enviar.
window.SpectraMascote?.microfone($("chat-form"), $("chat-campo"), enviar);

$("chat-form").addEventListener("submit", (evento) => {
  evento.preventDefault();
  enviar($("chat-campo").value);
});

document.addEventListener("keydown", (evento) => {
  if (evento.key === "Escape" && !chat.hidden) alternarChat(false);
});

/* ══════════════════════════════════════════════ estado vindo do servidor */

const MOTIVOS = {
  google_vinculo_necessario: 'Já existe uma conta com este e-mail. Entre com sua senha e conecte o Google no seu perfil.',
  google_vinculo_invalido: 'Não foi possível conectar esta conta Google. Use a mesma conta de e-mail do perfil.',
  google_reautenticar: 'Entre novamente com sua senha e conecte o Google pelo perfil em até dez minutos.',
  google_indisponivel: "O login com Google não está configurado neste servidor.",
  google_cancelado: "Login com Google cancelado.",
  google_estado: "A volta do Google não confere. Tente entrar de novo.",
  google_falhou: "Não foi possível concluir o login com Google.",
  google_email_nao_verificado:
    "O Google não confirmou o e-mail desta conta. Verifique o e-mail no Google ou entre com e-mail e senha.",
};

const motivo = new URLSearchParams(location.search).get("erro");
// Quem chega de uma tela protegida (?erro=entre_primeiro) vê a página inicial
// normal, sem faixa e sem janela: o acesso só abre quando a pessoa clica em
// "Entrar" ou "Cadastrar-se". A faixa fica só para erros do login com Google.
if (motivo && MOTIVOS[motivo]) {
  const faixa = $("faixa-erro");
  faixa.textContent = MOTIVOS[motivo];
  faixa.hidden = false;
}

// Quem já tem sessão não precisa ver a porta de entrada.
fetch("/api/auth/eu")
  .then((r) => r.json())
  .then(({ usuario }) => {
    if (!usuario) return;
    for (const botao of document.querySelectorAll("[data-abrir]")) {
      botao.textContent = "Abrir painel";
      botao.dataset.abrir = "";
      botao.addEventListener("click", () => { window.location.href = destinoAposLogin; }, true);
    }
  })
  .catch(() => {});

/* ══════════════════════════════════════════════ caminhos e manchete
 *
 * A geração vive em caminhos.js, compartilhada com o painel.
 */

desenharCaminhosFlutuantes($("caminhos-a"), 1);
desenharCaminhosFlutuantes($("caminhos-b"), -1);

const manchete = $("manchete");
if (manchete) animarPorLetra(manchete, manchete.dataset.texto, { atrasoInicial: 0.12 });

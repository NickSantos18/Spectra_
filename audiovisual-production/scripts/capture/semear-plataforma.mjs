// Semeia o banco de DEMONSTRAÇÃO do vídeo 2 (dados/video.db).
//
// Tudo passa pelas mesmas rotas da API que a interface usa, num servidor LOCAL
// isolado: o banco de produção não é tocado. As contas e os textos da comunidade
// são fictícios (nomes inventados, e-mails @exemplo.com.br); as análises do
// histórico são reais, feitas pelo servidor local com o código publicado.
// As senhas são aleatórias e nunca são impressas nem gravadas: cada conta só
// guarda o estado de login em .sessoes/ (fora do git).
//
//   1. suba o servidor:  launch "spectra-video" (porta 8012, SPECTRA_BD=dados/video.db)
//   2. node scripts/capture/semear-plataforma.mjs

import { chromium } from "playwright-core";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import path from "node:path";

const LOCAL = process.env.SPECTRA_LOCAL || "http://localhost:8012";
const EDGE = process.env.EDGE_PATH || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const REPO = path.resolve("..");
const SESSOES = path.resolve(".sessoes");
const PYTHON = path.join(REPO, ".venv", "Scripts", "python.exe");

export const CONTAS = {
  equipe: { nome: "Equipe Spectra", email: "equipe.demo@exemplo.com.br", bio: "Conta oficial do Spectra: artigos, reels e avisos sobre golpes." },
  lucas: { nome: "Lucas Martins", email: "lucas.demo@exemplo.com.br", bio: "Estudante de segurança da informação. Todo link suspeito passa pelo Spectra antes de eu abrir." },
  ana: { nome: "Ana Ribeiro", email: "ana.demo@exemplo.com.br", bio: "Professora. Ensino meus alunos a desconfiar de link com pressa." },
  bruno: { nome: "Bruno Costa", email: "bruno.demo@exemplo.com.br", bio: "Analista de suporte. Já vi muito golpe do falso técnico." },
  carla: { nome: "Carla Mendes", email: "carla.demo@exemplo.com.br", bio: "Comerciante. Confiro o recebedor antes de pagar qualquer QR Code." },
  diego: { nome: "Diego Alves", email: "diego.demo@exemplo.com.br", bio: "Desenvolvedor e entusiasta de privacidade." },
  julia: { nome: "Júlia Rocha", email: "julia.demo@exemplo.com.br", bio: "Jornalista. Coleciono prints de golpes para alertar a família." },
};

// Quem publica cada post do feed (reels/posts-feed.json), do mais antigo ao mais novo.
// O último a publicar aparece no topo do feed.
const AUTORES_FEED = {
  "feed-09-atualize": "diego",
  "feed-06-wifi-publico": "julia",
  "feed-04-duas-etapas": "bruno",
  "feed-10-vazamento": "ana",
  "feed-03-senha-fraca": "diego",
  "feed-08-loja-falsa": "julia",
  "feed-05-falso-suporte": "bruno",
  "feed-07-qr-code-falso": "carla",
  "feed-01-pix-falso": "ana",
  "feed-02-whatsapp-clonado": "lucas",
};
// Sem foto: um post só de texto também faz parte do feed (e cabe no limite de envios).
const SEM_FOTO = new Set(["feed-09-atualize"]);

const CURTIDAS = {
  "feed-02-whatsapp-clonado": ["ana", "bruno", "carla", "julia", "diego"],
  "feed-01-pix-falso": ["lucas", "carla", "julia"],
  "feed-07-qr-code-falso": ["lucas", "ana", "diego"],
  "feed-05-falso-suporte": ["ana", "julia"],
  "feed-08-loja-falsa": ["carla", "bruno"],
  "feed-03-senha-fraca": ["lucas"],
};
const COMENTARIOS = [
  ["feed-02-whatsapp-clonado", "ana", "Ativei agora, valeu pela dica! 🙌"],
  ["feed-02-whatsapp-clonado", "bruno", "Isso evita muita dor de cabeça. E nunca passe o código de 6 dígitos para ninguém."],
  ["feed-01-pix-falso", "lucas", "Minha tia quase caiu nesse semana passada."],
  ["feed-01-pix-falso", "carla", "Comprovante por foto é o clássico. Sempre confiro no app do banco."],
  ["feed-07-qr-code-falso", "diego", "Sempre confiro o nome do recebedor antes de confirmar."],
  ["feed-08-loja-falsa", "ana", "Preço bom demais é sempre o primeiro sinal."],
];
const SEGUE = {
  lucas: ["equipe", "ana", "bruno", "carla", "diego", "julia"],
  ana: ["equipe", "lucas", "julia"],
  bruno: ["equipe", "lucas"],
  carla: ["equipe", "lucas", "ana"],
  diego: ["equipe", "bruno"],
  julia: ["equipe", "lucas", "ana"],
};
const CONVERSAS = [
  ["ana", "lucas", "Oi, Lucas! Vi seu post sobre o WhatsApp e já ativei a confirmação em duas etapas 🙌"],
  ["lucas", "ana", "Que bom! E aquele SMS do \"banco\" que você recebeu, colou no Spectra?"],
  ["ana", "lucas", "Colei! Deu risco crítico 😱 Ainda bem que não abri."],
  ["bruno", "lucas", "Lucas, viu o desafio novo do Raio-X do link? Fiz 100 pontos na primeira fase."],
];
// Links analisados pelo Lucas (análises reais, feitas pelo servidor local).
const ANALISES = [
  "https://www.gov.br/pt-br",
  "http://nubank-desbloqueio-pix.top/regularizar",
  "https://github.com/login",
  "http://itau-atualizacao.top@203.0.113.7/login/senha/atualizar-cpf.exe",
  "https://bit.ly/premio-relampago",
  "http://g00gle-seguranca.xyz/verificar",
  "https://www.mercadolivre.com.br",
  "http://malware.wicar.org/data/eicar.com",
];
const AVISO = {
  titulo: "Novos desafios no ar",
  texto: "Cinco jogos para treinar o olhar contra golpes: Caça aos sinais, Protege ou arrisca, Linha do tempo, Ligue os pontos e Raio-X do link. Acesse Explorar → Desafios.",
};

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

/** Chama a API de dentro da página (mesma origem, como a interface faz). Respeita 429. */
async function api(pagina, metodo, url, corpo, opcoes = {}) {
  return pagina.evaluate(async ({ metodo, url, corpo, opcoes }) => {
    for (let tentativa = 0; tentativa < 6; tentativa++) {
      const init = { method: metodo, headers: {} };
      if (opcoes.base64) {
        const bytes = Uint8Array.from(atob(opcoes.base64), (c) => c.charCodeAt(0));
        init.body = new Blob([bytes], { type: opcoes.tipo });
        init.headers["Content-Type"] = opcoes.tipo;
      } else if (corpo !== undefined) {
        init.body = JSON.stringify(corpo);
        init.headers["Content-Type"] = "application/json";
      }
      const r = await fetch(url, init);
      if (r.status === 429) {
        const segundos = Number(r.headers.get("Retry-After")) || 60;
        await new Promise((ok) => setTimeout(ok, (segundos + 2) * 1000));
        continue;
      }
      let dados = null;
      try { dados = await r.json(); } catch { /* sem corpo */ }
      return { status: r.status, dados };
    }
    return { status: 429, dados: null };
  }, { metodo, url, corpo, opcoes });
}

function exigir(resposta, rotulo) {
  if (resposta.status >= 400) throw new Error(`${rotulo}: HTTP ${resposta.status} ${JSON.stringify(resposta.dados)}`);
  return resposta.dados;
}

async function main() {
  await mkdir(SESSOES, { recursive: true });
  const feed = JSON.parse(await readFile("reels/posts-feed.json", "utf8")).posts;
  const blog = (await readFile("reels/posts-blog.md", "utf8"))
    .split(/\n---\n/)
    .map((bloco) => {
      const video = bloco.match(/vídeo `([^`]+\.mp4)`/)?.[1];
      const titulo = bloco.match(/\*\*Título:\*\*\s*(.+)/)?.[1]?.trim();
      const texto = bloco.split(/\*\*Texto:\*\*/)[1]?.trim();
      return video && titulo && texto ? { video, titulo, texto } : null;
    })
    .filter(Boolean);
  if (blog.length !== 3) throw new Error(`esperava 3 posts do blog, li ${blog.length}`);

  const navegador = await chromium.launch({ executablePath: EDGE, headless: true });
  const paginas = {};
  const ids = {};

  // 1) contas (cada uma no seu contexto, com o próprio cookie de sessão)
  for (const [chave, conta] of Object.entries(CONTAS)) {
    const ctx = await navegador.newContext({ viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage();
    await p.goto(`${LOCAL}/privacidade`, { waitUntil: "domcontentloaded" });
    const senha = `Demo-${randomBytes(12).toString("hex")}-Aa9!`;
    const r = await api(p, "POST", "/api/auth/cadastrar", { nome: conta.nome, email: conta.email, senha });
    ids[chave] = exigir(r, `cadastro ${chave}`).usuario.id;
    exigir(await api(p, "PUT", "/api/perfil", { nome: conta.nome, bio: conta.bio, foto: "" }), `perfil ${chave}`);
    paginas[chave] = p;
    console.log("conta", conta.nome);
  }

  // 2) a conta da equipe vira admin master (pelo terminal, como no servidor de verdade)
  execFileSync(PYTHON, ["-m", "spectra_link_guard.admin", "master", CONTAS.equipe.email], {
    cwd: REPO,
    env: { ...process.env, SPECTRA_BD: "dados/video.db", PYTHONPATH: "backend", PYTHONIOENCODING: "utf-8" },
    stdio: "inherit",
  });

  // 3) quem segue quem
  for (const [quem, lista] of Object.entries(SEGUE)) {
    for (const alvo of lista) exigir(await api(paginas[quem], "POST", `/api/usuarios/${ids[alvo]}/seguir`), `seguir ${quem}→${alvo}`);
  }

  // 4) blog: os três reels como capa + um aviso importante (nasce fixado)
  for (const post of blog) {
    const bytes = await readFile(path.join("output", post.video));
    const midia = exigir(await api(paginas.equipe, "POST", "/api/midias", undefined, { base64: bytes.toString("base64"), tipo: "video/mp4" }), `vídeo ${post.video}`);
    exigir(await api(paginas.equipe, "POST", "/api/comunidade/blog", { titulo: post.titulo, texto: post.texto, midias: [midia.id] }), `blog ${post.titulo}`);
    console.log("blog", post.titulo);
  }
  exigir(await api(paginas.equipe, "POST", "/api/comunidade/aviso", AVISO), "aviso");

  // 5) feed: dez publicações com fotos, na ordem em que aparecem
  const posts = {};
  for (const [id, autor] of Object.entries(AUTORES_FEED)) {
    const post = feed.find((x) => x.id === id);
    const midias = [];
    if (!SEM_FOTO.has(id)) {
      const bytes = await readFile(path.join("feed-fotos", `${id}.jpg`));
      midias.push(exigir(await api(paginas[autor], "POST", "/api/midias", undefined, { base64: bytes.toString("base64"), tipo: "image/jpeg" }), `foto ${id}`).id);
    }
    posts[id] = exigir(await api(paginas[autor], "POST", "/api/comunidade/forum", { titulo: post.titulo, texto: post.texto, midias }), `post ${id}`).id;
    console.log("feed", id, "por", CONTAS[autor].nome);
    await espera(1200); // horários diferentes entre os posts
  }

  // 6) curtidas e comentários (geram as notificações do sininho)
  for (const [id, quem] of Object.entries(CURTIDAS)) {
    for (const pessoa of quem) exigir(await api(paginas[pessoa], "POST", `/api/publicacoes/${posts[id]}/curtida`), `curtida ${id}`);
  }
  for (const [id, quem, texto] of COMENTARIOS) {
    exigir(await api(paginas[quem], "POST", `/api/publicacoes/${posts[id]}/respostas`, { texto }), `comentário ${id}`);
  }

  // 7) conversas (só entre quem tem vínculo)
  for (const [de, para, texto] of CONVERSAS) {
    exigir(await api(paginas[de], "POST", `/api/chat/${ids[para]}`, { texto }), `mensagem ${de}→${para}`);
    await espera(800);
  }

  // 8) análises reais do Lucas (histórico e Visão geral)
  for (const url of ANALISES) {
    const r = exigir(await api(paginas.lucas, "POST", "/api/analisar", { url }), `análise ${url}`);
    console.log("análise", r.nivel, r.risco, url);
  }

  // 9) guarda o login de cada conta para as capturas
  for (const [chave, p] of Object.entries(paginas)) {
    await writeFile(path.join(SESSOES, `${chave}.json`), JSON.stringify(await p.context().storageState()));
  }
  await writeFile(path.join(SESSOES, "ids.json"), JSON.stringify({ ids, posts }, null, 2));
  await navegador.close();
  console.log("pronto: banco de demonstração semeado");
}

main().catch((erro) => {
  console.error(erro);
  process.exit(1);
});

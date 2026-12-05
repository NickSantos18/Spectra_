// Captura as interações REAIS do vídeo 2 (Além do laudo) com Playwright + Edge.
//
// Roda contra o servidor LOCAL de demonstração (dados/video.db, semeado por
// semear-plataforma.mjs), logado com as contas fictícias de .sessoes/.
// * Um cursor desenhado é injetado só no navegador da captura, para quem assiste
//   ver onde se clica. O site não é alterado.
// * A pergunta ao Spec é repassada ao assistente do site publicado (rota pública,
//   sem cookie), então a resposta mostrada é real.
//
//   node scripts/capture/capturar-plataforma.mjs [blog aprender admin explorar conversas
//        jogo-marcar jogo-classificar jogo-ordem jogo-combinar jogo-apontar spec historico
//        acessibilidade publicar]
//
// Saída: public/captures/plataforma/<parte>.webm e marcas.json (momentos-chave de cada gravação)

import { chromium } from "playwright-core";
import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";

const LOCAL = process.env.SPECTRA_LOCAL || "http://localhost:8012";
const SITE = process.env.SPECTRA_SITE || "https://spectra-jo6j.onrender.com";
const EDGE = process.env.EDGE_PATH || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const SAIDA = path.resolve("public/captures/plataforma");
const TMP = path.resolve("public/captures/_video");
const VIEWPORT = { width: 1920, height: 1080 };
const PARTES = process.argv.slice(2);
const quer = (parte) => PARTES.length === 0 || PARTES.includes(parte);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// Cursor desenhado (seta clara com contorno escuro) e um anel a cada clique.
const CURSOR = `(() => {
  if (window.__cursorDemo) return; window.__cursorDemo = true;
  const criar = () => {
    const c = document.createElement('div');
    c.style.cssText = 'position:fixed;left:0;top:0;width:30px;height:30px;z-index:2147483647;pointer-events:none;transform:translate(-200px,-200px)';
    c.innerHTML = '<svg width="30" height="30" viewBox="0 0 24 24"><path d="M5 2.5l14 9.2-6.3 1.3-3.4 6.4z" fill="#E7EEF0" stroke="#070B14" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    document.documentElement.appendChild(c);
    const st = document.createElement('style');
    st.textContent = '@keyframes __clique{from{transform:scale(.3);opacity:.95}to{transform:scale(1.5);opacity:0}}';
    document.documentElement.appendChild(st);
    addEventListener('mousemove', (e) => { c.style.transform = 'translate(' + (e.clientX - 5) + 'px,' + (e.clientY - 3) + 'px)'; }, true);
    addEventListener('mousedown', (e) => {
      const r = document.createElement('div');
      r.style.cssText = 'position:fixed;left:' + (e.clientX - 20) + 'px;top:' + (e.clientY - 20) + 'px;width:40px;height:40px;border-radius:50%;border:2px solid #3FB6BB;z-index:2147483646;pointer-events:none;animation:__clique .55s ease-out forwards';
      document.documentElement.appendChild(r); setTimeout(() => r.remove(), 600);
    }, true);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', criar); else criar();
})();`;

// ── movimentos naturais ─────────────────────────────────────────────────────
async function mover(p, x, y, passos) {
  const { x: x0, y: y0 } = p.__pos;
  const n = passos ?? Math.max(14, Math.min(42, Math.round(Math.hypot(x - x0, y - y0) / 24)));
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    await p.mouse.move(x0 + (x - x0) * e, y0 + (y - y0) * e);
    await espera(11);
  }
  p.__pos = { x, y };
}
const alvo = (p, a) => (typeof a === "string" ? p.locator(a).first() : a);
async function centro(p, a, tentativa = 0) {
  const l = alvo(p, a);
  await l.waitFor({ state: "visible", timeout: 30000 });
  const b = await l.boundingBox();
  // Fora da tela: rola uma vez só. Elementos fixos no topo (sino, tema) ficam como estão.
  if (tentativa === 0 && (b.y < 0 || b.y + b.height > VIEWPORT.height)) {
    await l.scrollIntoViewIfNeeded();
    await espera(400);
    return centro(p, a, 1);
  }
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}
async function clicar(p, a, pausa = 320) {
  const { x, y } = await centro(p, a);
  await mover(p, x, y);
  await espera(pausa);
  await p.mouse.down();
  await espera(70);
  await p.mouse.up();
  await espera(280);
}
async function sobrevoar(p, a, pausa = 300) {
  const { x, y } = await centro(p, a);
  await mover(p, x, y);
  await espera(pausa);
}
/** Rola com a roda do mouse, em passos pequenos (rolagem suave). */
async function rolar(p, total, ms = 1600) {
  const passos = Math.max(12, Math.round(ms / 18));
  for (let i = 0; i < passos; i++) {
    await p.mouse.wheel(0, total / passos);
    await espera(18);
  }
}
/** Rola até que o topo do elemento fique a `fracao` da altura da tela. */
async function rolarAte(p, a, fracao = 0.25, ms = 1800) {
  const l = alvo(p, a);
  await l.waitFor({ state: "attached", timeout: 30000 });
  const topo = await l.evaluate((el) => el.getBoundingClientRect().top);
  await rolar(p, topo - VIEWPORT.height * fracao, ms);
  await espera(250);
}
async function digitar(p, texto, atraso = 45) {
  await p.keyboard.type(texto, { delay: atraso });
}

// ── gravação ─────────────────────────────────────────────────────────────────
let marcas = {};
async function gravar(navegador, conta, nome, acao, opcoes = {}) {
  await rm(TMP, { recursive: true, force: true });
  const ctx = await navegador.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 1,
    colorScheme: "dark",
    storageState: path.resolve(".sessoes", `${conta}.json`),
    recordVideo: { dir: TMP, size: VIEWPORT },
  });
  await ctx.addInitScript(CURSOR);
  if (opcoes.assistentePublicado) {
    await ctx.route("**/api/assistente", async (rota) => {
      const resposta = await fetch(`${SITE}/api/assistente`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: rota.request().postData(),
      });
      await rota.fulfill({ status: resposta.status, contentType: resposta.headers.get("content-type") || "text/plain", body: await resposta.text() });
    });
  }
  const p = await ctx.newPage();
  const t0 = Date.now();
  const m = {};
  const marca = (rotulo) => { m[rotulo] = Number(((Date.now() - t0) / 1000).toFixed(2)); };
  p.__pos = { x: 1500, y: 620 };
  try {
    await acao(p, marca);
    marca("fim");
  } finally {
    await ctx.close(); // o arquivo de vídeo só é finalizado aqui
  }
  const [arquivo] = await readdir(TMP);
  await rename(path.join(TMP, arquivo), path.join(SAIDA, `${nome}.webm`));
  await rm(TMP, { recursive: true, force: true });
  marcas[nome] = m;
  await writeFile(path.join(SAIDA, "marcas.json"), JSON.stringify(marcas, null, 2));
  console.log("captura", nome, JSON.stringify(m));
}

async function abrir(p, rota, espera_ = 1200) {
  await p.goto(`${LOCAL}${rota}`, { waitUntil: "networkidle", timeout: 120000 });
  await espera(espera_);
  await p.mouse.move(p.__pos.x, p.__pos.y); // o cursor aparece onde o mouse está
}

// ── partes ───────────────────────────────────────────────────────────────────
const PARTES_CAPTURA = {
  async blog(p, marca) {
    await abrir(p, "/painel/blog", 1800);
    marca("pronto");
    await espera(2200); // aviso fixado no topo + primeiro artigo
    await rolarAte(p, ".post-midias video", 0.12, 2600);
    marca("video");
    await clicar(p, ".post-midias video");
    await p.evaluate(() => {
      const v = document.querySelector(".post-midias video");
      v.muted = true;
      if (v.paused) return v.play();
    }).catch(() => {});
    marca("tocando");
    await mover(p, 1700, 760, 30);
    await espera(9000);
  },

  async aprender(p, marca) {
    await abrir(p, "/painel/aprender", 1500);
    marca("pronto");
    await espera(1500);
    for (let i = 0; i < 4; i++) {
      await rolar(p, 520, 1500);
      await espera(1100);
    }
    marca("glossario");
    await espera(1200);
  },

  async admin(p, marca) {
    await abrir(p, "/admin", 2200);
    marca("pronto");
    await espera(2200);
    await clicar(p, "[data-aba=usuarios]");
    marca("usuarios");
    await espera(2600);
    await rolar(p, 380, 1300);
    await espera(1200);
    await clicar(p, "[data-aba=blog]");
    marca("blog");
    await espera(1500);
    await rolarAte(p, "#adm-publicacoes", 0.3, 1700);
    await espera(1300);
    const desafixar = p.locator("#adm-publicacoes [data-fixar]", { hasText: "Desafixar" }).first();
    await clicar(p, desafixar);
    marca("desafixou");
    await espera(1800);
    await rolar(p, -2000, 900);
    await clicar(p, "[data-aba=registro]");
    marca("registro");
    await espera(2600);
  },

  async explorar(p, marca) {
    await abrir(p, "/painel/explorar#feed", 1800);
    // Regravação: se a curtida do quarto post já existe, desfaz antes (pela API) e recarrega.
    const curtirQuarto = p.locator("#lista-publicacoes > .social-card").nth(3).locator(".botao-curtir");
    if ((await curtirQuarto.getAttribute("aria-pressed")) === "true") {
      const id = await curtirQuarto.getAttribute("data-curtir");
      await p.evaluate((x) => fetch(`/api/publicacoes/${x}/curtida`, { method: "DELETE" }), id);
      await p.reload({ waitUntil: "networkidle" });
      await espera(1500);
      await p.mouse.move(p.__pos.x, p.__pos.y);
    }
    marca("pronto");
    await espera(1800);
    await rolarAte(p, "#lista-publicacoes > .social-card:nth-child(2)", 0.1, 2200);
    marca("pix");
    await espera(700);
    const segundo = p.locator("#lista-publicacoes > .social-card").nth(1);
    await clicar(p, segundo.locator(".post-acoes button", { hasText: "Comentários" }));
    marca("comentarios");
    await espera(2400);
    await rolarAte(p, "#lista-publicacoes > .social-card:nth-child(4)", 0.12, 2400);
    const quarto = p.locator("#lista-publicacoes > .social-card").nth(3);
    await espera(500);
    await clicar(p, quarto.locator(".botao-curtir"));
    marca("curtiu");
    await espera(1200);
    await sobrevoar(p, quarto.locator("[data-seguir]"), 700);
    marca("seguir");
    await clicar(p, "[data-sino]");
    marca("sino");
    await espera(3200);
  },

  async conversas(p, marca) {
    await abrir(p, "/painel/explorar#conversas", 1800);
    marca("pronto");
    await espera(900);
    await clicar(p, p.locator("#contatos .contato", { hasText: "Ana Ribeiro" }));
    marca("aberta");
    await espera(1600);
    await clicar(p, "#mensagem");
    await digitar(p, "Boa! Manda esse print pra sua turma também ", 38);
    await clicar(p, "#emoji");
    await espera(500);
    await clicar(p, p.locator("#emojis button", { hasText: "👏" }));
    await espera(400);
    await p.keyboard.press("Enter");
    marca("enviou");
    await espera(1700);
    const ultima = p.locator(".balao-linha.minha").last();
    await sobrevoar(p, ultima.locator(".balao"), 600);
    await clicar(p, ultima.locator(".balao-acao[aria-label=\"Editar mensagem\"]"));
    marca("editando");
    await espera(500);
    await p.keyboard.press("Control+A");
    await digitar(p, "Boa! Manda esse print pra turma toda 👏", 34);
    await p.keyboard.press("Enter");
    marca("editada");
    await mover(p, 1500, 860, 24);
    await espera(2600);
  },

  async "jogo-marcar"(p, marca) {
    await abrirJogo(p, "Caça aos sinais", marca);
    for (const trecho of ["sua conta será BLOQUEADA em 24h", "nubank-desbloqueio-pix.top", "e informe sua senha e o código que chegar por SMS."]) {
      await clicar(p, p.locator(".trecho", { hasText: trecho }), 260);
      await espera(300);
    }
    await clicar(p, p.locator(".jogo-conferir", { hasText: "Conferir sinais" }));
    marca("conferiu");
    await espera(3200);
  },

  async "jogo-classificar"(p, marca) {
    await abrirJogo(p, "Protege ou arrisca", marca);
    const protege = ["cafe-quente-na-varanda-azul", "gerada pelo gerenciador"];
    for (let i = 0; i < 5; i++) {
      const texto = (await p.locator(".jogo-carta-texto").first().textContent()) || "";
      const botao = protege.some((t) => texto.includes(t)) ? ".jogo-protege" : ".jogo-arrisca";
      await clicar(p, botao, 240);
      await espera(520);
    }
    await clicar(p, p.locator(".jogo-conferir", { hasText: "Conferir pilhas" }));
    marca("conferiu");
    await espera(3200);
  },

  async "jogo-ordem"(p, marca) {
    await abrirJogo(p, "Linha do tempo", marca);
    const ordem = ["08:10", "08:14", "08:16", "08:20"];
    for (let pos = 0; pos < ordem.length; pos++) {
      for (let guarda = 0; guarda < 4; guarda++) {
        const textos = await p.locator(".jogo-evento .jogo-evento-texto").allTextContents();
        const atual = textos.findIndex((t) => t.startsWith(ordem[pos]));
        if (atual <= pos) break;
        await clicar(p, p.locator(`.jogo-evento button[aria-label^="Subir: ${ordem[pos]}"]`), 180);
        await espera(380);
      }
    }
    await clicar(p, p.locator(".jogo-conferir", { hasText: "Conferir a ordem" }));
    marca("conferiu");
    await espera(3200);
  },

  async "jogo-combinar"(p, marca) {
    await abrirJogo(p, "Ligue os pontos", marca);
    const pares = [
      ["Senha de um funcionário vazou", "Verificação em duas etapas"],
      ["Ransomware trancou os arquivos", "Backup testado e guardado fora da rede"],
      ["Ex-funcionário ainda tem acesso", "Contas individuais, removidas na saída"],
      ["Falha conhecida no sistema", "Atualização pelo canal oficial"],
    ];
    for (const [ameaca, defesa] of pares) {
      await clicar(p, p.locator(".jogo-no-item", { hasText: ameaca }), 200);
      await clicar(p, p.locator(".jogo-no-alvo", { hasText: defesa }), 200);
      await espera(250);
    }
    await clicar(p, p.locator(".jogo-conferir", { hasText: "Conferir ligações" }));
    marca("conferiu");
    await espera(3200);
  },

  async "jogo-apontar"(p, marca) {
    await abrirJogo(p, "Raio-X do link", marca);
    await espera(1600); // o relógio correndo
    await clicar(p, p.locator(".jogo-url-parte", { hasText: "seguranca-cliente.top" }), 400);
    marca("conferiu");
    await espera(3400);
  },

  // Depois dos cinco jogos: o catálogo com as fases concluídas e os pontos salvos.
  async "jogo-catalogo"(p, marca) {
    await abrir(p, "/painel/explorar#desafios", 1800);
    marca("pronto");
    await espera(2600);
    await sobrevoar(p, "#desafios-resumo", 900);
    marca("resumo");
    await rolar(p, 260, 1400);
    await espera(1600);
  },

  async spec(p, marca) {
    await abrir(p, "/painel", 1600);
    marca("pronto");
    await clicar(p, "#url");
    await digitar(p, "http://nubank-desbloqueio-pix.top/regularizar", 26);
    await clicar(p, "#enviar");
    marca("periciando");
    await p.waitForSelector("#q-sinais:not([hidden])", { timeout: 120000 });
    marca("laudo");
    await espera(3200);
    await clicar(p, "#abrir-copiloto");
    marca("copiloto");
    await espera(900);
    await clicar(p, "#copiloto-campo");
    await digitar(p, "Por que esse link é perigoso?", 42);
    await p.keyboard.press("Enter");
    marca("perguntou");
    // a resposta chega do assistente publicado (pode demorar alguns segundos)
    await p.waitForFunction(() => {
      const c = document.querySelector("#copiloto-conversa");
      const textos = c ? [...c.children].map((n) => n.textContent || "") : [];
      return textos.length >= 2 && textos[textos.length - 1].trim().length > 60;
    }, null, { timeout: 90000 }).catch(() => {});
    marca("respondeu");
    await mover(p, 1180, 700, 26);
    await espera(6500);
  },

  async historico(p, marca) {
    await abrir(p, "/painel/historico", 2000);
    marca("pronto");
    await espera(1800);
    await clicar(p, "#hist-filtro-botao");
    marca("filtro");
    await espera(900);
    await clicar(p, p.locator(".seletor-opcao", { hasText: "Crítico" }));
    marca("critico");
    await espera(2200);
    await clicar(p, p.locator("a[href='/painel/visao-geral']").first());
    await p.waitForLoadState("networkidle").catch(() => {});
    marca("visao");
    await espera(3200);
    await rolar(p, 560, 1600);
    marca("sinais");
    await espera(2600);
  },

  async acessibilidade(p, marca) {
    await abrir(p, "/painel/explorar#feed", 1600);
    marca("pronto");
    await espera(500);
    await clicar(p, "[data-perfil-acesso]");
    await p.waitForURL("**/painel/perfil**", { timeout: 30000 }).catch(() => {});
    marca("perfil");
    await espera(2600);
    await clicar(p, "[data-abrir-configuracoes]");
    marca("painel");
    await espera(700);
    await clicar(p, "[data-a11y-fonte-mais]", 200);
    await espera(500);
    await clicar(p, "[data-a11y-fonte-mais]", 200);
    marca("fonte");
    await espera(900);
    await clicar(p, "[data-a11y-contraste]");
    marca("contraste");
    await espera(1300);
    await clicar(p, "[data-a11y-contraste]");
    await clicar(p, "[data-a11y-fonte-reset]", 200);
    await clicar(p, "[data-a11y-fechar]", 200);
    await espera(500);
    await clicar(p, "[data-a11y-tema]");
    marca("claro");
    await espera(2600);
    await clicar(p, "[data-a11y-tema]");
    await espera(900);
  },

  async publicar(p, marca) {
    await abrir(p, "/painel/explorar#publicar", 1800);
    marca("pronto");
    await clicar(p, "#post-titulo");
    await digitar(p, "Golpe do boleto falso: confira antes de pagar", 30);
    await clicar(p, "#post-texto");
    await digitar(p, "Recebi esse SMS hoje. O desconto é a isca: confira o código no app do banco antes de pagar.", 16);
    marca("texto");
    const [escolha] = await Promise.all([
      p.waitForEvent("filechooser"),
      clicar(p, "label.midias-botao"),
    ]);
    await escolha.setFiles(path.join(SAIDA, "_post-boleto.jpg"));
    marca("foto");
    await espera(1800);
    await clicar(p, p.locator("#form-publicacao button[type=submit]"));
    marca("publicou");
    await espera(3800);
  },
};

// Zera o progresso do Lucas num jogo, só no banco de DEMONSTRAÇÃO, para a
// gravação abrir sempre a fase 1 ("Começar").
const ID_JOGO = { "Caça aos sinais": "phishing", "Protege ou arrisca": "conta", "Linha do tempo": "incidente", "Ligue os pontos": "defesa", "Raio-X do link": "links" };
function zerarJogo(nome) {
  const ids = JSON.parse(readFileSync(path.resolve(".sessoes", "ids.json"), "utf8")).ids;
  execFileSync(path.resolve("..", ".venv", "Scripts", "python.exe"), ["-c",
    "import sqlite3,sys; c=sqlite3.connect(sys.argv[1]); c.execute('DELETE FROM desafio_fases WHERE usuario_id=? AND jogo=?',(sys.argv[2],sys.argv[3])); c.commit()",
    path.resolve("..", "dados", "video.db"), ids.lucas, ID_JOGO[nome]]);
}

async function abrirJogo(p, nome, marca) {
  zerarJogo(nome);
  await abrir(p, "/painel/explorar#desafios", 1600);
  marca("pronto");
  const card = p.locator(".desafio-card", { hasText: nome });
  await rolarAte(p, card, 0.2, 900);
  await clicar(p, card.locator(".desafio-jogar"));
  await p.waitForSelector(".desafio-partida:not([hidden])", { timeout: 30000 });
  marca("jogo");
  await espera(1100);
}

// ── execução ─────────────────────────────────────────────────────────────────
const CONTA = { admin: "equipe" };

async function main() {
  await mkdir(SAIDA, { recursive: true });
  marcas = JSON.parse(await readFile(path.join(SAIDA, "marcas.json"), "utf8").catch(() => "{}"));
  const navegador = await chromium.launch({ executablePath: EDGE, headless: true });
  for (const [nome, acao] of Object.entries(PARTES_CAPTURA)) {
    if (!quer(nome)) continue;
    await gravar(navegador, CONTA[nome] || "lucas", nome, acao, { assistentePublicado: nome === "spec" });
  }
  await navegador.close();
}

main().catch((erro) => {
  console.error(erro);
  process.exit(1);
});

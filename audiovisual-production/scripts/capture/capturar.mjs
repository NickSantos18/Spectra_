// Captura telas e interações REAIS do Spectra com Playwright + Edge.
// Nada é simulado: cada laudo é a resposta de uma análise de verdade.
//
// Analisar links exige conta. Como não criamos contas nem digitamos senhas no
// site publicado, o painel é capturado assim:
//   * a interface roda localmente (o mesmo código do commit publicado), com
//     uma conta de teste criada no banco local descartável;
//   * cada POST /api/analisar é repassado à API do site publicado, então o
//     laudo exibido é o que o servidor de produção respondeu.
// A página inicial (pública) é capturada direto do site publicado.
//
//   1. suba o servidor local:  python -m uvicorn spectra_link_guard.web.app:app --port 8011
//   2. node scripts/capture/capturar.mjs [inicio|demo|itau|github|wicar|real ...]
//
// Saída: public/captures/*.png e public/captures/demo-itau.webm

import { chromium } from "playwright-core";
import { mkdir, readdir, rename, rm } from "node:fs/promises";
import path from "node:path";

const SITE = process.env.SPECTRA_SITE || "https://spectra-jo6j.onrender.com";
const LOCAL = process.env.SPECTRA_LOCAL || "http://127.0.0.1:8011";
const EDGE = process.env.EDGE_PATH || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const SAIDA = path.resolve("public/captures");
const VIEWPORT = { width: 1920, height: 1080 };

const LINKS = {
  itau: "http://itau-atualizacao.top@203.0.113.7/login/senha/atualizar-cpf.exe",
  github: "https://github.com/login",
  wicar: "http://malware.wicar.org/data/eicar.com",
  real: "http://sp5ct12-kelvuno-biz.pages.dev/",
};

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
// Sem argumentos captura tudo; "node capturar.mjs github" refaz só uma parte.
const PARTES = process.argv.slice(2);
const quer = (parte) => PARTES.length === 0 || PARTES.includes(parte);

async function prepararPagina(pagina) {
  // A interface é capturada como está: nenhum elemento é escondido ou alterado.
  await pagina.waitForLoadState("networkidle").catch(() => {});
}

// Conta de teste no banco LOCAL (descartável). A senha é aleatória e nunca é
// impressa nem gravada: só serve para abrir a sessão desta captura.
async function sessaoLocal(navegador) {
  const ctx = await navegador.newContext({ viewport: VIEWPORT });
  const p = await ctx.newPage();
  await p.goto(`${LOCAL}/inicio`, { waitUntil: "networkidle" });
  const sufixo = Math.random().toString(36).slice(2, 10);
  const status = await p.evaluate(async ({ email, senha }) => {
    const r = await fetch("/api/auth/cadastrar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nome: "Demonstração", email, senha }),
    });
    return r.status;
  }, { email: `demo.${sufixo}@example.com`, senha: `Demo-${sufixo}-${Date.now()}!Aa` });
  if (status !== 201) throw new Error(`cadastro local falhou: HTTP ${status}`);
  const estado = await ctx.storageState();
  await ctx.close();
  return estado;
}

// Repassa a análise para a API do site publicado (resultado real de produção).
async function usarApiPublicada(ctx) {
  await ctx.route("**/api/analisar", async (rota) => {
    const resposta = await fetch(`${SITE}/api/analisar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: rota.request().postData(),
    });
    await rota.fulfill({ status: resposta.status, contentType: "application/json", body: await resposta.text() });
  });
}

async function periciar(pagina, url) {
  await pagina.goto(`${LOCAL}/painel`, { waitUntil: "networkidle", timeout: 120000 });
  await prepararPagina(pagina);
  await pagina.fill("#url", url);
  await pagina.click("#enviar");
  // A análise chega quando a seção de sinais aparece.
  await pagina.waitForSelector("#q-sinais:not([hidden])", { timeout: 120000 });
  await espera(3500); // a sentença do veredito se monta letra a letra
}

async function foto(pagina, seletor, nome) {
  const alvo = pagina.locator(seletor).first();
  await alvo.scrollIntoViewIfNeeded();
  await espera(900);
  await alvo.screenshot({ path: path.join(SAIDA, nome) });
  console.log("captura", nome);
}

async function main() {
  await mkdir(SAIDA, { recursive: true });
  const navegador = await chromium.launch({ executablePath: EDGE, headless: true });

  // 0) acorda o Render (o plano gratuito dorme)
  {
    const ctx = await navegador.newContext({ viewport: VIEWPORT });
    const p = await ctx.newPage();
    await p.goto(`${SITE}/inicio`, { waitUntil: "networkidle", timeout: 180000 });
    await ctx.close();
  }

  const estado = await sessaoLocal(navegador);

  // 1) página inicial: logo e hero
  if (quer("inicio")) {
    const ctx = await navegador.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
    const p = await ctx.newPage();
    await p.goto(`${SITE}/inicio`, { waitUntil: "networkidle" });
    await prepararPagina(p);
    await espera(2500);
    await p.screenshot({ path: path.join(SAIDA, "inicio-logo.png") });
    await p.mouse.wheel(0, 1400);
    await espera(3500);
    await p.screenshot({ path: path.join(SAIDA, "inicio-hero.png") });
    console.log("captura inicio-logo.png, inicio-hero.png");
    await ctx.close();
  }

  // 2) demonstração gravada em vídeo: o link montado do Itaú
  if (quer("demo")) {
    const tmp = path.join(SAIDA, "_video");
    await rm(tmp, { recursive: true, force: true });
    const ctx = await navegador.newContext({ viewport: VIEWPORT, storageState: estado, recordVideo: { dir: tmp, size: VIEWPORT } });
    await usarApiPublicada(ctx);
    const p = await ctx.newPage();
    await p.goto(`${LOCAL}/painel`, { waitUntil: "networkidle", timeout: 120000 });
    await prepararPagina(p);
    await espera(1500);
    await p.click("#url");
    await p.type("#url", LINKS.itau, { delay: 45 });
    await espera(700);
    await p.click("#enviar");
    await p.waitForSelector("#q-sinais:not([hidden])", { timeout: 120000 });
    await espera(5500);
    await p.mouse.wheel(0, 650);
    await espera(2500);
    await p.mouse.wheel(0, 900);
    await espera(2500);
    await ctx.close(); // fecha antes de mover: o arquivo só é finalizado aqui
    const [arquivo] = await readdir(tmp);
    await rename(path.join(tmp, arquivo), path.join(SAIDA, "demo-itau.webm"));
    await rm(tmp, { recursive: true, force: true });
    console.log("captura demo-itau.webm");
    await espera(16000); // respeita a cota do VirusTotal (4/min)
  }

  // 3) capturas estáticas dos laudos
  const ctx = await navegador.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1, storageState: estado });
  await usarApiPublicada(ctx);
  const p = await ctx.newPage();

  if (quer("itau")) {
    await periciar(p, LINKS.itau);
    await foto(p, "#q-veredito", "itau-veredito.png");
    await foto(p, "#q-checklist", "itau-checklist.png");
    await foto(p, "#q-sinais", "itau-sinais.png");
    await espera(16000);
  }
  if (quer("github")) {
    await periciar(p, LINKS.github);
    await foto(p, "#q-veredito", "github-veredito.png");
    await foto(p, "#q-cadeia", "github-cadeia.png");
    await foto(p, "#q-visita", "github-visita.png");
    await espera(16000);
  }
  if (quer("wicar")) {
    await periciar(p, LINKS.wicar);
    await foto(p, "#q-veredito", "wicar-veredito.png");
    await foto(p, "#q-evidencias", "wicar-evidencias.png");
    await espera(16000);
  }
  if (quer("real")) {
    await periciar(p, LINKS.real);
    await foto(p, "#q-veredito", "real-veredito.png");
  }

  await ctx.close();
  await navegador.close();
}

main().catch((erro) => {
  console.error(erro);
  process.exit(1);
});

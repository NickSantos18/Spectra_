// Peças comuns das gravações dos vídeos 1 e 2 (Playwright + Edge):
// cursor desenhado, movimentos naturais do mouse, rolagem suave e a gravação
// em WebM com os momentos-chave (marcas) de cada parte.
//
// * O cursor é injetado só no navegador da captura, para quem assiste ver onde
//   se clica. O site não é alterado.
// * `repassar` manda rotas da API ao site publicado (sem cookie, sem conta):
//   a resposta mostrada é a do servidor de produção.

import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

export const LOCAL = process.env.SPECTRA_LOCAL || "http://localhost:8012";
export const SITE = process.env.SPECTRA_SITE || "https://spectra-jo6j.onrender.com";
export const EDGE = process.env.EDGE_PATH || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
export const VIEWPORT = { width: 1920, height: 1080 };
export const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// Cursor desenhado (seta clara com contorno escuro) e um anel a cada clique.
export const CURSOR = `(() => {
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
export async function mover(p, x, y, passos) {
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
export const alvo = (p, a) => (typeof a === "string" ? p.locator(a).first() : a);
export async function centro(p, a, tentativa = 0) {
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
export async function clicar(p, a, pausa = 320) {
  const { x, y } = await centro(p, a);
  await mover(p, x, y);
  await espera(pausa);
  await p.mouse.down();
  await espera(70);
  await p.mouse.up();
  await espera(280);
}
export async function sobrevoar(p, a, pausa = 300) {
  const { x, y } = await centro(p, a);
  await mover(p, x, y);
  await espera(pausa);
}
/** Rola com a roda do mouse, em passos pequenos (rolagem suave). */
export async function rolar(p, total, ms = 1600) {
  const passos = Math.max(12, Math.round(ms / 18));
  for (let i = 0; i < passos; i++) {
    await p.mouse.wheel(0, total / passos);
    await espera(18);
  }
}
/** Rola até que o topo do elemento fique a `fracao` da altura da tela. */
export async function rolarAte(p, a, fracao = 0.25, ms = 1800) {
  const l = alvo(p, a);
  await l.waitFor({ state: "attached", timeout: 30000 });
  const topo = await l.evaluate((el) => el.getBoundingClientRect().top);
  await rolar(p, topo - VIEWPORT.height * fracao, ms);
  await espera(250);
}
export async function digitar(p, texto, atraso = 45) {
  await p.keyboard.type(texto, { delay: atraso });
}
/** Abre uma rota (do servidor local, ou um endereço completo) e põe o cursor na tela. */
export async function abrir(p, rota, espera_ = 1200) {
  await p.goto(rota.startsWith("http") ? rota : `${LOCAL}${rota}`, { waitUntil: "networkidle", timeout: 180000 });
  await espera(espera_);
  await p.mouse.move(p.__pos.x, p.__pos.y); // o cursor aparece onde o mouse está
}

// ── gravação ─────────────────────────────────────────────────────────────────
/**
 * Gravador de uma pasta de capturas: cada parte vira `<saida>/<nome>.webm` e os
 * momentos-chave de cada gravação vão para `<saida>/marcas.json`.
 */
export async function criarGravador(saida) {
  const tmp = path.resolve("public/captures/_video");
  await mkdir(saida, { recursive: true });
  const marcas = JSON.parse(await readFile(path.join(saida, "marcas.json"), "utf8").catch(() => "{}"));

  /** `conta`: sessão salva em .sessoes/ (sem conta, o navegador entra deslogado). */
  async function gravar(navegador, nome, acao, { conta, repassar = [] } = {}) {
    await rm(tmp, { recursive: true, force: true });
    const ctx = await navegador.newContext({
      viewport: VIEWPORT,
      deviceScaleFactor: 1,
      colorScheme: "dark",
      ...(conta ? { storageState: path.resolve(".sessoes", `${conta}.json`) } : {}),
      recordVideo: { dir: tmp, size: VIEWPORT },
    });
    await ctx.addInitScript(CURSOR);
    for (const rotaApi of repassar) {
      await ctx.route(`**${rotaApi}`, async (rota) => {
        const resposta = await fetch(`${SITE}${rotaApi}`, {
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
    const [arquivo] = await readdir(tmp);
    await rename(path.join(tmp, arquivo), path.join(saida, `${nome}.webm`));
    await rm(tmp, { recursive: true, force: true });
    marcas[nome] = m;
    await writeFile(path.join(saida, "marcas.json"), JSON.stringify(marcas, null, 2));
    console.log("captura", nome, JSON.stringify(m));
  }

  return { gravar, marcas };
}

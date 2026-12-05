// Captura as interações REAIS do vídeo 1 (o laudo), na versão ajustada.
//
// * A página inicial vem direto do site publicado (pública, sem login).
// * O painel roda no servidor LOCAL de demonstração (dados/video.db), logado com a
//   conta fictícia do Lucas. Cada POST /api/analisar é repassado ao site publicado,
//   sem cookie e sem conta: o laudo exibido é a resposta real da produção (sem
//   sessão, a produção não guarda a análise).
// * O cursor desenhado e os movimentos vêm de gravacao.mjs (os mesmos do vídeo 2).
//
//   node scripts/capture/capturar-laudo.mjs [inicio demo github wicar]
//
// Saída: public/captures/laudo/<parte>.webm, marcas.json e os vereditos em PNG.

import { chromium } from "playwright-core";
import path from "node:path";
import { EDGE, SITE, abrir, clicar, criarGravador, digitar, espera, mover, rolar, rolarAte } from "./gravacao.mjs";

const SAIDA = path.resolve("public/captures/laudo");
const PARTES = process.argv.slice(2);
const quer = (parte) => PARTES.length === 0 || PARTES.includes(parte);

// Os mesmos links do vídeo original: um link montado que imita um banco (o IP
// 203.0.113.7 é reservado para documentação), um site legítimo e uma página de
// teste de segurança. Golpes reais saem do ar em horas e não servem para gravar.
const LINKS = {
  demo: "http://itau-atualizacao.top@203.0.113.7/login/senha/atualizar-cpf.exe",
  github: "https://github.com/login",
  wicar: "http://malware.wicar.org/data/eicar.com",
};

/** Cola o link no Verificar e espera o laudo da produção. */
async function periciar(p, marca, url, { lento = false } = {}) {
  await abrir(p, "/painel", 1600);
  marca("pronto");
  await espera(lento ? 1400 : 600);
  await clicar(p, "#url");
  await digitar(p, url, lento ? 48 : 18);
  marca("digitou");
  await espera(lento ? 900 : 400);
  await clicar(p, "#enviar");
  marca("periciou");
  await p.waitForSelector("#q-sinais:not([hidden])", { timeout: 180000 });
  marca("laudo");
  await mover(p, 1840, 700, 24); // tira o cursor de cima do veredito
  await espera(4200); // a frase do veredito se monta letra a letra
  marca("veredito");
}

async function foto(p, seletor, nome) {
  await p.locator(seletor).first().screenshot({ path: path.join(SAIDA, nome) });
  console.log("foto", nome);
}

const PARTES_CAPTURA = {
  async inicio(p, marca) {
    await abrir(p, `${SITE}/inicio`, 2500);
    marca("pronto");
    await espera(3500);
    await rolar(p, 980, 2600);
    marca("cards");
    await espera(3500);
  },

  async demo(p, marca) {
    await periciar(p, marca, LINKS.demo, { lento: true });
    await espera(1600);
    await rolarAte(p, "#q-checklist", 0.18, 2200);
    marca("checklist");
    await espera(3200);
    await rolarAte(p, "#q-sinais", 0.12, 2400);
    marca("sinais");
    await espera(4200);
    await foto(p, "#q-sinais", "demo-sinais.png");
  },

  async github(p, marca) {
    await periciar(p, marca, LINKS.github);
    await foto(p, "#q-veredito", "github-veredito.png");
    await rolarAte(p, "#q-cadeia", 0.15, 2000);
    marca("cadeia");
    await espera(2800);
    await rolarAte(p, "#q-visita", 0.1, 2200);
    marca("visita");
    await espera(4500);
    await foto(p, "#q-visita", "github-visita.png");
  },

  async wicar(p, marca) {
    await periciar(p, marca, LINKS.wicar);
    await foto(p, "#q-veredito", "wicar-veredito.png");
    await rolarAte(p, "#q-evidencias", 0.15, 2000);
    marca("evidencias");
    await espera(3500);
  },
};

async function main() {
  const { gravar } = await criarGravador(SAIDA);
  const navegador = await chromium.launch({ executablePath: EDGE, headless: true });
  // O plano gratuito do Render dorme: acorda o site antes de gravar.
  await fetch(`${SITE}/api/saude`).catch(() => {});
  let primeira = true;
  for (const [nome, acao] of Object.entries(PARTES_CAPTURA)) {
    if (!quer(nome)) continue;
    const analisa = nome !== "inicio";
    if (analisa && !primeira) await espera(16000); // respeita a cota do VirusTotal (4 por minuto)
    await gravar(navegador, nome, acao, analisa ? { conta: "lucas", repassar: ["/api/analisar"] } : {});
    if (analisa) primeira = false;
  }
  await navegador.close();
}

main().catch((erro) => {
  console.error(erro);
  process.exit(1);
});

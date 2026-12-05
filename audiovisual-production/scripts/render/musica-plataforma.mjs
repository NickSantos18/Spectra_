// Trilhas dos vídeos narrados, geradas por síntese: sem direitos de terceiros.
// Pad, baixo, arpejo discreto e uma pulsação leve (bumbo macio e chimbal bem baixo)
// que entra depois da abertura. Duração = a do vídeo (linha do tempo da narração).
//  * plataforma (vídeo 2): dó maior (C – G – Am – F), 92 bpm, mais luminosa;
//  * laudo (vídeo 1 ajustado): lá menor (Am – F – C – G), 84 bpm, mais séria.
//    Lá menor é a relativa de dó maior: na junção dos dois vídeos, uma trilha
//    passa para a outra sem choque.
//
//   node scripts/render/musica-plataforma.mjs [plataforma|laudo]  →  public/<video>/trilha.wav

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { FPS, linhaDoTempo } from "../../src/plataforma/linha.mjs";

const VIDEO = process.argv[2] || "plataforma";
const tempos = JSON.parse(await readFile(`public/${VIDEO}/tempos.json`, "utf8"));
const DURACAO = linhaDoTempo(tempos).total / FPS + 1;
const TAXA = 44100;
const N = Math.floor(TAXA * DURACAO);
const BPM = VIDEO === "laudo" ? 84 : 92;
const BATIDA = 60 / BPM;
const COMPASSO = BATIDA * 8;

const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
const C = [48, 55, 60, 64, 67];
const G = [43, 50, 55, 59, 62];
const Am = [45, 52, 57, 60, 64];
const F = [41, 48, 53, 57, 60];
const ACORDES = VIDEO === "laudo" ? [Am, F, C, G] : [C, G, Am, F];

const esquerda = new Float32Array(N);
const direita = new Float32Array(N);

function envelope(t, inicio, dur) {
  const a = 1.4, r = 2.0;
  const x = t - inicio;
  if (x < 0 || x > dur + r) return 0;
  if (x < a) return Math.sin((x / a) * Math.PI / 2) ** 2;
  if (x < dur) return 1;
  return Math.cos(((x - dur) / r) * Math.PI / 2) ** 2;
}

// Ruído determinístico (o mesmo arquivo a cada geração).
let semente = 1234567;
const ruido = () => ((semente = (semente * 1103515245 + 12345) % 2147483648) / 1073741824) - 1;

for (let i = 0; i < N; i++) {
  const t = i / TAXA;
  const indice = Math.floor(t / COMPASSO);
  let l = 0, r = 0;
  for (const k of [indice - 1, indice]) {
    if (k < 0) continue;
    const acorde = ACORDES[k % ACORDES.length];
    const env = envelope(t, k * COMPASSO, COMPASSO);
    if (!env) continue;
    acorde.forEach((nota, j) => {
      const f = hz(nota);
      const d = 0.003 * (j % 2 ? 1 : -1);
      const s1 = Math.sin(2 * Math.PI * f * (1 + d) * t);
      const s2 = Math.sin(2 * Math.PI * f * (1 - d) * t + j);
      const peso = j === 0 ? 0.5 : 0.28;
      l += env * peso * (0.6 * s1 + 0.4 * s2);
      r += env * peso * (0.4 * s1 + 0.6 * s2);
    });
    const baixo = Math.sin(2 * Math.PI * hz(acorde[0] - 12) * t) * 0.42 * env;
    l += baixo; r += baixo;
  }
  // Arpejo em colcheias, depois do primeiro acorde.
  if (t > COMPASSO * 0.5) {
    const passo = Math.floor(t / (BATIDA / 2));
    const acorde = ACORDES[indice % ACORDES.length];
    const nota = acorde[[2, 3, 4, 3][passo % 4]] + 12;
    const x = t - passo * (BATIDA / 2);
    const pluck = Math.sin(2 * Math.PI * hz(nota) * t) * Math.exp(-x * 6.5) * 0.15;
    const pan = passo % 2 ? 0.68 : 0.32;
    l += pluck * (1 - pan); r += pluck * pan;
  }
  // Pulsação: entra aos ~6 s e sai nos 5 s finais.
  const pulso = Math.min(1, Math.max(0, (t - 6) / 3)) * Math.min(1, Math.max(0, (DURACAO - 6 - t) / 3));
  if (pulso > 0) {
    const b = Math.floor(t / BATIDA);
    const xb = t - b * BATIDA;
    if (b % 2 === 0) { // bumbo macio nos tempos 1 e 3
      const f = 52 + 70 * Math.exp(-xb * 28);
      const bumbo = Math.sin(2 * Math.PI * f * xb) * Math.exp(-xb * 9) * 0.55 * pulso;
      l += bumbo; r += bumbo;
    }
    const xc = t - (b + 0.5) * BATIDA;
    if (xc >= 0 && xc < 0.08) { // chimbal no contratempo
      const chimbal = ruido() * Math.exp(-xc * 70) * 0.05 * pulso;
      l += chimbal * 0.8; r += chimbal;
    }
  }
  esquerda[i] = l;
  direita[i] = r;
}

function suavizar(canal, corte) {
  const rc = 1 / (2 * Math.PI * corte), dt = 1 / TAXA, a = dt / (rc + dt);
  let y = 0;
  for (let i = 0; i < canal.length; i++) { y += a * (canal[i] - y); canal[i] = y; }
}
suavizar(esquerda, 3200);
suavizar(direita, 3200);
const atraso = Math.floor(TAXA * BATIDA * 0.75);
for (let i = atraso; i < N; i++) {
  esquerda[i] += direita[i - atraso] * 0.2;
  direita[i] += esquerda[i - atraso] * 0.2;
}

let pico = 0;
for (let i = 0; i < N; i++) {
  const t = i / TAXA;
  const fade = Math.min(1, t / 2.0) * Math.min(1, Math.max(0, (DURACAO - 1 - t) / 4.0));
  esquerda[i] *= fade; direita[i] *= fade;
  pico = Math.max(pico, Math.abs(esquerda[i]), Math.abs(direita[i]));
}
const ganho = (10 ** (-3 / 20)) / pico;

const dados = Buffer.alloc(44 + N * 4);
dados.write("RIFF", 0); dados.writeUInt32LE(36 + N * 4, 4); dados.write("WAVE", 8);
dados.write("fmt ", 12); dados.writeUInt32LE(16, 16); dados.writeUInt16LE(1, 20); dados.writeUInt16LE(2, 22);
dados.writeUInt32LE(TAXA, 24); dados.writeUInt32LE(TAXA * 4, 28); dados.writeUInt16LE(4, 32); dados.writeUInt16LE(16, 34);
dados.write("data", 36); dados.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  dados.writeInt16LE(Math.round(Math.max(-1, Math.min(1, esquerda[i] * ganho)) * 32767), 44 + i * 4);
  dados.writeInt16LE(Math.round(Math.max(-1, Math.min(1, direita[i] * ganho)) * 32767), 46 + i * 4);
}
const destino = path.resolve(`public/${VIDEO}/trilha.wav`);
await mkdir(path.dirname(destino), { recursive: true });
await writeFile(destino, dados);
console.log(`${VIDEO}/trilha.wav: ${DURACAO.toFixed(1)} s, ${TAXA} Hz, estéreo, ${BPM} bpm`);

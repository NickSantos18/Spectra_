// Gera a trilha do vídeo por síntese (sem direitos de terceiros):
// pad ambiente em lá menor (Am – F – C – G), baixo suave e um arpejo discreto.
//
//   node scripts/render/musica.mjs  →  public/audio/trilha.wav

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { DURACAO_SEGUNDOS } from "../../src/config.mjs";

const TAXA = 44100;
const DURACAO = DURACAO_SEGUNDOS + 1; // um segundo de folga no fim
const N = Math.floor(TAXA * DURACAO);
const BPM = 76;
const BATIDA = 60 / BPM;
const COMPASSO = BATIDA * 8; // cada acorde dura 8 batidas

const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
// Acordes (notas MIDI): Am, F, C, G, em voicing aberto e grave.
const ACORDES = [
  [45, 52, 57, 60, 64],
  [41, 48, 53, 57, 60],
  [48, 55, 60, 64, 67],
  [43, 50, 55, 59, 62],
];

const esquerda = new Float32Array(N);
const direita = new Float32Array(N);

// Envelope suave de cada acorde (ataque e soltura longos, com sobreposição).
function envelope(t, inicio, dur) {
  const a = 1.6, r = 2.2;
  const x = t - inicio;
  if (x < 0 || x > dur + r) return 0;
  if (x < a) return Math.sin((x / a) * Math.PI / 2) ** 2;
  if (x < dur) return 1;
  return Math.cos(((x - dur) / r) * Math.PI / 2) ** 2;
}

for (let i = 0; i < N; i++) {
  const t = i / TAXA;
  const indice = Math.floor(t / COMPASSO);
  let l = 0, r = 0;
  // Pad: o acorde atual e o anterior (para o crossfade).
  for (const k of [indice - 1, indice]) {
    if (k < 0) continue;
    const acorde = ACORDES[k % ACORDES.length];
    const env = envelope(t, k * COMPASSO, COMPASSO);
    if (!env) continue;
    acorde.forEach((nota, j) => {
      const f = hz(nota);
      const desafinado = 0.0035 * (j % 2 ? 1 : -1);
      const vibrato = 1 + 0.0012 * Math.sin(2 * Math.PI * 0.18 * t + j);
      const s1 = Math.sin(2 * Math.PI * f * (1 + desafinado) * vibrato * t);
      const s2 = Math.sin(2 * Math.PI * f * (1 - desafinado) * t + j);
      const peso = j === 0 ? 0.55 : 0.32;
      l += env * peso * (0.6 * s1 + 0.4 * s2);
      r += env * peso * (0.4 * s1 + 0.6 * s2);
    });
    // Baixo: fundamental uma oitava abaixo.
    const baixo = Math.sin(2 * Math.PI * hz(acorde[0] - 12) * t) * 0.45 * env;
    l += baixo; r += baixo;
  }
  // Arpejo discreto em colcheias, a partir do segundo acorde.
  if (t > COMPASSO) {
    const passo = Math.floor(t / (BATIDA / 2));
    const acorde = ACORDES[indice % ACORDES.length];
    const nota = acorde[2 + (passo % 3)] + 12;
    const x = t - passo * (BATIDA / 2);
    const pluck = Math.sin(2 * Math.PI * hz(nota) * t) * Math.exp(-x * 7) * 0.16;
    const pan = passo % 2 ? 0.7 : 0.3;
    l += pluck * (1 - pan); r += pluck * pan;
  }
  esquerda[i] = l;
  direita[i] = r;
}

// Filtro passa-baixa de um polo (deixa o som macio) + eco estéreo leve.
function suavizar(canal, corte) {
  const rc = 1 / (2 * Math.PI * corte), dt = 1 / TAXA, a = dt / (rc + dt);
  let y = 0;
  for (let i = 0; i < canal.length; i++) { y += a * (canal[i] - y); canal[i] = y; }
}
suavizar(esquerda, 2600);
suavizar(direita, 2600);
const atraso = Math.floor(TAXA * BATIDA * 0.75);
for (let i = atraso; i < N; i++) {
  esquerda[i] += direita[i - atraso] * 0.22;
  direita[i] += esquerda[i - atraso] * 0.22;
}

// Fades e normalização (pico em -3 dBFS: deixa folga e não satura).
let pico = 0;
for (let i = 0; i < N; i++) {
  const t = i / TAXA;
  const fade = Math.min(1, t / 2.5) * Math.min(1, Math.max(0, (DURACAO - 1 - t) / 4.5));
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
const destino = path.resolve("public/audio/trilha.wav");
await mkdir(path.dirname(destino), { recursive: true });
await writeFile(destino, dados);
console.log(`trilha.wav: ${DURACAO.toFixed(1)} s, ${TAXA} Hz, estéreo`);

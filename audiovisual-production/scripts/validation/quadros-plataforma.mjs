// Revisão técnica dos vídeos narrados (2: plataforma · 1 ajustado: laudo · os dois emendados: completo):
//  1. confere resolução, FPS, codecs e duração com o ffprobe do Remotion;
//  2. mede o volume (pico e média) da trilha final;
//  3. extrai quadros de cada cena (começo, meio e fim) para inspeção visual.
//
//   node scripts/validation/quadros-plataforma.mjs [arquivo.mp4] [plataforma|laudo|completo]

import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { ALTURA, FPS, LARGURA, intervalosDeVoz, linhaDoTempo } from "../../src/plataforma/linha.mjs";

const arquivo = process.argv[2] || "output/spectra-alem-do-laudo.mp4";
const video_ = process.argv[3] || "plataforma";
const destino = `output/revisao-${video_}`;
mkdirSync(destino, { recursive: true });

const pasta = path.resolve("node_modules/@remotion");
const compositor = readdirSync(pasta).find((n) => n.startsWith("compositor-"));
const ffprobe = path.join(pasta, compositor, "ffprobe.exe");
const ffmpeg = path.join(pasta, compositor, "ffmpeg.exe");

const linhaDe = (nome) => linhaDoTempo(JSON.parse(readFileSync(`public/${nome}/tempos.json`, "utf8")));
/** No completo: o laudo sem o fecho e, a partir de onde o fecho começaria, a plataforma inteira. */
function linhaCompleta() {
  const laudo = linhaDe("laudo");
  const plataforma = linhaDe("plataforma");
  const emenda = laudo.cenas.find((c) => c.id === "fecho").inicioQuadro;
  return {
    cenas: [...laudo.cenas.filter((c) => c.id !== "fecho"), ...plataforma.cenas.map((c) => ({ ...c, inicioQuadro: c.inicioQuadro + emenda }))],
    total: emenda + plataforma.total,
  };
}
const linha = video_ === "completo" ? linhaCompleta() : linhaDe(video_);
const esperado = linha.total / FPS;
const info = JSON.parse(execFileSync(ffprobe, ["-v", "error", "-show_entries", "format=duration:stream=codec_name,width,height,r_frame_rate,sample_rate", "-of", "json", arquivo], { encoding: "utf8" }));
const video = info.streams.find((s) => s.width);
const audio = info.streams.find((s) => s.sample_rate);
const duracao = Number(info.format.duration);
const problemas = [];
if (video.codec_name !== "h264") problemas.push(`codec de vídeo ${video.codec_name}`);
if (video.width !== LARGURA || video.height !== ALTURA) problemas.push(`resolução ${video.width}x${video.height}`);
if (video.r_frame_rate !== `${FPS}/1`) problemas.push(`FPS ${video.r_frame_rate}`);
if (!audio || audio.codec_name !== "aac") problemas.push("sem trilha AAC");
if (Math.abs(duracao - esperado) > 0.25) problemas.push(`duração ${duracao.toFixed(2)} s (esperado ${esperado.toFixed(2)} s)`);
console.log(`vídeo: ${video.codec_name} ${video.width}x${video.height} @ ${video.r_frame_rate} · áudio: ${audio?.codec_name} ${audio?.sample_rate} Hz · ${duracao.toFixed(2)} s`);

// Áudio: o ffmpeg do Remotion não tem o filtro volumedetect, então o áudio final
// é decodificado (mono, 16 kHz) e medido aqui: pico, nível com narração e nível
// só com a trilha (para conferir que a trilha baixa sob a voz).
const TAXA = 16000;
// (o ffmpeg do Remotion também não tem o formato bruto s16le: sai em WAV e o cabeçalho é pulado)
const wav = spawnSync(ffmpeg, ["-v", "error", "-i", arquivo, "-vn", "-ac", "1", "-ar", String(TAXA), "-c:a", "pcm_s16le", "-f", "wav", "-"], { maxBuffer: 1 << 28 }).stdout;
const inicioDados = wav.indexOf("data") + 8;
const pcm = wav.subarray(inicioDados, inicioDados + Math.floor((wav.length - inicioDados) / 2) * 2);
const amostras = new Int16Array(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.length));
const db = (x) => (20 * Math.log10(Math.max(x, 1e-9))).toFixed(1);
let pico = 0;
for (const a of amostras) pico = Math.max(pico, Math.abs(a) / 32768);
const voz = intervalosDeVoz(linha);
const comVoz = (t) => voz.some(([a, b]) => t >= a && t <= b);
const soma = { voz: [0, 0], trilha: [0, 0] };
for (let i = 0; i < amostras.length; i++) {
  const t = i / TAXA;
  if (t < 2 || t > duracao - 5) continue; // fora das entradas e saídas em fade
  const grupo = comVoz(t) ? soma.voz : soma.trilha;
  grupo[0] += (amostras[i] / 32768) ** 2;
  grupo[1]++;
}
const rms = (g) => Math.sqrt(g[0] / Math.max(1, g[1]));
console.log(`áudio: pico ${db(pico)} dBFS · com narração ${db(rms(soma.voz))} dBFS RMS · só trilha ${db(rms(soma.trilha))} dBFS RMS`);
if (pico > 0.97) problemas.push(`pico de áudio ${db(pico)} dBFS (risco de saturar)`);
if (rms(soma.trilha) > rms(soma.voz) * 0.9) problemas.push("a trilha nos respiros chega à altura da narração");
console.log(problemas.length ? `PROBLEMAS: ${problemas.join("; ")}` : "especificações conferidas: OK");

for (const [i, cena] of linha.cenas.entries()) {
  for (const [rotulo, fracao] of [["a", 0.15], ["b", 0.5], ["c", 0.85]]) {
    const t = (cena.inicioQuadro / FPS + cena.segundos * fracao).toFixed(2);
    const saida = path.join(destino, `${String(i + 1).padStart(2, "0")}-${cena.id}-${rotulo}.png`);
    execFileSync(ffmpeg, ["-v", "error", "-y", "-ss", t, "-i", arquivo, "-frames:v", "1", "-vf", "scale=960:-1", saida]);
  }
}
console.log(`quadros salvos em ${destino}/`);

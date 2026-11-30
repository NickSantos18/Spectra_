// Revisão técnica do vídeo renderizado:
//  1. confere resolução, FPS, codecs e duração com ffprobe;
//  2. extrai quadros de cada cena (início, meio e fim) para inspeção visual.
//
//   node scripts/validation/quadros.mjs [arquivo.mp4]

import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { CENAS, DURACAO_SEGUNDOS, FPS, LARGURA, ALTURA } from "../../src/config.mjs";

const arquivo = process.argv[2] || "output/spectra-apresentacao.mp4";
const destino = "output/revisao";
mkdirSync(destino, { recursive: true });

const npx = process.platform === "win32" ? "npx.cmd" : "npx";
const rodar = (args) => execFileSync(npx, ["remotion", ...args], { encoding: "utf8", shell: process.platform === "win32" });

const info = JSON.parse(
  rodar(["ffprobe", "-v", "error", "-show_entries", "format=duration:stream=codec_name,width,height,r_frame_rate,sample_rate", "-of", "json", arquivo]),
);
const video = info.streams.find((s) => s.width);
const audio = info.streams.find((s) => s.sample_rate);
const duracao = Number(info.format.duration);
const problemas = [];
if (video.codec_name !== "h264") problemas.push(`codec de vídeo ${video.codec_name}, esperado h264`);
if (video.width !== LARGURA || video.height !== ALTURA) problemas.push(`resolução ${video.width}x${video.height}`);
if (video.r_frame_rate !== `${FPS}/1`) problemas.push(`FPS ${video.r_frame_rate}`);
if (!audio || audio.codec_name !== "aac") problemas.push("sem trilha AAC");
if (Math.abs(duracao - DURACAO_SEGUNDOS) > 0.2) problemas.push(`duração ${duracao}s, esperado ${DURACAO_SEGUNDOS}s`);
console.log(`vídeo: ${video.codec_name} ${video.width}x${video.height} @ ${video.r_frame_rate} · áudio: ${audio?.codec_name} ${audio?.sample_rate} Hz · ${duracao.toFixed(2)} s`);
console.log(problemas.length ? `PROBLEMAS: ${problemas.join("; ")}` : "especificações conferidas: OK");

let inicio = 0;
CENAS.forEach((cena, i) => {
  for (const [rotulo, fracao] of [["a", 0.12], ["b", 0.55], ["c", 0.9]]) {
    const t = (inicio + cena.segundos * fracao).toFixed(2);
    const saida = path.join(destino, `cena-${String(i + 1).padStart(2, "0")}-${cena.id}-${rotulo}.png`);
    rodar(["ffmpeg", "-v", "error", "-y", "-ss", t, "-i", arquivo, "-frames:v", "1", "-vf", "scale=960:-1", saida]);
  }
  inicio += cena.segundos;
});
console.log(`quadros salvos em ${destino}/`);

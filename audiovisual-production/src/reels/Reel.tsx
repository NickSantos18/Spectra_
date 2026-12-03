// Reel vertical (1080x1920) de cibersegurança para o blog do Spectra.
// Narração neural + legenda palavra por palavra + mascote em blocos + cartão da cena.
import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { CORPO, MONO, TITULO } from "../components/base";
import { COR, SITE } from "../config.mjs";
import { CartaoCena } from "./Cenas";
import { Golpista, Mascote, Palco } from "./Voxel";
import { DadosReel, linhaDoTempo } from "./dados";

const AMARELO = "#FFFC0E";
const COM_GOLPISTA = new Set(["sms", "email", "ligacao", "formulario", "vazamento", "relogio", "clique", "url"]);

const Fundo: React.FC = () => {
  const frame = useCurrentFrame();
  const desloca = (frame * 2) % 120;
  return (
    <AbsoluteFill style={{ background: "radial-gradient(120% 70% at 50% 30%, #0E2A44 0%, #070B14 60%)" }}>
      <AbsoluteFill style={{ background: "radial-gradient(60% 35% at 18% 62%, rgba(17,142,148,0.35), transparent 70%)" }} />
      <AbsoluteFill style={{ background: "radial-gradient(55% 30% at 85% 58%, rgba(37,72,160,0.40), transparent 70%)" }} />
      {/* prédios em blocos no horizonte */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 1010, height: 260, display: "flex", alignItems: "flex-end", gap: 10, opacity: 0.55 }}>
        {[180, 120, 230, 150, 260, 110, 200, 140, 240, 170].map((h, i) => (
          <div key={i} style={{ flex: 1, height: h, background: "#0B1424", borderTop: "3px solid #1C2638", position: "relative" }}>
            {Array.from({ length: Math.floor(h / 46) }).map((_, j) => (
              <div key={j} style={{ position: "absolute", left: 14 + (j % 2) * 40, top: 18 + j * 40, width: 18, height: 12,
                background: (i + j + Math.floor(frame / 40)) % 3 === 0 ? "#3FB6BB" : "#132037" }} />
            ))}
          </div>
        ))}
      </div>
      {/* chão em grade com perspectiva (linhas fugindo para o horizonte) */}
      <svg width={1080} height={700} viewBox="0 0 1080 700" style={{ position: "absolute", left: 0, top: 1268 }}>
        <defs>
          <linearGradient id="some" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3FB6BB" stopOpacity="0.7" />
            <stop offset="0.8" stopColor="#3FB6BB" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect x={0} y={0} width={1080} height={3} fill="#3FB6BB" opacity={0.8} />
        <g stroke="url(#some)" strokeWidth={2.5}>
          {Array.from({ length: 23 }).map((_, i) => {
            const xb = -1600 + i * 195;
            return <line key={`v${i}`} x1={540 + (xb - 540) * 0.06} y1={0} x2={xb} y2={700} />;
          })}
          {Array.from({ length: 9 }).map((_, i) => {
            const k = (i + (desloca / 120)) / 9;
            const y = 700 * k * k;
            return <line key={`h${i}`} x1={0} y1={y} x2={1080} y2={y} />;
          })}
        </g>
      </svg>
      <AbsoluteFill style={{ background: "linear-gradient(to bottom, rgba(7,11,20,0) 70%, rgba(7,11,20,0.85) 100%)" }} />
    </AbsoluteFill>
  );
};

const Titulo: React.FC<{ texto: string; f: number }> = ({ texto, f }) => {
  const { fps } = useVideoConfig();
  const e = spring({ frame: f, fps, config: { damping: 12, stiffness: 180, mass: 0.6 } });
  return (
    <div style={{ position: "absolute", top: 120, left: 60, right: 60, textAlign: "center", fontFamily: TITULO, fontWeight: 800,
      fontSize: texto.length > 16 ? 84 : 100, lineHeight: 1.02, color: AMARELO, letterSpacing: "-0.01em",
      WebkitTextStroke: "16px #000", paintOrder: "stroke fill", textShadow: "0 10px 0 #000, 0 0 40px rgba(255,252,14,0.25)",
      transform: `scale(${0.6 + e * 0.4})`, opacity: Math.min(1, e * 2) }}>
      {texto}
    </div>
  );
};

/** Legenda: mostra o trecho de até ~22 letras que contém a palavra falada agora. */
const Legenda: React.FC<{ palavras: { texto: string; inicio: number; fim: number }[]; destaques: string[]; t: number }> = ({ palavras, destaques, t }) => {
  const blocos: number[][] = [];
  let atual: number[] = [], letras = 0;
  palavras.forEach((p, i) => {
    if (atual.length && (letras + p.texto.length > 22 || atual.length >= 5)) { blocos.push(atual); atual = []; letras = 0; }
    atual.push(i); letras += p.texto.length + 1;
    if (/[.?!:]$/.test(p.texto)) { blocos.push(atual); atual = []; letras = 0; }
  });
  if (atual.length) blocos.push(atual);
  let indice = palavras.findIndex((p, i) => t >= p.inicio && t < (palavras[i + 1]?.inicio ?? p.fim + 0.6));
  if (indice < 0) indice = t < (palavras[0]?.inicio ?? 0) ? 0 : palavras.length - 1;
  const bloco = blocos.find((b) => b.includes(indice)) ?? blocos[0] ?? [];
  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
  const ehDestaque = (s: string) => destaques.some((d) => norm(s).includes(norm(d)) && norm(d).length > 1);
  return (
    <div style={{ position: "absolute", top: 1490, left: 50, right: 50, textAlign: "center", fontFamily: TITULO, fontWeight: 800,
      fontSize: 78, lineHeight: 1.12, color: "#fff", WebkitTextStroke: "14px #000", paintOrder: "stroke fill",
      textShadow: "0 8px 0 #000" }}>
      {bloco.map((i) => {
        const p = palavras[i];
        const falando = i === indice;
        return (
          <span key={i} style={{ display: "inline-block", margin: "0 20px", color: ehDestaque(p.texto) ? AMARELO : "#fff",
            transform: `scale(${falando ? 1.08 : 1}) translateY(${falando ? -6 : 0}px)` }}>
            {p.texto}
          </span>
        );
      })}
    </div>
  );
};

const Encerramento: React.FC<{ f: number }> = ({ f }) => {
  const { fps } = useVideoConfig();
  const e = spring({ frame: f, fps, config: { damping: 14, stiffness: 120 } });
  return (
    <AbsoluteFill style={{ background: "rgba(7,11,20,0.86)", opacity: Math.min(1, f / 8), display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center", gap: 40 }}>
      <Img src={staticFile("assets/logo.svg")} style={{ width: 620, transform: `scale(${0.85 + e * 0.15})` }} />
      <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 76, color: COR.texto, textAlign: "center", lineHeight: 1.1 }}>
        Recebeu um link?<br /><span style={{ color: AMARELO }}>Passa no Spectra.</span>
      </div>
      <div style={{ fontFamily: MONO, fontSize: 40, color: COR.primariaClara }}>{SITE}</div>
    </AbsoluteFill>
  );
};

export const Reel: React.FC<{ dados: DadosReel }> = ({ dados }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const linha = linhaDoTempo(dados, fps);
  const achado = linha.falas.findIndex((c, i) => frame >= c.inicio && frame < (linha.falas[i + 1]?.inicio ?? linha.fimFalas));
  const atual = achado >= 0 ? achado : frame >= linha.fimFalas ? linha.falas.length - 1 : 0;
  const cena = linha.falas[atual];
  const fala = dados.roteiro.falas[atual];
  const tempo = dados.tempos.falas[atual];
  const f = frame - cena.inicio;
  const t = f / fps;
  // Voz ativa agora? (para animar boca, aceno e balanço)
  const ativa = tempo.palavras.some((p) => t >= p.inicio && t <= p.fim + 0.05);
  const intensidade = ativa ? 0.5 + 0.5 * Math.abs(Math.sin(frame * 0.9)) : 0;
  const mascoteFala = fala.voz === "mascote";
  const golpista = COM_GOLPISTA.has(fala.cena.tipo) && !mascoteFala;
  const sep = spring({ frame: golpista ? f : 0, fps, config: { damping: 200 } });
  const xMascote = golpista ? interpolate(sep, [0, 1], [0, -210]) : 0;
  const giro = Math.sin(frame / 50) * 12;
  const piscar = frame % 96 > 90;
  const aceno = mascoteFala && ativa ? 70 + Math.sin(frame / 3) * 25 : 8 + Math.sin(frame / 20) * 4;
  const pulo = mascoteFala ? Math.abs(Math.sin(frame / 7)) * 10 : 0;
  const noFim = frame >= linha.fimFalas;

  return (
    <AbsoluteFill style={{ backgroundColor: COR.base, overflow: "hidden" }}>
      <Fundo />
      {/* personagens */}
      <div style={{ position: "absolute", left: 540, top: 1265, width: 0, height: 0 }}>
        <div style={{ position: "absolute", left: -330, top: 190, width: 660, height: 120, borderRadius: "50%",
          background: "radial-gradient(closest-side, rgba(63,182,187,0.55), transparent)" }} />
        <Palco giro={giro} escala={0.95}>
          <div style={{ position: "absolute", transformStyle: "preserve-3d", transform: `translateX(${xMascote}px)` }}>
            <Mascote fala={mascoteFala ? intensidade : 0} aceno={aceno} piscar={piscar} olhar={golpista ? 0.8 : Math.sin(frame / 37)} pulo={pulo} />
          </div>
          {golpista ? (
            <div style={{ position: "absolute", transformStyle: "preserve-3d", transform: `translateX(${interpolate(sep, [0, 1], [700, 230])}px) rotateY(-18deg)` }}>
              <Golpista balanco={Math.sin(frame / 6)} olhar={-0.6} />
            </div>
          ) : null}
        </Palco>
      </div>
      {/* cartão da cena */}
      {!noFim ? (
        <div style={{ position: "absolute", top: 400, left: 80, right: 80, display: "flex", justifyContent: "center" }}>
          <CartaoCena key={atual} cena={fala.cena} f={f} dur={cena.duracao} />
        </div>
      ) : null}
      {!noFim ? <Titulo key={`t${atual}`} texto={fala.titulo} f={f} /> : null}
      {!noFim ? <Legenda palavras={tempo.palavras} destaques={fala.destaques} t={t} /> : null}
      {/* assinatura */}
      <div style={{ position: "absolute", top: 60, left: 0, right: 0, textAlign: "center", fontFamily: MONO, fontSize: 26,
        letterSpacing: "0.3em", color: COR.primariaClara, opacity: 0.9 }}>SPECTRA · BLOG</div>
      {noFim ? <Encerramento f={frame - linha.fimFalas} /> : null}
      {/* áudio */}
      <Audio src={staticFile("audio/trilha.wav")} volume={(fr) => interpolate(fr, [0, 15, linha.total - 30, linha.total], [0, 0.13, 0.13, 0], { extrapolateRight: "clamp" })} />
      {linha.falas.map((c, i) => (
        <Sequence key={i} from={c.inicio} durationInFrames={c.duracao}>
          <Audio src={staticFile(dados.tempos.falas[i].arquivo)} volume={1.6} />
        </Sequence>
      ))}
      <div style={{ display: "none", fontFamily: CORPO }} />
    </AbsoluteFill>
  );
};

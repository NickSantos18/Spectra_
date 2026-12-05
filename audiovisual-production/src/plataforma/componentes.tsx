// Peças do vídeo 2: legenda, captura com "câmera" (zoom e pan) e cabeçalho das cenas.
import React from "react";
import { AbsoluteFill, Easing, OffthreadVideo, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { COR } from "../config.mjs";
import { CORPO, MONO, Moldura, TITULO, useEntrada } from "../components/base";
import { LEGENDA, type FraseLegenda } from "./dados";

const AMARELO = "#FFFC0E";

/** Legenda queimada: a frase atual na base, com a palavra falada em amarelo (padrão: frases do vídeo 2). */
export const Legenda: React.FC<{ frases?: FraseLegenda[] }> = ({ frases = LEGENDA }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const frase = frases.find((f) => t >= f.inicio - 0.05 && t < f.fim);
  if (!frase) return null;
  const opacidade = interpolate(t, [frase.inicio - 0.05, frase.inicio + 0.08, frase.fim - 0.1, frase.fim], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 34, pointerEvents: "none" }}>
      <div
        style={{
          opacity: opacidade,
          maxWidth: 1500,
          padding: "12px 26px 14px",
          backgroundColor: "rgba(7,11,20,0.86)",
          border: `1px solid ${COR.linhaForte}`,
          fontFamily: CORPO,
          fontWeight: 500,
          fontSize: 38,
          lineHeight: 1.3,
          color: COR.texto,
          textAlign: "center",
          letterSpacing: "-0.005em",
        }}
      >
        {frase.palavras.map((p, i) => {
          const falando = t >= p.inicio && t < (frase.palavras[i + 1]?.inicio ?? p.fim + 0.2);
          return (
            <span key={i} style={{ color: falando ? AMARELO : COR.texto, transition: "none" }}>
              {p.texto}
              {i < frase.palavras.length - 1 ? " " : ""}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/** Ponto de câmera sobre a captura (coordenadas da captura 1920×1080). */
export type Camera = { t: number; x: number; y: number; z: number };

/**
 * Captura real dentro da moldura do navegador, com zoom e pan suaves entre pontos de câmera.
 * `inicio` é o segundo da gravação que aparece no primeiro quadro da cena.
 */
export const Captura: React.FC<{
  video: string;
  inicio: number;
  velocidade?: number;
  camera: Camera[];
  largura?: number;
  altura?: number;
  endereco?: string;
  atraso?: number;
}> = ({ video, inicio, velocidade = 1, camera, largura = 1500, altura = 762, endereco = "spectra-jo6j.onrender.com", atraso = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const tempos = camera.map((c) => c.t);
  const suave = { easing: Easing.inOut(Easing.cubic), extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };
  const valor = (campo: "x" | "y" | "z") => (camera.length === 1 ? camera[0][campo] : interpolate(t, tempos, camera.map((c) => c[campo]), suave));
  const escala = (largura / 1920) * valor("z");
  let tx = largura / 2 - valor("x") * escala;
  let ty = altura / 2 - valor("y") * escala;
  tx = Math.min(0, Math.max(largura - 1920 * escala, tx));
  ty = Math.min(0, Math.max(altura - 1080 * escala, ty));
  const e = useEntrada(atraso, 70);
  return (
    <div style={{ opacity: e, transform: `translateY(${(1 - e) * 30}px) scale(${0.985 + 0.015 * e})` }}>
      <Moldura endereco={endereco} largura={largura} altura={altura + 46}>
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${escala})` }}>
          <OffthreadVideo src={staticFile(video)} startFrom={Math.round(inicio * fps)} playbackRate={velocidade} muted style={{ width: 1920, height: 1080 }} />
        </div>
      </Moldura>
    </div>
  );
};

/** Cabeçalho das cenas de captura: número e área em mono + título curto. */
export const Cabecalho: React.FC<{ numero: string; area: string; titulo: string; cor?: string }> = ({ numero, area, titulo, cor = COR.primariaClara }) => {
  const e1 = useEntrada(4);
  const e2 = useEntrada(9);
  return (
    <div style={{ position: "absolute", left: 210, top: 44, display: "flex", alignItems: "baseline", gap: 26 }}>
      <span style={{ fontFamily: MONO, fontSize: 22, letterSpacing: "0.22em", color: cor, opacity: e1, transform: `translateY(${(1 - e1) * 10}px)` }}>
        {numero ? `${numero} · ` : ""}{area.toUpperCase()}
      </span>
      <span style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 52, letterSpacing: "-0.02em", color: COR.texto, opacity: e2, transform: `translateY(${(1 - e2) * 16}px)` }}>
        {titulo}
      </span>
    </div>
  );
};

/** Posição padrão da moldura nas cenas de captura. */
export const MOLDURA = { left: 210, top: 122, largura: 1500, altura: 762 };

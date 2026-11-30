// Peças visuais compartilhadas: fundo, rótulos, títulos, moldura e animações.
import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as carregarHanken } from "@remotion/google-fonts/HankenGrotesk";
import { loadFont as carregarMono } from "@remotion/google-fonts/JetBrainsMono";
import { loadFont as carregarInter } from "@remotion/google-fonts/Inter";
import { COR } from "../config.mjs";

export const { fontFamily: TITULO } = carregarHanken("normal", { weights: ["600", "700", "800"], subsets: ["latin", "latin-ext"] });
export const { fontFamily: MONO } = carregarMono("normal", { weights: ["400", "500"], subsets: ["latin", "latin-ext"] });
export const { fontFamily: CORPO } = carregarInter("normal", { weights: ["300", "400", "500"], subsets: ["latin", "latin-ext"] });

/** Entrada por mola, com atraso em quadros. 0 → 1. */
export function useEntrada(atraso = 0, rigidez = 90): number {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - atraso, fps, config: { damping: 200, stiffness: rigidez } });
}

/** Fade de entrada e saída da cena inteira (transição entre cenas). */
export const Cena: React.FC<{ duracao: number; children: React.ReactNode }> = ({ duracao, children }) => {
  const frame = useCurrentFrame();
  const opacidade = interpolate(frame, [0, 12, duracao - 12, duracao], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return <AbsoluteFill style={{ opacity: opacidade }}>{children}</AbsoluteFill>;
};

/** Fundo do site: base escura + grade fina que desliza devagar. */
export const Fundo: React.FC = () => {
  const frame = useCurrentFrame();
  const deslocamento = (frame * 0.25) % 80;
  return (
    <AbsoluteFill style={{ backgroundColor: COR.base }}>
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${COR.linha} 1px, transparent 1px), linear-gradient(90deg, ${COR.linha} 1px, transparent 1px)`,
          backgroundSize: "80px 80px",
          backgroundPosition: `${deslocamento}px ${deslocamento}px`,
          opacity: 0.35,
        }}
      />
      <AbsoluteFill
        style={{ background: `radial-gradient(ellipse at 50% 40%, rgba(17,142,148,0.10), transparent 60%)` }}
      />
    </AbsoluteFill>
  );
};

/** Rótulo pequeno em mono, maiúsculo, como no site. */
export const Rotulo: React.FC<{ children: React.ReactNode; cor?: string; atraso?: number; tamanho?: number }> = ({
  children,
  cor = COR.primariaClara,
  atraso = 0,
  tamanho = 22,
}) => {
  const e = useEntrada(atraso);
  return (
    <div
      style={{
        fontFamily: MONO,
        fontSize: tamanho,
        letterSpacing: "0.22em",
        textTransform: "uppercase",
        color: cor,
        opacity: e,
        transform: `translateY(${(1 - e) * 14}px)`,
      }}
    >
      {children}
    </div>
  );
};

/** Título grande em Hanken Grotesk 800. */
export const Titulo: React.FC<{ children: React.ReactNode; atraso?: number; tamanho?: number; cor?: string; largura?: number }> = ({
  children,
  atraso = 0,
  tamanho = 88,
  cor = COR.texto,
  largura = 1500,
}) => {
  const e = useEntrada(atraso);
  return (
    <div
      style={{
        fontFamily: TITULO,
        fontWeight: 800,
        fontSize: tamanho,
        lineHeight: 1.04,
        letterSpacing: "-0.03em",
        color: cor,
        maxWidth: largura,
        opacity: e,
        transform: `translateY(${(1 - e) * 26}px)`,
      }}
    >
      {children}
    </div>
  );
};

/** Parágrafo de apoio. */
export const Texto: React.FC<{ children: React.ReactNode; atraso?: number; tamanho?: number; cor?: string; largura?: number }> = ({
  children,
  atraso = 0,
  tamanho = 36,
  cor = COR.texto2,
  largura = 1300,
}) => {
  const e = useEntrada(atraso);
  return (
    <div
      style={{
        fontFamily: CORPO,
        fontWeight: 300,
        fontSize: tamanho,
        lineHeight: 1.45,
        color: cor,
        maxWidth: largura,
        opacity: e,
        transform: `translateY(${(1 - e) * 18}px)`,
      }}
    >
      {children}
    </div>
  );
};

/** Moldura reta de janela de navegador, com o endereço do site no topo. */
export const Moldura: React.FC<{ endereco: string; largura: number; altura: number; children: React.ReactNode }> = ({
  endereco,
  largura,
  altura,
  children,
}) => (
  <div
    style={{
      width: largura,
      height: altura,
      border: `1px solid ${COR.linhaForte}`,
      backgroundColor: COR.base2,
      boxShadow: "0 40px 80px -40px rgba(0,0,0,0.9)",
      display: "flex",
      flexDirection: "column",
      overflow: "hidden",
    }}
  >
    <div
      style={{
        height: 46,
        flex: "none",
        display: "flex",
        alignItems: "center",
        gap: 14,
        padding: "0 18px",
        borderBottom: `1px solid ${COR.linha}`,
        backgroundColor: COR.base3,
      }}
    >
      {[COR.linhaForte, COR.linhaForte, COR.linhaForte].map((c, i) => (
        <span key={i} style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: c }} />
      ))}
      <span style={{ marginLeft: 12, fontFamily: MONO, fontSize: 17, color: COR.texto3 }}>{endereco}</span>
    </div>
    <div style={{ position: "relative", flex: 1, overflow: "hidden" }}>{children}</div>
  </div>
);

/** Zoom lento (efeito Ken Burns) para capturas estáticas. */
export function useZoomLento(duracao: number, de = 1, ate = 1.06): number {
  const frame = useCurrentFrame();
  return interpolate(frame, [0, duracao], [de, ate], { easing: Easing.inOut(Easing.quad), extrapolateRight: "clamp" });
}

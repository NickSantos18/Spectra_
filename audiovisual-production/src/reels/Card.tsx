// Arte das publicações do feed (1080x1350): título, cartão da cena e o Spec
// (com o golpista quando a dica é sobre um golpe). Mesmo visual dos reels.
import React from "react";
import { AbsoluteFill } from "remotion";
import { MONO, TITULO } from "../components/base";
import { COR, SITE } from "../config.mjs";
import { CartaoCena } from "./Cenas";
import { Golpista, Mascote, Palco } from "./Voxel";
import feed from "../../reels/posts-feed.json";

export type PostFeed = {
  id: string;
  imagem: { titulo: string; golpista: boolean; cena: { tipo: string; [k: string]: any } };
  titulo: string;
  texto: string;
};
export const POSTS_FEED = (feed as unknown as { posts: PostFeed[] }).posts;

const AMARELO = "#FFFC0E";

export const Card: React.FC<{ post: PostFeed; numero: number }> = ({ post, numero }) => {
  const { titulo, golpista, cena } = post.imagem;
  return (
    <AbsoluteFill style={{ background: "radial-gradient(120% 70% at 50% 25%, #0E2A44 0%, #070B14 62%)", overflow: "hidden" }}>
      <AbsoluteFill style={{ background: "radial-gradient(60% 30% at 20% 78%, rgba(17,142,148,0.32), transparent 70%)" }} />
      <AbsoluteFill style={{ background: "radial-gradient(55% 28% at 84% 74%, rgba(37,72,160,0.36), transparent 70%)" }} />
      {/* chão em grade */}
      <svg width={1080} height={420} viewBox="0 0 1080 420" style={{ position: "absolute", left: 0, top: 1010 }}>
        <rect x={0} y={0} width={1080} height={3} fill="#3FB6BB" opacity={0.8} />
        <g stroke="#3FB6BB" strokeOpacity={0.35} strokeWidth={2}>
          {Array.from({ length: 23 }).map((_, i) => {
            const xb = -1600 + i * 195;
            return <line key={`v${i}`} x1={540 + (xb - 540) * 0.06} y1={0} x2={xb} y2={420} />;
          })}
          {Array.from({ length: 7 }).map((_, i) => {
            const k = (i + 0.5) / 7;
            return <line key={`h${i}`} x1={0} y1={420 * k * k} x2={1080} y2={420 * k * k} />;
          })}
        </g>
      </svg>
      {/* personagens */}
      <div style={{ position: "absolute", left: 540, top: 1095, width: 0, height: 0 }}>
        <div style={{ position: "absolute", left: -300, top: 160, width: 600, height: 100, borderRadius: "50%",
          background: "radial-gradient(closest-side, rgba(63,182,187,0.55), transparent)" }} />
        <Palco giro={-10} escala={0.78}>
          <div style={{ position: "absolute", transformStyle: "preserve-3d", transform: `translateX(${golpista ? -220 : 0}px)` }}>
            <Mascote fala={0.4} aceno={golpista ? 12 : 70} piscar={false} olhar={golpista ? 0.8 : 0.1} pulo={0} />
          </div>
          {golpista ? (
            <div style={{ position: "absolute", transformStyle: "preserve-3d", transform: "translateX(240px) rotateY(-18deg)" }}>
              <Golpista balanco={0.3} olhar={-0.6} />
            </div>
          ) : null}
        </Palco>
      </div>
      {/* cartão da cena */}
      <div style={{ position: "absolute", top: 330, left: 80, right: 80, display: "flex", justifyContent: "center" }}>
        <CartaoCena cena={cena} f={90} dur={120} />
      </div>
      {/* título */}
      <div style={{ position: "absolute", top: 120, left: 60, right: 60, textAlign: "center", fontFamily: TITULO, fontWeight: 800,
        fontSize: titulo.length > 14 ? 80 : 108, lineHeight: 1.02, color: AMARELO, WebkitTextStroke: "16px #000",
        paintOrder: "stroke fill", textShadow: "0 10px 0 #000, 0 0 40px rgba(255,252,14,0.25)" }}>
        {titulo}
      </div>
      <div style={{ position: "absolute", top: 58, left: 0, right: 0, textAlign: "center", fontFamily: MONO, fontSize: 26,
        letterSpacing: "0.3em", color: COR.primariaClara }}>
        SPECTRA · DICA {String(numero).padStart(2, "0")}
      </div>
      <div style={{ position: "absolute", bottom: 34, left: 0, right: 0, textAlign: "center", fontFamily: MONO, fontSize: 28,
        color: COR.texto2 }}>
        {SITE}
      </div>
    </AbsoluteFill>
  );
};

// Personagens em blocos (voxel) feitos só com CSS 3D: cada peça é um cuboide
// de seis faces com sombreamento fixo (topo claro, lateral escura).
import React from "react";
import { Img, staticFile } from "remotion";

type Face = "frente" | "tras" | "direita" | "esquerda" | "topo" | "base";

function sombrear(hex: string, fator: number): string {
  const h = hex.replace("#", "");
  const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  const r = c.map((v) => Math.max(0, Math.min(255, Math.round(fator >= 1 ? v + (255 - v) * (fator - 1) : v * fator))));
  return `rgb(${r[0]},${r[1]},${r[2]})`;
}

const LUZ: Record<Face, number> = { frente: 1, tras: 0.55, direita: 0.72, esquerda: 0.82, topo: 1.22, base: 0.45 };

/** Cuboide centrado em (x, y, z), com largura w, altura h e profundidade d (px). */
export const Cubo: React.FC<{
  x?: number; y?: number; z?: number; w: number; h: number; d: number; cor: string;
  frente?: React.ReactNode; brilho?: string; rot?: string;
}> = ({ x = 0, y = 0, z = 0, w, h, d, cor, frente, brilho, rot = "" }) => {
  const faces: [Face, number, number, string][] = [
    ["frente", w, h, `translateZ(${d / 2}px)`],
    ["tras", w, h, `rotateY(180deg) translateZ(${d / 2}px)`],
    ["direita", d, h, `rotateY(90deg) translateZ(${w / 2}px)`],
    ["esquerda", d, h, `rotateY(-90deg) translateZ(${w / 2}px)`],
    ["topo", w, d, `rotateX(90deg) translateZ(${h / 2}px)`],
    ["base", w, d, `rotateX(-90deg) translateZ(${h / 2}px)`],
  ];
  return (
    <div style={{ position: "absolute", left: 0, top: 0, transformStyle: "preserve-3d", transform: `translate3d(${x}px, ${y}px, ${z}px) ${rot}` }}>
      {faces.map(([nome, fw, fh, t]) => (
        <div
          key={nome}
          style={{
            position: "absolute", width: fw, height: fh, left: -fw / 2, top: -fh / 2,
            background: sombrear(cor, LUZ[nome]), transform: t, backfaceVisibility: "hidden",
            boxShadow: brilho && nome === "frente" ? `0 0 40px ${brilho}` : undefined,
            outline: "1px solid rgba(0,0,0,0.18)", outlineOffset: -1,
          }}
        >
          {nome === "frente" ? frente : null}
        </div>
      ))}
    </div>
  );
};

/** Grupo 3D (para girar braços, cabeça etc. em torno de um ponto). */
export const Grupo: React.FC<{ x?: number; y?: number; z?: number; rot?: string; children: React.ReactNode }> = ({
  x = 0, y = 0, z = 0, rot = "", children,
}) => (
  <div style={{ position: "absolute", left: 0, top: 0, transformStyle: "preserve-3d", transform: `translate3d(${x}px, ${y}px, ${z}px) ${rot}` }}>
    {children}
  </div>
);

/** Palco 3D: perspectiva e câmera levemente de cima. */
export const Palco: React.FC<{ giro: number; inclinacao?: number; escala?: number; children: React.ReactNode }> = ({
  giro, inclinacao = -10, escala = 1, children,
}) => (
  <div style={{ position: "absolute", left: "50%", top: "50%", perspective: 1800, transformStyle: "preserve-3d" }}>
    <div style={{ transformStyle: "preserve-3d", transform: `scale(${escala}) rotateX(${inclinacao}deg) rotateY(${giro}deg)` }}>
      {children}
    </div>
  </div>
);

/**
 * Spec, o mascote do Spectra: robô-guardião em blocos, com viseira de tela.
 * fala: 0–1 (intensidade da voz agora), aceno: ângulo do braço direito.
 */
export const Mascote: React.FC<{ fala: number; aceno: number; piscar: boolean; olhar: number; pulo: number }> = ({
  fala, aceno, piscar, olhar, pulo,
}) => {
  const TEAL = "#118E94", ESCURO = "#16213A", METAL = "#2A3852", VISOR = "#04191A", CLARO = "#3FB6BB";
  const olho = (lado: number) => (
    <div style={{
      position: "absolute", top: 34, left: lado < 0 ? 30 : 104, width: 42, height: piscar ? 6 : 34,
      marginTop: piscar ? 14 : 0, background: "#7FF7F2", borderRadius: 6, boxShadow: "0 0 22px #3FFFF7",
      transform: `translateX(${olhar * 8}px)`,
    }} />
  );
  const boca = (
    <div style={{
      position: "absolute", left: 68, top: 86, width: 40, height: 6 + fala * 16, background: "#7FF7F2",
      borderRadius: 4, boxShadow: "0 0 16px #3FFFF7", opacity: 0.85,
    }} />
  );
  return (
    <Grupo y={-pulo}>
      {/* pernas */}
      <Cubo x={-34} y={150} w={52} h={90} d={56} cor={ESCURO} />
      <Cubo x={34} y={150} w={52} h={90} d={56} cor={ESCURO} />
      <Cubo x={-34} y={200} z={8} w={58} h={22} d={74} cor={TEAL} />
      <Cubo x={34} y={200} z={8} w={58} h={22} d={74} cor={TEAL} />
      {/* tronco com escudo */}
      <Cubo x={0} y={40} w={150} h={140} d={92} cor={METAL}
        frente={
          <div style={{ position: "absolute", left: 21, top: 14, width: 108, height: 108, borderRadius: 16, background: VISOR,
            boxShadow: `inset 0 0 0 4px ${TEAL}, 0 0 26px rgba(63,255,247,${0.35 + fala * 0.4})`, display: "grid", placeItems: "center" }}>
            <Img src={staticFile("assets/simbolo-s.png")} style={{ width: 92, height: 92, filter: `drop-shadow(0 0 ${6 + fala * 10}px #3FFFF7)` }} />
          </div>
        } />
      <Cubo x={0} y={-36} w={164} h={14} d={100} cor={TEAL} />
      {/* braço esquerdo (parado) */}
      <Grupo x={-98} y={-10} rot={`rotateZ(${6 + fala * 4}deg)`}>
        <Cubo y={50} w={42} h={110} d={48} cor={METAL} />
        <Cubo y={116} w={46} h={30} d={52} cor={TEAL} />
      </Grupo>
      {/* braço direito (acena) */}
      <Grupo x={98} y={-10} rot={`rotateZ(${-6 - aceno}deg)`}>
        <Cubo y={50} w={42} h={110} d={48} cor={METAL} />
        <Cubo y={116} w={46} h={30} d={52} cor={TEAL} />
      </Grupo>
      {/* cabeça */}
      <Grupo y={-122} rot={`rotateY(${olhar * 10}deg) rotateZ(${fala * 2}deg)`}>
        <Cubo w={176} h={150} d={150} cor={ESCURO}
          frente={
            <div style={{ position: "absolute", left: 10, top: 22, width: 156, height: 112, background: VISOR,
              borderRadius: 14, boxShadow: "inset 0 0 0 4px #118E94" }}>
              {olho(-1)}{olho(1)}{boca}
            </div>
          } />
        <Cubo y={-82} w={120} h={14} d={110} cor={TEAL} />
        <Cubo y={-112} w={12} h={46} d={12} cor={METAL} />
        <Cubo y={-140} w={24} h={24} d={24} cor={CLARO} brilho="#3FFFF7" />
        <Cubo x={-96} y={6} w={18} h={64} d={64} cor={TEAL} />
        <Cubo x={96} y={6} w={18} h={64} d={64} cor={TEAL} />
      </Grupo>
    </Grupo>
  );
};

/** O golpista: figura de moletom vermelho com capuz e máscara. */
export const Golpista: React.FC<{ balanco: number; olhar: number }> = ({ balanco, olhar }) => {
  const MOLETOM = "#B3261E", ESCURO = "#1A1016", ROSTO = "#0B0B10";
  return (
    <Grupo rot={`rotateZ(${balanco * 3}deg)`}>
      <Cubo x={-30} y={150} w={48} h={90} d={52} cor={ESCURO} />
      <Cubo x={30} y={150} w={48} h={90} d={52} cor={ESCURO} />
      <Cubo x={0} y={40} w={140} h={140} d={86} cor={MOLETOM}
        frente={<div style={{ position: "absolute", left: 30, top: 84, width: 80, height: 34, background: "rgba(0,0,0,0.25)", borderRadius: 6 }} />} />
      <Grupo x={-92} y={-10} rot={`rotateZ(${10 + balanco * 6}deg)`}><Cubo y={52} w={40} h={112} d={46} cor={MOLETOM} /></Grupo>
      <Grupo x={92} y={-10} rot={`rotateZ(${-10 - balanco * 6}deg)`}><Cubo y={52} w={40} h={112} d={46} cor={MOLETOM} /></Grupo>
      <Grupo y={-118} rot={`rotateY(${olhar * 12}deg)`}>
        <Cubo w={164} h={150} d={146} cor={MOLETOM}
          frente={
            <div style={{ position: "absolute", left: 22, top: 26, width: 120, height: 108, background: ROSTO, borderRadius: 10 }}>
              <div style={{ position: "absolute", left: 22, top: 40, width: 26, height: 10, background: "#FF4438", boxShadow: "0 0 14px #FF4438" }} />
              <div style={{ position: "absolute", left: 72, top: 40, width: 26, height: 10, background: "#FF4438", boxShadow: "0 0 14px #FF4438" }} />
            </div>
          } />
        <Cubo y={-82} w={172} h={20} d={150} cor={sombrear(MOLETOM, 0.85).replace(/rgb\((\d+),(\d+),(\d+)\)/, (_, r, g, b) => "#" + [r, g, b].map((v: string) => Number(v).toString(16).padStart(2, "0")).join(""))} />
      </Grupo>
    </Grupo>
  );
};

// Cenas de captura do vídeo 2: uma moldura de navegador com "planos" (tomadas)
// cortados no tempo da narração. Cada plano mostra um trecho de uma gravação
// real, com zoom e pan suaves; pode congelar um quadro para a câmera passear.
import React from "react";
import { AbsoluteFill, Easing, Freeze, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { COR } from "../config.mjs";
import { Fundo, Moldura, useEntrada } from "../components/base";
import { Cabecalho, Camera, MOLDURA } from "./componentes";

export type Plano = {
  /** Segundo da cena em que o plano entra. */
  de: number;
  /** Gravação em public/captures, sem extensão: "blog" (= plataforma/blog) ou "laudo/demo". */
  video: string;
  /** Segundo da gravação mostrado quando o plano entra. */
  inicio: number;
  velocidade?: number;
  /** Mantém o quadro de `inicio` parado (a câmera continua se movendo). */
  congelar?: boolean;
  /** Pontos de câmera; `t` em segundos desde a entrada do plano. */
  camera: Camera[];
  /** Anel de destaque sobre um elemento (coordenadas da captura), a partir de `de` segundos do plano. */
  destaque?: { x: number; y: number; raio: number; de: number };
  /** Molduras de destaque (retângulos) sobre trechos da captura, de `de` até `ate` segundos do plano. */
  caixas?: Caixa[];
};

export type Caixa = { x: number; y: number; largura: number; altura: number; de: number; ate?: number };

/** Retângulo amarelo que marca um trecho da captura enquanto a narração fala dele. */
const Moldurinha: React.FC<Caixa> = ({ x, y, largura, altura, de, ate }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  if (t < de || (ate !== undefined && t > ate + 0.3)) return null;
  const entrada = Math.min(1, (t - de) / 0.3);
  const saida = ate === undefined ? 1 : Math.min(1, Math.max(0, (ate + 0.3 - t) / 0.3));
  const folga = 8 * (1 - entrada);
  return (
    <div
      style={{
        position: "absolute",
        left: x - 6 - folga,
        top: y - 6 - folga,
        width: largura + 12 + folga * 2,
        height: altura + 12 + folga * 2,
        border: "3px solid #FFFC0E",
        boxShadow: "0 0 16px rgba(255,252,14,0.45)",
        opacity: entrada * saida,
      }}
    />
  );
};

/** Anel que pulsa em volta de um elemento da captura (desenhado no mesmo sistema de coordenadas). */
const Anel: React.FC<{ x: number; y: number; raio: number; de: number }> = ({ x, y, raio, de }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps - de;
  if (t < 0) return null;
  const entrada = Math.min(1, t / 0.35);
  const pulso = 1 + 0.12 * Math.sin(t * Math.PI * 2 * 1.1);
  return (
    <div
      style={{
        position: "absolute",
        left: x - raio,
        top: y - raio,
        width: raio * 2,
        height: raio * 2,
        borderRadius: "50%",
        border: `4px solid #FFFC0E`,
        boxShadow: "0 0 18px rgba(255,252,14,0.55)",
        opacity: entrada,
        transform: `scale(${(0.6 + 0.4 * entrada) * pulso})`,
      }}
    />
  );
};

const Tomada: React.FC<{ plano: Plano; largura: number; altura: number; fadeEntrada: number }> = ({ plano, largura, altura, fadeEntrada }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const cam = plano.camera;
  const suave = { easing: Easing.inOut(Easing.cubic), extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };
  const valor = (campo: "x" | "y" | "z") => (cam.length === 1 ? cam[0][campo] : interpolate(t, cam.map((c) => c.t), cam.map((c) => c[campo]), suave));
  const escala = (largura / 1920) * valor("z");
  const tx = Math.min(0, Math.max(largura - 1920 * escala, largura / 2 - valor("x") * escala));
  const ty = Math.min(0, Math.max(altura - 1080 * escala, altura / 2 - valor("y") * escala));
  const opacidade = fadeEntrada ? interpolate(frame, [0, fadeEntrada], [0, 1], { extrapolateRight: "clamp" }) : 1;
  const video = (
    <OffthreadVideo
      src={staticFile(`captures/${plano.video.includes("/") ? plano.video : `plataforma/${plano.video}`}.webm`)}
      startFrom={Math.round(plano.inicio * fps)}
      playbackRate={plano.velocidade ?? 1}
      muted
      style={{ width: 1920, height: 1080 }}
    />
  );
  return (
    <AbsoluteFill style={{ opacity: opacidade, backgroundColor: COR.base2 }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${escala})` }}>
        {plano.congelar ? <Freeze frame={0}>{video}</Freeze> : video}
        {plano.destaque ? <Anel {...plano.destaque} /> : null}
        {plano.caixas?.map((c, i) => <Moldurinha key={i} {...c} />)}
      </div>
    </AbsoluteFill>
  );
};

export type ConfigCaptura = {
  numero: string;
  area: string;
  titulo: string;
  /** Título que muda ao longo da cena: [segundo, texto]. */
  titulos?: [number, string][];
  cor?: string;
  planos: Plano[];
  endereco?: string;
};

export const CenaCaptura: React.FC<{ cfg: ConfigCaptura; duracao: number; children?: React.ReactNode }> = ({ cfg, duracao, children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const entrada = useEntrada(0, 80);
  const titulo = cfg.titulos ? [...cfg.titulos].reverse().find(([s]) => t >= s)?.[1] ?? cfg.titulo : cfg.titulo;
  return (
    <AbsoluteFill>
      <Fundo />
      <Cabecalho key={titulo} numero={cfg.numero} area={cfg.area} titulo={titulo} cor={cfg.cor} />
      <div style={{ position: "absolute", left: MOLDURA.left, top: MOLDURA.top, opacity: entrada, transform: `translateY(${(1 - entrada) * 24}px)` }}>
        <Moldura endereco={cfg.endereco ?? "spectra-jo6j.onrender.com"} largura={MOLDURA.largura} altura={MOLDURA.altura + 46}>
          {cfg.planos.map((plano, i) => {
            const de = Math.round(plano.de * fps);
            const ate = i + 1 < cfg.planos.length ? Math.round(cfg.planos[i + 1].de * fps) + 6 : duracao;
            return (
              <Sequence key={i} from={de} durationInFrames={Math.max(1, ate - de)} name={`${plano.video}@${plano.inicio}`}>
                <Tomada plano={plano} largura={MOLDURA.largura} altura={MOLDURA.altura} fadeEntrada={i === 0 ? 0 : 6} />
              </Sequence>
            );
          })}
        </Moldura>
      </div>
      {children}
    </AbsoluteFill>
  );
};

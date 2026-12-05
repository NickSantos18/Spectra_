// Composição do vídeo 2 (Além do laudo): cenas em sequência com transição
// cruzada, narração fala a fala, trilha com volume que baixa sob a voz e a
// legenda queimada por cima de tudo.
import React from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { COR } from "../config.mjs";
import { LINHA, volumeTrilha } from "./dados";
import { TRANSICAO } from "./linha.mjs";
import { Abertura, Encerramento, Pilares } from "./cenas-texto";
import { CenaCapturaPorId } from "./cenas-captura";
import { Legenda } from "./componentes";

/** A cena seguinte entra por cima da anterior (que continua por TRANSICAO quadros). */
const Entrada: React.FC<{ ativa: boolean; children: React.ReactNode }> = ({ ativa, children }) => {
  const frame = useCurrentFrame();
  const opacidade = ativa ? interpolate(frame, [0, TRANSICAO], [0, 1], { extrapolateRight: "clamp" }) : 1;
  return <AbsoluteFill style={{ opacity: opacidade }}>{children}</AbsoluteFill>;
};

export const Plataforma: React.FC = () => {
  const { fps } = useVideoConfig();
  const ultimo = LINHA.cenas.length - 1;
  return (
    <AbsoluteFill style={{ backgroundColor: COR.base }}>
      {LINHA.cenas.map((cena, i) => {
        const duracao = cena.quadros + (i < ultimo ? TRANSICAO : 0);
        const conteudo =
          cena.id === "abertura" ? <Abertura /> :
          cena.id === "pilares" ? <Pilares /> :
          cena.id === "encerramento" ? <Encerramento duracao={duracao} /> :
          <CenaCapturaPorId id={cena.id} duracao={duracao} />;
        return (
          <Sequence key={cena.id} from={cena.inicioQuadro} durationInFrames={duracao} name={cena.id}>
            <Entrada ativa={i > 0}>{conteudo}</Entrada>
          </Sequence>
        );
      })}
      {LINHA.cenas.flatMap((cena) =>
        cena.falas.map((fala, j) => (
          <Sequence
            key={`${cena.id}-${j}`}
            from={cena.inicioQuadro + Math.round(fala.inicio * fps)}
            durationInFrames={Math.ceil(fala.duracao * fps) + 6}
            name={`voz · ${cena.id} ${j + 1}`}
          >
            {/* +3 dB na voz: no rascunho a mixagem ficou baixa (cerca de -24 dBFS RMS). */}
            <Audio src={staticFile(fala.arquivo)} volume={1.4} />
          </Sequence>
        )),
      )}
      <Audio src={staticFile("plataforma/trilha.wav")} volume={(f) => volumeTrilha(f / fps)} />
      <Legenda />
    </AbsoluteFill>
  );
};

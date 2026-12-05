// Vídeo 1 na versão narrada (o laudo): cenas em sequência com transição cruzada,
// narração fala a fala, trilha que baixa sob a voz e a legenda queimada por cima.
//
// `comFecho={false}` é a parte que abre o vídeo completo: sem o fecho, a última
// cena se estende por TRANSICAO quadros (a emenda com o vídeo 2) e a trilha sai em fade.
import React from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { COR } from "../config.mjs";
import { TRANSICAO } from "../plataforma/linha.mjs";
import { Legenda } from "../plataforma/componentes";
import { FIM_SEM_FECHO, LEGENDA, LINHA, volumeTrilha } from "./dados";
import { Camadas, CenaCapturaLaudo, Contraste, Fecho, Intro, Limites, Nota, Problema } from "./cenas";

const LIMITE = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

/** A cena seguinte entra por cima da anterior (que continua por TRANSICAO quadros). */
const Entrada: React.FC<{ ativa: boolean; children: React.ReactNode }> = ({ ativa, children }) => {
  const frame = useCurrentFrame();
  const opacidade = ativa ? interpolate(frame, [0, TRANSICAO], [0, 1], { extrapolateRight: "clamp" }) : 1;
  return <AbsoluteFill style={{ opacity: opacidade }}>{children}</AbsoluteFill>;
};

const conteudoDa = (id: string, duracao: number) => {
  switch (id) {
    case "intro": return <Intro />;
    case "problema": return <Problema />;
    case "camadas": return <Camadas duracao={duracao} />;
    case "nota": return <Nota />;
    case "contraste": return <Contraste />;
    case "limites": return <Limites />;
    case "fecho": return <Fecho duracao={duracao} />;
    default: return <CenaCapturaLaudo id={id} duracao={duracao} />;
  }
};

export const Laudo: React.FC<{ comFecho?: boolean }> = ({ comFecho = true }) => {
  const { fps } = useVideoConfig();
  const cenas = comFecho ? LINHA.cenas : LINHA.cenas.filter((c) => c.id !== "fecho");
  const ultimo = cenas.length - 1;
  const fim = comFecho ? LINHA.total : FIM_SEM_FECHO;
  return (
    <AbsoluteFill style={{ backgroundColor: COR.base }}>
      {cenas.map((cena, i) => {
        const duracao = cena.quadros + (i < ultimo || !comFecho ? TRANSICAO : 0);
        return (
          <Sequence key={cena.id} from={cena.inicioQuadro} durationInFrames={duracao} name={cena.id}>
            <Entrada ativa={i > 0}>{conteudoDa(cena.id, duracao)}</Entrada>
          </Sequence>
        );
      })}
      {cenas.flatMap((cena) =>
        cena.falas.map((fala, j) => (
          <Sequence
            key={`${cena.id}-${j}`}
            from={cena.inicioQuadro + Math.round(fala.inicio * fps)}
            durationInFrames={Math.ceil(fala.duracao * fps) + 6}
            name={`voz · ${cena.id} ${j + 1}`}
          >
            {/* +3 dB na voz, como no vídeo 2 (mixagem revisada). */}
            <Audio src={staticFile(fala.arquivo)} volume={1.4} />
          </Sequence>
        )),
      )}
      <Audio
        src={staticFile("laudo/trilha.wav")}
        volume={(f) => volumeTrilha(f / fps) * (comFecho ? 1 : interpolate(f, [fim - 45, fim + TRANSICAO], [1, 0], LIMITE))}
      />
      <Legenda frases={LEGENDA} />
    </AbsoluteFill>
  );
};

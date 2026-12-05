// Vídeo completo: o laudo (vídeo 1 narrado, sem o fecho) e, emendada com uma
// transição cruzada, a plataforma (vídeo 2 inteiro, que termina nos créditos).
// A abertura do vídeo 2 ("Você já conhece o laudo do Spectra. Agora, conheça
// tudo o que vem depois dele.") faz a ponte entre as duas partes.
import React from "react";
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";
import { COR } from "../config.mjs";
import { TRANSICAO } from "../plataforma/linha.mjs";
import { Laudo } from "../laudo/Laudo";
import { FIM_SEM_FECHO } from "../laudo/dados";
import { Plataforma } from "../plataforma/Plataforma";
import { LINHA as LINHA_PLATAFORMA } from "../plataforma/dados";

export const DURACAO_COMPLETO = FIM_SEM_FECHO + LINHA_PLATAFORMA.total;

const Entra: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  return <AbsoluteFill style={{ opacity: interpolate(frame, [0, TRANSICAO], [0, 1], { extrapolateRight: "clamp" }) }}>{children}</AbsoluteFill>;
};

export const Completo: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: COR.base }}>
    <Sequence from={0} durationInFrames={FIM_SEM_FECHO + TRANSICAO} name="1 · o laudo">
      <Laudo comFecho={false} />
    </Sequence>
    <Sequence from={FIM_SEM_FECHO} durationInFrames={LINHA_PLATAFORMA.total} name="2 · a plataforma">
      <Entra>
        <Plataforma />
      </Entra>
    </Sequence>
  </AbsoluteFill>
);

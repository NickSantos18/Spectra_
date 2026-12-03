import React from "react";
import { Composition } from "remotion";
import { Spectra } from "./compositions/Spectra";
import { ALTURA, DURACAO_SEGUNDOS, FPS, LARGURA } from "./config.mjs";
import { Reel } from "./reels/Reel";
import { REELS, linhaDoTempo } from "./reels/dados";

export const Raiz: React.FC = () => (
  <>
    <Composition
      id="Spectra"
      component={Spectra}
      durationInFrames={DURACAO_SEGUNDOS * FPS}
      fps={FPS}
      width={LARGURA}
      height={ALTURA}
    />
    {/* Reels verticais de cibersegurança para o blog (ver reels/roteiros.json). */}
    {REELS.map((dados) => (
      <Composition
        key={dados.roteiro.id}
        id={dados.roteiro.id}
        component={Reel}
        defaultProps={{ dados }}
        durationInFrames={linhaDoTempo(dados, FPS).total}
        fps={FPS}
        width={1080}
        height={1920}
      />
    ))}
  </>
);

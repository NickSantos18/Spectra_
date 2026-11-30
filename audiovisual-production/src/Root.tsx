import React from "react";
import { Composition } from "remotion";
import { Spectra } from "./compositions/Spectra";
import { ALTURA, DURACAO_SEGUNDOS, FPS, LARGURA } from "./config.mjs";

export const Raiz: React.FC = () => (
  <Composition
    id="Spectra"
    component={Spectra}
    durationInFrames={DURACAO_SEGUNDOS * FPS}
    fps={FPS}
    width={LARGURA}
    height={ALTURA}
  />
);

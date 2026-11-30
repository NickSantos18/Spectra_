// Composição completa: as 10 cenas em sequência + trilha sonora.
import React from "react";
import { AbsoluteFill, Audio, Series, staticFile } from "remotion";
import { CENAS, COR, FPS } from "../config.mjs";
import { Abertura } from "../scenes/Abertura";
import { Problema } from "../scenes/Problema";
import { Solucao } from "../scenes/Solucao";
import { Demonstracao } from "../scenes/Demonstracao";
import { Camadas } from "../scenes/Camadas";
import { Nota } from "../scenes/Nota";
import { Visita } from "../scenes/Visita";
import { Contraste } from "../scenes/Contraste";
import { Limites } from "../scenes/Limites";
import { Encerramento } from "../scenes/Encerramento";

const COMPONENTES: Record<string, React.FC<{ duracao: number }>> = {
  abertura: Abertura,
  problema: Problema,
  solucao: Solucao,
  demonstracao: Demonstracao,
  camadas: Camadas,
  nota: Nota,
  visita: Visita,
  contraste: Contraste,
  limites: Limites,
  encerramento: Encerramento,
};

export const Spectra: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: COR.base }}>
    <Series>
      {CENAS.map((cena) => {
        const Componente = COMPONENTES[cena.id];
        const duracao = cena.segundos * FPS;
        return (
          <Series.Sequence key={cena.id} durationInFrames={duracao} name={cena.id}>
            <Componente duracao={duracao} />
          </Series.Sequence>
        );
      })}
    </Series>
    <Audio src={staticFile("audio/trilha.wav")} volume={0.55} />
  </AbsoluteFill>
);

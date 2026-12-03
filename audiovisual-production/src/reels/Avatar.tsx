// Retrato do Spec (cabeça e peito) para o avatar do assistente no site.
// Renderizado como PNG transparente: parado e falando.
import React from "react";
import { AbsoluteFill } from "remotion";
import { Mascote, Palco } from "./Voxel";

export const Avatar: React.FC<{ falando: boolean }> = ({ falando }) => (
  <AbsoluteFill>
    <div style={{ position: "absolute", left: 256, top: 372, width: 0, height: 0 }}>
      <Palco giro={-16} inclinacao={-8} escala={1.2}>
        <Mascote fala={falando ? 1 : 0} aceno={8} piscar={false} olhar={0.15} pulo={0} />
      </Palco>
    </div>
  </AbsoluteFill>
);

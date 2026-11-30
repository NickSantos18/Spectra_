// Cena 3: a solução. Página inicial real, com a promessa em uma frase.
import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { Cena, Fundo, MONO, Moldura, Rotulo, Titulo, useEntrada, useZoomLento } from "../components/base";
import { COR, SITE } from "../config.mjs";

export const Solucao: React.FC<{ duracao: number }> = ({ duracao }) => {
  const zoom = useZoomLento(duracao, 1, 1.08);
  const janela = useEntrada(6, 70);
  return (
    <Cena duracao={duracao}>
      <Fundo />
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 70, gap: 34 }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
          <Rotulo>A solução</Rotulo>
          <Titulo tamanho={70} atraso={6}>Cole o link. Receba um laudo.</Titulo>
        </div>
        <div style={{ opacity: janela, transform: `translateY(${(1 - janela) * 60}px)` }}>
          <Moldura endereco={`https://${SITE}`} largura={1240} altura={698 + 46}>
            <Img
              src={staticFile("captures/inicio-hero.png")}
              style={{ width: 1240, height: 698, objectFit: "cover", transform: `scale(${zoom})`, transformOrigin: "50% 55%" }}
            />
          </Moldura>
        </div>
      </AbsoluteFill>
      <div
        style={{
          position: "absolute",
          bottom: 34,
          width: "100%",
          textAlign: "center",
          fontFamily: MONO,
          fontSize: 22,
          letterSpacing: "0.14em",
          color: COR.texto2,
        }}
      >
        CAPTURA REAL DA PÁGINA INICIAL PUBLICADA
      </div>
    </Cena>
  );
};

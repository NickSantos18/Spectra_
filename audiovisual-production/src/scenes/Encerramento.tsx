// Cena 10: encerramento com chamada para ação.
import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { Cena, CORPO, Fundo, MONO, TITULO, useEntrada } from "../components/base";
import { COR, SITE } from "../config.mjs";

export const Encerramento: React.FC<{ duracao: number }> = ({ duracao }) => {
  const logo = useEntrada(4, 70);
  const frase = useEntrada(22);
  const url = useEntrada(40);
  return (
    <Cena duracao={duracao}>
      <Fundo />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 40 }}>
        <Img src={staticFile("assets/logo.svg")} style={{ width: 500, opacity: logo, transform: `scale(${0.9 + logo * 0.1})` }} />
        <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 64, color: COR.texto, letterSpacing: "-0.02em", opacity: frase }}>
          Descubra o golpe antes do clique.
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, opacity: url }}>
          <div
            style={{
              fontFamily: MONO,
              fontSize: 40,
              color: COR.primariaClara,
              padding: "14px 34px",
              border: `1px solid ${COR.primaria}`,
              backgroundColor: "rgba(17,142,148,0.12)",
            }}
          >
            {SITE}
          </div>
          <div style={{ fontFamily: CORPO, fontSize: 28, color: COR.texto2 }}>Crie sua conta e analise o próximo link antes de clicar.</div>
        </div>
      </AbsoluteFill>
    </Cena>
  );
};

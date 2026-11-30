// Cena 1: impacto inicial. Logo e a frase-promessa do produto.
import React from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Cena, Fundo, TITULO, useEntrada } from "../components/base";
import { COR } from "../config.mjs";

const FRASE = "Descubra o golpe antes do clique.";

export const Abertura: React.FC<{ duracao: number }> = ({ duracao }) => {
  const frame = useCurrentFrame();
  const logo = useEntrada(4, 70);
  const letras = Math.floor(interpolate(frame, [40, 40 + FRASE.length * 1.6], [0, FRASE.length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  return (
    <Cena duracao={duracao}>
      <Fundo />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 56 }}>
        <Img
          src={staticFile("assets/logo.svg")}
          style={{ width: 620, opacity: logo, transform: `scale(${0.86 + logo * 0.14})` }}
        />
        <div
          style={{
            fontFamily: TITULO,
            fontWeight: 700,
            fontSize: 58,
            letterSpacing: "-0.02em",
            color: COR.texto,
            height: 70,
          }}
        >
          {FRASE.slice(0, letras)}
          <span style={{ color: COR.primariaClara, opacity: letras < FRASE.length && frame % 20 < 10 ? 1 : 0 }}>|</span>
        </div>
      </AbsoluteFill>
    </Cena>
  );
};

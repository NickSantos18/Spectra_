// Cena 9: honestidade. O que a nota significa e o que ela não promete.
import React from "react";
import { AbsoluteFill } from "remotion";
import { Cena, Fundo, Rotulo, Texto, Titulo } from "../components/base";
import { COR } from "../config.mjs";

export const Limites: React.FC<{ duracao: number }> = ({ duracao }) => (
  <Cena duracao={duracao}>
    <Fundo />
    <AbsoluteFill style={{ justifyContent: "center", padding: "0 160px", gap: 30 }}>
      <Rotulo>Transparência</Rotulo>
      <Titulo tamanho={80} atraso={4}>
        "Nenhum sinal" não é o mesmo que "seguro".
      </Titulo>
      <Texto atraso={24} tamanho={38} largura={1450}>
        Um golpe criado hoje ainda não foi denunciado por ninguém. Por isso o laudo mostra cada evidência e
        avisa quando a verificação foi limitada, em vez de dar um selo de confiança.
      </Texto>
      <Texto atraso={48} tamanho={34} cor={COR.primariaClara} largura={1450}>
        Nenhum script da página analisada é executado, nem no seu aparelho nem no servidor.
      </Texto>
    </AbsoluteFill>
  </Cena>
);

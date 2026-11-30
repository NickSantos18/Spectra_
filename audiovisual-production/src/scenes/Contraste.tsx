// Cena 8: confiança. Site legítimo nota 0, página de teste de ameaça nota 100.
import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { Cena, Fundo, MONO, Rotulo, Titulo, useEntrada } from "../components/base";
import { COR } from "../config.mjs";

const Lado: React.FC<{ arquivo: string; legenda: string; detalhe: string; cor: string; atraso: number }> = ({
  arquivo,
  legenda,
  detalhe,
  cor,
  atraso,
}) => {
  const e = useEntrada(atraso, 80);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, opacity: e, transform: `translateY(${(1 - e) * 40}px)` }}>
      <div style={{ border: `2px solid ${cor}` }}>
        <Img src={staticFile(`captures/${arquivo}`)} style={{ width: 800, display: "block" }} />
      </div>
      <div style={{ fontFamily: MONO, fontSize: 24, color: COR.texto }}>{legenda}</div>
      <div style={{ fontFamily: MONO, fontSize: 19, color: COR.texto3, letterSpacing: "0.05em" }}>{detalhe}</div>
    </div>
  );
};

export const Contraste: React.FC<{ duracao: number }> = ({ duracao }) => (
  <Cena duracao={duracao}>
    <Fundo />
    <AbsoluteFill style={{ padding: "60px 110px", gap: 14 }}>
      <Rotulo>Confiança</Rotulo>
      <Titulo tamanho={64} atraso={4}>Acusa o golpe, não o site honesto</Titulo>
      <div style={{ display: "flex", gap: 90, marginTop: 30, justifyContent: "center" }}>
        <Lado
          arquivo="github-veredito.png"
          legenda="github.com/login → 0/100"
          detalhe="SITE LEGÍTIMO · DOMÍNIO DE 19 ANOS · CERTIFICADO VÁLIDO"
          cor={COR.seguro}
          atraso={20}
        />
        <Lado
          arquivo="wicar-veredito.png"
          legenda="malware.wicar.org → 100/100"
          detalhe="PÁGINA DE TESTE DE SEGURANÇA · DENUNCIADA NO VIRUSTOTAL"
          cor={COR.critico}
          atraso={45}
        />
      </div>
    </AbsoluteFill>
  </Cena>
);

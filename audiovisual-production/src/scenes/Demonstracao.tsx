// Cena 4: demonstração real. Gravação do site publicado analisando um link montado.
import React from "react";
import { AbsoluteFill, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Cena, CORPO, Fundo, MONO, Moldura, Rotulo, useEntrada } from "../components/base";
import { COR } from "../config.mjs";

// Trecho da gravação usado (em segundos do arquivo demo-itau.webm).
export const DEMO_INICIO = 2.2;

// Legendas sincronizadas com a gravação (segundos desde o início da cena).
const PASSOS = [
  { inicio: 0, texto: "Cole o link suspeito" },
  { inicio: 4.4, texto: "Clique em Periciar" },
  { inicio: 6.1, texto: "Em segundos, o laudo: 100/100" },
  { inicio: 11.3, texto: "Cada critério e sinal explicado" },
];

export const Demonstracao: React.FC<{ duracao: number }> = ({ duracao }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const janela = useEntrada(0, 80);
  const atual = PASSOS.reduce((idx, p, i) => (t >= p.inicio ? i : idx), 0);
  return (
    <Cena duracao={duracao}>
      <Fundo />
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 40, gap: 22 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 26 }}>
          <Rotulo>Demonstração real</Rotulo>
          <span style={{ fontFamily: MONO, fontSize: 20, color: COR.texto3 }}>
            link montado: http://itau-atualizacao.top@203.0.113.7/login/senha/atualizar-cpf.exe
          </span>
        </div>
        <div style={{ opacity: janela, transform: `scale(${0.96 + janela * 0.04})` }}>
          <Moldura endereco="Spectra · Verificar (conta de demonstração)" largura={1424} altura={801 + 46}>
            <OffthreadVideo
              src={staticFile("captures/demo-itau.webm")}
              startFrom={Math.round(DEMO_INICIO * fps)}
              muted
              style={{ width: 1424, height: 801 }}
            />
          </Moldura>
        </div>
        <div style={{ display: "flex", gap: 18 }}>
          {PASSOS.map((p, i) => (
            <div
              key={p.texto}
              style={{
                fontFamily: CORPO,
                fontWeight: i === atual ? 500 : 300,
                fontSize: 26,
                padding: "10px 20px",
                border: `1px solid ${i === atual ? COR.primariaClara : COR.linha}`,
                color: i === atual ? COR.texto : COR.texto3,
                backgroundColor: i === atual ? "rgba(17,142,148,0.16)" : "transparent",
              }}
            >
              <span style={{ fontFamily: MONO, marginRight: 12, color: COR.primariaClara }}>{i + 1}</span>
              {p.texto}
            </div>
          ))}
        </div>
      </AbsoluteFill>
    </Cena>
  );
};

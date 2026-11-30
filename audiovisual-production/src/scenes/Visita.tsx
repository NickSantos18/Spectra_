// Cena 7: o diferencial. Painéis reais da visita controlada (GitHub login).
import React from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Cena, CORPO, Fundo, MONO, Rotulo, Titulo, useEntrada } from "../components/base";
import { COR } from "../config.mjs";

const PONTOS = [
  "Segue até 6 redirecionamentos e valida cada salto",
  "Lê cookies (nunca o valor), cabeçalhos e formulários",
  "Não executa JavaScript, não envia nada, não baixa arquivos",
];

const Ponto: React.FC<{ texto: string; atraso: number }> = ({ texto, atraso }) => {
  const e = useEntrada(atraso);
  return (
    <div
      style={{
        flex: 1,
        fontFamily: CORPO,
        fontSize: 26,
        lineHeight: 1.4,
        color: COR.texto,
        padding: "18px 22px",
        borderLeft: `3px solid ${COR.primariaClara}`,
        backgroundColor: COR.base2,
        opacity: e,
        transform: `translateY(${(1 - e) * 16}px)`,
      }}
    >
      {texto}
    </div>
  );
};

export const Visita: React.FC<{ duracao: number }> = ({ duracao }) => {
  const frame = useCurrentFrame();
  const captura = useEntrada(30, 70);
  // Os três painéis aparecem inteiros; só uma aproximação lenta, sem cortar
  // o de cookies (revisão: o pan lateral escondia o painel mais importante).
  const zoom = interpolate(frame, [60, duracao - 30], [1, 1.035], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <Cena duracao={duracao}>
      <Fundo />
      <AbsoluteFill style={{ padding: "70px 120px", gap: 16 }}>
        <Rotulo>Visita controlada</Rotulo>
        <Titulo tamanho={64} atraso={4}>Ele abre a página no seu lugar</Titulo>
        <div style={{ display: "flex", gap: 22, marginTop: 18 }}>
          {PONTOS.map((p, i) => (
            <Ponto key={p} texto={p} atraso={14 + i * 12} />
          ))}
        </div>
        <div style={{ marginTop: 34, overflow: "hidden", width: 1680, opacity: captura }}>
          <Img
            src={staticFile("captures/github-visita.png")}
            style={{ width: 1680, transform: `scale(${zoom})`, transformOrigin: "50% 50%", border: `1px solid ${COR.linha}` }}
          />
        </div>
        <div style={{ fontFamily: MONO, fontSize: 21, letterSpacing: "0.08em", color: COR.texto3, marginTop: 8 }}>
          CAPTURA REAL · LAUDO DE https://github.com/login · COOKIES COM SECURE E HTTPONLY, FORMULÁRIO ENVIA AO PRÓPRIO SITE
        </div>
      </AbsoluteFill>
    </Cena>
  );
};

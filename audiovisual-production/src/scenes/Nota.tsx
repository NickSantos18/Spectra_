// Cena 6: a nota explicável. A soma real dos sinais do link da demonstração.
import React from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Cena, CORPO, Fundo, MONO, Rotulo, TITULO, Titulo, useEntrada } from "../components/base";
import { COR } from "../config.mjs";

// Exatamente os 5 sinais que o laudo real mostrou (captura itau-sinais.png).
const SINAIS = [
  { nome: "'@' escondendo o destino", grau: "Alta", pontos: 30 },
  { nome: "IP no lugar do domínio", grau: "Alta", pontos: 30 },
  { nome: "Baixa arquivo .exe", grau: "Alta", pontos: 30 },
  { nome: "Sem HTTPS", grau: "Alta", pontos: 30 },
  { nome: "Palavras típicas de golpe", grau: "Média", pontos: 16 },
];

export const Nota: React.FC<{ duracao: number }> = ({ duracao }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const visiveis = SINAIS.filter((_, i) => t >= 1.4 + i * 0.9).length;
  const soma = SINAIS.slice(0, visiveis).reduce((s, x) => s + x.pontos, 0);
  const limite = useEntrada(Math.round(6.6 * fps), 90);
  const captura = useEntrada(2, 70);
  const nota = Math.round(interpolate(limite, [0, 1], [soma, 100]));
  return (
    <Cena duracao={duracao}>
      <Fundo />
      <AbsoluteFill style={{ padding: "64px 110px", gap: 16 }}>
        <Rotulo>Pontuação</Rotulo>
        <Titulo tamanho={64} atraso={4}>Uma nota que você confere à mão</Titulo>
        <div style={{ display: "flex", gap: 70, marginTop: 30 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 12, width: 760 }}>
            {SINAIS.map((s, i) => (
              <div
                key={s.nome}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "16px 24px",
                  border: `1px solid ${COR.linha}`,
                  backgroundColor: COR.base2,
                  opacity: i < visiveis ? 1 : 0.12,
                }}
              >
                <span style={{ fontFamily: CORPO, fontSize: 29, color: COR.texto }}>{s.nome}</span>
                <span style={{ display: "flex", gap: 18, alignItems: "center" }}>
                  <span
                    style={{
                      fontFamily: MONO,
                      fontSize: 18,
                      padding: "3px 10px",
                      border: `1px solid ${s.grau === "Alta" ? COR.perigo : COR.amarelo}`,
                      color: s.grau === "Alta" ? COR.perigo : COR.amarelo,
                      textTransform: "uppercase",
                    }}
                  >
                    {s.grau}
                  </span>
                  <span style={{ fontFamily: MONO, fontSize: 30, color: COR.texto, width: 70, textAlign: "right" }}>+{s.pontos}</span>
                </span>
              </div>
            ))}
            <div style={{ fontFamily: MONO, fontSize: 21, color: COR.texto3, marginTop: 10, letterSpacing: "0.06em" }}>
              PESOS FIXOS: BAIXA 6 · MÉDIA 16 · ALTA 30 · CRÍTICA 55
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 22, flex: 1 }}>
            <div style={{ fontFamily: MONO, fontSize: 26, color: COR.texto2 }}>SOMA DOS SINAIS</div>
            <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 150, lineHeight: 1, color: limite > 0.5 ? COR.critico : COR.texto }}>
              {limite > 0.02 ? nota : soma}
              <span style={{ fontSize: 60, color: COR.texto3 }}>{limite > 0.02 ? "/100" : " pts"}</span>
            </div>
            <div style={{ fontFamily: CORPO, fontSize: 30, color: COR.texto2, lineHeight: 1.45, opacity: limite }}>
              136 pontos, limitados a 100.
              <br />
              Nível <b style={{ color: COR.critico }}>crítico</b>: não abra.
            </div>
            <div style={{ opacity: captura * 0.9, marginTop: 6 }}>
              <Img src={staticFile("captures/itau-sinais.png")} style={{ width: 700, border: `1px solid ${COR.linha}` }} />
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </Cena>
  );
};

// Cena 5: como funciona. As cinco camadas da perícia, acesas uma a uma.
import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { Cena, CORPO, Fundo, MONO, Rotulo, TITULO, Titulo, useEntrada } from "../components/base";
import { COR } from "../config.mjs";

const CAMADAS = [
  { nome: "Sintaxe", texto: "Lê o endereço: domínio real, marca imitada, '@' escondendo o destino, IP, arquivo .exe. Sem tocar a rede." },
  { nome: "Certificado TLS", texto: "Um aperto de mão seguro com o servidor: validade, emissor e se o certificado é mesmo deste site." },
  { nome: "Reputação", texto: "Pergunta a listas públicas se o link já foi denunciado: VirusTotal (cerca de 90 motores) e PhishTank." },
  { nome: "Registro e DNS", texto: "Idade do domínio, status do registro, proteção de e-mail (SPF, DMARC) e onde o servidor está." },
  { nome: "Visita controlada", texto: "Abre a página como um navegador anônimo: segue redirecionamentos, lê cookies e formulários. Nada é executado." },
];

const ESPACO = 2.6; // segundos entre uma camada e a próxima

const Camada: React.FC<{ i: number; nome: string; texto: string }> = ({ i, nome, texto }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const inicio = Math.round((1.6 + i * ESPACO) * fps);
  const e = useEntrada(inicio, 110);
  const ativa = frame >= inicio && frame < inicio + ESPACO * fps;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 34,
        padding: "20px 30px",
        border: `1px solid ${ativa ? COR.primariaClara : COR.linha}`,
        backgroundColor: ativa ? "rgba(17,142,148,0.14)" : COR.base2,
        opacity: 0.25 + e * 0.75,
        transform: `translateX(${(1 - e) * 40}px)`,
      }}
    >
      <span style={{ fontFamily: MONO, fontSize: 30, color: COR.primariaClara, width: 50 }}>{String(i + 1).padStart(2, "0")}</span>
      <span style={{ fontFamily: TITULO, fontWeight: 700, fontSize: 36, color: COR.texto, width: 360, flex: "none" }}>{nome}</span>
      <span style={{ fontFamily: CORPO, fontWeight: 300, fontSize: 27, color: COR.texto2, lineHeight: 1.4 }}>{texto}</span>
    </div>
  );
};

export const Camadas: React.FC<{ duracao: number }> = ({ duracao }) => (
  <Cena duracao={duracao}>
    <Fundo />
    <AbsoluteFill style={{ padding: "70px 120px", gap: 18 }}>
      <Rotulo>Como funciona</Rotulo>
      <Titulo tamanho={64} atraso={4}>Cinco camadas de perícia em cada link</Titulo>
      <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 26 }}>
        {CAMADAS.map((c, i) => (
          <Camada key={c.nome} i={i} {...c} />
        ))}
      </div>
      <div style={{ marginTop: 14, fontFamily: MONO, fontSize: 21, letterSpacing: "0.1em", color: COR.texto3 }}>
        AS CAMADAS 2 A 5 RODAM AO MESMO TEMPO · TUDO VIRA UMA NOTA DE 0 A 100
      </div>
    </AbsoluteFill>
  </Cena>
);

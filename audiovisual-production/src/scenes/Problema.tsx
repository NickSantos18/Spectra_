// Cena 2: o problema. Mensagens típicas de golpe (ilustrativas) e a virada.
import React from "react";
import { AbsoluteFill } from "remotion";
import { Cena, CORPO, Fundo, MONO, Rotulo, Titulo, useEntrada } from "../components/base";
import { COR } from "../config.mjs";

// Textos e endereços inventados para ilustrar o formato dos golpes.
const MENSAGENS = [
  { de: "+55 11 9••••-••••", texto: "Sua encomenda está retida. Pague a taxa de liberação até hoje:", link: "rastreio-encomenda.top/taxa" },
  { de: "Central de Segurança", texto: "Seu cadastro bancário expira em 24h. Atualize para não ter a conta bloqueada:", link: "atualizacao-cadastral.xyz/pix" },
  { de: "Promoção", texto: "Parabéns! Você foi sorteado(a). Resgate seu prêmio agora:", link: "premio-clientes.click/resgate" },
];

const Mensagem: React.FC<{ atraso: number; de: string; texto: string; link: string }> = ({ atraso, de, texto, link }) => {
  const e = useEntrada(atraso, 120);
  return (
    <div
      style={{
        width: 620,
        padding: "26px 30px",
        backgroundColor: COR.base2,
        border: `1px solid ${COR.linhaForte}`,
        opacity: e,
        transform: `translateY(${(1 - e) * -40}px)`,
      }}
    >
      <div style={{ fontFamily: MONO, fontSize: 18, color: COR.texto3, letterSpacing: "0.08em" }}>{de}</div>
      <div style={{ fontFamily: CORPO, fontSize: 27, color: COR.texto, lineHeight: 1.4, marginTop: 10 }}>{texto}</div>
      <div style={{ fontFamily: MONO, fontSize: 25, color: COR.primariaClara, marginTop: 12, textDecoration: "underline" }}>{link}</div>
    </div>
  );
};

export const Problema: React.FC<{ duracao: number }> = ({ duracao }) => (
  <Cena duracao={duracao}>
    <Fundo />
    <AbsoluteFill style={{ flexDirection: "row", alignItems: "center", padding: "0 130px", gap: 110 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
        {MENSAGENS.map((m, i) => (
          <Mensagem key={m.link} atraso={10 + i * 28} {...m} />
        ))}
        <div style={{ fontFamily: MONO, fontSize: 17, color: COR.texto3, letterSpacing: "0.1em" }}>
          EXEMPLOS ILUSTRATIVOS
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
        <Rotulo atraso={95}>O problema</Rotulo>
        <Titulo atraso={105} tamanho={92} largura={860}>
          Um clique basta.
        </Titulo>
        <Titulo atraso={150} tamanho={56} cor={COR.texto2} largura={860}>
          E o cadeado do navegador não prova que o site é honesto.
        </Titulo>
      </div>
    </AbsoluteFill>
  </Cena>
);

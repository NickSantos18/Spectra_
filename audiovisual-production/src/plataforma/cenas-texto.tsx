// Cenas sem captura do vídeo 2: abertura, pilares e encerramento (com créditos).
import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { CORPO, Fundo, MONO, TITULO, useEntrada } from "../components/base";
import { COR, SITE } from "../config.mjs";
import { momentoDaPalavra } from "./dados";

const AMARELO = "#FFFC0E";
const SALVIA = "#5B9986";

/** Mola que começa num segundo (da cena), útil para sincronizar com a narração. */
export function useMolaNoSegundo(segundo: number, rigidez = 110): number {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - Math.round(segundo * fps), fps, config: { damping: 200, stiffness: rigidez } });
}

// ── 1. Abertura ───────────────────────────────────────────────────────────────
export const Abertura: React.FC = () => {
  const logo = useEntrada(3, 70);
  const agora = momentoDaPalavra("abertura", "agora");
  const rotulo = useMolaNoSegundo(agora - 0.15);
  const titulo = useMolaNoSegundo(agora + 0.05, 90);
  const traco = useMolaNoSegundo(agora + 0.5, 60);
  const subida = interpolate(titulo, [0, 1], [0, -70]);
  return (
    <AbsoluteFill>
      <Fundo />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", transform: `translateY(${subida}px)` }}>
          <Img src={staticFile("assets/logo.svg")} style={{ width: 560, opacity: logo, transform: `scale(${0.86 + logo * 0.14})` }} />
        </div>
        <div style={{ position: "absolute", top: 640, display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
          <div style={{ fontFamily: MONO, fontSize: 24, letterSpacing: "0.3em", color: COR.primariaClara, opacity: rotulo, transform: `translateY(${(1 - rotulo) * 12}px)` }}>
            A PLATAFORMA
          </div>
          <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 112, letterSpacing: "-0.035em", color: COR.texto, opacity: titulo, transform: `translateY(${(1 - titulo) * 30}px)` }}>
            Além do laudo.
          </div>
          <div style={{ height: 4, width: 420 * traco, backgroundColor: COR.primariaClara, boxShadow: `0 0 18px ${COR.primaria}` }} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ── 2. Pilares ────────────────────────────────────────────────────────────────
const ICONES: Record<string, React.ReactNode> = {
  livro: (
    <>
      <path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z" />
      <path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z" />
    </>
  ),
  controle: (
    <>
      <line x1="6" x2="10" y1="11" y2="11" />
      <line x1="8" x2="8" y1="9" y2="13" />
      <line x1="15" x2="15.01" y1="12" y2="12" />
      <line x1="18" x2="18.01" y1="10" y2="10" />
      <path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258A4 4 0 0 0 17.32 5z" />
    </>
  ),
  conversa: (
    <>
      <path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z" />
      <path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1" />
    </>
  ),
};

const Pilar: React.FC<{ icone: string; titulo: string; texto: string; cor: string; segundo: number }> = ({ icone, titulo, texto, cor, segundo }) => {
  const e = useMolaNoSegundo(segundo - 0.1, 120);
  return (
    <div
      style={{
        width: 470,
        padding: "42px 40px 44px",
        border: `1px solid ${COR.linhaForte}`,
        borderTop: `3px solid ${cor}`,
        backgroundColor: COR.base2,
        opacity: e,
        transform: `translateY(${(1 - e) * 46}px)`,
        boxShadow: `0 30px 60px -40px ${cor}`,
      }}
    >
      <svg width="58" height="58" viewBox="0 0 24 24" fill="none" stroke={cor} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        {ICONES[icone]}
      </svg>
      <div style={{ marginTop: 26, fontFamily: TITULO, fontWeight: 800, fontSize: 58, letterSpacing: "-0.02em", color: COR.texto }}>{titulo}</div>
      <div style={{ marginTop: 10, fontFamily: CORPO, fontWeight: 300, fontSize: 29, lineHeight: 1.4, color: COR.texto2 }}>{texto}</div>
    </div>
  );
};

export const Pilares: React.FC = () => {
  const titulo = useEntrada(8);
  return (
    <AbsoluteFill>
      <Fundo />
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 170, gap: 90 }}>
        <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 70, letterSpacing: "-0.03em", color: COR.texto, opacity: titulo, transform: `translateY(${(1 - titulo) * 24}px)` }}>
          Golpe não se vence só com tecnologia.
        </div>
        <div style={{ display: "flex", gap: 44 }}>
          <Pilar icone="livro" titulo="Aprender" texto="Blog, reels e a área Aprender" cor={COR.primariaClara} segundo={momentoDaPalavra("pilares", "informação")} />
          <Pilar icone="controle" titulo="Praticar" texto="Cinco jogos nos Desafios" cor={AMARELO} segundo={momentoDaPalavra("pilares", "prática")} />
          <Pilar icone="conversa" titulo="Conversar" texto="Feed, comentários e mensagens" cor={SALVIA} segundo={momentoDaPalavra("pilares", "gente")} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ── 13. Encerramento e créditos ───────────────────────────────────────────────
const VERBOS: [string, string, string][] = [
  ["Analisar", "analisar", COR.primariaClara],
  ["Aprender", "aprender", COR.primariaClara],
  ["Praticar", "praticar", AMARELO],
  ["Conversar", "conversar", SALVIA],
];

const EQUIPE: [string, string][] = [
  ["Paolla Veronez", "Product Owner"],
  ["Isabella Radael", "Scrum Master"],
  ["Nicolas Fernandes Santos", "Desenvolvimento"],
  ["Rafaela", "Desenvolvimento"],
  ["Leonardo", "Desenvolvimento"],
  ["Felipe Heitor", "Desenvolvimento"],
];

export const Encerramento: React.FC<{ duracao: number }> = ({ duracao }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const logo = useEntrada(2, 70);
  const lugar = useMolaNoSegundo(momentoDaPalavra("encerramento", "num"));
  const url = useMolaNoSegundo(momentoDaPalavra("encerramento", "lugar") + 0.4);
  // Depois da narração, a marca sobe e os créditos entram.
  // Revisão: a marca sai antes (0,4 s) e só depois os créditos entram, sem textos sobrepostos.
  const creditosEm = 8.4;
  const parte1 = interpolate(frame, [Math.round(creditosEm * fps), Math.round((creditosEm + 0.4) * fps)], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const saida = interpolate(frame, [duracao - 18, duracao], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ opacity: saida }}>
      <Fundo />
      {/* marca, verbos e endereço */}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 46, opacity: parte1, transform: `translateY(${-(1 - parte1) * 40}px)` }}>
        <Img src={staticFile("assets/logo.svg")} style={{ width: 470, opacity: logo, transform: `scale(${0.9 + logo * 0.1})` }} />
        <div style={{ display: "flex", gap: 22, alignItems: "center" }}>
          {VERBOS.map(([verbo, palavra, cor], i) => {
            const e = spring({ frame: frame - Math.round((momentoDaPalavra("encerramento", palavra) - 0.1) * fps), fps, config: { damping: 200, stiffness: 140 } });
            return (
              <React.Fragment key={verbo}>
                {i > 0 ? <span style={{ color: COR.linhaForte, fontSize: 40, opacity: e }}>·</span> : null}
                <span style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 64, letterSpacing: "-0.02em", color: cor, opacity: e, transform: `translateY(${(1 - e) * 20}px)`, display: "inline-block" }}>
                  {verbo}
                </span>
              </React.Fragment>
            );
          })}
        </div>
        <div style={{ fontFamily: CORPO, fontWeight: 300, fontSize: 36, color: COR.texto2, opacity: lugar }}>sobre segurança, num só lugar.</div>
        <div style={{ fontFamily: MONO, fontSize: 36, color: COR.primariaClara, padding: "12px 30px", border: `1px solid ${COR.primaria}`, backgroundColor: "rgba(17,142,148,0.12)", opacity: url }}>
          {SITE}
        </div>
      </AbsoluteFill>
      <Creditos em={creditosEm} />
    </AbsoluteFill>
  );
};

/** Créditos da equipe (os mesmos nos dois vídeos), entrando a partir de `em` segundos da cena. */
export const Creditos: React.FC<{ em: number }> = ({ em }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const creditos = useMolaNoSegundo(em + 0.45, 70);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: creditos, transform: `translateY(${(1 - creditos) * 40}px)` }}>
      <div style={{ fontFamily: MONO, fontSize: 22, letterSpacing: "0.28em", color: COR.primariaClara }}>TRABALHO DE CONCLUSÃO DE CURSO</div>
      <div style={{ marginTop: 18, fontFamily: TITULO, fontWeight: 800, fontSize: 76, letterSpacing: "-0.03em", color: COR.texto }}>Equipe Spectra</div>
      <div style={{ marginTop: 50, display: "grid", gridTemplateColumns: "repeat(2, 560px)", columnGap: 70, rowGap: 30 }}>
        {EQUIPE.map(([nome, papel], i) => {
          const e = spring({ frame: frame - Math.round((em + 0.7 + i * 0.12) * fps), fps, config: { damping: 200, stiffness: 120 } });
          return (
            <div key={nome} style={{ borderLeft: `3px solid ${i < 2 ? AMARELO : COR.primaria}`, paddingLeft: 22, opacity: e, transform: `translateX(${(1 - e) * -16}px)` }}>
              <div style={{ fontFamily: TITULO, fontWeight: 700, fontSize: 36, color: COR.texto }}>{nome}</div>
              <div style={{ marginTop: 4, fontFamily: MONO, fontSize: 20, letterSpacing: "0.16em", color: COR.texto3 }}>{papel.toUpperCase()}</div>
            </div>
          );
        })}
      </div>
      <div style={{ marginTop: 56, fontFamily: CORPO, fontWeight: 400, fontSize: 30, color: COR.texto2 }}>
        Agradecimento especial ao <span style={{ color: COR.texto, fontWeight: 500 }}>Prof. Raul</span>
      </div>
    </AbsoluteFill>
  );
};

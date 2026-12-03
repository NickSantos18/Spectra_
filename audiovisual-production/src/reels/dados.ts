// Junta o roteiro (reels/roteiros.json) com os tempos da narração
// (public/reels/<id>/tempos.json, gerado por scripts/render/vozes.py).
import roteiros from "../../reels/roteiros.json";
import t1 from "../../public/reels/reel-01-link-falso/tempos.json";
import t2 from "../../public/reels/reel-02-phishing-smishing-vishing/tempos.json";
import t3 from "../../public/reels/reel-03-o-que-acontece-no-clique/tempos.json";

export type Palavra = { texto: string; inicio: number; fim: number };
export type Fala = { voz: string; texto: string; destaques: string[]; cena: { tipo: string; [k: string]: any }; titulo: string };
export type Roteiro = { id: string; titulo: string; falas: Fala[] };
export type Tempos = { falas: { arquivo: string; duracao: number; palavras: Palavra[] }[] };
export type DadosReel = { roteiro: Roteiro; tempos: Tempos };

const TEMPOS: Record<string, Tempos> = {
  "reel-01-link-falso": t1 as Tempos,
  "reel-02-phishing-smishing-vishing": t2 as Tempos,
  "reel-03-o-que-acontece-no-clique": t3 as Tempos,
};

export const REELS: DadosReel[] = (roteiros.reels as unknown as Roteiro[]).map((r) => ({ roteiro: r, tempos: TEMPOS[r.id] }));

export const INICIO_S = 0.35;      // respiro antes da primeira fala
export const PAUSA_S = 0.22;       // pausa entre falas
export const ENCERRAMENTO_S = 2.8; // cartão final com o logo

export function linhaDoTempo(d: DadosReel, fps: number) {
  let cursor = Math.round(INICIO_S * fps);
  const falas = d.tempos.falas.map((fala) => {
    const duracao = Math.ceil((fala.duracao + PAUSA_S) * fps);
    const item = { inicio: cursor, duracao };
    cursor += duracao;
    return item;
  });
  return { falas, fimFalas: cursor, total: cursor + Math.round(ENCERRAMENTO_S * fps) };
}

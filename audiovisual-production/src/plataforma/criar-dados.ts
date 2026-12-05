// Dados de um vídeo narrado (vídeos 1 e 2): linha do tempo a partir da narração,
// legenda palavra a palavra, momentos das capturas e o volume da trilha.
import { FPS, intervalosDeVoz, linhaDoTempo } from "./linha.mjs";

export type Palavra = { texto: string; inicio: number; fim: number };
export type Fala = { voz: string; texto: string; arquivo: string; duracao: number; palavras: Palavra[]; inicio: number };
export type CenaLinha = { id: string; segundos: number; quadros: number; inicioQuadro: number; falas: Fala[] };
export type FraseLegenda = { inicio: number; fim: number; palavras: Palavra[] };

/** `tempos`: saída do gerador de vozes; `marcasJson`: momentos-chave das gravações. */
export function criarDados(tempos: unknown, marcasJson: unknown) {
  const LINHA = linhaDoTempo(tempos as never) as { cenas: CenaLinha[]; total: number };
  const VOZ = intervalosDeVoz(LINHA) as [number, number][];
  const MARCAS = marcasJson as Record<string, Record<string, number>>;

  const cena = (id: string): CenaLinha => {
    const c = LINHA.cenas.find((x) => x.id === id);
    if (!c) throw new Error(`cena ${id} não existe`);
    return c;
  };

  /** Segundo (dentro da cena) em que a narração diz uma palavra; útil para sincronizar cortes. */
  function momentoDaPalavra(id: string, inicioDaPalavra: string, ocorrencia = 0): number {
    const c = cena(id);
    let vistas = 0;
    for (const fala of c.falas) {
      for (const p of fala.palavras) {
        const limpa = p.texto.toLowerCase().replace(/[^\p{L}\p{N}-]/gu, "");
        const busca = inicioDaPalavra.toLowerCase();
        // Palavras curtas ("e", "o", "com") só valem inteiras; as longas, pelo começo.
        if (busca.length <= 3 ? limpa === busca : limpa.startsWith(busca)) {
          if (vistas === ocorrencia) return fala.inicio + p.inicio;
          vistas++;
        }
      }
    }
    throw new Error(`palavra "${inicioDaPalavra}" não encontrada na cena ${id}`);
  }

  // Legenda: frases curtas com o tempo de cada palavra (no vídeo inteiro).
  const LEGENDA: FraseLegenda[] = (() => {
    const frases: FraseLegenda[] = [];
    for (const c of LINHA.cenas) {
      const base = c.inicioQuadro / FPS;
      for (const fala of c.falas) {
        let atual: Palavra[] = [];
        let letras = 0;
        const fechar = () => {
          if (!atual.length) return;
          frases.push({ inicio: atual[0].inicio, fim: atual[atual.length - 1].fim, palavras: atual });
          atual = [];
          letras = 0;
        };
        for (const p of fala.palavras) {
          const abs = { texto: p.texto, inicio: base + fala.inicio + p.inicio, fim: base + fala.inicio + p.fim };
          if (letras + p.texto.length > 44) fechar();
          atual.push(abs);
          letras += p.texto.length + 1;
          if (/[.!?:;]$/.test(p.texto) || (/,$/.test(p.texto) && letras > 24)) fechar();
        }
        fechar();
      }
    }
    // Cada frase fica na tela até a próxima começar (no máximo 0,6 s depois da última palavra).
    return frases.map((f, i) => ({ ...f, fim: Math.min(f.fim + 0.6, frases[i + 1]?.inicio ?? f.fim + 0.6) }));
  })();

  /** Volume da trilha: baixo sob a narração, mais alto nos respiros (rampas de 0,45 s). */
  function volumeTrilha(segundo: number): number {
    // Revisão de áudio: com 0,42 nos respiros a trilha chegava à altura da voz e "bombeava".
    const ALTO = 0.3, BAIXO = 0.11, RAMPA = 0.45;
    let perto = Infinity;
    for (const [a, b] of VOZ) {
      if (segundo >= a && segundo <= b) return BAIXO;
      perto = Math.min(perto, Math.abs(segundo - a), Math.abs(segundo - b));
    }
    if (perto >= RAMPA) return ALTO;
    return BAIXO + (ALTO - BAIXO) * (perto / RAMPA);
  }

  return { LINHA, VOZ, MARCAS, cena, momentoDaPalavra, LEGENDA, volumeTrilha };
}

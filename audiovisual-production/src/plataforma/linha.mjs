// Linha do tempo do vídeo 2 (Além do laudo), calculada a partir da narração.
// Usada pelo Remotion (src/plataforma) e pelo gerador da trilha
// (scripts/render/musica-plataforma.mjs), para os dois baterem quadro a quadro.

export const FPS = 30;
export const LARGURA = 1920;
export const ALTURA = 1080;

/** Segundos antes da primeira fala de cada cena, entre falas e depois da última. */
export const ENTRADA = 0.55;
export const ENTRE_FALAS = 0.35;
export const RESPIRO = 1.0;
/** Quadros de sobreposição entre cenas (cada cena entra por cima da anterior). */
export const TRANSICAO = 12;

/**
 * @param {{cenas: {id: string, min: number, falas: {duracao: number, palavras: {texto: string, inicio: number, fim: number}[]}[]}[]}} tempos
 */
export function linhaDoTempo(tempos) {
  let quadro = 0;
  const cenas = tempos.cenas.map((cena) => {
    let t = ENTRADA;
    const falas = cena.falas.map((fala) => {
      const inicio = t;
      t += fala.duracao + ENTRE_FALAS;
      return { ...fala, inicio };
    });
    const fimDaVoz = t - ENTRE_FALAS + RESPIRO;
    const segundos = Math.max(cena.min, fimDaVoz);
    const quadros = Math.round(segundos * FPS);
    const item = { id: cena.id, segundos, quadros, inicioQuadro: quadro, falas };
    quadro += quadros;
    return item;
  });
  return { cenas, total: quadro };
}

/** Intervalos (em segundos, no vídeo inteiro) em que há narração: usados para baixar a trilha. */
export function intervalosDeVoz(linha) {
  const lista = [];
  for (const cena of linha.cenas) {
    for (const fala of cena.falas) {
      const inicio = cena.inicioQuadro / FPS + fala.inicio;
      lista.push([inicio, inicio + fala.duracao]);
    }
  }
  return lista;
}

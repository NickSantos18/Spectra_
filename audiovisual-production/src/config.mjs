// Configuração central do vídeo: duração de cada cena, cores e textos fixos.
// Usado pelo Remotion (src/) e pelo gerador da trilha (scripts/render/musica.mjs).

export const FPS = 30;
export const LARGURA = 1920;
export const ALTURA = 1080;

// Duração de cada cena em segundos, na ordem em que aparecem.
export const CENAS = [
  { id: "abertura", segundos: 6 },
  { id: "problema", segundos: 11 },
  { id: "solucao", segundos: 10 },
  { id: "demonstracao", segundos: 17 },
  { id: "camadas", segundos: 21 },
  { id: "nota", segundos: 15 },
  { id: "visita", segundos: 15 },
  { id: "contraste", segundos: 11 },
  { id: "limites", segundos: 8 },
  { id: "encerramento", segundos: 8 },
];

export const DURACAO_SEGUNDOS = CENAS.reduce((total, cena) => total + cena.segundos, 0);

// Mesmos tokens do site (frontend/static/tokens.css, tema escuro).
export const COR = {
  base: "#070B14",
  base2: "#0C1220",
  base3: "#111A2B",
  linha: "#1C2638",
  linhaForte: "#2A3852",
  texto: "#E7EEF0",
  texto2: "#9FB0C8",
  texto3: "#7E8DA6",
  primaria: "#118E94",
  primariaClara: "#3FB6BB",
  perigo: "#FF4438",
  critico: "#F0446F",
  seguro: "#0FA05C",
  amarelo: "#FFFC0E",
};

export const SITE = "spectra-jo6j.onrender.com";

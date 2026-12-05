// Cenas de captura do vídeo 2. Cada plano corta no tempo da narração
// (momentoDaPalavra) e mostra um trecho real da gravação (MARCAS = momentos
// registrados pelo script de captura).
import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { COR } from "../config.mjs";
import { CORPO, MONO, TITULO } from "../components/base";
import { MARCAS, momentoDaPalavra as w } from "./dados";
import { CenaCaptura, ConfigCaptura } from "./tomadas";

const M = MARCAS;
const AMARELO = "#FFFC0E";
const COLUNA = 1080; // centro da coluna de conteúdo nas capturas (x)

// ── Blog ─────────────────────────────────────────────────────────────────────
export const BLOG: ConfigCaptura = {
  numero: "01",
  area: "Blog",
  titulo: "Artigos e reels da equipe",
  titulos: [[w("blog", "e", 1) - 0.1, "Avisos fixados no topo"]],
  planos: [
    { de: 0, video: "blog", inicio: M.blog.pronto + 0.2, camera: [{ t: 0, x: COLUNA, y: 430, z: 1.28 }, { t: 3.8, x: COLUNA, y: 470, z: 1.36 }] },
    { de: w("blog", "em") - 0.08, video: "blog", inicio: M.blog.tocando - 0.6, camera: [{ t: 0, x: 1077, y: 420, z: 1.42 }, { t: 4, x: 1077, y: 410, z: 1.52 }] },
    { de: w("blog", "e", 1) - 0.1, video: "blog", inicio: M.blog.pronto + 0.9, congelar: true, camera: [{ t: 0, x: COLUNA, y: 330, z: 1.45 }, { t: 3.4, x: COLUNA, y: 230, z: 1.8 }] },
  ],
};

// ── Aprender ─────────────────────────────────────────────────────────────────
export const APRENDER: ConfigCaptura = {
  numero: "02",
  area: "Aprender",
  titulo: "O essencial, sempre à mão",
  planos: [
    {
      de: 0, video: "aprender", inicio: M.aprender.pronto + 0.9, congelar: true,
      // Revisão: a câmera para ~1 s em cada seção enquanto a narração a cita.
      camera: [
        { t: 0, x: COLUNA, y: 470, z: 1.22 },
        { t: w("aprender", "o") - 0.2, x: COLUNA, y: 470, z: 1.3 },
        { t: w("aprender", "que") - 0.1, x: 760, y: 300, z: 1.8 },
        { t: w("aprender", "como") - 0.15, x: 760, y: 300, z: 1.8 },
        { t: w("aprender", "como") + 0.4, x: 1400, y: 300, z: 1.8 },
        { t: w("aprender", "os", 0) - 0.15, x: 1400, y: 300, z: 1.8 },
        { t: w("aprender", "os", 0) + 0.4, x: 760, y: 590, z: 1.8 },
        { t: w("aprender", "e") - 0.05, x: 760, y: 590, z: 1.8 },
        { t: w("aprender", "e") + 0.5, x: 1400, y: 590, z: 1.8 },
      ],
    },
    { de: w("aprender", "clicou") + 0.75, video: "aprender", inicio: M.aprender.pronto + 2.6, velocidade: 2.2, camera: [{ t: 0, x: COLUNA, y: 560, z: 1.3 }] },
  ],
};

// ── Explorar ─────────────────────────────────────────────────────────────────
export const EXPLORAR: ConfigCaptura = {
  numero: "03",
  area: "Explorar",
  titulo: "A comunidade alerta junto",
  planos: [
    { de: 0, video: "explorar", inicio: M.explorar.pronto + 0.3, camera: [{ t: 0, x: COLUNA, y: 470, z: 1.3 }, { t: 4.8, x: COLUNA, y: 540, z: 1.36 }] },
    // "Dá para curtir, comentar": os comentários do post do Pix passando na rolagem.
    { de: w("explorar", "dá") - 0.1, video: "explorar", inicio: M.explorar.comentarios + 3.1, camera: [{ t: 0, x: COLUNA, y: 620, z: 1.38 }, { t: 1.6, x: COLUNA, y: 560, z: 1.42 }] },
    // "e seguir quem publica": a curtida e o botão Seguindo, a câmera acompanha o cursor.
    { de: w("explorar", "e", 1) - 0.1, video: "explorar", inicio: M.explorar.curtiu - 0.5, velocidade: 2, camera: [{ t: 0, x: 850, y: 860, z: 1.5 }, { t: 0.55, x: 850, y: 860, z: 1.5 }, { t: 1.5, x: 1180, y: 380, z: 1.45 }] },
    { de: w("explorar", "e", 2) - 0.12, video: "explorar", inicio: M.explorar.sino - 0.45, camera: [{ t: 0, x: 1560, y: 280, z: 1.55 }, { t: 1.4, x: 1690, y: 270, z: 1.85 }] },
  ],
};

// ── Publicar ─────────────────────────────────────────────────────────────────
export const PUBLICAR: ConfigCaptura = {
  numero: "04",
  area: "Publicar",
  titulo: "Compartilhe em segundos",
  planos: [
    { de: 0, video: "publicar", inicio: M.publicar.pronto + 0.4, velocidade: 2.6, camera: [{ t: 0, x: COLUNA, y: 330, z: 1.4 }] },
    { de: w("publicar", "e") - 0.1, video: "publicar", inicio: M.publicar.foto - 0.35, camera: [{ t: 0, x: COLUNA, y: 520, z: 1.35 }] },
    // "ou uma foto tirada na hora": a câmera fecha no botão da câmera (quadro parado).
    { de: w("publicar", "ou", 1) - 0.1, video: "publicar", inicio: M.publicar.foto + 1.2, congelar: true, camera: [{ t: 0, x: COLUNA, y: 520, z: 1.35 }, { t: 1.1, x: 760, y: 500, z: 2.35 }], destaque: { x: 660, y: 477, raio: 40, de: 0.9 } },
    { de: w("publicar", "site") + 0.5, video: "publicar", inicio: M.publicar.publicou + 1.2, camera: [{ t: 0, x: COLUNA, y: 520, z: 1.3 }] },
  ],
};

// ── Conversas ────────────────────────────────────────────────────────────────
export const CONVERSAS: ConfigCaptura = {
  numero: "05",
  area: "Conversas",
  titulo: "Mensagens entre quem se segue",
  planos: [
    { de: 0, video: "conversas", inicio: M.conversas.aberta - 1.3, camera: [{ t: 0, x: COLUNA, y: 430, z: 1.32 }] },
    { de: w("conversas", "quem") - 0.1, video: "conversas", inicio: M.conversas.enviou - 4.9, velocidade: 2, camera: [{ t: 0, x: 1150, y: 520, z: 1.5 }] },
    { de: w("conversas", "e") - 0.1, video: "conversas", inicio: M.conversas.editando - 1.6, velocidade: 1.3, camera: [{ t: 0, x: 1250, y: 520, z: 1.6 }] },
  ],
};

// ── Desafios: montagem dos cinco jogos ────────────────────────────────────────
const JOGO_SLOTS: [string, string, string, number][] = [
  ["caçar", "jogo-marcar", "Caça aos sinais", 560],
  ["separar", "jogo-classificar", "Protege ou arrisca", 600],
  ["montar", "jogo-ordem", "Linha do tempo", 600],
  ["ligar", "jogo-combinar", "Ligue os pontos", 610],
  ["achar", "jogo-apontar", "Raio-X do link", 540],
];

export const DESAFIOS: ConfigCaptura = (() => {
  const inicios = JOGO_SLOTS.map(([palavra]) => w("desafios", palavra) - 0.1);
  const fimDosJogos = w("desafios", "a", 1) - 0.1; // "A correção..."
  const planos = [
    { de: 0, video: "jogo-marcar", inicio: M["jogo-marcar"].jogo - 3.85, camera: [{ t: 0, x: COLUNA, y: 470, z: 1.25 }] },
    ...JOGO_SLOTS.map(([, video, , y], i) => {
      const slot = (inicios[i + 1] ?? fimDosJogos) - inicios[i];
      const apontar = video === "jogo-apontar";
      const velocidade = apontar ? 1.0 : 1.6;
      const inicio = apontar ? M[video].jogo + 0.35 : M[video].conferiu - 0.6 * slot * velocidade;
      return { de: inicios[i], video, inicio, velocidade, camera: [{ t: 0, x: 1050, y, z: apontar ? 1.5 : 1.38 }] };
    }),
    { de: fimDosJogos, video: "jogo-catalogo", inicio: M["jogo-catalogo"].pronto + 0.4, camera: [{ t: 0, x: COLUNA, y: 470, z: 1.28 }, { t: 2.4, x: COLUNA, y: 380, z: 1.45 }] },
  ];
  return {
    numero: "06",
    area: "Desafios",
    titulo: "Cinco jogos para treinar o olhar",
    titulos: [...JOGO_SLOTS.map(([, , nome], i) => [inicios[i], `${i + 1}/5 · ${nome}`] as [number, string]), [fimDosJogos, "Pontos salvos na conta"]],
    cor: AMARELO,
    planos,
  };
})();

// ── Spec ─────────────────────────────────────────────────────────────────────
export const SPEC: ConfigCaptura = {
  numero: "07",
  area: "Spec",
  titulo: "O copiloto explica o laudo",
  planos: [
    { de: 0, video: "spec", inicio: M.spec.laudo + 0.6, camera: [{ t: 0, x: COLUNA, y: 460, z: 1.2 }] },
    // A pergunta digitada no copiloto (painel no canto direito da tela).
    { de: w("spec", "o", 1) - 0.1, video: "spec", inicio: M.spec.perguntou - 1.9, camera: [{ t: 0, x: 1700, y: 690, z: 2.0 }] },
    // A resposta do assistente publicado (a espera de ~40 s fica fora do corte).
    { de: w("spec", "tira") - 0.1, video: "spec", inicio: M.spec.respondeu + 0.25, camera: [{ t: 0, x: 1700, y: 650, z: 2.2 }, { t: 4, x: 1700, y: 630, z: 2.4 }] },
  ],
};

/** O Spec cumprimenta durante a primeira fala (voz do mascote). */
export const SpecOla: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fim = w("spec", "o", 1) - 0.1;
  const entra = spring({ frame: frame - 6, fps, config: { damping: 14, stiffness: 120, mass: 0.7 } });
  const sai = interpolate(frame, [Math.round(fim * fps) - 8, Math.round(fim * fps)], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const balao = spring({ frame: frame - Math.round(0.55 * fps), fps, config: { damping: 200, stiffness: 140 } });
  const falando = frame < Math.round(2.3 * fps) && Math.floor(frame / 4) % 2 === 0;
  return (
    <AbsoluteFill style={{ backgroundColor: `rgba(7,11,20,${0.62 * sai})`, opacity: sai }}>
      <div style={{ position: "absolute", left: 520, top: 230, display: "flex", alignItems: "center", gap: 40, transform: `scale(${0.7 + entra * 0.3})`, opacity: entra }}>
        <Img src={staticFile(falando ? "plataforma/mascote-spec-falando.png" : "plataforma/mascote-spec.png")} style={{ width: 380, height: 380, objectFit: "contain" }} />
        <div style={{ opacity: balao, transform: `translateX(${(1 - balao) * -20}px)`, padding: "28px 38px", border: `2px solid ${COR.primariaClara}`, backgroundColor: COR.base2, boxShadow: `0 0 40px rgba(17,142,148,0.35)` }}>
          <div style={{ fontFamily: MONO, fontSize: 22, letterSpacing: "0.2em", color: COR.primariaClara }}>SPEC</div>
          <div style={{ marginTop: 8, fontFamily: TITULO, fontWeight: 800, fontSize: 64, color: COR.texto }}>Oi! Eu sou o Spec.</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ── Histórico e Visão geral ──────────────────────────────────────────────────
export const HISTORICO: ConfigCaptura = {
  numero: "08",
  area: "Histórico",
  titulo: "Cada análise fica guardada",
  titulos: [[w("historico", "e") - 0.1, "A Visão geral resume tudo"]],
  planos: [
    { de: 0, video: "historico", inicio: M.historico.pronto + 0.3, camera: [{ t: 0, x: COLUNA, y: 470, z: 1.25 }] },
    // "com filtro por veredito": abre o filtro e escolhe Crítico.
    { de: w("historico", "filtro") - 0.6, video: "historico", inicio: M.historico.filtro - 0.7, velocidade: 1.6, camera: [{ t: 0, x: 1200, y: 250, z: 1.75 }, { t: 1.2, x: 1200, y: 250, z: 1.75 }, { t: 1.9, x: COLUNA, y: 430, z: 1.35 }] },
    { de: w("historico", "e") - 0.1, video: "historico", inicio: M.historico.visao + 0.1, camera: [{ t: 0, x: COLUNA, y: 380, z: 1.32 }] },
    { de: w("historico", "sinais") - 0.6, video: "historico", inicio: M.historico.sinais - 0.6, camera: [{ t: 0, x: 1300, y: 590, z: 1.5 }] },
  ],
};

// ── Perfil e acessibilidade ──────────────────────────────────────────────────
export const ACESSIBILIDADE: ConfigCaptura = {
  numero: "09",
  area: "Perfil e acessibilidade",
  titulo: "Do seu jeito",
  planos: [
    // Começa com o perfil já na tela: a navegação deixava ~0,5 s de tela vazia.
    // Revisão 3: o painel de acessibilidade abre neste plano e ficava cortado na borda;
    // agora a câmera vai até ele em "E o site se adapta a quem usa" (clique e abertura à vista).
    {
      de: 0, video: "acessibilidade", inicio: M.acessibilidade.perfil + 0.25,
      camera: [
        { t: 0, x: COLUNA, y: 470, z: 1.22 },
        { t: w("acessibilidade", "perfil") + 0.45, x: COLUNA, y: 450, z: 1.27 },
        { t: w("acessibilidade", "site") + 0.15, x: 1700, y: 300, z: 1.5 },
      ],
    },
    { de: w("acessibilidade", "tema") - 0.15, video: "acessibilidade", inicio: M.acessibilidade.claro - 0.3, camera: [{ t: 0, x: COLUNA, y: 480, z: 1.2 }] },
    // Painel de acessibilidade: fonte maior e alto contraste.
    { de: w("acessibilidade", "tamanho") - 0.1, video: "acessibilidade", inicio: M.acessibilidade.fonte - 1.4, velocidade: 1.6, camera: [{ t: 0, x: 1700, y: 260, z: 2.0 }] },
  ],
};

// ── Administração ────────────────────────────────────────────────────────────
export const ADMIN: ConfigCaptura = {
  numero: "10",
  area: "Administração",
  titulo: "Os bastidores do Spectra",
  planos: [
    // A página de admin ocupa a largura toda (x 245–1905): zoom 1,1 para nada ficar cortado.
    { de: 0, video: "admin", inicio: M.admin.pronto + 0.3, camera: [{ t: 0, x: 1075, y: 440, z: 1.1 }, { t: 3.5, x: 1075, y: 420, z: 1.14 }] },
    { de: w("admin", "vê") - 0.1, video: "admin", inicio: M.admin.usuarios - 0.4, camera: [{ t: 0, x: 1075, y: 470, z: 1.1 }] },
    { de: w("admin", "publica") - 0.1, video: "admin", inicio: M.admin.desafixou - 1.6, camera: [{ t: 0, x: 1075, y: 600, z: 1.1 }] },
    { de: w("admin", "com") - 0.1, video: "admin", inicio: M.admin.registro - 0.3, camera: [{ t: 0, x: 1075, y: 400, z: 1.1 }] },
  ],
};

export const CENAS_CAPTURA: Record<string, ConfigCaptura> = {
  blog: BLOG,
  aprender: APRENDER,
  explorar: EXPLORAR,
  publicar: PUBLICAR,
  conversas: CONVERSAS,
  desafios: DESAFIOS,
  spec: SPEC,
  historico: HISTORICO,
  acessibilidade: ACESSIBILIDADE,
  admin: ADMIN,
};

/** Rótulo de apoio no rodapé da moldura (ex.: "resposta real do assistente"). */
export const NotaDeRodape: React.FC<{ texto: string; de?: number }> = ({ texto, de = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const e = spring({ frame: frame - Math.round(de * fps), fps, config: { damping: 200 } });
  return (
    <div style={{ position: "absolute", right: 210, top: 58, fontFamily: MONO, fontSize: 18, letterSpacing: "0.14em", color: COR.texto3, opacity: e }}>
      <span style={{ fontFamily: CORPO }}>{texto}</span>
    </div>
  );
};

export const CenaCapturaPorId: React.FC<{ id: string; duracao: number }> = ({ id, duracao }) => {
  const cfg = CENAS_CAPTURA[id];
  if (id === "spec") {
    return (
      <CenaCaptura cfg={cfg} duracao={duracao}>
        <NotaDeRodape texto="Resposta real do assistente do site publicado" de={3.6} />
        <SpecOla />
      </CenaCaptura>
    );
  }
  if (id === "historico") {
    return (
      <CenaCaptura cfg={cfg} duracao={duracao}>
        <NotaDeRodape texto="Análises reais, feitas pelo servidor" de={0.6} />
      </CenaCaptura>
    );
  }
  if (["explorar", "conversas", "admin", "publicar"].includes(id)) {
    return (
      <CenaCaptura cfg={cfg} duracao={duracao}>
        <NotaDeRodape texto="Contas de demonstração" de={0.6} />
      </CenaCaptura>
    );
  }
  return <CenaCaptura cfg={cfg} duracao={duracao} />;
};

// Cenas do vídeo 1 na versão narrada (o laudo). Cada entrada, corte e movimento
// de câmera acontece na palavra em que a narração cita o assunto (momentoDaPalavra).
// As capturas são do site atual; os laudos, respostas reais do site publicado.
import React from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { CORPO, Fundo, MONO, TITULO, useEntrada } from "../components/base";
import { COR, SITE } from "../config.mjs";
import { CenaCaptura, type ConfigCaptura } from "../plataforma/tomadas";
import { NotaDeRodape } from "../plataforma/cenas-captura";
import { Creditos, useMolaNoSegundo } from "../plataforma/cenas-texto";
import { momentoDaPalavra as w } from "./dados";

const AMARELO = "#FFFC0E";
const LIMITE = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

// ── peças de texto que entram num segundo da cena ───────────────────────────
const Rotulo: React.FC<{ em: number; children: React.ReactNode; cor?: string }> = ({ em, children, cor = COR.primariaClara }) => {
  const e = useMolaNoSegundo(em);
  return (
    <div style={{ fontFamily: MONO, fontSize: 22, letterSpacing: "0.22em", textTransform: "uppercase", color: cor, opacity: e, transform: `translateY(${(1 - e) * 14}px)` }}>
      {children}
    </div>
  );
};

const Titulo: React.FC<{ em: number; children: React.ReactNode; tamanho?: number; cor?: string; largura?: number }> = ({ em, children, tamanho = 64, cor = COR.texto, largura = 1500 }) => {
  const e = useMolaNoSegundo(em, 100);
  return (
    <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: tamanho, lineHeight: 1.06, letterSpacing: "-0.03em", color: cor, maxWidth: largura, opacity: e, transform: `translateY(${(1 - e) * 26}px)` }}>
      {children}
    </div>
  );
};

// ── 1. Abertura ───────────────────────────────────────────────────────────────
const FRASE = "Descubra o golpe antes do clique.";

export const Intro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const logo = useEntrada(3, 70);
  // A frase se escreve no ritmo em que a narração a diz.
  const letras = Math.floor(interpolate(frame / fps, [w("intro", "descubra") - 0.05, w("intro", "clique") + 0.4], [0, FRASE.length], LIMITE));
  return (
    <AbsoluteFill>
      <Fundo />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 56, paddingBottom: 40 }}>
        <Img src={staticFile("assets/logo.svg")} style={{ width: 620, opacity: logo, transform: `scale(${0.86 + logo * 0.14})` }} />
        <div style={{ fontFamily: TITULO, fontWeight: 700, fontSize: 58, letterSpacing: "-0.02em", color: COR.texto, height: 70 }}>
          {FRASE.slice(0, letras)}
          <span style={{ color: COR.primariaClara, opacity: letras > 0 && letras < FRASE.length && frame % 20 < 10 ? 1 : 0 }}>|</span>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ── 2. O problema ─────────────────────────────────────────────────────────────
// Textos e endereços inventados para ilustrar o formato dos golpes.
const MENSAGENS = [
  { de: "+55 11 9••••-••••", texto: "Sua encomenda está retida. Pague a taxa de liberação até hoje:", link: "rastreio-encomenda.top/taxa", palavra: "mensagens" },
  { de: "Central de Segurança", texto: "Seu cadastro bancário expira em 24h. Atualize para não ter a conta bloqueada:", link: "atualizacao-cadastral.xyz/pix", palavra: "cadastro" },
  { de: "Promoção", texto: "Parabéns! Você foi sorteado(a). Resgate seu prêmio agora:", link: "premio-clientes.click/resgate", palavra: "prêmio" },
];

const Mensagem: React.FC<{ em: number; de: string; texto: string; link: string }> = ({ em, de, texto, link }) => {
  const e = useMolaNoSegundo(em, 120);
  return (
    <div style={{ width: 620, padding: "26px 30px", backgroundColor: COR.base2, border: `1px solid ${COR.linhaForte}`, opacity: e, transform: `translateY(${(1 - e) * -40}px)` }}>
      <div style={{ fontFamily: MONO, fontSize: 18, color: COR.texto3, letterSpacing: "0.08em" }}>{de}</div>
      <div style={{ fontFamily: CORPO, fontSize: 27, color: COR.texto, lineHeight: 1.4, marginTop: 10 }}>{texto}</div>
      <div style={{ fontFamily: MONO, fontSize: 25, color: COR.primariaClara, marginTop: 12, textDecoration: "underline" }}>{link}</div>
    </div>
  );
};

export const Problema: React.FC = () => (
  <AbsoluteFill>
    <Fundo />
    <AbsoluteFill style={{ flexDirection: "row", alignItems: "center", padding: "0 130px 70px", gap: 110 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
        {MENSAGENS.map((m) => (
          <Mensagem key={m.link} em={w("problema", m.palavra) - 0.15} {...m} />
        ))}
        <Rotulo em={w("problema", "mensagens")} cor={COR.texto3}>Exemplos ilustrativos</Rotulo>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
        <Rotulo em={0.3}>O problema</Rotulo>
        <Titulo em={w("problema", "clique") - 0.3} tamanho={92} largura={860}>
          Um clique basta.
        </Titulo>
        <Titulo em={w("problema", "cadeado") - 0.35} tamanho={56} cor={COR.texto2} largura={860}>
          E o cadeado do navegador não prova que o site é honesto.
        </Titulo>
      </div>
    </AbsoluteFill>
  </AbsoluteFill>
);

// ── 3. A solução (página inicial publicada) ──────────────────────────────────
const s1 = w("solucao", "laudo") - 0.35;
export const SOLUCAO: ConfigCaptura = {
  numero: "",
  area: "A solução",
  titulo: "Cole o link. Receba um laudo.",
  planos: [
    // A abertura da página inicial: a marca cresce e dá lugar à promessa (rolagem real).
    { de: 0, video: "laudo/inicio", inicio: 16.0, velocidade: 1.5, camera: [{ t: 0, x: 960, y: 540, z: 1.0 }] },
    {
      de: s1, video: "laudo/inicio", inicio: 25.5, congelar: true,
      camera: [{ t: 0, x: 960, y: 560, z: 1.05 }, { t: 1.3, x: 960, y: 590, z: 1.55 }],
      // "entrega um laudo com nota de 0 a 100 explicado em português simples"
      caixas: [{ x: 684, y: 627, largura: 552, altura: 30, de: w("solucao", "nota") - 0.15 - s1 }],
    },
  ],
};

// ── 4. Demonstração real (o link montado) ────────────────────────────────────
const d1 = w("demonstracao", "destino") - 0.25;
const d2 = w("demonstracao", "colamos") - 0.25;
const d3 = w("demonstracao", "nota") - 0.2;
export const DEMONSTRACAO: ConfigCaptura = {
  numero: "",
  area: "Demonstração real",
  titulo: "Um link que imita um banco",
  titulos: [[d2, "Em segundos, o veredito"], [d3, "Cada critério, explicado"]],
  planos: [
    // O link sendo digitado no Verificar.
    { de: 0, video: "laudo/demo", inicio: 9.6, camera: [{ t: 0, x: 700, y: 260, z: 1.3 }, { t: 1.2, x: 700, y: 260, z: 1.3 }, { t: 2.3, x: 660, y: 120, z: 2.2 }] },
    // Link completo (cursor já no Periciar): o destino real fica depois do '@'.
    {
      de: d1, video: "laudo/demo", inicio: 15.6, congelar: true,
      camera: [{ t: 0, x: 660, y: 120, z: 2.2 }, { t: 0.9, x: 560, y: 80, z: 2.9 }],
      caixas: [{ x: 443, y: 20, largura: 94, altura: 23, de: w("demonstracao", "arroba") - 0.15 - d1 }],
    },
    // Periciar → o laudo da produção chega em segundos.
    {
      de: d2, video: "laudo/demo", inicio: 14.6,
      camera: [
        { t: 0, x: 800, y: 200, z: 1.6 },
        { t: w("demonstracao", "veredito") - 0.35 - d2, x: 800, y: 200, z: 1.6 },
        { t: w("demonstracao", "veredito") + 0.5 - d2, x: 800, y: 420, z: 1.45 },
      ],
      destaque: { x: 840, y: 31, raio: 48, de: w("demonstracao", "clicamos") - 0.05 - d2 },
    },
    // A nota (100/100) e os critérios verificados.
    {
      de: d3, video: "laudo/demo", inicio: 31.0, congelar: true,
      camera: [
        { t: 0, x: 720, y: 610, z: 1.9 },
        { t: w("demonstracao", "critério") - 0.35 - d3, x: 720, y: 610, z: 1.9 },
        { t: w("demonstracao", "critério") + 0.6 - d3, x: 1240, y: 700, z: 1.6 },
      ],
    },
  ],
};

// ── 5. Como funciona: as cinco camadas ───────────────────────────────────────
const CAMADAS = [
  { nome: "Sintaxe", palavra: "sintaxe", texto: "Lê o endereço: domínio real, marca imitada, '@' escondendo o destino, IP, arquivo .exe. Sem tocar a rede." },
  { nome: "Certificado TLS", palavra: "certificado", texto: "Um aperto de mão seguro com o servidor: validade, emissor e se o certificado é mesmo deste site." },
  { nome: "Reputação", palavra: "reputação", texto: "Pergunta a listas públicas se o link já foi denunciado: VirusTotal (cerca de 90 motores), PhishTank e URLhaus." },
  { nome: "Registro e DNS", palavra: "registro", texto: "Idade do domínio, status do registro, proteção de e-mail (SPF, DMARC) e onde o servidor está." },
  { nome: "Visita controlada", palavra: "visita", texto: "Abre a página como um navegador anônimo: segue redirecionamentos, lê cookies, cabeçalhos e formulários. Nada é executado." },
];

const Camada: React.FC<{ i: number; nome: string; texto: string; em: number; ate: number }> = ({ i, nome, texto, em, ate }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const e = useMolaNoSegundo(em - 0.1, 110);
  const ativa = t >= em - 0.1 && t < ate - 0.1;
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

export const Camadas: React.FC<{ duracao: number }> = ({ duracao }) => {
  const { fps } = useVideoConfig();
  const momentos = CAMADAS.map((c) => w("camadas", c.palavra));
  return (
    <AbsoluteFill>
      <Fundo />
      <AbsoluteFill style={{ padding: "64px 120px", gap: 18 }}>
        <Rotulo em={0.3}>Como funciona</Rotulo>
        <Titulo em={0.45}>Cinco camadas de perícia em cada link</Titulo>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 26 }}>
          {CAMADAS.map((c, i) => (
            <Camada key={c.nome} i={i} nome={c.nome} texto={c.texto} em={momentos[i]} ate={momentos[i + 1] ?? duracao / fps + 1} />
          ))}
        </div>
        <div style={{ marginTop: 14 }}>
          <Rotulo em={w("camadas", "página")} cor={COR.texto3}>As camadas 2 a 5 rodam ao mesmo tempo · tudo vira uma nota de 0 a 100</Rotulo>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ── 6. A nota explicável ─────────────────────────────────────────────────────
// Exatamente os 5 sinais que o laudo real mostrou (captura demo-sinais.png).
const SINAIS = [
  { nome: "'@' escondendo o destino", grau: "Alta", pontos: 30 },
  { nome: "IP no lugar do domínio", grau: "Alta", pontos: 30 },
  { nome: "Baixa arquivo .exe", grau: "Alta", pontos: 30 },
  { nome: "Sem criptografia (HTTP)", grau: "Alta", pontos: 30 },
  { nome: "Palavras típicas de golpe", grau: "Média", pontos: 16 },
];

export const Nota: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const primeiro = w("nota", "cada");
  const passo = (w("nota", "somam") - primeiro) / SINAIS.length;
  const visiveis = SINAIS.filter((_, i) => t >= primeiro + i * passo).length;
  const soma = SINAIS.slice(0, visiveis).reduce((s, x) => s + x.pontos, 0);
  // Revisão: a versão antiga mostrava "104/100" no meio da contagem. Agora a soma
  // fica em "pts" até a narração dizer "cem"; só então vira a nota, limitada a 100.
  const limite = useMolaNoSegundo(w("nota", "cem") - 0.1, 90);
  const nivel = useMolaNoSegundo(w("nota", "crítico") - 0.2, 110);
  const destaque136 = interpolate(t, [w("nota", "cento") - 0.1, w("nota", "cento") + 0.2, w("nota", "pontos") + 0.5], [1, 1.07, 1], LIMITE);
  const captura = useMolaNoSegundo(1.2, 70);
  const pesos = useMolaNoSegundo(w("nota", "peso") - 0.2);
  // Revisão 2: a contagem 136 → 100 passava por "105/100"; a troca agora é direta, com um salto.
  const virou = limite > 0.02;
  const salto = interpolate(t, [w("nota", "cem") - 0.1, w("nota", "cem") + 0.15, w("nota", "cem") + 0.55], [1, 1.12, 1], LIMITE);
  return (
    <AbsoluteFill>
      <Fundo />
      <AbsoluteFill style={{ padding: "64px 110px", gap: 16 }}>
        <Rotulo em={0.3}>Pontuação</Rotulo>
        <Titulo em={0.45}>Uma nota que você confere à mão</Titulo>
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
                  border: `1px solid ${i === visiveis - 1 && !virou ? COR.primariaClara : COR.linha}`,
                  backgroundColor: COR.base2,
                  opacity: i < visiveis ? 1 : 0.12,
                }}
              >
                <span style={{ fontFamily: CORPO, fontSize: 29, color: COR.texto }}>{s.nome}</span>
                <span style={{ display: "flex", gap: 18, alignItems: "center" }}>
                  <span style={{ fontFamily: MONO, fontSize: 18, padding: "3px 10px", border: `1px solid ${s.grau === "Alta" ? COR.perigo : AMARELO}`, color: s.grau === "Alta" ? COR.perigo : AMARELO, textTransform: "uppercase" }}>
                    {s.grau}
                  </span>
                  <span style={{ fontFamily: MONO, fontSize: 30, color: COR.texto, width: 70, textAlign: "right" }}>+{s.pontos}</span>
                </span>
              </div>
            ))}
            <div style={{ fontFamily: MONO, fontSize: 21, color: COR.texto3, marginTop: 10, letterSpacing: "0.06em", opacity: pesos }}>
              PESOS FIXOS: BAIXA 6 · MÉDIA 16 · ALTA 30 · CRÍTICA 55
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 18, flex: 1 }}>
            <div style={{ fontFamily: MONO, fontSize: 26, color: COR.texto2 }}>{virou ? "NOTA DE RISCO" : "SOMA DOS SINAIS"}</div>
            <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 150, lineHeight: 1, color: virou ? COR.critico : COR.texto, opacity: soma || virou ? 1 : 0.3, transform: `scale(${destaque136 * salto})`, transformOrigin: "0 60%" }}>
              {virou ? 100 : soma}
              <span style={{ fontSize: 60, color: COR.texto3 }}>{virou ? "/100" : " pts"}</span>
            </div>
            <div style={{ fontFamily: CORPO, fontSize: 30, color: COR.texto2, lineHeight: 1.45, opacity: limite }}>
              136 pontos, limitados a 100.
              <br />
              <span style={{ opacity: nivel }}>
                Nível <b style={{ color: COR.critico }}>crítico</b>: não abra.
              </span>
            </div>
            <div style={{ opacity: captura * 0.92, marginTop: 4 }}>
              <Img src={staticFile("captures/laudo/demo-sinais.png")} style={{ width: 700, border: `1px solid ${COR.linha}`, display: "block" }} />
              <div style={{ marginTop: 8, fontFamily: MONO, fontSize: 16, letterSpacing: "0.1em", color: COR.texto3 }}>CAPTURA REAL · O QUE PESOU NO VEREDITO</div>
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ── 7. Visita controlada (laudo real de github.com/login) ────────────────────
export const VISITA: ConfigCaptura = {
  numero: "",
  area: "Visita controlada",
  titulo: "Ele abre a página no seu lugar",
  planos: [
    {
      de: 0, video: "laudo/github", inicio: 35.0, congelar: true,
      camera: [
        { t: 0, x: 1078, y: 470, z: 1.12 },
        { t: w("visita", "segue") - 0.35, x: 1060, y: 450, z: 1.24 },
        { t: w("visita", "segue") + 0.45, x: 820, y: 300, z: 1.55 },
        { t: w("visita", "cookies") - 0.45, x: 820, y: 300, z: 1.55 },
        { t: w("visita", "cookies") + 0.2, x: 1078, y: 610, z: 1.4 },
      ],
      caixas: [
        // destino real: endereço recebido → quem responde
        { x: 449, y: 216, largura: 515, altura: 68, de: w("visita", "redirecionamentos") - 0.2, ate: w("visita", "cookies") - 0.5 },
        { x: 433, y: 510, largura: 419, altura: 272, de: w("visita", "cookies") - 0.05, ate: w("visita", "cabeçalhos") - 0.15 },
        { x: 868, y: 510, largura: 420, altura: 272, de: w("visita", "cabeçalhos") - 0.05, ate: w("visita", "formulários") - 0.15 },
        { x: 1320, y: 641, largura: 386, altura: 59, de: w("visita", "formulários") - 0.05, ate: w("visita", "não") - 0.15 },
        // "LIDO, NUNCA EXECUTADO"
        { x: 1562, y: 517, largura: 146, altura: 20, de: w("visita", "executa") - 0.2 },
      ],
    },
  ],
};

// ── 8. Confiança: site honesto × página de teste de malware ─────────────────
const Lado: React.FC<{ arquivo: string; endereco: string; nota: string; detalhe: string; cor: string; em: number; momentoNota: number }> = ({ arquivo, endereco, nota, detalhe, cor, em, momentoNota }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const e = useMolaNoSegundo(em, 90);
  // A nota "salta" quando a narração a diz.
  const salto = interpolate(frame / fps, [momentoNota - 0.1, momentoNota + 0.15, momentoNota + 0.55], [1, 1.22, 1], LIMITE);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, opacity: e, transform: `translateY(${(1 - e) * 40}px)` }}>
      <div style={{ border: `2px solid ${cor}` }}>
        <Img src={staticFile(`captures/laudo/${arquivo}`)} style={{ width: 800, display: "block" }} />
      </div>
      <div style={{ fontFamily: MONO, fontSize: 26, color: COR.texto }}>
        {endereco} →{" "}
        <span style={{ color: cor, fontWeight: 500, display: "inline-block", transform: `scale(${salto})`, transformOrigin: "0 70%" }}>{nota}</span>
      </div>
      <div style={{ fontFamily: MONO, fontSize: 19, color: COR.texto3, letterSpacing: "0.05em" }}>{detalhe}</div>
    </div>
  );
};

export const Contraste: React.FC = () => (
  <AbsoluteFill>
    <Fundo />
    <AbsoluteFill style={{ padding: "60px 110px", gap: 14 }}>
      <Rotulo em={0.3}>Confiança</Rotulo>
      <Titulo em={0.45}>Acusa o golpe, não o site honesto</Titulo>
      <div style={{ display: "flex", gap: 90, marginTop: 30, justifyContent: "center", alignItems: "flex-start" }}>
        <Lado
          arquivo="github-veredito.png"
          endereco="github.com/login"
          nota="0/100"
          detalhe="SITE LEGÍTIMO · DOMÍNIO DE 19 ANOS · CERTIFICADO VÁLIDO"
          cor={COR.seguro}
          em={w("contraste", "página") - 0.2}
          momentoNota={w("contraste", "zero")}
        />
        <Lado
          arquivo="wicar-veredito.png"
          endereco="malware.wicar.org"
          nota="100/100"
          detalhe="PÁGINA DE TESTE DE SEGURANÇA · DENUNCIADA NO VIRUSTOTAL"
          cor={COR.critico}
          em={w("contraste", "malware") - 0.4}
          momentoNota={w("contraste", "cem")}
        />
      </div>
    </AbsoluteFill>
  </AbsoluteFill>
);

// ── 9. Transparência ─────────────────────────────────────────────────────────
const Linha: React.FC<{ em: number; children: React.ReactNode; cor?: string; tamanho?: number }> = ({ em, children, cor = COR.texto2, tamanho = 38 }) => {
  const e = useMolaNoSegundo(em);
  return (
    <div style={{ fontFamily: CORPO, fontWeight: 300, fontSize: tamanho, lineHeight: 1.45, color: cor, maxWidth: 1450, opacity: e, transform: `translateY(${(1 - e) * 18}px)` }}>
      {children}
    </div>
  );
};

export const Limites: React.FC = () => (
  <AbsoluteFill>
    <Fundo />
    <AbsoluteFill style={{ justifyContent: "center", padding: "0 160px 90px", gap: 30 }}>
      <Rotulo em={0.3}>Transparência</Rotulo>
      <Titulo em={w("limites", "nenhum") - 0.3} tamanho={80}>
        "Nenhum sinal" não é o mesmo que "seguro".
      </Titulo>
      <Linha em={w("limites", "golpe") - 0.3}>Um golpe criado hoje ainda não foi denunciado por ninguém.</Linha>
      <Linha em={w("limites", "laudo") - 0.3}>
        Por isso o laudo mostra cada evidência e avisa quando a verificação foi limitada, em vez de dar um selo de confiança.
      </Linha>
      <Linha em={w("limites", "limitada") + 0.6} cor={COR.primariaClara} tamanho={32}>
        Nenhum script da página analisada é executado, nem no seu aparelho nem no servidor.
      </Linha>
    </AbsoluteFill>
  </AbsoluteFill>
);

// ── 10. Fecho (só no vídeo 1 sozinho; na junção, o vídeo 2 continua daqui) ───
export const Fecho: React.FC<{ duracao: number }> = ({ duracao }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const logo = useEntrada(2, 70);
  const frase = useMolaNoSegundo(w("fecho", "descubra") - 0.1);
  const url = useMolaNoSegundo(w("fecho", "clique") + 0.3);
  const conta = useMolaNoSegundo(w("fecho", "clique") + 0.8);
  const creditosEm = w("fecho", "clique") + 2.6;
  const parte1 = interpolate(frame, [Math.round(creditosEm * fps), Math.round((creditosEm + 0.4) * fps)], [1, 0], LIMITE);
  const saida = interpolate(frame, [duracao - 18, duracao], [1, 0], LIMITE);
  return (
    <AbsoluteFill style={{ opacity: saida }}>
      <Fundo />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 40, opacity: parte1, transform: `translateY(${-(1 - parte1) * 40}px)` }}>
        <Img src={staticFile("assets/logo.svg")} style={{ width: 500, opacity: logo, transform: `scale(${0.9 + logo * 0.1})` }} />
        <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 64, color: COR.texto, letterSpacing: "-0.02em", opacity: frase, transform: `translateY(${(1 - frase) * 20}px)` }}>
          Descubra o golpe antes do clique.
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
          <div style={{ fontFamily: MONO, fontSize: 40, color: COR.primariaClara, padding: "14px 34px", border: `1px solid ${COR.primaria}`, backgroundColor: "rgba(17,142,148,0.12)", opacity: url }}>
            {SITE}
          </div>
          <div style={{ fontFamily: CORPO, fontSize: 28, color: COR.texto2, opacity: conta }}>Crie sua conta e analise o próximo link antes de clicar.</div>
        </div>
      </AbsoluteFill>
      <Creditos em={creditosEm} />
    </AbsoluteFill>
  );
};

// ── cenas de captura (com as notas de rodapé) ────────────────────────────────
const CAPTURAS: Record<string, { cfg: ConfigCaptura; rodape: string }> = {
  solucao: { cfg: SOLUCAO, rodape: "Captura real da página inicial publicada" },
  demonstracao: { cfg: DEMONSTRACAO, rodape: "Laudo real do site publicado" },
  visita: { cfg: VISITA, rodape: "Laudo real de github.com/login" },
};

export const CenaCapturaLaudo: React.FC<{ id: string; duracao: number }> = ({ id, duracao }) => {
  const { cfg, rodape } = CAPTURAS[id];
  return (
    <CenaCaptura cfg={cfg} duracao={duracao}>
      <NotaDeRodape texto={rodape} de={0.6} />
    </CenaCaptura>
  );
};

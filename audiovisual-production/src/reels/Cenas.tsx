// Cartões que aparecem no alto do reel, um tipo para cada fala do roteiro.
import React from "react";
import { interpolate, spring, useVideoConfig } from "remotion";
import { CORPO, MONO, TITULO } from "../components/base";
import { COR } from "../config.mjs";

export type Cena = Record<string, any> & { tipo: string };

const NIVEL: Record<string, string> = { perigo: "#FF4438", atencao: "#E0A81E", seguro: "#0FA05C" };
const AMARELO = "#FFFC0E";

const useMola = (f: number, atraso = 0) => {
  const { fps } = useVideoConfig();
  return spring({ frame: f - atraso, fps, config: { damping: 14, stiffness: 140, mass: 0.7 } });
};

const Cartao: React.FC<{ f: number; children: React.ReactNode; rotulo?: string; corRotulo?: string; altura?: number }> = ({
  f, children, rotulo, corRotulo = COR.primariaClara, altura,
}) => {
  const e = useMola(f);
  return (
    <div style={{
      width: 920, minHeight: altura, padding: "40px 48px", borderRadius: 40, boxSizing: "border-box",
      background: "linear-gradient(180deg, rgba(18,26,43,0.96), rgba(8,12,22,0.96))",
      border: `3px solid ${COR.linhaForte}`, boxShadow: `0 30px 80px rgba(0,0,0,0.55), 0 0 0 1px rgba(63,182,187,0.15), 0 0 70px rgba(17,142,148,0.18)`,
      transform: `translateY(${(1 - e) * 60}px) scale(${0.92 + e * 0.08})`, opacity: Math.min(1, e * 1.4),
    }}>
      {rotulo ? (
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 26 }}>
          <div style={{ width: 14, height: 14, borderRadius: 7, background: corRotulo, boxShadow: `0 0 14px ${corRotulo}` }} />
          <div style={{ fontFamily: MONO, fontSize: 26, letterSpacing: "0.18em", textTransform: "uppercase", color: corRotulo }}>{rotulo}</div>
          <div style={{ flex: 1 }} />
          {[0, 1, 2].map((i) => <div key={i} style={{ width: 12, height: 12, borderRadius: 6, background: COR.linhaForte }} />)}
        </div>
      ) : null}
      {children}
    </div>
  );
};

function realcarUrl(url: string, marca?: string) {
  const i = marca ? url.indexOf(marca) : -1;
  if (i < 0) return <span>{url}</span>;
  return (
    <>
      {url.slice(0, i)}
      <span style={{ background: "rgba(255,252,14,0.18)", color: AMARELO, borderRadius: 8, padding: "0 6px", boxShadow: `inset 0 -6px 0 rgba(255,252,14,0.45)` }}>{marca}</span>
      {url.slice(i + marca!.length)}
    </>
  );
}

const Ficha: React.FC<{ f: number; atraso: number; cor: string; children: React.ReactNode; grande?: boolean }> = ({ f, atraso, cor, children, grande }) => {
  const e = useMola(f, atraso);
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 20, padding: grande ? "26px 34px" : "20px 30px", borderRadius: 24,
      background: `${cor}22`, border: `3px solid ${cor}`, color: COR.texto, fontFamily: TITULO, fontWeight: 800,
      fontSize: grande ? 54 : 46, transform: `translateX(${(1 - e) * -80}px)`, opacity: Math.min(1, e * 1.5),
    }}>
      <div style={{ width: 22, height: 22, borderRadius: 11, background: cor, boxShadow: `0 0 18px ${cor}`, flexShrink: 0 }} />
      {children}
    </div>
  );
};

export const CartaoCena: React.FC<{ cena: Cena; f: number; dur: number }> = ({ cena, f, dur }) => {
  const { fps } = useVideoConfig();
  switch (cena.tipo) {
    case "sms":
      return (
        <Cartao f={f} rotulo="Mensagens · agora" corRotulo={COR.texto2}>
          <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
            <div style={{ width: 84, height: 84, borderRadius: 42, background: "#B3261E", display: "grid", placeItems: "center",
              fontFamily: TITULO, fontWeight: 800, fontSize: 40, color: "#fff" }}>!</div>
            <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 46, color: COR.texto }}>{cena.remetente}</div>
          </div>
          <div style={{ marginTop: 28, padding: "30px 34px", borderRadius: 30, background: "#1C2638", fontFamily: CORPO, fontSize: 42,
            lineHeight: 1.35, color: COR.texto }}>
            {cena.mensagem.split(/(\S+\.(?:top|xyz|click)\S*)/).map((p: string, i: number) =>
              /\.(top|xyz|click)/.test(p)
                ? <span key={i} style={{ color: "#FF6A60", textDecoration: "underline", fontFamily: MONO, fontSize: 38 }}>{p}</span>
                : <span key={i}>{p}</span>)}
          </div>
        </Cartao>
      );
    case "contador": {
      const e = useMola(f, 4);
      return (
        <Cartao f={f}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 40 }}>
            <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 340, lineHeight: 1, color: AMARELO,
              textShadow: "0 0 60px rgba(255,252,14,0.35)", transform: `scale(${0.5 + e * 0.5}) rotate(${(1 - e) * -20}deg)` }}>{cena.numero}</div>
            <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 72, lineHeight: 1.05, color: COR.texto, width: 360 }}>{cena.legenda}</div>
          </div>
        </Cartao>
      );
    }
    case "url":
      return (
        <Cartao f={f} rotulo="barra de endereço" corRotulo={COR.texto2}>
          <div style={{ display: "flex", alignItems: "center", gap: 22, padding: "30px 34px", borderRadius: 28, background: "#1C2638",
            border: "3px solid #FF4438" }}>
            <div style={{ width: 46, height: 46, borderRadius: 23, background: "#FF4438", color: "#fff", display: "grid", placeItems: "center",
              fontFamily: TITULO, fontWeight: 800, fontSize: 32, flexShrink: 0 }}>!</div>
            <div style={{ fontFamily: MONO, fontWeight: 500, fontSize: cena.url.length > 22 ? 40 : 50, color: COR.texto, wordBreak: "break-all" }}>
              {realcarUrl(cena.url, cena.marca)}
            </div>
          </div>
          <div style={{ marginTop: 30, display: "flex" }}>
            <Ficha f={f} atraso={10} cor="#FF4438">{cena.rotulo}</Ficha>
          </div>
        </Cartao>
      );
    case "fichas": {
      const cor = NIVEL[cena.cor] ?? NIVEL.perigo;
      return (
        <Cartao f={f}>
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            {cena.itens.map((t: string, i: number) => <Ficha key={t} f={f} atraso={6 + i * 9} cor={cor} grande>{t}</Ficha>)}
          </div>
        </Cartao>
      );
    }
    case "relogio": {
      const s = Math.max(0, 86381 - Math.floor((f / fps) * 1));
      const hh = String(Math.floor(s / 3600)).padStart(2, "0"), mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0"), ss = String(s % 60).padStart(2, "0");
      const pisca = Math.floor(f / 8) % 2 === 0;
      return (
        <Cartao f={f} rotulo={cena.legenda} corRotulo="#FF4438">
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 168, color: pisca ? "#FF4438" : "#FF6A60", textAlign: "center",
            textShadow: "0 0 50px rgba(255,68,56,0.5)" }}>{`${hh}:${mm}:${ss}`}</div>
          <div style={{ height: 16, borderRadius: 8, background: "#1C2638", marginTop: 18, overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${interpolate(f, [0, dur], [92, 8], { extrapolateRight: "clamp" })}%`, background: "#FF4438" }} />
          </div>
        </Cartao>
      );
    }
    case "formulario":
      return (
        <Cartao f={f} rotulo="página falsa" corRotulo="#FF4438">
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {cena.campos.map((c: string, i: number) => {
              const digitado = Math.max(0, Math.min(8, Math.floor((f - 10 - i * 14) / 3)));
              return (
                <div key={c}>
                  <div style={{ fontFamily: CORPO, fontSize: 30, color: COR.texto2, marginBottom: 8 }}>{c}</div>
                  <div style={{ height: 66, borderRadius: 18, background: "#1C2638", border: `3px solid ${COR.linhaForte}`, display: "flex",
                    alignItems: "center", padding: "0 26px", fontFamily: MONO, fontSize: 44, letterSpacing: "0.3em", color: COR.texto }}>
                    {"•".repeat(digitado)}
                  </div>
                </div>
              );
            })}
            <div style={{ marginTop: 4, height: 72, borderRadius: 20, background: "#B3261E", display: "grid", placeItems: "center",
              fontFamily: TITULO, fontWeight: 800, fontSize: 40, color: "#fff" }}>Entrar</div>
          </div>
        </Cartao>
      );
    case "laudo": {
      const e = useMola(f, 6);
      const nota = Math.round(interpolate(f, [6, 40], [0, cena.nota], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
      const cor = "#ED4074";
      return (
        <Cartao f={f} rotulo="Spectra · laudo de link" corRotulo={COR.primariaClara}>
          <div style={{ fontFamily: MONO, fontSize: 36, color: COR.texto2, marginBottom: 26, wordBreak: "break-all" }}>{cena.url}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 40 }}>
            <div style={{ position: "relative", width: 260, height: 260, flexShrink: 0 }}>
              <svg width={260} height={260} viewBox="0 0 260 260">
                <circle cx={130} cy={130} r={110} stroke="#1C2638" strokeWidth={22} fill="none" />
                <circle cx={130} cy={130} r={110} stroke={cor} strokeWidth={22} fill="none" strokeLinecap="round"
                  strokeDasharray={`${(2 * Math.PI * 110 * nota) / 100} 999`} transform="rotate(-90 130 130)" />
              </svg>
              <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontFamily: TITULO, fontWeight: 800,
                fontSize: 100, color: COR.texto }}>{nota}</div>
            </div>
            <div style={{ transform: `scale(${0.8 + e * 0.2})`, opacity: e }}>
              <div style={{ display: "inline-block", padding: "12px 26px", borderRadius: 999, background: cor, color: "#160208",
                fontFamily: TITULO, fontWeight: 800, fontSize: 44, letterSpacing: "0.06em" }}>{cena.nivel}</div>
              <div style={{ marginTop: 22, fontFamily: TITULO, fontWeight: 800, fontSize: 52, color: COR.texto, lineHeight: 1.1 }}>Não abra<br />este link.</div>
            </div>
          </div>
        </Cartao>
      );
    }
    case "trio":
      return (
        <Cartao f={f}>
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            {cena.itens.map((t: string, i: number) => {
              const canal = ["e-mail", "SMS / WhatsApp", "ligação"][i];
              return (
                <Ficha key={t} f={f} atraso={4 + i * 8} cor={["#3986E4", "#E0A81E", "#ED4074"][i]} grande>
                  <span style={{ flex: 1 }}>{t}</span>
                  <span style={{ fontFamily: MONO, fontWeight: 500, fontSize: 30, color: COR.texto2 }}>{canal}</span>
                </Ficha>
              );
            })}
          </div>
        </Cartao>
      );
    case "email":
      return (
        <Cartao f={f} rotulo="caixa de entrada" corRotulo={COR.texto2}>
          <div style={{ fontFamily: CORPO, fontSize: 30, color: COR.texto2 }}>De</div>
          <div style={{ fontFamily: MONO, fontSize: 34, color: "#FF6A60", marginBottom: 20, wordBreak: "break-all" }}>{cena.de}</div>
          <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 52, color: COR.texto, lineHeight: 1.1 }}>{cena.assunto}</div>
          {[0.9, 0.75, 0.6].map((w, i) => <div key={i} style={{ height: 18, width: `${w * 100}%`, borderRadius: 9, background: "#1C2638", marginTop: 20 }} />)}
          <div style={{ marginTop: 30, display: "inline-block", padding: "22px 42px", borderRadius: 18, background: "#2563EB", color: "#fff",
            fontFamily: TITULO, fontWeight: 800, fontSize: 40, transform: `scale(${1 + Math.sin(f / 5) * 0.03})` }}>{cena.botao}</div>
        </Cartao>
      );
    case "ligacao": {
      const p = (Math.sin(f / 4) + 1) / 2;
      return (
        <Cartao f={f} rotulo="chamada recebida" corRotulo={COR.texto2}>
          <div style={{ textAlign: "center" }}>
            <div style={{ width: 170, height: 170, borderRadius: 85, margin: "0 auto", background: "#1C2638", border: `4px solid ${COR.linhaForte}`,
              boxShadow: `0 0 0 ${10 + p * 26}px rgba(17,142,148,${0.25 - p * 0.2})` }} />
            <div style={{ marginTop: 26, fontFamily: TITULO, fontWeight: 800, fontSize: 58, color: COR.texto }}>{cena.nome}</div>
            <div style={{ fontFamily: MONO, fontSize: 38, color: COR.texto2, marginTop: 6 }}>{cena.numero}</div>
            <div style={{ display: "flex", justifyContent: "center", gap: 160, marginTop: 36 }}>
              <div style={{ width: 120, height: 120, borderRadius: 60, background: "#FF4438" }} />
              <div style={{ width: 120, height: 120, borderRadius: 60, background: "#0FA05C", transform: `translateY(${-p * 10}px)` }} />
            </div>
          </div>
        </Cartao>
      );
    }
    case "clique": {
      const clique = f > 30 && f < 40;
      const x = interpolate(f, [0, 28], [640, 380], { extrapolateRight: "clamp" }), y = interpolate(f, [0, 28], [300, 150], { extrapolateRight: "clamp" });
      return (
        <Cartao f={f} rotulo="link recebido" corRotulo={COR.texto2}>
          <div style={{ position: "relative", height: 330 }}>
            <div style={{ padding: "34px 36px", borderRadius: 28, background: clique ? "#2A3852" : "#1C2638", fontFamily: MONO, fontSize: 44,
              color: "#7DB3FF", textDecoration: "underline", marginTop: 60 }}>{cena.url}</div>
            <svg width={90} height={110} viewBox="0 0 24 30" style={{ position: "absolute", left: x, top: y, transform: `scale(${clique ? 0.85 : 1})` }}>
              <path d="M2 2 L2 24 L8 18 L12 28 L16 26 L12 16 L20 16 Z" fill="#fff" stroke="#000" strokeWidth={1.6} strokeLinejoin="round" />
            </svg>
            {clique ? <div style={{ position: "absolute", left: x - 30, top: y - 30, width: 90, height: 90, borderRadius: 45,
              border: "6px solid #FFFC0E", opacity: 0.8 }} /> : null}
          </div>
        </Cartao>
      );
    }
    case "saltos": {
      const cor = NIVEL[cena.cor] ?? NIVEL.perigo;
      return (
        <Cartao f={f}>
          <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
            {cena.itens.map((t: string, i: number) => (
              <React.Fragment key={t}>
                {i > 0 ? <div style={{ height: 34, width: 6, marginLeft: 36, background: cor,
                  opacity: interpolate(f, [i * 10, i * 10 + 6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }} /> : null}
                <Ficha f={f} atraso={i * 10} cor={cor}><span style={{ fontFamily: MONO, fontWeight: 500, fontSize: 40 }}>{t}</span></Ficha>
              </React.Fragment>
            ))}
          </div>
        </Cartao>
      );
    }
    case "vazamento":
      return (
        <Cartao f={f} rotulo="enviando para o golpista" corRotulo="#FF4438">
          <div style={{ position: "relative", height: 380 }}>
            {cena.itens.map((t: string, i: number) => {
              const k = ((f + i * 14) % 42) / 42;
              return (
                <div key={t} style={{ position: "absolute", top: 30 + i * 110, left: interpolate(k, [0, 1], [0, 560]), opacity: Math.sin(k * Math.PI),
                  padding: "16px 30px", borderRadius: 20, background: "#FF443833", border: "3px solid #FF4438", fontFamily: TITULO, fontWeight: 800,
                  fontSize: 46, color: COR.texto }}>{t}</div>
              );
            })}
            <div style={{ position: "absolute", right: 0, top: 120, width: 140, height: 140, borderRadius: 30, background: "#B3261E",
              display: "grid", placeItems: "center", fontFamily: MONO, fontSize: 30, color: "#fff" }}>golpe</div>
          </div>
        </Cartao>
      );
    case "qr": {
      // QR Code ilustrativo (padrão fixo, não aponta para lugar nenhum).
      const n = 21;
      const celula = (x: number, y: number) => {
        const canto = (cx: number, cy: number) => x >= cx && x < cx + 7 && y >= cy && y < cy + 7;
        if (canto(0, 0) || canto(n - 7, 0) || canto(0, n - 7)) {
          const lx = x < 7 ? x : x - (n - 7), ly = y < 7 ? y : y - (n - 7);
          const borda = lx === 0 || lx === 6 || ly === 0 || ly === 6;
          const miolo = lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4;
          return borda || miolo;
        }
        return ((x * 7 + y * 13 + x * y) % 5) < 2;
      };
      return (
        <Cartao f={f} rotulo={cena.legenda} corRotulo="#FF4438">
          <div style={{ display: "flex", alignItems: "center", gap: 40 }}>
            <div style={{ position: "relative", padding: 18, background: "#fff", borderRadius: 16, transform: "rotate(-4deg)",
              boxShadow: "0 0 0 6px #FF4438, 0 20px 40px rgba(0,0,0,.5)" }}>
              <div style={{ display: "grid", gridTemplateColumns: `repeat(${n}, 14px)` }}>
                {Array.from({ length: n * n }).map((_, i) => (
                  <div key={i} style={{ width: 14, height: 14, background: celula(i % n, Math.floor(i / n)) ? "#0B0B10" : "#fff" }} />
                ))}
              </div>
            </div>
            <div>
              <div style={{ fontFamily: CORPO, fontSize: 30, color: COR.texto2 }}>abre:</div>
              <div style={{ fontFamily: MONO, fontSize: 36, color: "#FF6A60", wordBreak: "break-all", marginTop: 6 }}>{cena.url}</div>
            </div>
          </div>
        </Cartao>
      );
    }
    default:
      return null;
  }
};

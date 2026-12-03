/* Spectra — Spec em 3D: o mesmo robô-guardião dos vídeos do blog, montado
 * com CSS 3D (cada peça é um cuboide de seis faces com sombreamento fixo).
 *
 * Troca cada <img data-mascote> pelo boneco 3D do mesmo tamanho; a imagem
 * fica como reserva se o script não rodar. Ele respira, balança, pisca e
 * olha para o cursor; quando fala, a boca mexe, a placa do S acende e o
 * braço acena. Com "reduzir movimento", fica parado numa pose.
 *
 *   SpectraSpec3D.falar(true | false)
 */
(() => {
  "use strict";

  const TEAL = "#118E94", ESCURO = "#16213A", METAL = "#2A3852", VISOR = "#04191A", CLARO = "#3FB6BB";
  const LUZ = { frente: 1, tras: 0.55, direita: 0.72, esquerda: 0.82, topo: 1.22, base: 0.45 };
  const calmo = window.matchMedia("(prefers-reduced-motion: reduce)");

  function sombrear(hex, fator) {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const r = c.map((v) => Math.round(Math.max(0, Math.min(255, fator >= 1 ? v + (255 - v) * (fator - 1) : v * fator))));
    return `rgb(${r[0]},${r[1]},${r[2]})`;
  }

  function div(estilo) {
    const d = document.createElement("div");
    d.style.cssText = "position:absolute;left:0;top:0;transform-style:preserve-3d;" + (estilo || "");
    return d;
  }

  function grupo(pai, x = 0, y = 0, z = 0) {
    const g = div(`transform:translate3d(${x}px,${y}px,${z}px)`);
    g.dataset.base = `translate3d(${x}px,${y}px,${z}px)`;
    pai.append(g);
    return g;
  }

  /** Cuboide centrado em (x, y, z). `frente` recebe o conteúdo da face da frente. */
  function cubo(pai, { x = 0, y = 0, z = 0, w, h, d, cor, frente, brilho }) {
    const g = grupo(pai, x, y, z);
    const faces = [
      ["frente", w, h, `translateZ(${d / 2}px)`],
      ["tras", w, h, `rotateY(180deg) translateZ(${d / 2}px)`],
      ["direita", d, h, `rotateY(90deg) translateZ(${w / 2}px)`],
      ["esquerda", d, h, `rotateY(-90deg) translateZ(${w / 2}px)`],
      ["topo", w, d, `rotateX(90deg) translateZ(${h / 2}px)`],
      ["base", w, d, `rotateX(-90deg) translateZ(${h / 2}px)`],
    ];
    let face_frente = null;
    for (const [nome, fw, fh, t] of faces) {
      const f = document.createElement("div");
      f.style.cssText =
        `position:absolute;width:${fw}px;height:${fh}px;left:${-fw / 2}px;top:${-fh / 2}px;` +
        `background:${sombrear(cor, LUZ[nome])};transform:${t};backface-visibility:hidden;` +
        "outline:1px solid rgba(0,0,0,.18);outline-offset:-1px;" +
        (brilho && nome === "frente" ? `box-shadow:0 0 40px ${brilho};` : "");
      if (nome === "frente") face_frente = f;
      g.append(f);
    }
    if (frente) frente(face_frente);
    return g;
  }

  /** Monta o Spec dentro de `palco` e devolve as partes que se mexem. */
  function montarSpec(palco) {
    const p = {};
    p.raiz = grupo(palco);
    const r = p.raiz;
    // pernas
    cubo(r, { x: -34, y: 150, w: 52, h: 90, d: 56, cor: ESCURO });
    cubo(r, { x: 34, y: 150, w: 52, h: 90, d: 56, cor: ESCURO });
    cubo(r, { x: -34, y: 200, z: 8, w: 58, h: 22, d: 74, cor: TEAL });
    cubo(r, { x: 34, y: 200, z: 8, w: 58, h: 22, d: 74, cor: TEAL });
    // tronco com a placa do S
    cubo(r, {
      x: 0, y: 40, w: 150, h: 140, d: 92, cor: METAL,
      frente: (f) => {
        const placa = document.createElement("div");
        placa.style.cssText =
          `position:absolute;left:21px;top:14px;width:108px;height:108px;border-radius:16px;background:${VISOR};` +
          `box-shadow:inset 0 0 0 4px ${TEAL},0 0 26px rgba(63,255,247,.35);display:grid;place-items:center;`;
        const s = document.createElement("img");
        s.src = "/static/simbolo-spectra.png";
        s.alt = "";
        s.style.cssText = "width:92px;height:92px;filter:drop-shadow(0 0 6px #3FFFF7)";
        placa.append(s);
        f.append(placa);
        p.placa = placa;
        p.simbolo = s;
      },
    });
    cubo(r, { y: -36, w: 164, h: 14, d: 100, cor: TEAL });
    // braços (o direito acena)
    p.bracoE = grupo(r, -98, -10);
    cubo(p.bracoE, { y: 50, w: 42, h: 110, d: 48, cor: METAL });
    cubo(p.bracoE, { y: 116, w: 46, h: 30, d: 52, cor: TEAL });
    p.bracoD = grupo(r, 98, -10);
    cubo(p.bracoD, { y: 50, w: 42, h: 110, d: 48, cor: METAL });
    cubo(p.bracoD, { y: 116, w: 46, h: 30, d: 52, cor: TEAL });
    // cabeça com viseira, olhos e boca
    p.cabeca = grupo(r, 0, -122);
    cubo(p.cabeca, {
      w: 176, h: 150, d: 150, cor: ESCURO,
      frente: (f) => {
        const visor = document.createElement("div");
        visor.style.cssText =
          `position:absolute;left:10px;top:22px;width:156px;height:112px;background:${VISOR};border-radius:14px;` +
          `box-shadow:inset 0 0 0 4px ${TEAL};`;
        p.olhos = [30, 104].map((x) => {
          const o = document.createElement("div");
          o.style.cssText =
            `position:absolute;top:34px;left:${x}px;width:42px;height:34px;background:#7FF7F2;border-radius:6px;` +
            "box-shadow:0 0 22px #3FFFF7;";
          visor.append(o);
          return o;
        });
        p.boca = document.createElement("div");
        p.boca.style.cssText =
          "position:absolute;left:68px;top:86px;width:40px;height:6px;background:#7FF7F2;border-radius:4px;" +
          "box-shadow:0 0 16px #3FFFF7;opacity:.85;";
        visor.append(p.boca);
        f.append(visor);
      },
    });
    cubo(p.cabeca, { y: -82, w: 120, h: 14, d: 110, cor: TEAL });
    cubo(p.cabeca, { y: -112, w: 12, h: 46, d: 12, cor: METAL });
    p.luz = cubo(p.cabeca, { y: -140, w: 24, h: 24, d: 24, cor: CLARO, brilho: "#3FFFF7" });
    cubo(p.cabeca, { x: -96, y: 6, w: 18, h: 64, d: 64, cor: TEAL });
    cubo(p.cabeca, { x: 96, y: 6, w: 18, h: 64, d: 64, cor: TEAL });
    return p;
  }

  const instancias = [];
  let falando = false;
  let ouvindo = false;
  let mouse = 0;

  /** Troca a imagem pelo boneco 3D: busto (cabeça e peito) ou corpo inteiro. */
  function substituir(img) {
    const largura = Number(img.getAttribute("width")) || img.clientWidth || 48;
    const altura = Number(img.getAttribute("height")) || largura;
    const inteiro = img.dataset.enquadramento === "inteiro";
    const caixa = document.createElement("span");
    caixa.className = "spec3d";
    caixa.setAttribute("aria-hidden", "true");
    caixa.style.cssText = `display:block;position:relative;width:${largura}px;height:${altura}px;overflow:${inteiro ? "visible" : "hidden"};`;
    // Busto: mesmo enquadramento do avatar dos vídeos (centro em 50% x 72,7%,
    // escala 1,2 num quadro de 512). Inteiro: da antena (-262) aos pés (+211).
    const escala = inteiro ? altura / 500 : (1.2 * largura) / 512;
    const topo = inteiro ? altura * 0.55 : altura * 0.727;
    const ancora = div(`left:${largura / 2}px;top:${topo}px;perspective:1800px;transform-style:preserve-3d;`);
    const camera = div();
    ancora.append(camera);
    caixa.append(ancora);
    const partes = montarSpec(camera);
    instancias.push({ caixa, camera, partes, escala, fase: Math.random() * 6 });
    img.replaceWith(caixa);
  }

  function quadro(ms) {
    const t = ms / 1000;
    for (const s of instancias) {
      if (!s.caixa.isConnected || s.caixa.offsetParent === null) continue; // escondido: não gasta
      const { partes: p } = s;
      const mover = !calmo.matches;
      const tt = mover ? t + s.fase : 0;
      const giro = mover ? -16 + Math.sin(tt / 1.7) * 10 + mouse * 12 : -16;
      s.camera.style.transform = `scale(${s.escala}) rotateX(-8deg) rotateY(${giro}deg)`;
      const fala = falando ? 0.5 + 0.5 * Math.abs(Math.sin(tt * 9)) : 0;
      const pulo = falando && mover ? Math.abs(Math.sin(tt * 4.2)) * 8 : Math.sin(tt * 1.6) * 2;
      p.raiz.style.transform = `translate3d(0px,${-pulo}px,0px)`;
      // Ouvindo: cabeça inclinada, como quem presta atenção.
      const inclina = ouvindo ? -12 : fala * 2;
      p.cabeca.style.transform = `${p.cabeca.dataset.base} rotateY(${mover && !ouvindo ? Math.sin(tt / 2.3) * 8 + mouse * 10 : 4}deg) rotateZ(${inclina}deg)`;
      const aceno = falando && mover ? 70 + Math.sin(tt * 6) * 25 : 8 + Math.sin(tt * 1.2) * 3;
      p.bracoD.style.transform = `${p.bracoD.dataset.base} rotateZ(${-6 - aceno}deg)`;
      p.bracoE.style.transform = `${p.bracoE.dataset.base} rotateZ(${6 + fala * 4}deg)`;
      const piscar = mover && tt % 3.4 > 3.25;
      for (const o of p.olhos) {
        o.style.height = piscar && !ouvindo ? "6px" : ouvindo ? "40px" : "34px";
        o.style.marginTop = piscar && !ouvindo ? "14px" : ouvindo ? "-4px" : "0";
        o.style.transform = `translateX(${ouvindo ? 0 : mouse * 8}px)`;
      }
      p.boca.style.height = `${6 + fala * 16}px`;
      // Antena pisca enquanto ouve.
      p.luz.style.opacity = ouvindo && mover ? String(0.45 + 0.55 * Math.abs(Math.sin(tt * 5))) : "1";
      p.placa.style.boxShadow = `inset 0 0 0 4px ${TEAL},0 0 ${26 + fala * 18}px rgba(63,255,247,${0.35 + fala * 0.4})`;
      p.simbolo.style.filter = `drop-shadow(0 0 ${6 + fala * 10}px #3FFFF7)`;
    }
    requestAnimationFrame(quadro);
  }

  function iniciar() {
    document.querySelectorAll("img[data-mascote]").forEach(substituir);
    if (!instancias.length) return;
    window.addEventListener("pointermove", (e) => {
      mouse = Math.max(-1, Math.min(1, (e.clientX / window.innerWidth) * 2 - 1));
    }, { passive: true });
    requestAnimationFrame(quadro);
  }

  window.SpectraSpec3D = {
    falar(sim) { falando = Boolean(sim); },
    ouvir(sim) { ouvindo = Boolean(sim); },
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();

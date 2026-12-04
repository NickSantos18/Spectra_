/* Spectra — efeitos globais de mouse e rolagem (todas as páginas).
 *
 * - Cards pequenos inclinam em 3D seguindo o mouse, com reflexo de luz.
 * - Quadros grandes ganham uma luz suave que segue o cursor.
 * - [data-parallax="N"] desliza até N px conforme a rolagem.
 * - O SPECTRA do rodapé ganha o maior tamanho que cabe inteiro no rodapé.
 * - Botões principais são "magnéticos": puxam um pouco para o cursor.
 * - Barra de progresso da leitura no topo.
 * Só liga com mouse de verdade e com movimento permitido; tudo é só
 * transform/opacidade e roda dentro de requestAnimationFrame.
 */
(() => {
  "use strict";
  const movimento = () => !window.spectraMovimentoLigado || window.spectraMovimentoLigado();
  const mouseFino = window.matchMedia("(hover: hover) and (pointer: fine)");
  const INCLINAR = ".motivo-card, .recurso-card, .desafio-card, .amostra, .vg-card, .conexao-item, .alcance-numeros > div, .jogo-carta-fixa";
  const LUZ = ".social-card, .quadro";
  const MAGNETICO = ".botao-primario, .desafio-jogar";

  /* ── Inclinação 3D ─────────────────────────────────────────────────────── */
  function preparar(raiz = document) {
    if (!mouseFino.matches) return;
    raiz.querySelectorAll(INCLINAR).forEach((card) => {
      if (card.dataset.efeitoInclinar) return;
      card.dataset.efeitoInclinar = "1";
      card.classList.add("inclinavel");
      let quadro = 0;
      card.addEventListener("pointermove", (e) => {
        if (!movimento() || e.pointerType !== "mouse") return;
        cancelAnimationFrame(quadro);
        quadro = requestAnimationFrame(() => {
          const r = card.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
          card.classList.add("inclinando");
          card.style.setProperty("--mx", x * 100 + "%");
          card.style.setProperty("--my", y * 100 + "%");
          card.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 7}deg) rotateY(${(x - 0.5) * 9}deg) translateY(-3px)`;
        });
      });
      card.addEventListener("pointerleave", () => {
        cancelAnimationFrame(quadro);
        card.classList.remove("inclinando");
        card.style.transform = "";
      });
    });
    raiz.querySelectorAll(LUZ).forEach((caixa) => {
      if (caixa.dataset.efeitoLuz) return;
      caixa.dataset.efeitoLuz = "1";
      caixa.classList.add("com-luz");
      caixa.addEventListener("pointermove", (e) => {
        if (!movimento() || e.pointerType !== "mouse") return;
        const r = caixa.getBoundingClientRect();
        caixa.style.setProperty("--mx", e.clientX - r.left + "px");
        caixa.style.setProperty("--my", e.clientY - r.top + "px");
      });
      caixa.addEventListener("pointerleave", () => {
        caixa.style.setProperty("--mx", "-500px");
        caixa.style.setProperty("--my", "-500px");
      });
    });
    raiz.querySelectorAll(MAGNETICO).forEach((botao) => {
      if (botao.dataset.efeitoMagnetico) return;
      botao.dataset.efeitoMagnetico = "1";
      botao.classList.add("magnetico");
      botao.addEventListener("pointermove", (e) => {
        if (!movimento() || e.pointerType !== "mouse") return;
        const r = botao.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) / r.width, dy = (e.clientY - (r.top + r.height / 2)) / r.height;
        botao.style.translate = `${dx * 8}px ${dy * 6}px`;
      });
      botao.addEventListener("pointerleave", () => { botao.style.translate = ""; });
    });
  }

  /* ── Parallax e barra de leitura ───────────────────────────────────────── */
  let barra = null, agendado = false;
  function rolar() {
    agendado = false;
    const ligado = movimento();
    if (barra) {
      const alto = document.documentElement.scrollHeight - innerHeight;
      barra.style.transform = `scaleX(${ligado && alto > 40 ? Math.min(1, scrollY / alto) : 0})`;
    }
    document.querySelectorAll("[data-parallax]").forEach((el) => {
      if (!ligado) { el.style.transform = ""; return; }
      const r = el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > innerHeight + 200) return;
      const alcance = Number(el.dataset.parallax) || 40;
      const progresso = (innerHeight - r.top) / (innerHeight + r.height); // 0 ao entrar, 1 ao sair
      el.style.transform = `translate3d(0, ${((0.5 - progresso) * alcance).toFixed(1)}px, 0)`;
    });
  }
  const pedir = () => { if (!agendado) { agendado = true; requestAnimationFrame(rolar); } };

  /* ── Rodapé: SPECTRA gigante, letra por letra ──────────────────────────── */
  function rodapeGigante() {
    const rodape = document.querySelector(".rodape-spectra");
    const gigante = document.querySelector(".rodape-gigante");
    const alvo = document.querySelector(".rodape-gigante-letras");
    if (!rodape || !gigante || !alvo) return;
    const letras = [...alvo.children];
    // Tamanho: o maior que cabe inteiro (94% da largura e 80% da altura do
    // rodapé). A altura do desenho vem do canvas: a caixa da linha não é a letra.
    const pincel = document.createElement("canvas").getContext("2d");
    const ajustar = () => {
      const caixa = rodape.getBoundingClientRect();
      if (!pincel || !caixa.width || !caixa.height) return;
      const estilo = getComputedStyle(alvo);
      pincel.font = `${estilo.fontWeight} 100px ${estilo.fontFamily}`;
      const medida = pincel.measureText(alvo.textContent.trim());
      const largura = medida.width + letras.length * 2; // letter-spacing .02em a 100px
      const altura = (medida.actualBoundingBoxAscent + medida.actualBoundingBoxDescent) || 72;
      const tamanho = Math.max(24, Math.min((caixa.width * 0.94) / largura, (caixa.height * 0.8) / altura) * 100);
      rodape.style.setProperty("--gigante-fs", tamanho.toFixed(1) + "px");
    };
    ajustar();
    if (document.fonts) document.fonts.ready.then(ajustar);
    if ("ResizeObserver" in window) new ResizeObserver(ajustar).observe(rodape);
    else addEventListener("resize", ajustar, { passive: true });
    // As letras ficam atrás das informações, então quem escuta o mouse é o
    // rodapé inteiro: acende a letra que está na mesma coluna do cursor.
    let atual = null, quadro = 0;
    const acender = (letra) => {
      if (atual === letra) return;
      if (atual) atual.classList.remove("aceso");
      atual = letra;
      if (letra) letra.classList.add("aceso");
    };
    rodape.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || !movimento()) return;
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => {
        acender(letras.find((l) => { const r = l.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right; }) || null);
      });
    });
    rodape.addEventListener("pointerleave", () => { cancelAnimationFrame(quadro); acender(null); });
    // Quando o rodapé aparece, as letras sobem até o lugar e uma onda de luz passa.
    if (!("IntersectionObserver" in window)) return;
    if (movimento()) gigante.classList.add("com-entrada");
    new IntersectionObserver((entradas) => {
      for (const e of entradas) {
        if (!e.isIntersecting) continue;
        gigante.classList.add("visivel");
        if (!movimento()) continue;
        letras.forEach((s, i) => {
          setTimeout(() => s.classList.add("onda"), i * 90);
          setTimeout(() => s.classList.remove("onda"), i * 90 + 650);
        });
      }
    }, { threshold: 0.35 }).observe(rodape);
  }

  function iniciar() {
    barra = document.createElement("div");
    barra.className = "progresso-rolagem";
    barra.setAttribute("aria-hidden", "true");
    document.body.append(barra);
    rodapeGigante();
    preparar();
    // Conteúdo que chega depois (feed, desafios, conexões) também ganha efeitos.
    let pendente = false;
    new MutationObserver(() => {
      if (pendente) return;
      pendente = true;
      requestAnimationFrame(() => { pendente = false; preparar(); });
    }).observe(document.body, { childList: true, subtree: true });
    addEventListener("scroll", pedir, { passive: true });
    addEventListener("resize", pedir, { passive: true });
    window.addEventListener("spectra:movimento", pedir);
    pedir();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar, { once: true });
  else iniciar();
})();

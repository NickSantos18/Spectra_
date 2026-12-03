/* Spectra — Spec, o mascote do assistente.
 *
 * Põe o botão "Ouvir" embaixo das respostas e faz o Spec "falar": a boca
 * do avatar mexe enquanto o áudio toca. A voz vem do servidor
 * (/api/assistente/voz, Azure AI Speech, a mesma dos vídeos do blog). Sem
 * conta, sem voz configurada ou se o serviço falhar, usa a voz do navegador.
 *
 * Uso:  SpectraMascote.ouvir(bolha, texto)   → botão logo depois da bolha
 *       SpectraMascote.parar()               → corta a fala (ao fechar o chat)
 */
(() => {
  "use strict";

  const IMG = "/static/mascote-spec.png";
  const IMG_FALANDO = "/static/mascote-spec-falando.png";
  new Image().src = IMG_FALANDO; // pré-carrega para a troca não piscar

  const cacheAudio = new Map(); // texto → URL do MP3 (blob)
  let atual = null;             // { botao, audio, timer }
  let vozServidor = true;       // vira falso no primeiro 503 (não configurada)

  const ICONE_SOM =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 010 7"/><path d="M19 5a10 10 0 010 14"/></svg>';
  const ICONE_PARAR =
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';

  function avatares() {
    return document.querySelectorAll("img[data-mascote]");
  }

  /* Boca mexendo: alterna as duas imagens enquanto fala. */
  function animar(falando) {
    if (window.SpectraSpec3D) window.SpectraSpec3D.falar(falando);
    const caixas = document.querySelectorAll("[data-mascote-caixa]");
    if (atual && atual.timer) clearInterval(atual.timer);
    if (!falando) {
      avatares().forEach((img) => { img.src = IMG; });
      caixas.forEach((c) => c.removeAttribute("data-falando"));
      return;
    }
    caixas.forEach((c) => c.setAttribute("data-falando", ""));
    let aberta = false;
    atual.timer = setInterval(() => {
      aberta = !aberta;
      avatares().forEach((img) => { img.src = aberta ? IMG_FALANDO : IMG; });
    }, 170);
  }

  function estadoBotao(botao, estado) {
    const rotulo = { pronto: "Ouvir", carregando: "Carregando…", tocando: "Parar" }[estado];
    botao.innerHTML = (estado === "tocando" ? ICONE_PARAR : ICONE_SOM) + "<span></span>";
    botao.querySelector("span").textContent = rotulo;
    botao.setAttribute("aria-pressed", String(estado === "tocando"));
    if (estado === "carregando") botao.setAttribute("aria-busy", "true");
    else botao.removeAttribute("aria-busy");
    botao.setAttribute("aria-label", estado === "tocando" ? "Parar a fala do Spec" : "Ouvir a resposta com a voz do Spec");
  }

  function parar() {
    if (!atual) return;
    const { botao, audio } = atual;
    if (audio) { audio.pause(); audio.currentTime = 0; }
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    animar(false);
    estadoBotao(botao, "pronto");
    atual = null;
  }

  function paraFala(texto) {
    return texto
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/https?:\/\/\S+/g, "o link")
      .replace(/[*_`#>|~]+/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function vozDoNavegador() {
    const vozes = window.speechSynthesis.getVoices();
    return (
      vozes.find((v) => /francisca/i.test(v.name)) ||
      vozes.find((v) => /^pt-BR$/i.test(v.lang) && /natural|neural|online/i.test(v.name)) ||
      vozes.find((v) => /^pt-BR$/i.test(v.lang)) ||
      vozes.find((v) => /^pt/i.test(v.lang)) ||
      null
    );
  }

  function falarNoNavegador(texto, botao) {
    if (!("speechSynthesis" in window)) { parar(); return; }
    const fala = new SpeechSynthesisUtterance(paraFala(texto).slice(0, 1200));
    fala.lang = "pt-BR";
    const v = vozDoNavegador();
    if (v) fala.voice = v;
    fala.rate = 1.05;
    fala.pitch = 1.1;
    fala.onend = fala.onerror = () => { if (atual && atual.botao === botao) parar(); };
    atual = { botao, audio: null, timer: null };
    estadoBotao(botao, "tocando");
    animar(true);
    window.speechSynthesis.speak(fala);
  }

  /* A voz do servidor só vale com conta e com o Azure configurado. Pergunta
   * uma vez, para não disparar pedidos que já se sabe que vão falhar. */
  let verificacao = null;
  function servidorDisponivel() {
    if (!verificacao) {
      verificacao = Promise.all([
        fetch("/api/saude").then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
        fetch("/api/auth/eu", { credentials: "same-origin" }).then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
      ]).then(([saude, eu]) => Boolean(saude.voz_mascote && eu.usuario));
    }
    return verificacao;
  }

  async function tocar(texto, botao) {
    if (atual && atual.botao === botao) { parar(); return; }
    parar();
    atual = { botao, audio: null, timer: null };

    let url = cacheAudio.get(texto);
    if (!url && vozServidor && !(await servidorDisponivel())) vozServidor = false;
    if (!atual || atual.botao !== botao) return;
    if (!url && vozServidor) {
      estadoBotao(botao, "carregando");
      try {
        const resp = await fetch("/api/assistente/voz", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ texto: texto.slice(0, 8000) }),
        });
        if (resp.ok) {
          url = URL.createObjectURL(await resp.blob());
          cacheAudio.set(texto, url);
        } else if (resp.status === 503) {
          vozServidor = false;
        }
      } catch {
        url = null; // rede fora: voz do navegador
      }
      if (!atual || atual.botao !== botao) return; // clicou em outro enquanto carregava
    }
    if (!url) { falarNoNavegador(texto, botao); return; }

    const audio = new Audio(url);
    atual.audio = audio;
    audio.onended = () => { if (atual && atual.botao === botao) parar(); };
    estadoBotao(botao, "tocando");
    animar(true);
    try {
      await audio.play();
    } catch {
      parar();
    }
  }

  /** Põe o botão "Ouvir" logo depois da bolha da resposta. */
  function ouvir(bolha, texto) {
    if (!bolha || !texto || !texto.trim()) return null;
    const anterior = bolha.nextElementSibling;
    if (anterior && anterior.classList.contains("mascote-ouvir")) anterior.remove();
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "mascote-ouvir";
    estadoBotao(botao, "pronto");
    botao.addEventListener("click", () => tocar(texto, botao));
    bolha.after(botao);
    return botao;
  }

  if ("speechSynthesis" in window) window.speechSynthesis.getVoices(); // carrega a lista cedo
  window.SpectraMascote = { ouvir, parar };
})();

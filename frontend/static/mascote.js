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

  /* O servidor transcreve áudio (Azure ou Gemini)? Vale também sem conta. */
  let verificacaoEscuta = null;
  function escutaNoServidor() {
    if (!verificacaoEscuta) {
      verificacaoEscuta = fetch("/api/saude")
        .then((r) => (r.ok ? r.json() : {}))
        .then((s) => Boolean(s.escuta_mascote))
        .catch(() => false);
    }
    return verificacaoEscuta;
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

  /* ═══════════════════════════════════ falar com o Spec (microfone) ══ */

  const Reconhecimento = window.SpeechRecognition || window.webkitSpeechRecognition;
  const ContextoAudio = window.AudioContext || window.webkitAudioContext;
  const podeGravar = Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && ContextoAudio);
  const TAXA = 16000;          // o servidor espera WAV mono 16 kHz
  const MAX_MS = 30000;        // até 30 segundos por fala
  const SILENCIO_MS = 1500;    // pausa que encerra a fala
  const ESPERA_MS = 8000;      // ninguém falou: desiste
  let escutando = null;        // { parar() }

  const ICONE_MIC =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0014 0"/><path d="M12 17v4"/><path d="M8 21h8"/></svg>';

  function spec(ouvindo) {
    if (window.SpectraSpec3D && window.SpectraSpec3D.ouvir) window.SpectraSpec3D.ouvir(ouvindo);
  }

  /** WAV PCM 16 bits mono a partir das amostras gravadas, já em 16 kHz. */
  function wav(pedacos, taxaOriginal) {
    let total = 0;
    for (const p of pedacos) total += p.length;
    const junto = new Float32Array(total);
    let pos = 0;
    for (const p of pedacos) { junto.set(p, pos); pos += p.length; }
    // Reamostra por média (filtro passa-baixa simples) para 16 kHz.
    const razao = taxaOriginal / TAXA;
    const n = Math.floor(junto.length / razao);
    const saida = new DataView(new ArrayBuffer(44 + n * 2));
    const texto = (o, s) => { for (let i = 0; i < s.length; i++) saida.setUint8(o + i, s.charCodeAt(i)); };
    texto(0, "RIFF"); saida.setUint32(4, 36 + n * 2, true); texto(8, "WAVE");
    texto(12, "fmt "); saida.setUint32(16, 16, true); saida.setUint16(20, 1, true); saida.setUint16(22, 1, true);
    saida.setUint32(24, TAXA, true); saida.setUint32(28, TAXA * 2, true); saida.setUint16(32, 2, true); saida.setUint16(34, 16, true);
    texto(36, "data"); saida.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) {
      const ini = Math.floor(i * razao), fim = Math.max(ini + 1, Math.floor((i + 1) * razao));
      let soma = 0;
      for (let j = ini; j < fim && j < junto.length; j++) soma += junto[j];
      const v = Math.max(-1, Math.min(1, soma / (fim - ini)));
      saida.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true);
    }
    return new Blob([saida.buffer], { type: "audio/wav" });
  }

  /** Grava pelo microfone até a pessoa parar de falar e devolve o WAV (ou null). */
  async function gravar(aoComecar) {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    const ctx = new ContextoAudio();
    const fonte = ctx.createMediaStreamSource(stream);
    const proc = ctx.createScriptProcessor(4096, 1, 1);
    const pedacos = [];
    const inicio = performance.now();
    let falou = false, silencioDesde = 0, manual = false, terminar;
    const fim = new Promise((r) => { terminar = r; });
    proc.onaudioprocess = (e) => {
      const dados = e.inputBuffer.getChannelData(0);
      pedacos.push(new Float32Array(dados));
      let soma = 0;
      for (let i = 0; i < dados.length; i++) soma += dados[i] * dados[i];
      const agora = performance.now();
      if (Math.sqrt(soma / dados.length) > 0.008) { falou = true; silencioDesde = 0; }
      else if (falou && !silencioDesde) silencioDesde = agora;
      if ((falou && silencioDesde && agora - silencioDesde > SILENCIO_MS) || agora - inicio > MAX_MS || (!falou && agora - inicio > ESPERA_MS)) terminar();
    };
    fonte.connect(proc);
    proc.connect(ctx.destination);
    escutando = { parar: () => { manual = true; terminar(); } };
    aoComecar();
    await fim;
    proc.disconnect(); fonte.disconnect();
    stream.getTracks().forEach((t) => t.stop());
    const taxa = ctx.sampleRate;
    ctx.close();
    // Parou pelo botão: manda mesmo se o volume foi baixo (o servidor decide).
    const duracao = performance.now() - inicio;
    return falou || (manual && duracao > 600) ? wav(pedacos, taxa) : null;
  }

  /** Reconhecimento do próprio navegador (sem conta ou sem Azure). */
  function reconhecerNoNavegador(campo, aoComecar) {
    return new Promise((resolver) => {
      const rec = new Reconhecimento();
      rec.lang = "pt-BR";
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      let texto = "", erro = null;
      rec.onresult = (e) => {
        texto = Array.from(e.results).map((r) => r[0].transcript).join("");
        campo.value = texto;
      };
      rec.onerror = (e) => { erro = e.error; };
      rec.onend = () => resolver({ texto: texto.trim(), erro });
      escutando = { parar: () => rec.stop() };
      rec.start();
      aoComecar();
    });
  }

  function avisar(campo, mensagem) {
    const original = campo.dataset.placeholderOriginal || campo.placeholder;
    campo.dataset.placeholderOriginal = original;
    campo.placeholder = mensagem;
    clearTimeout(campo._aviso);
    campo._aviso = setTimeout(() => { campo.placeholder = original; }, 4000);
  }

  /**
   * Põe o botão de microfone no formulário do chat. `enviar(texto, {porVoz})`
   * é a função do próprio chat que manda a pergunta.
   */
  function microfone(form, campo, enviar) {
    if (!form || !campo || (!podeGravar && !Reconhecimento)) return null;
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "mascote-mic";
    botao.innerHTML = ICONE_MIC;
    botao.setAttribute("aria-label", "Falar com o Spec");
    botao.title = "Falar com o Spec";
    const enviarBotao = form.querySelector('button[type="submit"]');
    if (enviarBotao) enviarBotao.before(botao); else form.append(botao);

    const estado = (gravando, processando) => {
      botao.toggleAttribute("data-gravando", gravando);
      botao.toggleAttribute("aria-busy", Boolean(processando));
      botao.setAttribute("aria-pressed", String(gravando));
      botao.setAttribute("aria-label", gravando ? "Parar e enviar o que falei" : "Falar com o Spec");
      spec(gravando);
    };

    botao.addEventListener("click", async () => {
      if (escutando) { escutando.parar(); return; }
      parar(); // corta a fala do Spec antes de ouvir
      const placeholder = campo.placeholder;
      const comecou = () => { estado(true); campo.placeholder = "Ouvindo… fale agora"; };
      try {
        let texto = "";
        const noServidor = podeGravar && (await escutaNoServidor());
        if (noServidor) {
          const audio = await gravar(comecou);
          escutando = null;
          estado(false, true);
          campo.placeholder = placeholder;
          if (!audio) { avisar(campo, "Não ouvi nada. Toque no microfone e fale."); return; }
          campo.placeholder = "Entendendo…";
          const resp = await fetch("/api/assistente/ouvir", { method: "POST", headers: { "Content-Type": "audio/wav" }, body: audio });
          campo.placeholder = placeholder;
          const corpo = await resp.json().catch(() => ({}));
          if (!resp.ok) {
            if (resp.status === 503) verificacaoEscuta = Promise.resolve(false);
            avisar(campo, corpo.erro || "Não consegui ouvir agora. Tente digitar.");
            return;
          }
          texto = (corpo.texto || "").trim();
        } else if (Reconhecimento) {
          const r = await reconhecerNoNavegador(campo, comecou);
          escutando = null;
          campo.placeholder = placeholder;
          if (r.erro === "not-allowed" || r.erro === "service-not-allowed") { avisar(campo, "Permita o microfone para falar com o Spec."); return; }
          if (r.erro && r.erro !== "no-speech" && r.erro !== "aborted") { avisar(campo, "Este navegador não transcreveu a voz. Digite sua dúvida."); return; }
          texto = r.texto;
        } else {
          avisar(campo, "Seu navegador não permite falar com o Spec. Digite sua dúvida.");
          return;
        }
        if (!texto) { avisar(campo, "Não entendi. Pode repetir?"); return; }
        campo.value = "";
        enviar(texto, { porVoz: true });
      } catch (erro) {
        escutando = null;
        campo.placeholder = placeholder;
        avisar(campo, erro && erro.name === "NotAllowedError"
          ? "Permita o microfone para falar com o Spec."
          : "Não consegui usar o microfone. Digite sua dúvida.");
      } finally {
        escutando = null;
        estado(false, false);
      }
    });
    return botao;
  }

  if ("speechSynthesis" in window) window.speechSynthesis.getVoices(); // carrega a lista cedo
  window.SpectraMascote = { ouvir, parar, microfone, _codificarWav: wav }; // _codificarWav: só para testes
})();

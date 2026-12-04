/* Spectra — tirar foto pela câmera do aparelho.
 *
 *   const arquivo = await SpectraCamera.capturar({ frente: true });
 *
 * Abre uma janela com a imagem da câmera, contagem regressiva opcional e
 * botão de trocar a câmera (frente/trás). Devolve um File JPEG, ou null se a
 * pessoa cancelar. Sem câmera disponível, cai no seletor do sistema (no
 * celular ele já oferece "Tirar foto"). A imagem nunca sai do aparelho até a
 * pessoa decidir publicar ou salvar.
 */
(() => {
  "use strict";
  const podeUsar = Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

  function el(tag, classe, texto) {
    const n = document.createElement(tag);
    if (classe) n.className = classe;
    if (texto !== undefined) n.textContent = texto;
    return n;
  }

  function seletorDoSistema(frente) {
    return new Promise((resolver) => {
      const input = el("input");
      input.type = "file"; input.accept = "image/*"; input.setAttribute("capture", frente ? "user" : "environment");
      input.style.display = "none";
      input.addEventListener("change", () => { resolver(input.files[0] || null); input.remove(); }, { once: true });
      document.body.append(input);
      input.click();
    });
  }

  async function capturar({ frente = true } = {}) {
    if (!podeUsar) return seletorDoSistema(frente);

    const dialogo = el("dialog", "camera-dialogo");
    dialogo.setAttribute("aria-label", "Tirar foto");
    const palco = el("div", "camera-palco");
    const video = el("video", "camera-video");
    video.autoplay = true; video.playsInline = true; video.muted = true;
    const contagem = el("span", "camera-contagem"); contagem.setAttribute("aria-live", "assertive");
    const flash = el("span", "camera-flash");
    const erro = el("p", "camera-erro"); erro.hidden = true;
    palco.append(video, contagem, flash);
    const titulo = el("p", "camera-titulo", "Tirar foto");
    const acoes = el("div", "camera-acoes");
    const cancelar = el("button", "camera-secundario", "Cancelar"); cancelar.type = "button";
    const trocar = el("button", "camera-secundario", "Trocar câmera"); trocar.type = "button"; trocar.hidden = true;
    const temporizador = el("button", "camera-secundario", "3 s: desligado"); temporizador.type = "button";
    temporizador.setAttribute("aria-pressed", "false");
    const disparar = el("button", "camera-disparar"); disparar.type = "button";
    disparar.setAttribute("aria-label", "Tirar a foto");
    acoes.append(cancelar, temporizador, disparar, trocar);
    dialogo.append(titulo, palco, erro, acoes);
    document.body.append(dialogo);

    let stream = null, usandoFrente = frente, esperar = false, contando = false;
    const parar = () => { if (stream) stream.getTracks().forEach((t) => t.stop()); stream = null; };

    async function ligar() {
      parar();
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: usandoFrente ? "user" : "environment", width: { ideal: 1280 }, height: { ideal: 1280 } },
          audio: false,
        });
        video.srcObject = stream;
        video.classList.toggle("espelhado", usandoFrente);
        erro.hidden = true; disparar.disabled = false;
        const cameras = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput");
        trocar.hidden = cameras.length < 2;
      } catch (e) {
        disparar.disabled = true;
        erro.hidden = false;
        erro.textContent = e && e.name === "NotAllowedError"
          ? "Permita o uso da câmera no navegador para tirar a foto."
          : "Não encontramos uma câmera disponível neste aparelho.";
      }
    }

    function fotografar() {
      const lado = Math.min(video.videoWidth, video.videoHeight) || 720;
      const canvas = el("canvas"); canvas.width = lado; canvas.height = lado;
      const ctx = canvas.getContext("2d");
      const sx = (video.videoWidth - lado) / 2, sy = (video.videoHeight - lado) / 2;
      if (usandoFrente) { ctx.translate(lado, 0); ctx.scale(-1, 1); } // a foto sai como no espelho da prévia
      ctx.drawImage(video, sx, sy, lado, lado, 0, 0, lado, lado);
      return new Promise((r) => canvas.toBlob((blob) => r(blob), "image/jpeg", 0.9));
    }

    return new Promise((resolver) => {
      const fechar = (arquivo) => { parar(); dialogo.close(); dialogo.remove(); resolver(arquivo); };
      cancelar.onclick = () => fechar(null);
      dialogo.addEventListener("cancel", (e) => { e.preventDefault(); fechar(null); });
      trocar.onclick = () => { usandoFrente = !usandoFrente; ligar(); };
      temporizador.onclick = () => {
        esperar = !esperar;
        temporizador.textContent = esperar ? "3 s: ligado" : "3 s: desligado";
        temporizador.setAttribute("aria-pressed", String(esperar));
      };
      disparar.onclick = async () => {
        if (contando || !stream) return;
        contando = true; disparar.disabled = true;
        if (esperar) {
          for (const n of [3, 2, 1]) { contagem.textContent = String(n); contagem.classList.add("ativa"); await new Promise((r) => setTimeout(r, 900)); }
          contagem.textContent = ""; contagem.classList.remove("ativa");
        }
        flash.classList.remove("ativo"); void flash.offsetWidth; flash.classList.add("ativo");
        const blob = await fotografar();
        contando = false;
        if (!blob) { disparar.disabled = false; return; }
        fechar(new File([blob], `foto-${Date.now()}.jpg`, { type: "image/jpeg" }));
      };
      dialogo.showModal();
      ligar();
    });
  }

  window.SpectraCamera = { capturar, disponivel: podeUsar };
})();

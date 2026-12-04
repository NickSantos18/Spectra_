/* Página de administração. Dados de pessoas e publicações entram só como texto. */
(() => {
  const $ = (id) => document.getElementById(id);
  const raiz = document.documentElement;
  const cor = (nome) => getComputedStyle(raiz).getPropertyValue(`--${nome}`).trim();
  const FONTE = { family: '"JetBrains Mono", ui-monospace, monospace', size: 10 };

  function no(tag, texto, classe) {
    const n = document.createElement(tag);
    if (texto !== undefined && texto !== null) n.textContent = String(texto);
    if (classe) n.className = classe;
    return n;
  }
  function botao(texto, atributo, valor, nomeIcone) {
    const b = no("button");
    b.type = "button";
    b.setAttribute(atributo, valor);
    if (nomeIcone) b.append(icone(nomeIcone));
    b.append(document.createTextNode(texto));
    return b;
  }
  /* Ícones: <i data-lucide> vira SVG quando icones() roda (depois de cada lista). */
  function icone(nome) {
    const i = document.createElement("i");
    i.dataset.lucide = nome;
    i.setAttribute("aria-hidden", "true");
    return i;
  }
  const icones = () => { try { window.lucide?.createIcons(); } catch { /* sem ícones, o texto basta */ } };
  function comIcone(nomeIcone, texto, classe) {
    const s = no("span", undefined, classe);
    s.append(icone(nomeIcone), document.createTextNode(texto));
    return s;
  }
  function avatarConta(nome, foto) {
    const av = no("span", undefined, "adm-avatar");
    if (foto) { const img = no("img"); img.src = foto; img.alt = ""; img.loading = "lazy"; av.append(img); }
    else av.textContent = (nome || "?").trim().charAt(0).toUpperCase();
    return av;
  }
  function haQuanto(iso) {
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 60) return "agora mesmo";
    if (s < 3600) return `há ${Math.floor(s / 60)} min`;
    if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
    if (s < 7 * 86400) { const d = Math.floor(s / 86400); return `há ${d} dia${d > 1 ? "s" : ""}`; }
    return new Date(iso).toLocaleDateString("pt-BR");
  }
  async function api(url, method = "GET", dados) {
    const r = await fetch(url, {
      method,
      headers: dados ? { "Content-Type": "application/json" } : {},
      body: dados ? JSON.stringify(dados) : undefined,
    });
    let d;
    try { d = await r.json(); } catch { throw Error("O servidor não respondeu. Tente novamente."); }
    if (!r.ok) throw Error(typeof d.erro === "string" ? d.erro : "Não foi possível concluir a ação.");
    return d;
  }
  function avisar(texto, erro = false) {
    $("adm-aviso").textContent = texto;
    $("adm-aviso").dataset.erro = String(erro);
  }
  const executar = (fn) => async (evento) => {
    if (evento) evento.preventDefault();
    try { await fn(evento); } catch (e) { avisar(e.message, true); }
  };
  const quando = (iso) => new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
  const diaCurto = (iso) => { const [, m, d] = iso.split("-"); return `${d}/${m}`; };

  /* ── abas */
  const carregadores = { visao: visaoGeral, usuarios, blog: publicacoes, admins: administradores, registro };
  function abrirAba(nome) {
    document.querySelectorAll("[data-aba]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.aba === nome)));
    document.querySelectorAll("[data-painel]").forEach((p) => { p.hidden = p.dataset.painel !== nome; });
    avisar("");
    executar(carregadores[nome])();
  }
  document.querySelectorAll("[data-aba]").forEach((b) => b.addEventListener("click", () => abrirAba(b.dataset.aba)));

  /* ── visão geral */
  function cartao(rotulo, valor, detalhe, classeDetalhe) {
    const c = no("div", undefined, "adm-kpi");
    c.dataset.kpi = "";
    c.append(no("span", rotulo, "adm-kpi-rotulo"), no("strong", valor, "adm-kpi-valor"), no("span", detalhe, "adm-kpi-sub " + (classeDetalhe || "")));
    return c;
  }
  const graficos = {};
  let estatisticas = null;
  let periodo = 30;
  const semAnimacao = () => document.hidden || raiz.dataset.movimento === "off" || (!raiz.dataset.movimento && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const guia = {
    id: "admGuia",
    afterDatasetsDraw(chart) {
      const ativo = chart.tooltip?.getActiveElements()[0];
      if (!ativo) return;
      const { ctx, chartArea } = chart;
      ctx.save(); ctx.beginPath(); ctx.setLineDash([4, 4]);
      ctx.strokeStyle = cor("texto-3"); ctx.lineWidth = 1;
      ctx.moveTo(ativo.element.x, chartArea.top); ctx.lineTo(ativo.element.x, chartArea.bottom);
      ctx.stroke(); ctx.restore();
    },
  };
  const pluginsGrafico = () => ({
    legend: { display: true, position: "bottom", align: "start", labels: { color: cor("texto-2"), font: FONTE, usePointStyle: true, pointStyle: "circle", boxWidth: 7, boxHeight: 7, padding: 22 }, onHover(event) { event.native.target.style.cursor = "pointer"; }, onLeave(event) { event.native.target.style.cursor = "default"; } },
    tooltip: { backgroundColor: cor("base-3"), titleColor: cor("texto"), bodyColor: cor("texto-2"), borderColor: cor("linha-forte"), borderWidth: 1, padding: 14, cornerRadius: 4, displayColors: true, usePointStyle: true, callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(ctx.parsed.y)}` } },
  });
  function degradê(contexto) {
    const { ctx, chartArea } = contexto.chart;
    if (!chartArea) return "transparent";
    const gradiente = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
    gradiente.addColorStop(0, `rgb(${cor("primaria-rgb")} / .3)`);
    gradiente.addColorStop(1, `rgb(${cor("primaria-rgb")} / .01)`);
    return gradiente;
  }
  function desenhar(id, config) {
    if (!window.Chart) return;
    const ocultos = graficos[id]?.data.datasets.map((_, i) => !graficos[id].isDatasetVisible(i));
    graficos[id]?.destroy();
    config.plugins = [guia];
    graficos[id] = new Chart($(id), config);
    ocultos?.forEach((oculto, i) => graficos[id].setDatasetVisibility(i, !oculto));
    if (ocultos) graficos[id].update("none");
  }
  const eixos = (empilhado) => ({
    x: { stacked: empilhado, grid: { display: false }, border: { display: false },
         ticks: { color: cor("texto-3"), font: FONTE, maxRotation: 0, autoSkip: true, maxTicksLimit: empilhado ? 12 : 8 } },
    y: { stacked: empilhado, beginAtZero: true, border: { display: false }, grid: { color: cor("linha"), drawTicks: false },
         ticks: { color: cor("texto-3"), font: FONTE, precision: 0, maxTicksLimit: 5, padding: 8 } },
  });
  async function visaoGeral() {
    const d = await api("/api/admin/estatisticas");
    estatisticas = d;
    const v = d.variacao_pct;
    const variacao = v === null ? "sem acessos ontem para comparar" : `${v > 0 ? "+" : ""}${v}% em relação a ontem`;
    $("adm-kpis").replaceChildren(
      cartao("Acessos hoje", d.hoje.acessos, variacao, v > 0 ? "sobe" : v < 0 ? "desce" : ""),
      cartao("Pessoas diferentes", d.hoje.pessoas, `${d.hoje.logadas} logadas · ${d.hoje.visitantes} visitantes`),
      cartao("Contas novas", d.contas_novas_hoje, `total: ${d.total_contas} contas`),
      cartao("Curtidas e comentários", d.interacoes_hoje, "hoje, em todas as publicações"),
    );
    renderizarGraficos();
  }
  function renderizarGraficos() {
    if (!estatisticas) return;
    const d = estatisticas;
    const dias = d.por_dia.slice(-periodo);
    const semMovimento = semAnimacao();
    $("adm-resumo-dias").textContent = `${dias.reduce((s, x) => s + x.acessos, 0).toLocaleString("pt-BR")} acessos nos últimos ${periodo} dias · ${d.total_contas.toLocaleString("pt-BR")} contas na comunidade`;
    desenhar("g-dias", {
      type: "line",
      data: {
        labels: dias.map((x) => diaCurto(x.dia)),
        datasets: [
          { label: "Acessos", data: dias.map((x) => x.acessos), borderColor: cor("primaria-clara"), backgroundColor: degradê, fill: true,
            borderWidth: 3, pointRadius: 0, pointHoverRadius: 6, pointHoverBackgroundColor: cor("primaria-clara"), pointHitRadius: 18, cubicInterpolationMode: "monotone", yAxisID: "y" },
          { label: "Total de contas", data: dias.map((x) => x.contas), borderColor: cor("terciaria"), backgroundColor: cor("terciaria"),
            borderWidth: 2, borderDash: [5, 4], pointRadius: 0, pointHitRadius: 10, stepped: true, yAxisID: "contas" },
        ],
      },
      options: {
        maintainAspectRatio: false, animation: semMovimento ? false : { duration: 850, easing: "easeOutQuart" },
        interaction: { mode: "index", intersect: false },
        scales: { ...eixos(false), contas: { position: "right", beginAtZero: true, border: { display: false }, grid: { display: false },
                  ticks: { color: cor("texto-3"), font: FONTE, precision: 0, maxTicksLimit: 5 } } },
        plugins: pluginsGrafico(),
      },
    });
    $("g-dias").setAttribute("aria-label", `Últimos ${periodo} dias: ${dias.reduce((s, x) => s + x.acessos, 0)} acessos; ${d.total_contas} contas no total.`);
    desenhar("g-horas", {
      type: "bar",
      data: {
        labels: d.por_hora.map((x) => `${x.hora}h`),
        datasets: [
          { label: "Logados", data: d.por_hora.map((x) => x.logados), backgroundColor: cor("primaria-clara"), borderRadius: 4, maxBarThickness: 24, hoverBackgroundColor: cor("terciaria") },
          { label: "Visitantes", data: d.por_hora.map((x) => x.visitantes), backgroundColor: `rgb(${cor("primaria-rgb")} / .3)`, borderRadius: 4, maxBarThickness: 24, hoverBackgroundColor: cor("primaria-clara") },
        ],
      },
      options: { maintainAspectRatio: false, animation: semMovimento ? false : { duration: 800, easing: "easeOutQuart" },
                 interaction: { mode: "index", intersect: false }, scales: eixos(true), plugins: pluginsGrafico() },
    });
    $("pico").textContent = d.pico_hora === null ? "ainda sem acessos nos últimos 7 dias" : `pico às ${d.pico_hora}h`;
  }
  document.querySelectorAll("[data-periodo]").forEach((b) => b.addEventListener("click", () => {
    periodo = Number(b.dataset.periodo);
    document.querySelectorAll("[data-periodo]").forEach((item) => item.setAttribute("aria-pressed", String(item === b)));
    renderizarGraficos();
  }));
  window.addEventListener("spectra:tema", renderizarGraficos);
  window.addEventListener("spectra:movimento", renderizarGraficos);
  document.addEventListener("visibilitychange", () => {
    raiz.toggleAttribute("data-admin-pausado", document.hidden);
    if (document.hidden) Object.values(graficos).forEach((g) => g.stop());
  });

  /* ── blog e avisos */
  let editando = null;
  function modoEdicao(p) {
    editando = p ? p.id : null;
    const enviar = $("form-publicar").querySelector("[type=submit]");
    enviar.querySelector("span").textContent = p ? "Salvar edição" : "Publicar";
    document.querySelectorAll("#form-publicar [name=tipo]").forEach((r) => { r.disabled = !!p; if (p) r.checked = r.value === p.tipo; });
    $("pub-capa").disabled = !!p;
    $("pub-camera").disabled = !!p;
    if (p) limparCapa();
    $("pub-titulo").value = p ? p.titulo : "";
    $("pub-texto").value = p ? p.texto : "";
    if (p) $("pub-titulo").focus();
  }
  let capaCapturada = null;
  function mostrarCapa() {
    const arquivo = capaCapturada || $("pub-capa").files[0];
    $("pub-capa-nome").textContent = arquivo ? (capaCapturada ? "Foto tirada agora" : arquivo.name) : "Nenhuma capa escolhida";
    $("pub-capa-limpar").hidden = !arquivo;
  }
  function limparCapa() { capaCapturada = null; $("pub-capa").value = ""; mostrarCapa(); }
  $("pub-capa").addEventListener("change", () => { capaCapturada = null; mostrarCapa(); });
  $("pub-capa-limpar").addEventListener("click", limparCapa);
  $("pub-camera").addEventListener("click", executar(async () => {
    if (!window.SpectraCamera) throw Error("A câmera não está disponível neste navegador.");
    const arquivo = await window.SpectraCamera.capturar({ frente: false });
    if (!arquivo) return;
    capaCapturada = arquivo;
    $("pub-capa").value = "";
    mostrarCapa();
  }));
  async function enviarCapa() {
    const arquivo = capaCapturada || $("pub-capa").files[0];
    if (!arquivo) return [];
    // Os mesmos tipos e limites que o servidor aplica em /api/midias: a checagem
    // aqui é só para avisar antes do envio, não substitui a validação de lá.
    const imagens = ["image/png", "image/jpeg", "image/webp"];
    const videos = ["video/mp4", "video/webm"];
    if (![...imagens, ...videos].includes(arquivo.type))
      throw Error("Use PNG, JPEG ou WebP para imagem, ou MP4 ou WebM para vídeo.");
    const limiteMB = videos.includes(arquivo.type) ? 40 : 10;
    if (arquivo.size > limiteMB * 1024 * 1024)
      throw Error(`A capa pode ter no máximo ${limiteMB} MB.`);
    const r = await fetch("/api/midias", { method: "POST", headers: { "Content-Type": arquivo.type }, body: arquivo });
    const d = await r.json();
    if (!r.ok) throw Error(d.erro || "Não foi possível enviar a capa.");
    return [d.id];
  }
  $("form-publicar").addEventListener("submit", executar(async () => {
    const enviar = $("form-publicar").querySelector("[type=submit]");
    enviar.disabled = true;
    try {
      const corpo = { titulo: $("pub-titulo").value, texto: $("pub-texto").value };
      if (editando) {
        await api(`/api/publicacoes/${encodeURIComponent(editando)}`, "PUT", corpo);
        avisar("Publicação atualizada.");
      } else {
        const tipo = document.querySelector("#form-publicar [name=tipo]:checked").value;
        await api(`/api/comunidade/${tipo}`, "POST", { ...corpo, midias: await enviarCapa() });
        avisar(tipo === "aviso" ? "Aviso publicado e fixado no topo do site." : "Post publicado no blog.");
      }
      $("form-publicar").reset();
      limparCapa();
      modoEdicao(null);
      await publicacoes();
    } finally { enviar.disabled = false; }
  }));
  async function publicacoes() {
    const lista = await api("/api/admin/publicacoes");
    const alvo = $("adm-publicacoes");
    alvo.replaceChildren();
    if (!lista.length) alvo.append(no("li", "Nada publicado ainda.", "adm-vazio"));
    for (const p of lista) {
      const aviso = p.tipo === "aviso";
      const item = no("li", undefined, "adm-item adm-item-" + p.tipo);
      item.dataset.pub = p.id;
      item.dataset.fixado = String(p.fixado);
      const marca = no("span", undefined, "adm-item-icone");
      marca.append(icone(aviso ? "megaphone" : "newspaper"));
      const info = no("div", undefined, "adm-item-info");
      const selos = no("div", undefined, "adm-selos");
      selos.append(comIcone(aviso ? "megaphone" : "newspaper", aviso ? "Aviso" : "Blog", "adm-tag adm-tag-" + p.tipo));
      if (p.fixado) selos.append(comIcone("pin", "Fixado", "adm-tag adm-tag-fixado"));
      const meta = no("div", undefined, "adm-meta");
      meta.append(comIcone("heart", String(p.curtidas)), comIcone("message-circle", `${p.respostas} comentário(s)`),
        comIcone("user-round", p.autor_nome), comIcone("clock", quando(p.criado_em)));
      info.append(selos, no("strong", p.titulo), meta);
      const acoes = no("div", undefined, "adm-acoes");
      const editar = botao("Editar", "data-editar", p.id, "pencil");
      editar.onclick = () => modoEdicao(p);
      const fixar = botao(p.fixado ? "Desafixar" : "Fixar", "data-fixar", p.id, p.fixado ? "pin-off" : "pin");
      fixar.onclick = executar(async () => {
        await api(`/api/publicacoes/${encodeURIComponent(p.id)}/fixar`, "POST", { fixado: !p.fixado });
        await publicacoes();
      });
      const excluir = botao("Excluir", "data-excluir", p.id, "trash-2");
      excluir.className = "adm-perigo";
      excluir.onclick = executar(async () => {
        if (!confirm(`Excluir "${p.titulo}" com curtidas e comentários?`)) return;
        await api(`/api/publicacoes/${encodeURIComponent(p.id)}`, "DELETE");
        await publicacoes();
      });
      acoes.append(editar, fixar, excluir);
      item.append(marca, info, acoes);
      alvo.append(item);
    }
    icones();
  }

  /* ── usuários: quem entrou no Spectra (e-mail só para o master) */
  let contasCarregadas = [];
  function linhaUsuario(c) {
    const item = no("li", undefined, "adm-item adm-usuario");
    item.dataset.nome = c.nome.toLowerCase();
    const info = no("div", undefined, "adm-item-info");
    const topo = no("div", undefined, "adm-selos");
    topo.append(no("strong", c.nome));
    if (c.papel !== "membro") topo.append(comIcone(c.papel === "master" ? "crown" : "shield-check", c.papel === "master" ? "Master" : "Admin", "adm-tag adm-tag-" + c.papel));
    if (c.google) topo.append(comIcone("globe", "Google", "adm-tag"));
    info.append(topo);
    if (c.email) info.append(comIcone(c.email_verificado ? "mail-check" : "mail", c.email + (c.email_verificado ? "" : " (não confirmado)"), "adm-email"));
    const meta = no("div", undefined, "adm-meta");
    if (c.ultimo_acesso) {
      const entrou = comIcone("log-in", "Entrou " + haQuanto(c.ultimo_acesso));
      entrou.title = quando(c.ultimo_acesso);
      if (Date.now() - new Date(c.ultimo_acesso).getTime() < 3600e3) entrou.classList.add("adm-recente");
      meta.append(entrou);
    } else meta.append(comIcone("log-in", "Ainda não entrou"));
    meta.append(comIcone("calendar", "Conta de " + new Date(c.criado_em).toLocaleDateString("pt-BR")));
    info.append(meta);
    const numeros = no("div", undefined, "adm-usu-numeros");
    numeros.append(comIcone("scan-search", `${c.analises} análise${c.analises === 1 ? "" : "s"}`),
      comIcone("file-text", `${c.publicacoes} publicaç${c.publicacoes === 1 ? "ão" : "ões"}`));
    item.append(avatarConta(c.nome, c.foto), info, numeros);
    return item;
  }
  function filtrarUsuarios() {
    const termo = $("usu-filtro").value.trim().toLowerCase();
    const visiveis = contasCarregadas.filter((c) => !termo || c.nome.toLowerCase().includes(termo));
    $("lista-usuarios").replaceChildren(...(visiveis.length ? visiveis.map(linhaUsuario) : [no("li", "Nenhuma conta com esse nome.", "adm-vazio")]));
    icones();
  }
  async function usuarios() {
    const d = await api("/api/admin/usuarios");
    contasCarregadas = d.usuarios;
    $("usu-kpis").replaceChildren(
      cartao("Contas", d.total, `${d.logaram} já entraram no Spectra`),
      cartao("Entraram hoje", d.ultimas_24h, "nas últimas 24 horas"),
      cartao("Ativos na semana", d.ultimos_7_dias, "entraram nos últimos 7 dias"),
    );
    $("usu-nota").textContent = d.mostra_email
      ? "Ordem: quem entrou por último aparece primeiro. Como master, você vê os e-mails."
      : "Ordem: quem entrou por último aparece primeiro. Os e-mails ficam visíveis só para o admin master.";
    filtrarUsuarios();
  }
  $("usu-filtro").addEventListener("input", filtrarUsuarios);

  /* ── administradores (só master) */
  function linhaConta(c, acao) {
    const item = no("li", undefined, "adm-item");
    const info = no("div", undefined, "adm-item-info");
    info.append(no("strong", c.nome), no("small", `${c.email} · ${c.email_verificado ? "e-mail confirmado" : "e-mail não confirmado"}`));
    const papel = comIcone(c.papel === "master" ? "crown" : c.papel === "admin" ? "shield-check" : "user-round", c.papel, "adm-tag adm-tag-" + c.papel);
    item.append(avatarConta(c.nome, c.foto), info, papel);
    if (acao) item.append(acao);
    return item;
  }
  async function administradores() {
    const lista = await api("/api/admin/admins");
    $("lista-admins").replaceChildren(...lista.map((c) => {
      if (c.papel !== "admin") return linhaConta(c);
      const tirar = botao("Tirar admin", "data-rebaixar", c.id, "user-minus");
      tirar.className = "adm-perigo";
      tirar.onclick = executar(async () => {
        if (!confirm(`Tirar ${c.nome} da administração?`)) return;
        await api(`/api/admin/admins/${encodeURIComponent(c.id)}`, "DELETE");
        avisar(`${c.nome} voltou a ser membro.`);
        await administradores();
      });
      return linhaConta(c, tirar);
    }));
    icones();
  }
  $("form-busca").addEventListener("submit", executar(async () => {
    const lista = await api("/api/admin/contas?busca=" + encodeURIComponent($("busca-conta").value));
    const alvo = $("resultado-contas");
    alvo.replaceChildren();
    if (!lista.length) alvo.append(no("li", "Nenhuma conta encontrada.", "adm-vazio"));
    for (const c of lista) {
      let acao;
      if (c.papel === "membro") {
        acao = botao("Promover a admin", "data-promover", c.id, "user-plus");
        acao.onclick = executar(async () => {
          await api(`/api/admin/admins/${encodeURIComponent(c.id)}`, "POST");
          avisar(`${c.nome} agora é admin.`);
          alvo.replaceChildren();
          await administradores();
        });
      }
      alvo.append(linhaConta(c, acao));
    }
    icones();
  }));

  /* ── registro de ações */
  const FRASES = {
    promover: (a, b) => `${a} promoveu ${b} a admin`,
    rebaixar: (a, b) => `${a} tirou ${b} da administração`,
    tornar_master: (a, b) => `${a} tornou ${b} admin master`,
    remover_master: (a, b) => `${a} removeu ${b} do papel de master`,
    publicar_blog: (a, b) => `${a} publicou no blog: ${b}`,
    publicar_aviso: (a, b) => `${a} publicou um aviso: ${b}`,
    editar: (a, b) => `${a} editou: ${b}`,
    fixar: (a, b) => `${a} fixou: ${b}`,
    desafixar: (a, b) => `${a} desafixou: ${b}`,
    excluir: (a) => `${a} excluiu uma publicação`,
  };
  const ICONES_ACAO = {
    promover: "user-plus", rebaixar: "user-minus", tornar_master: "crown", remover_master: "shield-off",
    publicar_blog: "newspaper", publicar_aviso: "megaphone", editar: "pencil", fixar: "pin", desafixar: "pin-off", excluir: "trash-2",
  };
  async function registro() {
    const lista = await api("/api/admin/registro");
    const alvo = $("lista-registro");
    alvo.replaceChildren();
    if (!lista.length) alvo.append(no("li", "Nenhuma ação registrada ainda.", "adm-vazio"));
    for (const r of lista) {
      const frase = (FRASES[r.acao] || ((a) => `${a}: ${r.acao}`))(r.autor_nome, r.alvo_nome);
      const item = no("li", undefined, "adm-item adm-registro");
      const tempo = no("time", quando(r.criado_em));
      tempo.dateTime = r.criado_em;
      const marca = no("span", undefined, "adm-item-icone adm-item-icone-pequeno");
      marca.append(icone(ICONES_ACAO[r.acao] || "activity"));
      item.append(marca, no("span", frase, "adm-registro-frase"), tempo);
      alvo.append(item);
    }
    icones();
  }

  /* ── início */
  icones();
  executar(async () => {
    const eu = await (window.spectraCarregarPerfil ? window.spectraCarregarPerfil() : api("/api/perfil"));
    $("adm-papel").replaceChildren(icone(eu.master ? "crown" : "shield-check"), document.createTextNode(eu.master ? "Admin master" : "Admin"));
    icones();
    document.querySelector("[data-aba=admins]").hidden = !eu.master;
    await visaoGeral();
  })();
})();

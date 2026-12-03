/* Spectra — Laudo de Link.
 *
 * Consome só a própria API. Todo texto vindo do servidor entra por textContent:
 * a tela exibe strings escritas por golpistas (URLs, nomes de certificado) e
 * não pode virar vetor de XSS para quem a usa.
 */

const $ = (id) => document.getElementById(id);

/** Valor atual de um token de tokens.css (muda com o tema). */
function token(nome) {
  return getComputedStyle(document.documentElement).getPropertyValue(`--${nome}`).trim();
}

/* ══════════════════════════════════════════════════ o polígrafo
 *
 * O elemento-assinatura da tela. Não é um gráfico decorativo: o traço é
 * derivado dos caracteres da própria URL analisada — o mesmo link sempre
 * desenha a mesma onda, como uma assinatura. O nível de risco muda o
 * comportamento do instrumento: seguro respira devagar, malicioso rasga.
 */

function semente(texto) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i += 1) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function gerador(estado) {
  return () => {
    estado = (Math.imul(estado, 1664525) + 1013904223) >>> 0;
    return estado / 4294967296;
  };
}

const movimentoParado = () => window.spectraMovimentoLigado
  ? !window.spectraMovimentoLigado()
  : window.matchMedia("(prefers-reduced-motion: reduce)").matches;

class Poligrafo {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.tensao = 0;
    this.cor = token("texto-3");
    this.corMarcas = `rgb(${token("texto-rgb")} / .07)`;
    this.harmonicas = this.montarHarmonicas("spectra");
    this.t = 0;
    this.calmo = movimentoParado();
    this.quadro = this.quadro.bind(this);
    this.pedidoQuadro = 0;

    this.redimensionar = this.redimensionar.bind(this);
    window.addEventListener("resize", this.redimensionar, { passive: true });
    this.redimensionar();

    window.addEventListener("spectra:movimento", () => {
      this.calmo = movimentoParado();
      cancelAnimationFrame(this.pedidoQuadro);
      this.pedidoQuadro = 0;
      if (this.calmo) this.desenhar();
      else this.pedidoQuadro = requestAnimationFrame(this.quadro);
    });
    if (!this.calmo) this.pedidoQuadro = requestAnimationFrame(this.quadro);
  }

  montarHarmonicas(texto) {
    const aleatorio = gerador(semente(texto));
    return Array.from({ length: 5 }, (_, i) => ({
      freq: 0.7 + aleatorio() * (1.6 + i * 1.5),
      fase: aleatorio() * Math.PI * 2,
      amp: (1 - i / 6) * (0.45 + aleatorio() * 0.55),
      vel: 0.18 + aleatorio() * 0.5,
    }));
  }

  configurar({ url, tensao, cor }) {
    if (url) this.harmonicas = this.montarHarmonicas(url);
    this.tensao = tensao;
    this.cor = cor;
    this.corMarcas = `rgb(${token("texto-rgb")} / .07)`;
    if (this.calmo) this.desenhar();
  }

  redimensionar() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { width, height } = this.canvas.getBoundingClientRect();
    this.l = Math.max(width, 1);
    this.a = Math.max(height, 1);
    this.canvas.width = this.l * dpr;
    this.canvas.height = this.a * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.calmo) this.desenhar();
  }

  quadro() {
    this.t += 0.0125;
    this.desenhar();
    this.pedidoQuadro = requestAnimationFrame(this.quadro);
  }

  /** Papel milimetrado do instrumento: marcas verticais discretas. */
  marcasDeFundo(ctx) {
    ctx.strokeStyle = this.corMarcas;
    ctx.lineWidth = 1;
    for (let x = 0; x < this.l; x += 46) {
      const alto = x % 230 < 46 ? 13 : 6;
      ctx.beginPath();
      ctx.moveTo(Math.round(x) + 0.5, this.a - 20 - alto);
      ctx.lineTo(Math.round(x) + 0.5, this.a - 20);
      ctx.stroke();
    }
  }

  desenhar() {
    const ctx = this.ctx;
    const tensao = this.tensao;
    // Em tela estreita a manchete ocupa quase tudo: o traço desce para o rodapé
    // do bloco e perde peso, para nunca disputar legibilidade com o texto.
    const estreito = this.l < 760;
    const meio = this.a * (estreito ? 0.82 : 0.62);
    ctx.clearRect(0, 0, this.l, this.a);
    this.marcasDeFundo(ctx);

    // O traço some sob a manchete (à esquerda) e ganha corpo à direita.
    const fade = ctx.createLinearGradient(0, 0, this.l, 0);
    const forte = estreito ? "99" : "ff";
    const medio = estreito ? "66" : "cc";
    fade.addColorStop(0, "transparent");
    fade.addColorStop(0.42, this.cor + "26");
    fade.addColorStop(0.72, this.cor + medio);
    fade.addColorStop(1, this.cor + forte);
    ctx.strokeStyle = fade;
    ctx.lineWidth = 1.5 + tensao * 1.2;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    const base = this.a * (0.06 + tensao * 0.05);
    const passo = 3;
    const aleatorio = gerador(semente(String(Math.floor(this.t * 6))));

    // Fatias horizontais deslocadas: o "atrito" visual do estado malicioso.
    const fatias = tensao > 0.55 ? Math.floor(1 + tensao * 3) : 0;
    const cortes = [];
    for (let i = 0; i < fatias; i += 1) {
      const inicio = aleatorio() * this.l;
      cortes.push({
        de: inicio,
        ate: inicio + 40 + aleatorio() * 150,
        desloca: (aleatorio() - 0.5) * 46 * tensao,
      });
    }

    ctx.beginPath();
    for (let x = 0; x <= this.l; x += passo) {
      const u = x / this.l;
      let y = meio;

      for (const h of this.harmonicas) {
        y += Math.sin(u * Math.PI * 2 * h.freq + h.fase + this.t * h.vel) * base * h.amp;
      }

      if (tensao > 0.15) {
        // Ruído de alta frequência — quanto mais risco, mais a agulha treme.
        y += Math.sin(u * 240 + this.t * 9) * base * tensao * 0.3;
        y += (aleatorio() - 0.5) * base * tensao * 0.75;
      }

      if (tensao > 0.5) {
        // Picos: a agulha bate no fim de escala em pontos fixos da onda.
        const pico = Math.pow(Math.max(0, Math.sin(u * Math.PI * 2 * 3.5 + this.t * 0.6)), 26);
        y -= pico * base * 3.4 * tensao;
      }

      let px = x;
      for (const corte of cortes) {
        if (x >= corte.de && x <= corte.ate) px += corte.desloca;
      }

      if (x === 0) ctx.moveTo(px, y);
      else ctx.lineTo(px, y);
    }
    ctx.stroke();
  }
}

/* ══════════════════════════════════════════════════ apresentação */

const SENTENCA = {
  seguro: ["Nenhum sinal", "detectado nas verificações realizadas"],
  baixo: ["Risco baixo", "nos sinais disponíveis"],
  atencao: ["Atenção:", "sinais que precisam ser conferidos"],
  alto: ["Risco alto:", "não informe seus dados"],
  critico: ["Sinais críticos:", "evite este endereço"],
};

const ETIQUETA = {
  seguro: "laudo concluído · sem apontamentos",
  baixo: "laudo concluído · apontamentos leves",
  atencao: "laudo concluído · com ressalvas",
  alto: "laudo concluído · desaconselhado",
  critico: "laudo concluído · não abra",
};

const PASTILHA = {
  seguro: "sem sinais detectados",
  baixo: "risco baixo",
  atencao: "com ressalvas",
  alto: "desaconselhado",
  critico: "não abra",
};

const TENSAO = { seguro: 0.05, baixo: 0.2, atencao: 0.5, alto: 0.75, critico: 1 };

const ICONE_NIVEL = {
  seguro: "shield-check",
  baixo: "shield-check",
  atencao: "shield-alert",
  alto: "shield-x",
  critico: "octagon-alert",
};

// Mesmos cinco níveis e cores usados no histórico e na visão geral.
const CLASSIFICACAO_NIVEL = {
  seguro: "Sem sinais", baixo: "Baixo", atencao: "Atenção", alto: "Alto", critico: "Crítico",
};
function verificacaoLimitada(r) {
  return r.verificacao?.limitada ?? !(r.reputacao || []).some(p=>p.status==='limpo'||p.status==='malicioso');
}

/** Reprocessa os ícones lucide inseridos dinamicamente (veredito, checklist). */
function atualizarIcones() {
  if (window.lucide && typeof window.lucide.createIcons === "function") {
    window.lucide.createIcons();
  }
}

const NOME_PROVEDOR = {
  google_safe_browsing: "Google Safe Browsing",
  virustotal: "VirusTotal",
  phishtank: "PhishTank",
  urlhaus: "URLhaus",
};

const ORDEM_GRAU = ["critica", "alta", "media", "baixa", "info"];

function elemento(tag, classe, texto) {
  const el = document.createElement(tag);
  if (classe) el.className = classe;
  if (texto !== undefined && texto !== null) el.textContent = String(texto);
  return el;
}

/** Marca um valor como alerta. A cor é o sinal visível, o triângulo do CSS é a
 *  forma, e este rótulo oculto é o que o leitor de tela ouve — nenhum dos três
 *  sozinho carrega a informação. */
function marcarAlerta(el, ativo, rotulo = "sinal de alerta") {
  el.classList.toggle("alerta", ativo);
  const antigo = el.querySelector(".oculto");
  if (antigo) antigo.remove();
  if (ativo) el.append(elemento("span", "oculto", ` — ${rotulo}`));
}

/** Acende as fontes (abaixo da busca) a partir do que a análise de fato consultou. */
function marcarFonte(chave, estado, descricao) {
  const li = document.querySelector(`.fonte[data-fonte="${chave}"]`);
  if (!li) return;
  li.dataset.estado = estado;
  const antigo = li.querySelector(".oculto");
  if (antigo) antigo.remove();
  li.append(elemento("span", "oculto", ` — ${descricao}`));
}

function corDoSinal() {
  return getComputedStyle(document.body).getPropertyValue("--sinal").trim() || token("texto-3");
}

function encurtar(texto, limite = 46) {
  const s = String(texto || "");
  return s.length > limite ? `${s.slice(0, limite - 1)}…` : s;
}

/** "31 anos", "8 meses", "2 dias" — a unidade que a pessoa usa para pensar. */
function idadeLegivel(dias) {
  if (dias === null || dias === undefined) return null;
  if (dias < 45) return `${dias} dia${dias === 1 ? "" : "s"}`;
  if (dias < 730) return `${Math.round(dias / 30)} meses`;
  return `${Math.floor(dias / 365)} anos`;
}

/* ── parecer em linguagem natural, montado só com o que foi de fato apurado */

function montarParecer(r) {
  const frases = [];
  const consultas = [
    r.tls ? "certificado" : null,
    r.registro ? "registro do domínio" : null,
    r.hospedagem ? "rede do servidor" : null,
    (r.reputacao || []).some((p) => p.status === "limpo" || p.status === "malicioso")
      ? "listas públicas de ameaça"
      : null,
  ].filter(Boolean);

  const n = r.achados.length;
  frases.push(
    consultas.length
      ? `Conferimos ${n} ${n === 1 ? "sinal" : "sinais"} entre a estrutura do endereço, ${consultas.join(", ")}.`
      : `Conferimos ${n} ${n === 1 ? "sinal" : "sinais"} na estrutura do endereço.`
  );

  if (r.registro && r.registro.idade_dias !== null && r.registro.idade_dias !== undefined) {
    const idade = idadeLegivel(r.registro.idade_dias);
    frases.push(
      r.registro.idade_dias <= 90
        ? `O domínio ${r.dominio_registravel} foi criado há ${idade}.`
        : `O domínio ${r.dominio_registravel} existe há ${idade}.`
    );
  }

  if (r.tls) {
    if (r.tls.disponivel && r.tls.cadeia_valida) frases.push("O certificado é válido.");
    else if (r.tls.disponivel) frases.push("O certificado não é confiável.");
    else frases.push("Não houve conexão segura para checar o certificado.");
  }

  const marcados = (r.reputacao || []).filter((p) => p.status === "malicioso");
  const limpos = (r.reputacao || []).filter((p) => p.status === "limpo");
  if (marcados.length) {
    frases.push(`Já foi denunciado em ${marcados.map((p) => NOME_PROVEDOR[p.provedor] || p.provedor).join(" e ")}.`);
  } else if (limpos.length) {
    frases.push(`Nenhuma denúncia em ${limpos.length} lista${limpos.length === 1 ? "" : "s"} pública${limpos.length === 1 ? "" : "s"}.`);
  }
  const h = r.http;
  if (h && h.realizada) {
    const saltos = (h.saltos || []).length - 1;
    if (h.dominio_final && h.dominio_final !== r.dominio_registravel) {
      frases.push(`Abrimos o link num ambiente controlado: ele leva, na verdade, para ${h.dominio_final}${saltos > 0 ? ` depois de ${saltos} redirecionamento${saltos === 1 ? "" : "s"}` : ""}.`);
    } else {
      frases.push(`Abrimos o link num ambiente controlado e lemos ${(h.cookies || []).length} cookie${(h.cookies || []).length === 1 ? "" : "s"}, os cabeçalhos e a página, sem executar nada.`);
    }
    const senha = (h.formularios || []).some((f) => f.campos_senha);
    if (senha) frases.push("A página pede senha.");
  }
  if(verificacaoLimitada(r))frases.push('As fontes de reputação não retornaram um resultado conclusivo. A nota indica os sinais encontrados; não confirma a segurança nem a autorização do conteúdo do site.');

  return frases.join(" ");
}

/* ── seções */

function renderVeredito(r) {
  const limitada=verificacaoLimitada(r),poucosSinais=['seguro','baixo'].includes(r.nivel);
  const [inicio, resto] = limitada&&poucosSinais ? ['Verificação limitada','não confirma segurança'] : SENTENCA[r.nivel] || SENTENCA.atencao;
  $('q-veredito').classList.toggle('verificacao-limitada',limitada&&poucosSinais);
  $('verificacao-cobertura').hidden=!limitada;
  const consultaProtegida=(r.achados || []).some(a=>['segredo_na_url','userinfo_no_host'].includes(a.codigo));
  $('verificacao-cobertura').textContent=limitada
    ? (consultaProtegida
      ? 'Consulta de reputação omitida para proteger dados presentes no endereço.'
      : 'Reputação não confirmada: nenhum provedor retornou resultado conclusivo.')
    : '';
  const visita = r.http;
  $('verificacao-cookies').textContent = !visita
    ? 'Visita controlada não realizada: cookies, cabeçalhos e conteúdo da página não foram inspecionados.'
    : visita.motivo_omissao
      ? visita.motivo_omissao
      : !visita.realizada
        ? `Visita controlada sem resposta (${visita.erro || 'destino inacessível'}). Cookies e conteúdo não foram inspecionados.`
        : '';
  $('verificacao-cookies').hidden = !$('verificacao-cookies').textContent;
  const sentenca = $("sentenca");

  const icone = $("veredito-icone");
  icone.replaceChildren();
  const i = document.createElement("i");
  i.setAttribute("data-lucide", limitada&&poucosSinais?'shield-question':ICONE_NIVEL[r.nivel] || "shield-question");
  icone.append(i);

  // A sentença se monta letra a letra: o veredito chega, não aparece pronto.
  // O trecho em destaque é animado à parte para manter a cor do nível.
  sentenca.replaceChildren();
  sentenca.setAttribute("aria-label", `${inicio} ${resto}`);

  const parteDestaque = elemento("span", "destaque");
  const parteResto = elemento("span", "");
  sentenca.append(parteDestaque, document.createTextNode(" "), parteResto);

  animarPorLetra(parteDestaque, inicio, { atrasoInicial: 0.05, passo: 0.026 });
  animarPorLetra(parteResto, resto, {
    atrasoInicial: 0.05 + inicio.length * 0.026,
    passo: 0.026,
  });
  parteDestaque.removeAttribute("aria-label");
  parteResto.removeAttribute("aria-label");

  $("etiqueta").textContent = ETIQUETA[r.nivel] || "laudo concluído";
  $("parecer").textContent = montarParecer(r);

  $("f-dominio").textContent = r.dominio_registravel || "—";
  $("f-host").textContent = r.host || "—";
  $("f-risco").textContent = `${r.risco}/100`;
  $("ficha").hidden = false;
}

function elo(papel, valor, classe) {
  const li = elemento("li", classe ? `elo ${classe}` : "elo");
  li.append(elemento("span", "elo-papel", papel), elemento("span", "elo-valor", valor));
  return li;
}

function renderCadeia(r) {
  const lista = $("cadeia");
  lista.replaceChildren();

  lista.append(elo("endereço recebido", encurtar(r.url_original, 58)));

  const encurtado = r.achados.some((a) => a.codigo === "encurtador");
  const desviado = r.achados.some((a) => a.codigo === "userinfo_no_host");

  if (desviado) {
    lista.append(elo("aparenta ir para", r.achados.find((a) => a.codigo === "userinfo_no_host").evidencia.antes_do_arroba));
  }

  const saltos = (r.http && r.http.saltos) || [];
  if (saltos.length > 1 || (r.http && r.http.realizada)) {
    // Cadeia observada de verdade na visita controlada.
    saltos.forEach((s, i) => {
      const ultimo = i === saltos.length - 1;
      const papel = i === 0 ? "quem responde" : s.tipo === "http" ? `salto ${i}` : `salto ${i} (${s.tipo})`;
      const estado = s.erro ? ` · ${s.erro}` : s.status ? ` · ${s.status}` : "";
      const classe = s.erro ? "oculto-destino" : ultimo ? "destino" : "";
      lista.append(elo(ultimo && i > 0 ? "destino final" : papel, encurtar(`${s.url}${estado}`, 64), classe));
    });
    return;
  }

  lista.append(elo("quem responde", r.host || "—", encurtado ? "" : "destino"));

  if (encurtado) {
    lista.append(elo("destino final", "oculto pelo encurtador", "oculto-destino"));
  }
}

/* ── visita controlada: cookies, cabeçalhos e página */

const ROTULO_PROBLEMA_COOKIE = {
  sem_secure: "sem Secure",
  enviado_sem_https: "via HTTP",
  sessao_sem_httponly: "sessão sem HttpOnly",
  samesite_none_sem_secure: "SameSite=None",
  dominio_alheio: "outro domínio",
  validade_longa: "dura anos",
  dado_pessoal_no_valor: "dado pessoal",
};

function etiqueta(texto, tipo) {
  return elemento("span", `visita-etiqueta${tipo ? ` ${tipo}` : ""}`, texto);
}

function itemVisita(nome, etiquetas, ruim) {
  const li = elemento("li", `visita-item${ruim ? " ruim" : ""}`);
  li.append(elemento("span", "visita-nome", nome), ...etiquetas);
  return li;
}

function renderVisita(r) {
  const h = r.http;
  const secao = $("q-visita");
  const atalho = document.querySelector('.subnav-item[href="#q-visita"]');
  secao.hidden = !(h && h.realizada);
  if (atalho) atalho.hidden = secao.hidden;
  if (secao.hidden) return;

  // cookies
  const cookies = h.cookies || [];
  const ruins = cookies.filter((c) => c.problemas.length && !(c.problemas.length === 1 && c.problemas[0] === "validade_longa"));
  const cookiesValor = $("cookies-valor");
  cookiesValor.textContent = cookies.length
    ? `${cookies.length} cookie${cookies.length === 1 ? "" : "s"}`
    : "nenhum";
  marcarAlerta(cookiesValor, ruins.length > 0, "cookies com problema");
  $("cookies-apoio").textContent = cookies.length
    ? (ruins.length ? `${ruins.length} com configuração arriscada` : "todos com as proteções básicas")
    : "O site não gravou cookies na primeira visita.";
  const listaCookies = $("cookies-lista");
  listaCookies.replaceChildren();
  for (const c of cookies.slice(0, 20)) {
    const tags = [];
    if (c.parece_sessao) tags.push(etiqueta("sessão"));
    if (c.rastreador) tags.push(etiqueta(c.rastreador));
    if (c.origem && h.host_final && c.origem !== h.host_final) tags.push(etiqueta(`de ${c.origem}`));
    for (const p of c.problemas) tags.push(etiqueta(ROTULO_PROBLEMA_COOKIE[p] || p, "ruim"));
    if (!c.problemas.length) tags.push(etiqueta([c.seguro && "Secure", c.http_only && "HttpOnly", c.same_site].filter(Boolean).join(" · ") || "ok", "ok"));
    listaCookies.append(itemVisita(c.nome, tags, c.problemas.some((p) => p !== "validade_longa")));
  }

  // cabeçalhos
  const cab = h.cabecalhos || {};
  const csp = (cab.csp || "").toLowerCase();
  const itens = [
    ["HSTS", !!cab.hsts], ["CSP", !!cab.csp], ["nosniff", !!cab.nosniff],
    ["Anti-frame", !!cab.anti_frame || csp.includes("frame-ancestors")],
    ["Referrer-Policy", !!cab.referrer], ["Permissions-Policy", !!cab.permissions],
  ];
  const presentes = itens.filter(([, ok]) => ok).length;
  const cabValor = $("cabecalhos-valor");
  cabValor.textContent = `${presentes}/${itens.length}`;
  marcarAlerta(cabValor, presentes <= 2, "poucos cabeçalhos de segurança");
  $("cabecalhos-apoio").textContent = [h.status_final && `HTTP ${h.status_final}`, h.tipo_conteudo, h.servidor].filter(Boolean).join(" · ");
  const listaCab = $("cabecalhos-lista");
  listaCab.replaceChildren();
  for (const [nome, ok] of itens) listaCab.append(itemVisita(nome, [etiqueta(ok ? "presente" : "ausente", ok ? "ok" : "ruim")], false));

  // página
  const forms = h.formularios || [];
  const senha = forms.reduce((n, f) => n + f.campos_senha, 0);
  const sensiveis = [...new Set(forms.flatMap((f) => f.campos_sensiveis))];
  const paginaValor = $("pagina-valor");
  const perigos = [];
  if (h.baixa_arquivo) perigos.push("baixa arquivo");
  if (senha) perigos.push("pede senha");
  if (sensiveis.length) perigos.push("pede dados sensíveis");
  if (h.script_ofuscado) perigos.push("script ofuscado");
  if (h.minerador) perigos.push("minerador");
  paginaValor.textContent = perigos.length ? perigos[0] : forms.length ? `${forms.length} formulário${forms.length === 1 ? "" : "s"}` : "sem formulários";
  // Página de login pedir senha é normal: o alerta só acende com risco de verdade
  // (dados indo para terceiro ou sem criptografia, download, script ofuscado, minerador).
  const formArriscado = forms.some((f) => (f.envia_para_terceiro || f.envio_inseguro) && (f.campos_senha || f.campos_sensiveis.length));
  marcarAlerta(paginaValor, formArriscado || h.baixa_arquivo || h.script_ofuscado || h.minerador, "conteúdo de risco");
  $("pagina-apoio").textContent = h.baixa_arquivo
    ? `Entrega um arquivo (${h.nome_arquivo || h.tipo_conteudo || "desconhecido"}) — não foi baixado.`
    : h.titulo ? `Título: “${h.titulo}”` : "Página sem título.";
  const listaPag = $("pagina-lista");
  listaPag.replaceChildren();
  for (const f of forms.slice(0, 5)) {
    // Pedir senha ou dado sensível só fica vermelho quando o envio é arriscado.
    const arriscado = f.envia_para_terceiro || f.envio_inseguro;
    const tags = [etiqueta(f.metodo.toUpperCase())];
    if (f.campos_senha) tags.push(etiqueta("senha", arriscado ? "ruim" : ""));
    for (const s of f.campos_sensiveis.slice(0, 3)) tags.push(etiqueta(s, arriscado ? "ruim" : ""));
    if (f.envia_para_terceiro) tags.push(etiqueta(`envia p/ ${f.destino_host}`, "ruim"));
    if (f.envio_inseguro) tags.push(etiqueta("sem criptografia", "ruim"));
    if (!arriscado && (f.campos_senha || f.campos_sensiveis.length)) tags.push(etiqueta("envia ao próprio site", "ok"));
    listaPag.append(itemVisita(`formulário → ${encurtar(f.acao, 40)}`, tags, arriscado));
  }
  if (h.scripts_externos.length) listaPag.append(itemVisita("scripts de terceiros", h.scripts_externos.slice(0, 4).map((s) => etiqueta(s)), false));
  if (h.rastreadores.length) listaPag.append(itemVisita("rastreadores", h.rastreadores.slice(0, 5).map((s) => etiqueta(s)), false));
  if (h.iframes_ocultos.length) listaPag.append(itemVisita("iframe oculto", h.iframes_ocultos.slice(0, 3).map((s) => etiqueta(s, "ruim")), true));
  if (h.links_executaveis.length) listaPag.append(itemVisita("oferece executável", h.links_executaveis.slice(0, 3).map((s) => etiqueta(s, "ruim")), true));
  if (h.script_ofuscado) listaPag.append(itemVisita("JavaScript embaralhado", [etiqueta("eval/atob", "ruim")], true));
}

function renderEvidencias(r) {
  // idade do domínio
  const reg = r.registro;
  const idade = reg && reg.idade_dias !== null && reg.idade_dias !== undefined ? reg.idade_dias : null;
  const idadeValor = $("idade-valor");
  idadeValor.textContent = idade === null ? "sem dado" : idadeLegivel(idade);
  marcarAlerta(idadeValor, idade !== null && idade <= 90, "domínio recente");
  $("idade-apoio").textContent = idade !== null
    ? `Registrado em ${(reg.criado_em || "").slice(0, 10)}${reg.registrador ? ` · ${reg.registrador}` : ""}`
    : (reg && reg.erro) || "O registro público não respondeu.";

  // certificado
  const tls = r.tls;
  const certValor = $("cert-valor");
  let certTexto = "não checado";
  let certAlerta = false;
  if (tls) {
    if (!tls.disponivel) { certTexto = "sem conexão"; certAlerta = true; }
    else if (tls.cadeia_valida) certTexto = "válido";
    else { certTexto = "não confiável"; certAlerta = true; }
  }
  certValor.textContent = certTexto;
  marcarAlerta(certValor, certAlerta, "certificado com problema");
  $("cert-apoio").textContent = tls && tls.disponivel
    ? [tls.versao_tls, tls.emissor].filter(Boolean).join(" · ")
    : (tls && tls.erro) || "";

  // motores de ameaça
  const vt = (r.reputacao || []).find((p) => p.provedor === "virustotal");
  const motoresValor = $("motores-valor");
  if (vt && vt.total_motores) {
    motoresValor.textContent = `${vt.positivos}/${vt.total_motores}`;
    marcarAlerta(motoresValor, vt.positivos > 0, "apontado como nocivo");
    $("motores-apoio").textContent = vt.positivos > 0
      ? "motores classificam este endereço como nocivo"
      : "motores analisaram e nenhum apontou problema";
  } else {
    motoresValor.textContent = "sem dado";
    marcarAlerta(motoresValor, false);
    // O motivo real de não haver números: cada caso tem uma frase própria.
    const omitida = !(r.reputacao || []).length && (r.achados || []).some((a) => ["segredo_na_url", "userinfo_no_host"].includes(a.codigo));
    $("motores-apoio").textContent = omitida
      ? "Consulta omitida para proteger dados presentes no endereço."
      : !vt || vt.status === "nao_configurado"
        ? "Nenhum motor consultado — falta a chave de API do VirusTotal no servidor."
        : vt.status === "desconhecido"
          ? "O VirusTotal ainda não tem relatório deste endereço."
          : vt.mensagem || "O VirusTotal não respondeu a esta consulta.";
  }

  // e-mail e DNS
  const d = r.dns;
  const emailValor = $("email-valor");
  if (!d || !d.consultado) {
    emailValor.textContent = "sem dado";
    emailValor.classList.remove("alerta");
    $("email-apoio").textContent = (d && d.erro) || "DNS não consultado.";
  } else {
    // Conta o que falta, do ponto de vista de quem é dono do domínio.
    const faltando = [];
    if (d.mx.length && !d.spf) faltando.push("SPF");
    if (!d.dmarc) faltando.push("DMARC");
    if (!d.caa.length) faltando.push("CAA");
    emailValor.textContent = faltando.length ? `faltam ${faltando.length}` : "configurado";
    emailValor.classList.toggle("alerta", faltando.includes("SPF"));
    $("email-apoio").textContent = faltando.length
      ? `Sem ${faltando.join(", ")}${d.mx.length ? ` · MX em ${d.mx[0]}` : " · sem MX"}`
      : `SPF, DMARC e CAA publicados${d.mx.length ? ` · MX em ${d.mx[0]}` : ""}`;
  }

  // origem do servidor
  const hosp = r.hospedagem;
  const servidorValor = $("servidor-valor");
  if (hosp && hosp.ips && hosp.ips.length) {
    servidorValor.textContent = hosp.pais || hosp.rede || hosp.ips[0];
    $("servidor-apoio").textContent = [hosp.ips[0], hosp.rede, hosp.reverso].filter(Boolean).join(" · ");
  } else {
    servidorValor.textContent = "não resolve";
    $("servidor-apoio").textContent = (hosp && hosp.erro) || "O nome não aponta para nenhum servidor.";
  }
  marcarAlerta(servidorValor, !!(hosp && !hosp.ips.length), "nome não resolve");
}

function renderFontes(r) {
  marcarFonte("sintaxe", "consultada", "consultada");

  if (!r.tls) marcarFonte("tls", "ocioso", "não consultada");
  else if (r.tls.disponivel) marcarFonte("tls", "consultada", "consultada");
  else marcarFonte("tls", "indisponivel", "sem resposta");

  const reg = r.registro && !r.registro.erro;
  const dns = r.hospedagem && r.hospedagem.ips && r.hospedagem.ips.length;
  if (reg || dns) marcarFonte("rede", "consultada", "consultada");
  else if (r.registro || r.hospedagem) marcarFonte("rede", "indisponivel", "sem resposta");
  else marcarFonte("rede", "ocioso", "não consultada");

  if (!r.http || r.http.motivo_omissao) marcarFonte("visita", "ocioso", "não realizada");
  else if (r.http.realizada) marcarFonte("visita", "consultada", "realizada");
  else marcarFonte("visita", "indisponivel", "sem resposta");
}

function renderSinais(r) {
  const lista = $("sinais");
  lista.replaceChildren();

  const ordenados = [...r.achados].sort(
    (a, b) => ORDEM_GRAU.indexOf(a.severidade) - ORDEM_GRAU.indexOf(b.severidade)
  );

  $("sinais-nota").textContent = ordenados.length
    ? "Em ordem de gravidade. A nota é a soma destes itens, nada além disso."
    : "Nenhum sinal disparou nesta análise.";

  ordenados.forEach((a, i) => {
    const item = elemento("li", "sinal entrar");
    item.style.animationDelay = `${i * 55}ms`;

    const grau = elemento("span", "grau", a.severidade);
    grau.dataset.grau = a.severidade;

    const cabeca = elemento("div", "sinal-cabeca");
    cabeca.append(
      grau,
      elemento("h3", "sinal-titulo", a.titulo),
      elemento("span", "sinal-codigo", a.codigo)
    );

    const corpo = elemento("div", "sinal-corpo");
    corpo.append(
      elemento("p", "sinal-detalhe", a.detalhe),
      elemento("p", "sinal-recomendacao", a.recomendacao)
    );

    item.append(cabeca, corpo);
    lista.append(item);
  });
}

/* ── checklist heurística (item 7/8) ───────────────────────────────────── */

let graficoPontuacao = null;

function renderChecklist(r) {
  const corpo = $("checklist-corpo");
  corpo.replaceChildren();

  const lista = r.checklist || [];
  const falhas = lista.filter((c) => !c.passou).length;

  $("checklist-resumo").textContent = lista.length
    ? `${lista.length - falhas} de ${lista.length} critérios sem apontamento`
    : "sem critérios avaliados";

  for (const c of lista) {
    const linha = elemento("tr");

    const tdRotulo = elemento("td", "", c.rotulo);
    tdRotulo.dataset.rotulo = "Critério";

    const tdResultado = elemento("td");
    tdResultado.dataset.rotulo = "Resultado";
    const resultado = elemento("span", `checklist-resultado ${c.passou ? "passou" : "falhou"}`);
    const i = document.createElement("i");
    i.setAttribute("data-lucide", c.passou ? "check-circle-2" : "x-circle");
    i.setAttribute("aria-hidden", "true");
    resultado.append(i, document.createTextNode(c.passou ? "Passou" : "Falhou"));
    tdResultado.append(resultado);

    const tdMotivo = elemento("td", "checklist-motivo", c.motivo);
    tdMotivo.dataset.rotulo = "Explicação";

    linha.append(tdRotulo, tdResultado, tdMotivo);
    corpo.append(linha);
  }

  atualizarIcones();
}

function renderGrafico(r, { animar = true } = {}) {
  if (animar) animarNumero($("pontuacao-numero"), r.risco);
  else $("pontuacao-numero").textContent = r.risco;
  $("pontuacao-classificacao").textContent = `${CLASSIFICACAO_NIVEL[r.nivel] || "—"} · ${verificacaoLimitada(r)?'verificação limitada':'risco detectado'}`;

  if (!window.Chart) return; // CDN pode não ter carregado ainda em conexões muito lentas
  const cor = corDoSinal();
  const semMovimento = window.spectraMovimentoLigado && !window.spectraMovimentoLigado();

  if (graficoPontuacao) graficoPontuacao.destroy();
  graficoPontuacao = new Chart($("grafico-pontuacao"), {
    type: "doughnut",
    data: {
      labels: ["Pontuação", "Restante"],
      datasets: [
        {
          data: [r.risco, 100 - r.risco],
          backgroundColor: [cor, token("linha")],
          borderWidth: 0,
        },
      ],
    },
    options: {
      cutout: "76%",
      animation: semMovimento ? false : { duration: 550 },
      plugins: { legend: { display: false }, tooltip: { enabled: false } },
    },
  });
}

/* ══════════════════════════════════════════════════ fluxo */

const poligrafo = new Poligrafo($("poligrafo"));

// Atmosfera de fundo (caminhos.js). Opacidade baixa: aqui eles são o ambiente,
// não o instrumento — quem carrega significado é o polígrafo do veredito.
desenharCaminhosFlutuantes($("caminhos-a"), 1, { opacidade: 0.38 });
desenharCaminhosFlutuantes($("caminhos-b"), -1, { opacidade: 0.28 });

function avisar(mensagem) {
  const aviso = $("aviso");
  aviso.textContent = mensagem;
  aviso.hidden = !mensagem;
}

async function periciar(url) {
  const botao = $("enviar");
  botao.disabled = true;
  $("grade").setAttribute("aria-busy", "true");
  $("enviar-texto").textContent = "Periciando";
  $("etiqueta").textContent = "lendo o endereço…";
  $("pastilha").textContent = "periciando";
  avisar("");
  const quadroVeredito = $("q-veredito");
  quadroVeredito.style.setProperty("--altura-varredura", `${quadroVeredito.offsetHeight}px`);
  quadroVeredito.classList.add("varrendo");
  document.querySelectorAll(".fonte").forEach((fonte) => fonte.classList.add("pulsando"));

  let etapa = "conexao";
  try {
    const resp = await fetch("/api/analisar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    etapa = "resposta";
    const dados = await resp.json();

    if (!resp.ok) {
      avisar(dados.erro || dados.detail || "Não foi possível periciar este endereço.");
      $("etiqueta").textContent = "laudo interrompido";
      $("pastilha").textContent = "interrompido";
      return;
    }

    etapa = "exibicao";
    document.body.dataset.estado = dados.nivel;
    poligrafo.configurar({
      url: dados.url_original,
      tensao: TENSAO[dados.nivel] ?? 0.5,
      cor: corDoSinal(),
    });

    renderFontes(dados);
    laudoAtual = dados;
    $("copiloto-ctx").textContent = `${dados.host} · ${dados.risco}/100`;
    conversa.replaceChildren();  // laudo novo, conversa nova
    melhoriasAtuais = [];
    historicoIA = [];

    renderVeredito(dados);
    renderCadeia(dados);
    renderEvidencias(dados);
    renderVisita(dados);
    renderSinais(dados);
    renderChecklist(dados);
    renderGrafico(dados);
    atualizarIcones();

    $("pastilha").textContent = verificacaoLimitada(dados)&&['seguro','baixo'].includes(dados.nivel)?'não confirmado':PASTILHA[dados.nivel] || "concluído";
    $("q-amostras").hidden = true;
    $("subnav-analise").hidden = false;
    for (const id of ["q-cadeia", "q-evidencias", "q-sinais", "q-checklist"]) $(id).hidden = false;
    const calmo = movimentoParado();
    $("q-veredito").scrollIntoView({ behavior: calmo ? "auto" : "smooth", block: "start" });
  } catch (erro) {
    const mensagens = {
      conexao: "Não foi possível comunicar com o servidor. Verifique sua conexão e tente novamente.",
      resposta: "O servidor enviou uma resposta que não pôde ser lida. Tente novamente.",
      exibicao: "A análise foi recebida, mas ocorreu uma falha ao exibir o laudo. Tente novamente.",
    };
    avisar(mensagens[etapa]);
    console.error(`Falha na análise (${etapa}):`, erro);
    $("etiqueta").textContent = "laudo interrompido";
    $("pastilha").textContent = "interrompido";
  } finally {
    $("q-veredito").classList.remove("varrendo");
    document.querySelectorAll(".fonte").forEach((fonte) => fonte.classList.remove("pulsando"));
    botao.disabled = false;
    $("grade").setAttribute("aria-busy", "false");
    $("enviar-texto").textContent = "Periciar";
  }
}

$("formulario").addEventListener("submit", (evento) => {
  evento.preventDefault();
  const url = $("url").value.trim();
  if (url) periciar(url);
});

for (const amostra of document.querySelectorAll(".amostra")) {
  amostra.addEventListener("click", () => {
    $("url").value = amostra.dataset.url;
    periciar(amostra.dataset.url);
  });
}

// Trocar o tema muda as cores dos tokens: o medidor e o polígrafo redesenham.
window.addEventListener("spectra:tema", () => {
  if (!laudoAtual) return;
  poligrafo.configurar({ tensao: TENSAO[laudoAtual.nivel] ?? 0.5, cor: corDoSinal() });
  renderGrafico(laudoAtual, { animar: false });
});

fetch("/api/saude")
  .then((r) => r.json())
  .then((s) => { $("versao").textContent = `v${s.versao}`; })
  .catch(() => {});

/* ══════════════════════════════════════════════════ copiloto do laudo
 *
 * Conversa sobre o laudo que está na tela. As respostas vêm da IA
 * (/api/assistente), que recebe o relatório inteiro e o histórico da
 * conversa. Se o servidor não tiver IA configurada (503) ou ela falhar, cai
 * nas respostas por regra de respostaSobreLaudo(), montadas só com o que o
 * relatório traz.
 */

let laudoAtual = null;

const copiloto = $("copiloto");
const conversa = $("copiloto-conversa");

// Conversa enviada à IA. Zera a cada laudo novo.
let historicoIA = [];
// Vira falso no primeiro 503: daí em diante, nem tenta o servidor.
let iaDisponivel = true;
let respondendo = false;

function falar(texto, autor) {
  const bolha = elemento("p", `bolha ${autor}`, texto);
  conversa.append(bolha);
  conversa.scrollTop = conversa.scrollHeight;
  return bolha;
}

// O servidor só aceita as últimas mensagens, e cada uma com tamanho limitado.
function recorteDoHistorico(historico) {
  return historico.slice(-16).map((m) => ({ papel: m.papel, texto: m.texto.slice(0, 8000) }));
}

/* Pede a resposta à IA e escreve na bolha conforme o texto chega.
 * Devolve o texto completo, ou null quando é para usar as regras locais. */
async function perguntarIA(bolha) {
  // As sugestões de melhorias.js vão junto: a IA fala a mesma língua do
  // plano que a tela mostra, em vez de inventar outro.
  const laudo = laudoAtual && {
    ...laudoAtual,
    melhorias_sugeridas: window.sugerirMelhorias ? window.sugerirMelhorias(laudoAtual) : [],
  };
  const resp = await fetch("/api/assistente", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contexto: "laudo", historico: recorteDoHistorico(historicoIA), laudo }),
  });
  if (resp.status === 503) {
    iaDisponivel = false;
    return null;
  }
  if (resp.status === 429) {
    const corpo = await resp.json().catch(() => ({}));
    return corpo.erro || "Muitas perguntas em pouco tempo. Aguarde alguns minutos.";
  }
  if (!resp.ok || !resp.body) return null;

  const leitor = resp.body.getReader();
  const decodificador = new TextDecoder();
  let texto = "";
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    texto += decodificador.decode(value, { stream: true });
    bolha.textContent = texto;
    conversa.scrollTop = conversa.scrollHeight;
  }
  texto += decodificador.decode();
  return texto.trim() ? texto : null;
}

function severidadeEmPalavras(nivel) {
  return {
    seguro: "não encontrou sinal de fraude",
    baixo: "encontrou sinais fracos",
    atencao: "encontrou sinais que pedem atenção",
    alto: "encontrou risco alto",
    critico: "encontrou sinais fortes de fraude",
  }[nivel] || "concluiu a análise";
}

// Última lista de melhorias oferecida, para o usuário poder pedir "detalhe 2".
let melhoriasAtuais = [];

function listarMelhorias(r) {
  melhoriasAtuais = window.sugerirMelhorias ? window.sugerirMelhorias(r) : [];
  if (!melhoriasAtuais.length) return "Não consegui montar sugestões para este laudo.";

  const linhas = melhoriasAtuais.map(
    (m, i) => `${i + 1}. [${m.prioridade}] ${m.titulo}`
  );
  return (
    `Para ${r.dominio_registravel}, ${melhoriasAtuais.length} ponto(s), do mais urgente ao menos:\n\n` +
    linhas.join("\n") +
    `\n\nPeça "detalhe 1" (ou qualquer número) para o passo a passo.`
  );
}

function detalharMelhoria(indice) {
  const m = melhoriasAtuais[indice - 1];
  if (!m) return `Só tenho ${melhoriasAtuais.length} item(ns) na lista. Peça de 1 a ${melhoriasAtuais.length}.`;
  return (
    `${indice}. ${m.titulo}  [${m.prioridade}]\n\n` +
    `${m.porque}\n\n` +
    `Como fazer:\n${m.como.map((c) => `• ${c}`).join("\n")}\n\n` +
    `Baseado em: ${m.origem}`
  );
}

// Só a mensagem inteira conta: "oi, posso abrir?" é uma pergunta sobre o laudo.
function respostaCurta(pergunta) {
  const p = pergunta.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z]+/g, " ").trim();
  if (/^(oi+|ola|opa|e ai|eai|hey|salve|bom dia|boa tarde|boa noite)( tudo( bem| bom| certo)?)?$/.test(p)) {
    return laudoAtual
      ? "Oi! Posso explicar a nota deste laudo, dizer se dá para abrir o link e o que fazer agora. O que você quer saber?"
      : "Oi! Cole um link na barra de cima e eu explico o resultado, em português simples.";
  }
  if (/^(muito )?(obrigad[oa]|brigad[oa]|valeu|vlw)( mesmo)?$/.test(p)) {
    return "Por nada! Se quiser entender outro ponto do laudo, é só perguntar.";
  }
  return null;
}

function respostaSobreLaudo(pergunta) {
  const curta = respostaCurta(pergunta);
  if (curta) return curta;
  if (!laudoAtual) {
    return "Ainda não há laudo aberto. Cole um link na barra de cima e eu explico o resultado — e digo o que dá para melhorar, se o site for seu.";
  }
  const p = pergunta.toLowerCase();
  const r = laudoAtual;
  const graves = r.achados.filter((a) => a.severidade === "critica" || a.severidade === "alta");

  // "detalhe 2" ou só "2" — precisa vir antes de tudo, senão outra intenção
  // captura a pergunta. Um número solto só conta se já houver lista aberta.
  if (melhoriasAtuais.length) {
    const soNumero = /^\s*(\d{1,2})\s*$/.exec(pergunta);
    const comPalavra = /(?:detalh|explic|passo|item|n[úu]mero)\D{0,14}(\d{1,2})/.exec(p);
    const escolhido = soNumero || comPalavra;
    if (escolhido) return detalharMelhoria(Number(escolhido[1]));
  }

  // Perguntas sobre o que a visita controlada viu (cookies e redirecionamentos).
  if (/cookie|rastre|redirecion|para onde|destino final/.test(p)) {
    const h = r.http;
    if (!h || !h.realizada) return h && h.motivo_omissao ? h.motivo_omissao : "A visita controlada não foi feita nesta análise, então não sei o que a página grava nem para onde ela leva.";
    if (/redirecion|para onde|destino final/.test(p)) {
      const n = (h.saltos || []).length - 1;
      return n > 0
        ? `O link passou por ${n} redirecionamento${n === 1 ? "" : "s"} e terminou em ${h.url_final} (${h.dominio_final}).`
        : `Não houve redirecionamento: quem responde é o próprio ${h.host_final}.`;
    }
    const cookies = h.cookies || [];
    const ruins = cookies.filter((c) => c.problemas.some((x) => x !== "validade_longa"));
    if (!cookies.length) return "Na primeira visita o site não gravou nenhum cookie.";
    return `O site gravou ${cookies.length} cookie${cookies.length === 1 ? "" : "s"}${ruins.length ? `, ${ruins.length} com configuração arriscada (${ruins.slice(0, 3).map((c) => c.nome).join(", ")})` : ", todos com as proteções básicas"}.${h.rastreadores.length ? ` Rastreadores carregados sem pedir consentimento: ${h.rastreadores.join(", ")}.` : ""} O Spectra nunca guarda o valor dos cookies.`;
  }

  // Conselho para o DONO do site. Vem antes da intenção genérica de "o que
  // faço", que é a resposta para quem recebeu o link.
  if (/melhor|sugest|otimiz|meu site|meu dom[íi]nio|corrigir|arrumar|deixar seguro|recomenda/.test(p)) {
    return listarMelhorias(r);
  }

  if (/segur|confi|pode abrir|abrir|clicar/.test(p)) {
    const base = `A análise ${severidadeEmPalavras(r.nivel)} — nota ${r.risco} de 100.`;
    if(verificacaoLimitada(r)&&r.risco<55)return `${base} A verificação é limitada: não houve resultado conclusivo das fontes de reputação. Não posso confirmar que seja seguro. A análise passiva também não verifica a autorização de filmes, vídeos ou outros conteúdos.`;
    return r.risco >= 55
      ? `${base} Eu não abriria. ${graves[0] ? graves[0].recomendacao : ""}`
      : `${base} Mesmo assim, lembre: não achar sinal não é garantia. Um golpe criado hoje ainda não foi denunciado por ninguém e passa limpo.`;
  }

  if (/por que|porque|motivo|explica/.test(p)) {
    if (!graves.length) {
      return `Nada grave apareceu. O que pesou foi: ${r.achados.map((a) => a.titulo).join("; ")}.`;
    }
    return `O que mais pesou foi: ${graves[0].titulo}. ${graves[0].detalhe}`;
  }

  if (/o que fa|devo|como|resolv/.test(p)) {
    const passos = (graves.length ? graves : r.achados).map((a) => `• ${a.recomendacao}`);
    return passos.length
      ? `Recomendo:\n${passos.join("\n")}`
      : "Não há ação necessária para este link.";
  }

  if (/dono|quem|domínio|dominio|empresa|registr/.test(p)) {
    const reg = r.registro;
    const idade = reg && reg.idade_dias != null ? idadeLegivel(reg.idade_dias) : null;
    return idade
      ? `Quem controla a página é ${r.dominio_registravel}, um domínio que existe há ${idade}${reg.criado_em ? ` (registrado em ${reg.criado_em.slice(0, 10)})` : ""}.`
      : `Quem controla a página é ${r.dominio_registravel}. O registro público não devolveu a data de criação deste domínio.`;
  }

  if (/certificado|https|cadeado|ssl|tls/.test(p)) {
    const t = r.tls;
    if (!t) return "O certificado não foi consultado nesta análise.";
    if (!t.disponivel) return `Não deu para checar o certificado: ${t.erro}`;
    return `O certificado é ${t.cadeia_valida ? "válido" : "não confiável"}, emitido por ${t.emissor || "emissor não identificado"}, usando ${t.versao_tls}. Cadeado verde não quer dizer site honesto — só quer dizer que a conexão é criptografada.`;
  }

  if (/servidor|ip|país|pais|host/.test(p)) {
    const h = r.hospedagem;
    if (!h || !h.ips || !h.ips.length) return "O nome não resolveu para nenhum servidor.";
    return `O site responde em ${h.ips[0]}${h.pais ? `, numa rede registrada em ${h.pais}` : ""}${h.rede ? ` (${h.rede})` : ""}.`;
  }

  // Nenhuma intenção casou: a pergunta cita um sinal específico pelo nome?
  // Esta busca fica por último de propósito — palavras como "domínio" aparecem
  // no título dos achados e sequestrariam perguntas sobre registro e dono.
  const especifico = r.achados.find(
    (a) =>
      p.includes(a.codigo.replace(/_/g, " ")) ||
      a.titulo
        .toLowerCase()
        .split(" ")
        .filter((w) => w.length > 5)
        .some((w) => p.includes(w))
  );
  if (especifico) return `${especifico.detalhe} ${especifico.recomendacao}`;

  return `Sobre este link eu sei o seguinte: ${r.resumo} Pergunte sobre o certificado, o dono do domínio, o servidor, ou o que fazer agora.`;
}

const ATALHOS = [
  "Como melhoro esse site?",
  "Posso abrir esse link?",
  "Por que deu isso?",
  "Quem é o dono do domínio?",
];

function montarAtalhos() {
  const caixa = $("copiloto-atalhos");
  caixa.replaceChildren();
  for (const texto of ATALHOS) {
    const chip = elemento("button", "atalho", texto);
    chip.type = "button";
    chip.addEventListener("click", () => perguntar(texto));
    caixa.append(chip);
  }
}

async function perguntar(texto, opcoes = {}) {
  const pergunta = texto.trim();
  if (!pergunta || respondendo) return;
  falar(pergunta, "eu");
  $("copiloto-campo").value = "";
  historicoIA.push({ papel: "usuario", texto: pergunta });

  respondendo = true;
  // Leitor de tela espera a resposta terminar em vez de ler cada pedaço.
  conversa.setAttribute("aria-busy", "true");
  const bolha = falar("…", "bot");
  let resposta = null;
  try {
    if (iaDisponivel) resposta = await perguntarIA(bolha);
  } catch {
    resposta = null;  // rede fora: as regras locais respondem
  }
  if (resposta === null) {
    if (!iaDisponivel) await new Promise((r) => setTimeout(r, 360));
    resposta = respostaSobreLaudo(pergunta);
  }
  bolha.textContent = resposta;
  const ouvir = window.SpectraMascote?.ouvir(bolha, resposta);
  // Perguntou falando: o Spec responde falando.
  if (opcoes.porVoz && ouvir) ouvir.click();
  historicoIA.push({ papel: "assistente", texto: resposta });
  conversa.scrollTop = conversa.scrollHeight;
  conversa.removeAttribute("aria-busy");
  respondendo = false;
}

function abrirCopiloto(abrir) {
  copiloto.hidden = !abrir;
  $("abrir-copiloto").setAttribute("aria-expanded", String(abrir));
  if (!abrir) {
    window.SpectraMascote?.parar();
    $("abrir-copiloto").focus();
    return;
  }
  if (!conversa.childElementCount) {
    const saudacao = laudoAtual
      ? `Analisei ${laudoAtual.host}. ${laudoAtual.resumo}\n\nSe o site é seu, pergunte "como melhoro esse site?" que eu monto um plano.`
      : "Oi, eu sou o Spec! Cole um link na barra de cima e eu explico, em português, o que a análise encontrou.";
    window.SpectraMascote?.ouvir(falar(saudacao, "bot"), saudacao);
    montarAtalhos();
  }
  $("copiloto-campo").focus();
}

$("abrir-copiloto").addEventListener("click", () => abrirCopiloto(copiloto.hidden));
$("fechar-copiloto").addEventListener("click", () => abrirCopiloto(false));
// Falar com o Spec: o microfone fica ao lado do botão de enviar.
window.SpectraMascote?.microfone($("copiloto-form"), $("copiloto-campo"), perguntar);

$("copiloto-form").addEventListener("submit", (evento) => {
  evento.preventDefault();
  perguntar($("copiloto-campo").value);
});
document.addEventListener("keydown", (evento) => {
  if (evento.key === "Escape" && !copiloto.hidden) abrirCopiloto(false);
});

/* Spectra — Histórico.
 *
 * Consome a API por usuário: GET /api/painel/historico, DELETE
 * /api/painel/{id} e DELETE /api/painel (apagar tudo). Busca e filtro rodam
 * no cliente: a lista tem no máximo 500 itens. Sem sessão a API responde 401
 * e a tela volta para a entrada.
 */

const $ = (id) => document.getElementById(id);

const NOME_NIVEL = { seguro: "sem sinais", baixo: "baixo", atencao: "atenção", alto: "alto", critico: "crítico" };

let itensTodos = [];

function elemento(tag, classe, texto) {
  const el = document.createElement(tag);
  if (classe) el.className = classe;
  if (texto !== undefined && texto !== null) el.textContent = String(texto);
  return el;
}

function celula(rotulo, classe, texto) {
  const td = elemento("td", classe, texto);
  td.dataset.rotulo = rotulo;
  return td;
}

function formatarQuando(iso) {
  const data = new Date(iso);
  return Number.isNaN(data.getTime())
    ? iso
    : data.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

function voltarParaEntrada() {
  window.location.href = "/inicio?erro=entre_primeiro";
}

function itensFiltrados() {
  const busca = $("hist-busca").value.trim().toLowerCase();
  const filtro = $("hist-filtro").value;
  return itensTodos.filter((item) => {
    if (filtro && item.nivel !== filtro) return false;
    if (!busca) return true;
    return (item.host || "").toLowerCase().includes(busca)
      || (item.dominio || "").toLowerCase().includes(busca);
  });
}

async function apagar(item) {
  let resp;
  try {
    resp = await fetch(`/api/painel/${item.id}`, { method: "DELETE" });
  } catch {
    avisarToast("Sem resposta do servidor. Tente de novo.", "erro");
    return;
  }
  if (resp.status === 401) return voltarParaEntrada();
  if (!resp.ok && resp.status !== 404) {
    avisarToast("Não foi possível apagar esta análise.", "erro");
    return;
  }
  itensTodos = itensTodos.filter((i) => i.id !== item.id);
  renderizarTudo();
  avisarToast(`Análise de ${item.host || "link"} apagada.`, "ok");
}

async function apagarTudo() {
  let resp;
  try {
    resp = await fetch("/api/painel", { method: "DELETE" });
  } catch {
    avisarToast("Sem resposta do servidor. Tente de novo.", "erro");
    return;
  }
  if (resp.status === 401) return voltarParaEntrada();
  if (!resp.ok) {
    avisarToast("Não foi possível apagar o histórico.", "erro");
    return;
  }
  itensTodos = [];
  renderizarTudo();
  avisarToast("Histórico apagado.", "ok");
}

function linhaHist(item) {
  const tr = elemento("tr");
  tr.append(celula("Quando", "mono", formatarQuando(item.quando)));
  tr.append(celula("Host", "mono copiavel", item.host || "(sem host)"));
  tr.append(celula("Domínio", "mono copiavel", item.dominio || "(sem domínio)"));

  const tdVeredito = celula("Veredito");
  const selo = elemento("span", "hist-veredito", NOME_NIVEL[item.nivel] || item.nivel);
  selo.dataset.nivel = item.nivel;
  tdVeredito.append(selo);
  tr.append(tdVeredito);

  tr.append(celula("Nota", "mono", `${item.risco}/100`));

  const tdAcao = celula("Ações");
  const botao = elemento("button", "hist-apagar");
  botao.type = "button";
  botao.setAttribute("aria-label", `Apagar análise de ${item.host || "link"} do histórico`);
  const icone = document.createElement("i");
  icone.setAttribute("data-lucide", "trash-2");
  icone.setAttribute("aria-hidden", "true");
  botao.append(icone);
  botao.addEventListener("click", () => apagar(item));
  tdAcao.append(botao);
  tr.append(tdAcao);

  return tr;
}

function renderizarTabela() {
  const filtrados = itensFiltrados();
  $("hist-corpo").replaceChildren(...filtrados.map(linhaHist));
  $("hist-vazio").hidden = filtrados.length > 0;
  $("hist-contagem").textContent = `${filtrados.length} de ${itensTodos.length}`;
  $("hist-apagar-tudo").disabled = itensTodos.length === 0;
  if (window.lucide) window.lucide.createIcons();
}

function renderizarResumo() {
  $("hist-total").textContent = `${itensTodos.length} análise${itensTodos.length === 1 ? "" : "s"}`;

  const contagem = { seguro: 0, baixo: 0, atencao: 0, alto: 0, critico: 0 };
  for (const item of itensTodos) contagem[item.nivel] = (contagem[item.nivel] || 0) + 1;
  atualizarContagemFiltro(contagem, itensTodos.length);

  if (!window.spectraGraficos) return;
  const itens = Object.keys(contagem).map((nivel) => ({
    chave: nivel,
    nome: NOME_NIVEL[nivel].charAt(0).toUpperCase() + NOME_NIVEL[nivel].slice(1),
    valor: contagem[nivel],
    cor: spectraGraficos.corNivel(nivel),
  }));
  spectraGraficos.radial($("hist-grafico"), itens, { rotulo: "análises" });
  const resumo = itens.map((item) => `${item.valor} ${NOME_NIVEL[item.chave]}`).join(", ");
  $("hist-grafico").setAttribute("aria-label", `Distribuição de vereditos no histórico: ${resumo}.`);
}

function renderizarTudo() {
  renderizarResumo();
  renderizarTabela();
}

function esqueletoTabela(linhas = 4) {
  const corpo = $("hist-corpo");
  corpo.replaceChildren();
  for (let i = 0; i < linhas; i += 1) {
    const tr = elemento("tr");
    tr.setAttribute("aria-hidden", "true");
    for (let j = 0; j < 6; j += 1) {
      const td = elemento("td");
      td.append(elemento("span", "esqueleto esqueleto-linha", "carregando"));
      tr.append(td);
    }
    corpo.append(tr);
  }
}

function falhaAoCarregar() {
  avisarToast("Não foi possível carregar o histórico.", "erro");
  itensTodos = [];
  renderizarTudo();
}

async function carregar() {
  esqueletoTabela();
  let resp;
  try {
    resp = await fetch("/api/painel/historico");
  } catch {
    return falhaAoCarregar();
  }
  if (resp.status === 401) return voltarParaEntrada();
  if (!resp.ok) return falhaAoCarregar();
  let dados;
  try {
    dados = await resp.json();
  } catch {
    return falhaAoCarregar();
  }
  itensTodos = dados?.itens || [];
  renderizarTudo();
}

/* Filtro de vereditos: seletor próprio (bolinha da cor do nível e a
 * contagem), com o <select> original guardando o valor. Teclado: setas,
 * Home/End, Enter ou espaço para escolher, Esc para fechar. */
const OPCOES_FILTRO = [["", "Todos os vereditos"], ["seguro", "Sem sinais"], ["baixo", "Baixo"], ["atencao", "Atenção"], ["alto", "Alto"], ["critico", "Crítico"]];
const contagensFiltro = {};
function atualizarContagemFiltro(contagem, total) {
  for (const [valor] of OPCOES_FILTRO) {
    const n = valor ? contagem[valor] || 0 : total;
    for (const alvo of document.querySelectorAll(`[data-contagem-filtro="${valor || "todos"}"]`)) alvo.textContent = String(n);
    contagensFiltro[valor] = n;
  }
}
function montarSeletorFiltro() {
  const select = $("hist-filtro");
  select.hidden = true;
  const caixa = elemento("div", "seletor");
  const botao = elemento("button", "seletor-botao");
  botao.type = "button"; botao.id = "hist-filtro-botao";
  botao.setAttribute("aria-haspopup", "listbox"); botao.setAttribute("aria-expanded", "false");
  botao.setAttribute("aria-labelledby", "hist-filtro-rotulo hist-filtro-botao");
  const lista = elemento("ul", "seletor-lista");
  lista.id = "hist-filtro-lista"; lista.setAttribute("role", "listbox"); lista.tabIndex = -1; lista.hidden = true;
  lista.setAttribute("aria-labelledby", "hist-filtro-rotulo");
  botao.setAttribute("aria-controls", lista.id);
  $("hist-filtro-rotulo").htmlFor = botao.id;
  const opcoes = OPCOES_FILTRO.map(([valor, nome], i) => {
    const li = elemento("li", "seletor-opcao");
    li.id = "hist-filtro-op-" + i; li.setAttribute("role", "option"); li.dataset.valor = valor;
    const ponto = elemento("span", "seletor-ponto"); ponto.dataset.nivel = valor || "todos";
    const conta = elemento("span", "seletor-conta", contagensFiltro[valor] ?? ""); conta.dataset.contagemFiltro = valor || "todos";
    li.append(ponto, elemento("span", "seletor-nome", nome), conta);
    li.addEventListener("click", () => { escolher(i); fechar(true); });
    li.addEventListener("mousemove", () => ativar(i));
    lista.append(li);
    return li;
  });
  let ativa = 0;
  function rotular() {
    const i = Math.max(0, OPCOES_FILTRO.findIndex(([v]) => v === select.value));
    const [valor, nome] = OPCOES_FILTRO[i];
    botao.replaceChildren();
    const ponto = elemento("span", "seletor-ponto"); ponto.dataset.nivel = valor || "todos";
    const conta = elemento("span", "seletor-conta", contagensFiltro[valor] ?? ""); conta.dataset.contagemFiltro = valor || "todos";
    const seta = elemento("span", "seletor-seta"); seta.setAttribute("aria-hidden", "true");
    botao.append(ponto, elemento("span", "seletor-nome", nome), conta, seta);
    opcoes.forEach((li, j) => li.setAttribute("aria-selected", String(j === i)));
    return i;
  }
  function ativar(i) {
    ativa = (i + opcoes.length) % opcoes.length;
    opcoes.forEach((li, j) => li.classList.toggle("ativa", j === ativa));
    lista.setAttribute("aria-activedescendant", opcoes[ativa].id);
    opcoes[ativa].scrollIntoView({ block: "nearest" });
  }
  function abrir() {
    lista.hidden = false; botao.setAttribute("aria-expanded", "true"); caixa.classList.add("aberto");
    ativar(rotular()); lista.focus();
  }
  function fechar(focar) {
    if (lista.hidden) return;
    lista.hidden = true; botao.setAttribute("aria-expanded", "false"); caixa.classList.remove("aberto");
    if (focar) botao.focus();
  }
  function escolher(i) {
    const valor = OPCOES_FILTRO[i][0];
    if (select.value !== valor) { select.value = valor; select.dispatchEvent(new Event("change")); }
    rotular();
  }
  botao.addEventListener("click", () => (lista.hidden ? abrir() : fechar(true)));
  botao.addEventListener("keydown", (e) => { if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); abrir(); } });
  lista.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); ativar(ativa + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); ativar(ativa - 1); }
    else if (e.key === "Home") { e.preventDefault(); ativar(0); }
    else if (e.key === "End") { e.preventDefault(); ativar(opcoes.length - 1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); escolher(ativa); fechar(true); }
    else if (e.key === "Escape") { e.preventDefault(); fechar(true); }
    else if (e.key === "Tab") fechar(false);
  });
  // O caminho do evento é fixado no clique: abrir() redesenha o rótulo do botão,
  // e o texto clicado sai do documento; caixa.contains(e.target) daria falso e
  // fecharia a lista no mesmo clique que a abriu.
  document.addEventListener("click", (e) => { if (!e.composedPath().includes(caixa)) fechar(false); });
  caixa.append(botao, lista);
  select.after(caixa);
  rotular();
}
montarSeletorFiltro();

const dialogo = $("dialogo-apagar");
$("hist-busca").addEventListener("input", renderizarTabela);
$("hist-filtro").addEventListener("change", renderizarTabela);
$("hist-apagar-tudo").addEventListener("click", () => {
  dialogo.returnValue = "";
  dialogo.showModal();
});
dialogo.addEventListener("close", () => {
  if (dialogo.returnValue === "apagar") apagarTudo();
});
window.addEventListener("spectra:tema", renderizarResumo);

carregar();

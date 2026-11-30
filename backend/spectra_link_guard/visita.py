"""Etapa 5 — Visita controlada (observação HTTP ativa, mas sem risco).

As etapas anteriores olham o link *de fora*: a string, o certificado, o
registro do domínio. Golpes modernos escondem o que importa justamente aí
dentro: o encurtador que leva a outro domínio, o cookie de sessão sem
proteção, o formulário de senha que envia para um terceiro, o script
ofuscado, o download que começa sozinho. Esta etapa abre o link do jeito que
um navegador anônimo abriria — e para por aí.

O que ela faz:
  * GET anônimo (sem cookies do visitante, sem credenciais, sem Referer);
  * segue redirecionamentos *manualmente*, revalidando cada salto (só
    http/https, só portas 80/443, só IPs públicos — ver ``saida.py``);
  * lê cabeçalhos, ``Set-Cookie`` (nunca guarda o valor) e, se for HTML, no
    máximo ``LIMITE_HTML`` bytes do corpo, analisados como texto.

O que ela **não** faz, por decisão de projeto:
  * não executa JavaScript, não carrega imagens/scripts/iframes da página;
  * não envia formulários, não testa senhas, não manda payload nenhum;
  * não baixa arquivos (corpo que não seja HTML não é lido);
  * não visita links que carregam credencial ou token na URL — abrir um link
    desses pode consumir um acesso de uso único do próprio usuário.
"""

from __future__ import annotations

import asyncio
import http.client
import re
import ssl
import time
import unicodedata
import zlib
from dataclasses import asdict, dataclass, field
from email.utils import parsedate_to_datetime
from html.parser import HTMLParser
from typing import Any
from urllib.parse import unquote, urljoin, urlsplit

from .dados import ENCURTADORES, EXTENSOES_EXECUTAVEIS, MARCAS_OFICIAIS
from .models import Achado, Severidade
from .saida import PORTAS_HTTP, DestinoBloqueado, conectar, resolver_publico
from .sintaxe import ContextoURL, dominio_registravel

#: Teto de saltos de redirecionamento seguidos.
MAX_SALTOS = 6
#: Teto de bytes de HTML lidos (o resto da página é ignorado).
LIMITE_HTML = 512 * 1024
#: Orçamento total de tempo da etapa, em segundos.
ORCAMENTO_SEGUNDOS = 15.0

_AGENTE = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/130.0 Safari/537.36 SpectraLinkGuard/0.1"
)
_REDIRECTS = {301, 302, 303, 307, 308}

#: Cabeçalhos de segurança observados (nome exibido -> nome HTTP).
CABECALHOS_SEGURANCA = {
    "hsts": "strict-transport-security",
    "csp": "content-security-policy",
    "nosniff": "x-content-type-options",
    "anti_frame": "x-frame-options",
    "referrer": "referrer-policy",
    "permissions": "permissions-policy",
}

#: Cookies de rastreamento/publicidade mais comuns (prefixos de nome).
_RASTREADORES = {
    "_ga": "Google Analytics", "_gid": "Google Analytics", "_gat": "Google Analytics",
    "__utm": "Google Analytics (antigo)", "_gcl_": "Google Ads", "ide": "Google DoubleClick",
    "_fbp": "Meta Pixel", "fr": "Meta (Facebook)", "_ttp": "TikTok Pixel",
    "_uet": "Microsoft Ads", "muid": "Microsoft Ads", "_clck": "Microsoft Clarity",
    "_clsk": "Microsoft Clarity", "_hj": "Hotjar", "_pin_unauth": "Pinterest",
    "_scid": "Snapchat", "li_sugr": "LinkedIn", "bcookie": "LinkedIn",
}
#: Hosts de scripts de rastreamento conhecidos (sufixo do host).
_HOSTS_RASTREIO = {
    "google-analytics.com": "Google Analytics", "googletagmanager.com": "Google Tag Manager",
    "doubleclick.net": "Google DoubleClick", "connect.facebook.net": "Meta Pixel",
    "analytics.tiktok.com": "TikTok Pixel", "bat.bing.com": "Microsoft Ads",
    "clarity.ms": "Microsoft Clarity", "hotjar.com": "Hotjar", "static.hotjar.com": "Hotjar",
    "snap.licdn.com": "LinkedIn", "sc-static.net": "Snapchat",
}
#: Nomes de cookie de sessão/autenticação. Nomes com "_" na frente são quase
#: sempre de analytics (``_mldataSessionId``, ``_ga``): só contam se falarem
#: explicitamente de auth/token.
_NOME_SESSAO = re.compile(
    r"^(?:phpsessid|jsessionid|asp\.net_sessionid|connect\.sid|laravel_session|ci_session|sessionid|session|sid)$"
    r"|(?:^|[^a-z])(?:sess|session|sessid|sid|auth|token|jwt|login|remember)(?:[^a-z]|$)",
    re.I,
)
_NOME_SESSAO_FORTE = re.compile(r"auth|token|jwt", re.I)
_EMAIL = re.compile(r"[A-Za-z0-9._%+-]+(@|%40)[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
_CPF = re.compile(r"(?<!\d)\d{3}\.?\d{3}\.?\d{3}-?\d{2}(?!\d)")

_CAMPO_FINANCEIRO = re.compile(
    r"cc-?(?:number|num|csc|exp)|card|cart[aã]o|cvv|cvc|validade|ag[eê]ncia|token"
    r"|(?<![a-z])(?:cpf|rg|conta|pin|otp)(?![a-z])"
    r"|c[oó]digo.?(?:de.?)?(?:seguran|sms|verifica)",
    re.I,
)
_MINERADORES = re.compile(r"coinhive|coin-hive|cryptonight|coinimp|webminepool|crypto-loot|miner\.start\(|deepminer|monerominer", re.I)
_OFUSCACAO = (
    re.compile(r"eval\s*\(\s*(atob|unescape|decodeURIComponent|String\.fromCharCode|function\s*\(\s*p\s*,\s*a\s*,\s*c\s*,\s*k)", re.I),
    re.compile(r"document\.write\s*\(\s*(unescape|atob|decodeURIComponent)", re.I),
    re.compile(r"String\.fromCharCode\s*\(\s*(\d+\s*,\s*){40,}", re.I),
    re.compile(r"(\\x[0-9a-f]{2}){60,}", re.I),
    re.compile(r"atob\s*\(\s*['\"][A-Za-z0-9+/=]{1500,}['\"]"),
)
_REDIRECT_JS = re.compile(
    r"(?:window\.|document\.|top\.|self\.)?location(?:\.href)?\s*(?:=|\.replace\s*\(|\.assign\s*\()\s*['\"]((?:https?:)?//[^'\"\s]+)['\"]",
    re.I,
)
#: Marcas que também são palavras comuns: no título geram falso positivo demais.
_MARCAS_PALAVRA_COMUM = {"vivo", "claro", "caixa", "apple", "steam"}
_ISCAS_TITULO = re.compile(r"entrar|login|acess|conta|senha|verifi|atualiz|seguran|bloque|cadastr|confirm|resgat|premi|pix|token|sign.?in|account|password|verify", re.I)


# --------------------------------------------------------------------------- #
# Modelo
# --------------------------------------------------------------------------- #


@dataclass
class SaltoHTTP:
    url: str                 # sem query string (pode carregar dado de terceiro)
    host: str
    status: int | None = None
    https: bool = False
    tipo: str = "http"       # http | meta | js
    erro: str | None = None


@dataclass
class CookieObservado:
    nome: str
    origem: str              # host que mandou o Set-Cookie
    seguro: bool = False
    http_only: bool = False
    same_site: str | None = None
    dominio: str | None = None
    caminho: str | None = None
    validade_dias: int | None = None   # None = cookie de sessão (some ao fechar)
    rastreador: str | None = None
    parece_sessao: bool = False
    problemas: list[str] = field(default_factory=list)


@dataclass
class FormularioObservado:
    acao: str
    metodo: str = "get"
    destino_host: str | None = None
    campos_senha: int = 0
    campos_sensiveis: list[str] = field(default_factory=list)
    envia_para_terceiro: bool = False
    envio_inseguro: bool = False


@dataclass
class ObservacaoHTTP:
    """Tudo que a visita controlada viu. Nenhum valor de cookie é guardado."""

    realizada: bool = False
    motivo_omissao: str | None = None
    erro: str | None = None
    saltos: list[SaltoHTTP] = field(default_factory=list)
    url_final: str | None = None
    host_final: str | None = None
    dominio_final: str | None = None
    status_final: int | None = None
    tipo_conteudo: str | None = None
    baixa_arquivo: bool = False
    nome_arquivo: str | None = None
    bytes_lidos: int = 0
    tls_verificado: bool | None = None
    cabecalhos: dict[str, str | None] = field(default_factory=dict)
    servidor: str | None = None
    cookies: list[CookieObservado] = field(default_factory=list)
    formularios: list[FormularioObservado] = field(default_factory=list)
    titulo: str | None = None
    scripts_externos: list[str] = field(default_factory=list)
    iframes_externos: list[str] = field(default_factory=list)
    iframes_ocultos: list[str] = field(default_factory=list)
    rastreadores: list[str] = field(default_factory=list)
    recursos_http: int = 0
    links_executaveis: list[str] = field(default_factory=list)
    script_ofuscado: bool = False
    minerador: bool = False

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


# --------------------------------------------------------------------------- #
# Conexão (IP fixado + SNI preservado)
# --------------------------------------------------------------------------- #


class _ConexaoFixada(http.client.HTTPConnection):
    """HTTP(S) que conecta no IP já validado, mas fala com o host certo."""

    def __init__(self, host: str, porta: int, destinos, timeout: float, contexto_tls: ssl.SSLContext | None):
        super().__init__(host, porta, timeout=timeout)
        self._destinos = destinos
        self._contexto_tls = contexto_tls
        self.default_port = 443 if contexto_tls else 80

    def connect(self) -> None:
        bruto = conectar(self._destinos, self.timeout, PORTAS_HTTP)
        if self._contexto_tls is not None:
            try:
                self.sock = self._contexto_tls.wrap_socket(bruto, server_hostname=self.host)
            except Exception:
                bruto.close()
                raise
        else:
            self.sock = bruto


def _sem_query(url: str) -> str:
    p = urlsplit(url)
    base = f"{p.scheme}://{p.netloc}{p.path or '/'}"
    return base + ("?…" if p.query else "")


def _ler_limitado(resp: http.client.HTTPResponse, limite: int, prazo: float) -> bytes:
    partes: list[bytes] = []
    total = 0
    while total < limite:
        if time.monotonic() > prazo:
            break
        bloco = resp.read(min(16384, limite - total))
        if not bloco:
            break
        partes.append(bloco)
        total += len(bloco)
    return b"".join(partes)


def _descomprimir(corpo: bytes, codificacao: str) -> bytes:
    codificacao = (codificacao or "").lower()
    if codificacao in ("gzip", "x-gzip", "deflate"):
        modo = 16 + zlib.MAX_WBITS if "gzip" in codificacao else zlib.MAX_WBITS
        try:
            return zlib.decompressobj(modo).decompress(corpo, LIMITE_HTML)
        except zlib.error:
            return b""
    if codificacao in ("", "identity"):
        return corpo
    return b""  # br/zstd: sem lib padrão — melhor não analisar do que analisar lixo


def _requisitar(url: str, timeout: float, prazo: float, verificar_tls: bool):
    """Um GET. Devolve (status, cabeçalhos, set_cookies, corpo_html|None)."""
    p = urlsplit(url)
    https = p.scheme == "https"
    porta = p.port or (443 if https else 80)
    host = p.hostname or ""
    destinos = resolver_publico(host, porta, PORTAS_HTTP)
    contexto = None
    if https:
        contexto = ssl.create_default_context()
        if not verificar_tls:
            contexto.check_hostname = False
            contexto.verify_mode = ssl.CERT_NONE
    conexao = _ConexaoFixada(host, porta, destinos, timeout, contexto)
    alvo = (p.path or "/") + (f"?{p.query}" if p.query else "")
    try:
        conexao.request("GET", alvo, headers={
            "User-Agent": _AGENTE,
            "Accept": "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
            "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.6",
            "Accept-Encoding": "gzip, identity",
            "Connection": "close",
        })
        resp = conexao.getresponse()
        cabecalhos = {k.lower(): v for k, v in resp.getheaders()}
        set_cookies = resp.msg.get_all("Set-Cookie") or []
        corpo = None
        tipo = cabecalhos.get("content-type", "").lower()
        disposicao = cabecalhos.get("content-disposition", "").lower()
        if resp.status not in _REDIRECTS and ("html" in tipo or not tipo) and "attachment" not in disposicao:
            bruto = _ler_limitado(resp, LIMITE_HTML, prazo)
            corpo = _descomprimir(bruto, cabecalhos.get("content-encoding", ""))
        return resp.status, cabecalhos, set_cookies, corpo
    finally:
        conexao.close()


# --------------------------------------------------------------------------- #
# Leitura do HTML (texto puro — nada é executado nem carregado)
# --------------------------------------------------------------------------- #


class _LeitorHTML(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.titulo = ""
        self._no_titulo = False
        self._no_script = False
        self.scripts_inline: list[str] = []
        self._tam_inline = 0
        self.scripts_src: list[str] = []
        self.iframes: list[dict[str, str]] = []
        self.formularios: list[dict[str, Any]] = []
        self._form: dict[str, Any] | None = None
        self.campos_soltos: list[dict[str, str]] = []
        self.meta_refresh: str | None = None
        self.recursos: list[str] = []
        self.links: list[str] = []

    def handle_starttag(self, tag, attrs):
        a = {k.lower(): (v or "") for k, v in attrs}
        if tag == "title":
            self._no_titulo = True
        elif tag == "script":
            self._no_script = True
            if a.get("src"):
                self.scripts_src.append(a["src"])
                self.recursos.append(a["src"])
        elif tag in ("iframe", "frame"):
            self.iframes.append(a)
        elif tag == "form":
            self._form = {"acao": a.get("action", ""), "metodo": (a.get("method") or "get").lower(), "campos": []}
            self.formularios.append(self._form)
        elif tag in ("input", "select", "textarea"):
            campo = {"tipo": (a.get("type") or ("text" if tag != "select" else "select")).lower(),
                     "rotulo": " ".join(a.get(k, "") for k in ("name", "id", "autocomplete", "placeholder", "aria-label"))}
            (self._form["campos"] if self._form is not None else self.campos_soltos).append(campo)
        elif tag == "meta" and a.get("http-equiv", "").lower() == "refresh":
            self.meta_refresh = a.get("content", "")
        elif tag in ("img", "link", "embed", "source", "audio", "video"):
            src = a.get("src") or (a.get("href") if tag == "link" else "")
            if src:
                self.recursos.append(src)
        if tag == "a" and a.get("href"):
            self.links.append(a["href"])

    def handle_endtag(self, tag):
        if tag == "title":
            self._no_titulo = False
        elif tag == "script":
            self._no_script = False
        elif tag == "form":
            self._form = None

    def handle_data(self, data):
        if self._no_titulo and len(self.titulo) < 300:
            self.titulo += data
        elif self._no_script and self._tam_inline < 300_000:
            self.scripts_inline.append(data)
            self._tam_inline += len(data)


def _host_de(url_absoluta: str) -> str:
    try:
        return (urlsplit(url_absoluta).hostname or "").lower()
    except ValueError:
        return ""


def _mesmo_site(host: str, dominio: str) -> bool:
    return bool(host) and (dominio_registravel(host) == dominio)


def _oculto(attrs: dict[str, str]) -> bool:
    estilo = attrs.get("style", "").replace(" ", "").lower()
    return (
        attrs.get("width", "").strip() in ("0", "1", "0px", "1px")
        or attrs.get("height", "").strip() in ("0", "1", "0px", "1px")
        or "display:none" in estilo or "visibility:hidden" in estilo
        or "hidden" in attrs
    )


def _sem_acento(texto: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFKD", texto) if not unicodedata.combining(c))


def _ler_pagina(obs: ObservacaoHTTP, html: bytes, url: str) -> str | None:
    """Preenche ``obs`` a partir do HTML. Devolve um redirecionamento meta/JS, se houver."""
    texto = html.decode("utf-8", errors="replace")
    leitor = _LeitorHTML()
    try:
        leitor.feed(texto)
        leitor.close()
    except Exception:  # HTML quebrado de propósito não pode derrubar a análise
        pass

    https = url.startswith("https:")
    dominio = obs.dominio_final or ""
    obs.titulo = " ".join(leitor.titulo.split())[:160] or None

    # scripts externos e rastreadores
    hosts_script: list[str] = []
    for src in leitor.scripts_src:
        h = _host_de(urljoin(url, src))
        if h and not _mesmo_site(h, dominio) and h not in hosts_script:
            hosts_script.append(h)
    obs.scripts_externos = hosts_script[:25]
    rastreio = {nome for h in hosts_script for suf, nome in _HOSTS_RASTREIO.items() if h == suf or h.endswith("." + suf)}
    obs.rastreadores = sorted(set(obs.rastreadores) | rastreio)

    # iframes
    for attrs in leitor.iframes:
        src = attrs.get("src", "")
        h = _host_de(urljoin(url, src)) if src else ""
        if h and not _mesmo_site(h, dominio):
            if h not in obs.iframes_externos:
                obs.iframes_externos.append(h)
            if _oculto(attrs) and h not in obs.iframes_ocultos:
                obs.iframes_ocultos.append(h)

    # conteúdo misto e executáveis
    if https:
        obs.recursos_http = sum(1 for r in leitor.recursos if r.strip().lower().startswith("http://"))
    for href in leitor.links:
        caminho = urlsplit(urljoin(url, href)).path.lower() if href else ""
        if any(caminho.endswith(ext) for ext in EXTENSOES_EXECUTAVEIS if ext not in (".js", ".com")):
            nome = caminho.rsplit("/", 1)[-1][:60]
            if nome not in obs.links_executaveis:
                obs.links_executaveis.append(nome)

    # formulários (inclui campos fora de <form>, comuns em páginas montadas por JS)
    grupos = list(leitor.formularios)
    if leitor.campos_soltos:
        grupos.append({"acao": "", "metodo": "js", "campos": leitor.campos_soltos})
    for f in grupos[:10]:
        senha = sum(1 for c in f["campos"] if c["tipo"] == "password")
        sensiveis = sorted({m.group(0).lower() for c in f["campos"] if c["tipo"] not in ("hidden", "submit", "button")
                            for m in [_CAMPO_FINANCEIRO.search(c["rotulo"])] if m})
        if not senha and not sensiveis and f["metodo"] == "js":
            continue
        acao = f["acao"].strip()
        destino = urljoin(url, acao) if acao else url
        esquema = urlsplit(destino).scheme.lower()
        h = _host_de(destino)
        form = FormularioObservado(
            acao=_sem_query(destino) if esquema in ("http", "https") else f"{esquema}:…",
            metodo=f["metodo"],
            destino_host=h or None,
            campos_senha=senha,
            campos_sensiveis=sensiveis[:8],
            envia_para_terceiro=bool(h) and not _mesmo_site(h, dominio),
            envio_inseguro=esquema == "http" or (esquema not in ("http", "https", "") and (senha or sensiveis)),
        )
        obs.formularios.append(form)

    # scripts inline: ofuscação, mineração, redirecionamento por JS
    inline = "\n".join(leitor.scripts_inline)
    alvo_script = inline + "\n" + " ".join(leitor.scripts_src)
    obs.minerador = bool(_MINERADORES.search(alvo_script))
    obs.script_ofuscado = any(p.search(inline) for p in _OFUSCACAO)

    if leitor.meta_refresh:
        m = re.search(r"url\s*=\s*['\"]?([^'\";]+)", leitor.meta_refresh, re.I)
        if m:
            return "meta:" + urljoin(url, m.group(1).strip())
    m = _REDIRECT_JS.search(inline)
    if m:
        return "js:" + urljoin(url, m.group(1))
    return None


# --------------------------------------------------------------------------- #
# Cookies
# --------------------------------------------------------------------------- #


def _dominio_casa(host: str, dominio_cookie: str) -> bool:
    d = dominio_cookie.lstrip(".").lower()
    return host == d or host.endswith("." + d)


def _ler_cookie(bruto: str, origem: str, https: bool) -> CookieObservado | None:
    partes = [p.strip() for p in bruto.split(";")]
    if not partes or "=" not in partes[0]:
        return None
    nome, valor = partes[0].split("=", 1)
    nome = nome.strip()[:80]
    c = CookieObservado(nome=nome, origem=origem)
    for attr in partes[1:]:
        chave, _, val = attr.partition("=")
        chave = chave.strip().lower()
        val = val.strip()
        if chave == "secure":
            c.seguro = True
        elif chave == "httponly":
            c.http_only = True
        elif chave == "samesite":
            c.same_site = val.capitalize() or None
        elif chave == "domain":
            c.dominio = val.lower()[:120] or None
        elif chave == "path":
            c.caminho = val[:60] or None
        elif chave == "max-age":
            try:
                c.validade_dias = max(0, int(val)) // 86400
            except ValueError:
                pass
        elif chave == "expires" and c.validade_dias is None:
            try:
                quando = parsedate_to_datetime(val)
                c.validade_dias = max(0, int((quando.timestamp() - time.time()) // 86400))
            except (TypeError, ValueError, IndexError, OverflowError):
                pass

    baixo = nome.lower()
    c.rastreador = next((rot for pref, rot in _RASTREADORES.items() if baixo == pref or baixo.startswith(pref) and pref.startswith("_")), None)
    # Token anti-CSRF é lido pelo JavaScript de propósito: sem HttpOnly é o certo.
    c.parece_sessao = (
        c.rastreador is None
        and not re.search(r"csrf|xsrf", nome, re.I)
        and bool(_NOME_SESSAO.search(nome))
        and (not nome.startswith("_") or bool(_NOME_SESSAO_FORTE.search(nome)))
    )

    if not https:
        c.problemas.append("enviado_sem_https")
    elif not c.seguro:
        c.problemas.append("sem_secure")
    if c.parece_sessao and not c.http_only:
        c.problemas.append("sessao_sem_httponly")
    if (c.same_site or "").lower() == "none" and not c.seguro:
        c.problemas.append("samesite_none_sem_secure")
    if c.dominio and not _dominio_casa(origem, c.dominio):
        c.problemas.append("dominio_alheio")
    if c.validade_dias is not None and c.validade_dias > 400:
        c.problemas.append("validade_longa")
    # O valor nunca é guardado — só a constatação de que carrega dado pessoal.
    claro = unquote(valor)
    if _EMAIL.search(claro) or _CPF.search(claro):
        c.problemas.append("dado_pessoal_no_valor")
    return c


# --------------------------------------------------------------------------- #
# Orquestração da visita
# --------------------------------------------------------------------------- #


def _url_inicial(ctx: ContextoURL) -> str:
    esquema = ctx.esquema if ctx.esquema in ("http", "https") else "https"
    autoridade = ctx.host_ascii + (f":{ctx.porta}" if ctx.porta else "")
    if ":" in ctx.host_ascii and not ctx.host_ascii.startswith("["):
        autoridade = f"[{ctx.host_ascii}]" + (f":{ctx.porta}" if ctx.porta else "")
    return f"{esquema}://{autoridade}{ctx.caminho or '/'}" + (f"?{ctx.query}" if ctx.query else "")


def _visitar(ctx: ContextoURL, timeout: float) -> ObservacaoHTTP:
    obs = ObservacaoHTTP()
    prazo = time.monotonic() + ORCAMENTO_SEGUNDOS
    url = _url_inicial(ctx)
    vistos: set[str] = set()
    tipo_salto = "http"

    for _ in range(MAX_SALTOS + 1):
        p = urlsplit(url)
        host = (p.hostname or "").lower()
        https = p.scheme == "https"
        salto = SaltoHTTP(url=_sem_query(url), host=host, https=https, tipo=tipo_salto)
        obs.saltos.append(salto)

        if p.scheme not in ("http", "https"):
            salto.erro = f"Esquema '{p.scheme}' recusado"
            obs.erro = "O redirecionamento aponta para um esquema que não é de site."
            return obs
        if url in vistos:
            salto.erro = "loop"
            obs.erro = "Os redirecionamentos voltam para um endereço já visitado (loop)."
            return obs
        vistos.add(url)
        if time.monotonic() > prazo:
            salto.erro = "tempo esgotado"
            obs.erro = "O destino demorou demais para responder."
            return obs

        try:
            try:
                status, cabecalhos, set_cookies, corpo = _requisitar(url, timeout, prazo, True)
                if https and obs.tls_verificado is None:
                    obs.tls_verificado = True
            except ssl.SSLCertVerificationError:
                # Mesmo critério do navegador: o aviso já sai na etapa de TLS.
                # Aqui só observamos o que a página entregaria a quem clicasse
                # em "continuar mesmo assim".
                obs.tls_verificado = False
                status, cabecalhos, set_cookies, corpo = _requisitar(url, timeout, prazo, False)
        except DestinoBloqueado as exc:
            salto.erro = f"bloqueado: {exc}"
            obs.erro = "Um dos saltos aponta para um destino interno ou porta fora da política."
            return obs
        except (OSError, ssl.SSLError, http.client.HTTPException, ValueError) as exc:
            salto.erro = type(exc).__name__
            obs.erro = "O destino não respondeu à visita controlada."
            return obs

        obs.realizada = True
        salto.status = status
        for bruto in set_cookies[:40]:
            c = _ler_cookie(bruto, host, https)
            if c is not None:
                obs.cookies.append(c)
        obs.rastreadores = sorted({*obs.rastreadores, *(c.rastreador for c in obs.cookies if c.rastreador)})

        local = cabecalhos.get("location")
        if status in _REDIRECTS and local:
            url = urljoin(url, local.strip())
            tipo_salto = "http"
            continue

        # destino final desta cadeia
        obs.url_final = _sem_query(url)
        obs.host_final = host
        obs.dominio_final = dominio_registravel(host) if host else None
        obs.status_final = status
        obs.tipo_conteudo = (cabecalhos.get("content-type") or "").split(";")[0].strip() or None
        obs.servidor = (cabecalhos.get("server") or cabecalhos.get("x-powered-by") or "")[:80] or None
        obs.cabecalhos = {
            chave: (cabecalhos.get(nome) or None) and cabecalhos[nome][:200]
            for chave, nome in CABECALHOS_SEGURANCA.items()
        }
        disposicao = cabecalhos.get("content-disposition", "")
        tipo = (obs.tipo_conteudo or "").lower()
        if "attachment" in disposicao.lower() or (tipo and "html" not in tipo and not tipo.startswith(("text/", "image/", "application/json", "application/xml"))):
            obs.baixa_arquivo = True
            m = re.search(r"filename\*?=(?:UTF-8'')?\"?([^\";]+)", disposicao, re.I)
            obs.nome_arquivo = (m.group(1)[:80] if m else urlsplit(url).path.rsplit("/", 1)[-1][:80]) or None

        if corpo:
            obs.bytes_lidos = len(corpo)
            proximo = _ler_pagina(obs, corpo, url)
            if proximo and len(obs.saltos) <= MAX_SALTOS:
                tipo_salto, _, destino = proximo.partition(":")
                destino_host = _host_de(destino)
                # Só seguimos meta/JS que troquem de site; o mesmo site é navegação comum.
                if destino_host and not _mesmo_site(destino_host, obs.dominio_final or ""):
                    url = destino
                    # zera o que era da página intermediária
                    obs.formularios, obs.scripts_externos, obs.iframes_externos = [], [], []
                    obs.iframes_ocultos, obs.links_executaveis = [], []
                    continue
        return obs

    obs.erro = f"Mais de {MAX_SALTOS} redirecionamentos — a visita foi interrompida."
    return obs


async def visitar(ctx: ContextoURL, timeout: float = 6.0) -> ObservacaoHTTP:
    """Executa a visita controlada sem bloquear o laço de eventos."""
    try:
        return await asyncio.wait_for(
            asyncio.to_thread(_visitar, ctx, timeout), timeout=ORCAMENTO_SEGUNDOS + timeout
        )
    except asyncio.TimeoutError:
        return ObservacaoHTTP(erro="O destino demorou demais para responder.")


# --------------------------------------------------------------------------- #
# Achados
# --------------------------------------------------------------------------- #


def _marca_no_titulo(titulo: str, dominio: str) -> str | None:
    compacto = re.sub(r"[^a-z0-9]", "", _sem_acento(titulo).lower())
    for marca, oficiais in MARCAS_OFICIAIS.items():
        if marca in _MARCAS_PALAVRA_COMUM or marca not in compacto:
            continue
        if any(dominio == o or dominio.endswith("." + o) for o in oficiais):
            continue
        return marca
    return None


def achados_da_visita(ctx: ContextoURL, obs: ObservacaoHTTP) -> list[Achado]:
    """Traduz a visita em sinais de risco explicáveis."""
    achados: list[Achado] = []
    if not obs.saltos:
        return achados

    origem = ctx.dominio_registravel
    redirecionamentos = obs.saltos[1:]
    final = obs.dominio_final

    # ── redirecionamentos
    # Link que já nasce apontando para rede interna é tratado na sintaxe
    # (IP literal etc.); aqui só interessa quando um *salto* leva até lá.
    if obs.erro and "interno" in obs.erro and len(obs.saltos) > 1:
        achados.append(Achado(
            codigo="redirecionamento_bloqueado",
            titulo="O link redireciona para um destino proibido",
            severidade=Severidade.ALTA,
            detalhe="Um dos saltos aponta para a rede interna, um endereço especial ou uma porta fora do padrão. Sites legítimos não fazem isso.",
            recomendacao="Não abra o link: esse comportamento é típico de armadilha.",
            evidencia={"saltos": [s.url for s in obs.saltos]},
        ))
    if obs.erro and "esquema" in obs.erro:
        achados.append(Achado(
            codigo="redirecionamento_esquema_perigoso",
            titulo="O redirecionamento leva a um esquema que não é de site",
            severidade=Severidade.ALTA,
            detalhe="Depois de abrir, o link tenta levar o navegador a algo como javascript:, data: ou file:.",
            recomendacao="Não abra o link.",
            evidencia={"salto": obs.saltos[-1].url},
        ))
    if obs.erro and "loop" in obs.erro:
        achados.append(Achado(
            codigo="redirecionamento_em_loop",
            titulo="Redirecionamentos em círculo",
            severidade=Severidade.MEDIA,
            detalhe="O link fica pulando entre os mesmos endereços. Pode ser site quebrado ou cloaking (mostrar conteúdo diferente para robôs).",
            recomendacao="Desconfie e não insista pelo link.",
            evidencia={"saltos": [s.url for s in obs.saltos]},
        ))
    if len(redirecionamentos) >= 4 or (obs.erro and "Mais de" in obs.erro):
        achados.append(Achado(
            codigo="redirecionamentos_excessivos",
            titulo=f"Muitos redirecionamentos ({len(redirecionamentos)})",
            severidade=Severidade.MEDIA,
            detalhe="Cadeias longas de redirecionamento servem para despistar filtros e esconder o destino real.",
            recomendacao="Confira o destino final abaixo antes de confiar no link.",
            evidencia={"saltos": [s.url for s in obs.saltos]},
        ))
    for anterior, seguinte in zip(obs.saltos, obs.saltos[1:]):
        if anterior.https and not seguinte.https:
            achados.append(Achado(
                codigo="redirecionamento_rebaixa_http",
                titulo="O link sai de HTTPS e cai em HTTP",
                severidade=Severidade.ALTA,
                detalhe=f"O salto de {anterior.host} para {seguinte.host} abandona a criptografia: o que for digitado no destino trafega em texto puro.",
                recomendacao="Não digite nenhum dado no destino.",
                evidencia={"de": anterior.url, "para": seguinte.url},
            ))
            break
    if final and origem and final != origem:
        encurtado = ctx.dominio_registravel in ENCURTADORES or ctx.host_ascii in ENCURTADORES
        achados.append(Achado(
            codigo="destino_em_outro_dominio",
            titulo=f"O link leva, na verdade, para {final}",
            severidade=Severidade.INFO if encurtado else Severidade.MEDIA,
            detalhe=(
                f"Ao abrir, '{origem}' redireciona para '{final}'"
                + (" — o encurtador escondia este destino." if encurtado else ". O endereço que você vê não é o que vai abrir.")
            ),
            recomendacao=f"Avalie o domínio {final}, não o do link recebido.",
            evidencia={"origem": origem, "destino": final, "saltos": [s.url for s in obs.saltos]},
        ))
    if any(s.tipo in ("meta", "js") for s in obs.saltos):
        achados.append(Achado(
            codigo="redirecionamento_escondido",
            titulo="Redirecionamento feito por dentro da página",
            severidade=Severidade.BAIXA,
            detalhe="A página não redireciona pelo servidor, e sim por meta-refresh ou JavaScript — técnica usada para escapar de filtros que só leem o cabeçalho HTTP.",
            recomendacao="Sinal fraco sozinho; pesa junto com o destino final.",
            evidencia={"tipos": [s.tipo for s in obs.saltos]},
        ))

    if not obs.realizada or obs.status_final is None:
        return achados

    https_final = bool(obs.saltos and obs.saltos[-1].https)

    # ── download automático
    if obs.baixa_arquivo:
        nome = obs.nome_arquivo or ""
        tipo = (obs.tipo_conteudo or "").lower()
        executavel = any(nome.lower().endswith(ext) for ext in EXTENSOES_EXECUTAVEIS) or any(
            t in tipo for t in ("x-msdownload", "x-msdos-program", "vnd.android.package-archive", "x-msi", "java-archive"))
        compactado = nome.lower().endswith((".zip", ".rar", ".7z", ".gz", ".tar")) or any(
            t in tipo for t in ("zip", "x-rar", "x-7z", "octet-stream"))
        achados.append(Achado(
            codigo="download_automatico",
            titulo="O link baixa um arquivo" + (" executável" if executavel else ""),
            severidade=Severidade.ALTA if executavel else Severidade.MEDIA if compactado else Severidade.BAIXA,
            detalhe=f"Em vez de uma página, o servidor entrega um arquivo ({obs.tipo_conteudo or 'tipo desconhecido'}{', ' + nome if nome else ''}). O Spectra não baixou o conteúdo.",
            recomendacao="Não abra arquivos recebidos por link, principalmente .exe, .apk, .msi, .bat ou .zip.",
            evidencia={"tipo": obs.tipo_conteudo, "arquivo": nome or None},
        ))

    # ── cookies
    sessao_exposta = [c.nome for c in obs.cookies if {"sessao_sem_httponly"} & set(c.problemas) or (c.parece_sessao and "sem_secure" in c.problemas)]
    if sessao_exposta:
        achados.append(Achado(
            codigo="cookie_sessao_exposto",
            titulo="Cookie de sessão sem proteção",
            severidade=Severidade.MEDIA,
            detalhe=f"Cookie(s) com cara de sessão/autenticação sem HttpOnly ou sem Secure: {', '.join(sessao_exposta[:5])}. Um script malicioso ou uma rede insegura pode roubá-los e sequestrar a conta.",
            recomendacao="Evite fazer login nesse site; se for o dono, marque os cookies como Secure e HttpOnly.",
            evidencia={"cookies": sessao_exposta[:10]},
        ))
    em_http = [c.nome for c in obs.cookies if "enviado_sem_https" in c.problemas]
    if em_http:
        achados.append(Achado(
            codigo="cookie_em_http",
            titulo="Cookies entregues sem criptografia",
            severidade=Severidade.MEDIA,
            detalhe=f"{len(em_http)} cookie(s) foram criados em conexão HTTP pura e podem ser lidos por qualquer um no caminho: {', '.join(em_http[:5])}.",
            recomendacao="Não faça login em páginas sem cadeado.",
            evidencia={"cookies": em_http[:10]},
        ))
    sem_secure = [c.nome for c in obs.cookies if "sem_secure" in c.problemas and c.nome not in sessao_exposta]
    if sem_secure:
        achados.append(Achado(
            codigo="cookie_sem_secure",
            titulo="Cookies sem a flag Secure",
            severidade=Severidade.BAIXA,
            detalhe=f"O site usa HTTPS, mas {len(sem_secure)} cookie(s) também seriam enviados por HTTP: {', '.join(sem_secure[:5])}.",
            recomendacao="Sinal de configuração descuidada, não de fraude.",
            evidencia={"cookies": sem_secure[:10]},
        ))
    samesite = [c.nome for c in obs.cookies if "samesite_none_sem_secure" in c.problemas]
    if samesite:
        achados.append(Achado(
            codigo="cookie_samesite_inseguro",
            titulo="Cookie liberado para outros sites sem Secure",
            severidade=Severidade.MEDIA,
            detalhe=f"SameSite=None sem Secure: {', '.join(samesite[:5])}. O cookie viaja em requisições vindas de qualquer site, o que facilita CSRF e rastreamento.",
            recomendacao="Navegadores modernos já recusam esse cookie; é sinal de site desatualizado.",
            evidencia={"cookies": samesite[:10]},
        ))
    alheio = [f"{c.nome} → {c.dominio}" for c in obs.cookies if "dominio_alheio" in c.problemas]
    if alheio:
        achados.append(Achado(
            codigo="cookie_dominio_alheio",
            titulo="Tentativa de criar cookie para outro domínio",
            severidade=Severidade.ALTA,
            detalhe=f"O servidor tentou gravar cookie em nome de outro domínio: {', '.join(alheio[:4])}. O navegador recusa, mas é técnica de fraude (cookie stuffing) ou de sequestro de sessão.",
            recomendacao="Desconfie do link.",
            evidencia={"cookies": alheio[:10]},
        ))
    pessoal = [c.nome for c in obs.cookies if "dado_pessoal_no_valor" in c.problemas]
    if pessoal:
        achados.append(Achado(
            codigo="cookie_com_dado_pessoal",
            titulo="Cookie carrega dado pessoal em texto claro",
            severidade=Severidade.MEDIA,
            detalhe=f"O valor de {', '.join(pessoal[:4])} contém algo com formato de e-mail ou CPF. O Spectra não guardou o valor.",
            recomendacao="Dado pessoal em cookie fica exposto a scripts e a quem tiver acesso ao aparelho.",
            evidencia={"cookies": pessoal[:10]},
        ))
    intermediarios = sorted({c.origem for c in obs.cookies if final and not _mesmo_site(c.origem, final)})
    if intermediarios:
        achados.append(Achado(
            codigo="cookies_de_intermediario",
            titulo="Cookies criados no meio do caminho",
            severidade=Severidade.BAIXA,
            detalhe=f"Antes de chegar ao destino, {', '.join(intermediarios[:4])} gravou cookies no navegador. É assim que redes de rastreamento e afiliados marcam quem clicou.",
            recomendacao="Prefira acessar o site digitando o endereço oficial.",
            evidencia={"hosts": intermediarios[:10]},
        ))
    if obs.rastreadores:
        achados.append(Achado(
            codigo="rastreadores_sem_consentimento",
            titulo=f"Rastreadores carregados de cara ({len(obs.rastreadores)})",
            severidade=Severidade.INFO,
            detalhe=f"Já na primeira visita, sem nenhum clique de consentimento: {', '.join(obs.rastreadores[:6])}. Pela LGPD, rastreamento de publicidade deveria esperar o seu aceite.",
            recomendacao="Não é sinal de golpe; é sinal de quanto o site coleta.",
            evidencia={"rastreadores": obs.rastreadores},
        ))
    longos = [c.nome for c in obs.cookies if "validade_longa" in c.problemas]
    if longos:
        achados.append(Achado(
            codigo="cookie_validade_longa",
            titulo="Cookies com validade de anos",
            severidade=Severidade.INFO,
            detalhe=f"{', '.join(longos[:5])} pedem para ficar mais de 400 dias no navegador (os navegadores cortam nesse limite).",
            recomendacao="Comum em rastreamento de longo prazo.",
            evidencia={"cookies": longos[:10]},
        ))

    # ── cabeçalhos
    if obs.status_final < 400 and not obs.baixa_arquivo:
        if https_final and not obs.cabecalhos.get("hsts"):
            achados.append(Achado(
                codigo="sem_hsts",
                titulo="O site não exige HTTPS (sem HSTS)",
                severidade=Severidade.BAIXA,
                detalhe="Sem o cabeçalho Strict-Transport-Security, uma rede maliciosa pode rebaixar a conexão para HTTP na próxima visita.",
                recomendacao="Higiene de configuração: sozinho, não indica fraude.",
                evidencia={"hsts": None},
            ))
        csp = (obs.cabecalhos.get("csp") or "").lower()
        anti_frame = bool(obs.cabecalhos.get("anti_frame")) or "frame-ancestors" in csp
        faltando = [rot for rot, ok in (
            ("CSP", bool(csp)), ("X-Content-Type-Options", bool(obs.cabecalhos.get("nosniff"))),
            ("anti-frame", anti_frame), ("Referrer-Policy", bool(obs.cabecalhos.get("referrer"))),
            ("Permissions-Policy", bool(obs.cabecalhos.get("permissions"))),
        ) if not ok]
        if faltando:
            achados.append(Achado(
                codigo="cabecalhos_seguranca_ausentes",
                titulo=f"Faltam {len(faltando)} de 5 cabeçalhos de segurança",
                severidade=Severidade.BAIXA if len(faltando) >= 4 else Severidade.INFO,
                detalhe=f"Ausentes: {', '.join(faltando)}. Esses cabeçalhos limitam scripts injetados, clickjacking e vazamento de dados.",
                recomendacao="Ausência não comprova golpe, mas sites de fachada quase nunca os configuram.",
                evidencia={"ausentes": faltando},
            ))
        if obs.servidor and re.search(r"\d+\.\d+", obs.servidor):
            achados.append(Achado(
                codigo="servidor_expoe_versao",
                titulo="O servidor anuncia a versão do software",
                severidade=Severidade.INFO,
                detalhe=f"Cabeçalho Server/X-Powered-By: '{obs.servidor}'. Facilita para atacantes acharem falhas conhecidas.",
                recomendacao="Higiene de configuração.",
                evidencia={"servidor": obs.servidor},
            ))
    elif obs.status_final >= 400:
        achados.append(Achado(
            codigo="pagina_com_erro",
            titulo=f"O destino respondeu com erro {obs.status_final}",
            severidade=Severidade.INFO,
            detalhe="A página não existe mais, está bloqueada ou recusou robôs. Golpes derrubados costumam responder assim.",
            recomendacao="Se alguém insiste que você abra esse link, desconfie.",
            evidencia={"status": obs.status_final},
        ))

    # ── conteúdo da página
    tem_senha = any(f.campos_senha for f in obs.formularios)
    tem_sensivel = any(f.campos_sensiveis for f in obs.formularios)
    if tem_senha and not https_final:
        achados.append(Achado(
            codigo="senha_em_http",
            titulo="Pede senha numa página sem criptografia",
            severidade=Severidade.ALTA,
            detalhe="Há um campo de senha numa página servida por HTTP: a senha viaja em texto puro.",
            recomendacao="Nunca digite senha aqui.",
            evidencia={"formularios": len(obs.formularios)},
        ))
    inseguros = [f for f in obs.formularios if f.envio_inseguro and (f.campos_senha or f.campos_sensiveis or https_final)]
    if inseguros:
        achados.append(Achado(
            codigo="formulario_envio_inseguro",
            titulo="Formulário envia os dados sem criptografia",
            severidade=Severidade.ALTA,
            detalhe=f"O formulário manda o que você digitar para {inseguros[0].acao} — sem HTTPS ou por um esquema estranho.",
            recomendacao="Não preencha.",
            evidencia={"acao": inseguros[0].acao},
        ))
    terceiros = [f for f in obs.formularios if f.envia_para_terceiro]
    if terceiros:
        critico = any(f.campos_senha or f.campos_sensiveis for f in terceiros)
        achados.append(Achado(
            codigo="formulario_para_outro_dominio",
            titulo="Formulário envia os dados para outro site" + (" (com senha/dados sensíveis)" if critico else ""),
            severidade=Severidade.ALTA if critico else Severidade.BAIXA,
            detalhe=f"A página está em {final}, mas o formulário entrega o conteúdo para {terceiros[0].destino_host}. Kits de phishing coletam senhas exatamente assim.",
            recomendacao="Não preencha nada nessa página." if critico else "Pode ser um serviço de newsletter; confira antes de preencher.",
            evidencia={"destinos": sorted({f.destino_host or '' for f in terceiros})[:5]},
        ))
    if tem_sensivel:
        campos = sorted({c for f in obs.formularios for c in f.campos_sensiveis})
        achados.append(Achado(
            codigo="coleta_dados_sensiveis",
            titulo="A página pede dados financeiros ou de identidade",
            severidade=Severidade.MEDIA,
            detalhe=f"Campos identificados: {', '.join(campos[:6])}. Combinado com outros sinais, é o formato clássico de golpe de 'atualização cadastral'.",
            recomendacao="Bancos e órgãos públicos não pedem cartão, CVV ou token por link.",
            evidencia={"campos": campos[:10]},
        ))
    if obs.titulo and final:
        marca = _marca_no_titulo(obs.titulo, final)
        if marca and (tem_senha or tem_sensivel):
            achados.append(Achado(
                codigo="pagina_imita_marca",
                titulo=f"A página se apresenta como '{marca}' fora do domínio oficial",
                severidade=Severidade.CRITICA,
                detalhe=f"O título da página é '{obs.titulo}' e ela pede senha ou dados sensíveis, mas está hospedada em {final}, que não pertence à marca.",
                recomendacao="É phishing. Não digite nada e denuncie.",
                evidencia={"titulo": obs.titulo, "marca": marca, "dominio": final},
            ))
        elif marca and _ISCAS_TITULO.search(obs.titulo):
            achados.append(Achado(
                codigo="pagina_imita_marca",
                titulo=f"O título cita '{marca}' fora do domínio oficial",
                severidade=Severidade.MEDIA,
                detalhe=f"O título '{obs.titulo}' usa o nome de uma marca conhecida com palavra de acesso/conta, num domínio ({final}) que não é dela.",
                recomendacao="Confirme o endereço oficial da empresa antes de continuar.",
                evidencia={"titulo": obs.titulo, "marca": marca, "dominio": final},
            ))
    if obs.iframes_ocultos:
        achados.append(Achado(
            codigo="iframe_oculto",
            titulo="Página carrega outro site escondido",
            severidade=Severidade.MEDIA,
            detalhe=f"Iframe invisível apontando para {', '.join(obs.iframes_ocultos[:3])}. Técnica usada para fraude de cliques, rastreamento e ataques silenciosos.",
            recomendacao="Desconfie da página.",
            evidencia={"iframes": obs.iframes_ocultos[:10]},
        ))
    if obs.minerador:
        achados.append(Achado(
            codigo="minerador_cripto",
            titulo="Script de mineração de criptomoeda",
            severidade=Severidade.ALTA,
            detalhe="A página referencia um minerador conhecido: ela usaria o processador do seu aparelho sem pedir.",
            recomendacao="Feche a página.",
            evidencia={},
        ))
    if obs.script_ofuscado:
        achados.append(Achado(
            codigo="script_ofuscado",
            titulo="JavaScript propositalmente embaralhado",
            severidade=Severidade.MEDIA,
            detalhe="Há código montado com eval/atob/fromCharCode ou longas sequências codificadas — forma comum de esconder redirecionamentos e roubo de dados de filtros.",
            recomendacao="Sozinho não condena, mas é raro em sites legítimos de pequeno porte.",
            evidencia={},
        ))
    if obs.recursos_http:
        achados.append(Achado(
            codigo="conteudo_misto",
            titulo="Página segura carregando recursos inseguros",
            severidade=Severidade.BAIXA,
            detalhe=f"{obs.recursos_http} recurso(s) vêm por HTTP numa página HTTPS: quem estiver na mesma rede pode trocá-los.",
            recomendacao="Higiene de configuração.",
            evidencia={"quantidade": obs.recursos_http},
        ))
    if obs.links_executaveis:
        achados.append(Achado(
            codigo="pagina_oferece_executavel",
            titulo="A página oferece programas para baixar",
            severidade=Severidade.MEDIA,
            detalhe=f"Links para: {', '.join(obs.links_executaveis[:4])}. Golpes de 'atualize seu app' entregam malware assim.",
            recomendacao="Instale aplicativos só pela loja oficial.",
            evidencia={"arquivos": obs.links_executaveis[:10]},
        ))

    return achados


def rebaixa_sem_https(ctx: ContextoURL, obs: ObservacaoHTTP | None) -> bool:
    """O link é http://, mas o próprio site sobe para https:// no primeiro salto."""
    if obs is None or ctx.esquema != "http" or len(obs.saltos) < 2:
        return False
    primeiro, segundo = obs.saltos[0], obs.saltos[1]
    return (not primeiro.https and segundo.https and segundo.tipo == "http"
            and _mesmo_site(segundo.host, ctx.dominio_registravel)
            and all(s.https for s in obs.saltos[1:]))

"""Aplicação web do Spectra Link Guard.

Serve duas coisas:

  * a API JSON (``/api/...``) que expõe o analisador passivo;
  * o painel estático (``/``), a versão funcional do protótipo do Stitch.

Rodar em desenvolvimento::

    uvicorn spectra_link_guard.web.app:app --reload --port 8000

A análise usa a configuração padrão — ou seja, **com** handshake TLS e **com**
consulta às listas públicas de reputação. O modo offline continua disponível
por requisição (campo ``offline`` do corpo), mas não é o padrão.
"""

from __future__ import annotations

import asyncio
import logging
import re
import time
from collections import deque
from contextlib import asynccontextmanager
from dataclasses import dataclass
from pathlib import Path
from threading import Lock
from typing import Any, Literal

from fastapi import FastAPI, HTTPException, Path as ParamPath, Request, Response
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .. import __version__
from ..analisador import ConfiguracaoLinkGuard, LinkGuard
from ..auth import bd as bd_auth
from ..auth import router as router_auth
from ..auth import usuario_atual
from . import acessos, admin, analises, assistente, comunidade, explorar, desafios, interacoes, voz
from .protecao import ProtecaoHTTP, NONCE
from ..auth import protecao as protecao_auth
from ..auth import papeis
from ..auth import correio
from threading import BoundedSemaphore

#: O front mora fora do pacote, em frontend/. O caminho sobe de
#: backend/spectra_link_guard/web/ até a raiz do repositório.
RAIZ_REPO = Path(__file__).resolve().parents[3]
ESTATICOS = RAIZ_REPO / "frontend" / "static"

#: Ativos que toda página carrega; entram no cache-busting de _pagina().
_ATIVOS_BASE = (
    "tokens.css", "rodape.css", "animacoes.css",
    "movimento.js", "acessibilidade.js", "animacoes.js",
    "conta.css", "conta.js",
)

#: Ativos das telas com menu lateral (painel).
_ATIVOS_PAINEL = _ATIVOS_BASE + ("laudo.css", "menu.js")

#: Partes de HTML compartilhadas, encaixadas por _pagina() no lugar de
#: <!--PARCIAL:nome-->. Ficam fora de static/: não são servidas sozinhas.
PARCIAIS = RAIZ_REPO / "frontend" / "parciais"
_MARCADOR_PARCIAL = re.compile(r"<!--PARCIAL:([a-z-]+)-->")

#: Limite por IP: a análise consome cota de APIs de terceiros e abre uma
#: conexão TLS por chamada, então o endpoint precisa de freio.
_JANELA_S = 300.0
_MAX_POR_JANELA = 30


@dataclass
class _Limitador:
    """Janela deslizante simples, em memória. Suficiente para um processo só.

    Em produção com várias réplicas, troque por Redis ou pelo rate limit do
    proxy reverso (nginx / Cloudflare).
    """

    janela: float = _JANELA_S
    maximo: int = _MAX_POR_JANELA

    def __post_init__(self) -> None:
        self._por_ip: dict[str, deque[float]] = {}
        self._trava = Lock()

    def permitido(self, ip: str) -> bool:
        agora = time.monotonic()
        with self._trava:
            marcas = self._por_ip.setdefault(ip, deque())
            while marcas and agora - marcas[0] > self.janela:
                marcas.popleft()
            if len(marcas) >= self.maximo:
                return False
            marcas.append(agora)
            return True


limitador = _Limitador()
#: O chat da página inicial é público e cada pergunta custa uma chamada ao
#: modelo: freio próprio, separado do da análise.
limitador_chat = _Limitador(maximo=40)
#: Cada "Ouvir" gasta cota do Azure Speech: freio por conta, não por IP.
limitador_voz = _Limitador(maximo=25)
#: Cada áudio enviado ao Spec também gasta cota (reconhecimento de fala).
limitador_escuta = _Limitador(maximo=20)
guard = LinkGuard()
registro = logging.getLogger("spectra.web")
_CONEXOES=BoundedSemaphore(6)


def _usuario_ou_401(request: Request) -> dict[str, Any]:
    """Dono da sessão, ou 401: o histórico é sempre de alguém."""
    usuario = usuario_atual(request.cookies.get("spectra_sessao"))
    if usuario is None:
        raise HTTPException(status_code=401, detail="Entre na sua conta para ver o histórico.")
    return usuario


@asynccontextmanager
async def ciclo_de_vida(_: FastAPI):
    """Prepara o banco na subida e limpa sessões vencidas."""
    bd_auth.preparar()
    protecao_auth.validar_configuracao()
    bd_auth.limpar_sessoes_vencidas()
    # Sem shell na hospedagem e sem disco persistente, o admin precisa nascer
    # a cada subida; sem as variáveis de ambiente, isto não faz nada.
    from .. import admin as _admin
    _admin.semear_do_ambiente()
    yield


app = FastAPI(
    docs_url=None,
    redoc_url=None,
    lifespan=ciclo_de_vida,
    title="Spectra Link Guard",
    version=__version__,
    description=(
        "Análise passiva de risco de links para proteção ao consumidor. "
        "Não realiza invasão, varredura de portas nem exploração de falhas."
    ),
)
app.add_middleware(ProtecaoHTTP)


@app.get('/docs', include_in_schema=False)
async def documentacao():
    from fastapi.openapi.docs import get_swagger_ui_html
    resposta = get_swagger_ui_html(openapi_url='/openapi.json', title='Spectra — API', swagger_favicon_url='/static/favicon-spectra.png')
    return HTMLResponse(resposta.body.decode().replace('<script', f'<script nonce="{NONCE.get()}"'))


app.include_router(router_auth, tags=["acesso"])
app.include_router(comunidade.router, tags=["comunidade"])
app.include_router(explorar.router, tags=["explorar"])
app.include_router(desafios.router, tags=["desafios"])
app.include_router(interacoes.router, tags=["interações"])
app.include_router(admin.router, tags=["admin"])


class PedidoAnalise(BaseModel):
    url: str = Field(min_length=1, max_length=2048, description="Link a analisar")
    offline: bool = Field(
        default=False,
        description="Se verdadeiro, só a etapa sintática: não abre conexão nem consulta APIs.",
    )


@app.post("/api/analisar", summary="Analisa um link de forma passiva")
async def analisar(pedido: PedidoAnalise, request: Request) -> dict[str, Any]:
    ip = request.client.host if request.client else "desconhecido"
    if not limitador.permitido(ip):
        raise HTTPException(
            status_code=429,
            detail="Muitas análises em pouco tempo. Aguarde alguns minutos.",
        )

    if pedido.offline:
        config = ConfiguracaoLinkGuard.do_ambiente(
            verificar_tls=False, verificar_reputacao=False, verificar_registro=False,
            verificar_http=False,
        )
        relatorio = await LinkGuard(config).analisar(pedido.url)
    else:
        if not _CONEXOES.acquire(blocking=False):
            raise HTTPException(429,'Muitas análises em andamento. Tente novamente.')
        try: relatorio = await guard.analisar(pedido.url)
        finally: _CONEXOES.release()

    # Sem sessão (CLI, testes, integração) a análise funciona, mas não é salva.
    usuario = usuario_atual(request.cookies.get("spectra_sessao"))
    if usuario is not None:
        await asyncio.to_thread(analises.registrar, usuario["id"], relatorio)
    return relatorio.to_dict()


@app.get("/api/painel", summary="Indicadores do usuário")
async def painel(request: Request) -> dict[str, Any]:
    usuario = _usuario_ou_401(request)
    return await asyncio.to_thread(analises.resumo, usuario["id"])


@app.get("/api/painel/historico", summary="Histórico completo do usuário")
async def historico_completo(request: Request) -> dict[str, Any]:
    """Todas as análises guardadas (até 500), para busca e filtro na tela de Histórico."""
    usuario = _usuario_ou_401(request)
    return {"itens": await asyncio.to_thread(analises.listar, usuario["id"])}


@app.get("/api/painel/estatisticas", summary="Números da Visão geral")
async def estatisticas(request: Request) -> dict[str, Any]:
    usuario = _usuario_ou_401(request)
    return await asyncio.to_thread(analises.estatisticas, usuario["id"])


@app.delete("/api/painel", status_code=204, summary="Apaga todo o histórico do usuário")
async def apagar_historico(request: Request) -> Response:
    usuario = _usuario_ou_401(request)
    await asyncio.to_thread(analises.remover_todas, usuario["id"])
    return Response(status_code=204)


@app.delete(
    "/api/painel/{item_id}",
    status_code=204,
    summary="Remove uma análise do histórico do usuário",
)
async def remover_do_historico(
    request: Request,
    item_id: str = ParamPath(min_length=1, max_length=32, pattern=r"^[0-9a-f]+$"),
) -> Response:
    usuario = _usuario_ou_401(request)
    # 404 também quando o item é de outra pessoa: não revela que ele existe.
    if not await asyncio.to_thread(analises.remover, usuario["id"], item_id):
        raise HTTPException(status_code=404, detail="Entrada não encontrada.")
    return Response(status_code=204)


class MensagemChat(BaseModel):
    papel: Literal["usuario", "assistente"]
    texto: str = Field(min_length=1, max_length=8000)


class PedidoAssistente(BaseModel):
    contexto: Literal["inicio", "laudo"] = "inicio"
    historico: list[MensagemChat] = Field(min_length=1, max_length=20)
    laudo: dict[str, Any] | None = None


@app.post("/api/assistente", summary="Conversa com o assistente (IA, em streaming)")
async def conversar(pedido: PedidoAssistente, request: Request) -> StreamingResponse:
    """Responde em texto puro, pedaço a pedaço.

    503 quando não há IA configurada: o navegador cai nas respostas por regra.
    """
    if not assistente.disponivel():
        raise HTTPException(status_code=503, detail="Assistente com IA não configurado.")

    ip = request.client.host if request.client else "desconhecido"
    if not limitador_chat.permitido(ip):
        raise HTTPException(
            status_code=429,
            detail="Muitas perguntas em pouco tempo. Aguarde alguns minutos.",
        )

    gerador = assistente.responder(
        pedido.contexto,
        [m.model_dump() for m in pedido.historico],
        pedido.laudo if pedido.contexto == "laudo" else None,
    )
    # O primeiro pedaço é esperado aqui: chave inválida, cota estourada ou
    # rede fora viram um status de erro de verdade, e não um 200 truncado.
    try:
        primeiro = await anext(gerador, "")
    except Exception as erro:
        registro.warning("assistente falhou antes de responder: %s", erro)
        raise HTTPException(status_code=502, detail="O assistente não respondeu agora.")

    async def corpo():
        yield primeiro
        try:
            async for pedaco in gerador:
                yield pedaco
        except Exception as erro:
            registro.warning("assistente caiu no meio da resposta: %s", erro)
            yield "\n\n(A resposta foi interrompida. Tente de novo.)"

    return StreamingResponse(
        corpo(),
        media_type="text/plain; charset=utf-8",
        headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
    )


class PedidoVoz(BaseModel):
    texto: str = Field(min_length=1, max_length=8000)


@app.post("/api/assistente/voz", summary="Resposta do assistente falada pelo Spec (MP3)")
async def falar(pedido: PedidoVoz, request: Request) -> Response:
    """Voz neural do mascote (Azure AI Speech). Exige conta: a cota é paga
    por caractere. 503 quando não configurada: o navegador usa a voz local."""
    usuario = usuario_atual(request.cookies.get("spectra_sessao"))
    if usuario is None:
        raise HTTPException(status_code=401, detail="Entre na sua conta para ouvir o Spec.")
    if not voz.configurado():
        raise HTTPException(status_code=503, detail="Voz do mascote não configurada.")
    if not limitador_voz.permitido(f"conta:{usuario['id']}"):
        raise HTTPException(status_code=429, detail="Muitos áudios em pouco tempo. Aguarde alguns minutos.")
    texto = voz.limpar(pedido.texto)
    if not texto:
        raise HTTPException(status_code=422, detail="Não há texto para falar.")
    try:
        audio = await voz.sintetizar(texto)
    except Exception as erro:
        # Só o tipo do erro: a chave e o texto nunca vão para o log.
        registro.warning("voz do mascote falhou: %s", type(erro).__name__)
        raise HTTPException(status_code=502, detail="A voz do Spec não respondeu agora.")
    return Response(audio, media_type="audio/mpeg", headers={"Cache-Control": "no-store"})


@app.post("/api/assistente/ouvir", summary="Transcreve o que a pessoa falou para o Spec")
async def ouvir(request: Request) -> dict[str, str]:
    """Recebe WAV (mono, 16 kHz, até 30 s) e devolve {"texto": ...}.

    Transcreve com o Azure AI Speech (mesma chave da voz) e, sem ele, com o
    Gemini que já responde o chat. Vale também para visitantes, com limite por
    conta ou por IP. O áudio não é gravado em lugar nenhum."""
    if not voz.escuta_disponivel():
        raise HTTPException(status_code=503, detail="Reconhecimento de voz não configurado.")
    usuario = usuario_atual(request.cookies.get("spectra_sessao"))
    ip = request.client.host if request.client else "desconhecido"
    quem = f"conta:{usuario['id']}" if usuario else f"ip:{ip}"
    if not limitador_escuta.permitido(quem):
        raise HTTPException(status_code=429, detail="Muitos áudios em pouco tempo. Aguarde alguns minutos.")
    audio = await request.body()
    if not voz.wav_valido(audio):
        raise HTTPException(status_code=415, detail="Envie o áudio gravado pelo próprio chat (WAV, até 30 segundos).")
    try:
        texto = await (voz.transcrever(audio) if voz.configurado() else voz.transcrever_gemini(audio))
    except Exception as erro:
        registro.warning("reconhecimento de voz falhou: %s", type(erro).__name__)
        raise HTTPException(status_code=502, detail="Não consegui ouvir agora. Tente de novo ou digite.")
    return {"texto": texto}


@app.get("/api/saude", summary="Estado do serviço e dos provedores")
async def saude() -> dict[str, Any]:
    cfg = guard.config
    return {
        "versao": __version__,
        "modo": "online",
        "verificar_tls": cfg.verificar_tls,
        "verificar_reputacao": cfg.verificar_reputacao,
        "visita_controlada": cfg.verificar_http,
        # Só o tipo: a URL do banco (com senha) nunca sai do servidor.
        "banco": "postgres" if bd_auth.url_postgres() else "sqlite",
        "email": correio.configurado(),
        # Apenas se a chave existe — o valor nunca é exposto.
        "provedores": {
            "google_safe_browsing": bool(cfg.chave_gsb),
            "virustotal": bool(cfg.chave_vt),
            "phishtank": bool(cfg.chave_phishtank or cfg.phishtank_sem_chave),
            "urlhaus": bool(cfg.chave_urlhaus),
        },
        "assistente_ia": assistente.disponivel(),
        "voz_mascote": voz.configurado(),
        "escuta_mascote": voz.escuta_disponivel(),
    }


#: Frases padrão do Starlette (inglês) que chegam ao usuário.
_FRASES_HTTP = {"Not Found": "Não encontrado.", "Method Not Allowed": "Método não permitido."}


@app.exception_handler(StarletteHTTPException)
async def erro_json(request: Request, exc: StarletteHTTPException) -> Response:
    # Rotas inexistentes de página ganham a página do site; a API segue em JSON.
    if exc.status_code == 404 and not request.url.path.startswith(("/api/", "/static/")):
        pagina = _pagina("nao-encontrado.html", *_ATIVOS_BASE, "laudo.css")
        pagina.status_code = 404
        return pagina
    detalhe = _FRASES_HTTP.get(exc.detail, exc.detail) if isinstance(exc.detail, str) else exc.detail
    return JSONResponse(status_code=exc.status_code, content={"erro": detalhe}, headers=exc.headers)


#: Nome que a pessoa vê para cada campo da API.
_ROTULOS = {
    "email": "e-mail", "senha": "senha", "nome": "nome", "url": "link", "texto": "texto",
    "titulo": "título", "bio": "bio", "foto": "foto", "token": "link de acesso",
    "itens": "resposta", "midias": "mídias", "historico": "conversa", "depois": "posição",
}


def _frase_de_validacao(erro: dict[str, Any]) -> str:
    """Uma frase em português para o primeiro campo recusado pelo Pydantic."""
    if erro.get("type") == "json_invalid":
        return "Os dados enviados não estão em um formato válido."
    campo = next((str(p) for p in reversed(erro.get("loc", ())) if isinstance(p, str)), "")
    rotulo = _ROTULOS.get(campo, campo or "dado")
    tipo, ctx = erro.get("type", ""), erro.get("ctx") or {}
    if campo == "email" and tipo == "value_error":
        return "Digite um e-mail válido."
    if tipo == "missing":
        return f"Preencha o campo {rotulo}."
    if tipo == "string_too_short":
        return f"O campo {rotulo} precisa ter pelo menos {ctx.get('min_length')} caracteres."
    if tipo == "string_too_long":
        return f"O campo {rotulo} pode ter no máximo {ctx.get('max_length')} caracteres."
    if tipo in ("too_short", "too_long"):
        return f"A quantidade de itens em {rotulo} não é aceita."
    return f"Confira o campo {rotulo}."


@app.exception_handler(RequestValidationError)
async def erro_validacao(request: Request, exc: RequestValidationError) -> JSONResponse:
    # A lista técnica do Pydantic virava "[object Object]" nas telas.
    erros = exc.errors()
    return JSONResponse(status_code=422, content={"erro": _frase_de_validacao(erros[0]) if erros else "Confira os dados enviados."})


#: Rotas que não entram nos gráficos de acesso do admin.
_SEM_CONTAGEM = ("/api/", "/static/", "/admin", "/docs", "/openapi.json")


@app.middleware("http")
async def contar_acessos(request: Request, proximo):
    """Conta cada página aberta com sucesso, de forma anônima (ver web/acessos.py)."""
    resposta = await proximo(request)
    if (request.method == "GET" and resposta.status_code == 200
            and resposta.headers.get("content-type", "").startswith("text/html")
            and not request.url.path.startswith(_SEM_CONTAGEM)):
        try:
            usuario = await asyncio.to_thread(usuario_atual, request.cookies.get("spectra_sessao"))
            await asyncio.to_thread(acessos.registrar, request, usuario["id"] if usuario else None)
        except Exception as erro:  # a contagem nunca derruba a página
            registro.warning("acesso não contado: %s", erro)
    return resposta


@app.middleware("http")
async def revalidar_estaticos(request: Request, proximo):
    """`no-cache` no painel e nos estáticos.

    Não é "não guarde": é "guarde, mas revalide sempre". Com o ETag que o
    Starlette já emite, a resposta vira 304 quando nada mudou — barato — e uma
    edição no CSS aparece no primeiro F5, sem precisar limpar o cache.
    """
    resposta = await proximo(request)
    if request.url.path.startswith(("/api/perfil", "/api/chat", "/api/comunidade", "/api/blog", "/api/publicacoes", "/api/usuarios", "/api/midias", "/api/conexoes", "/api/desafios")):
        resposta.headers["Cache-Control"] = "no-store"
    if request.url.path == "/" or request.url.path.startswith("/static/"):
        resposta.headers["Cache-Control"] = "no-cache"
    # Cada resposta recebe nonce próprio, inclusive os scripts inline existentes.
    # A composição dos parciais ocorre em _pagina; o nonce é inserido por ela.
    return resposta


def _pagina(arquivo: str, *ativos: str, menu: str | None = None, perfil_proprio: bool = False) -> HTMLResponse:
    """Serve uma página: encaixa os parciais, marca o item ativo do menu e
    injeta ?v=<mtime> nos ativos que ela referencia (cache-busting)."""
    html = (ESTATICOS / arquivo).read_text(encoding="utf-8")
    html = html.replace('__PAGINA_COMUNIDADE__', menu or '')
    html = html.replace('__PERFIL_PROPRIO__', 'true' if perfil_proprio else 'false')
    html = html.replace("__FUNDO_COMUNIDADE__", {"perfil": "energia-perfil", "chat": "conversas", "blog": "ondas", "forum": "forum", "explorar": "explorar"}.get(menu, ""))
    html = html.replace("</head>", '<link rel="stylesheet" href="/static/marca-fundo.css?v=' + _carimbo("marca-fundo.css") + '"></head>')
    # Efeitos globais (hover, inclinação, parallax, rodapé vivo) em todas as páginas.
    html = html.replace("</head>", '<link rel="stylesheet" href="/static/efeitos.css?v=' + _carimbo("efeitos.css") + '">'
                        '<script src="/static/efeitos.js?v=' + _carimbo("efeitos.js") + '" defer></script></head>')
    html = html.replace('</head>', '<link rel="stylesheet" href="/static/conta.css"><script src="/static/conta.js"></script></head>')
    html = re.sub(r'(<body\b[^>]*>)', lambda m: m.group(1)+(PARCIAIS/'conta.html').read_text(encoding='utf-8'), html, count=1)
    html = _MARCADOR_PARCIAL.sub(
        lambda marcador: (PARCIAIS / f"{marcador.group(1)}.html").read_text(encoding="utf-8"),
        html,
    )
    if menu is not None:
        html = html.replace(f'data-menu="{menu}"', f'data-menu="{menu}" aria-current="page"')
    for ativo in ativos:
        html = html.replace(f"/static/{ativo}", f"/static/{ativo}?v={_carimbo(ativo)}")
    if NONCE.get(): html=html.replace('<script',f'<script nonce="{NONCE.get()}"')
    return HTMLResponse(html)


def _carimbo(nome: str) -> str:
    """Timestamp do arquivo, usado para invalidar o cache do navegador."""
    try:
        return str(int((ESTATICOS / nome).stat().st_mtime))
    except OSError:  # pragma: no cover - arquivo removido em runtime
        return "0"


@app.get("/", include_in_schema=False)
async def raiz() -> RedirectResponse:
    """A raiz não serve mais painel próprio — a porta de entrada é /inicio."""
    return RedirectResponse("/inicio", status_code=307)


@app.get("/inicio", include_in_schema=False)
async def inicio(request: Request) -> Response:
    """Porta de entrada: hero, acesso e assistente.

    Quem já entrou volta para o painel: a única saída é o botão "Sair".
    """
    if usuario_atual(request.cookies.get("spectra_sessao")) is not None:
        return RedirectResponse("/painel", status_code=303)
    return _pagina("inicio.html", *_ATIVOS_BASE, "fundo.js", "caminhos.js", "inicio.js", "inicio-rolagem.css", "inicio-rolagem.js", "mascote.css", "mascote.js", "spec3d.js")


@app.get("/painel", include_in_schema=False)
async def painel_app(request: Request) -> Response:
    """O produto: verificar um link. Exige conta; sem sessão, volta para a
    porta de entrada (o login só abre quando a pessoa clica em Entrar)."""
    if usuario_atual(request.cookies.get("spectra_sessao")) is None:
        return RedirectResponse("/inicio?erro=entre_primeiro", status_code=303)
    return _pagina(
        "laudo.html", *_ATIVOS_PAINEL,
        "glossario.js", "caminhos.js", "melhorias.js", "laudo.js", "mascote.css", "mascote.js", "spec3d.js", menu="verificar",
    )


@app.get("/admin", include_in_schema=False)
async def pagina_admin(request: Request) -> Response:
    """Administração. Quem não é admin vai para a página normal."""
    usuario = usuario_atual(request.cookies.get("spectra_sessao"))
    if usuario is None:
        return RedirectResponse("/inicio?erro=entre_primeiro&proximo=%2Fadmin", status_code=303)
    if not papeis.eh_admin(usuario):
        return RedirectResponse("/painel", status_code=303)
    return _pagina("admin.html", *_ATIVOS_PAINEL, "fundo.js", "admin.css", "camera.css", "camera.js", "admin.js")


@app.get("/painel/visao-geral", include_in_schema=False)
async def painel_visao_geral(request: Request) -> Response:
    """Dashboard com os números e gráficos das análises do usuário."""
    if usuario_atual(request.cookies.get("spectra_sessao")) is None:
        return RedirectResponse("/inicio?erro=entre_primeiro", status_code=303)
    return _pagina(
        "visao-geral.html", *_ATIVOS_PAINEL, "fundo.js", "graficos.js", "visao-geral.js",
        menu="visao-geral",
    )


@app.get("/painel/historico", include_in_schema=False)
async def painel_historico(request: Request) -> Response:
    """Histórico das análises do usuário."""
    if usuario_atual(request.cookies.get("spectra_sessao")) is None:
        return RedirectResponse("/inicio?erro=entre_primeiro", status_code=303)
    return _pagina(
        "historico.html", *_ATIVOS_PAINEL, "fundo.js", "graficos.js", "historico.js", menu="historico",
    )


@app.get("/painel/perfil", include_in_schema=False)
@app.get("/painel/explorar", include_in_schema=False)
@app.get("/painel/chat", include_in_schema=False)
@app.get("/painel/blog", include_in_schema=False)
@app.get("/painel/forum", include_in_schema=False)
async def pagina_comunidade(request: Request) -> Response:
    if usuario_atual(request.cookies.get("spectra_sessao")) is None:
        destino = request.url.path
        if request.url.query:
            destino += "?" + request.url.query
        from urllib.parse import quote
        return RedirectResponse("/inicio?erro=entre_primeiro&proximo=" + quote(destino, safe=""), status_code=303)
    if request.url.path == '/painel/chat':
        return RedirectResponse('/painel/explorar#conversas', status_code=303)
    if request.url.path == '/painel/forum':
        return RedirectResponse('/painel/explorar', status_code=303)
    return _pagina("comunidade.html", *_ATIVOS_PAINEL, "fundo.js", "foto-editor.js", "camera.js", "camera.css", "explorar.js", "comunidade.js", "comunidade.css", menu=request.url.path.rsplit("/", 1)[-1], perfil_proprio=request.url.path=='/painel/perfil' and not request.query_params.get('usuario'))


@app.get("/painel/aprender", include_in_schema=False)
async def painel_aprender(request: Request) -> Response:
    """Conteúdo educativo sobre phishing e leitura de URLs."""
    if usuario_atual(request.cookies.get("spectra_sessao")) is None:
        return RedirectResponse("/inicio?erro=entre_primeiro", status_code=303)
    return _pagina("aprender.html", *_ATIVOS_PAINEL, "fundo.js", "glossario.js", menu="aprender")


@app.get("/privacidade", include_in_schema=False)
async def privacidade() -> HTMLResponse:
    """Política de Privacidade — texto modelo, editável em static/privacidade.html."""
    return _pagina("privacidade.html", *_ATIVOS_BASE, "laudo.css", "voltar.js", menu="privacidade")


@app.get("/termos", include_in_schema=False)
async def termos() -> HTMLResponse:
    """Termos de Uso — texto modelo, editável em static/termos.html."""
    return _pagina("termos.html", *_ATIVOS_BASE, "laudo.css", "voltar.js", menu="termos")

@app.get('/redefinir-senha',include_in_schema=False)
@app.get('/confirmar-email',include_in_schema=False)
async def acesso_seguro():
    return _pagina("acesso-seguro.html", *_ATIVOS_BASE, "acesso-seguro.css", "acesso-seguro.js")


@app.get("/v2", include_in_schema=False)
async def v2_antigo() -> RedirectResponse:
    """Endereço antigo — mantido só para não quebrar link já compartilhado."""
    return RedirectResponse("/painel", status_code=308)


app.mount("/static", StaticFiles(directory=ESTATICOS), name="static")

"""Orquestrador do Spectra Link Guard.

Junta as etapas — sintaxe (offline), protocolo/certificado (um handshake
TLS), reputação (listas públicas), registro/DNS e a visita controlada (um GET
anônimo que segue redirecionamentos e lê cookies, cabeçalhos e o HTML sem
executar nada) — em um único relatório serializável.

    from spectra_link_guard import analisar_url
    relatorio = analisar_url("https://itau.seguranca-cliente.top/login")
    print(relatorio.nivel, relatorio.risco)

Nada aqui executa ação ofensiva: não há varredura de portas, não há envio de
payload, não há tentativa de autenticação. A ferramenta olha para o link do
mesmo jeito que um usuário atento olharia, só que sistematicamente.
"""

from __future__ import annotations

import asyncio
import os
from dataclasses import dataclass, replace

from .dados import ESQUEMAS_PERIGOSOS
from .models import Achado, AnaliseLink, CertificadoTLS, ResultadoReputacao, Severidade
from .pontuacao import calcular
from .rede import (
    DNS,
    Hospedagem,
    RegistroDominio,
    achados_de_dns,
    achados_de_registro,
    consultar_rede,
)
from .reputacao import achados_de_reputacao, consultar_reputacao
from .sintaxe import ContextoURL, analisar_sintaxe, checklist_heuristico
from .tls import achados_de_tls, inspecionar_tls
from .visita import ObservacaoHTTP, achados_da_visita, rebaixa_sem_https, visitar


@dataclass
class ConfiguracaoLinkGuard:
    """Parâmetros de execução. Chaves de API vêm de variáveis de ambiente.

    As chaves nunca são registradas em log nem devolvidas no relatório.

    ``verificar_http`` (visita controlada) nasce desligado na classe para que
    testes e scripts continuem offline por padrão; o servidor liga via
    ``do_ambiente`` (desligável com ``SPECTRA_VISITA=0``).
    """

    chave_gsb: str | None = None
    chave_vt: str | None = None
    chave_phishtank: str | None = None
    chave_urlhaus: str | None = None
    #: PhishTank aceita consulta sem chave (limite menor). Desligado na classe
    #: para testes ficarem offline; o servidor liga via ``do_ambiente``.
    phishtank_sem_chave: bool = False
    verificar_tls: bool = True
    verificar_reputacao: bool = True
    verificar_registro: bool = True
    verificar_http: bool = False
    timeout_tls: float = 6.0
    timeout_http: float = 8.0

    @classmethod
    def do_ambiente(cls, **sobrescritas) -> "ConfiguracaoLinkGuard":
        base = cls(
            chave_gsb=os.getenv("SPECTRA_GSB_API_KEY") or None,
            chave_vt=os.getenv("SPECTRA_VT_API_KEY") or None,
            chave_phishtank=os.getenv("SPECTRA_PHISHTANK_APP_KEY") or None,
            chave_urlhaus=os.getenv("SPECTRA_URLHAUS_AUTH_KEY") or None,
            phishtank_sem_chave=os.getenv("SPECTRA_PHISHTANK_SEM_CHAVE", "1").strip() not in ("0", "false", "nao", "não"),
            verificar_http=os.getenv("SPECTRA_VISITA", "1").strip() not in ("0", "false", "nao", "não"),
        )
        for nome, valor in sobrescritas.items():
            setattr(base, nome, valor)
        return base


def _url_para_consulta(ctx: ContextoURL) -> str:
    """Reconstrói a URL absoluta usada nas consultas de reputação."""
    if ctx.esquema in ("http", "https"):
        return ctx.url_normalizada.split("#", 1)[0]
    autoridade = ctx.host_ascii + (f":{ctx.porta}" if ctx.porta else "")
    cauda = ctx.caminho + (f"?{ctx.query}" if ctx.query else "")
    return f"https://{autoridade}{cauda}"


def _integrar_visita(ctx: ContextoURL, visita: ObservacaoHTTP, achados: list[Achado]) -> list[Achado]:
    """Soma os achados da visita e reavalia o destino final, se ele mudou."""
    achados = list(achados)

    # Link http:// que o próprio site sobe para https:// no primeiro salto: o
    # risco existe (o primeiro pedido vai em claro), mas é bem menor.
    if rebaixa_sem_https(ctx, visita):
        achados = [
            replace(
                a,
                severidade=Severidade.BAIXA,
                titulo="Link em HTTP, mas o site redireciona para HTTPS",
                detalhe=(
                    "O endereço começa com http://, e o próprio site leva o navegador para a versão "
                    "com cadeado logo no primeiro salto. Só esse primeiro pedido viaja sem criptografia."
                ),
                recomendacao="Prefira salvar e usar o endereço com https://.",
            ) if a.codigo == "sem_https" else a
            for a in achados
        ]

    achados += achados_da_visita(ctx, visita)

    # O domínio que de fato responde é outro: passa pela mesma perícia de
    # sintaxe (marca imitada, TLD de risco, typosquatting...). Só os sinais
    # relevantes entram, com o título deixando claro que são do destino.
    if visita.url_final and visita.dominio_final and visita.dominio_final != ctx.dominio_registravel:
        _, do_destino = analisar_sintaxe(visita.url_final.replace("?…", ""))
        ja_vistos = {a.codigo for a in achados}
        for a in do_destino:
            if a.severidade in (Severidade.MEDIA, Severidade.ALTA, Severidade.CRITICA) and a.codigo not in ja_vistos:
                achados.append(replace(
                    a,
                    titulo=f"No destino final: {a.titulo}",
                    evidencia={**a.evidencia, "destino_final": visita.dominio_final},
                ))
    return achados


class LinkGuard:
    """Analisador reutilizável (mantém o cache de reputação entre chamadas)."""

    def __init__(self, config: ConfiguracaoLinkGuard | None = None) -> None:
        self.config = config or ConfiguracaoLinkGuard.do_ambiente()

    async def analisar(self, url: str) -> AnaliseLink:
        cfg = self.config
        ctx, achados = analisar_sintaxe(url)

        relatorio = AnaliseLink(
            url_original=ctx.url_original,
            url_normalizada=ctx.url_normalizada or None,
            host=ctx.host or None,
            dominio_registravel=ctx.dominio_registravel or None,
            checklist=checklist_heuristico(ctx, achados),
        )

        # URL irrecuperável ou esquema que sequer aponta para um site: paramos
        # aqui — não há host para consultar e não faria sentido tocar a rede.
        if not ctx.valida or not ctx.host_ascii or ctx.esquema in ESQUEMAS_PERIGOSOS:
            relatorio.achados = achados
            relatorio.risco, relatorio.nivel, relatorio.resumo = calcular(achados)
            return relatorio

        if ctx.esquema == "http":
            achados += achados_de_tls(ctx, CertificadoTLS())

        reputacao_permitida = cfg.verificar_reputacao and not (ctx.usuario is not None or ctx.segredo_na_query)

        async def _tls() -> CertificadoTLS | None:
            if not cfg.verificar_tls:
                return None
            return await inspecionar_tls(ctx, timeout=cfg.timeout_tls)

        async def _reputacao() -> list[ResultadoReputacao]:
            if not reputacao_permitida:
                return []
            return await consultar_reputacao(
                _url_para_consulta(ctx),
                chave_gsb=cfg.chave_gsb,
                chave_vt=cfg.chave_vt,
                chave_phishtank=cfg.chave_phishtank,
                chave_urlhaus=cfg.chave_urlhaus,
                phishtank_sem_chave=cfg.phishtank_sem_chave,
                timeout=cfg.timeout_http,
            )

        async def _rede() -> tuple[RegistroDominio, Hospedagem, DNS] | None:
            if not cfg.verificar_registro or ctx.e_ip:
                return None
            return await consultar_rede(
                ctx.dominio_registravel, ctx.host_ascii, timeout=cfg.timeout_http
            )

        # A visita segue a mesma regra de privacidade da reputação: um link com
        # credencial/token pode ser de uso único (redefinição de senha, login
        # mágico) e abri-lo consumiria o acesso do próprio usuário.
        async def _visita() -> ObservacaoHTTP | None:
            if not cfg.verificar_http:
                return None
            if ctx.usuario is not None or ctx.segredo_na_query:
                return ObservacaoHTTP(
                    motivo_omissao="Visita omitida: o link carrega credencial ou token, e abri-lo poderia consumir um acesso de uso único."
                )
            if ctx.porta not in (None, 80, 443):
                return ObservacaoHTTP(motivo_omissao=f"Visita omitida: porta {ctx.porta} fora da política (somente 80 e 443).")
            return await visitar(ctx, timeout=cfg.timeout_tls)

        info_tls, reputacao, rede, visita = await asyncio.gather(_tls(), _reputacao(), _rede(), _visita())

        if info_tls is not None:
            relatorio.tls = info_tls
            if ctx.esquema != "http":
                achados += achados_de_tls(ctx, info_tls)
        if reputacao_permitida:
            relatorio.reputacao = reputacao
            achados += achados_de_reputacao(reputacao)
        if rede is not None:
            relatorio.registro, relatorio.hospedagem, relatorio.dns = rede
            achados += achados_de_registro(relatorio.registro)
            achados += achados_de_dns(relatorio.dns, relatorio.registro)
        if visita is not None:
            relatorio.http = visita
            achados = _integrar_visita(ctx, visita, achados)

        relatorio.achados = achados
        relatorio.risco, relatorio.nivel, relatorio.resumo = calcular(achados)
        return relatorio


def analisar_url(url: str, config: ConfiguracaoLinkGuard | None = None) -> AnaliseLink:
    """Versão síncrona, para scripts e testes.

    Em código já assíncrono (FastAPI, por exemplo), use ``LinkGuard.analisar``.
    """
    return asyncio.run(LinkGuard(config).analisar(url))

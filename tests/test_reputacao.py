"""Testes dos clientes de blacklist, com transporte simulado (sem rede real)."""

from __future__ import annotations

import asyncio

import httpx

from spectra_link_guard.models import Severidade, StatusReputacao
from spectra_link_guard.reputacao import (
    achados_de_reputacao,
    consultar_google_safe_browsing,
    consultar_phishtank,
    consultar_urlhaus,
    consultar_virustotal,
)

URL = "https://exemplo.test/pagina"


def cliente_falso(handler) -> httpx.AsyncClient:
    return httpx.AsyncClient(transport=httpx.MockTransport(handler))


def rodar(coro):
    return asyncio.run(coro)


async def _chamar(handler, funcao, chave="chave-de-teste"):
    async with cliente_falso(handler) as cliente:
        return await funcao(cliente, URL, chave)


# --------------------------------------------------------------------------- #
# Google Safe Browsing
# --------------------------------------------------------------------------- #


def test_gsb_sem_chave_nao_faz_requisicao():
    def handler(request):  # pragma: no cover - não deve ser chamado
        raise AssertionError("não deveria acessar a rede sem chave de API")

    r = rodar(_chamar(handler, consultar_google_safe_browsing, chave=None))
    assert r.status is StatusReputacao.NAO_CONFIGURADO


def test_gsb_url_listada():
    def handler(request):
        return httpx.Response(
            200, json={"matches": [{"threatType": "SOCIAL_ENGINEERING"}]}
        )

    r = rodar(_chamar(handler, consultar_google_safe_browsing))
    assert r.status is StatusReputacao.MALICIOSO
    assert r.categorias == ["SOCIAL_ENGINEERING"]


def test_gsb_url_limpa():
    r = rodar(_chamar(lambda req: httpx.Response(200, json={}), consultar_google_safe_browsing))
    assert r.status is StatusReputacao.LIMPO


def test_gsb_erro_http_vira_status_erro_sem_revelar_chave():
    def negar(req):
        assert req.url.params["key"]
        return httpx.Response(403, text=str(req.url))

    r = rodar(_chamar(negar, consultar_google_safe_browsing))
    assert r.status is StatusReputacao.ERRO
    assert r.mensagem == "O provedor respondeu com HTTP 403."


# --------------------------------------------------------------------------- #
# VirusTotal
# --------------------------------------------------------------------------- #


def test_vt_url_desconhecida():
    r = rodar(_chamar(lambda req: httpx.Response(404), consultar_virustotal))
    assert r.status is StatusReputacao.DESCONHECIDO


def test_vt_usa_somente_get_de_consulta():
    """Garante o escopo passivo: nunca submetemos a URL para análise ativa."""
    chamadas: list[str] = []

    def handler(request):
        chamadas.append(request.method)
        return httpx.Response(404)

    rodar(_chamar(handler, consultar_virustotal))
    assert chamadas == ["GET"]


def test_vt_positivos():
    def handler(request):
        return httpx.Response(
            200,
            json={
                "data": {
                    "attributes": {
                        "last_analysis_stats": {
                            "malicious": 7,
                            "suspicious": 1,
                            "harmless": 60,
                            "undetected": 2,
                        },
                        "categories": {"motor": "phishing"},
                    }
                }
            },
        )

    r = rodar(_chamar(handler, consultar_virustotal))
    assert r.status is StatusReputacao.MALICIOSO
    assert r.positivos == 8
    assert r.total_motores == 70


def test_vt_cota_excedida():
    r = rodar(_chamar(lambda req: httpx.Response(429), consultar_virustotal))
    assert r.status is StatusReputacao.ERRO
    assert "429" in (r.mensagem or "")


# --------------------------------------------------------------------------- #
# PhishTank
# --------------------------------------------------------------------------- #


def test_phishtank_confirmado():
    def handler(request):
        return httpx.Response(
            200,
            json={
                "results": {
                    "in_database": True,
                    "valid": True,
                    "phish_detail_page": "https://phishtank.org/phish_detail.php?phish_id=1",
                }
            },
        )

    r = rodar(_chamar(handler, consultar_phishtank))
    assert r.status is StatusReputacao.MALICIOSO
    assert r.referencia.endswith("phish_id=1")


def test_phishtank_fora_da_base():
    # Lista de denúncias consultada com sucesso: não constar é resultado, não lacuna.
    handler = lambda req: httpx.Response(200, json={"results": {"in_database": False}})  # noqa: E731
    r = rodar(_chamar(handler, consultar_phishtank))
    assert r.status is StatusReputacao.LIMPO


def test_phishtank_sem_chave_consulta_sem_mandar_app_key():
    vistos = []

    def handler(request):
        vistos.append(request.content.decode())
        return httpx.Response(200, json={"results": {"in_database": "y", "verified": "y", "valid": "y"}})

    async def chamar():
        async with cliente_falso(handler) as cliente:
            return await consultar_phishtank(cliente, URL, None, sem_chave=True)

    r = rodar(chamar())
    assert r.status is StatusReputacao.MALICIOSO  # 'y' em JSON vale como verdadeiro
    assert "app_key" not in vistos[0]


def test_phishtank_sem_chave_e_desligado_nao_acessa_rede():
    def handler(request):  # pragma: no cover - não deve ser chamado
        raise AssertionError("acessou a rede")

    r = rodar(_chamar(handler, consultar_phishtank, chave=None))
    assert r.status is StatusReputacao.NAO_CONFIGURADO


def test_phishtank_valid_n_nao_vira_malicioso():
    handler = lambda req: httpx.Response(200, json={"results": {"in_database": "y", "verified": "y", "valid": "n"}})  # noqa: E731
    assert rodar(_chamar(handler, consultar_phishtank)).status is StatusReputacao.LIMPO


def test_phishtank_aguardando_revisao():
    handler = lambda req: httpx.Response(200, json={"results": {"in_database": True, "verified": False, "valid": False}})  # noqa: E731
    assert rodar(_chamar(handler, consultar_phishtank)).status is StatusReputacao.DESCONHECIDO


def test_phishtank_limite_de_consultas():
    handler = lambda req: httpx.Response(509)  # noqa: E731
    r = rodar(_chamar(handler, consultar_phishtank))
    assert r.status is StatusReputacao.ERRO and "509" in r.mensagem


# --------------------------------------------------------------------------- #
# URLhaus
# --------------------------------------------------------------------------- #


def test_urlhaus_sem_chave_nao_acessa_rede():
    def handler(request):  # pragma: no cover - não deve ser chamado
        raise AssertionError("acessou a rede")

    assert rodar(_chamar(handler, consultar_urlhaus, chave=None)).status is StatusReputacao.NAO_CONFIGURADO


def test_urlhaus_url_de_malware():
    def handler(request):
        assert request.headers["Auth-Key"] == "chave-de-teste"
        assert request.url.path == "/v1/url/"
        return httpx.Response(200, json={
            "query_status": "ok", "url_status": "online", "threat": "malware_download",
            "tags": ["elf", "mozi"], "urlhaus_reference": "https://urlhaus.abuse.ch/url/1/",
        })

    r = rodar(_chamar(handler, consultar_urlhaus))
    assert r.status is StatusReputacao.MALICIOSO
    assert "malware_download" in r.categorias and r.referencia.endswith("/url/1/")


def test_urlhaus_fora_da_base():
    handler = lambda req: httpx.Response(200, json={"query_status": "no_results"})  # noqa: E731
    assert rodar(_chamar(handler, consultar_urlhaus)).status is StatusReputacao.LIMPO


def test_urlhaus_chave_recusada_nao_vaza_chave():
    handler = lambda req: httpx.Response(401, json={"query_status": "unknown_auth_key"})  # noqa: E731
    r = rodar(_chamar(handler, consultar_urlhaus))
    assert r.status is StatusReputacao.ERRO
    assert "chave-de-teste" not in (r.mensagem or "")


# --------------------------------------------------------------------------- #
# Tradução em achados
# --------------------------------------------------------------------------- #


def test_achado_critico_quando_alguem_lista_como_malicioso():
    from spectra_link_guard.models import ResultadoReputacao

    resultados = [
        ResultadoReputacao("virustotal", StatusReputacao.MALICIOSO, categorias=["phishing"]),
        ResultadoReputacao("phishtank", StatusReputacao.DESCONHECIDO),
    ]
    achados = achados_de_reputacao(resultados)
    assert achados[0].codigo == "listado_como_malicioso"
    assert achados[0].severidade is Severidade.CRITICA


def test_sem_provedor_configurado_gera_apenas_aviso_informativo():
    from spectra_link_guard.models import ResultadoReputacao

    resultados = [
        ResultadoReputacao("virustotal", StatusReputacao.NAO_CONFIGURADO),
        ResultadoReputacao("phishtank", StatusReputacao.NAO_CONFIGURADO),
    ]
    achados = achados_de_reputacao(resultados)
    assert achados[0].codigo == "reputacao_indisponivel"
    assert achados[0].severidade is Severidade.INFO

"""Voz do Spec (mascote): Azure AI Speech, sempre simulado nos testes."""

from __future__ import annotations

import httpx
import pytest

pytest.importorskip("fastapi", reason="extra 'web' não instalado")
from fastapi.testclient import TestClient  # noqa: E402

from spectra_link_guard.web import app as modulo_app  # noqa: E402
from spectra_link_guard.web import voz  # noqa: E402
from spectra_link_guard.web.app import app  # noqa: E402

SENHA = "Senha-forte123!"
MP3 = b"ID3\x04\x00fake-mp3"


@pytest.fixture(autouse=True)
def sem_azure(monkeypatch):
    for nome in ("SPECTRA_AZURE_SPEECH_KEY", "SPECTRA_AZURE_SPEECH_REGION", "SPECTRA_AZURE_SPEECH_VOZ"):
        monkeypatch.delenv(nome, raising=False)
    voz.limpar_cache()
    monkeypatch.setattr(modulo_app, "limitador_voz", modulo_app._Limitador(maximo=25))


def logado() -> TestClient:
    c = TestClient(app)
    r = c.post("/api/auth/cadastrar", json={"nome": "Ana Ribeiro", "email": "ana@exemplo.com.br", "senha": SENHA})
    assert r.status_code == 201
    return c


def configurar(monkeypatch):
    monkeypatch.setenv("SPECTRA_AZURE_SPEECH_KEY", "chave-de-teste")
    monkeypatch.setenv("SPECTRA_AZURE_SPEECH_REGION", "brazilsouth")


def simular_azure(monkeypatch, status=200, corpo=MP3):
    pedidos: list[httpx.Request] = []

    def responder(req: httpx.Request) -> httpx.Response:
        pedidos.append(req)
        return httpx.Response(status, content=corpo)

    original = voz.sintetizar

    async def sintetizar(texto, *, transporte=None):
        return await original(texto, transporte=httpx.MockTransport(responder))

    monkeypatch.setattr(voz, "sintetizar", sintetizar)
    return pedidos


def test_sem_configuracao_responde_503_e_saude_mostra_desligada():
    c = logado()
    assert c.post("/api/assistente/voz", json={"texto": "Olá!"}).status_code == 503
    assert c.get("/api/saude").json()["voz_mascote"] is False


def test_exige_conta(monkeypatch):
    configurar(monkeypatch)
    r = TestClient(app).post("/api/assistente/voz", json={"texto": "Olá!"})
    assert r.status_code == 401


def test_devolve_mp3_com_a_voz_do_mascote(monkeypatch):
    configurar(monkeypatch)
    pedidos = simular_azure(monkeypatch)
    c = logado()
    r = c.post("/api/assistente/voz", json={"texto": "Não abra esse link, ele tem **sinais de golpe**."})
    assert r.status_code == 200
    assert r.headers["content-type"] == "audio/mpeg"
    assert r.content == MP3
    assert c.get("/api/saude").json()["voz_mascote"] is True

    pedido = pedidos[0]
    assert pedido.url.host == "brazilsouth.tts.speech.microsoft.com"
    assert pedido.headers["Ocp-Apim-Subscription-Key"] == "chave-de-teste"
    corpo = pedido.content.decode()
    assert "pt-BR-FranciscaNeural" in corpo
    assert "sinais de golpe" in corpo and "**" not in corpo


def test_texto_do_modelo_nao_vira_marcacao_ssml():
    xml = voz.ssml("</prosody><voice name='x'>oi & tchau \"aspas\"")
    assert "</prosody><voice name='x'>" not in xml
    assert "&lt;/prosody&gt;" in xml and "&amp;" in xml and "&apos;" in xml


def test_limpar_tira_links_e_corta_textos_longos():
    assert voz.limpar("Veja https://exemplo.com/a?b=1 e [isto](https://x.y)") == "Veja o link e isto"
    longo = ("Frase de teste com várias palavras. " * 80).strip()
    assert len(voz.limpar(longo)) <= voz.MAX_CARACTERES
    assert voz.limpar(longo).endswith(".")


def test_falha_do_azure_vira_502_sem_vazar_detalhes(monkeypatch):
    configurar(monkeypatch)
    simular_azure(monkeypatch, status=401, corpo=b"chave invalida")
    r = logado().post("/api/assistente/voz", json={"texto": "Olá!"})
    assert r.status_code == 502
    assert "chave" not in r.text.lower()


def test_regiao_invalida_conta_como_nao_configurada(monkeypatch):
    monkeypatch.setenv("SPECTRA_AZURE_SPEECH_KEY", "chave")
    monkeypatch.setenv("SPECTRA_AZURE_SPEECH_REGION", "evil.com/x")
    assert voz.configurado() is False


def test_limite_por_conta(monkeypatch):
    configurar(monkeypatch)
    simular_azure(monkeypatch)
    monkeypatch.setattr(modulo_app, "limitador_voz", modulo_app._Limitador(maximo=2))
    c = logado()
    assert c.post("/api/assistente/voz", json={"texto": "um"}).status_code == 200
    assert c.post("/api/assistente/voz", json={"texto": "dois"}).status_code == 200
    assert c.post("/api/assistente/voz", json={"texto": "três"}).status_code == 429

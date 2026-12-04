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


# --------------------------------------------------------------------------- #
# Ouvir: a pessoa fala e o Spec transcreve
# --------------------------------------------------------------------------- #

def wav(segundos: float = 1.0, taxa: int = 16000, canais: int = 1) -> bytes:
    import io
    import wave

    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(canais)
        w.setsampwidth(2)
        w.setframerate(taxa)
        w.writeframes(b"\x00\x00" * int(taxa * segundos) * canais)
    return buf.getvalue()


def enviar_audio(c: TestClient, corpo: bytes):
    return c.post("/api/assistente/ouvir", content=corpo, headers={"Content-Type": "audio/wav"})


def simular_escuta(monkeypatch, resposta: dict, status: int = 200):
    pedidos: list[httpx.Request] = []

    def responder(req: httpx.Request) -> httpx.Response:
        pedidos.append(req)
        return httpx.Response(status, json=resposta)

    original = voz.transcrever

    async def transcrever(audio, *, transporte=None):
        return await original(audio, transporte=httpx.MockTransport(responder))

    monkeypatch.setattr(voz, "transcrever", transcrever)
    monkeypatch.setattr(modulo_app, "limitador_escuta", modulo_app._Limitador(maximo=20))
    return pedidos


def test_ouvir_transcreve_o_audio(monkeypatch):
    configurar(monkeypatch)
    pedidos = simular_escuta(monkeypatch, {"RecognitionStatus": "Success", "DisplayText": "Esse link é golpe?"})
    r = enviar_audio(logado(), wav())
    assert r.status_code == 200
    assert r.json() == {"texto": "Esse link é golpe?"}
    pedido = pedidos[0]
    assert pedido.url.host == "brazilsouth.stt.speech.microsoft.com"
    assert pedido.url.params["language"] == "pt-BR"
    assert "samplerate=16000" in pedido.headers["Content-Type"]


def test_ouvir_silencio_devolve_texto_vazio(monkeypatch):
    configurar(monkeypatch)
    simular_escuta(monkeypatch, {"RecognitionStatus": "InitialSilenceTimeout"})
    assert enviar_audio(logado(), wav()).json() == {"texto": ""}


def test_ouvir_sem_azure_nem_gemini_responde_503():
    assert enviar_audio(logado(), wav()).status_code == 503
    assert TestClient(app).get("/api/saude").json()["escuta_mascote"] is False


def test_ouvir_vale_para_visitante_com_limite_por_ip(monkeypatch):
    configurar(monkeypatch)
    simular_escuta(monkeypatch, {"RecognitionStatus": "Success", "DisplayText": "Oi, Spec"})
    monkeypatch.setattr(modulo_app, "limitador_escuta", modulo_app._Limitador(maximo=1))
    visitante = TestClient(app)
    assert enviar_audio(visitante, wav()).json() == {"texto": "Oi, Spec"}
    assert enviar_audio(visitante, wav()).status_code == 429


def test_ouvir_sem_azure_usa_o_gemini(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "chave-gemini-teste")
    monkeypatch.setattr(modulo_app, "limitador_escuta", modulo_app._Limitador(maximo=20))
    pedidos: list[httpx.Request] = []

    def responder(req: httpx.Request) -> httpx.Response:
        pedidos.append(req)
        return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": "Esse link é seguro?"}]}}]})

    original = voz.transcrever_gemini

    async def falso(audio, *, transporte=None):
        return await original(audio, transporte=httpx.MockTransport(responder))

    monkeypatch.setattr(voz, "transcrever_gemini", falso)
    c = TestClient(app)
    assert c.get("/api/saude").json()["escuta_mascote"] is True
    assert enviar_audio(c, wav()).json() == {"texto": "Esse link é seguro?"}
    pedido = pedidos[0]
    assert pedido.url.host == "generativelanguage.googleapis.com"
    assert pedido.headers["x-goog-api-key"] == "chave-gemini-teste"
    assert b"audio/wav" in pedido.content


def test_gemini_sem_fala_devolve_vazio(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "chave-gemini-teste")
    import asyncio

    def responder(req: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": "<SEM_FALA>"}]}}]})

    assert asyncio.run(voz.transcrever_gemini(wav(), transporte=httpx.MockTransport(responder))) == ""


def test_ouvir_recusa_audio_fora_do_formato(monkeypatch):
    configurar(monkeypatch)
    simular_escuta(monkeypatch, {"RecognitionStatus": "Success", "DisplayText": "x"})
    c = logado()
    assert enviar_audio(c, b"nao e audio" * 10).status_code == 415
    assert enviar_audio(c, wav(taxa=44100)).status_code == 415      # taxa errada
    assert enviar_audio(c, wav(canais=2)).status_code == 415        # estéreo
    assert enviar_audio(c, wav(segundos=40)).status_code == 415     # mais de 30 s
    assert enviar_audio(c, wav(segundos=70)).status_code == 413     # passa de 2 MB


def test_ouvir_so_aceita_wav_nessa_rota(monkeypatch):
    configurar(monkeypatch)
    c = logado()
    r = c.post("/api/assistente", content=wav(), headers={"Content-Type": "audio/wav"})
    assert r.status_code == 415


def test_ouvir_falha_do_azure_vira_502(monkeypatch):
    configurar(monkeypatch)
    simular_escuta(monkeypatch, {"erro": "x"}, status=500)
    assert enviar_audio(logado(), wav()).status_code == 502


def test_microfone_liberado_so_para_o_proprio_site():
    r = TestClient(app).get("/inicio")
    politica = r.headers["permissions-policy"]
    assert "microphone=(self)" in politica and "camera=(self)" in politica and "geolocation=()" in politica

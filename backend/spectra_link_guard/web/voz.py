"""Voz do Spec, o mascote do Spectra.

Transforma a resposta do assistente em áudio com a mesma voz neural dos
vídeos do blog (pt-BR-FranciscaNeural), pelo serviço oficial Azure AI Speech.

Configuração (as duas são necessárias; sem elas a rota responde 503 e o
navegador usa a voz do próprio sistema):

    SPECTRA_AZURE_SPEECH_KEY     chave do recurso "Speech" no portal do Azure
    SPECTRA_AZURE_SPEECH_REGION  região do recurso, por exemplo brazilsouth
    SPECTRA_AZURE_SPEECH_VOZ     (opcional) outra voz; padrão pt-BR-FranciscaNeural

Só o texto da resposta vai para a Microsoft. Nada de URL completa, e-mail ou
outro identificador da pessoa entra no pedido.
"""
from __future__ import annotations

import hashlib
import os
import re
from collections import OrderedDict
from threading import Lock
from xml.sax.saxutils import escape

import httpx

VOZ_PADRAO = "pt-BR-FranciscaNeural"
#: Mesmo ajuste usado nos vídeos: um pouco mais rápida e aguda, mais "mascote".
PROSODIA = {"rate": "+6%", "pitch": "+6Hz"}
#: Teto de caracteres falados por pedido (cota gratuita: 500 mil por mês).
MAX_CARACTERES = 1200
FORMATO = "audio-24khz-48kbitrate-mono-mp3"

_REGIAO_VALIDA = re.compile(r"^[a-z0-9]{3,32}$")
_VOZ_VALIDA = re.compile(r"^[A-Za-z]{2,3}-[A-Za-z]{2,4}-[A-Za-z0-9]+Neural$")

_cache: "OrderedDict[str, bytes]" = OrderedDict()
_trava = Lock()
_CACHE_MAX = 64


def _config() -> tuple[str, str, str] | None:
    chave = os.getenv("SPECTRA_AZURE_SPEECH_KEY", "").strip()
    regiao = os.getenv("SPECTRA_AZURE_SPEECH_REGION", "").strip().lower()
    voz = os.getenv("SPECTRA_AZURE_SPEECH_VOZ", "").strip() or VOZ_PADRAO
    if not chave or not _REGIAO_VALIDA.fullmatch(regiao):
        return None
    if not _VOZ_VALIDA.fullmatch(voz):
        voz = VOZ_PADRAO
    return chave, regiao, voz


def configurado() -> bool:
    return _config() is not None


def limpar(texto: str) -> str:
    """Tira marcação e endereços que soariam mal em voz alta, e corta no limite."""
    t = re.sub(r"```.*?```", " ", texto, flags=re.S)
    t = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", t)            # [texto](link) -> texto
    t = re.sub(r"https?://\S+", "o link", t)
    t = re.sub(r"[*_`#>|~]+", "", t)
    t = re.sub(r"^\s*[-•]\s+", "", t, flags=re.M)
    t = re.sub(r"\s+", " ", t).strip()
    if len(t) > MAX_CARACTERES:
        corte = t[:MAX_CARACTERES]
        fim = max(corte.rfind(". "), corte.rfind("? "), corte.rfind("! "))
        t = corte[: fim + 1] if fim > MAX_CARACTERES // 2 else corte.rsplit(" ", 1)[0] + "…"
    return t


def ssml(texto: str, voz: str = VOZ_PADRAO) -> str:
    """SSML com o texto escapado: nada do que o modelo escreve vira marcação."""
    seguro = escape(texto, {'"': "&quot;", "'": "&apos;"})
    return (
        "<speak version='1.0' xml:lang='pt-BR' xmlns='http://www.w3.org/2001/10/synthesis'>"
        f"<voice name='{voz}'><prosody rate='{PROSODIA['rate']}' pitch='{PROSODIA['pitch']}'>"
        f"{seguro}"
        "</prosody></voice></speak>"
    )


async def sintetizar(texto: str, *, transporte: httpx.AsyncBaseTransport | None = None) -> bytes:
    """Devolve o MP3 da fala. Levanta RuntimeError se não estiver configurado
    e httpx.HTTPError se o Azure recusar ou não responder."""
    cfg = _config()
    if cfg is None:
        raise RuntimeError("voz não configurada")
    chave, regiao, voz = cfg
    marca = hashlib.sha256(f"{voz}\n{texto}".encode()).hexdigest()
    with _trava:
        if marca in _cache:
            _cache.move_to_end(marca)
            return _cache[marca]
    async with httpx.AsyncClient(timeout=15.0, transport=transporte) as cliente:
        resposta = await cliente.post(
            f"https://{regiao}.tts.speech.microsoft.com/cognitiveservices/v1",
            content=ssml(texto, voz).encode("utf-8"),
            headers={
                "Ocp-Apim-Subscription-Key": chave,
                "Content-Type": "application/ssml+xml",
                "X-Microsoft-OutputFormat": FORMATO,
                "User-Agent": "spectra-link-guard",
            },
        )
        resposta.raise_for_status()
        audio = resposta.content
    if not audio:
        raise httpx.HTTPError("áudio vazio")
    with _trava:
        _cache[marca] = audio
        while len(_cache) > _CACHE_MAX:
            _cache.popitem(last=False)
    return audio


# --------------------------------------------------------------------------- #
# Ouvir: a pessoa fala com o Spec e o áudio vira texto (Azure, mesma chave).
# --------------------------------------------------------------------------- #

#: O navegador grava assim: WAV PCM, mono, 16 kHz, 16 bits, até 30 segundos.
TAXA_ESCUTA = 16000
MAX_SEGUNDOS_ESCUTA = 30
#: Silêncio ou ruído sem fala: não é erro, só não há o que transcrever.
_SEM_FALA = {"NoMatch", "InitialSilenceTimeout", "BabbleTimeout"}


def wav_valido(raw: bytes) -> bool:
    """Confere que é o WAV que o site grava, antes de gastar cota do Azure."""
    import io
    import wave

    if len(raw) < 44 or raw[:4] != b"RIFF" or raw[8:12] != b"WAVE":
        return False
    try:
        with wave.open(io.BytesIO(raw)) as w:
            return (
                w.getnchannels() == 1
                and w.getsampwidth() == 2
                and w.getframerate() == TAXA_ESCUTA
                and 0 < w.getnframes() <= TAXA_ESCUTA * (MAX_SEGUNDOS_ESCUTA + 1)
            )
    except (wave.Error, EOFError):
        return False


async def transcrever(wav: bytes, *, transporte: httpx.AsyncBaseTransport | None = None) -> str:
    """Texto do que foi dito ("" se não houve fala). O áudio não é guardado."""
    cfg = _config()
    if cfg is None:
        raise RuntimeError("voz não configurada")
    chave, regiao, _ = cfg
    async with httpx.AsyncClient(timeout=20.0, transport=transporte) as cliente:
        resposta = await cliente.post(
            f"https://{regiao}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1",
            params={"language": "pt-BR", "format": "simple", "profanity": "masked"},
            content=wav,
            headers={
                "Ocp-Apim-Subscription-Key": chave,
                "Content-Type": f"audio/wav; codecs=audio/pcm; samplerate={TAXA_ESCUTA}",
                "Accept": "application/json",
                "User-Agent": "spectra-link-guard",
            },
        )
        resposta.raise_for_status()
        dados = resposta.json()
    status = dados.get("RecognitionStatus")
    if status in _SEM_FALA:
        return ""
    if status != "Success":
        raise httpx.HTTPError(f"reconhecimento: {status}")
    return str(dados.get("DisplayText", "")).strip()[:2000]


_SEM_FALA_GEMINI = "<SEM_FALA>"
_PEDIDO_TRANSCRICAO = (
    "Transcreva exatamente o que a pessoa disse neste áudio, em português do Brasil, "
    "com pontuação. Responda somente com a transcrição, sem comentários nem aspas. "
    f"Se não houver fala compreensível, responda apenas {_SEM_FALA_GEMINI}."
)


def gemini_disponivel() -> bool:
    """Reserva sem Azure: a mesma chave do Gemini que já responde o chat."""
    return os.getenv("SPECTRA_IA", "1") != "0" and bool(os.getenv("GEMINI_API_KEY", "").strip())


def escuta_disponivel() -> bool:
    return configurado() or gemini_disponivel()


async def transcrever_gemini(wav: bytes, *, transporte: httpx.AsyncBaseTransport | None = None) -> str:
    """Transcreve com o Gemini (áudio inline). Tenta o modelo principal e o reserva."""
    import base64

    from . import assistente

    chave = os.getenv("GEMINI_API_KEY", "").strip()
    if not chave:
        raise RuntimeError("Gemini não configurado")
    principal = os.getenv("SPECTRA_GEMINI_MODELO", "").strip() or assistente.MODELO_GEMINI
    modelos = [principal] + ([assistente.MODELO_GEMINI_RESERVA] if principal != assistente.MODELO_GEMINI_RESERVA else [])
    corpo = {
        "contents": [{
            "role": "user",
            "parts": [
                {"text": _PEDIDO_TRANSCRICAO},
                {"inline_data": {"mime_type": "audio/wav", "data": base64.b64encode(wav).decode("ascii")}},
            ],
        }],
        "generationConfig": {"temperature": 0, "maxOutputTokens": 1024},
    }
    ultimo: Exception | None = None
    async with httpx.AsyncClient(timeout=30.0, transport=transporte) as cliente:
        for modelo in modelos:
            try:
                resposta = await cliente.post(
                    f"https://generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent",
                    json=corpo, headers={"x-goog-api-key": chave},
                )
                resposta.raise_for_status()
                dados = resposta.json()
            except (httpx.HTTPError, ValueError) as erro:
                ultimo = erro
                continue
            partes = ((dados.get("candidates") or [{}])[0].get("content") or {}).get("parts") or []
            texto = " ".join(p.get("text", "") for p in partes if not p.get("thought")).strip()
            texto = texto.strip().strip('"“”').strip()
            if not texto or _SEM_FALA_GEMINI in texto:
                return ""
            return texto[:2000]
    raise httpx.HTTPError(f"Gemini não transcreveu: {type(ultimo).__name__}")


def limpar_cache() -> None:
    with _trava:
        _cache.clear()

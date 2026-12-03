"""Gera a narração dos reels (voz neural pt-BR) e o tempo de cada palavra.

    python scripts/render/vozes.py

Lê reels/roteiros.json e escreve, para cada reel:
  public/reels/<id>/fala-NN.mp3   áudio de cada fala
  public/reels/<id>/tempos.json   duração de cada fala e o início/fim de cada palavra

Requer: pip install edge-tts (usa as vozes neurais da Microsoft; o texto dos
roteiros é enviado ao serviço de voz, por isso ele não pode ter dados pessoais).
"""
from __future__ import annotations

import asyncio
import json
import re
import subprocess
import unicodedata
from pathlib import Path

import edge_tts

RAIZ = Path(__file__).resolve().parents[2]
ROTEIROS = RAIZ / "reels" / "roteiros.json"
SAIDA = RAIZ / "public" / "reels"
FFPROBE = next((RAIZ / "node_modules" / "@remotion").glob("compositor-*/ffprobe.exe"), None)

VOZES = {
    "narrador": {"voice": "pt-BR-AntonioNeural", "rate": "+8%", "pitch": "+0Hz"},
    "mascote": {"voice": "pt-BR-FranciscaNeural", "rate": "+6%", "pitch": "+6Hz"},
}


def normalizar(s: str) -> str:
    s = unicodedata.normalize("NFD", s.lower())
    return re.sub(r"[^a-z0-9]", "", "".join(c for c in s if unicodedata.category(c) != "Mn"))


def duracao(arquivo: Path) -> float:
    saida = subprocess.run(
        [str(FFPROBE), "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(arquivo)],
        capture_output=True, text=True, check=True,
    )
    return float(saida.stdout.strip())


def alinhar(texto: str, fronteiras: list[dict]) -> list[dict]:
    """Casa as palavras da voz com as do roteiro (que têm pontuação e acentos)."""
    tokens = texto.split()
    palavras, i = [], 0
    for f in fronteiras:
        alvo = normalizar(f["texto"])
        acumulado, inicio_i = "", i
        while i < len(tokens) and len(acumulado) < len(alvo):
            acumulado += normalizar(tokens[i])
            i += 1
        if acumulado == alvo and i > inicio_i:
            exibido = " ".join(tokens[inicio_i:i])
        else:  # voz quebrou a palavra de outro jeito: usa o texto dela
            i = inicio_i
            exibido = f["texto"]
            if i < len(tokens) and normalizar(tokens[i]).startswith(alvo):
                exibido = tokens[i]
                i += 1
        palavras.append({"texto": exibido, "inicio": f["inicio"], "fim": f["fim"]})
    # Tokens que sobraram (pontuação solta) vão para a última palavra.
    if i < len(tokens) and palavras:
        palavras[-1]["texto"] += " " + " ".join(tokens[i:])
    return palavras


async def falar(texto: str, voz: str, destino: Path) -> list[dict]:
    cfg = VOZES[voz]
    com = edge_tts.Communicate(texto, cfg["voice"], rate=cfg["rate"], pitch=cfg["pitch"], boundary="WordBoundary")
    fronteiras = []
    with destino.open("wb") as arq:
        async for parte in com.stream():
            if parte["type"] == "audio":
                arq.write(parte["data"])
            elif parte["type"] == "WordBoundary":
                ini = parte["offset"] / 10_000_000
                fronteiras.append({"texto": parte["text"], "inicio": round(ini, 3),
                                   "fim": round(ini + parte["duration"] / 10_000_000, 3)})
    return fronteiras


async def main() -> None:
    dados = json.loads(ROTEIROS.read_text(encoding="utf-8"))
    for reel in dados["reels"]:
        pasta = SAIDA / reel["id"]
        pasta.mkdir(parents=True, exist_ok=True)
        falas = []
        for n, fala in enumerate(reel["falas"], 1):
            arquivo = pasta / f"fala-{n:02d}.mp3"
            fronteiras = await falar(fala["texto"], fala["voz"], arquivo)
            falas.append({
                "arquivo": f"reels/{reel['id']}/{arquivo.name}",
                "duracao": round(duracao(arquivo), 3),
                "palavras": alinhar(fala["texto"], fronteiras),
            })
            print(reel["id"], n, falas[-1]["duracao"], "s", len(fronteiras), "palavras")
        (pasta / "tempos.json").write_text(json.dumps({"falas": falas}, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    asyncio.run(main())

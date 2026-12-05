"""Gera a narração do vídeo 2 (Além do laudo) e o tempo de cada palavra.

    python scripts/render/vozes-plataforma.py

Lê reels/roteiro-plataforma.json e escreve:
  public/plataforma/voz/<cena>-NN.mp3   áudio de cada fala
  public/plataforma/tempos.json         duração de cada fala e início/fim de cada palavra

Usa as mesmas vozes neurais dos reels (scripts/render/vozes.py): o texto do
roteiro é enviado ao serviço de voz, por isso ele não pode ter dados pessoais.
"""
from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from vozes import alinhar, duracao, falar  # noqa: E402  (mesmas funções dos reels)

RAIZ = Path(__file__).resolve().parents[2]
ROTEIRO = RAIZ / "reels" / "roteiro-plataforma.json"
SAIDA = RAIZ / "public" / "plataforma"


async def main() -> None:
    roteiro = json.loads(ROTEIRO.read_text(encoding="utf-8"))
    (SAIDA / "voz").mkdir(parents=True, exist_ok=True)
    cenas = []
    for cena in roteiro["cenas"]:
        falas = []
        for n, fala in enumerate(cena["falas"], 1):
            arquivo = SAIDA / "voz" / f"{cena['id']}-{n:02d}.mp3"
            fronteiras = await falar(fala["texto"], fala["voz"], arquivo)
            falas.append({
                "voz": fala["voz"],
                "texto": fala["texto"],
                "arquivo": f"plataforma/voz/{arquivo.name}",
                "duracao": round(duracao(arquivo), 3),
                "palavras": alinhar(fala["texto"], fronteiras),
            })
            print(cena["id"], n, falas[-1]["duracao"], "s")
        cenas.append({"id": cena["id"], "min": cena["min"], "falas": falas})
    (SAIDA / "tempos.json").write_text(json.dumps({"cenas": cenas}, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    asyncio.run(main())

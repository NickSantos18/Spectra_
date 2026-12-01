"""Isola o banco de cada execução de teste.

Sem isto, a suíte escreveria em `dados/spectra.db` de desenvolvimento e os
testes de cadastro passariam uma vez só — na segunda o e-mail já existiria.
"""

from __future__ import annotations

import os
import time

import pytest

# O servidor liga a visita controlada e o PhishTank sem chave por padrão. Na
# suíte, o LinkGuard global do app nasce com os dois desligados: nenhum teste
# pode depender da internet. (Precisa valer antes de o app ser importado.)
os.environ["SPECTRA_VISITA"] = "0"
os.environ["SPECTRA_PHISHTANK_SEM_CHAVE"] = "0"


@pytest.fixture(autouse=True)
def sem_credenciais_de_ia(monkeypatch):
    """Nenhum teste fala com uma API real, mesmo com chave no ambiente de quem roda."""
    for nome in ("ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "GROQ_API_KEY", "GEMINI_API_KEY"):
        monkeypatch.delenv(nome, raising=False)


@pytest.fixture(autouse=True)
def banco_temporario(tmp_path, monkeypatch):
    """SQLite novo por teste. Com SPECTRA_TESTE_PG=<url>, a mesma suíte roda
    num Postgres de verdade (esquema zerado a cada teste)."""
    from spectra_link_guard.auth import bd

    monkeypatch.setattr(bd, "CAMINHO_BD", tmp_path / "teste.db")
    monkeypatch.setattr(bd, "_PRONTO", False)
    url_teste = os.getenv("SPECTRA_TESTE_PG")
    for nome in ("SPECTRA_BD_URL", "DATABASE_URL"):
        monkeypatch.delenv(nome, raising=False)
    if url_teste:
        import psycopg

        monkeypatch.setenv("SPECTRA_BD_URL", url_teste)
        # O Postgres embutido de teste às vezes recusa uma conexão isolada;
        # repetir evita falso erro na preparação (não é falha do código).
        for tentativa in range(4):
            try:
                with psycopg.connect(url_teste, autocommit=True, connect_timeout=10) as c:
                    c.execute("DROP SCHEMA IF EXISTS public CASCADE")
                    c.execute("CREATE SCHEMA public")
                break
            except psycopg.OperationalError:
                if tentativa == 3:
                    raise
                time.sleep(0.5 * (tentativa + 1))
        bd._PRONTO_PG.clear()
    yield


@pytest.fixture(autouse=True)
def origem_do_navegador(monkeypatch):
    """O TestClient simula as requisições same-origin feitas pelo frontend.

    Testes de CSRF removem ou substituem esse cabeçalho explicitamente.
    """
    from fastapi.testclient import TestClient
    from urllib.parse import urlsplit
    inicializar = TestClient.__init__

    def com_origem(self, *args, **kwargs):
        base = urlsplit(kwargs.get('base_url', 'http://testserver'))
        headers = dict(kwargs.get('headers') or {})
        headers.setdefault('origin', f'{base.scheme}://{base.netloc}')
        kwargs['headers'] = headers
        inicializar(self, *args, **kwargs)

    monkeypatch.setattr(TestClient, '__init__', com_origem)

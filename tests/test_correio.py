"""Envio de e-mail de acesso: Brevo (HTTP) ou SMTP, sem rede real."""

from __future__ import annotations

import httpx

from spectra_link_guard.auth import bd, correio


def _limpar(monkeypatch):
    for nome in ("SPECTRA_BREVO_API_KEY", "SPECTRA_SMTP_HOST", "SPECTRA_SMTP_REMETENTE"):
        monkeypatch.delenv(nome, raising=False)


def test_sem_provedor_nao_esta_configurado(monkeypatch):
    _limpar(monkeypatch)
    assert not correio.configurado()
    monkeypatch.setenv("SPECTRA_BREVO_API_KEY", "chave-teste")
    assert not correio.configurado()  # falta o remetente


def test_brevo_envia_pela_api_http_com_link_de_uso_unico(monkeypatch):
    _limpar(monkeypatch)
    monkeypatch.setenv("SPECTRA_BREVO_API_KEY", "chave-teste")
    monkeypatch.setenv("SPECTRA_SMTP_REMETENTE", "spectra@example.com")
    monkeypatch.setenv("SPECTRA_ORIGEM_PUBLICA", "https://spectra.example")
    assert correio.configurado()
    bd.criar_usuario(nome="Ana Ribeiro", email="ana@exemplo.com.br", senha_hash="x")
    enviados = []

    def falso_post(url, headers, json, timeout):
        enviados.append((url, headers, json))
        return httpx.Response(201, request=httpx.Request("POST", url))

    monkeypatch.setattr(correio.httpx, "post", falso_post)
    correio.solicitar("ana@exemplo.com.br", "redefinir")
    url, headers, corpo = enviados[0]
    assert url == "https://api.brevo.com/v3/smtp/email"
    assert headers["api-key"] == "chave-teste"
    assert corpo["to"] == [{"email": "ana@exemplo.com.br"}]
    assert corpo["sender"]["email"] == "spectra@example.com"
    assert "https://spectra.example/redefinir-senha#token=" in corpo["textContent"]


def test_falha_no_envio_nao_vaza_nem_derruba(monkeypatch, caplog):
    _limpar(monkeypatch)
    monkeypatch.setenv("SPECTRA_BREVO_API_KEY", "chave-secreta-xyz")
    monkeypatch.setenv("SPECTRA_SMTP_REMETENTE", "spectra@example.com")
    bd.criar_usuario(nome="Ana Ribeiro", email="ana@exemplo.com.br", senha_hash="x")

    def falha(*a, **k):
        raise httpx.ConnectError("sem rede")

    monkeypatch.setattr(correio.httpx, "post", falha)
    correio.solicitar("ana@exemplo.com.br", "redefinir")  # não levanta
    assert "chave-secreta-xyz" not in caplog.text and "ana@exemplo.com.br" not in caplog.text


def test_conta_inexistente_nao_dispara_envio(monkeypatch):
    _limpar(monkeypatch)
    monkeypatch.setenv("SPECTRA_BREVO_API_KEY", "chave-teste")
    monkeypatch.setenv("SPECTRA_SMTP_REMETENTE", "spectra@example.com")

    def nao_deveria(*a, **k):
        raise AssertionError("enviou para conta que não existe")

    monkeypatch.setattr(correio.httpx, "post", nao_deveria)
    correio.solicitar("ninguem@exemplo.com.br", "redefinir")

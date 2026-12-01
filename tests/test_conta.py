"""Minha conta: trocar senha, baixar os dados e excluir a conta (LGPD)."""

from __future__ import annotations

import json

import pytest

pytest.importorskip("fastapi", reason="extra 'web' não instalado")
from fastapi.testclient import TestClient  # noqa: E402

from spectra_link_guard.auth import bd, papeis  # noqa: E402
from spectra_link_guard.web.app import app  # noqa: E402

SENHA = "Senha-forte123!"


def nova_conta(email: str = "ana@exemplo.com.br") -> tuple[TestClient, dict]:
    c = TestClient(app)
    r = c.post("/api/auth/cadastrar", json={"nome": "Ana Ribeiro", "email": email, "senha": SENHA})
    assert r.status_code == 201
    return c, bd.buscar_por_email(email)


# --------------------------------------------------------------------------- #
# Trocar senha
# --------------------------------------------------------------------------- #


def test_troca_senha_exige_a_atual():
    c, _ = nova_conta()
    r = c.post("/api/auth/senha", json={"senha_atual": "errada-123", "nova_senha": "Outra-senha-456!"})
    assert r.status_code == 403


def test_troca_senha_e_derruba_as_outras_sessoes():
    c, usuario = nova_conta()
    outro = TestClient(app)
    assert outro.post("/api/auth/entrar", json={"email": usuario["email"], "senha": SENHA}).status_code == 200

    r = c.post("/api/auth/senha", json={"senha_atual": SENHA, "nova_senha": "Outra-senha-456!"})
    assert r.status_code == 200
    assert c.get("/api/auth/eu").json()["usuario"] is not None      # esta continua
    assert outro.get("/api/auth/eu").json()["usuario"] is None       # a outra caiu

    novo = TestClient(app)
    assert novo.post("/api/auth/entrar", json={"email": usuario["email"], "senha": SENHA}).status_code == 401
    assert novo.post("/api/auth/entrar", json={"email": usuario["email"], "senha": "Outra-senha-456!"}).status_code == 200


def test_nova_senha_curta_ou_igual_e_recusada():
    c, _ = nova_conta()
    assert c.post("/api/auth/senha", json={"senha_atual": SENHA, "nova_senha": "curta"}).status_code == 422
    assert c.post("/api/auth/senha", json={"senha_atual": SENHA, "nova_senha": SENHA}).status_code == 422


def test_rotas_de_conta_exigem_sessao():
    anon = TestClient(app)
    assert anon.post("/api/auth/senha", json={"senha_atual": "x", "nova_senha": "y" * 9}).status_code == 401
    assert anon.get("/api/auth/meus-dados").status_code == 401
    assert anon.post("/api/auth/excluir-conta", json={"senha": "x"}).status_code == 401


# --------------------------------------------------------------------------- #
# Baixar dados
# --------------------------------------------------------------------------- #


def test_meus_dados_traz_conta_analises_e_comunidade_sem_hash():
    c, usuario = nova_conta()
    assert c.post("/api/analisar", json={"url": "https://exemplo.com/x", "offline": True}).status_code == 200
    c.put("/api/perfil", json={"nome": "Ana Ribeiro", "bio": "Gosto de segurança", "foto": ""})

    r = c.get("/api/auth/meus-dados")
    assert r.status_code == 200
    assert "attachment" in r.headers["content-disposition"]
    dados = json.loads(r.content)
    assert dados["conta"]["email"] == usuario["email"]
    assert dados["perfil"]["bio"] == "Gosto de segurança"
    assert dados["analises"][0]["dominio"] == "exemplo.com"
    for chave in ("publicacoes", "comentarios", "mensagens", "seguindo", "seguidores", "curtidas", "midias"):
        assert chave in dados
    assert "senha_hash" not in r.text and "$argon2" not in r.text


# --------------------------------------------------------------------------- #
# Excluir conta
# --------------------------------------------------------------------------- #


def test_excluir_conta_exige_senha():
    c, usuario = nova_conta()
    assert c.post("/api/auth/excluir-conta", json={"senha": "errada"}).status_code == 403
    assert bd.buscar_por_id(usuario["id"]) is not None


def test_excluir_conta_apaga_tudo_e_encerra_a_sessao():
    c, usuario = nova_conta()
    c.post("/api/analisar", json={"url": "https://exemplo.com/x", "offline": True})
    with bd.conexao() as con:
        con.execute(
            "INSERT INTO publicacoes(id,tipo,autor,titulo,texto,criado_em) VALUES (?,?,?,?,?,?)",
            ("pub-1", "forum", usuario["id"], "Título de teste", "Texto de teste longo", "2026-11-30T00:00:00+00:00"),
        )
        con.execute(
            "INSERT INTO respostas(publicacao,autor,texto,criado_em) VALUES (?,?,?,?)",
            ("pub-1", usuario["id"], "comentário", "2026-11-30T00:00:00+00:00"),
        )

    r = c.post("/api/auth/excluir-conta", json={"senha": SENHA})
    assert r.status_code == 200
    assert bd.buscar_por_id(usuario["id"]) is None
    assert c.get("/api/auth/eu").json()["usuario"] is None
    with bd.conexao() as con:
        for tabela, coluna in (("analises", "usuario_id"), ("publicacoes", "autor"), ("respostas", "autor"), ("sessoes", "usuario_id")):
            assert con.execute(f"SELECT COUNT(*) FROM {tabela} WHERE {coluna} = ?", (usuario["id"],)).fetchone()[0] == 0
    # o e-mail volta a ficar livre
    assert TestClient(app).post("/api/auth/cadastrar", json={"nome": "Ana Ribeiro", "email": usuario["email"], "senha": SENHA}).status_code == 201


def test_conta_master_nao_se_exclui_pela_interface():
    c, usuario = nova_conta()
    papeis.definir(usuario["id"], "master", usuario["id"])
    assert c.post("/api/auth/excluir-conta", json={"senha": SENHA}).status_code == 409
    assert bd.buscar_por_id(usuario["id"]) is not None

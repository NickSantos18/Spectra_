"""Direitos do titular sobre a própria conta (LGPD, art. 18).

* :func:`exportar` reúne tudo o que o Spectra guarda sobre a pessoa, para ela
  baixar (acesso e portabilidade);
* :func:`excluir` apaga a conta e os dados ligados a ela (eliminação).

Fica de fora apenas o registro de ações administrativas, que guarda o
identificador opaco da conta para auditoria, sem nome nem e-mail.
"""

from __future__ import annotations

from typing import Any

from . import bd


def _linhas(con, sql: str, parametros: tuple) -> list[dict[str, Any]]:
    return [dict(linha) for linha in con.execute(sql, parametros).fetchall()]


def exportar(usuario_id: str) -> dict[str, Any]:
    """Todos os dados da conta, em estruturas simples (prontas para JSON)."""
    with bd.conexao() as con:
        usuario = con.execute(
            "SELECT id, nome, email, email_verificado, criado_em, ultimo_acesso FROM usuarios WHERE id = ?",
            (usuario_id,),
        ).fetchone()
        if usuario is None:
            return {}
        perfil = con.execute("SELECT bio, foto FROM perfis WHERE usuario_id = ?", (usuario_id,)).fetchone()
        dados = {
            "conta": dict(usuario),
            "perfil": dict(perfil) if perfil else {"bio": "", "foto": ""},
            "analises": _linhas(
                con,
                "SELECT host, dominio, risco, nivel, codigos, quando FROM analises WHERE usuario_id = ? ORDER BY quando",
                (usuario_id,),
            ),
            "publicacoes": _linhas(
                con,
                "SELECT id, tipo, titulo, texto, criado_em FROM publicacoes WHERE autor = ? ORDER BY criado_em",
                (usuario_id,),
            ),
            "comentarios": _linhas(
                con,
                "SELECT publicacao, texto, criado_em FROM respostas WHERE autor = ? ORDER BY criado_em",
                (usuario_id,),
            ),
            "mensagens": _linhas(
                con,
                "SELECT remetente, destinatario, texto, criado_em FROM mensagens "
                "WHERE remetente = ? OR destinatario = ? ORDER BY id",
                (usuario_id, usuario_id),
            ),
            "seguindo": [l["seguido"] for l in _linhas(con, "SELECT seguido FROM seguidores WHERE seguidor = ?", (usuario_id,))],
            "seguidores": [l["seguidor"] for l in _linhas(con, "SELECT seguidor FROM seguidores WHERE seguido = ?", (usuario_id,))],
            "curtidas": _linhas(con, "SELECT publicacao, criado_em FROM curtidas WHERE usuario = ?", (usuario_id,)),
            "midias": _linhas(
                con, "SELECT id, mime, criado_em FROM midias WHERE usuario_id = ? ORDER BY criado_em", (usuario_id,)
            ),
        }
    return dados


def excluir(usuario_id: str) -> None:
    """Apaga a conta e o que é dela. Publicações e comentários não têm
    exclusão em cascata (são de interesse de outros membros), então saem aqui,
    explicitamente; o resto cai em cascata ao apagar o usuário."""
    with bd.conexao() as con:
        con.execute("DELETE FROM respostas WHERE autor = ?", (usuario_id,))
        con.execute("DELETE FROM publicacoes WHERE autor = ?", (usuario_id,))
        con.execute("DELETE FROM fluxos_google WHERE usuario_id = ?", (usuario_id,))
        con.execute("DELETE FROM usuarios WHERE id = ?", (usuario_id,))

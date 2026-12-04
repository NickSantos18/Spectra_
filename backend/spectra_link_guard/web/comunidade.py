"""Perfis, mensagens privadas e comunidade, com persistência no SQLite."""
import base64
import struct
import uuid
from datetime import timedelta

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field

from ..auth import bd, usuario_atual, protecao, google, correio, papeis
from .midias import validar_imagem, ImagemOcupada

router = APIRouter()
bd.registrar_esquema("""
CREATE TABLE IF NOT EXISTS seguidores (
 seguidor TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
 seguido TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
 criado_em TEXT NOT NULL, PRIMARY KEY(seguidor, seguido), CHECK(seguidor != seguido));
CREATE INDEX IF NOT EXISTS idx_seguidores_seguido ON seguidores(seguido);
CREATE TABLE IF NOT EXISTS perfis (
 usuario_id TEXT PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
 bio TEXT NOT NULL DEFAULT '', foto TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS mensagens (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 remetente TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
 destinatario TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
 texto TEXT NOT NULL, criado_em TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_mensagens_conversa ON mensagens(remetente, destinatario, id);
CREATE TABLE IF NOT EXISTS publicacoes (
 id TEXT PRIMARY KEY, tipo TEXT NOT NULL, autor TEXT NOT NULL REFERENCES usuarios(id),
 titulo TEXT NOT NULL, texto TEXT NOT NULL, criado_em TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS respostas (
 id INTEGER PRIMARY KEY AUTOINCREMENT, publicacao TEXT NOT NULL REFERENCES publicacoes(id) ON DELETE CASCADE,
 autor TEXT NOT NULL REFERENCES usuarios(id), texto TEXT NOT NULL, criado_em TEXT NOT NULL);
""")
# Tabelas à parte (e não colunas novas em mensagens): CREATE TABLE IF NOT
# EXISTS funciona igual no SQLite e no Postgres de bancos que já existem.
bd.registrar_esquema("""
CREATE TABLE IF NOT EXISTS mensagens_editadas (
 mensagem_id INTEGER PRIMARY KEY REFERENCES mensagens(id) ON DELETE CASCADE,
 editada_em TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS conversas_limpas (
 usuario_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
 contato TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
 ate_id INTEGER NOT NULL, PRIMARY KEY(usuario_id, contato));
""")


def exigir(request):
    u = usuario_atual(request.cookies.get("spectra_sessao"))
    if not u:
        raise HTTPException(401, "Entre na sua conta para continuar.")
    if request.method != "GET":
        if not protecao.origem_permitida(request):
            raise HTTPException(403, "Origem inválida.")
    return u


def pode_publicar(u):
    """Blog e avisos são dos admins; o papel vem só do banco (ver auth/papeis.py)."""
    return papeis.eh_admin(u)


def data():
    return bd.agora().isoformat(timespec="seconds")


class Perfil(BaseModel):
    nome: str = Field(min_length=3, max_length=120)
    bio: str = Field(default="", max_length=1000)
    foto: str = Field(default="", max_length=700000)


@router.get("/api/perfil")
def perfil(request: Request):
    u = exigir(request)
    with bd.conexao() as con:
        p = con.execute("SELECT bio, foto FROM perfis WHERE usuario_id = ?", (u["id"],)).fetchone()
    master = papeis.eh_master(u)
    dados = dict(p) if p else {"bio": "", "foto": ""}
    return {**bd.publico(u), **dados,
            # O robô do master aparece enquanto não houver foto própria; "foto"
            # continua sendo só a escolhida pela pessoa (é ela que o perfil salva).
            "foto_padrao": papeis.FOTO_MASTER if master and not dados.get("foto") else "",
            "ip": request.client.host if request.client else "Indisponível",
            "papel": papeis.papel(u["id"]), "admin": papeis.eh_admin(u), "master": master,
            "pode_publicar": pode_publicar(u),
            "google_disponivel":google.configurado(),"email_disponivel":correio.configurado()}


@router.get("/api/usuarios/{identificador}/perfil")
def perfil_membro(identificador: str, request: Request):
    visitante = exigir(request)
    with bd.conexao() as con:
        linha = con.execute("""SELECT u.id,u.nome,u.criado_em,COALESCE(p.bio,'') AS bio,
            COALESCE(p.foto,'') AS foto,
            EXISTS(SELECT 1 FROM seguidores s WHERE s.seguidor=? AND s.seguido=u.id) AS seguindo,
            (SELECT COUNT(*) FROM publicacoes pub WHERE pub.autor=u.id) AS total_publicacoes
            FROM usuarios u LEFT JOIN perfis p ON p.usuario_id=u.id WHERE u.id=?""",
            (visitante["id"], identificador)).fetchone()
        if not linha:
            raise HTTPException(404, "Perfil não encontrado.")
        return papeis.com_foto_master(con, [dict(linha)], "id", "foto")[0]


@router.put("/api/perfil")
def salvar_perfil(p: Perfil, request: Request):
    u = exigir(request)
    if len(p.nome.strip()) < 3:
        raise HTTPException(422, "Informe um nome com pelo menos 3 caracteres.")
    if p.foto:
        # A interface converte a foto em PNG. SVG e URLs externas não são aceitos.
        try:
            if not p.foto.startswith("data:image/png;base64,"):
                raise ValueError()
            raw = base64.b64decode(p.foto.split(",", 1)[1], validate=True)
            raw=validar_imagem(raw,'image/png',max_dimensao=512)
            p.foto='data:image/png;base64,'+base64.b64encode(raw).decode()
        except ImagemOcupada as exc:
            raise HTTPException(429,str(exc))
        except (ValueError, struct.error):
            raise HTTPException(422, "Use uma imagem PNG de até 512 × 512 pixels.")
    with bd.conexao() as con:
        con.execute("UPDATE usuarios SET nome = ? WHERE id = ?", (p.nome.strip(), u["id"]))
        con.execute("INSERT INTO perfis(usuario_id,bio,foto) VALUES (?,?,?) ON CONFLICT(usuario_id) DO UPDATE SET bio=excluded.bio,foto=excluded.foto", (u["id"], p.bio.strip(), p.foto))
    return {"ok": True}


@router.get("/api/comunidade/usuarios")
def usuarios(request: Request, busca: str = ""):
    u = exigir(request)
    if len(busca) > 120:
        raise HTTPException(422, "Busca muito longa.")
    with bd.conexao() as con:
        rows = con.execute("SELECT u.id,u.nome,COALESCE(p.foto,'') AS foto,COALESCE(p.bio,'') AS bio FROM usuarios u LEFT JOIN perfis p ON p.usuario_id=u.id WHERE u.id != ? AND instr(lower(u.nome),lower(?)) > 0 AND EXISTS (SELECT 1 FROM seguidores s WHERE (s.seguidor=? AND s.seguido=u.id) OR (s.seguidor=u.id AND s.seguido=?)) ORDER BY u.nome LIMIT 50", (u["id"], busca, u["id"], u["id"])).fetchall()
        contatos = papeis.com_foto_master(con, [dict(r) for r in rows], "id", "foto")
        # Prévia da última mensagem de cada conversa (respeitando o que a
        # pessoa já limpou do lado dela), para a lista parecer viva.
        for c in contatos:
            ultima = con.execute(
                "SELECT m.texto,m.criado_em,m.remetente FROM mensagens m WHERE ((m.remetente=? AND m.destinatario=?) OR (m.remetente=? AND m.destinatario=?)) "
                "AND m.id > COALESCE((SELECT l.ate_id FROM conversas_limpas l WHERE l.usuario_id=? AND l.contato=?),0) ORDER BY m.id DESC LIMIT 1",
                (u["id"], c["id"], c["id"], u["id"], u["id"], c["id"])).fetchone()
            c["ultima"] = {"texto": ultima["texto"][:120], "criado_em": ultima["criado_em"], "minha": ultima["remetente"] == u["id"]} if ultima else None
    # Conversas com mensagem recente primeiro; depois, ordem alfabética.
    com = sorted((c for c in contatos if c["ultima"]), key=lambda c: c["ultima"]["criado_em"], reverse=True)
    sem = sorted((c for c in contatos if not c["ultima"]), key=lambda c: c["nome"].lower())
    return com + sem


@router.post("/api/usuarios/{contato}/seguir")
def seguir(contato: str, request: Request):
    u = exigir(request)
    if contato == u["id"] or not bd.buscar_por_id(contato):
        raise HTTPException(404, "Usuário não encontrado.")
    with bd.conexao() as con:
        con.execute("INSERT OR IGNORE INTO seguidores VALUES (?,?,?)", (u["id"], contato, data()))
    return {"seguindo": True}


@router.delete("/api/usuarios/{contato}/seguir")
def deixar_seguir(contato: str, request: Request):
    u = exigir(request)
    with bd.conexao() as con:
        con.execute("DELETE FROM seguidores WHERE seguidor=? AND seguido=?", (u["id"], contato))
    return {"seguindo": False}


def exigir_vinculo(con, usuario, contato):
    if not con.execute("SELECT 1 FROM seguidores WHERE (seguidor=? AND seguido=?) OR (seguidor=? AND seguido=?)", (usuario,contato,contato,usuario)).fetchone():
        raise HTTPException(403, "Siga esta pessoa no Explorar para conversar.")


class Mensagem(BaseModel):
    texto: str = Field(min_length=1, max_length=4000)


@router.get("/api/chat/{contato}")
def conversa(contato: str, request: Request, depois: int = Query(0, ge=0, le=2**63 - 1)):
    # O teto é o maior INTEGER do SQLite; acima dele a consulta dava erro 500.
    u = exigir(request)
    with bd.conexao() as con:
        exigir_vinculo(con, u["id"], contato)
        limpa = con.execute("SELECT ate_id FROM conversas_limpas WHERE usuario_id=? AND contato=?", (u["id"], contato)).fetchone()
        rows = con.execute(
            "SELECT m.id,m.remetente,m.destinatario,m.texto,m.criado_em,e.editada_em FROM mensagens m "
            "LEFT JOIN mensagens_editadas e ON e.mensagem_id=m.id "
            "WHERE m.id > ? AND ((m.remetente=? AND m.destinatario=?) OR (m.remetente=? AND m.destinatario=?)) ORDER BY m.id DESC LIMIT 100",
            (max(depois, limpa["ate_id"] if limpa else 0), u["id"], contato, contato, u["id"])).fetchall()
    return [dict(r, editada=bool(r["editada_em"])) for r in reversed(rows)]


@router.post("/api/chat/{contato}", status_code=201)
def enviar(contato: str, p: Mensagem, request: Request):
    u = exigir(request)
    if contato == u["id"] or not bd.buscar_por_id(contato):
        raise HTTPException(404, "Usuário não encontrado.")
    if not p.texto.strip():
        raise HTTPException(422, "Escreva uma mensagem.")
    with bd.conexao() as con:
        exigir_vinculo(con, u["id"], contato)
        recentes = con.execute("SELECT COUNT(*) FROM mensagens WHERE remetente=? AND criado_em>?", (u["id"], (bd.agora()-timedelta(minutes=1)).isoformat(timespec="seconds"))).fetchone()[0]
        if recentes >= 30:
            raise HTTPException(429, "Aguarde um momento para enviar mais mensagens.")
        con.execute("INSERT INTO mensagens(remetente,destinatario,texto,criado_em) VALUES (?,?,?,?)", (u["id"], contato, p.texto.strip(), data()))
    return {"ok": True}


def _minha_mensagem(con, usuario, mensagem_id):
    """Só quem enviou edita ou apaga; para os outros a mensagem "não existe"."""
    r = con.execute("SELECT id,remetente,destinatario FROM mensagens WHERE id=?", (mensagem_id,)).fetchone()
    if not r or r["remetente"] != usuario:
        raise HTTPException(404, "Mensagem não encontrada.")
    return r


@router.put("/api/chat/mensagens/{mensagem_id}")
def editar_mensagem(mensagem_id: int, p: Mensagem, request: Request):
    u = exigir(request)
    if not p.texto.strip():
        raise HTTPException(422, "Escreva uma mensagem.")
    with bd.conexao() as con:
        _minha_mensagem(con, u["id"], mensagem_id)
        con.execute("UPDATE mensagens SET texto=? WHERE id=? AND remetente=?", (p.texto.strip(), mensagem_id, u["id"]))
        con.execute("INSERT INTO mensagens_editadas(mensagem_id,editada_em) VALUES (?,?) "
                    "ON CONFLICT(mensagem_id) DO UPDATE SET editada_em=excluded.editada_em", (mensagem_id, data()))
    return {"ok": True}


@router.delete("/api/chat/mensagens/{mensagem_id}")
def apagar_mensagem(mensagem_id: int, request: Request):
    """Apaga para os dois lados: a mensagem é de quem a enviou."""
    u = exigir(request)
    with bd.conexao() as con:
        _minha_mensagem(con, u["id"], mensagem_id)
        con.execute("DELETE FROM mensagens WHERE id=? AND remetente=?", (mensagem_id, u["id"]))
    return {"ok": True}


@router.delete("/api/chat/{contato}")
def limpar_conversa(contato: str, request: Request):
    """Limpa a conversa só do lado de quem pediu; a outra pessoa continua vendo."""
    u = exigir(request)
    with bd.conexao() as con:
        exigir_vinculo(con, u["id"], contato)
        ultima = con.execute("SELECT COALESCE(MAX(id),0) FROM mensagens WHERE (remetente=? AND destinatario=?) OR (remetente=? AND destinatario=?)",
                             (u["id"], contato, contato, u["id"])).fetchone()[0]
        con.execute("INSERT INTO conversas_limpas(usuario_id,contato,ate_id) VALUES (?,?,?) "
                    "ON CONFLICT(usuario_id,contato) DO UPDATE SET ate_id=excluded.ate_id", (u["id"], contato, ultima))
    return {"ok": True}


class Publicacao(BaseModel):
    titulo: str = Field(min_length=5, max_length=180)
    texto: str = Field(min_length=10, max_length=20000)
    midias: list[str] = Field(default_factory=list, max_length=4)


def tipo_valido(tipo):
    if tipo not in ("blog", "forum", "aviso"):
        raise HTTPException(404, "Página não encontrada.")


@router.get("/api/comunidade/{tipo}")
def listar(tipo: str, request: Request, autor: str | None = None):
    u = exigir(request)
    if tipo != "explorar":
        tipo_valido(tipo)
    # O feed (Explorar) é da comunidade: os posts do blog ficam só no Blog.
    # No perfil de alguém (autor informado) aparece tudo o que a pessoa publicou.
    filtro_feed = " AND p.tipo<>'blog'" if tipo == "explorar" and autor is None else ""
    with bd.conexao() as con:
        rows = con.execute("SELECT p.*,u.nome AS autor_nome,COALESCE(f.foto,'') AS autor_foto,COALESCE(f.bio,'') AS autor_bio,COALESCE(pa.papel,'membro') AS autor_papel,EXISTS(SELECT 1 FROM seguidores s WHERE s.seguidor=? AND s.seguido=p.autor) AS seguindo, (SELECT count(*) FROM respostas r WHERE r.publicacao=p.id) AS respostas, (SELECT count(*) FROM curtidas c WHERE c.publicacao=p.id) AS curtidas, EXISTS(SELECT 1 FROM curtidas c WHERE c.publicacao=p.id AND c.usuario=?) AS curtiu, EXISTS(SELECT 1 FROM fixadas fx WHERE fx.publicacao=p.id) AS fixado FROM publicacoes p JOIN usuarios u ON u.id=p.autor LEFT JOIN perfis f ON f.usuario_id=u.id LEFT JOIN papeis pa ON pa.usuario_id=u.id WHERE (?='explorar' OR tipo=?) AND (? IS NULL OR p.autor=?)" + filtro_feed + " ORDER BY fixado DESC,criado_em DESC,p.id DESC LIMIT 100", (u["id"],u["id"],tipo,tipo,autor,autor)).fetchall()
        from .explorar import com_midias
        return papeis.com_foto_master(con, com_midias(con, rows), "autor", "autor_foto")


@router.post("/api/comunidade/{tipo}", status_code=201)
def publicar(tipo: str, p: Publicacao, request: Request):
    u = exigir(request)
    tipo_valido(tipo)
    if tipo in ("blog", "aviso") and not pode_publicar(u):
        raise HTTPException(403, "Só administradores publicam no blog e nos avisos.")
    if len(p.titulo.strip()) < 5 or len(p.texto.strip()) < 10:
        raise HTTPException(422, "Preencha o título e o conteúdo.")
    novo = uuid.uuid4().hex
    with bd.conexao() as con:
        recentes = con.execute("SELECT count(*) FROM publicacoes WHERE autor=? AND criado_em>?", (u["id"], (bd.agora()-timedelta(hours=1)).isoformat(timespec="seconds"))).fetchone()[0]
        if recentes >= 10:
            raise HTTPException(429, "Limite de 10 publicações por hora.")
        con.execute("INSERT INTO publicacoes VALUES (?,?,?,?,?,?)", (novo, tipo, u["id"], p.titulo.strip(), p.texto.strip(), data()))
        from .explorar import vincular
        vincular(con,u['id'],novo,p.midias)
        if tipo == "aviso":  # aviso importante nasce fixado no topo
            con.execute("INSERT INTO fixadas VALUES (?,?)", (novo, data()))
    if tipo in ("blog", "aviso"):
        papeis.registrar_acao(u["id"], "publicar_" + tipo, novo, p.titulo.strip())
    return {"id": novo}


@router.get("/api/publicacoes/{identificador}/respostas")
def respostas(identificador: str, request: Request):
    exigir(request)
    with bd.conexao() as con:
        rows = con.execute("SELECT r.*,u.nome AS autor_nome,COALESCE(pf.foto,'') AS autor_foto,COALESCE(pf.bio,'') AS autor_bio FROM respostas r JOIN usuarios u ON u.id=r.autor LEFT JOIN perfis pf ON pf.usuario_id=r.autor WHERE publicacao=? ORDER BY r.id LIMIT 200", (identificador,)).fetchall()
        return papeis.com_foto_master(con, [dict(r) for r in rows], "autor", "autor_foto")


@router.post("/api/publicacoes/{identificador}/respostas", status_code=201)
def responder(identificador: str, p: Mensagem, request: Request):
    u = exigir(request)
    if not p.texto.strip():
        raise HTTPException(422, "Escreva uma resposta.")
    with bd.conexao() as con:
        pub = con.execute("SELECT autor FROM publicacoes WHERE id=?", (identificador,)).fetchone()
        if not pub:
            raise HTTPException(404, "Publicação não encontrada.")
        recentes = con.execute("SELECT count(*) FROM respostas WHERE autor=? AND criado_em>?", (u["id"], (bd.agora()-timedelta(minutes=1)).isoformat(timespec="seconds"))).fetchone()[0]
        if recentes >= 10:
            raise HTTPException(429, "Aguarde um momento antes de responder novamente.")
        texto = p.texto.strip()
        con.execute("INSERT INTO respostas(publicacao,autor,texto,criado_em) VALUES (?,?,?,?)", (identificador,u["id"],texto,data()))
        # Avisa quem publicou e quem já participou da conversa.
        from .interacoes import notificar
        notificar(con, pub["autor"], u["id"], "comentario", identificador, texto)
        for (outro,) in con.execute("SELECT DISTINCT autor FROM respostas WHERE publicacao=? AND autor NOT IN (?,?)", (identificador, u["id"], pub["autor"])).fetchall():
            notificar(con, outro, u["id"], "resposta", identificador, texto)
    return {"ok": True}


@router.delete("/api/publicacoes/{identificador}")
def excluir(identificador: str, request: Request):
    u = exigir(request)
    with bd.conexao() as con:
        p = con.execute("SELECT autor FROM publicacoes WHERE id=?", (identificador,)).fetchone()
        moderacao = p is not None and p["autor"] != u["id"]
        if not p or (moderacao and not papeis.eh_admin(u)):
            raise HTTPException(404, "Publicação não encontrada.")
        midias=[r[0] for r in con.execute('SELECT midia FROM publicacao_midias WHERE publicacao=?',(identificador,))]
        con.execute("DELETE FROM publicacoes WHERE id=?", (identificador,))
        for midia in midias:con.execute('DELETE FROM midias WHERE id=?',(midia,))
    if moderacao:
        papeis.registrar_acao(u["id"], "excluir", identificador)
    return {"ok": True}

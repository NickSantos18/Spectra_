"""Conversas: editar e apagar as próprias mensagens, limpar a conversa do seu
lado e a prévia da última mensagem na lista de contatos."""
from fastapi.testclient import TestClient

from spectra_link_guard.web.app import app


def conta(email, nome):
    c = TestClient(app)
    r = c.post('/api/auth/cadastrar', json={'nome': nome, 'email': email, 'senha': 'Senha-forte123!'})
    assert r.status_code == 201, r.text
    return c, r.json()['usuario']['id']


def par():
    a, aid = conta('ana@example.com', 'Ana Ribeiro')
    b, bid = conta('bruno@example.com', 'Bruno Lima')
    assert a.post(f'/api/usuarios/{bid}/seguir').status_code == 200
    return a, aid, b, bid


def test_editar_a_propria_mensagem_marca_editada():
    a, aid, b, bid = par()
    assert a.post(f'/api/chat/{bid}', json={'texto': 'Oi, tudo bem?'}).status_code == 201
    msg = a.get(f'/api/chat/{bid}').json()[0]
    assert msg['editada'] is False
    assert a.put(f'/api/chat/mensagens/{msg["id"]}', json={'texto': 'Oi! Tudo bem?'}).status_code == 200
    vista_por_b = b.get(f'/api/chat/{aid}').json()[0]
    assert vista_por_b['texto'] == 'Oi! Tudo bem?' and vista_por_b['editada'] is True
    # Quem recebeu não edita a mensagem dos outros.
    assert b.put(f'/api/chat/mensagens/{msg["id"]}', json={'texto': 'mudei'}).status_code == 404
    assert a.put(f'/api/chat/mensagens/{msg["id"]}', json={'texto': '   '}).status_code == 422


def test_apagar_a_propria_mensagem_some_para_os_dois():
    a, aid, b, bid = par()
    a.post(f'/api/chat/{bid}', json={'texto': 'mensagem errada'})
    a.post(f'/api/chat/{bid}', json={'texto': 'mensagem certa'})
    errada = a.get(f'/api/chat/{bid}').json()[0]
    assert b.delete(f'/api/chat/mensagens/{errada["id"]}').status_code == 404
    assert a.delete(f'/api/chat/mensagens/{errada["id"]}').status_code == 200
    assert [m['texto'] for m in b.get(f'/api/chat/{aid}').json()] == ['mensagem certa']
    assert a.delete(f'/api/chat/mensagens/{errada["id"]}').status_code == 404


def test_limpar_conversa_so_do_meu_lado():
    a, aid, b, bid = par()
    a.post(f'/api/chat/{bid}', json={'texto': 'antiga'})
    assert b.delete(f'/api/chat/{aid}').status_code == 200
    assert b.get(f'/api/chat/{aid}').json() == []
    assert [m['texto'] for m in a.get(f'/api/chat/{bid}').json()] == ['antiga']
    a.post(f'/api/chat/{bid}', json={'texto': 'nova'})
    assert [m['texto'] for m in b.get(f'/api/chat/{aid}').json()] == ['nova']


def test_lista_de_contatos_traz_previa_da_ultima_mensagem():
    a, aid, b, bid = par()
    assert a.get('/api/comunidade/usuarios').json()[0]['ultima'] is None
    a.post(f'/api/chat/{bid}', json={'texto': 'Viu o golpe do Pix novo?'})
    contato = a.get('/api/comunidade/usuarios').json()[0]
    assert contato['ultima']['texto'] == 'Viu o golpe do Pix novo?' and contato['ultima']['minha'] is True
    assert b.get('/api/comunidade/usuarios').json()[0]['ultima']['minha'] is False
    b.delete(f'/api/chat/{aid}')
    assert b.get('/api/comunidade/usuarios').json()[0]['ultima'] is None

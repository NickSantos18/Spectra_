import base64
from io import BytesIO
from PIL import Image
from fastapi.testclient import TestClient
from spectra_link_guard.web.app import app, PARCIAIS
from spectra_link_guard.web.desafios import JOGOS

_png=BytesIO()
Image.new('RGBA',(1,1),(255,255,255,255)).save(_png,format='PNG',optimize=True)
PNG=_png.getvalue()


def conta(email):
    c=TestClient(app)
    r=c.post('/api/auth/cadastrar',json={'nome':'Pessoa Teste','email':email,'senha':'Senha-forte123!'})
    assert r.status_code==201
    return c,r.json()['usuario']['id']


def test_conexoes_direcionais_e_privadas():
    a,aid=conta('a@example.com');b,bid=conta('b@example.com');c,_=conta('c@example.com')
    a.post('/api/usuarios/'+bid+'/seguir')
    assert a.get('/api/conexoes/seguindo').json()[0]['id']==bid
    assert a.get('/api/conexoes/seguidores').json()==[]
    assert b.get('/api/conexoes/seguidores').json()[0]['id']==aid
    assert c.get('/api/conexoes/seguidores').json()==[]
    assert set(b.get('/api/conexoes/seguidores').json()[0])=={'id','nome','foto','seguindo'}
    assert TestClient(app).get('/api/conexoes/seguidores').status_code==401


def test_midias_ownership_publicacao_range_e_exclusao():
    a,aid=conta('a@example.com');b,_=conta('b@example.com');anon=TestClient(app)
    url='/api/midias'
    assert anon.post(url,content=PNG,headers={'content-type':'image/png'}).status_code==401
    assert a.post(url,content=b'<script/>',headers={'content-type':'image/png'}).status_code==415
    up=a.post(url,content=PNG,headers={'content-type':'image/png'})
    assert up.status_code==201
    midia=up.json()['id'];url=up.json()['url']
    assert b.get(url).status_code==404
    assert anon.get(url).status_code==401
    post={'titulo':'Foto de segurança','texto':'Um exemplo para discutir segurança.','midias':[midia]}
    assert b.post('/api/comunidade/forum',json=post).status_code==403
    assert b.get('/api/comunidade/forum').json()==[]
    r=a.post('/api/comunidade/forum',json=post);assert r.status_code==201
    ident=r.json()['id']
    feed=b.get('/api/comunidade/explorar').json()
    assert feed[0]['midias'][0]['url']==url
    arquivo=b.get(url)
    Image.open(BytesIO(arquivo.content)).verify()
    guardado=arquivo.content
    assert arquivo.headers['x-content-type-options']=='nosniff'
    faixa=b.get(url,headers={'Range':'bytes=2-5'})
    assert faixa.status_code==206 and faixa.content==guardado[2:6]
    assert b.get(url,headers={'Range':'bytes=-4'}).content==guardado[-4:]
    assert b.get(url,headers={'Range':'bytes=99999-'}).status_code==416
    assert b.get(url,headers={'Range':'bytes='+'9'*100+'-'}).status_code==416
    assert b.head(url).headers['content-length']==str(len(guardado))
    assert a.post('/api/comunidade/forum',json=post).status_code==403
    assert a.delete('/api/publicacoes/'+ident).status_code==200
    assert b.get(url).status_code==404 and a.get(url).status_code==404


def test_video_tipo_e_limites():
    a,_=conta('a@example.com')
    mp4=b'\x00\x00\x00\x18ftypisom\x00\x00\x00\x00isommp42'
    up=a.post('/api/midias',content=mp4,headers={'content-type':'video/mp4'})
    assert up.status_code==201 and up.json()['tipo']=='video'
    assert a.get(up.json()['url'],headers={'Range':'bytes=0-7'}).content==mp4[:8]
    assert a.post('/api/midias',content=PNG,headers={'content-type':'text/html'}).status_code==415
    assert a.post('/api/midias',content=b'a'*(10*1024*1024+1),headers={'content-type':'image/png'}).status_code==413
    assert a.post('/api/midias',content=PNG,headers={'content-type':'image/png','Origin':'https://outro.invalid'}).status_code==403


def _fase_publica(cliente, jogo, fase):
    return cliente.get(f'/api/desafios/{jogo}/fases/{fase}').json()


def jogada(cliente, jogo, fase, certa=True):
    """Monta a jogada no formato de cada modo. A API usa códigos opacos; o teste
    localiza cada item pelo texto."""
    f = JOGOS[jogo]['fases'][fase - 1]
    dados = _fase_publica(cliente, jogo, fase)
    assert dados['modo'] == f['modo']
    texto_interno = {i['id']: i['texto'] for i in f['itens']}
    codigo = {i['texto']: i['id'] for i in dados['itens']}
    de = lambda interno: codigo[texto_interno[interno]]
    modo = f['modo']
    if modo in ('marcar', 'apontar', 'escolha'):
        if certa:
            return {'itens': [de(c) for c in f['correta']]}
        errado = next(i['id'] for i in f['itens'] if i['id'] not in f['correta'])
        return {'itens': [de(errado)]}
    if modo == 'ordem':
        ordem = [de(c) for c in f['correta']]
        return {'itens': ordem if certa else list(reversed(ordem))}
    if modo == 'classificar':
        outra = {'protege': 'arrisca', 'arrisca': 'protege'}
        mapa = {de(i): pilha for i, pilha in f['correta'].items()}
        if not certa:
            primeiro = next(iter(mapa))
            mapa[primeiro] = outra[mapa[primeiro]]
        return {'mapa': mapa}
    if modo == 'combinar':
        alvo_texto = {a['id']: a['texto'] for a in f['alvos']}
        codigo_alvo = {a['texto']: a['id'] for a in dados['alvos']}
        mapa = {de(i): codigo_alvo[alvo_texto[a]] for i, a in f['correta'].items()}
        if not certa:
            chaves = list(mapa)
            mapa[chaves[0]], mapa[chaves[1]] = mapa[chaves[1]], mapa[chaves[0]]
        return {'mapa': mapa}
    raise AssertionError(modo)


def test_cinco_trilhas_sao_cinco_tipos_de_jogo():
    modos = {id: {f['modo'] for f in j['fases']} for id, j in JOGOS.items()}
    assert modos == {'phishing': {'marcar'}, 'conta': {'classificar'}, 'incidente': {'ordem'},
                     'defesa': {'combinar'}, 'links': {'apontar'}}
    a,_=conta('a@example.com')
    catalogo = {j['id']: j for j in a.get('/api/desafios').json()}
    assert len({j['tipo'] for j in catalogo.values()}) == 5
    # Caça aos sinais e Raio-X mostram a mensagem/endereço na ordem de leitura.
    for jogo in ('phishing', 'links'):
        f = JOGOS[jogo]['fases'][0]
        assert [i['texto'] for i in _fase_publica(a, jogo, 1)['itens']] == [i['texto'] for i in f['itens']]
    assert _fase_publica(a, 'phishing', 1)['canal'] == 'sms'
    assert {c['id'] for c in _fase_publica(a, 'conta', 1)['categorias']} == {'protege', 'arrisca'}
    assert len(_fase_publica(a, 'defesa', 1)['alvos']) == 4
    assert _fase_publica(a, 'links', 1)['tempo'] > 0


def test_cinco_trilhas_sequenciais_correcao_e_progresso_isolado():
    a,_=conta('a@example.com');b,_=conta('b@example.com')
    anon=TestClient(app)
    assert anon.get('/api/desafios').status_code==401
    assert len(a.get('/api/desafios').json())==5
    for id,jogo in JOGOS.items():
        assert a.get(f'/api/desafios/{id}/fases/2').status_code==403
        assert a.post(f'/api/desafios/{id}/fases/2/responder',json={'itens':['x']}).status_code==403
        for fase,f in enumerate(jogo['fases'],1):
            dados=_fase_publica(a,id,fase)
            assert 'correta' not in dados and 'explicacao' not in dados
            assert len(dados['itens'])>=3
            errada=a.post(f'/api/desafios/{id}/fases/{fase}/responder',json=jogada(a,id,fase,certa=False))
            assert errada.status_code==200 and not errada.json()['acertou'], (id, fase)
            resp=a.post(f'/api/desafios/{id}/fases/{fase}/responder',json=jogada(a,id,fase)|{'pontos':999999})
            assert resp.status_code==200 and resp.json()['acertou'], (id, fase)
            assert resp.json()['pontos_fase']==85
            assert resp.json()['progresso']['concluidas']==fase
        repetir=a.post(f'/api/desafios/{id}/fases/1/responder',json=jogada(a,id,1))
        assert repetir.json()['progresso']['pontos']==255
    assert sum(j['pontos'] for j in a.get('/api/desafios').json())==1275
    assert sum(j['pontos'] for j in b.get('/api/desafios').json())==0
    assert a.get('/api/desafios/nao-existe/fases/1').status_code==404


def test_tentativa_errada_nao_desbloqueia_e_nao_fabrica_pontos():
    a,_=conta('a@example.com')
    endpoint='/api/desafios/phishing/fases/1/responder'
    assert a.post(endpoint,json={'itens':['invalido']}).status_code==422
    assert a.post(endpoint,json={'itens':[]}).status_code==422
    errada=a.post(endpoint,json=jogada(a,'phishing',1,certa=False)).json()
    assert not errada['acertou'] and errada['progresso']['proxima']==1
    certa=a.post(endpoint,json=jogada(a,'phishing',1)).json()
    assert certa['pontos_fase']==85 and certa['progresso']['proxima']==2
    # Marcar só parte dos sinais não vale.
    f=JOGOS['phishing']['fases'][1]
    meio=jogada(a,'phishing',2)['itens'][:1]
    assert not a.post('/api/desafios/phishing/fases/2/responder',json={'itens':meio}).json()['acertou']


def test_jogadas_malformadas_sao_recusadas_sem_contar_tentativa():
    a,_=conta('a@example.com')
    certa = jogada(a, 'conta', 1)
    faltando = dict(list(certa['mapa'].items())[:-1])
    assert a.post('/api/desafios/conta/fases/1/responder',json={'mapa':faltando}).status_code==422
    invalida = {k: 'talvez' for k in certa['mapa']}
    assert a.post('/api/desafios/conta/fases/1/responder',json={'mapa':invalida}).status_code==422
    combinar = jogada(a, 'defesa', 1)
    repetido = {k: next(iter(combinar['mapa'].values())) for k in combinar['mapa']}
    assert a.post('/api/desafios/defesa/fases/1/responder',json={'mapa':repetido}).status_code==422
    assert a.post('/api/desafios/links/fases/1/responder',json={'itens':jogada(a,'links',1)['itens']*2}).status_code==422
    # Nada disso contou como tentativa: a primeira jogada certa ainda vale 100.
    assert a.post('/api/desafios/conta/fases/1/responder',json=certa).json()['pontos_fase']==100


def test_conversas_moraram_no_explorar():
    menu=(PARCIAIS/'menu.html').read_text(encoding='utf-8')
    assert 'data-menu="chat"' not in menu
    a,_=conta('a@example.com')
    html=a.get('/painel/explorar').text
    for aba in ('feed','publicar','conexoes','conversas','desafios'):
        assert f'data-explorar="{aba}"' in html

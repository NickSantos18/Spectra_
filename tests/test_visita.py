"""Visita controlada: cookies, cabeçalhos, HTML e redirecionamentos.

Nenhum teste sai para a internet. O ponta a ponta sobe um servidor HTTP local
e troca só a política de saída (que, em produção, recusa 127.0.0.1).
"""

from __future__ import annotations

import socket
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest

from spectra_link_guard import ConfiguracaoLinkGuard, analisar_url, visita
from spectra_link_guard.models import Severidade
from spectra_link_guard.sintaxe import normalizar
from spectra_link_guard.visita import (
    CookieObservado,
    FormularioObservado,
    ObservacaoHTTP,
    SaltoHTTP,
    _ler_cookie,
    _ler_pagina,
    achados_da_visita,
    rebaixa_sem_https,
)


def _codigos(achados):
    return {a.codigo for a in achados}


# --------------------------------------------------------------------------- #
# Cookies
# --------------------------------------------------------------------------- #


def test_cookie_de_sessao_sem_httponly_e_sem_secure():
    c = _ler_cookie("PHPSESSID=abc123; Path=/", "loja.example", https=True)
    assert c.parece_sessao
    assert {"sem_secure", "sessao_sem_httponly"} <= set(c.problemas)


def test_cookie_bem_configurado_nao_tem_problema():
    c = _ler_cookie("session=x; Secure; HttpOnly; SameSite=Lax; Path=/", "loja.example", https=True)
    assert c.problemas == []
    assert c.same_site == "Lax"


def test_valor_do_cookie_nunca_e_guardado():
    c = _ler_cookie("perfil=fulano%40exemplo.com.br; Secure", "loja.example", https=True)
    assert "dado_pessoal_no_valor" in c.problemas
    assert "fulano" not in str(c)


def test_cookie_para_outro_dominio_e_samesite_none():
    c = _ler_cookie("x=1; Domain=banco.example; SameSite=None", "golpe.example", https=True)
    assert {"dominio_alheio", "samesite_none_sem_secure"} <= set(c.problemas)


def test_rastreador_e_csrf_nao_viram_sessao():
    assert _ler_cookie("_ga=GA1.2.3; Secure", "a.example", https=True).rastreador == "Google Analytics"
    assert not _ler_cookie("XSRF-TOKEN=abc; Secure", "a.example", https=True).parece_sessao
    assert not _ler_cookie("_mldataSessionId=abc; Secure", "a.example", https=True).parece_sessao


def test_cookie_em_http():
    c = _ler_cookie("id=1", "a.example", https=False)
    assert "enviado_sem_https" in c.problemas


# --------------------------------------------------------------------------- #
# HTML (lido como texto, nada é executado)
# --------------------------------------------------------------------------- #

_PHISHING = b"""
<html><head><title>Ita\xc3\xba - Acesse sua conta</title>
<script>eval(atob('ZG9jdW1lbnQ='))</script>
<script src="https://www.googletagmanager.com/gtm.js"></script></head>
<body>
<form action="https://coletor.example/recebe.php" method="post">
  <input name="agencia"><input name="conta"><input type="password" name="senha">
  <input name="cvv">
</form>
<iframe src="https://anuncios.example/x" width="0" height="0"></iframe>
<a href="/baixar/atualizacao.apk">app</a>
<img src="http://cdn.example/logo.png">
</body></html>
"""


def _obs_pagina(html: bytes, url="https://itau-seguro.example/login"):
    obs = ObservacaoHTTP(realizada=True, status_final=200, dominio_final="itau-seguro.example",
                         saltos=[SaltoHTTP(url=url, host="itau-seguro.example", https=True, status=200)])
    _ler_pagina(obs, html, url)
    return obs


def test_pagina_de_phishing_completa():
    obs = _obs_pagina(_PHISHING)
    assert obs.titulo.startswith("Itaú")
    assert obs.formularios[0].campos_senha == 1
    assert obs.formularios[0].envia_para_terceiro
    assert obs.script_ofuscado
    assert obs.iframes_ocultos == ["anuncios.example"]
    assert obs.links_executaveis == ["atualizacao.apk"]
    assert obs.recursos_http == 1
    assert "Google Tag Manager" in obs.rastreadores

    achados = achados_da_visita(normalizar("https://itau-seguro.example/login"), obs)
    codigos = _codigos(achados)
    assert {"pagina_imita_marca", "formulario_para_outro_dominio", "coleta_dados_sensiveis",
            "script_ofuscado", "iframe_oculto", "pagina_oferece_executavel", "conteudo_misto"} <= codigos
    imita = next(a for a in achados if a.codigo == "pagina_imita_marca")
    assert imita.severidade is Severidade.CRITICA


def test_site_oficial_da_marca_nao_e_acusado():
    obs = ObservacaoHTTP(realizada=True, status_final=200, dominio_final="itau.com.br",
                         saltos=[SaltoHTTP(url="https://www.itau.com.br/", host="www.itau.com.br", https=True)])
    _ler_pagina(obs, b"<title>Itau - Acesse sua conta</title><form action='/login'><input type=password></form>",
                "https://www.itau.com.br/")
    assert "pagina_imita_marca" not in _codigos(achados_da_visita(normalizar("https://www.itau.com.br/"), obs))


def test_formulario_de_contato_nao_e_dado_sensivel():
    obs = _obs_pagina(b"<form action='/enviar'><input name='contato'><input name='email'></form>",
                      url="https://loja.example/")
    assert obs.formularios[0].campos_sensiveis == []


def test_senha_em_pagina_http():
    obs = ObservacaoHTTP(realizada=True, status_final=200, dominio_final="a.example",
                         saltos=[SaltoHTTP(url="http://a.example/", host="a.example", https=False)])
    _ler_pagina(obs, b"<form action='/entrar'><input type='password'></form>", "http://a.example/")
    assert {"senha_em_http", "formulario_envio_inseguro"} <= _codigos(achados_da_visita(normalizar("http://a.example/"), obs))


def test_html_quebrado_nao_derruba():
    obs = _obs_pagina(b"<html><form action=\"<<<\"><input type=password" + b"\xff" * 50)
    assert isinstance(obs.formularios, list)


# --------------------------------------------------------------------------- #
# Redirecionamentos e cabeçalhos
# --------------------------------------------------------------------------- #


def test_rebaixamento_https_para_http():
    obs = ObservacaoHTTP(realizada=True, status_final=200, dominio_final="b.example", saltos=[
        SaltoHTTP(url="https://a.example/", host="a.example", https=True, status=302),
        SaltoHTTP(url="http://b.example/", host="b.example", https=False, status=200),
    ])
    codigos = _codigos(achados_da_visita(normalizar("https://a.example/"), obs))
    assert {"redirecionamento_rebaixa_http", "destino_em_outro_dominio"} <= codigos


def test_encurtador_revela_destino_sem_dobrar_a_pena():
    obs = ObservacaoHTTP(realizada=True, status_final=200, dominio_final="destino.example", saltos=[
        SaltoHTTP(url="https://bit.ly/x", host="bit.ly", https=True, status=301),
        SaltoHTTP(url="https://destino.example/", host="destino.example", https=True, status=200),
    ])
    destino = next(a for a in achados_da_visita(normalizar("https://bit.ly/x"), obs) if a.codigo == "destino_em_outro_dominio")
    assert destino.severidade is Severidade.INFO


def test_cabecalhos_ausentes_e_hsts():
    obs = ObservacaoHTTP(realizada=True, status_final=200, dominio_final="a.example", cabecalhos={},
                         saltos=[SaltoHTTP(url="https://a.example/", host="a.example", https=True)])
    achados = achados_da_visita(normalizar("https://a.example/"), obs)
    assert {"sem_hsts", "cabecalhos_seguranca_ausentes"} <= _codigos(achados)


def test_download_executavel():
    obs = ObservacaoHTTP(realizada=True, status_final=200, dominio_final="a.example", baixa_arquivo=True,
                         tipo_conteudo="application/vnd.android.package-archive", nome_arquivo="app.apk",
                         saltos=[SaltoHTTP(url="https://a.example/app", host="a.example", https=True)])
    download = next(a for a in achados_da_visita(normalizar("https://a.example/app"), obs) if a.codigo == "download_automatico")
    assert download.severidade is Severidade.ALTA


def test_http_que_sobe_para_https_no_mesmo_site():
    ctx = normalizar("http://loja.example/")
    obs = ObservacaoHTTP(saltos=[
        SaltoHTTP(url="http://loja.example/", host="loja.example", https=False, status=301),
        SaltoHTTP(url="https://loja.example/", host="loja.example", https=True, status=200),
    ])
    assert rebaixa_sem_https(ctx, obs)


# --------------------------------------------------------------------------- #
# Orquestrador
# --------------------------------------------------------------------------- #


def test_link_com_token_nao_e_visitado(monkeypatch):
    async def nao_deveria(*a, **k):
        raise AssertionError("visitou link com token")

    monkeypatch.setattr("spectra_link_guard.analisador.visitar", nao_deveria)
    cfg = ConfiguracaoLinkGuard(verificar_tls=False, verificar_reputacao=False, verificar_registro=False, verificar_http=True)
    r = analisar_url("https://example.com/redefinir?token=segredo-de-teste-123", cfg)
    assert r.http is not None and r.http.motivo_omissao


def test_visita_desligada_por_padrao_na_classe():
    assert ConfiguracaoLinkGuard().verificar_http is False


def test_destino_final_passa_pela_pericia_de_sintaxe(monkeypatch):
    async def falsa(ctx, timeout=6.0):
        return ObservacaoHTTP(
            realizada=True, status_final=200, url_final="https://itau.seguranca-cliente.top/login",
            host_final="itau.seguranca-cliente.top", dominio_final="seguranca-cliente.top",
            saltos=[SaltoHTTP(url="https://bit.ly/x", host="bit.ly", https=True, status=301),
                    SaltoHTTP(url="https://itau.seguranca-cliente.top/login", host="itau.seguranca-cliente.top", https=True, status=200)],
        )

    monkeypatch.setattr("spectra_link_guard.analisador.visitar", falsa)
    cfg = ConfiguracaoLinkGuard(verificar_tls=False, verificar_reputacao=False, verificar_registro=False, verificar_http=True)
    r = analisar_url("https://bit.ly/x", cfg)
    titulos = [a.titulo for a in r.achados]
    assert any(t.startswith("No destino final:") for t in titulos)
    assert r.to_dict()["http"]["dominio_final"] == "seguranca-cliente.top"


# --------------------------------------------------------------------------- #
# Ponta a ponta com servidor local
# --------------------------------------------------------------------------- #


class _Servidor(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        if self.path == "/curto":
            self.send_response(302)
            self.send_header("Location", "/destino")
            self.send_header("Set-Cookie", "rastreio=1; Max-Age=99999999")
            self.end_headers()
            return
        corpo = b"<title>Teste</title><form action='/ok'><input type='password' name='senha'></form>"
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Set-Cookie", "PHPSESSID=abc; Path=/")
        self.send_header("Content-Length", str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)


@pytest.fixture
def servidor_local(monkeypatch):
    srv = HTTPServer(("127.0.0.1", 0), _Servidor)
    porta = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    monkeypatch.setattr(visita, "resolver_publico",
                        lambda host, p, permitidas: [(socket.AF_INET, socket.SOCK_STREAM, socket.IPPROTO_TCP, ("127.0.0.1", porta))])
    monkeypatch.setattr(visita, "conectar", lambda destinos, timeout, permitidas: socket.create_connection(destinos[0][3], timeout))
    yield porta
    srv.shutdown()


def test_visita_real_segue_redirecionamento_e_le_cookies(servidor_local):
    ctx = normalizar(f"http://127.0.0.1:{servidor_local}/curto")
    obs = visita._visitar(ctx, timeout=3)
    assert obs.realizada and obs.status_final == 200
    assert [s.status for s in obs.saltos] == [302, 200]
    assert {c.nome for c in obs.cookies} == {"rastreio", "PHPSESSID"}
    assert obs.formularios[0].campos_senha == 1
    codigos = _codigos(achados_da_visita(ctx, obs))
    assert {"cookie_em_http", "senha_em_http", "cookie_validade_longa"} <= codigos


def test_politica_de_saida_recusa_rede_interna():
    ctx = normalizar("http://127.0.0.1/")
    obs = visita._visitar(ctx, timeout=1)
    assert not obs.realizada
    assert "interno" in (obs.erro or "")
    # o link em si já é acusado pela sintaxe; "redireciona para" seria mentira
    assert "redirecionamento_bloqueado" not in _codigos(achados_da_visita(ctx, obs))


def test_salto_para_rede_interna_e_acusado():
    obs = ObservacaoHTTP(erro="Um dos saltos aponta para um destino interno ou porta fora da política.", saltos=[
        SaltoHTTP(url="https://a.example/", host="a.example", https=True, status=302),
        SaltoHTTP(url="http://169.254.169.254/", host="169.254.169.254", erro="bloqueado"),
    ])
    assert "redirecionamento_bloqueado" in _codigos(achados_da_visita(normalizar("https://a.example/"), obs))

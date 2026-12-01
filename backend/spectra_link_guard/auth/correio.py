"""Envio de e-mail de acesso (confirmar e-mail, redefinir senha).

Dois caminhos, escolhidos pelas variáveis de ambiente:

* **API HTTP da Brevo** (``SPECTRA_BREVO_API_KEY``): funciona em hospedagens
  que bloqueiam as portas SMTP (o Render gratuito bloqueia 25/465/587). Plano
  gratuito de 300 e-mails/dia; o remetente pode ser um e-mail comum (Gmail)
  verificado no painel da Brevo.
* **SMTP** (``SPECTRA_SMTP_HOST`` etc.): para servidores com as portas liberadas.

Em ambos, ``SPECTRA_SMTP_REMETENTE`` é o endereço que aparece como remetente.
Sem provedor configurado, a interface diz que o envio não está disponível, em
vez de fingir que mandou.
"""
from email.message import EmailMessage
import logging
import os
import smtplib
import ssl

import httpx

from . import bd, fluxos, protecao

log = logging.getLogger('spectra.correio')
_BREVO_URL = "https://api.brevo.com/v3/smtp/email"


def _remetente() -> str:
    return (os.getenv('SPECTRA_SMTP_REMETENTE') or '').strip()


def _brevo() -> str:
    return (os.getenv('SPECTRA_BREVO_API_KEY') or '').strip()


def configurado() -> bool:
    return bool(_remetente() and (_brevo() or os.getenv('SPECTRA_SMTP_HOST')))


def _enviar_brevo(destinatario: str, assunto: str, texto: str) -> None:
    resposta = httpx.post(
        _BREVO_URL,
        headers={"api-key": _brevo(), "accept": "application/json"},
        json={
            "sender": {"email": _remetente(), "name": "Spectra"},
            "to": [{"email": destinatario}],
            "subject": assunto,
            "textContent": texto,
        },
        timeout=10,
    )
    resposta.raise_for_status()


def _enviar_smtp(destinatario: str, assunto: str, texto: str) -> None:
    msg = EmailMessage()
    msg['From'] = _remetente(); msg['To'] = destinatario; msg['Subject'] = assunto
    msg.set_content(texto)
    porta = int(os.getenv('SPECTRA_SMTP_PORTA', '587'))
    classe = smtplib.SMTP_SSL if porta == 465 else smtplib.SMTP
    kwargs = {'context': ssl.create_default_context()} if porta == 465 else {}
    with classe(os.environ['SPECTRA_SMTP_HOST'], porta, timeout=10, **kwargs) as smtp:
        if porta != 465: smtp.starttls(context=ssl.create_default_context())
        if os.getenv('SPECTRA_SMTP_USUARIO'): smtp.login(os.environ['SPECTRA_SMTP_USUARIO'], os.environ['SPECTRA_SMTP_SENHA'])
        smtp.send_message(msg)


def enviar(destinatario: str, assunto: str, texto: str) -> None:
    if _brevo():
        _enviar_brevo(destinatario, assunto, texto)
    else:
        _enviar_smtp(destinatario, assunto, texto)


def solicitar(email, finalidade):
    try:
        u = bd.buscar_por_email(email)
        if not u or (finalidade == 'verificar' and u['email_verificado']): return
        token = fluxos.emitir(u, finalidade)
        pagina = 'confirmar-email' if finalidade == 'verificar' else 'redefinir-senha'
        link = protecao.origem_publica() + '/' + pagina + '#token=' + token
        assunto = 'Spectra: confirme seu e-mail' if finalidade == 'verificar' else 'Spectra: redefina sua senha'
        acao = 'confirmar seu e-mail' if finalidade == 'verificar' else 'criar uma nova senha'
        enviar(u['email'], assunto,
               f'Olá, {u["nome"]}.\n\nPara {acao} no Spectra, abra este link em até 20 minutos:\n\n{link}\n\n'
               'O link só funciona uma vez. Se você não pediu isso, ignore esta mensagem: nada muda na sua conta.\n\n'
               'Spectra · verificação de links suspeitos')
    except Exception:
        # Endereços, tokens e credenciais não entram no log.
        log.error('Não foi possível concluir o envio de e-mail de acesso.')

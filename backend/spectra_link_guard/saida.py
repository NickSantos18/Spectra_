"""Saída de rede do Spectra: só destinos públicos, sempre pelo IP já validado.

Protege contra SSRF: um link que aponte (direto ou por DNS) para a rede
interna, loopback, link-local etc. é recusado antes de abrir o socket, e a
conexão usa exatamente o IP que passou na validação (sem nova resolução, o
que fecha a janela de DNS rebinding).
"""
import ipaddress
import socket

#: Porta do handshake TLS (etapa de certificado).
PORTAS_TLS = frozenset({443})
#: Portas da visita controlada (HTTP e HTTPS padrão, nada além).
PORTAS_HTTP = frozenset({80, 443})


class DestinoBloqueado(ValueError): pass


def ip_publico(valor):
    ip=ipaddress.ip_address(valor.split('%')[0])
    if isinstance(ip,ipaddress.IPv6Address):
        if ip.ipv4_mapped: return ip_publico(str(ip.ipv4_mapped))
        if ip.sixtofour or ip.teredo: return False
        if ip in ipaddress.ip_network('64:ff9b::/96') or ip in ipaddress.ip_network('64:ff9b:1::/48'): return False
    return ip.is_global and not (ip.is_multicast or ip.is_reserved or ip.is_unspecified)


def resolver_publico(host, porta, portas_permitidas=PORTAS_TLS):
    if porta not in portas_permitidas:
        if portas_permitidas == PORTAS_TLS:
            raise DestinoBloqueado('A análise TLS permite somente a porta 443.')
        raise DestinoBloqueado(f'Porta {porta} fora da política (somente 80 e 443).')
    infos=socket.getaddrinfo(host,porta,type=socket.SOCK_STREAM,proto=socket.IPPROTO_TCP)
    if not infos or any(not ip_publico(i[4][0]) for i in infos):
        raise DestinoBloqueado('Destinos internos ou especiais não podem ser consultados.')
    return list(dict.fromkeys((i[0],i[1],i[2],i[4]) for i in infos))


def conectar(destinos, timeout, portas_permitidas=PORTAS_TLS):
    erro=None
    for familia,tipo,protocolo,endereco in destinos:
        if not ip_publico(endereco[0]) or endereco[1] not in portas_permitidas: raise DestinoBloqueado('Destino bloqueado.')
        s=socket.socket(familia,tipo,protocolo)
        try:
            s.settimeout(timeout); s.connect(endereco); return s
        except OSError as e:
            erro=e; s.close()
    raise erro or OSError('Nenhum destino acessível.')

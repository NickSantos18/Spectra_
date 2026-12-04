"""Cinco trilhas educativas, cada uma um tipo de jogo; correção e progresso
ficam no servidor.

Modos (o que o navegador monta e o que a correção confere):

* ``marcar``      — Caça aos sinais: a mensagem aparece em trechos, na ordem;
                    a pessoa toca em todos os suspeitos. Certo = o conjunto exato.
* ``classificar`` — Protege ou arrisca: cada carta vai para uma de duas pilhas.
                    Certo = todas as cartas na pilha certa.
* ``ordem``       — Linha do tempo: arrastar os eventos para a ordem certa.
* ``combinar``    — Ligue os pontos: cada ameaça liga a uma defesa (um para um).
* ``apontar``     — Raio-X do link: o endereço aparece em partes, na ordem;
                    a pessoa toca na parte que manda de verdade, contra o relógio.

Os itens saem com códigos opacos (por pessoa, jogo e fase), então a ordem ou
os ids devolvidos não entregam a resposta.
"""
import random
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field
from ..auth import bd, seguranca
from .comunidade import exigir, data

router=APIRouter()
bd.registrar_esquema("""
CREATE TABLE IF NOT EXISTS desafio_fases (
 usuario_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
 jogo TEXT NOT NULL, fase INTEGER NOT NULL, tentativas INTEGER NOT NULL DEFAULT 0,
 melhor_pontos INTEGER NOT NULL DEFAULT 0, concluida INTEGER NOT NULL DEFAULT 0,
 atualizado_em TEXT NOT NULL, PRIMARY KEY(usuario_id,jogo,fase));
""")


def _itens(textos):
    return [{'id':str(i),'texto':t} for i,t in enumerate(textos)]


def marcar(titulo, contexto, canal, remetente, trechos, explicacao):
    """trechos: lista de (texto, suspeito)."""
    return {'titulo':titulo,'contexto':contexto,'modo':'marcar','canal':canal,'remetente':remetente,'embaralhar':False,
            'itens':_itens([t for t,_ in trechos]),'correta':[str(i) for i,(_,s) in enumerate(trechos) if s],'explicacao':explicacao}


PILHAS=[{'id':'protege','nome':'Protege'},{'id':'arrisca','nome':'Arrisca'}]


def classificar(titulo, contexto, cartas, explicacao):
    """cartas: lista de (texto, 'protege' | 'arrisca')."""
    return {'titulo':titulo,'contexto':contexto,'modo':'classificar','categorias':PILHAS,
            'itens':_itens([t for t,_ in cartas]),'correta':{str(i):c for i,(_,c) in enumerate(cartas)},'explicacao':explicacao}


def ordem(titulo, contexto, itens, explicacao):
    return {'titulo':titulo,'contexto':contexto,'modo':'ordem','itens':_itens(itens),'correta':[str(i) for i in range(len(itens))],'explicacao':explicacao}


def combinar(titulo, contexto, pares, explicacao):
    """pares: lista de (ameaça, defesa); a ameaça i liga à defesa i."""
    return {'titulo':titulo,'contexto':contexto,'modo':'combinar',
            'itens':_itens([a for a,_ in pares]),'alvos':_itens([d for _,d in pares]),
            'correta':{str(i):str(i) for i in range(len(pares))},'explicacao':explicacao}


def apontar(titulo, contexto, partes, correta, explicacao, tempo=20):
    return {'titulo':titulo,'contexto':contexto,'modo':'apontar','embaralhar':False,'tempo':tempo,
            'itens':_itens(partes),'correta':[str(correta)],'explicacao':explicacao}


JOGOS={
 'phishing':{'nome':'Caça aos sinais','icone':'scan-search','tipo':'Toque nos trechos suspeitos','cor':'terciaria',
  'descricao':'Uma mensagem de golpe por fase. Encontre todos os trechos que entregam a fraude.','fases':[
    marcar('SMS do "banco"','Chegou este SMS no seu celular. Toque em todos os trechos que são sinais de golpe e confira.','sms','BANCO-AVISO',
      [('Prezado cliente,',False),('sua conta será BLOQUEADA em 24h',True),('por atividade incomum.',False),('Regularize agora em',False),
       ('nubank-desbloqueio-pix.top',True),('e informe sua senha e o código que chegar por SMS.',True)],
      'Três sinais: pressa com ameaça de bloqueio, um endereço que cola o nome do banco em outras palavras num final .top, e o pedido de senha e código. Banco nenhum pede isso por SMS.'),
    marcar('E-mail da "entrega"','Este e-mail diz ser dos Correios. Encontre os trechos que denunciam o golpe.','email','Correios <atendimento@correios-entregas.click>',
      [('De: atendimento@correios-entregas.click',True),('Olá! Sua encomenda está retida no centro de distribuição.',False),
       ('Pague a taxa de liberação de R$ 4,90',True),('em até 2 horas, ou ela volta ao remetente,',True),('pelo link rastreio-taxa.xyz.',True),('Equipe de atendimento',False)],
      'O remetente usa um domínio que não é o oficial, a cobrança é inesperada, o prazo curto pressiona e o link termina em .xyz. O valor baixo é proposital: o alvo são os dados do cartão.'),
    marcar('"Oi, mãe!"','Uma mensagem de um número desconhecido no WhatsApp. Quais trechos são sinais do golpe do falso parente?','whatsapp','+55 11 9••••-4821',
      [('Oi, mãe! Troquei de número,',True),('salva esse aqui.',False),('Preciso pagar um boleto urgente hoje',True),
       ('e meu app do banco travou.',True),('Me faz um Pix de R$ 1.800 que eu te devolvo amanhã?',True),('Te amo ❤',False)],
      'Número novo, urgência, uma desculpa para não usar a própria conta e o pedido de dinheiro. Antes de qualquer Pix, ligue para o número antigo da pessoa.') ]},
 'conta':{'nome':'Protege ou arrisca','icone':'shield-check','tipo':'Classifique as cartas','cor':'secundaria',
  'descricao':'Cartas de senhas e hábitos: mande cada uma para a pilha certa.','fases':[
    classificar('Que senha é essa?','Cada carta é uma senha ou um jeito de criar senhas. Ela protege a conta ou deixa em risco?',
      [('123456','arrisca'),('maria1990','arrisca'),('cafe-quente-na-varanda-azul','protege'),
       ('A mesma senha do e-mail usada no banco','arrisca'),('t7#Qm2!vLp9@ gerada pelo gerenciador','protege')],
      'Frases longas e senhas geradas por um gerenciador resistem. Sequências, nome com data e senha repetida caem rápido, e um vazamento abre todas as contas.'),
    classificar('Hábitos de acesso','Estes são hábitos de quem entra nas próprias contas. Protegem ou arriscam?',
      [('Ativar a verificação em duas etapas','protege'),('Passar o código do SMS para o "suporte"','arrisca'),
       ('Usar um aplicativo autenticador','protege'),('Colar a senha num papel no monitor','arrisca'),('Guardar os códigos de recuperação em local seguro','protege')],
      'A segunda etapa barra quem só tem a senha. O código do SMS é a chave da conta: quem pede é golpista. Senha à vista no monitor é senha pública.'),
    classificar('Depois do susto','Você desconfiou de um acesso estranho na sua conta. Estas atitudes protegem ou arriscam?',
      [('Trocar a senha pelo aplicativo oficial','protege'),('Responder o e-mail que pede para "confirmar seus dados"','arrisca'),
       ('Encerrar as sessões abertas em outros aparelhos','protege'),('Entrar no banco pelo Wi-Fi aberto do shopping','arrisca'),('Atualizar o sistema do celular','protege')],
      'Aja pelo caminho oficial, derrube sessões desconhecidas e mantenha tudo atualizado. Responder ao e-mail suspeito ou usar rede aberta piora a situação.') ]},
 'incidente':{'nome':'Linha do tempo','icone':'route','tipo':'Arraste para ordenar','cor':'astro',
  'descricao':'Reconstrua o caso: arraste cada pista para o lugar certo na linha do tempo.','fases':[
    ordem('Quatro pistas','Ordene as evidências do registro fictício da mais antiga para a mais recente.',
      ['08:10 — Uma mensagem com anexo chega à caixa de entrada','08:14 — O anexo é aberto no computador','08:16 — O sistema registra a execução de um programa desconhecido','08:20 — O monitoramento gera um alerta'],
      'Ordenar evidências ajuda a reconstruir os fatos. A sequência temporal, sozinha, não prova a causa.'),
    ordem('Do clique ao prejuízo','Monte, em ordem, como um golpe de página clone tira dinheiro da vítima.',
      ['A vítima toca no link de um SMS falso','Digita agência e senha numa página igual à do banco','Recebe um código por SMS e informa na mesma página','O golpista entra na conta pelo aplicativo','Um Pix sai da conta para um desconhecido'],
      'Cada etapa depende da anterior. Quebrar qualquer elo, como não informar o código, interrompe o golpe.'),
    ordem('Preparar o relato','Monte um relato para a equipe responsável sem apagar ou alterar os registros originais.',
      ['Registrar horários e a origem das evidências disponíveis','Organizar os eventos em uma linha do tempo','Separar fatos confirmados das hipóteses','Encaminhar o relato à equipe responsável pelo incidente'],
      'Preserve os registros originais e siga o procedimento da sua organização. Este jogo não substitui um plano de resposta.') ]},
 'defesa':{'nome':'Ligue os pontos','icone':'castle','tipo':'Ligue ameaça e defesa','cor':'primaria',
  'descricao':'Cada ameaça tem uma defesa certa. Ligue as duas colunas.','fases':[
    combinar('A empresa do bairro','Uma pequena empresa enfrenta estas ameaças. Ligue cada uma à defesa que resolve.',
      [('Senha de um funcionário vazou','Verificação em duas etapas'),('Ransomware trancou os arquivos','Backup testado e guardado fora da rede'),
       ('Ex-funcionário ainda tem acesso','Contas individuais, removidas na saída'),('Falha conhecida no sistema','Atualização pelo canal oficial')],
      'Cada defesa ataca a causa: a segunda etapa barra senha vazada, o backup desfaz o sequestro, contas individuais cortam acessos antigos e a atualização fecha a falha.'),
    combinar('Dia a dia na rua','Situações comuns fora de casa. Qual é a atitude certa para cada uma?',
      [('Wi-Fi aberto num evento','Usar os dados móveis do celular'),('Pendrive achado no estacionamento','Não conectar e entregar à equipe de TI'),
       ('Ligação do "suporte" pedindo acesso remoto','Desligar e ligar no número oficial'),('Anexo inesperado de um conhecido','Confirmar com a pessoa por outro canal')],
      'Desconfie do que chega sem você pedir: rede aberta, dispositivo achado, ligação e anexo inesperados. Sempre confirme por um caminho que você controla.'),
    combinar('Golpes do Pix','Ligue cada golpe à conferência que o derruba.',
      [('QR Code colado por cima de outro','Conferir o nome de quem recebe antes de pagar'),('Loja com preço bom demais','Checar a idade do domínio e o CNPJ'),
       ('Link encurtado numa promoção','Ver o destino real antes de abrir'),('Pix que precisa ser "liberado"','Conferir o saldo direto no aplicativo do banco')],
      'Os golpes do Pix dependem de você não conferir. Nome do recebedor, idade do domínio, destino do link e saldo no app são conferências de segundos.') ]},
 'links':{'nome':'Raio-X do link','icone':'link','tipo':'Contra o relógio','cor':'primaria-clara',
  'descricao':'Leia o endereço e toque, antes do tempo acabar, na parte que manda de verdade.','fases':[
    apontar('Marca no começo','Toque na parte deste endereço que define, de verdade, quem é o dono do site.',
      ['https://','itau.','seguranca-cliente.top','/login'],2,
      'Quem manda é o domínio no fim do nome do site: seguranca-cliente.top. O "itau." no começo é só um subdomínio que qualquer um pode criar.'),
    apontar('O truque do @','Neste endereço, qual parte é o site que vai abrir de verdade?',
      ['http://','nubank.com.br','@','golpe-pix.xyz','/entrar'],3,
      'Tudo o que vem antes do @ é ignorado pelo navegador. O site real é golpe-pix.xyz.'),
    apontar('Banco escondido','Leia com calma: qual parte deste endereço manda de verdade?',
      ['https://','www.bb.com.br.','atualizacao-cadastro.click','/app'],2,
      'O nome do banco aparece, mas como subdomínio. Lendo o nome do site da direita para a esquerda, quem manda é atualizacao-cadastro.click.',tempo=25) ]},
}


def resumo(con,usuario,jogo):
    rows=con.execute('SELECT * FROM desafio_fases WHERE usuario_id=? AND jogo=?',(usuario,jogo)).fetchall()
    feitas={r['fase'] for r in rows if r['concluida']}
    atual=next((i for i in range(1,len(JOGOS[jogo]['fases'])+1) if i not in feitas),len(JOGOS[jogo]['fases'])+1)
    return {'concluidas':len(feitas),'proxima':atual,'pontos':sum(r['melhor_pontos'] for r in rows)}


@router.get('/api/desafios')
def catalogo(request:Request):
    u=exigir(request)
    with bd.conexao() as con:
        return [{'id':id,'nome':j['nome'],'icone':j['icone'],'descricao':j['descricao'],'tipo':j['tipo'],'cor':j['cor'],
                 'total_fases':len(j['fases']),**resumo(con,u['id'],id)} for id,j in JOGOS.items()]


def fase_disponivel(con,usuario,jogo,fase):
    if jogo not in JOGOS:raise HTTPException(404,'Desafio não encontrado.')
    if fase<1 or fase>len(JOGOS[jogo]['fases']):raise HTTPException(404,'Fase não encontrada.')
    if fase>resumo(con,usuario,jogo)['proxima']:raise HTTPException(403,'Conclua a fase anterior para avançar.')
    return JOGOS[jogo]['fases'][fase-1]


def _codigos(usuario,jogo,fase,lista,tipo='item'):
    """Código opaco de cada item -> id interno. Ids "0..n" entregavam a resposta."""
    return {seguranca.codigo_opaco(f'desafio|{tipo}|{usuario}|{jogo}|{fase}|{i["id"]}'):i['id'] for i in lista}


def _publicos(codigos,lista,embaralhar=True):
    textos={i['id']:i['texto'] for i in lista}
    saida=[{'id':codigo,'texto':textos[interno]} for codigo,interno in codigos.items()]
    if embaralhar:random.SystemRandom().shuffle(saida)
    else:saida.sort(key=lambda x:int(codigos[x['id']]))
    return saida


@router.get('/api/desafios/{jogo}/fases/{fase}')
def carregar(jogo:str,fase:int,request:Request):
    u=exigir(request)
    with bd.conexao() as con:f=fase_disponivel(con,u['id'],jogo,fase)
    saida={k:f[k] for k in ('titulo','contexto','modo')}
    saida['itens']=_publicos(_codigos(u['id'],jogo,fase,f['itens']),f['itens'],f.get('embaralhar',True))
    if f['modo']=='marcar':saida|={'canal':f['canal'],'remetente':f['remetente']}
    if f['modo']=='classificar':saida['categorias']=f['categorias']
    if f['modo']=='combinar':saida['alvos']=_publicos(_codigos(u['id'],jogo,fase,f['alvos'],'alvo'),f['alvos'])
    if f['modo']=='apontar':saida['tempo']=f['tempo']
    return saida|{'fase':fase,'total_fases':len(JOGOS[jogo]['fases']),'jogo':JOGOS[jogo]['nome'],'tipo':JOGOS[jogo]['tipo']}


class Resposta(BaseModel):
    itens:list[str]=Field(default_factory=list,max_length=10)
    mapa:dict[str,str]=Field(default_factory=dict,max_length=10)


def _corrigir(f,p,codigos,codigos_alvo):
    """Confere a jogada no formato do modo; levanta 422 se vier malformada."""
    invalida=HTTPException(422,'Jogada incompleta: confira as escolhas e tente de novo.')
    modo=f['modo']
    if modo in ('escolha','apontar'):
        if len(p.itens)!=1 or p.itens[0] not in codigos:raise invalida
        return [codigos[p.itens[0]]]==f['correta']
    if modo=='ordem':
        if len(p.itens)!=len(set(p.itens)) or set(p.itens)!=codigos.keys():raise invalida
        return [codigos[c] for c in p.itens]==f['correta']
    if modo=='marcar':
        if not p.itens or len(p.itens)!=len(set(p.itens)) or not set(p.itens)<=codigos.keys():raise invalida
        return {codigos[c] for c in p.itens}==set(f['correta'])
    if modo=='classificar':
        validas={c['id'] for c in f['categorias']}
        if set(p.mapa)!=codigos.keys() or not set(p.mapa.values())<=validas:raise invalida
        return all(f['correta'][codigos[c]]==pilha for c,pilha in p.mapa.items())
    if modo=='combinar':
        if set(p.mapa)!=codigos.keys() or sorted(p.mapa.values())!=sorted(codigos_alvo):raise invalida
        return all(f['correta'][codigos[c]]==codigos_alvo[alvo] for c,alvo in p.mapa.items())
    raise invalida


@router.post('/api/desafios/{jogo}/fases/{fase}/responder')
def responder(jogo:str,fase:int,p:Resposta,request:Request):
    u=exigir(request)
    with bd.conexao() as con:
        # Serializa tentativas simultâneas antes de conferir o desbloqueio.
        con.execute('BEGIN IMMEDIATE')
        f=fase_disponivel(con,u['id'],jogo,fase)
        codigos=_codigos(u['id'],jogo,fase,f['itens'])
        codigos_alvo=_codigos(u['id'],jogo,fase,f['alvos'],'alvo') if f['modo']=='combinar' else {}
        acertou=_corrigir(f,p,codigos,codigos_alvo)
        antes=con.execute('SELECT tentativas FROM desafio_fases WHERE usuario_id=? AND jogo=? AND fase=?',(u['id'],jogo,fase)).fetchone()
        tentativas=antes['tentativas'] if antes else 0
        pontos=max(25,100-tentativas*15) if acertou else 0
        con.execute('''INSERT INTO desafio_fases VALUES (?,?,?,?,?,?,?)
          ON CONFLICT(usuario_id,jogo,fase) DO UPDATE SET tentativas=desafio_fases.tentativas+1,
          melhor_pontos=MAX(desafio_fases.melhor_pontos,excluded.melhor_pontos),
          concluida=MAX(desafio_fases.concluida,excluded.concluida),atualizado_em=excluded.atualizado_em''',
          (u['id'],jogo,fase,tentativas+1,pontos,int(acertou),data()))
        progresso=resumo(con,u['id'],jogo)
    return {'acertou':acertou,'pontos_fase':pontos,'feedback':f['explicacao'] if acertou else 'Ainda não. Releia as pistas do cenário e tente novamente.','progresso':progresso}

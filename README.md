# Spectra Link Guard

Verificador de **links suspeitos** para proteção ao consumidor. Recebe uma URL
e devolve um laudo explicando, em português simples, por que aquele endereço
apresenta sinais de risco e quais verificações foram possíveis. O resultado não
comprova, sozinho, que um site seja seguro.

## Alterações — 30/11/2026

- **Visita controlada (etapa 5):** o link é aberto como um navegador anônimo, sem executar nada: segue até 6 redirecionamentos (revalidando cada salto), lê cookies (nunca o valor), cabeçalhos de segurança e o HTML como texto (formulários de senha/cartão, iframes ocultos, scripts ofuscados, downloads). Ver [pericia-links-proximos-passos.md](docs/pericia-links-proximos-passos.md).
- **Reputação:** PhishTank consulta sem chave; URLhaus (abuse.ch) adicionado. Guia em [CONFIGURAR-REPUTACAO.md](docs/CONFIGURAR-REPUTACAO.md).
- **Marca colada no domínio** (`marca_no_dominio`): `nubank-desbloqueio-pix.top`, `bradescco-segunda-via.xyz`.
- **Banco persistente:** com `SPECTRA_BD_URL` (ou `DATABASE_URL`) o Spectra usa Postgres (Supabase, Neon...) em vez do arquivo SQLite, que some a cada deploy no Render gratuito. Ver [HOSPEDAGEM.md](docs/HOSPEDAGEM.md).
- **E-mail pela API da Brevo** (`SPECTRA_BREVO_API_KEY`), que funciona onde as portas SMTP são bloqueadas.
- **Spec, o mascote:** o robô dos vídeos virou o avatar do assistente e do copiloto, com botão **Ouvir** em cada resposta, **microfone** para falar com ele (o áudio vira texto e a resposta volta falada) e a mesma voz neural dos vídeos (Azure AI Speech; ver [CONFIGURAR-VOZ.md](docs/CONFIGURAR-VOZ.md)). Sem chave, usa a voz do navegador.
- **Minha conta (LGPD):** trocar senha, baixar todos os dados (JSON) e excluir a conta, em Perfil → Acesso à conta. Política de Privacidade reescrita.
- **Acesso:** analisar links exige conta; a janela de login só abre quando a pessoa clica em Entrar ou Cadastrar-se.
- **Tema claro** em tons de cinza-azulado, sem branco puro, com contraste AA.
- **Vídeo de apresentação** em [audiovisual-production/](audiovisual-production/README.md) e guia para apresentar em [APRESENTACAO-GUIA.md](docs/APRESENTACAO-GUIA.md).

## Alterações — 29/10/2026

Administração e comunidade (plano em `docs/superpowers/plans/2026-10-29-admin-blog-curtidas.md`):

- **Admin master e admins:** o master nasce pelo terminal (`python -m spectra_link_guard.admin master seu@email.com`) e promove ou rebaixa admins na página `/admin`. Detalhes em [docs/comunidade.md](docs/comunidade.md).
- **Página `/admin`:** acessos de hoje, pessoas diferentes, contas novas, curtidas e comentários; gráficos de crescimento diário e de acessos por horário (logados x visitantes), contados sem IP nem cookie de rastreamento; publicação de blog e avisos; registro de ações.
- **Comunidade:** curtir e comentar em todas as publicações, sininho de notificações, avisos importantes fixados no topo e selo de admin. O blog é dos admins; os convites de especialistas saíram.

Correções dos erros achados no teste exploratório (regressões em `tests/test_correcoes_qa.py`):

- **IP disfarçado:** `0x7f000001`, `2130706433`, `0177.0.0.1` e `127.1` são lidos como o navegador lê (127.0.0.1) e recebem o mesmo risco de um IP comum; o laudo mostra o IP real.
- **Mensagens de validação:** campos recusados pelo servidor viram uma frase em português (`{"erro": "..."}`), em vez de `[object Object]` na tela.
- **Layout:** títulos de publicação sem espaços quebram a linha e não alargam a página no celular.
- **Chat:** posição fora do intervalo responde 422, não erro 500.
- **Desafios:** os itens usam códigos opacos por pessoa e fase; ordenar pelo código não revela a resposta.
- **Cabeçalhos:** a proteção HTTP mantém cabeçalhos repetidos (vários `Set-Cookie`); o retorno do Google volta a apagar o cookie temporário.
- **Página 404:** endereços inexistentes mostram uma página do site, sem repetir o endereço digitado; a API responde JSON com `erro`.
- **Limites de acesso:** só senhas erradas contam (8 por conta e 30 por IP em 10 minutos) e só contas criadas contam no cadastro (40 por IP por hora), para uma turma na mesma rede não se bloquear.
- **Perfil:** o cadeado foi removido; voltou o voo da foto do botão superior até o avatar do perfil.
- **Conexões:** "Conversar" virou ícone, e todo membro tem o quadro "Seu alcance" (seguidores, seguindo, curtidas recebidas e gráfico de 30 dias, via `GET /api/alcance`).
- **Configurações:** a acessibilidade (fonte, contraste e movimento) abre pelo item Configurações da barra lateral (no celular, em Mais; nas páginas sem barra lateral, pelo rodapé). O botão flutuante arrastável foi removido.
- **Tema:** o botão de sol e lua fica no canto superior direito de todas as páginas. O escuro é o padrão; o claro só vale por escolha da pessoa, sem seguir o sistema.

## Alterações — 25/10/2026

- **Perfil interativo:** cadeado com chave para abrir o perfil (substituído em 29/10/2026 pelo voo da foto).
- **Autenticação:** senhas novas usam Argon2id; hashes scrypt anteriores são migrados no login correto. Sessões têm limite absoluto de 30 dias, e cookies malformados são recusados sem derrubar a API.
- **Login com Google:** integração com código de autorização, PKCE, nonce e validação do ID token pelo SDK oficial. Contas existentes exigem vínculo explícito pelo próprio perfil, após login recente e com o mesmo e-mail.
- **Confirmação e recuperação:** links de uso único, validade de 20 minutos e tokens armazenados por hash. Redefinir a senha encerra as sessões anteriores.
- **Proteção do servidor:** bloqueio de destinos internos/especiais nas consultas TLS, somente porta 443, limites persistentes de uso, validação de origem, limites de corpo e de operações simultâneas.
- **Uploads e navegador:** validação completa e recodificação de imagens, cotas de armazenamento, CSP com nonce, cabeçalhos de proteção e `no-store` para conteúdo privado. O Tailwind da entrada agora é CSS compilado localmente.
- **Privilégios:** acesso editorial e aceite de convites exigem e-mail verificado; editores também podem ser configurados pelo identificador da conta.
- **Documentação e reprodução:** exemplos de ambiente sem credenciais, versões Python registradas, lockfile do CSS, testes de regressão e guias de configuração.

**Google e envio de e-mail precisam de configuração:** o código está implementado, mas o login Google depende de um cliente OAuth, e confirmação/recuperação dependem de SMTP. Sem essas credenciais, a interface informa a indisponibilidade. Nenhum segredo ou banco local acompanha esta atualização.

Documentação complementar: [ativar Google e SMTP](docs/CONFIGURAR-GOOGLE.md), [correções, testes e limites conhecidos](docs/SEGURANCA-APLICADA.md), [perfil e comunidade](docs/comunidade.md) e [próximas verificações de links](docs/pericia-links-proximos-passos.md).

**Validação em 30/11/2026:** suíte Python aprovada no SQLite e num Postgres real (ver [Testes](#testes)).
A suíte Python emite uma advertência de depreciação do TestClient/HTTPX, sem falhas.

---

## Escopo — o que a ferramenta faz e o que ela não faz

| Faz | Não faz |
| --- | --- |
| Lê a estrutura da URL (offline) | Varredura de portas |
| Um handshake TLS para ler o certificado público | Exploração de vulnerabilidades |
| Consulta listas públicas de ameaças (leitura) | Injeção de código / payloads |
| Consulta registro do domínio (RDAP) e DNS | Força bruta ou tentativa de autenticação |
| Visita controlada: GET anônimo, segue redirecionamentos, lê cabeçalhos, cookies e HTML como texto | Executar JavaScript, enviar formulários ou baixar arquivos |
| Explica o resultado ao usuário | Enumeração de diretórios / fuzzing |

O tráfego gerado equivale ao de um navegador anônimo abrindo o link, só que sem
executar nada: um handshake TLS e, na visita controlada, um `GET` por salto de
redirecionamento (no máximo 6, só portas 80/443 e só IPs públicos, com até
512 KB de HTML lido). Links com senha ou token não são visitados nem enviados
a terceiros. Tudo é opcional: `ConfiguracaoLinkGuard(verificar_tls=False,
verificar_reputacao=False, verificar_registro=False)` deixa a análise 100%
offline, e a visita só liga com `verificar_http=True` (no servidor, por padrão;
`SPECTRA_VISITA=0` desliga).

O escopo do analisador não inclui invasão, exploração de falhas ou obtenção de
dados não públicos. Os dados consultados são: (a) a própria URL informada pelo
usuário, (b) o certificado que o servidor apresenta publicamente a qualquer
visitante, (c) vereditos já publicados por VirusTotal, PhishTank, URLhaus e
Google Safe Browsing (quando configurados), (d) registro público e DNS do
domínio e (e) o que a página entrega a qualquer visitante anônimo.

Sobre privacidade: o cache de reputação guarda o hash SHA-256 da URL consultada
em memória por 15 minutos. A aplicação web também armazena no banco (SQLite ou Postgres) contas,
sessões, perfis, histórico de análises, mensagens, publicações e anexos. URLs
podem conter informações sensíveis; considere isso ao registrar ou compartilhar
um laudo. O banco e os backups locais são ignorados pelo Git.

---

## Instalação

```bash
pip install -e ".[extras,dev]"
```

`extras` traz dois opcionais recomendados:

- **tldextract** — usa a Public Suffix List real para achar o domínio
  registrável (sem ele, o módulo cai numa tabela embutida que cobre `.br` e os
  TLDs mais comuns);
- **cryptography** — permite ler o certificado mesmo quando a cadeia não valida.

## Variáveis de ambiente

Listas públicas de ameaça (opcionais — sem elas o provedor é ignorado):

```bash
export SPECTRA_GSB_API_KEY=...        # Google Safe Browsing v4
export SPECTRA_VT_API_KEY=...         # VirusTotal v3
export SPECTRA_PHISHTANK_APP_KEY=...  # PhishTank (opcional: sem chave já consulta, com limite menor)
export SPECTRA_URLHAUS_AUTH_KEY=...   # URLhaus (abuse.ch)
```

Visita controlada (ligada por padrão no servidor):

```bash
export SPECTRA_VISITA=0                # desliga a visita controlada
export SPECTRA_PHISHTANK_SEM_CHAVE=0   # desliga o PhishTank sem chave
```

Acesso e banco:

```bash
export SPECTRA_BD_URL=postgresql://...  # Postgres (produção); sem ela, usa o SQLite abaixo
export SPECTRA_BD=dados/spectra.db    # arquivo SQLite (padrão)
export SPECTRA_SEGREDO=...            # chave de assinatura do cookie
export SPECTRA_COOKIE_SEGURO=1        # só em HTTPS
export SPECTRA_AMBIENTE=producao
export SPECTRA_ORIGEM_PUBLICA=https://seu-dominio.com
```

**Produção exige `SPECTRA_SEGREDO` aleatório com pelo menos 32 caracteres e
`SPECTRA_ORIGEM_PUBLICA` em HTTPS.** O servidor recusa uma configuração de
produção incompatível. Em desenvolvimento, se o segredo estiver ausente,
gera uma chave temporária por processo; isso encerra as sessões a cada reinício.

Login com Google (opcional — sem configuração, o botão explica a indisponibilidade):

```bash
export SPECTRA_GOOGLE_CLIENT_ID=...apps.googleusercontent.com
export SPECTRA_GOOGLE_CLIENT_SECRET=...
export SPECTRA_GOOGLE_REDIRECT=https://seu-dominio.com/auth/google/callback
```

No Google Cloud Console → Credenciais → ID do cliente OAuth (aplicativo da
Web), o valor de `SPECTRA_GOOGLE_REDIRECT` precisa estar cadastrado em "URIs de
redirecionamento autorizados", idêntico, incluindo o esquema.

Para configurar primeiro no computador, siga [CONFIGURAR-GOOGLE.md](docs/CONFIGURAR-GOOGLE.md).
O guia usa `http://127.0.0.1:8000` em desenvolvimento.

E-mail de acesso (confirmar e-mail e redefinir senha). Use a API da Brevo em
hospedagens que bloqueiam SMTP (como o Render gratuito), ou SMTP comum:

```bash
export SPECTRA_SMTP_REMETENTE=seu-email@gmail.com   # remetente (verificado na Brevo)
export SPECTRA_BREVO_API_KEY=xkeysib-...             # API da Brevo (recomendado)
# ou, com portas SMTP liberadas:
export SPECTRA_SMTP_HOST=smtp.exemplo.com SPECTRA_SMTP_PORTA=587 SPECTRA_SMTP_USUARIO=... SPECTRA_SMTP_SENHA=...
```

Sem chave, o provedor devolve `nao_configurado` e a análise segue com as etapas
1 e 2. As chaves nunca aparecem no relatório nem em log.

Assistente com IA (opcional — os dois chats, o da página inicial e o copiloto
do laudo, passam a responder com IA, em streaming e lembrando a conversa).

1. No [Google AI Studio](https://aistudio.google.com/api-keys), entre com sua conta,
   clique em **Create API key**, selecione ou crie um projeto e copie a chave.
2. Localmente, coloque `GEMINI_API_KEY=sua_chave` no `.env` da raiz e reinicie
   o servidor. Na hospedagem, adicione `GEMINI_API_KEY` aos segredos do serviço
   do backend e implante a nova revisão. Mantenha a chave fora do Git e do navegador.
3. Abra o chat e envie uma pergunta sobre o Spectra. O modelo padrão é
   `gemini-3.8-flash`. Para alterá-lo, defina `SPECTRA_GEMINI_MODELO`.
   Se o Gemini retornar um erro temporário de servidor ou a chamada expirar antes
   do primeiro trecho, o chat tenta o `gemini-3.5-flash-lite`.

O backend usa o cliente HTTP existente. O histórico recente e, no copiloto,
o laudo aberto são enviados ao provedor configurado. Evite incluir dados
sensíveis e confira os termos e limites do projeto no Google AI Studio.

Sem a chave Gemini, o Spectra usa o Groq se `GROQ_API_KEY` estiver definida.
Para selecionar o Claude, deixe as chaves Gemini e Groq vazias:

```bash
pip install -e ".[web,ia]"
export ANTHROPIC_API_KEY=...
export SPECTRA_IA_MODELO=claude-opus-5-5 # opcional; este é o padrão
export SPECTRA_IA=0                      # opcional; desliga a IA mesmo com chave
```

Sem a biblioteca ou sem a chave, `POST /api/assistente` responde 503 e os chats
voltam às respostas por regra. O copiloto envia o laudo aberto junto da
pergunta; o chat da página inicial é público, então tem limite próprio por IP
(40 perguntas a cada 5 minutos). `GET /api/saude` diz se a IA está ativa
(`assistente_ia`).

---

## Uso

### Como biblioteca

```python
from spectra_link_guard import analisar_url

relatorio = analisar_url("https://itau.seguranca-cliente.top/atualizar/senha")
print(relatorio.risco, relatorio.nivel.value)   # 62 alto
print(relatorio.resumo)
for achado in relatorio.achados:
    print(achado.severidade.value, achado.titulo, "->", achado.recomendacao)
```

Em código assíncrono (FastAPI), use a classe — ela reaproveita o cache:

```python
from spectra_link_guard import LinkGuard

guard = LinkGuard()
relatorio = await guard.analisar(url)
return relatorio.to_dict()
```

### App web (painel + API)

```bash
pip install -e ".[extras,web]"
```

```bash
python -m uvicorn spectra_link_guard.web.app:app --reload --host 127.0.0.1 --port 8000 --env-file .env --no-access-log
```

Antes de iniciar, copie `.env.example` para `.env` e substitua `SPECTRA_SEGREDO`
por um valor aleatório. No Windows, a instalação completa pode ser feita assim:

```powershell
python -m venv .venv
.venv/Scripts/python.exe -m pip install -e ".[extras,web,dev]"
Copy-Item .env.example .env
# Gere uma chave e salve o resultado em SPECTRA_SEGREDO no .env:
.venv/Scripts/python.exe -c "import secrets; print(secrets.token_urlsafe(48))"
.venv/Scripts/python.exe -m uvicorn spectra_link_guard.web.app:app --host 127.0.0.1 --port 8000 --env-file .env --no-access-log
```

O comando `Copy-Item` é para uma instalação nova; preserve um `.env` existente.
Depois abra **<http://127.0.0.1:8000>**. Use o mesmo endereço ao configurar
o retorno do Google; `localhost` e `127.0.0.1` não compartilham cookies.
O CSS compilado acompanha o código, sem exigir Node para executar o servidor.

| Endereço | O que é |
| --- | --- |
| `http://127.0.0.1:8000/` | Redireciona para `/inicio` — não há mais painel na raiz |
| `http://127.0.0.1:8000/inicio` | Porta de entrada: hero, login/cadastro, Google, assistente |
| `http://127.0.0.1:8000/painel` | Verificar um link. Exige sessão; sem ela volta para `/inicio` |
| `http://127.0.0.1:8000/painel/visao-geral` | Dashboard: indicadores e gráficos das suas análises |
| `http://127.0.0.1:8000/painel/historico` | Histórico com busca, filtro e exclusão |
| `http://127.0.0.1:8000/painel/aprender` | Guia de phishing e glossário |
| `POST /api/auth/cadastrar` | `{nome, email, senha}` → cria conta e abre sessão |
| `POST /api/auth/entrar` | `{email, senha}` → abre sessão (cookie HttpOnly) |
| `POST /api/auth/sair` | Revoga a sessão no servidor |
| `GET /auth/google` | Início do OAuth 2.0 com o Google |
| `http://127.0.0.1:8000/docs` | Documentação interativa da API (Swagger) |
| `POST /api/analisar` | `{"url": "...", "offline": false}` → relatório JSON completo |
| `GET /api/painel` | Indicadores do usuário logado (401 sem sessão) |
| `GET /api/painel/historico` | Todas as análises do usuário (até 500) |
| `GET /api/painel/estatisticas` | Números agregados da Visão geral |
| `DELETE /api/painel/{id}` | Remove uma análise sua (404 se não existe ou é de outra pessoa) |
| `DELETE /api/painel` | Apaga todo o seu histórico |
| `GET /api/saude` | Versão e quais provedores de reputação estão configurados |

O endpoint tem limite de 30 análises por IP a cada 5 minutos, com contador
persistente no SQLite e um freio adicional em memória. Há também limites
específicos para cadastro, autenticação, recuperação, mensagens e uploads.
Processos no mesmo banco compartilham o contador persistente; múltiplas máquinas
precisam de um limitador compartilhado e proteção no proxy.

**Privacidade do histórico:** cada usuário só vê o próprio histórico, que
fica no SQLite (tabela `analises`, até 500 por conta, apagadas junto com a
conta). Guarda-se host, domínio, nota, nível, horário e os códigos dos
sinais de risco — a URL completa não é retida, porque caminho e query podem
conter token de sessão ou dados pessoais. Análises feitas sem login (CLI,
integrações) não são guardadas.

**Seleção de texto:** a interface (menu, botões, rótulos) usa
`user-select: none`, para o duplo-clique não arrastar pedaços de UI junto. Todo
o conteúdo — resumo, explicações dos achados, domínio, host, dados do
certificado — leva a classe `.copiavel` e continua totalmente selecionável e
copiável.

### Publicar (sair do localhost)

O app é um ASGI comum, então qualquer plataforma de Python serve. O essencial:

```bash
python -m uvicorn spectra_link_guard.web.app:app --host 0.0.0.0 --port 8000
```

- coloque um proxy reverso na frente (nginx/Caddy) com HTTPS e rate limit;
- as chaves de API entram como variáveis de ambiente no painel do provedor,
  nunca no repositório;
- `--reload` é só para desenvolvimento.

### Linha de comando

```bash
python -m spectra_link_guard "https://exemplo.com/pagina"
```

```bash
python -m spectra_link_guard --offline --json "http://192.0.2.10/boleto.exe"
```

Flags: `--offline` (só sintaxe), `--sem-tls`, `--sem-reputacao`, `--json`.
Sai com código `1` quando o nível é `atencao` ou pior — útil em scripts.

---

## Arquitetura

```
backend/spectra_link_guard/
├── models.py       dataclasses do relatório (Achado, CertificadoTLS, ...)
├── dados.py        listas curadas: marcas, sufixos, TLDs, homóglifos, iscas
├── sintaxe.py      etapa 1 — análise da string, 100% offline
├── tls.py          etapa 2 — handshake e leitura do certificado público
├── reputacao.py    etapa 3 — clientes das blacklists públicas
├── rede.py         etapa 4 — RDAP do domínio e do IP + resolução DNS
├── visita.py       etapa 5 — visita controlada (redirecionamentos, cookies, cabeçalhos, HTML)
├── saida.py        saída de rede só para IPs públicos e portas permitidas (anti-SSRF)
├── auth/
│   ├── bd.py         banco: SQLite ou Postgres (por bd.conexao)
│   ├── pg.py         adaptador Postgres (traduz o dialeto do SQLite)
│   ├── conta.py      baixar dados e excluir conta (LGPD)
│   ├── correio.py    e-mail de acesso: API da Brevo ou SMTP
│   ├── seguranca.py  Argon2id, migração de scrypt e assinatura do cookie
│   ├── google.py     OAuth 2.0 (fluxo de código)
│   └── rotas.py      /api/auth/* (cadastro, login, senha, meus dados, excluir) e /auth/google
├── pontuacao.py    agregação em nota 0-100 e nível
├── analisador.py   orquestrador (etapas 2 a 5 em paralelo)
├── cli.py          interface de linha de comando
└── web/
    ├── app.py      API FastAPI, páginas e limite por IP
    ├── analises.py histórico de análises por conta (até 500)
    ├── rotulos_sinais.py nome legível de cada sinal (gráficos)
    └── comunidade.py, explorar.py, interacoes.py, desafios.py, admin.py ...
frontend/
├── static/         páginas, CSS e JS (inicio.*, laudo.*, comunidade.*, ...)
└── parciais/       menu, rodapé, conta e acessibilidade, encaixados pelo app.py
```

### Etapa 1 — Validação sintática (offline)

| Código | O que detecta |
| --- | --- |
| `typosquatting` | domínio a 1-2 caracteres de uma marca real (`bradosco.com.br`) |
| `dominio_sosia` | domínio visualmente idêntico via homóglifos (`bradesc0`, `nubаnk` com "а" cirílico) |
| `marca_em_subdominio` | marca no subdomínio, domínio de terceiro (`itau.seguranca-cliente.top`) |
| `marca_no_dominio` | marca colada a outras palavras no próprio domínio (`nubank-desbloqueio-pix.top`) |
| `alfabetos_misturados` | letras latinas e não latinas no mesmo host (IDN spoofing) |
| `userinfo_no_host` | destino escondido antes do `@` |
| `host_ip_literal` | link para IP cru |
| `subdominios_excessivos` | ≥ 3 níveis empurrando o domínio real para fora da tela |
| `url_embutida` | segunda URL nos parâmetros (redirecionamento disfarçado) |
| `encurtador` | destino oculto por encurtador |
| `tld_de_risco` | `.zip`, `.top`, `.tk`, ... |
| `download_executavel` | caminho terminando em `.exe`, `.apk`, `.scr`, ... |
| `palavras_isca` | `login`, `senha`, `verificar`, `boleto`, `pix`, ... |
| `esquema_perigoso` | `javascript:`, `data:`, `file:` |

### Etapa 2 — Protocolo e certificado

`sem_https`, `tls_indisponivel`, `certificado_invalido`,
`certificado_autoassinado`, `certificado_host_divergente`,
`certificado_expirado`, `certificado_perto_do_vencimento`,
`certificado_recem_emitido`, `tls_obsoleto`.

> **Nota sobre a verificação de certificado.** O fluxo normal usa
> `ssl.create_default_context()`, com validação completa. Só quando essa
> validação **falha** o módulo refaz o handshake com `CERT_NONE` — e apenas para
> *ler* o certificado que o servidor já entregou e explicar ao usuário qual é o
> problema. Nenhum dado trafega por essa segunda conexão, e o resultado é sempre
> reportado como `cadeia_valida: false`. Não é um bypass de segurança: é o
> equivalente a clicar em "ver detalhes do certificado" na tela de aviso do
> navegador.

### Etapa 4 — Registro, hospedagem e DNS

RDAP (RFC 7483, o sucessor do WHOIS) devolve data de registro, **data de
vencimento, status do domínio, DNSSEC e nameservers**; o DNS resolve o nome
para IP e um segundo RDAP diz de que rede e país é o bloco. Uma terceira
consulta, por **DNS sobre HTTPS** (resolvedor da Cloudflare), lê **MX, NS, SPF,
DMARC e CAA**.
Nenhuma das duas consulta o site analisado — falam com o *registry* e com o
resolvedor, não com o alvo.

A idade do domínio é o sinal isolado mais forte contra phishing: campanhas
registram o domínio poucos dias antes do disparo. Achados:
`dominio_recem_registrado` (≤ 30 dias, ALTA), `dominio_novo` (≤ 90 dias, MEDIA)
e `dominio_estabelecido` (≥ 2 anos, INFO — peso zero, sinal apenas favorável).
Do DNS saem `dominio_suspenso` (ALTA), `dominio_expirado` (MEDIA), e
`sem_spf`, `sem_dmarc`, `dmarc_permissivo`, `sem_caa` — todos **INFO**.

> **Por que SPF/DMARC/CAA não somam risco.** Falta desses registros é problema
> do dono do domínio, não indício de que o link seja perigoso para quem o
> recebeu. A maioria dos sites pequenos e legítimos do Brasil não tem nenhum
> dos três; se entrassem como MEDIA, todo site honesto ganharia +16 de risco e
> a ferramenta viraria alarme falso. Entram com peso zero na nota e aparecem
> com destaque no plano de melhorias do copiloto, que é onde importam.

### Etapa 3 — Reputação

Google Safe Browsing (`threatMatches:find`), VirusTotal (`GET /api/v3/urls/{id}`)
e PhishTank (`checkurl`). O cliente do VirusTotal usa **somente** o endpoint de
consulta; o de submissão (`POST /urls`), que faria o VirusTotal ir buscar o
conteúdo do site, é deliberadamente evitado — há um teste que garante isso
(`test_vt_usa_somente_get_de_consulta`).

### Pontuação

Soma auditável dos pesos por severidade, saturada em 100:

| Severidade | Peso |
| --- | --- |
| `info` | 0 |
| `baixa` | 6 |
| `media` | 16 |
| `alta` | 30 |
| `critica` | 55 |

Achados de mesmo código contam uma vez. Um único achado crítico leva a nota a
pelo menos 80. Faixas: `seguro` 0-9, `baixo` 10-29, `atencao` 30-54, `alto`
55-79, `critico` 80-100.

---

## Limitações (declaradas de propósito)

- **Ausência de sinal não é atestado de idoneidade.** Um site de golpe criado
  hoje ainda não está em nenhuma blacklist e pode passar com nota 0. O resumo
  entregue ao usuário diz isso explicitamente.
- A lista de marcas em `dados.py` é curada e finita — cobre as mais imitadas no
  Brasil, não o mercado inteiro.
- A visita controlada não executa JavaScript: o que só aparece depois de rodar
  scripts ou depois do login fica de fora. Sites que bloqueiam robôs ou estão
  fora do ar aparecem como "visita sem resposta".
- Sem `tldextract`, domínios com sufixos incomuns podem ter o domínio
  registrável calculado de forma imprecisa.

## Testes

```bash
python -m pytest -q
```

Cerca de 430 testes, todos offline: as consultas de reputação usam
`httpx.MockTransport`, os achados de TLS são testados com certificados
simulados, a visita controlada usa um servidor HTTP local e a API é exercitada
com `offline: true`. A suíte não abre nenhuma conexão com a internet.

A mesma suíte roda num Postgres de verdade (esquema zerado a cada teste):

```bash
pip install pgserver   # Postgres embutido, só para testar
SPECTRA_TESTE_PG=postgresql://... python -m pytest -q
```

---

## Acesso

Senhas novas com **Argon2id** (19 MiB, duas iterações, paralelismo 1), com sal
aleatório. Os hashes scrypt anteriores são migrados no próximo login correto.
O hash nunca sai do servidor — `bd.publico()` recorta o registro
antes de qualquer resposta, e há teste travando os campos devolvidos.

A sessão vive no banco, não só no cookie: sem isso "Sair" não revogaria nada.
O cookie carrega apenas o id da sessão, assinado com HMAC, `HttpOnly` +
`SameSite=Lax` — o JavaScript da página não o lê, então um XSS não rouba a
sessão pelo `document.cookie`.

Login errado devolve **a mesma mensagem** para senha incorreta e para conta
inexistente. Dizer qual dos dois falhou transforma a tela de login numa
ferramenta de descoberta de e-mails válidos. Mesma lógica na recuperação de
senha, que responde igual exista ou não a conta quando o envio SMTP está configurado.
Sem SMTP, o endpoint informa indisponibilidade. Tokens de confirmação e recuperação
expiram em 20 minutos, são guardados por hash e consumidos uma única vez.

OAuth usa `state` assinado, contexto de uso único no servidor, nonce e PKCE S256.
O SDK oficial verifica o ID token do Google. Contas existentes precisam entrar
com senha e vincular explicitamente o mesmo e-mail pelo perfil.

As APIs têm limites persistentes, validação de origem e limite de corpo. Conteúdo
privado usa `no-store`; as páginas recebem CSP com nonce. Em produção, cookies
Secure e HSTS são obrigatórios. A sessão tem 14 dias de validade deslizante e
30 dias de duração máxima. Consulte [as correções e pendências](docs/SEGURANCA-APLICADA.md).

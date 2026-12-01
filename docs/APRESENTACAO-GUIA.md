# Spectra: guia completo para apresentar o projeto

Roteiro para explicar o Spectra a um público de cerca de 60 pessoas, do "o que é" até cada termo técnico que aparece no laudo. Tudo aqui descreve o que o código faz hoje (30/11/2026). Onde existe um limite, ele está dito claramente: numa banca, é melhor você dizer o limite antes que alguém pergunte.

---

## 0. Antes de subir ao palco (checklist)

1. **Crie a conta de demonstração antes** e deixe-a logada: analisar links exige conta.
2. **Acorde o servidor 5 minutos antes.** O Render gratuito "dorme" depois de um tempo sem acesso, e a primeira visita leva perto de **1 minuto** com uma tela preta escrita "SERVICE WAKING UP". Abra https://spectra-jo6j.onrender.com antes de começar.
3. **Confira as fontes de reputação:** https://spectra-jo6j.onrender.com/api/saude deve mostrar `"virustotal": true` e `"phishtank": true`.
4. **Tenha os links da demonstração num bloco de notas**, nunca abertos no navegador (lista na seção 9).
5. **Contatos do rodapé ainda são de exemplo:** `(11) 99999-9999`, `@spectra.seguranca` e `contato@spectra.app` aparecem em todas as páginas. Troque pelos reais em `frontend/parciais/rodape.html` antes da apresentação, ou avise que são ilustrativos.
6. **Limite de uso:** cada IP pode fazer **30 análises a cada 5 minutos**, e o VirusTotal gratuito responde **4 consultas por minuto**. Se a plateia toda usar o mesmo Wi-Fi, alguns verão "Muitas análises em pouco tempo". Na demonstração, faça uma análise por vez, com uns 15 segundos entre elas.

---

## 1. A frase de abertura (30 segundos)

> "Todo mundo aqui já recebeu um link estranho: 'seu pacote está retido', 'atualize seu cadastro', 'você ganhou um prêmio'. O Spectra responde a uma pergunta só: **posso clicar nisso?** Você cola o link e, em segundos, recebe um laudo com nota de 0 a 100 dizendo por que aquele endereço é ou não confiável, em português simples."

Três ideias para a plateia guardar:

1. **Ele investiga o link sem você precisar abrir o link.**
2. **A nota não é mágica:** é a soma de sinais que você pode conferir um por um.
3. **"Nenhum sinal" não é atestado de segurança.** Um golpe criado hoje ainda não foi denunciado por ninguém.

---

## 2. O fluxo, do clique ao laudo

```
Visitante cola o link
        │
        ▼
1. Sintaxe (offline) ── lê o texto da URL: domínio, marca imitada, @, IP, .exe...
        │
        ├──► 2. Certificado TLS ── um "aperto de mão" seguro com o servidor (porta 443)
        ├──► 3. Reputação ──────── VirusTotal, PhishTank, URLhaus (e Google, se configurado)
        ├──► 4. Registro e DNS ─── idade do domínio (RDAP), e-mail (SPF/DMARC), CAA, IP
        └──► 5. Visita controlada ─ abre a página como navegador anônimo, sem executar nada
        │       (as etapas 2 a 5 rodam AO MESMO TEMPO, em paralelo)
        ▼
6. Pontuação ── soma dos sinais → nota 0–100 → nível (Sem sinais / Baixo / Atenção / Alto / Crítico)
        │
        ▼
7. Laudo na tela + copiloto que responde dúvidas sobre ele
```

**Detalhe importante:** se a URL for inválida, ou se começar com `javascript:`, `data:`, `file:`, `vbscript:` ou `blob:`, o Spectra **para na etapa 1** e nem toca a rede. Não há site para visitar, e o próprio link já é o perigo.

---

## 3. Etapa 1: Sintaxe (lendo o endereço como um perito)

Roda 100% offline, sem conexão nenhuma. Primeiro o endereço é **normalizado**: o Spectra o deixa na forma que o navegador realmente usaria. Exemplo: `http://0x7f000001` e `http://2130706433` viram `127.0.0.1`, exatamente como o navegador interpretaria.

### Termos que você precisa saber explicar

| Termo | Explicação simples |
|---|---|
| **URL** | O endereço completo: `https://www.loja.com.br/produto?id=10` |
| **Esquema / protocolo** | O começo, antes de `://`. `https` é a versão com cadeado; `http` é sem criptografia |
| **Host** | O nome do servidor: `www.loja.com.br` |
| **Domínio registrável** | A parte que alguém **comprou** e controla: `loja.com.br`. É o "dono" real da página. O Spectra usa a *Public Suffix List* para saber que em `.com.br` o dono é o nome antes de `.com.br` |
| **Subdomínio** | O que vem antes do domínio registrável: `www`, `login`, `itau` em `itau.golpe.top`. **Qualquer dono de domínio cria o subdomínio que quiser**, por isso nome de marca no subdomínio não prova nada |
| **TLD** | A extensão final: `.com`, `.br`, `.top`, `.xyz` |
| **Caminho** | O que vem depois da primeira `/` |
| **Query / parâmetros** | O que vem depois de `?` |
| **Punycode** | A forma técnica (`xn--...`) de escrever domínios com acentos ou letras de outros alfabetos |
| **Homóglifo** | Letra que parece outra: o "а" cirílico é idêntico ao "a" latino na tela |
| **Typosquatting** | Registrar um domínio com erro de digitação de uma marca: `itaú` → `itua.com.br` |

**Regra de ouro para a plateia:** *leia o endereço da direita para a esquerda até a primeira barra*. Em `https://itau.seguranca-cliente.top/login`, quem manda é `seguranca-cliente.top`, não o Itaú.

### Cada verificação de sintaxe

| Código | O que detecta | Gravidade |
|---|---|---|
| `url_invalida` | Endereço que nem pode ser interpretado (espaços, colchetes quebrados) | Crítica |
| `esquema_perigoso` | `javascript:`, `data:`, `vbscript:`, `file:`, `blob:`: o link executa código em vez de abrir um site | Crítica |
| `esquema_ausente` | Link sem `http://` ou `https://` (a análise assume HTTPS) | Informativa |
| `userinfo_no_host` | O truque do `@`: em `https://itau.com.br@golpe.top`, **tudo antes do @ é ignorado**, e o site real é `golpe.top` | Alta |
| `host_ip_literal` | Link aponta para um número de IP em vez de um nome (inclusive IP disfarçado em hexadecimal/decimal) | Alta |
| `porta_incomum` | Porta diferente de 80/443 (ex.: `:8443`) | Média |
| `encurtador` | bit.ly, tinyurl, cutt.ly etc.: escondem o destino (a visita controlada revela qual é) | Média |
| `url_embutida` | Um segundo endereço escondido nos parâmetros (redirecionamento aberto) | Média |
| `segredo_na_url` | Parâmetro com nome de token/senha/sessão. O valor **nunca** aparece no laudo | Alta |
| `subdominios_excessivos` | 3 ou mais subdomínios empilhados (Alta a partir de 5) para empurrar o domínio real para fora da tela do celular | Média/Alta |
| `tld_de_risco` | Extensões com histórico de abuso: `.zip .mov .tk .ml .ga .cf .gq .top .xyz .click .country .kim .work .rest .surf .cam .quest .cfd .sbs` | Média |
| `hifens_em_excesso` | 3 ou mais hífens no nome do domínio | Baixa |
| `url_muito_longa` | Mais de 120 caracteres | Baixa |
| `alfabetos_misturados` | Letras latinas misturadas com cirílicas/gregas no domínio (ataque homográfico) | Alta |
| `dominio_punycode` | Domínio internacional (`xn--`). Legítimo em muitos casos | Média |
| `dominio_sosia` | Domínio que **na tela parece idêntico** ao oficial (ex.: `itaú` escrito com letras trocadas por números/homóglifos) | Crítica |
| `typosquatting` | Até 2 letras de diferença do domínio oficial (distância de **Damerau-Levenshtein**: inserir, apagar, trocar ou inverter letras vizinhas). 1 letra = Crítica, 2 = Alta | Crítica/Alta |
| `marca_com_letra_repetida` | Nome que repete letras de uma marca: `steeam.com` | Alta |
| `marca_em_subdominio` | Nome de marca no subdomínio ou no caminho, num domínio que não é dela: `itau.seguranca-cliente.top` | Alta |
| `marca_no_dominio` | Nome de marca colado a outras palavras no próprio domínio: `nubank-desbloqueio-pix.top`, `bradescco-segunda-via.xyz`. Com palavra de golpe junto: Alta; sem: Média | Alta/Média |
| `palavras_isca` | 2+ palavras de golpe no endereço (login, senha, cpf, pix, boleto, desbloqueio, premio...). Média a partir de 3 | Baixa/Média |
| `download_executavel` | O caminho termina em `.exe .apk .msi .bat .scr .js .ps1 .hta .iso`... | Alta |

**Marcas monitoradas:** 35 marcas muito imitadas no Brasil, entre elas Itaú, Bradesco, Santander, Banco do Brasil, Caixa, Nubank, Inter, C6, PicPay, Mercado Pago/Livre, Magalu, Americanas, Casas Bahia, Shopee, Amazon, Correios, Receita Federal, gov.br, Serasa, Detran, INSS, iFood, OLX, Vivo, Claro, Netflix, WhatsApp, Instagram, Facebook, Google, Microsoft, Apple, Steam e Binance. O site **oficial** de cada marca nunca é acusado.


### A checklist de 11 critérios

Na tela, a tabela "Passou / Falhou" **não é um segundo placar**: é uma forma didática de mostrar os mesmos sinais da etapa 1, incluindo os que **passaram** (domínio com nome, sem @, poucos subdomínios, poucos hífens, tamanho, HTTPS, TLD comum, sem palavras-isca, sem imitação de marca, sem punycode, não é encurtador).

---

## 4. Etapa 2: Certificado TLS (o "cadeado")

| Termo | Explicação |
|---|---|
| **TLS** | O protocolo que criptografa a conexão (o "S" do HTTPS). Antigo nome: SSL |
| **Handshake** | O "aperto de mão" inicial em que o servidor apresenta o certificado |
| **Certificado** | Documento digital que diz "este servidor é mesmo `exemplo.com`", assinado por uma **Autoridade Certificadora (CA)** |
| **Cadeia de confiança** | Certificado do site → assinado por uma CA intermediária → assinada por uma CA raiz que o sistema conhece |
| **SAN** | *Subject Alternative Names*: lista de nomes para os quais o certificado vale |

O Spectra faz **um único handshake na porta 443** e lê o que o servidor mostra, exatamente o que o cadeado do navegador mostra.

| Código | Quando | Gravidade |
|---|---|---|
| `sem_https` | Link `http://`. Se o próprio site redireciona para `https://` no primeiro salto, cai para **Baixa** | Alta (ou Baixa) |
| `tls_indisponivel` | O servidor não respondeu ao handshake (site fora do ar ou derrubado) | Média |
| `certificado_invalido` / `certificado_autoassinado` | A cadeia não é confiável (o aviso "sua conexão não é particular") | Alta |
| `certificado_host_divergente` | O certificado é de outro endereço (certificado reaproveitado / site clonado) | Alta |
| `certificado_expirado` | Venceu | Alta |
| `certificado_perto_do_vencimento` | Vence em até 15 dias | Baixa |
| `certificado_recem_emitido` | Emitido há 7 dias ou menos (golpes usam certificado gratuito criado na véspera) | Baixa |
| `tls_obsoleto` | SSLv3, TLS 1.0 ou 1.1, versões descontinuadas pela IETF (RFC 8996) | Média |

> **Frase importante:** "Cadeado não significa site honesto. Significa só que a conversa entre você e o golpista está criptografada." Hoje a maioria dos sites de phishing tem cadeado.

---

## 5. Etapa 3: Reputação (listas públicas de ameaças)

O Spectra pergunta a bases mantidas por terceiros se aquele link **já foi denunciado**:

| Fonte | O que é | Situação no site publicado |
|---|---|---|
| **VirusTotal** | Junta cerca de 90 motores de antivírus e filtros de URL (inclusive o Google Safe Browsing). O laudo mostra "X/93 motores" | Ativo (chave gratuita) |
| **PhishTank** | Base colaborativa de páginas de phishing confirmadas por revisores humanos | Ativo, **sem chave** (até 250 consultas a cada 5 min) |
| **URLhaus (abuse.ch)** | Base de links que distribuem malware | Ativa quando a chave gratuita estiver no Render |
| **Google Safe Browsing** | Lista do Google | Opcional (não configurada) |

Detalhes que mostram cuidado técnico:

- **O Spectra só lê relatórios existentes.** No VirusTotal ele usa a consulta, nunca a *submissão*, porque submeter faria o VirusTotal visitar o site.
- **Privacidade:** links que carregam senha ou token (`segredo_na_url`, `@`) **não são enviados** a nenhuma fonte externa.
- **Cache de 15 minutos:** a mesma URL não gasta cota duas vezes.
- **Se qualquer fonte confirma ameaça → sinal `listado_como_malicioso` (Crítico)**, e a nota vai direto para no mínimo 80.
- **"Verificação limitada":** se nenhuma fonte deu resposta conclusiva, o laudo avisa claramente, em vez de dizer "seguro".

---

## 6. Etapa 4: Registro do domínio e DNS

| Termo | Explicação |
|---|---|
| **RDAP** | O sucessor moderno do WHOIS: a "certidão" pública do domínio (data de criação, status, registrador). O Spectra consulta via `rdap.org` |
| **DNS** | A "agenda telefônica" da internet: traduz nome em IP. Consultado via Cloudflare (DNS-over-HTTPS) |
| **MX** | Servidor que recebe e-mail do domínio |
| **SPF** | Lista de quem pode enviar e-mail em nome do domínio |
| **DMARC** | Regra que diz o que fazer com e-mail falsificado (`p=none` só observa, `p=reject` bloqueia) |
| **CAA** | Lista de quais autoridades podem emitir certificado para o domínio |
| **DNSSEC** | Assinatura digital do DNS (o laudo lê o indicador do registro; não é uma validação criptográfica completa) |

| Código | Quando | Gravidade |
|---|---|---|
| `dominio_recem_registrado` | Criado há **30 dias ou menos** (golpes vivem pouco) | Alta |
| `dominio_novo` | Criado há **90 dias ou menos** | Média |
| `dominio_estabelecido` | **2 anos ou mais**: sinal favorável, sem peso na nota | Informativa |
| `dominio_suspenso` | O registro mostra trava/suspensão | Alta |
| `dominio_expirado` | O registro do domínio venceu | Média |
| `sem_spf`, `sem_dmarc`, `dmarc_permissivo`, `sem_caa` | Higiene de e-mail e certificado. **Não pesam na nota** (são informativos); servem como conselho ao dono do site | Informativa |

O card "Origem do servidor" mostra o IP, a rede e o país a que o IP pertence, também pelo RDAP.

---

## 7. Etapa 5: Visita controlada (a parte "ativa")

**Esta é a grande diferença do Spectra.** Ele abre o link **no lugar da pessoa**, como um navegador anônimo:

- faz um pedido `GET` **sem cookies do visitante, sem senha, sem Referer**;
- **não executa JavaScript**, não carrega imagens/scripts, **não envia formulários**, **não baixa arquivos**;
- lê no máximo **512 KB** do HTML, como texto;
- segue até **6 redirecionamentos**, um por um, **revalidando cada salto**;
- tem um orçamento total de 15 segundos.

**Proteção do próprio servidor (anti-SSRF):** cada salto só é aceito se for `http`/`https`, nas portas **80 ou 443**, e para um **IP público**. Endereços internos (127.0.0.1, 192.168.x.x, 169.254.x.x...) são recusados, e a conexão usa exatamente o IP validado, o que fecha o ataque de *DNS rebinding*. Sem isso, um link malicioso poderia usar o Spectra para espiar a rede interna do servidor.

**Não visita links com senha ou token**, porque eles podem ser de uso único (link de "redefinir senha", por exemplo).

### 7.1 Redirecionamentos

| Termo | Explicação |
|---|---|
| **Redirecionamento (301/302/307/308)** | O servidor responde "vá para outro endereço" |
| **Meta-refresh** | Redirecionamento escrito dentro do HTML |
| **Redirecionamento por JS** | `window.location = "..."` no código da página |

| Código | Quando | Gravidade |
|---|---|---|
| `destino_em_outro_dominio` | O link leva a outro domínio. Em encurtador é só informativo ("o encurtador escondia este destino") | Média / Info |
| `redirecionamento_rebaixa_http` | Sai de HTTPS e cai em HTTP | Alta |
| `redirecionamentos_excessivos` | 4 ou mais saltos | Média |
| `redirecionamento_em_loop` | Volta a um endereço já visitado | Média |
| `redirecionamento_bloqueado` | Um salto tenta ir para rede interna ou porta fora do padrão | Alta |
| `redirecionamento_esquema_perigoso` | Um salto leva a `javascript:`/`data:`/`file:` | Alta |
| `redirecionamento_escondido` | Redireciona por meta-refresh ou JavaScript (técnica para fugir de filtros) | Baixa |

**O domínio final passa de novo pela etapa 1.** Os sinais aparecem como "No destino final: ...". É assim que o Spectra pega um `bit.ly` que leva a um falso Itaú.

### 7.2 Cookies

| Termo | Explicação |
|---|---|
| **Cookie** | Pequeno dado que o site grava no navegador (ex.: sua sessão de login) |
| **Cookie de sessão** | O "crachá" que mantém você logado. Quem rouba, entra na conta |
| **Secure** | Só viaja em HTTPS |
| **HttpOnly** | Scripts da página não conseguem ler (protege contra roubo via XSS) |
| **SameSite** | Controla se o cookie vai junto em pedidos vindos de outros sites (proteção contra CSRF) |
| **Cookie stuffing** | Fraude que grava cookies em nome de outro domínio |

**O Spectra nunca guarda o valor dos cookies**: só o nome e as proteções.

| Código | Quando | Gravidade |
|---|---|---|
| `cookie_sessao_exposto` | Cookie com cara de sessão (PHPSESSID, session, auth, token...) sem HttpOnly ou sem Secure | Média |
| `cookie_em_http` | Cookies criados numa conexão sem criptografia | Média |
| `cookie_sem_secure` | Site HTTPS com cookies sem Secure | Baixa |
| `cookie_samesite_inseguro` | `SameSite=None` sem Secure | Média |
| `cookie_dominio_alheio` | Tenta gravar cookie para outro domínio | Alta |
| `cookie_com_dado_pessoal` | O valor contém algo com formato de e-mail ou CPF | Média |
| `cookies_de_intermediario` | Sites no meio do caminho gravaram cookies (rastreamento por redirecionamento) | Baixa |
| `rastreadores_sem_consentimento` | Google Analytics, Meta Pixel, TikTok, Hotjar... carregados antes de qualquer aceite (tema de **LGPD**) | Informativa |
| `cookie_validade_longa` | Cookies que pedem mais de 400 dias | Informativa |

### 7.3 Cabeçalhos de segurança

| Cabeçalho | Para que serve |
|---|---|
| **HSTS** (`Strict-Transport-Security`) | Obriga o navegador a sempre usar HTTPS |
| **CSP** (`Content-Security-Policy`) | Lista de onde a página pode carregar scripts: freia código injetado |
| **X-Content-Type-Options: nosniff** | Impede o navegador de "adivinhar" o tipo do arquivo |
| **Anti-frame** (`X-Frame-Options` ou `frame-ancestors`) | Impede a página de ser embutida em outra (*clickjacking*) |
| **Referrer-Policy** | Controla o que vaza do endereço ao clicar em links |
| **Permissions-Policy** | Limita câmera, microfone, localização |

`sem_hsts` (Baixa), `cabecalhos_seguranca_ausentes` (Baixa se faltam 4+ de 5, senão Informativa), `servidor_expoe_versao` (Informativa) e `pagina_com_erro` (Informativa, para 4xx/5xx). **Peso baixo de propósito:** ausência de cabeçalho é descuido de configuração, não prova de golpe.

### 7.4 Conteúdo da página (lido como texto, nunca executado)

| Código | Quando | Gravidade |
|---|---|---|
| `pagina_imita_marca` | Título da página com nome de marca, fora do domínio oficial, **pedindo senha ou dados sensíveis** (só com palavra de acesso no título, sem formulário: Média) | **Crítica** |
| `senha_em_http` | Campo de senha numa página sem HTTPS | Alta |
| `formulario_envio_inseguro` | Formulário que envia por HTTP ou por esquema estranho | Alta |
| `formulario_para_outro_dominio` | Formulário entrega os dados a outro site. Com senha/dados sensíveis: Alta; senão: Baixa (pode ser newsletter) | Alta/Baixa |
| `coleta_dados_sensiveis` | Campos de cartão, CVV, CPF, agência/conta, token, código SMS | Média |
| `iframe_oculto` | Outro site carregado escondido (largura 0, `display:none`) | Média |
| `script_ofuscado` | JavaScript embaralhado (`eval(atob(...))`, `String.fromCharCode` gigante) | Média |
| `minerador_cripto` | Referência a minerador de criptomoeda (coinhive etc.) | Alta |
| `conteudo_misto` | Página HTTPS carregando recursos por HTTP | Baixa |
| `pagina_oferece_executavel` | Links para .apk, .exe, .msi... | Média |
| `download_automatico` | O link entrega um arquivo em vez de uma página. Executável: Alta; compactado: Média; outros (PDF): Baixa | Alta/Média/Baixa |

---

## 8. Etapa 6: A nota (por que ela é confiável)

**Não há inteligência artificial nem "caixa-preta" na nota.** É uma soma que qualquer pessoa refaz à mão:

| Gravidade | Pontos |
|---|---|
| Informativa | 0 |
| Baixa | 6 |
| Média | 16 |
| Alta | 30 |
| Crítica | 55 |

Regras:

1. **Cada tipo de sinal conta uma vez só** (se repetir, vale o mais grave).
2. A soma é **limitada a 100**.
3. **Um único sinal Crítico leva a nota a no mínimo 80**, porque domínio sósia ou URL denunciada já caracteriza fraude sozinhos.

| Nota | Nível | Mensagem |
|---|---|---|
| 0–9 | Sem sinais | "Isso não é um atestado de idoneidade" |
| 10–29 | Baixo | "Digite o endereço oficial em vez de usar links" |
| 30–54 | Atenção | "Confirme com a empresa por canal oficial" |
| 55–79 | Alto | "Em nenhuma hipótese informe senha, CPF ou cartão" |
| 80–100 | Crítico | "Não abra este link" |

**Exemplo para fazer ao vivo no quadro**, com `http://itau-atualizacao.top@203.0.113.7/login/senha/atualizar-cpf.exe`:

| Sinal | Pontos |
|---|---|
| `@` escondendo o destino (Alta) | 30 |
| IP no lugar do domínio (Alta) | 30 |
| Download de executável (Alta) | 30 |
| Sem HTTPS (Alta) | 30 |
| Palavras-isca (Média) | 16 |
| **Soma** | 136 → **limitado a 100** |

---

## 9. Roteiro da demonstração ao vivo (5 minutos)

> **Nunca clique nesses links.** Cole na caixa do Spectra.

1. **Página inicial** (https://spectra-jo6j.onrender.com): mostre que ela explica o produto e que a janela de login só abre quando se clica em **Entrar** ou **Cadastrar-se**. Entre com uma conta já criada antes da apresentação (analisar links exige conta) e abra **Verificar**.
2. **Um site legítimo**, para mostrar que o Spectra não acusa à toa: `https://github.com/login` dá **0/100**. Mostre o painel "Visita controlada": os cookies estão com Secure e HttpOnly, e o formulário de senha envia para o próprio GitHub.
3. **Encurtador:** `https://bit.ly/3XYZabc`. Mostre a cadeia "Destino real" revelando para onde o link leva.
4. **Página de teste oficial:** `http://malware.wicar.org/data/eicar.com` dá **100/100** (21 motores do VirusTotal + download automático de executável). É um arquivo de teste inofensivo, criado para isso.
5. **Golpe real** (pegue um novo em https://openphish.com/feed.txt no dia; os de hoje somem em poucos dias). Exemplo que deu 100: `http://cf.780411.xyz/accessibility/microsoft-365`, uma página que se apresenta como Microsoft 365, pede dados e envia o formulário sem criptografia.
6. **O link montado** (sempre dá 100, mesmo sem internet): `http://itau-atualizacao.top@203.0.113.7/login/senha/atualizar-cpf.exe`. Use para explicar a nota (seção 8).
7. **Copiloto:** pergunte "por que esse link é perigoso?" ou "quais cookies ele grava?".

---

## 10. O resto do site, em 1 minuto

- **Sem conta:** página inicial e o assistente de dúvidas. A janela de acesso só abre quando a pessoa clica em Entrar ou Cadastrar-se.
- **Com conta:** análise de links (Verificar), Aprender (como reconhecer phishing) com glossário, Histórico (busca, filtro, apagar), Visão geral (gráficos das suas análises), perfil, comunidade (Explorar, blog dos admins, curtidas, comentários, conversas) e área de administração.
- **Acessibilidade:** tema claro/escuro, tamanho de fonte, alto contraste, "reduzir movimento", navegação por teclado.
- **Minha conta (LGPD):** em Perfil → Acesso à conta, a pessoa troca a senha, baixa todos os seus dados (JSON) e exclui a conta sozinha.
- **Privacidade:** o histórico guarda **host, domínio, nota, nível, horário e códigos dos sinais**, **nunca a URL completa**.

## 11. Segurança do próprio Spectra (para perguntas da banca)

- Senhas com **Argon2id** (algoritmo vencedor da Password Hashing Competition).
- Sessões com limite absoluto de 30 dias; confirmação de e-mail e recuperação com links de uso único, válidos por 20 minutos.
- **CSP com nonce** (só scripts autorizados rodam), validação de origem contra **CSRF**, limites de tamanho de requisição e de tentativas de login (8 por conta e 30 por IP em 10 minutos).
- Anti-SSRF na saída de rede (seção 7).
- **Chaves de API só em variáveis de ambiente do servidor**, nunca no navegador nem no GitHub. Mensagens de erro não exibem chaves nem URLs.
- **Cerca de 430 testes automatizados**, todos sem acessar a internet, rodando tanto no SQLite quanto num Postgres real.

## 12. Tecnologias

- **Back-end:** Python 3.12, FastAPI, Uvicorn, httpx, SQLite, argon2-cffi, Pillow, tldextract, cryptography.
- **Front-end:** HTML, CSS e JavaScript puros, Tailwind compilado (só na página inicial), Chart.js, ícones Lucide.
- **Assistente:** Gemini, com Groq ou Claude como alternativas e respostas por regra quando não há chave.
- **Hospedagem:** Render, via Docker, com deploy automático a cada push na branch `main` do GitHub.

## 13. Limites (diga antes que perguntem)

1. **"Sem sinais" ≠ seguro.** Golpe novo, com certificado válido e ainda não denunciado, pode passar com nota baixa. O laudo avisa isso.
2. A visita **não executa JavaScript**: o que só aparece depois de rodar scripts ou depois do login fica de fora. Isso é escolha de segurança.
3. A lista de marcas monitoradas é finita (35 marcas): uma marca fora dela não dispara os sinais de imitação.
4. Sites que bloqueiam robôs ou estão fora do ar aparecem como "Visita controlada sem resposta".
5. As cotas gratuitas (VirusTotal: 4/min e 500/dia) limitam o uso em massa.
6. O Spectra **não testa invasão** (SQL injection, XSS, senhas): isso exige autorização do dono do site e é outro tipo de ferramenta. Pela **Lei 12.737/2012 (art. 154-A do Código Penal)**, invadir dispositivo sem autorização é crime, e o Spectra foi desenhado para ficar do lado certo dessa linha.

## 14. Perguntas prováveis e respostas

- **"É inteligência artificial?"** A análise e a nota não. São regras explícitas e auditáveis. A IA só aparece no copiloto, que explica o laudo e não muda a nota.
- **"E se o site estiver fora do ar?"** As listas de reputação continuam respondendo, e o VirusTotal guarda o histórico.
- **"Abrir o link no Spectra é perigoso para o servidor?"** Não: nada é executado, nada é baixado, cada salto é validado e redes internas são bloqueadas.
- **"Por que um site famoso tirou nota diferente de zero?"** Pode faltar HSTS ou algum cabeçalho de segurança. Isso pesa pouco (6 pontos) e o laudo explica que é higiene, não fraude.
- **"Vocês guardam o que eu analisei?"** Só o domínio, a nota, o nível, o horário e os códigos dos sinais, no histórico da própria conta, nunca o link completo. Dá para apagar uma análise ou todas.

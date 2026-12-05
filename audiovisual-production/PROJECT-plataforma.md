# Spectra · Além do laudo (vídeo 2: a plataforma)

Segundo vídeo de apresentação. O primeiro (`PROJECT.md`, `output/spectra-apresentacao.mp4`)
mostrou a parte principal: colar um link, as 5 camadas da análise, a nota e a visita
controlada. Este mostra **tudo o que vem depois do laudo**: Blog, Aprender, Explorar,
Publicar, Conversas, Desafios, o Spec, Histórico e Visão geral, Perfil e acessibilidade
e a Administração.

## 1. Briefing criativo (Diretor Criativo)

| Item | Definição |
|---|---|
| **Projeto** | Spectra: verificador de links suspeitos com área educativa e comunidade |
| **Categoria** | Demonstração de software + apresentação acadêmica (TCC) |
| **Objetivo** | Mostrar em ~2min45s que o Spectra é uma plataforma completa, não só um analisador |
| **Público** | Banca, colegas e quem vir o vídeo no LinkedIn (muitas vezes sem som) |
| **Mensagem principal** | *"Analisar é só o começo: no Spectra você aprende, pratica e conversa sobre segurança."* |
| **Tom** | Claro, próximo e confiante. Sem sensacionalismo |
| **Formato** | 1920×1080, 16:9, 30 fps, MP4 (H.264 + AAC) |
| **Áudio** | Narração com voz neural pt-BR + legenda queimada (para quem assiste sem som) + trilha própria |

### Funcionalidades mostradas (todas implementadas e verificadas no código)

| Área | O que aparece | Onde está no código |
|---|---|---|
| Blog | Posts da equipe com reels em vídeo, aviso fixado no topo | `web/comunidade.py`, `web/interacoes.py` (`fixadas`, `/api/avisos`) |
| Aprender | Phishing, como ler uma URL, sinais de alerta, "cliquei, e agora?", glossário | `frontend/static/aprender.html` |
| Explorar | Feed com fotos, curtidas, comentários, seguir, sininho | `web/comunidade.py`, `web/interacoes.py`, `web/explorar.py` |
| Publicar | Título, texto, até 4 fotos ou vídeos, câmera do site | `frontend/static/comunidade.html`, `camera.js` |
| Conversas | Mensagens com emoji, editar e apagar | `web/comunidade.py` (`/api/chat`) |
| Desafios | 5 jogos, correção no servidor, pontos salvos | `web/desafios.py`, `frontend/static/explorar.js` |
| Spec | Copiloto do laudo (IA) e conversa por texto ou voz | `web/assistente.py`, `web/voz.py`, `mascote.js` |
| Histórico e Visão geral | Filtro por veredito, totais, risco médio, sinais frequentes | `web/analises.py`, `historico.js` |
| Perfil e acessibilidade | Foto e bio; tema, fonte, alto contraste, movimento | `comunidade.js`, `parciais/acessibilidade.html` |
| Administração | Acessos, usuários que entraram, blog e avisos, registro de ações | `web/admin.py`, `admin.js` |

### O que NÃO será mostrado (veracidade)

- Nenhum número de uso, cliente ou depoimento: não existem.
- A voz do Spec **saindo do alto-falante** não é demonstrada: no site publicado a chave do
  Azure não está configurada (`voz_mascote: false`) e o navegador usaria a voz do próprio
  aparelho. A narração do vídeo é feita à parte e não é apresentada como a voz do site.
- A câmera não é filmada (o navegador da captura não tem câmera): ela é citada e o botão aparece.
- Os dados da comunidade são **fictícios e coerentes** (contas de demonstração com nomes
  inventados), num banco local isolado (`dados/video.db`). O banco de produção não é tocado.
- As análises do histórico são **reais**: feitas pelo servidor local, que roda o mesmo código
  publicado. A resposta do Spec é **real**: o pedido é repassado ao assistente do site publicado.

## 2. Referências e direção de arte

- **Referência principal:** o próprio site e o vídeo 1. Mesma identidade: fundo `#070B14`,
  grade fina, molduras retas, primária `#118E94` / `#3FB6BB`, destaque amarelo `#FFFC0E`,
  sálvia `#5B9986`; Hanken Grotesk 800 nos títulos, Inter no texto, JetBrains Mono nos rótulos.
- **Novidade deste vídeo:** legenda queimada na base (fundo escuro, palavra atual em amarelo),
  porque no LinkedIn o vídeo começa mudo.
- **Movimento:** entradas por mola, zoom lento nas capturas, cortes secos entre jogos nos
  Desafios (ritmo mais rápido), fades curtos entre cenas. Sem partículas nem brilhos exagerados.

## 3. Roteiro e storyboard

A duração final de cada cena acompanha a narração (gerada antes da montagem) + respiro.

| # | Cena | Objetivo | Tela | Captura | Narração |
|---|---|---|---|---|---|
| 1 | Abertura | Impacto | Logo + "Além do laudo" | logo | "Você já conhece o laudo do Spectra. Agora, conheça tudo o que vem depois dele." |
| 2 | Pilares | Contexto | 3 cartões: Aprender · Praticar · Conversar | — | "Porque golpe não se vence só com tecnologia: se vence com informação, prática e gente trocando experiência." |
| 3 | Blog | Mostrar o conteúdo educativo | Blog real, reel tocando, aviso fixado | `blog.webm` | "No Blog, a equipe publica artigos e reels curtos, em que o Spec explica um golpe por vez, em menos de um minuto. E os avisos importantes ficam fixados no topo do site." |
| 4 | Aprender | Base de conhecimento | Página Aprender rolando | `aprender.webm` | "A área Aprender reúne o essencial: como ler uma URL, os sinais de alerta e o que fazer se você já clicou." |
| 5 | Explorar | Comunidade | Feed com fotos, curtida, comentário | `explorar.webm` | "No Explorar, a comunidade compartilha alertas com fotos e vídeos. Dá para curtir, comentar e seguir quem publica, e o sininho avisa quando alguém interage com você." |
| 6 | Publicar | Participação | Compositor: texto + foto + publicar | `publicar.webm` | "Publicar leva segundos: título, texto e até quatro fotos ou vídeos, ou uma foto tirada na hora, pela câmera." |
| 7 | Conversas | Relacionamento | Conversa: mensagem com emoji, edição | `conversas.webm` | "Nas Conversas, quem se segue troca mensagens com emojis, e pode editar ou apagar o que enviou." |
| 8 | Desafios | Prática | 5 jogos em cortes rápidos | `jogo-*.webm` | "Para treinar o olhar, os Desafios trazem cinco jogos: …" (os 5 jogos) "… A correção é feita no servidor, e os pontos ficam salvos na conta." |
| 9 | Spec | IA a favor do usuário | Copiloto respondendo sobre um laudo real | `spec.webm` | Spec: "Oi! Eu sou o Spec." Narrador: "O mascote do Spectra explica o laudo em linguagem simples e tira dúvidas por texto ou por voz." |
| 10 | Histórico | Acompanhamento | Filtro por veredito + Visão geral | `historico.webm` | "Cada análise vai para o histórico da conta, com filtro por veredito. E a Visão geral resume tudo: total de análises, risco médio e os sinais que mais aparecem." |
| 11 | Perfil e acessibilidade | Inclusão | Perfil, painel de acessibilidade, tema claro | `acessibilidade.webm` | "Cada pessoa tem o seu perfil, e o site se adapta a quem usa: tema claro ou escuro, tamanho da fonte, alto contraste e menos movimento." |
| 12 | Administração | Bastidores | Admin: visão geral, usuários, blog e avisos | `admin.webm` | "Nos bastidores, a administração acompanha os acessos, vê quem entrou no Spectra, publica no blog e fixa avisos, com cada ação registrada." |
| 13 | Encerramento | Chamada + créditos | Logo, 4 verbos, endereço, equipe | logo | "Spectra. Analisar, aprender, praticar e conversar sobre segurança, num só lugar." |

## 4. Lista de capturas (Engenheiro Audiovisual)

Edge (Playwright), 1920×1080, tema escuro, servidor local com o banco de demonstração
(`dados/video.db`). Contas fictícias; senhas aleatórias que nunca são impressas.

`blog.webm`, `aprender.webm`, `explorar.webm`, `publicar.webm`, `conversas.webm`,
`jogo-marcar.webm`, `jogo-classificar.webm`, `jogo-ordem.webm`, `jogo-combinar.webm`,
`jogo-apontar.webm`, `jogo-catalogo.webm`, `spec.webm`, `historico.webm`, `acessibilidade.webm`,
`admin.webm`.

## 5. Áudio

- **Narração:** `pt-BR-AntonioNeural` (narrador) e `pt-BR-FranciscaNeural` (fala do Spec),
  as mesmas vozes dos reels do blog. O roteiro não tem dados pessoais (ele vai ao serviço de voz).
- **Trilha:** gerada por síntese (sem direitos de terceiros), com volume reduzido enquanto
  a narração fala.

## 6. Revisão (Revisor Profissional)

Cada versão foi conferida com `npm run quadros-plataforma` (especificações, áudio e
quadros por cena) e com um quadro por segundo do vídeo inteiro.

### Versão 1 (rascunho 960×540)

| Cena | Problema | Gravidade | Correção | Critério de aprovação |
|---|---|---|---|---|
| 12 Administração | Zoom 1,25 cortava nomes e títulos: a página de admin ocupa a largura toda | Alta | Zoom 1,1 centrado no conteúdo (x = 1075) | Nenhum texto cortado nas bordas |
| 06 Publicar | O botão de enviar foto ficou com o contorno de foco e parecia ser o destacado | Média | Anel amarelo pulsando no botão da câmera | O destaque aponta para a câmera |
| 05 Explorar | No plano "seguir", o texto do post saía cortado à esquerda | Baixa | Câmera recentralizada na coluna do post | Coluna do post inteira |
| Áudio | Mixagem baixa (~-24 dBFS RMS) e trilha subindo até a altura da voz nos respiros | Média | Voz +3 dB; trilha 0,30 nos respiros e 0,11 sob a fala | Voz ~10 dB ou mais acima da trilha; pico abaixo de -1 dBFS |
| Validação | O ffmpeg do Remotion não tem `volumedetect`, `s16le` nem `fps` | — | Medição própria: áudio decodificado em WAV e analisado no script | Relatório com pico e RMS |

### Versão 2 (1920×1080)

| Cena | Problema | Gravidade | Correção | Critério de aprovação |
|---|---|---|---|---|
| 04 Aprender | A câmera chegava a cada seção e já saía: "Sinais de alerta" passava sem parar | Média | Paradas de ~1 s em cada seção, no tempo em que a narração a cita | Cada seção legível enquanto é citada |
| 11 Perfil | ~0,5 s de tela vazia: a navegação até o perfil aparecia no plano | Média | O plano começa com o perfil já carregado | Nenhum quadro vazio |
| 13 Encerramento | Marca e créditos se sobrepunham na transição | Baixa | A marca sai (0,4 s) antes de os créditos entrarem | Sem textos sobrepostos |

Aprovado na versão 2: abertura, pilares, Blog (reel tocando e aviso fixado), Explorar
(comentários e sininho legíveis), Conversas (emoji e "editada"), os cinco jogos (cada um
termina em "Acertou! +100 pontos" no tempo da narração), Spec (resposta real legível),
Histórico (filtro e Visão geral), Administração sem cortes e créditos legíveis.

### Versão 3

As três correções da versão 2 foram conferidas quadro a quadro e aprovadas. A correção
do Perfil, porém, criou um problema novo:

| Cena | Problema | Gravidade | Correção | Critério de aprovação |
|---|---|---|---|---|
| 11 Perfil | Com o plano começando mais tarde, o painel de acessibilidade passou a abrir dentro dele, cortado na borda direita (~1,4 s) | Média | Em "E o site se adapta a quem usa", a câmera vai até o painel: o clique e a abertura ficam à vista | Painel inteiro no quadro; nenhum elemento cortado ao entrar |

O trecho foi renderizado sozinho (`--frames`) para conferir a correção antes do render final.

### Versão 4 (final)

Especificações e áudio conferidos pelo script; o trecho do Perfil foi conferido de novo
no arquivo final. As demais cenas não mudaram desde a versão aprovada.

### Bug do site encontrado na produção

O filtro "Todos os vereditos" do Histórico não abria com um clique no texto do botão
(o rótulo é redesenhado ao abrir e o clique contava como "fora"). Corrigido em
`frontend/static/historico.js` (commit `778c529`) e publicado antes da gravação final.

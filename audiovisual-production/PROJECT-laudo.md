# Spectra · O laudo (vídeo 1 ajustado) e o vídeo completo

O vídeo 1 (`PROJECT.md`, `output/spectra-apresentacao.mp4`) foi feito antes do vídeo 2 e
ficou com outro padrão: sem narração, com as telas de uma versão anterior do site. Este
documento cobre o **ajuste do vídeo 1** e a **junção** dos dois vídeos num só.

| Saída | Composição | O que é |
|---|---|---|
| `output/spectra-apresentacao-narrada.mp4` | `Laudo` | Vídeo 1 ajustado, sozinho (termina com o fecho e os créditos) |
| `output/spectra-completo.mp4` | `Completo` | Vídeo 1 ajustado (sem o fecho) + vídeo 2 inteiro |

O arquivo original `output/spectra-apresentacao.mp4` não é alterado (fica para comparação).

## 1. Diagnóstico do vídeo 1 (Revisor Profissional)

O vídeo 1 foi assistido inteiro (um quadro a cada 2 s) antes do ajuste.

| Problema | Onde | Gravidade | Ajuste |
|---|---|---|---|
| Sem narração e sem legenda: na junção, metade do vídeo ficaria muda | inteiro | Alta | Narração com a mesma voz do vídeo 2 (`pt-BR-AntonioNeural`) e legenda queimada palavra a palavra |
| Telas de uma versão anterior do site (rodapé, página inicial, barra do Verificar) | 0:18–1:44 | Alta | Capturas novas do site atual: página inicial publicada e laudos reais da produção |
| Texto das capturas pequeno demais para ler (página inteira na moldura) | Demonstração, Visita | Média | Câmera com zoom e pan no trecho que a narração cita, e caixas de destaque |
| Quadros vazios entre as cenas (cada cena some antes da próxima entrar) | 1:05, 1:35, 1:46, 1:54 | Média | Transição cruzada (a cena seguinte entra por cima da anterior), como no vídeo 2 |
| O contador da nota mostrava "104/100" no meio da conta | 1:12 | Média | A soma fica em "pts" até a narração dizer "cem"; só então vira a nota, limitada a 100 |
| A camada de reputação citava só VirusTotal e PhishTank | Como funciona | Baixa | O site publicado hoje também consulta o URLhaus (`/api/saude`); o texto foi atualizado |
| Sem cursor nas gravações (o navegador headless não desenha o cursor) | Demonstração | Baixa | Cursor desenhado só na captura (o mesmo do vídeo 2) |

## 2. Veracidade

- **Laudos reais da produção:** o painel roda no servidor local de demonstração, logado com
  a conta fictícia do Lucas, e cada `POST /api/analisar` é repassado ao site publicado, sem
  cookie e sem conta (sem sessão, a produção não guarda a análise). Resultados de 05/12/2026:
  link montado do Itaú **100/100** (5 sinais), `github.com/login` **0/100** (0/93 motores),
  `malware.wicar.org` **100/100** (já denunciada no VirusTotal).
- **Página inicial:** gravada direto do site publicado, sem login.
- **O que a narração afirma foi conferido no código:** pesos fixos 6/16/30/55 e teto de 100
  (`pontuacao.py`, `models.py`); camadas 2 a 5 em paralelo (`asyncio.gather` em
  `analisador.py`); até 6 redirecionamentos, cookies sem guardar o valor, nada executado
  (`visita.py`); provedores ativos em produção (`/api/saude`).
- **Exemplos inventados:** as três mensagens de golpe da cena "O problema" são ilustrativas
  (marcadas na tela). O IP `203.0.113.7` é reservado para documentação.

## 3. Roteiro (narração)

`reels/roteiro-laudo.json`. A duração de cada cena vem da narração (mesma regra do vídeo 2).

| # | Cena | Tela | Narração |
|---|---|---|---|
| 1 | intro | Logo + frase digitada no ritmo da fala | "Spectra. Descubra o golpe antes do clique." |
| 2 | problema | 3 mensagens de golpe (entram quando citadas) | "Todo dia chegam mensagens assim: … E o cadeado do navegador não prova que o site é honesto." |
| 3 | solucao | Página inicial publicada: a marca abre e dá lugar à promessa | "O Spectra resolve isso de um jeito simples: você cola o link suspeito e recebe um laudo…" |
| 4 | demonstracao | Link digitado, destaque no "@", Periciar, veredito, nota e critérios | "Veja na prática. Este link parece do Itaú… sinais críticos, nota cem de cem." |
| 5 | camadas | As 5 camadas acendem quando citadas | "Por trás do laudo, cada link passa por cinco camadas…" |
| 6 | nota | Soma dos 5 sinais reais → 136 pts → 100/100 | "A nota é uma soma que você confere à mão…" |
| 7 | visita | Laudo real do GitHub: destino, cookies, cabeçalhos, formulário | "Na visita controlada, o Spectra abre a página no seu lugar…" |
| 8 | contraste | GitHub 0/100 × WICAR 100/100 | "E ele acusa o golpe, não o site honesto…" |
| 9 | limites | "Nenhum sinal" ≠ "seguro" | "Mas nenhum sinal não quer dizer seguro…" |
| 10 | fecho | Logo, endereço e créditos (só no vídeo 1 sozinho) | "Spectra. Cole o link, receba o laudo e descubra o golpe antes do clique." |

## 4. A junção

`Completo` = cenas 1 a 9 do laudo + o vídeo 2 inteiro, com transição cruzada de 12 quadros.
A abertura do vídeo 2 ("Você já conhece o laudo do Spectra. Agora, conheça tudo o que vem
depois dele.") faz a ponte. Cada parte tem a sua trilha: a do laudo (lá menor, 84 bpm) sai
em fade na emenda e a da plataforma (dó maior, 92 bpm) entra; lá menor é a relativa de dó
maior, então a passagem não soa como troca de música. Os créditos ficam só no final.

## 5. Revisão (Revisor Profissional)

### Rascunho (960×540, um quadro por segundo)

| Cena | Problema | Gravidade | Correção | Critério de aprovação |
|---|---|---|---|---|
| nota | A troca de "136 pts" para a nota passava por "105/100" (o mesmo defeito do vídeo original, por outro caminho) | Alta | A troca é direta para 100/100, com um salto no número | Nenhum quadro com valor acima de 100 junto de "/100" |
| demonstracao | Nos planos com zoom, o menu lateral aparecia cortado na borda ("ECTRA", "rificar") | Média | Câmera recentrada à direita do menu | Nenhum texto cortado na borda esquerda |
| demonstracao | A tabela de critérios ficava pequena (zoom 1,3) | Média | Zoom 1,6 só na tabela | Critério, resultado e explicação legíveis em 1080p |
| visita | Plano geral parado por 5 s | Baixa | Aproximação lenta até a câmera ir ao destino real | Movimento contínuo no plano |
| nota | "0 pts" aceso antes do primeiro sinal | Baixa | O número fica apagado até a narração começar a somar | Número aceso só com sinais na tela |

Aprovado no rascunho: abertura (frase escrita no ritmo da fala), as três mensagens entrando
quando citadas, a página inicial publicada, o destaque no "@203.0.113.7" em "arroba", o
anel no Periciar, o veredito real, as cinco camadas acendendo na palavra certa, as caixas
da visita controlada (destino, cookies, cabeçalhos, formulário, "lido, nunca executado"),
o contraste GitHub 0 × WICAR 100 e o fecho com os créditos.

As correções foram conferidas em quadros renderizados avulsos (`remotion still`) antes do
render final.

### Versão final (1920×1080)

| Arquivo | Especificações | Áudio |
|---|---|---|
| `spectra-apresentacao-narrada.mp4` | H.264 1920×1080 · 30 fps · AAC 48 kHz · 133,08 s | pico -3,1 dBFS · narração -21,2 dBFS RMS · só trilha -27,2 dBFS RMS |
| `spectra-completo.mp4` | H.264 1920×1080 · 30 fps · AAC 48 kHz · 275,07 s | pico -2,5 dBFS · narração -21,2 dBFS RMS · só trilha -27,1 dBFS RMS |

Conferidos os quadros de começo, meio e fim de cada cena das duas versões e, no completo, a
emenda quadro a quadro (1:55–2:06): a transparência se dissolve na abertura do vídeo 2, sem
quadro vazio, e a narração retoma em "Você já conhece o laudo do Spectra" 1,5 s depois da
última fala da parte 1. Os níveis de áudio das duas partes ficaram iguais.

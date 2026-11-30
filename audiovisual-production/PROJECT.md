# Spectra: produção audiovisual

## 1. Briefing criativo (Diretor Criativo)

| Item | Definição |
|---|---|
| **Projeto** | Spectra: verificador de links suspeitos (proteção ao consumidor) |
| **Categoria** | Demonstração de software + apresentação acadêmica |
| **Objetivo** | Explicar em ~2 minutos o que o Spectra é, como ele analisa um link e por que a nota é confiável |
| **Público** | Plateia de ~60 pessoas (banca, colegas, leigos em segurança) |
| **Mensagem principal** | *"Cole o link. Antes do clique, o Spectra mostra o risco e explica por quê."* |
| **Tom** | Sério, claro, confiante. Sem sensacionalismo |
| **Formato** | 1920×1080, 16:9, 30 fps, MP4 (H.264 + AAC), ~2 min |

### Diferenciais reais (verificados no código e no site publicado)

1. Análise em 5 camadas: sintaxe, certificado TLS, reputação (VirusTotal e PhishTank), registro/DNS e visita controlada.
2. Visita controlada: abre o link como navegador anônimo, segue redirecionamentos e lê cookies, cabeçalhos e formulários, sem executar nada.
3. Nota auditável: soma de pesos fixos (6/16/30/55), limitada a 100. Um sinal crítico leva a nota a no mínimo 80.
4. Laudo em português simples + copiloto.
5. Login só quando a pessoa pede: a janela de acesso abre apenas nos botões "Entrar" e "Cadastrar-se". Analisar links exige conta.

### O que NÃO será mostrado (veracidade)

- Nada de estatísticas de uso, clientes ou depoimentos (não existem).
- URLhaus e Google Safe Browsing não aparecem como "ativos": no site publicado só o VirusTotal e o PhishTank respondem.
- Nenhuma captura simulada. A página inicial vem direto do site publicado (https://spectra-jo6j.onrender.com). O painel exige conta, e não criamos conta nem digitamos senha no site publicado: por isso ele roda localmente (mesmo commit publicado) com uma conta de teste local, e cada análise é repassada à API do site publicado. Os laudos mostrados são, portanto, respostas reais da produção.

## 2. Direção de arte

- **Base:** a identidade do próprio site. Fundo `#070B14`, linhas `#1C2638`, texto `#E7EEF0` / `#9FB0C8`, primária teal `#118E94` / `#3FB6BB`, perigo `#FF4438` e a escala de níveis do site (seguro `#0FA05C`, baixo `#3986E4`).
- **Tipografia:** Hanken Grotesk (títulos, 800) e JetBrains Mono (rótulos técnicos), as mesmas fontes do site, carregadas pelo Google Fonts.
- **Linguagem visual:** grade fina de fundo (eco do site), molduras retas sem arredondamento, rótulos em mono com letter-spacing.
- **Movimento:** entradas por mola suave (spring), zoom/pan lento nas capturas, transições por fade/deslize curtos (≤ 15 quadros). Sem partículas nem brilhos exagerados: o produto é o protagonista.

## 3. Roteiro e storyboard

| # | Cena | Tempo | Objetivo | Conteúdo / texto na tela | Captura | Movimento |
|---|---|---|---|---|---|---|
| 1 | Abertura | 0:00–0:06 | Impacto | Logo Spectra + "Descubra o golpe antes do clique." | logo SVG do repositório | Logo surge com escala; frase entra letra a letra |
| 2 | Problema | 0:06–0:17 | Contexto | 3 mensagens típicas de golpe (pacote retido, cadastro, prêmio) + "Um clique basta." | — (cartões desenhados, textos genéricos) | Cartões caem em sequência |
| 3 | Solução | 0:17–0:27 | Apresentar | Página inicial real + "Cole o link. Receba um laudo." | `inicio-hero.png` | Zoom lento na captura |
| 4 | Demonstração | 0:27–0:44 | Mostrar funcionando | Gravação real: link montado do Itaú colado no Verificar → "Risco crítico", 100/100 | `demo-itau.webm` | Vídeo real dentro de moldura de navegador |
| 5 | Como funciona | 0:47–1:07 | Explicar | 5 camadas: Sintaxe · Certificado TLS · Reputação · Registro e DNS · Visita controlada (1 frase cada) | — (diagrama) | Camadas acendem em sequência |
| 6 | Nota explicável | 1:07–1:22 | Credibilidade | Soma real dos sinais do link do Itaú: 30+30+30+30+16 = 136 → limitada a 100 · tabela de pesos | `itau-sinais.png` | Contador animado |
| 7 | Visita controlada | 1:22–1:37 | Diferencial | Painéis reais de cookies, cabeçalhos e página (GitHub) + "nada é executado" | `github-visita.png` | Pan sobre os 3 painéis |
| 8 | Não acusa à toa | 1:37–1:47 | Confiança | GitHub login = 0/100 vs. página de teste WICAR = 100/100 | `github-veredito.png`, `wicar-veredito.png` | Lado a lado |
| 9 | Honestidade | 1:47–1:55 | Limites | "Sem sinais ≠ seguro" · "Nada é executado no seu aparelho" | — | Texto |
| 10 | Encerramento | 1:52–2:00 | Chamada | Logo + spectra-jo6j.onrender.com + "Crie sua conta e analise o próximo link antes de clicar" | logo | Fade final |

**Áudio:** trilha instrumental gerada por código (pad ambiente em lá menor, 76 bpm, sem direitos de terceiros), com fade-in e fade-out. **Sem locução:** a única voz pt-BR disponível no Windows (Microsoft Maria, SAPI) soa robótica e prejudicaria a narrativa; a explicação vai em texto animado legível, como a especificação permite.

## 4. Lista de capturas (Engenheiro Audiovisual)

Edge (Playwright), 1920×1080, tema escuro padrão. Página inicial do site publicado; painel local logado com análises da API publicada:

- `inicio-hero.png`: hero da página inicial
- `demo-itau.webm`: gravação colando `http://itau-atualizacao.top@203.0.113.7/login/senha/atualizar-cpf.exe` e periciando
- `itau-veredito.png`, `itau-sinais.png`, `itau-checklist.png`
- `github-veredito.png`, `github-visita.png`, `github-cadeia.png`
- `wicar-veredito.png`

Ver `README.md` para executar, capturar e renderizar de novo.

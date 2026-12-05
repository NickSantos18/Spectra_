# Vídeo de apresentação do Spectra

Vídeo de ~2 minutos (1920×1080, 30 fps, MP4 H.264 + AAC) que apresenta o Spectra com **capturas reais** do site publicado. O planejamento criativo (briefing, roteiro, storyboard e direção de arte) está em [PROJECT.md](PROJECT.md).

O arquivo final fica em `output/spectra-apresentacao.mp4` (fora do git por ser binário pesado).

## Ferramentas

| Ferramenta | Uso |
|---|---|
| **Playwright** (`playwright-core` + Microsoft Edge instalado) | Captura a página inicial publicada e o painel logado (local, com as análises repassadas à API publicada), grava a demonstração e tira as capturas |
| **Remotion 4** (React + TypeScript) | Monta as 10 cenas, animações, transições e a trilha, e renderiza o MP4 |
| **FFmpeg** (embutido no Remotion) | Codificação H.264/AAC, ffprobe e extração de quadros para revisão |
| **Node** (script `musica.mjs`) | Gera a trilha instrumental por síntese, sem direitos de terceiros |

## Como refazer tudo

Requer Node 20+. Neste computador ele está em `C:\Users\ferna\ferramentas\node-v26.13.1-win-x64` (versão portátil, sem instalador).

```powershell
cd audiovisual-production
npm install
# em outro terminal, na raiz do repositório: python -m uvicorn spectra_link_guard.web.app:app --port 8011
npm run capturar            # capturas reais (≈ 2 min; respeita a cota do VirusTotal)
npm run musica              # gera public/audio/trilha.wav
npm run renderizar          # gera output/spectra-apresentacao.mp4
npm run quadros             # confere especificações e extrai quadros para revisão
```

- `node scripts/capture/capturar.mjs github demo` refaz só partes (`inicio`, `demo`, `itau`, `github`, `wicar`, `real`).
- `npm run estudio` abre o Remotion Studio para editar cenas com pré-visualização.
- Durações das cenas, cores e textos fixos ficam centralizados em `src/config.mjs`.

## Estrutura

```
audiovisual-production/
├── public/
│   ├── captures/   capturas reais (PNG) e a gravação da demonstração (WebM)
│   ├── assets/     logo do Spectra (copiado de frontend/static)
│   └── audio/      trilha.wav gerada por síntese
├── src/
│   ├── config.mjs          durações, cores, site
│   ├── components/base.tsx fundo, rótulos, títulos, moldura de navegador, animações
│   ├── scenes/             uma cena por arquivo (10 cenas)
│   ├── compositions/       composição completa (sequência + áudio)
│   ├── Root.tsx · index.ts registro da composição
├── scripts/
│   ├── capture/capturar.mjs
│   ├── render/musica.mjs
│   └── validation/quadros.mjs
└── output/                 vídeo final e quadros de revisão (ignorado pelo git)
```

## Decisões e limitações

- **Navegador de renderização:** o download automático do Remotion travou neste computador. O `chrome-headless-shell` foi baixado à mão (mesmo arquivo, de remotion.media) para `C:/Users/ferna/ferramentas/headless`, e o script `renderizar` aponta para ele com `--browser-executable`.
- **Painel capturado localmente:** analisar exige conta, e não criamos conta nem digitamos senha no site publicado. O painel roda localmente (mesmo código publicado) com uma conta de teste descartável, e cada análise é repassada à API do site publicado. Os laudos são respostas reais da produção.

- **Sem locução.** A única voz em português instalada no Windows (Microsoft Maria, SAPI) soa robótica. A explicação vai em texto animado legível, sobre a trilha instrumental.
- **Links da demonstração:** o link montado do Itaú (`203.0.113.7` é um IP reservado para documentação), a página de teste de segurança WICAR e o GitHub como site legítimo. Golpes reais são derrubados em poucas horas, por isso não sustentam uma gravação reproduzível.
- **As notas mostradas são as que o site publicado deu na captura.** Se refizer a captura outro dia, notas que dependem do VirusTotal podem mudar. A cena "Nota" lista os 5 sinais do link montado, que não dependem de nenhuma fonte externa.
- O aplicativo **não foi alterado para o vídeo**. As duas correções feitas no laudo durante a produção (alerta de "pede senha" e o texto do card de motores) foram bugs reais, encontrados ao revisar as capturas e publicados no site.

## Reels de cibersegurança para o blog

Três vídeos verticais (1080x1920, cerca de 40 s cada) para o blog do Spectra,
no formato de reels: mascote em blocos 3D (o Spec, feito só com CSS 3D), cartão
da cena no alto, narração com voz neural em português e legenda palavra por
palavra com as palavras-chave em amarelo. Personagens, cenas e roteiros são
originais.

| Composição | Tema |
| --- | --- |
| `reel-01-link-falso` | 5 sinais de que um link é golpe |
| `reel-02-phishing-smishing-vishing` | Phishing, smishing e vishing: não é a mesma coisa |
| `reel-03-o-que-acontece-no-clique` | O que acontece quando você clica num link de golpe |

Como refazer:

```bash
pip install edge-tts
python scripts/render/vozes.py      # narração + tempo de cada palavra (public/reels/<id>/)
npx remotion render src/index.ts reel-01-link-falso output/reel-01-link-falso.mp4 --codec=h264 --audio-codec=aac --crf=23
```

- **Roteiros e textos dos posts:** `reels/roteiros.json` (cada fala tem voz, texto,
  destaques da legenda, título e o tipo de cartão da cena).
- **Código:** `src/reels/` (`Reel.tsx` monta o vídeo, `Cenas.tsx` tem os cartões,
  `Voxel.tsx` os personagens, `dados.ts` a linha do tempo).
- **Voz:** `pt-BR-AntonioNeural` (narrador) e `pt-BR-FranciscaNeural` (mascote),
  pelas vozes neurais da Microsoft. O texto dos roteiros vai para esse serviço,
  então não coloque dados pessoais neles.
- **Publicar:** Admin → Blog e avisos → Post do blog, com o MP4 como capa (limite de 40 MB).

## Vídeo 2: Além do laudo (a plataforma)

Segundo vídeo (2min37s, 1920×1080, 30 fps, MP4 H.264 + AAC), com **tudo o que vem
depois do laudo**: Blog, Aprender, Explorar, Publicar, Conversas, os cinco Desafios,
o Spec, Histórico e Visão geral, Perfil e acessibilidade, Administração e os créditos
da equipe. Planejamento (briefing, roteiro, storyboard): [PROJECT-plataforma.md](PROJECT-plataforma.md).
Saída: `output/spectra-alem-do-laudo.mp4` (77 MB) e uma cópia leve em 720p para mandar
por mensagem, `output/spectra-alem-do-laudo-leve.mp4` (14 MB).

| Ferramenta | Uso |
|---|---|
| **Playwright** + Edge | Semeia a demonstração pela API do site e grava as interações reais (`scripts/capture/*-plataforma.mjs`) |
| **edge-tts** (Python) | Narração com voz neural e o tempo de cada palavra (`scripts/render/vozes-plataforma.py`) |
| **Remotion 4** | Planos cortados no tempo da narração, zoom e pan nas capturas, legenda com a palavra falada em destaque (`src/plataforma/`) |
| **Node** | Trilha própria por síntese, com volume que baixa sob a voz (`scripts/render/musica-plataforma.mjs`) |

### Como refazer

```powershell
# 1. servidor de demonstração, isolado (porta 8012, banco dados/video.db)
#    no app: launch "spectra-video"; ou na raiz do repositório:
$env:SPECTRA_BD="dados/video.db"; .venv\Scripts\python.exe -m uvicorn spectra_link_guard.web.app:app --port 8012
# 2. em audiovisual-production/
npm run semear-plataforma        # contas fictícias, posts, blog com os reels, conversas e 8 análises reais
npm run capturar-plataforma      # grava as 15 interações (≈ 10 min); "node ... blog spec" refaz só partes
npm run vozes-plataforma         # narração (public/plataforma/voz) + tempos.json
npm run musica-plataforma        # public/plataforma/trilha.wav
npm run renderizar-plataforma    # output/spectra-alem-do-laudo.mp4
npm run quadros-plataforma       # especificações, volume e quadros de cada cena para revisão
# cópia leve (720p), com o ffmpeg que vem no Remotion:
& "node_modules\@remotion\compositor-win32-x64-msvc\ffmpeg.exe" -i output\spectra-alem-do-laudo.mp4 -vf scale=1280:720 -c:v libx264 -preset slow -crf 24 -movflags +faststart -c:a aac -b:a 128k output\spectra-alem-do-laudo-leve.mp4
```

As capturas (`public/captures/plataforma/*.webm`, 224 MB) e a trilha `.wav` ficam fora do
git: são refeitas pelos comandos acima. A narração (`public/plataforma/voz`) fica no git,
porque depende de um serviço online.

### Decisões e limitações

- **Dados de demonstração:** sete contas fictícias (nomes inventados, e-mails
  `@exemplo.com.br`, senhas aleatórias nunca impressas), num banco local isolado
  (`dados/video.db`). O banco de produção não é tocado. As análises do histórico são
  reais, feitas pelo servidor local com o código publicado.
- **Spec:** a pergunta ao copiloto é repassada ao assistente do site publicado (rota
  pública, sem cookie), então a resposta é real. Na gravação, ela levou ~40 s para chegar
  (o Render estava acordando) e a espera do script estourou. O momento em que a resposta
  aparece (57,8 s) foi medido pela diferença entre quadros e corrigido em `marcas.json`;
  o corte vai direto da pergunta para a resposta.
- **Cursor desenhado:** o navegador headless não mostra o cursor. Um cursor e um anel de
  clique são injetados só no navegador da captura (`addInitScript`), para quem assiste ver
  onde se clica. O site não é alterado.
- **Bug encontrado e corrigido no site:** o filtro "Todos os vereditos" do Histórico não
  abria quando se clicava no texto do botão (o rótulo era redesenhado ao abrir e o clique
  contava como "fora"). Corrigido em `frontend/static/historico.js` e publicado.
- **A câmera do site não é filmada** (o navegador da captura não tem câmera): o botão
  aparece em destaque enquanto a narração cita o recurso.
- **Créditos:** nomes e papéis da equipe em `src/plataforma/cenas-texto.tsx` (`EQUIPE`).

## Vídeo 1 ajustado (narrado) e o vídeo completo

O vídeo 1 foi refeito no padrão do vídeo 2: narração com a mesma voz, legenda palavra a
palavra, telas do site atual com zoom no que a narração cita e transições sem quadros
vazios. Diagnóstico, roteiro e revisão: [PROJECT-laudo.md](PROJECT-laudo.md).

| Saída | Composição | Duração |
|---|---|---|
| `output/spectra-apresentacao-narrada.mp4` | `Laudo` | 2min13s (termina com o fecho e os créditos) |
| `output/spectra-completo.mp4` | `Completo` | 4min35s (o laudo e, emendada, a plataforma) |

Cada um tem uma cópia leve em 720p para mandar por mensagem (`…-leve.mp4`, com o mesmo
comando de ffmpeg do vídeo 2). O vídeo 1 original (`output/spectra-apresentacao.mp4`,
composição `Spectra`) continua no projeto, sem alteração.

### Como refazer

```powershell
# servidor de demonstração (porta 8012, dados/video.db), como no vídeo 2; em audiovisual-production/:
npm run capturar-laudo        # página inicial publicada + 3 laudos reais da produção (≈ 3 min)
npm run vozes-laudo           # narração (public/laudo/voz) + tempos.json
npm run musica-laudo          # public/laudo/trilha.wav (lá menor, 84 bpm)
npm run renderizar-laudo      # output/spectra-apresentacao-narrada.mp4
npm run renderizar-completo   # output/spectra-completo.mp4
npm run quadros-laudo         # revisão técnica (também: quadros-completo)
```

- As peças comuns das gravações (cursor, movimentos, gravador) ficam em
  `scripts/capture/gravacao.mjs`, usado pelos dois scripts de captura.
- Linha do tempo, legenda e volume da trilha de qualquer vídeo narrado: `src/plataforma/criar-dados.ts`.
- `vozes-plataforma.py` e `musica-plataforma.mjs` recebem o nome do vídeo (`laudo`); sem
  argumento, continuam gerando o vídeo 2.

### Decisões e limitações

- **Laudos reais da produção:** o Verificar roda no servidor local (conta fictícia) e cada
  análise é repassada ao site publicado, sem cookie e sem conta; a produção não guarda
  essas análises. As notas podem mudar se a captura for refeita outro dia (o VirusTotal
  muda), por isso a data da captura está em `PROJECT-laudo.md`.
- **Página inicial:** gravada direto do site publicado, deslogada.
- **Junção:** o fecho do vídeo 1 sai e a abertura do vídeo 2 faz a ponte; cada parte mantém
  a sua trilha (a do laudo sai em fade na emenda). Os créditos aparecem só no final.

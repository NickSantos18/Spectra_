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

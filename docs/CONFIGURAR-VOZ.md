# Voz do Spec (Azure AI Speech)

O Spec, mascote do Spectra, responde no chat da página inicial e no copiloto
do laudo. Cada resposta tem um botão **Ouvir**, que toca a resposta com a
mesma voz dos vídeos do blog: `pt-BR-FranciscaNeural`, do Azure AI Speech
(serviço oficial da Microsoft).

Sem configuração, o botão continua funcionando com a voz do próprio navegador.
No Microsoft Edge, essa já é a Francisca; no Chrome e no celular, outra voz em
português. Pessoas sem conta também ouvem a voz do navegador, porque a voz do
servidor gasta cota e só funciona para quem está logado.

## Custo

O plano gratuito (**F0**) dá **500 mil caracteres por mês** de voz neural. Uma
resposta do chat tem, em média, 300 a 600 caracteres, então são cerca de mil
"Ouvir" por mês sem pagar nada. O servidor:

- corta cada fala em 1.200 caracteres;
- limita cada conta a 25 áudios a cada 5 minutos;
- guarda em memória os últimos 64 áudios gerados, então a mesma resposta não é cobrada duas vezes.

## Passo a passo

1. Crie uma conta em <https://azure.microsoft.com/free>. O cadastro pede cartão
   para confirmar identidade, mas o recurso F0 é gratuito e não cobra.
2. No portal (<https://portal.azure.com>), clique em **Criar um recurso** e
   procure **Speech** (aparece como "Speech service" ou "Serviços de Fala").
3. Preencha:
   - **Grupo de recursos:** crie um novo, por exemplo `spectra`.
   - **Região:** `Brazil South` (ou `East US`).
   - **Nome:** por exemplo `spectra-voz`.
   - **Tipo de preço:** **Free F0**.
4. Clique em **Revisar + criar** e depois em **Criar**. Quando terminar, abra o recurso.
5. No menu do recurso, abra **Chaves e Ponto de Extremidade** (*Keys and Endpoint*).
   Copie a **CHAVE 1** e a **Localização/Região** (por exemplo `brazilsouth`).
6. No Render, em **Environment**, crie:

   | Key | Value |
   |---|---|
   | `SPECTRA_AZURE_SPEECH_KEY` | a CHAVE 1 |
   | `SPECTRA_AZURE_SPEECH_REGION` | a região, em minúsculas e sem espaço (ex.: `brazilsouth`) |

7. Clique em **Save, rebuild, and deploy**.
8. Abra `/api/saude`: deve aparecer `"voz_mascote": true`.

A chave fica só no Render. Não coloque no Git nem mande em chat.

## Privacidade

Só o texto da resposta que a pessoa pediu para ouvir vai para a Microsoft.
Nome, e-mail, IP e o link analisado não vão. Isso está descrito na Política de
Privacidade (`/privacidade`, seção de operadores).

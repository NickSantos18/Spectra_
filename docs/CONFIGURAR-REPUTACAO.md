# Configurar os provedores de reputação do Spectra

O Spectra consulta fontes externas para saber se uma URL já foi denunciada. As integrações são independentes: ative só as que quiser.

| Provedor | O que cobre | Variável de ambiente | Precisa de chave? |
| --- | --- | --- | --- |
| VirusTotal | ~90 motores de antivírus/URL (inclui o próprio Google Safe Browsing) | `SPECTRA_VT_API_KEY` | Sim, gratuita |
| PhishTank | Páginas de phishing confirmadas pela comunidade | `SPECTRA_PHISHTANK_APP_KEY` (opcional) | **Não** — já vem ligado sem chave |
| URLhaus (abuse.ch) | Links que distribuem malware | `SPECTRA_URLHAUS_AUTH_KEY` | Sim, gratuita |
| Google Safe Browsing | Listas do Google | `SPECTRA_GSB_API_KEY` | Sim (Google Cloud) — **opcional**, dispensável com o VirusTotal |

A configuração recomendada para o projeto é **VirusTotal + PhishTank (sem chave) + URLhaus**. Nenhuma delas exige cartão de crédito nem projeto no Google Cloud.

## Obter as credenciais

### VirusTotal (recomendado)

1. Crie uma conta em <https://www.virustotal.com/gui/join-us> e confirme o e-mail.
2. Logado, abra <https://www.virustotal.com/gui/my-apikey>.
3. Copie a **API Key** para `SPECTRA_VT_API_KEY`.

Plano gratuito: 4 consultas por minuto e 500 por dia. Se estourar, o laudo mostra "Cota da API excedida (429)" e a análise segue com as outras fontes. O Spectra só **lê** relatórios existentes (`GET /urls/{id}`) e nunca submete o link para varredura. [Condições da API](https://docs.virustotal.com/docs/api-overview)

### PhishTank (já funciona sem chave)

A consulta `checkurl` do PhishTank aceita pedidos sem `app_key`, só que com limite menor. O Spectra já consulta assim por padrão (`SPECTRA_PHISHTANK_SEM_CHAVE=1`), e o cache de 15 minutos evita repetir consultas.

- Se um dia você tiver uma **Application Key**, coloque em `SPECTRA_PHISHTANK_APP_KEY` para ganhar um limite maior. Em novembro de 2026 o cadastro de contas novas estava fechado.
- Quando o limite estoura, o laudo mostra "Limite de consultas do PhishTank atingido (509)".
- Para desligar o PhishTank, use `SPECTRA_PHISHTANK_SEM_CHAVE=0`.

[Documentação da API](https://www.phishtank.org/api_info.php)

### URLhaus / abuse.ch (recomendado)

1. Acesse <https://auth.abuse.ch/> e entre com uma conta do GitHub, Google, X ou LinkedIn.
2. No painel, gere ou copie a sua **Auth-Key**.
3. Coloque em `SPECTRA_URLHAUS_AUTH_KEY`.

O Spectra consulta só a URL exata (`POST /v1/url/`). A consulta por domínio ficou de fora de propósito: domínios grandes como github.com aparecem no URLhaus por arquivos de terceiros e virariam falso positivo. O uso gratuito é para fins não comerciais. [Documentação da API](https://urlhaus-api.abuse.ch/)

### Google Safe Browsing (opcional)

Só se quiser. Exige projeto no Google Cloud Console com a **Safe Browsing API** habilitada e uma chave restrita a ela em `SPECTRA_GSB_API_KEY`. [Configuração](https://developers.google.com/safe-browsing/v4/get-started)

## Configurar no Render

1. Abra <https://dashboard.render.com>, entre no serviço do **Spectra** e clique em **Environment** no menu da esquerda.
2. Clique em **Add Environment Variable** para cada chave:
   - `SPECTRA_VT_API_KEY` → chave do VirusTotal
   - `SPECTRA_URLHAUS_AUTH_KEY` → Auth-Key do abuse.ch
3. Clique em **Save, rebuild, and deploy** e espere o deploy terminar.

O PhishTank não precisa de variável. Guarde as chaves só no Render: nunca no GitHub, no JavaScript do navegador ou em capturas de tela. [Variáveis de ambiente no Render](https://render.com/docs/configure-environment-variables)

## Confirmar que funcionou

1. Abra <https://spectra-jo6j.onrender.com/api/saude>. Em `provedores`, `true` indica que o servidor carregou a fonte. Se aparecer `false`, confira o nome exato da variável e se o deploy terminou.
2. Analise um link qualquer. O card **Motores de ameaça** passa a mostrar algo como `0/94` (VirusTotal), e o aviso de "verificação limitada" some quando pelo menos uma fonte responde.
3. Se aparecer **erro** na reputação:
   - `401`/`403` → chave errada ou sem permissão;
   - `429` → cota do VirusTotal;
   - `509` → limite do PhishTank.

Links que carregam senha ou token não são enviados a nenhuma fonte externa, para proteger quem está analisando.

Leia o resultado de reputação junto das demais evidências do laudo. Não constar em uma lista não confirma que o endereço é seguro.

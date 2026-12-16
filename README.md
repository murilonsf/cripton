# cript-one 🌐₿

> Mais que notícias, o seu radar cripto.

Portal de notícias do mundo cripto global, com **notícias reais** de vários países traduzidas para o português e **cotações atualizadas a cada minuto**. Tudo 100% gratuito.

## Como funciona

```
 Feeds RSS de sites cripto (EUA, Brasil, Alemanha, França, Japão)
        │  a cada hora, o GitHub Actions roda o fetch_news.py
        ▼
 Tradução automática para PT-BR (API gratuita MyMemory)
        ▼
 news.json salvo no repositório  ──►  o site (GitHub Pages) lê e exibe
```

- **Notícias**: títulos e resumos curtos dos feeds RSS públicos de cada site, sempre com link para a matéria original.
- **Cotações e gráficos**: API pública da [CoinGecko](https://www.coingecko.com/), atualizada a cada minuto no navegador.
- **Câmbio** (dólar, euro, libra, iene, peso argentino e outras em reais): [AwesomeAPI](https://docs.awesomeapi.com.br/api-de-moedas), com reserva na [Frankfurter](https://frankfurter.dev/) (Banco Central Europeu).
- **Medo & Ganância**: [alternative.me](https://alternative.me/crypto/fear-and-greed-index/) · **Halving**: [mempool.space](https://mempool.space/)
- **Calendário**: datas oficiais do Fed (FOMC) e do Copom para 2027, vencimentos de opções e halving calculados automaticamente.
- **Custo**: zero. GitHub Pages e GitHub Actions são gratuitos para repositórios públicos.

## Arquivos

| Arquivo | Para que serve |
|---|---|
| `index.html` | Estrutura da página |
| `style.css` | Visual |
| `app.js` | Página inicial: cotações, gráfico, notícias, busca, alertas, navegação |
| `pages.js` | Páginas Notícias, Mercados, Câmbio, Análises, Calendário e Glossário |
| `data.js` | Países, idiomas, categorias, calendário e glossário |
| `art.js` | Ilustrações próprias por tema (SVG) |
| `logo.svg` | Logo |
| `news.json` | Notícias (gerado automaticamente pelo robô; não edite à mão) |
| `market.json` | Cópia das cotações e gráficos do Bitcoin, salva a cada hora (usada quando a CoinGecko falha) |
| `fetch_news.py` | Robô que busca, traduz e classifica as notícias |
| `.github/workflows/news.yml` | Roda o robô (disparado a cada hora pelo cron-job.org; o agendamento do GitHub é reserva) |

## Configuração (uma vez só)

Site no ar: **https://criptone.com.br**

1. **Envie os arquivos** para a raiz do repositório (Add file → Upload files).
2. **Crie o workflow**: Add file → *Create new file*. No nome, digite exatamente
   `.github/workflows/news.yml` (as barras criam as pastas) e cole o conteúdo do arquivo `news.yml`. Clique em *Commit changes*.
3. **(Recomendado) Cadastre seu e-mail para o tradutor**: Settings → Secrets and variables → Actions → *New repository secret*.
   - Name: `MYMEMORY_EMAIL`
   - Secret: seu e-mail

   Com isso, o limite gratuito de tradução sobe de 5 mil para 50 mil caracteres por dia. O e-mail fica oculto e não aparece no site.
4. **Rode pela primeira vez**: aba **Actions** → *Atualizar notícias* → **Run workflow**. Em 1–2 minutos aparece um commit "Atualiza notícias" e o site já mostra as notícias.

Depois disso, ele roda sozinho a cada hora, disparado por um cronjob externo. O agendamento do próprio GitHub fica como reserva e costuma atrasar ou pular horários.

## Domínio próprio

1. **GitHub**: Settings → Pages → *Custom domain* → digite o domínio (ex.: `seudominio.com`) → **Save**. Isso cria o arquivo `CNAME` no repositório.
2. **Squarespace** (onde ficam os domínios comprados no Google): Domínios → seu domínio → **DNS** → *Custom records*:
   - 4 registros **A**, host `@`: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - 1 registro **CNAME**, host `www`, valor `murilonsf.github.io`
   - Apague registros A/AAAA/CNAME antigos que já estiverem no `@` e no `www` (por exemplo, os do site padrão da Squarespace).
3. Espere a verificação (de minutos a algumas horas) e marque **Enforce HTTPS** em Settings → Pages.
4. O site usa o domínio **criptone.com.br** (arquivo `CNAME` e tags `og:` do `index.html`).

## Redes sociais

Preencha em `data.js` → `site`: os @ em `social` (`instagram`, `tiktok`), um `email` de contato do site e, em `team`, quem faz o cript-one. Tudo aparece na página Sobre, e os ícones das redes também no rodapé.

## Tradução das notícias

O robô usa, nesta ordem:
1. **Microsoft Translator** (recomendado): plano F0 gratuito, 2 milhões de caracteres por mês. Cadastre os segredos `AZURE_TRANSLATOR_KEY` e `AZURE_TRANSLATOR_REGION` em Settings → Secrets and variables → Actions.
2. **MyMemory** (reserva): gratuito, mas com limite diário baixo nos servidores do GitHub. Segredo opcional `MYMEMORY_EMAIL`.

Se algo ficar sem tradução, o próprio site traduz no navegador do visitante (e guarda a tradução).

## Personalizar

- **Limite de tradução por execução**: `TRANSLATE_BUDGET` no `fetch_news.py` (12 mil caracteres com `MYMEMORY_EMAIL`, 3 mil sem).
- **Adicionar ou remover fontes**: edite a lista `FEEDS` no topo do `fetch_news.py`. Se um feed sair do ar, o robô apenas o ignora.
- **Frequência**: edite a linha `cron` no `.github/workflows/news.yml`.
- **Cores**: variáveis no topo do `style.css`.

## Problemas comuns

- **A aba Actions mostra erro de permissão ao salvar**: Settings → Actions → General → *Workflow permissions* → marque **Read and write permissions**.
- **Notícias sem tradução**: a cota diária do tradutor acabou; elas são traduzidas automaticamente nas próximas execuções.
- **Robô parou depois de muito tempo**: o GitHub pausa agendamentos de repositórios públicos sem atividade por 60 dias. Basta ir na aba Actions e reativar.

## Créditos e direitos

- As notícias pertencem aos respectivos sites (Cointelegraph, CoinDesk, Decrypt, Portal do Bitcoin, Livecoins, BTC-ECHO, Journal du Coin, CoinPost). O cript-one mostra apenas título, um trecho curto do RSS e o link para a matéria completa.
- Cotações: CoinGecko · Tradução: MyMemory · Bandeiras: flagcdn.com

As informações do site têm caráter informativo e não constituem recomendação de investimento.  

# cript-on 🌐₿

> Mais que notícias, o seu radar cripto.

Portal de notícias do mundo cripto global: mostra o país de origem de cada notícia, permite alternar entre o texto original e a tradução em português e traz cotações e gráficos em tempo real.

## ✨ Funcionalidades

- **Cotações ao vivo**: Top 10/20/50 criptomoedas pela [API pública da CoinGecko](https://www.coingecko.com/en/api), atualizadas a cada 1 minuto (sem chave de API)
- **Gráfico interativo** de cada moeda (1D, 1S, 1M, 3M, 1A, TUDO), com valor ao passar o mouse
- **Notícias por país** com bandeira e botão **Original ⇄ Traduzido** (geral ou notícia por notícia)
- **Filtro por categoria**: Bitcoin, Ethereum, Altcoins, DeFi, Regulamentação, Mercado
- **Favoritos** e **alertas de preço** salvos no navegador (localStorage)
- **Busca** de moedas e notícias (atalho: tecla `/`)
- Criptomoedas em tendência: mais ativas, maiores altas e maiores baixas
- Layout responsivo (desktop, tablet e celular)
- 100% estático: HTML + CSS + JavaScript puro, sem build e sem dependências

## 📁 Estrutura

```
cripton/
├── index.html        # estrutura da página
├── css/style.css     # visual (tema escuro)
├── js/data.js        # notícias de exemplo, países, categorias, cores
├── js/app.js         # lógica: API, gráfico, busca, alertas etc.
└── assets/logo.svg   # logo / favicon
```

## ▶️ Rodar no seu computador

Abra o `index.html` direto no navegador, **ou** (recomendado) rode um servidor local na pasta do projeto:

```bash
python -m http.server 8000
```

Depois acesse http://localhost:8000

## 🚀 Publicar no GitHub Pages

### Opção A — pelo site do GitHub (sem usar terminal)

1. Entre em https://github.com/new e crie um repositório chamado `cripton` (público).
2. Na página do repositório vazio, clique em **"uploading an existing file"**.
3. Arraste **o conteúdo** da pasta `cripton` (o `index.html` e as pastas `css`, `js`, `assets`, além deste README) e clique em **Commit changes**.
   > O `index.html` precisa ficar na raiz do repositório, não dentro de outra pasta.
4. Vá em **Settings → Pages**.
5. Em **Build and deployment → Source**, escolha **Deploy from a branch**; em **Branch**, selecione `main` e a pasta `/ (root)`. Clique em **Save**.
6. Espere 1–2 minutos e recarregue a página: o link aparece no topo, no formato
   `https://SEU-USUARIO.github.io/cripton/`

### Opção B — pelo terminal (Git)

```bash
cd cripton
git init
git add .
git commit -m "Primeira versão do cript-on"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/cripton.git
git push -u origin main
```

Depois siga os passos 4 a 6 da opção A para ativar o GitHub Pages.

### Atualizar o site depois

Edite os arquivos e envie de novo (upload pelo site ou `git add . && git commit -m "..." && git push`). O GitHub Pages republica sozinho em cerca de 1 minuto.

## 📰 Usando notícias reais

As notícias em `js/data.js` são **de exemplo** (fontes fictícias), só para demonstrar o layout. Para notícias reais você pode:

1. Usar uma API de notícias cripto (ex.: CryptoPanic, CryptoCompare News, NewsAPI). A maioria pede uma chave gratuita.
2. Traduzir os títulos com uma API de tradução (DeepL, Google Translate, LibreTranslate).

⚠️ **Não coloque chaves de API direto no JavaScript de um site público**: qualquer pessoa consegue vê-las. O caminho seguro é um pequeno backend ou função serverless (Cloudflare Workers, Vercel, Netlify Functions) que busca e traduz as notícias e entrega um JSON pronto para o site. Basta que cada notícia siga o mesmo formato dos objetos em `data.js` (`country`, `lang`, `category`, `coin`, `title_pt`, `title_orig`, `summary_pt`, `summary_orig`, `source`, data).

Quando trocar pelos dados reais, remova a etiqueta "Notícias de exemplo" no `index.html`.

## 🔧 Personalizar

- **Cores**: variáveis no topo do `css/style.css` (`--blue`, `--green`, `--bg`…)
- **Intervalo de atualização**: `REFRESH_MS` em `js/app.js`
- **Países e categorias**: `countries` e `categories` em `js/data.js`

## Créditos

- Cotações: [CoinGecko](https://www.coingecko.com/)
- Bandeiras: [flagcdn.com](https://flagcdn.com/)
- Fonte: [Inter](https://rsms.me/inter/) (Google Fonts)

As informações do site têm caráter informativo e não constituem recomendação de investimento.

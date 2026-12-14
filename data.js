/* ==========================================================================
   cript-on — dados de exemplo
   --------------------------------------------------------------------------
   As NOTÍCIAS abaixo são de demonstração (fontes fictícias). Para usar notícias
   reais, troque o array `news` pelos dados de uma API (veja o README).
   As COTAÇÕES vêm ao vivo da API da CoinGecko; `fallbackCoins` só é usado
   se a API estiver fora do ar ou limitar as requisições.
   ========================================================================== */

window.CRIPTON_DATA = {

  /* Países: código (bandeira em flagcdn.com) -> nome e idioma original */
  countries: {
    us: { name: 'EUA',              full: 'Estados Unidos',          lang: 'Inglês' },
    eu: { name: 'União Europeia',   full: 'União Europeia',          lang: 'Inglês' },
    cn: { name: 'China',            full: 'China',                   lang: 'Chinês' },
    sg: { name: 'Singapura',        full: 'Singapura',               lang: 'Inglês' },
    jp: { name: 'Japão',            full: 'Japão',                   lang: 'Japonês' },
    gb: { name: 'Reino Unido',      full: 'Reino Unido',             lang: 'Inglês' },
    kr: { name: 'Coreia do Sul',    full: 'Coreia do Sul',           lang: 'Coreano' },
    ae: { name: 'Emirados Árabes',  full: 'Emirados Árabes Unidos',  lang: 'Inglês' },
    br: { name: 'Brasil',           full: 'Brasil',                  lang: 'Português' },
    de: { name: 'Alemanha',         full: 'Alemanha',                lang: 'Alemão' },
    ca: { name: 'Canadá',           full: 'Canadá',                  lang: 'Inglês' }
  },

  categories: [
    { id: 'todas',          label: 'Todas' },
    { id: 'bitcoin',        label: 'Bitcoin' },
    { id: 'ethereum',       label: 'Ethereum' },
    { id: 'altcoins',       label: 'Altcoins' },
    { id: 'defi',           label: 'DeFi' },
    { id: 'regulamentacao', label: 'Regulamentação' },
    { id: 'mercado',        label: 'Mercado' }
  ],

  /* minutesAgo: há quantos minutos a notícia foi publicada (só para a demo) */
  news: [
    {
      id: 1, featured: true, country: 'us', lang: 'en', category: 'regulamentacao', coin: 'BTC',
      source: 'Global Crypto Wire', minutesAgo: 12,
      title_pt: 'SEC anuncia nova medida sobre ETFs de Bitcoin e agita o mercado',
      title_orig: 'SEC announces new measure on Bitcoin ETFs, shaking up the market',
      summary_pt: 'A SEC (Comissão de Valores Mobiliários dos EUA) anunciou uma nova diretriz que pode facilitar a aprovação de ETFs de Bitcoin no país. O mercado reagiu positivamente nas horas seguintes ao anúncio.',
      summary_orig: 'The U.S. Securities and Exchange Commission (SEC) announced a new guideline that could make it easier to approve Bitcoin ETFs in the country. The market reacted positively in the hours following the announcement.',
      body_pt: 'Segundo o comunicado, a nova diretriz padroniza os critérios de análise dos pedidos, o que deve reduzir o tempo de aprovação. Analistas avaliam que a medida pode atrair mais investidores institucionais para o setor.',
      body_orig: 'According to the statement, the new guideline standardizes the review criteria for filings, which should shorten approval times. Analysts believe the measure could attract more institutional investors to the sector.'
    },
    {
      id: 2, country: 'eu', lang: 'en', category: 'regulamentacao', coin: 'ETH',
      source: 'EuroFinance Daily', minutesAgo: 28,
      title_pt: 'UE avança em nova regulamentação para criptoativos',
      title_orig: 'EU moves forward with new crypto-asset regulation',
      summary_pt: 'O bloco europeu discute ajustes nas regras para exchanges e emissores de tokens, com foco em transparência e proteção ao investidor.',
      summary_orig: 'The European bloc is discussing adjustments to the rules for exchanges and token issuers, focusing on transparency and investor protection.'
    },
    {
      id: 3, country: 'cn', lang: 'zh', category: 'bitcoin', coin: 'BTC',
      source: 'Asia Ledger', minutesAgo: 60,
      title_pt: 'China sinaliza novo posicionamento sobre mineração de Bitcoin',
      title_orig: '中国释放比特币挖矿新立场信号',
      summary_pt: 'Autoridades chinesas indicaram que podem revisar a postura em relação à mineração de criptomoedas em algumas províncias.',
      summary_orig: '中国当局表示，可能会重新审视部分省份对加密货币挖矿的立场。'
    },
    {
      id: 4, country: 'sg', lang: 'en', category: 'mercado', coin: 'SOL',
      source: 'Asia Ledger', minutesAgo: 120,
      title_pt: 'Singapura lança fundo de US$ 100 mi para startups de blockchain',
      title_orig: 'Singapore launches US$100M fund for blockchain startups',
      summary_pt: 'O novo fundo vai apoiar empresas em estágio inicial que desenvolvem infraestrutura e aplicações descentralizadas.',
      summary_orig: 'The new fund will back early-stage companies building infrastructure and decentralized applications.'
    },
    {
      id: 5, country: 'jp', lang: 'ja', category: 'regulamentacao', coin: 'XRP',
      source: 'Tokyo Chain News', minutesAgo: 180,
      title_pt: 'Japão aprova nova lei para stablecoins',
      title_orig: '日本、ステーブルコインに関する新法を可決',
      summary_pt: 'A nova legislação define regras para emissão e custódia de stablecoins e amplia o papel dos bancos no setor.',
      summary_orig: '新法はステーブルコインの発行と保管に関するルールを定め、銀行の役割を拡大する。'
    },
    {
      id: 6, country: 'us', lang: 'en', category: 'bitcoin', coin: 'BTC',
      source: 'Global Crypto Wire', minutesAgo: 210,
      title_pt: 'Bitcoin volta a se aproximar da máxima após anúncio da SEC',
      title_orig: 'Bitcoin nears its high again after SEC announcement',
      summary_pt: 'A maior criptomoeda do mundo ganhou força com o otimismo em torno dos ETFs, com aumento no volume negociado.',
      summary_orig: "The world's largest cryptocurrency gained momentum amid ETF optimism, with trading volume picking up."
    },
    {
      id: 7, country: 'gb', lang: 'en', category: 'regulamentacao', coin: 'ETH',
      source: 'London Markets Review', minutesAgo: 260,
      title_pt: 'Reino Unido debate novas regras para exchanges de criptoativos',
      title_orig: 'UK debates new rules for crypto-asset exchanges',
      summary_pt: 'O regulador britânico abriu consulta pública sobre exigências de capital e segregação de recursos dos clientes.',
      summary_orig: 'The British regulator opened a public consultation on capital requirements and segregation of client funds.'
    },
    {
      id: 8, country: 'kr', lang: 'ko', category: 'altcoins', coin: 'XRP',
      source: 'Seoul Crypto Today', minutesAgo: 320,
      title_pt: 'Coreia do Sul registra recorde de volume em altcoins',
      title_orig: '한국, 알트코인 거래량 사상 최고치 기록',
      summary_pt: 'Corretoras locais reportaram aumento expressivo nas negociações de altcoins, puxado por investidores de varejo.',
      summary_orig: '국내 거래소들은 개인 투자자 주도로 알트코인 거래가 크게 늘었다고 밝혔다.'
    },
    {
      id: 9, country: 'ae', lang: 'en', category: 'defi', coin: 'ETH',
      source: 'Gulf Digital Assets', minutesAgo: 400,
      title_pt: 'Dubai atrai empresas de DeFi com sandbox regulatória',
      title_orig: 'Dubai attracts DeFi firms with regulatory sandbox',
      summary_pt: 'O programa permite que projetos de finanças descentralizadas testem produtos sob supervisão por tempo limitado.',
      summary_orig: 'The program lets decentralized finance projects test products under supervision for a limited time.'
    },
    {
      id: 10, country: 'br', lang: 'pt', category: 'altcoins', coin: 'SOL',
      source: 'Radar Cripto BR', minutesAgo: 480,
      title_pt: 'Corretoras brasileiras registram alta na procura por Solana',
      title_orig: 'Corretoras brasileiras registram alta na procura por Solana',
      summary_pt: 'Plataformas nacionais apontam crescimento no número de novos investidores interessados na rede Solana.',
      summary_orig: 'Plataformas nacionais apontam crescimento no número de novos investidores interessados na rede Solana.'
    },
    {
      id: 11, country: 'de', lang: 'de', category: 'ethereum', coin: 'ETH',
      source: 'Frankfurt Fintech', minutesAgo: 560,
      title_pt: 'Alemanha: bancos ampliam serviços de custódia de Ethereum',
      title_orig: 'Deutschland: Banken erweitern Verwahrdienste für Ethereum',
      summary_pt: 'Instituições financeiras alemãs passam a oferecer custódia de ETH para clientes corporativos.',
      summary_orig: 'Deutsche Finanzinstitute bieten nun die Verwahrung von ETH für Firmenkunden an.'
    },
    {
      id: 12, country: 'us', lang: 'en', category: 'defi', coin: 'ETH',
      source: 'DeFi Pulse Weekly', minutesAgo: 640,
      title_pt: 'Protocolos DeFi batem novo marco de valor total bloqueado',
      title_orig: 'DeFi protocols hit new total value locked milestone',
      summary_pt: 'O valor depositado em protocolos de finanças descentralizadas voltou a crescer, liderado por plataformas de empréstimo.',
      summary_orig: 'The value deposited in decentralized finance protocols is growing again, led by lending platforms.'
    },
    {
      id: 13, country: 'ca', lang: 'en', category: 'ethereum', coin: 'ETH',
      source: 'North Crypto Report', minutesAgo: 720,
      title_pt: 'Canadá: gestoras ampliam oferta de fundos de Ethereum',
      title_orig: 'Canada: asset managers expand Ethereum fund offerings',
      summary_pt: 'Novos produtos listados em bolsa dão exposição ao Ether com taxas menores para o investidor.',
      summary_orig: 'New exchange-listed products offer exposure to Ether with lower fees for investors.'
    }
  ],

  /* Cores de cada moeda (usadas no ícone reserva e nas miniaturas) */
  coinColors: {
    btc: '#f7931a', eth: '#627eea', sol: '#14f195', bnb: '#f3ba2f', xrp: '#94a3b8',
    doge: '#c2a633', ada: '#2a71d0', trx: '#ef0027', avax: '#e84142', link: '#2a5ada',
    dot: '#e6007a', ltc: '#a6a9aa', ton: '#0098ea', shib: '#ffa409', bch: '#8dc351',
    xlm: '#7d8cff', sui: '#4da2ff', hbar: '#8a8a8a', near: '#00c08b', apt: '#5ad5c1'
  },

  /* Moedas que não fazem sentido no ranking (stablecoins, tokens embrulhados etc.) */
  excludeIds: [
    'tether', 'usd-coin', 'dai', 'first-digital-usd', 'ethena-usde', 'usds', 'paypal-usd',
    'true-usd', 'binance-bridged-usdt-bnb-smart-chain', 'staked-ether', 'wrapped-steth',
    'wrapped-bitcoin', 'weth', 'wrapped-eeth', 'coinbase-wrapped-btc', 'tether-gold',
    'pax-gold', 'jito-staked-sol', 'rocket-pool-eth', 'binance-staked-sol', 'susds',
    'ethena-staked-usde', 'blackrock-usd-institutional-digital-liquidity-fund', 'usd1-wlfi',
    'figure-heloc', 'lombard-staked-btc', 'solv-btc', 'kelp-dao-restaked-eth', 'mantle-staked-ether'
  ],

  /* Usado só se a CoinGecko não responder */
  fallbackCoins: [
    { id: 'bitcoin',     symbol: 'btc',  name: 'Bitcoin',   current_price: 64238.12, price_change_percentage_24h: 2.48,  high_24h: 65102.47, low_24h: 62341.26, total_volume: 32.4e9, market_cap: 1.27e12 },
    { id: 'ethereum',    symbol: 'eth',  name: 'Ethereum',  current_price: 3421.75,  price_change_percentage_24h: 1.92,  high_24h: 3480.10,  low_24h: 3350.40,  total_volume: 15.1e9, market_cap: 4.1e11 },
    { id: 'binancecoin', symbol: 'bnb',  name: 'BNB',       current_price: 589.40,   price_change_percentage_24h: 1.34,  high_24h: 596.00,   low_24h: 578.20,   total_volume: 1.8e9,  market_cap: 8.6e10 },
    { id: 'solana',      symbol: 'sol',  name: 'Solana',    current_price: 142.32,   price_change_percentage_24h: 3.21,  high_24h: 145.80,   low_24h: 136.90,   total_volume: 3.2e9,  market_cap: 6.5e10 },
    { id: 'ripple',      symbol: 'xrp',  name: 'XRP',       current_price: 0.52,     price_change_percentage_24h: 0.87,  high_24h: 0.53,     low_24h: 0.51,     total_volume: 1.1e9,  market_cap: 2.9e10 },
    { id: 'dogecoin',    symbol: 'doge', name: 'Dogecoin',  current_price: 0.12,     price_change_percentage_24h: 2.11,  high_24h: 0.124,    low_24h: 0.117,    total_volume: 0.9e9,  market_cap: 1.7e10 },
    { id: 'cardano',     symbol: 'ada',  name: 'Cardano',   current_price: 0.35,     price_change_percentage_24h: 1.56,  high_24h: 0.356,    low_24h: 0.342,    total_volume: 0.4e9,  market_cap: 1.2e10 },
    { id: 'tron',        symbol: 'trx',  name: 'TRON',      current_price: 0.16,     price_change_percentage_24h: 0.73,  high_24h: 0.162,    low_24h: 0.158,    total_volume: 0.5e9,  market_cap: 1.4e10 },
    { id: 'avalanche-2', symbol: 'avax', name: 'Avalanche', current_price: 28.47,    price_change_percentage_24h: 2.38,  high_24h: 29.10,    low_24h: 27.60,    total_volume: 0.6e9,  market_cap: 1.1e10 },
    { id: 'chainlink',   symbol: 'link', name: 'Chainlink', current_price: 14.22,    price_change_percentage_24h: 1.21,  high_24h: 14.50,    low_24h: 13.90,    total_volume: 0.4e9,  market_cap: 8.4e9 },
    { id: 'polkadot',    symbol: 'dot',  name: 'Polkadot',  current_price: 6.12,     price_change_percentage_24h: -1.42, high_24h: 6.30,     low_24h: 6.02,     total_volume: 0.2e9,  market_cap: 8.1e9 },
    { id: 'litecoin',    symbol: 'ltc',  name: 'Litecoin',  current_price: 81.30,    price_change_percentage_24h: -0.64, high_24h: 82.90,    low_24h: 80.10,    total_volume: 0.4e9,  market_cap: 6.1e9 },
    { id: 'toncoin',     symbol: 'ton',  name: 'Toncoin',   current_price: 5.41,     price_change_percentage_24h: -2.05, high_24h: 5.60,     low_24h: 5.33,     total_volume: 0.2e9,  market_cap: 1.3e10 },
    { id: 'shiba-inu',   symbol: 'shib', name: 'Shiba Inu', current_price: 0.0000172, price_change_percentage_24h: 4.12, high_24h: 0.0000175, low_24h: 0.0000163, total_volume: 0.3e9, market_cap: 1.0e10 }
  ]
};

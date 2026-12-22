/* ==========================================================================
   cript-one — dados de exemplo
   --------------------------------------------------------------------------
   As NOTÍCIAS reais ficam em news.json, gerado automaticamente pelo robô
   fetch_news.py (GitHub Actions) a cada hora.
   As COTAÇÕES vêm ao vivo da API da CoinGecko; se ela falhar, o site mostra
   a última cotação real salva no navegador, com a hora.
   ========================================================================== */

window.CRIPTON_DATA = {

  /* ---------- Configuração do site ---------- */
  site: {
    name: 'cript-one',
    repo: 'murilonsf/cripton',      // repositório do GitHub (de onde vem o news.json)
    branch: 'main',
    // Redes sociais: preencha com o @ (sem o @) e os ícones aparecem no rodapé
    social: { instagram: 'criptone.oficial', tiktok: 'Criptone39' },
    email: '',                      // e-mail de contato público (use um só do site, não o pessoal)
    team: ''                        // quem faz o site; preenchido, aparece na página Sobre
  },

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
    ca: { name: 'Canadá',           full: 'Canadá',                  lang: 'Inglês' },
    fr: { name: 'França',           full: 'França',                  lang: 'Francês' }
  },

  /* Idioma original de cada notícia */
  languages: { en: 'Inglês', pt: 'Português', de: 'Alemão', fr: 'Francês', ja: 'Japonês', es: 'Espanhol', ko: 'Coreano', zh: 'Chinês', it: 'Italiano' },

  categories: [
    { id: 'todas',          label: 'Todas' },
    { id: 'bitcoin',        label: 'Bitcoin' },
    { id: 'ethereum',       label: 'Ethereum' },
    { id: 'altcoins',       label: 'Altcoins' },
    { id: 'defi',           label: 'DeFi' },
    { id: 'regulamentacao', label: 'Regulamentação' },
    { id: 'mercado',        label: 'Mercado' }
  ],

  /* ---------- CÂMBIO: moedas exibidas em relação ao real ---------- */
  currencies: [
    { code: 'USD', name: 'Dólar americano',   flag: 'us', symbol: 'US$' },
    { code: 'EUR', name: 'Euro',              flag: 'eu', symbol: '€' },
    { code: 'GBP', name: 'Libra esterlina',   flag: 'gb', symbol: '£' },
    { code: 'JPY', name: 'Iene japonês',      flag: 'jp', symbol: '¥' },
    { code: 'CHF', name: 'Franco suíço',      flag: 'ch', symbol: 'CHF' },
    { code: 'CAD', name: 'Dólar canadense',   flag: 'ca', symbol: 'C$' },
    { code: 'AUD', name: 'Dólar australiano', flag: 'au', symbol: 'A$' },
    { code: 'CNY', name: 'Yuan chinês',       flag: 'cn', symbol: '¥' },
    { code: 'ARS', name: 'Peso argentino',    flag: 'ar', symbol: '$' },
    { code: 'MXN', name: 'Peso mexicano',     flag: 'mx', symbol: '$' },
    { code: 'CLP', name: 'Peso chileno',      flag: 'cl', symbol: '$' }
  ],

  /* ---------- CALENDÁRIO: datas oficiais (2º dia = dia da decisão) ---------- */
  calendar: {
    fomc: {
      source: 'https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm',
      // calendário revisado pelo Fed em 12/11/2026; out/2027 é só de estratégia (sem decisão)
      meetings: [
        ['2027-01-26', '2027-01-27'], ['2027-03-16', '2027-03-17'], ['2027-04-27', '2027-04-28'],
        ['2027-06-08', '2027-06-09'], ['2027-07-27', '2027-07-28'], ['2027-09-14', '2027-09-15'],
        ['2027-10-26', '2027-10-27', 'strategy'], ['2027-11-16', '2027-11-17'], ['2028-01-25', '2028-01-26']
      ]
    },
    copom: {
      source: 'https://www.bcb.gov.br/controleinflacao/copom',
      meetings: [
        ['2027-01-26', '2027-01-27'], ['2027-03-16', '2027-03-17'], ['2027-04-27', '2027-04-28'],
        ['2027-06-15', '2027-06-16'], ['2027-08-03', '2027-08-04'], ['2027-09-21', '2027-09-22'],
        ['2027-10-26', '2027-10-27'], ['2027-12-07', '2027-12-08']
      ]
    }
  },

  /* ---------- GLOSSÁRIO ---------- */
  glossary: [
    ['Airdrop', 'Distribuição gratuita de tokens para carteiras, geralmente para divulgar um projeto ou recompensar usuários antigos.'],
    ['Altcoin', 'Qualquer criptomoeda que não seja o Bitcoin, como Ethereum, Solana ou XRP.'],
    ['ATH (All-Time High)', 'A máxima histórica de preço de um ativo.'],
    ['Baleia (whale)', 'Pessoa ou instituição que possui uma quantidade muito grande de uma criptomoeda e pode mexer no preço com suas operações.'],
    ['Bear market', 'Período prolongado de queda nos preços e pessimismo no mercado.'],
    ['Blockchain', 'Registro público e distribuído de transações, organizado em blocos encadeados, que não pode ser alterado depois de confirmado.'],
    ['Bull market', 'Período prolongado de alta nos preços e otimismo no mercado.'],
    ['Capitalização de mercado', 'Preço da moeda multiplicado pela quantidade em circulação. Indica o "tamanho" de um projeto.'],
    ['Carteira (wallet)', 'Aplicativo ou dispositivo que guarda as chaves que dão acesso às suas criptomoedas.'],
    ['Chave privada', 'Senha secreta que prova a posse das moedas de uma carteira. Quem tem a chave controla os fundos.'],
    ['Cold wallet', 'Carteira mantida fora da internet (por exemplo, um dispositivo físico), mais protegida contra ataques.'],
    ['DeFi', 'Finanças descentralizadas: empréstimos, trocas e rendimentos feitos por contratos inteligentes, sem banco intermediário.'],
    ['DEX', 'Corretora descentralizada, onde as trocas acontecem diretamente entre carteiras por meio de contratos inteligentes.'],
    ['Dominância', 'Fatia que uma criptomoeda representa no valor total do mercado cripto. A do Bitcoin é a mais acompanhada.'],
    ['Computação quântica', 'Tipo de computação que, no futuro, pode quebrar parte da criptografia atual. Por isso várias redes já estudam assinaturas “pós-quânticas”.'],
    ['Criptografia', 'Técnicas matemáticas que protegem informações. Nas criptomoedas, garantem que só o dono da chave consiga mover os fundos.'],
    ['CVM', 'Comissão de Valores Mobiliários: órgão que regula o mercado de investimentos no Brasil.'],
    ['ETF', 'Fundo negociado em bolsa. ETFs de Bitcoin permitem investir no preço da moeda pela bolsa tradicional.'],
    ['Exchange', 'Corretora onde se compram e vendem criptomoedas.'],
    ['Gas', 'Taxa paga para executar transações e contratos na rede Ethereum e em outras redes semelhantes.'],
    ['Halving', 'Evento a cada 210 mil blocos (cerca de 4 anos) que corta pela metade a recompensa dos mineradores de Bitcoin.'],
    ['Hash rate', 'Poder computacional total usado para minerar e proteger uma rede de prova de trabalho, como o Bitcoin.'],
    ['HODL', 'Gíria para manter as criptomoedas a longo prazo, sem vender nas oscilações.'],
    ['KYC', 'Do inglês "conheça seu cliente": verificação de identidade exigida por corretoras reguladas.'],
    ['Layer 2', 'Rede construída sobre outra blockchain (como Ethereum) para deixar as transações mais rápidas e baratas.'],
    ['Liquidez', 'Facilidade de comprar ou vender um ativo sem mexer muito no preço.'],
    ['Memecoin', 'Criptomoeda inspirada em memes ou piadas da internet, normalmente muito volátil.'],
    ['MiCA', 'Conjunto de regras da União Europeia para criptoativos. Empresas precisam de licença para atender clientes no bloco.'],
    ['Mineração', 'Processo em que computadores validam transações e criam novos blocos, recebendo moedas como recompensa.'],
    ['NFT', 'Token não fungível: um certificado digital único registrado na blockchain, usado para arte, itens de jogos etc.'],
    ['Proof of Stake', 'Mecanismo em que validadores travam moedas como garantia para confirmar blocos. Usado pelo Ethereum.'],
    ['Proof of Work', 'Mecanismo em que mineradores gastam poder computacional para confirmar blocos. Usado pelo Bitcoin.'],
    ['Satoshi', 'A menor fração do Bitcoin: 0,00000001 BTC.'],
    ['SEC', 'Órgão que regula o mercado de ações e investimentos nos Estados Unidos, parecido com a CVM no Brasil.'],
    ['Seed phrase', 'Sequência de 12 ou 24 palavras que recupera uma carteira. Nunca deve ser compartilhada.'],
    ['Smart contract', 'Programa que roda na blockchain e executa regras automaticamente quando as condições são cumpridas.'],
    ['Stablecoin', 'Criptomoeda atrelada a um ativo estável, como o dólar (ex.: USDT, USDC).'],
    ['Staking', 'Travar moedas para ajudar a validar uma rede de prova de participação e receber recompensas.'],
    ['Token', 'Ativo digital criado sobre uma blockchain já existente.'],
    ['Tokenização', 'Representar um bem, como uma ação ou um título, por um token registrado em blockchain.'],
    ['Volatilidade', 'Intensidade das variações de preço. Criptomoedas costumam ser muito mais voláteis que ações.'],
    ['Volume', 'Valor total negociado de um ativo em um período, normalmente nas últimas 24 horas.']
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
  ]
};

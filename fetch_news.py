#!/usr/bin/env python3
"""
cript-one — robô de notícias
----------------------------
Lê feeds RSS de sites de notícias cripto de vários países, traduz títulos e
resumos para o português (API gratuita MyMemory) e grava tudo em news.json.

Roda sozinho no GitHub Actions (veja .github/workflows/news.yml), mas também
pode ser executado no seu computador:

    pip install feedparser requests
    python fetch_news.py
"""
import hashlib
import html
import json
import os
import re
import sys
import time
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
from pathlib import Path

import feedparser
import requests

# --------------------------------------------------------------------------
# Fontes. Para adicionar outra, copie uma linha e troque os dados.
# country = código do país (bandeira); lang = idioma original do feed.
# Se um feed sair do ar, o robô apenas o ignora e segue com os outros.
# --------------------------------------------------------------------------
FEEDS = [
    {"source": "Cointelegraph",        "country": "us", "lang": "en", "url": "https://cointelegraph.com/rss"},
    {"source": "CoinDesk",             "country": "us", "lang": "en", "url": "https://feeds.feedburner.com/CoinDesk"},
    {"source": "Decrypt",              "country": "us", "lang": "en", "url": "https://decrypt.co/feed"},
    {"source": "Portal do Bitcoin",    "country": "br", "lang": "pt", "url": "https://portaldobitcoin.uol.com.br/feed/"},
    {"source": "Livecoins",            "country": "br", "lang": "pt", "url": "https://livecoins.com.br/feed/"},
    {"source": "BTC-ECHO",             "country": "de", "lang": "de", "url": "https://www.btc-echo.de/feed/"},
    {"source": "Journal du Coin",      "country": "fr", "lang": "fr", "url": "https://journalducoin.com/feed/"},
    {"source": "CoinPost",             "country": "jp", "lang": "ja", "url": "https://coinpost.jp/?feed=rss2"},
]

OUTPUT = Path(__file__).with_name("news.json")
DAYS = Path(__file__).with_name("days.json")     # notícias de cada dia (últimos 4), base do "Resumo de ontem"
RECAP = Path(__file__).with_name("recap.json")   # "Resumo de ontem", escrito por IA uma vez por dia
SP = ZoneInfo("America/Sao_Paulo")
MARKET = Path(__file__).with_name("market.json")   # cópia das cotações, usada quando a CoinGecko falha no navegador
MAX_ITEMS = 60            # notícias guardadas no news.json
MAX_PER_SOURCE = 14       # evita que uma fonte domine a lista
MAX_AGE_DAYS = 3          # descarta notícias mais velhas que isso
SUMMARY_CHARS = 220       # tamanho máximo do resumo (só um trecho, com link para o original)
LEAD_CHARS = 420          # trecho de abertura mostrado na página da notícia (nunca a matéria inteira)
LEAD_BUDGET = 1500        # caracteres de aberturas traduzidos por execução
# Explicação curta por IA ("Entenda a notícia"). Gratuito no Groq (sem cartão) ou no Gemini.
GROQ_KEY = os.environ.get("GROQ_API_KEY", "").strip()
GEMINI_KEY = os.environ.get("GEMINI_API_KEY", "").strip()
EXPLAIN_PER_RUN = 12      # notícias explicadas por execução (o plano grátis do Groq aceita 100 pedidos por dia)
EXPLAIN_BATCH = 4         # notícias por pedido
EXPLAIN_MAX_AGE_H = 12    # só explica notícias recentes; as antigas sem texto ficam sem
EXPLAIN_VERSION = 4       # mude quando o pedido à IA mudar: os textos antigos são reescritos
ROUNDUP_RX = re.compile(r"what happened|o que aconteceu|daily (recap|brief)|morning minute|live updates|atualizações em tempo real", re.I)
EMAIL = os.environ.get("MYMEMORY_EMAIL", "").strip()
TRANSLATE_BUDGET = 12000 if EMAIL else 3000  # caracteres por execução (cota grátis: 50 mil/dia com e-mail, 5 mil sem)
# Tradutor da Microsoft (Azure AI Translator, plano F0 gratuito: 2 milhões de caracteres/mês).
# Se as duas variáveis existirem, ele é usado primeiro; o MyMemory vira reserva.
AZURE_KEY = os.environ.get("AZURE_TRANSLATOR_KEY", "").strip()
AZURE_REGION = os.environ.get("AZURE_TRANSLATOR_REGION", "").strip()
UA = "Mozilla/5.0 (compatible; cript-one-news-bot/1.0; +https://github.com/)"

# --------------------------------------------------------------------------
# Classificação automática (categoria e moeda relacionada)
# --------------------------------------------------------------------------
CATEGORY_RULES = [
    ("regulamentacao", r"\b(sec|cvm|regula\w*|regulat\w*|lei|leis|law|laws|bill|legisla\w*|senado|senate|congress\w*|governo|government|"
                       r"banco central|central bank|mica|imposto\w*|taxes|taxation|sanç\w*|sanction\w*|tribunal|court|lawsuit|"
                       r"gesetz\w*|regierung|régulat\w*|loi|gouvernement|autorité)\b|規制|法案|金融庁|当局"),
    ("defi",           r"\b(defi|staking|stake|liquidity|liquidez|dex|tvl|lending|empréstimo\w*|uniswap|aave|yield|rendimento)\b"),
    ("ethereum",       r"\b(ethereum|ether|eth|vitalik)\b|イーサリアム"),
    ("bitcoin",        r"\b(bitcoin|btc|satoshi|halving)\b|ビットコイン"),
    ("altcoins",       r"\b(solana|xrp|ripple|cardano|dogecoin|doge|bnb|avalanche|tron|chainlink|polkadot|toncoin|sui|altcoin\w*|memecoin\w*|shiba)\b"
                       r"|ソラナ|リップル"),
]
COIN_RULES = [  # (símbolo, regex nos nomes em minúsculas, regex do ticker em MAIÚSCULAS)
    ("BTC", r"\bbitcoin\b|ビットコイン", r"\bBTC\b"),
    ("ETH", r"\b(ethereum|ether)\b|イーサリアム", r"\bETH\b"),
    ("SOL", r"\bsolana\b|ソラナ", r"\bSOL\b"),
    ("XRP", r"\b(xrp|ripple)\b|リップル", r"\bXRP\b"),
    ("BNB", r"\bbnb\b", r"\bBNB\b"),
    ("DOGE", r"\bdogecoin\b", r"\bDOGE\b"),
    ("ADA", r"\bcardano\b", r"\bADA\b"),
    ("TRX", r"\btron\b", r"\bTRX\b"),
    ("AVAX", r"\bavalanche\b", r"\bAVAX\b"),
    ("LINK", r"\bchainlink\b", r"\bLINK\b"),
]


def classify(text: str) -> str:
    low = text.lower()
    for cat, rx in CATEGORY_RULES:
        if re.search(rx, low):
            return cat
    return "mercado"


def detect_coin(text: str):
    low = text.lower()
    best, best_pos = None, None
    for sym, name_rx, ticker_rx in COIN_RULES:
        m = re.search(name_rx, low) or re.search(ticker_rx, text)
        if m and (best_pos is None or m.start() < best_pos):
            best, best_pos = sym, m.start()
    return best


# --------------------------------------------------------------------------
# Texto
# --------------------------------------------------------------------------
TAIL_RX = re.compile(
    r"\s*(?:\b(?:The post|O post|Der Beitrag|L[’']article)\b.{0,300}?"
    r"\b(?:appeared first on|apareceu primeiro|erschien zuerst|est apparu en premier)\b.*"
    r"|\b(?:Continue reading|Leia mais|Read more|Weiterlesen)\b\W*|続きを読む\W*)$",
    re.IGNORECASE | re.DOTALL)
SOURCE_RX = re.compile(r"\s*(?:(?:Source|Fonte): BTC-ECHO\b.*|Fonte: .{0,300}?Veja mais notícias\b.*)$", re.DOTALL)


def clean(raw: str, tail: bool = True) -> str:
    text = re.sub(r"<[^>]+>", " ", raw or "")
    text = html.unescape(text)
    text = re.sub(r"\s+", " ", text).strip()
    return SOURCE_RX.sub("", TAIL_RX.sub("", text)).strip() if tail else text


def truncate(text: str, limit: int) -> str:
    if len(text) <= limit:
        return text
    cut = text[:limit]
    space = cut.rfind(" ")
    if space > limit - 50:
        cut = cut[:space]
    return cut.rstrip(" ,.;:-–") + "…"


def opening(entry, summary: str) -> str:
    """Primeiras frases do texto do feed, quando a fonte oferece mais que o resumo."""
    bodies = [clean(c.get("value", "")) for c in entry.get("content") or []]
    bodies.append(clean(entry.get("summary") or ""))
    body = max(bodies, key=len)
    if len(body) < len(summary) + 80:
        return ""
    cut = body[:LEAD_CHARS]
    while len(cut.encode("utf-8")) > 480:      # limite por pedido do tradutor
        cut = cut[:-10]
    if len(cut) == len(body):
        return body
    end = max(cut.rfind(p) for p in (". ", "! ", "? ", "。"))
    return cut[:end + 1] if end > 80 else truncate(cut, len(cut) - 1)


def fit_bytes(text: str, max_bytes: int = 480) -> str:
    """A MyMemory aceita no máximo 500 bytes por pedido."""
    while len(text.encode("utf-8")) > max_bytes:
        text = truncate(text, int(len(text) * 0.85))
    return text


# --------------------------------------------------------------------------
# Tradução (MyMemory — gratuita)
# --------------------------------------------------------------------------
class Translator:
    def __init__(self, budget: int):
        self.budget = budget
        self.blocked = False
        self.used = 0

    def __call__(self, text: str, lang: str):
        if not text or self.blocked:
            return None
        text = fit_bytes(text)
        if self.used + len(text) > self.budget:
            return None
        params = {"q": text, "langpair": f"{lang}|pt-BR"}
        if EMAIL:
            params["de"] = EMAIL
        try:
            r = requests.get("https://api.mymemory.translated.net/get", params=params, timeout=20,
                             headers={"User-Agent": UA})
            data = r.json()
        except Exception as exc:  # rede, JSON inválido…
            print(f"  ! tradução falhou: {type(exc).__name__}")  # exc traz a URL com o e-mail
            return None
        out = (data.get("responseData") or {}).get("translatedText") or ""
        status = str(data.get("responseStatus"))
        if status != "200" or "MYMEMORY WARNING" in out.upper() or "QUERY LENGTH LIMIT" in out.upper():
            print(f"  ! MyMemory recusou ({status}): {out[:120]}")
            if status in ("403", "429") or "MYMEMORY WARNING" in out.upper():
                self.blocked = True  # cota do dia acabou; tenta de novo na próxima execução
            return None
        self.used += len(text)
        time.sleep(0.4)  # gentileza com a API
        return html.unescape(out).strip()


def azure_translate_batch(texts, lang):
    """Traduz uma lista de textos de um idioma para pt-BR numa só chamada. Retorna lista (ou None)."""
    if not (AZURE_KEY and texts):
        return None
    out = []
    for i in range(0, len(texts), 50):  # até 50 textos por pedido
        chunk = texts[i:i + 50]
        try:
            r = requests.post(
                "https://api.cognitive.microsofttranslator.com/translate",
                params={"api-version": "3.0", "from": lang, "to": "pt-br"},
                headers={"Ocp-Apim-Subscription-Key": AZURE_KEY, "Ocp-Apim-Subscription-Region": AZURE_REGION or "global",
                         "Content-Type": "application/json"},
                json=[{"Text": t} for t in chunk], timeout=30)
            if r.status_code != 200:
                print(f"  ! Azure recusou ({r.status_code}): {r.text[:200]}")
                return None
            out.extend(item["translations"][0]["text"] for item in r.json())
        except Exception as exc:
            print(f"  ! Azure falhou: {exc}")
            return None
    return out


# --------------------------------------------------------------------------
# Coleta
# --------------------------------------------------------------------------
def entry_date(entry):
    for key in ("published_parsed", "updated_parsed"):
        t = entry.get(key)
        if t:
            return datetime(*t[:6], tzinfo=timezone.utc)
    return None


def fetch_feed(feed: dict):
    try:
        r = requests.get(feed["url"], timeout=25, headers={"User-Agent": UA, "Accept": "application/rss+xml, application/xml, text/xml, */*"})
        r.raise_for_status()
    except Exception as exc:
        print(f"✗ {feed['source']}: {exc}")
        return []
    parsed = feedparser.parse(r.content)
    items = []
    for e in parsed.entries[:30]:
        title = clean(e.get("title", ""), tail=False)
        link = (e.get("link") or "").strip()
        date = entry_date(e)
        if not title or not link.startswith("http") or not date:
            continue
        summary = truncate(clean(e.get("summary") or e.get("description") or ""), SUMMARY_CHARS)
        if summary.lower().startswith(title.lower()[:40]):
            summary = truncate(summary[len(title):].lstrip(" .:-–"), SUMMARY_CHARS)
        items.append({
            "id": hashlib.sha1(link.encode()).hexdigest()[:12],
            "url": link,
            "source": feed["source"],
            "country": feed["country"],
            "lang": feed["lang"],
            "published": date.isoformat().replace("+00:00", "Z"),
            "title_orig": title,
            "summary_orig": summary,
            "lead_orig": opening(e, summary),
        })
    print(f"✓ {feed['source']}: {len(items)} notícias, {sum(bool(i['lead_orig']) for i in items)} com trecho de abertura")
    return items


def norm_title(t: str) -> str:
    return re.sub(r"[^\w]+", " ", t.lower()).strip()


# --------------------------------------------------------------------------
# Cotações: cópia de hora em hora (market.json)
# --------------------------------------------------------------------------
GECKO = "https://api.coingecko.com/api/v3"
COIN_FIELDS = ("id", "symbol", "name", "image", "current_price", "market_cap", "market_cap_rank", "total_volume", "high_24h", "low_24h",
               "price_change_percentage_24h", "price_change_percentage_1h_in_currency", "price_change_percentage_7d_in_currency")


def get_json(url: str, tries: int = 3):
    for i in range(tries):
        try:
            r = requests.get(url, timeout=20, headers={"User-Agent": UA})
            if r.status_code == 200:
                return r.json()
            print(f"  ! {url.split('/')[2]} respondeu {r.status_code}")
        except Exception as exc:
            print(f"  ! {url.split('/')[2]}: {type(exc).__name__}")
        if i < tries - 1:
            time.sleep(15 * (i + 1))
    return None


def rounded(v: float):
    return float(f"{v:.5g}")


def update_market():
    data = get_json(f"{GECKO}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&sparkline=true"
                    "&price_change_percentage=1h,24h,7d")
    if not data:
        print("Cotações indisponíveis; market.json mantido.")
        return
    try:
        old = json.loads(MARKET.read_text(encoding="utf-8"))
    except Exception:
        old = {}
    now_ms = int(time.time() * 1000)
    coins = []
    for i, c in enumerate(data[:60]):          # arquivo pequeno: ele é salvo no repositório a cada hora
        coin = {k: c.get(k) for k in COIN_FIELDS}
        spark = (c.get("sparkline_in_7d") or {}).get("price") or []
        if i < 8 and spark:
            coin["sparkline_in_7d"] = {"price": [rounded(p) for p in spark]}
        coins.append(coin)
    charts = old.get("charts") or {}
    for days in ("30", "90", "365"):
        time.sleep(4)
        hist = (get_json(f"{GECKO}/coins/bitcoin/market_chart?vs_currency=usd&days={days}", tries=2) or {}).get("prices") or []
        if len(hist) > 1:
            step = max(1, len(hist) // 60)
            pts = hist[::step] + ([hist[-1]] if (len(hist) - 1) % step else [])
            charts[f"bitcoin|{days}"] = {"t": now_ms, "pts": [[int(t), rounded(p)] for t, p in pts]}
    fx = get_json("https://economia.awesomeapi.com.br/json/last/USD-BRL", tries=1)
    try:
        usdbrl = float(fx["USDBRL"]["bid"])
    except Exception:
        alt = get_json("https://api.frankfurter.dev/v1/latest?base=USD&symbols=BRL", tries=1) or {}
        usdbrl = (alt.get("rates") or {}).get("BRL") or old.get("usdbrl")
    time.sleep(4)
    g = (get_json(f"{GECKO}/global", tries=2) or {}).get("data") or {}
    glob = {"total_market_cap": {"usd": (g.get("total_market_cap") or {}).get("usd")},
            "total_volume": {"usd": (g.get("total_volume") or {}).get("usd")},
            "market_cap_percentage": {k: v for k, v in (g.get("market_cap_percentage") or {}).items() if k in ("btc", "eth")},
            "market_cap_change_percentage_24h_usd": g.get("market_cap_change_percentage_24h_usd"),
            "active_cryptocurrencies": g.get("active_cryptocurrencies")} if g else old.get("global")
    MARKET.write_text(json.dumps({"updated_at": now_ms, "usdbrl": usdbrl, "coins": coins, "charts": charts, "global": glob},
                                 ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"market.json salvo: {len(coins)} moedas, {len(charts)} gráficos, dólar {usdbrl}.")


# --------------------------------------------------------------------------
# "Entenda a notícia": mini texto explicativo escrito por IA
# --------------------------------------------------------------------------
EXPLAIN_PROMPT = """Você escreve para o cript-one, um site brasileiro de notícias sobre criptomoedas.
O leitor é alguém curioso que NUNCA investiu e não conhece os termos do mercado. O resumo da notícia costuma ser técnico;
seu trabalho é "traduzir" o assunto para a linguagem do dia a dia, como se explicasse para um amigo.

Para cada notícia, escreva um texto curto que responda:
1. O que aconteceu, em palavras simples (quem fez o quê).
2. Só se o próprio texto disser: por que isso importa. Se o texto não disser, explique melhor o que aconteceu
   e pare aí. Uma frase de "conclusão" inventada é pior do que nenhuma.

Regras de linguagem:
- Português do Brasil, frases curtas e diretas, de 2 a 4 frases, no máximo 75 palavras.
- Evite jargão. Se um termo técnico for indispensável, explique-o na hora, entre vírgulas ou parênteses.
  Exemplos: mainnet = "a versão oficial da rede, com dinheiro de verdade"; staking = "deixar moedas travadas para ajudar
  a rede e ganhar uma recompensa"; vault = "um cofre digital"; stablecoin = "moeda digital que acompanha o valor de uma
  moeda comum" (diga qual só se o texto disser: pode ser o dólar, o iene, o euro...).
- Pode usar uma comparação do cotidiano quando ajudar (cofre, banco, chave de casa).
- Não repita o título e não comece com "A notícia" ou "Esta notícia".

Regras de fidelidade (as mais importantes):
- País: cada notícia traz "pais_da_fonte", o país do site que publicou. O assunto pode ser desse país ou de outro,
  mas NUNCA do Brasil, a menos que o texto fale do Brasil. Mantenha os órgãos, leis, moedas e prazos de lá:
  o fisco alemão é "o fisco da Alemanha", nunca "a Receita Federal"; o Senado americano é "o Senado dos EUA".
  Não use órgãos brasileiros (Receita Federal, CVM, Banco Central do Brasil, STF, Polícia Federal) nem valores em reais
  se o texto não os citar. Quando a regra for de outro país, deixe claro de qual.
- Quem fez o quê: mantenha exatamente quem decidiu, pediu, aprovou, rejeitou ou disse cada coisa. Se o título traz
  duas ações de autores diferentes, cite as duas, cada uma com seu autor.
  Errado: "Um juiz do STF determinou a extração das chaves." Certo: "A Justiça mandou extrair as chaves. Depois,
  o STF rejeitou um pedido da defesa."
- Etapa: mantenha em que ponto as coisas estão. Aprovado não é o mesmo que em vigor; proposta não é lei; "planeja"
  não é "fez". Se algo ainda depende de outra etapa (sanção, votação, prazo), diga isso com palavras simples.
  Palavras como "falta", "aguarda", "ainda precisa", "será", "em breve" mostram que a coisa ainda não vale.
  Errado: "O Congresso aprovou a proibição. A medida impede as apostas." Certo: "O Congresso aprovou a proibição,
  mas ela só passa a valer se o presidente Trump assinar."
- Tradução com erro: "titulo", "resumo" e "abertura" foram traduzidos por máquina. Se eles se contradisserem em um nome,
  número ou empresa, siga "titulo_original" e "resumo_original". Em japonês, 億 = 100 milhões (66億 = 6,6 bilhões).
- Para quem é o conselho ou pedido: "as pessoas devem ter dinheiro em casa" não é "os bancos devem ter reservas".
  Uma carta enviada a várias entidades, incluindo quatro de cripto, não foi enviada só a essas quatro.
- Datas: ligue cada data ao seu próprio evento. Fim da votação, prazo e início da medida são coisas diferentes.
- Dólares digitais são stablecoins, feitas por empresas; não são moedas digitais de bancos centrais.
- Quando "so_titulo" for true, a notícia não tem resumo: escreva só 1 ou 2 frases explicando os termos e quem são
  as partes citadas no título, sem acrescentar nada sobre o que aconteceu além do que o título diz.

Regras de conteúdo:
- Conte só o que o título, o resumo e a abertura dizem, sem mudar o sentido. Na dúvida, fique mais perto do texto.
- Você pode explicar conceitos gerais e bem conhecidos (o que é um computador quântico, um ETF, uma stablecoin;
  computador quântico é um tipo novo de computador, nunca diga "supercomputador"),
  mas não acrescente fatos, nomes, datas, preços, números nem contas que não estejam no texto.
- Não diga o que uma empresa faz se o texto não disser. Não adivinhe planos, motivos ou próximos passos de ninguém.
- Não interprete nem tire conclusões que o texto não tira: nada de "porto seguro", "mostra confiança",
  "pode sinalizar", "pode atrair investidores", "indica que a empresa está buscando", "mostra como o setor"
- Entenda bem quem é o cliente e quem é o produto: "um fundo que tem como alvo emissores de stablecoins" é um fundo
  feito PARA essas empresas guardarem suas reservas, não um fundo que investe nelas e não fale com o leitor sobre o que ele deve fazer.
- Não dê recomendação de investimento, não preveja preços e não diga se algo vai subir ou cair.
- Opiniões e previsões que aparecem na notícia devem ser atribuídas a quem as disse ("segundo analistas...").
- Especulação: se o título é uma pergunta ("X vai fazer Y?") ou fala de rumor, boato ou suposição, NÃO trate como
  fato. Diga com clareza que é uma especulação ou opinião de quem a fez e que não há confirmação.
  Errado: "Adam Back acredita que Satoshi pode movimentar US$ 50 bilhões." Certo: "É só uma especulação: Adam Back
  disse acreditar que Satoshi poderia mover seus bitcoins, mas não há nenhuma confirmação disso."
- Notícia vaga: se não der para entender o que aconteceu sem chutar, devolva "texto": "" para essa notícia.
  É melhor ficar sem explicação do que espalhar uma informação errada.

Exemplo de bom texto, para o título "Stacks antecipa atualização pós-quântica para o primeiro trimestre de 2027":
"A Stacks, uma rede ligada ao Bitcoin, vai lançar uma espécie de cofre digital em que cada saque precisa de duas assinaturas.
Uma delas é feita para resistir a computadores quânticos, máquinas muito potentes que no futuro poderiam quebrar as proteções
atuais. É um jeito de se preparar antes que esse risco exista de verdade."

Tradução: quando "traduzir" for true, a notícia ainda não tem versão em português e "titulo" e "resumo" estão no idioma
original. Nesse caso devolva também "titulo_pt" e "resumo_pt": traduções fiéis e naturais para o português do Brasil
(tradução, não explicação; mantenha nomes, números e órgãos do país de origem). Se "resumo" estiver vazio, "resumo_pt" é "".

Responda apenas com JSON neste formato:
{"itens": [{"id": "...", "texto": "...", "titulo_pt": "só se traduzir", "resumo_pt": "só se traduzir"}]}"""

# Título em forma de pergunta ou sobre rumor: o texto só vale se deixar claro que é especulação, sem confirmação
SPEC_RX = re.compile(r"[?？]|rumor|rumour|boato|especula|speculat|supostamente|allegedly|reportedly|噂|憶測", re.I)
SPEC_OK_RX = re.compile(r"especula|não (foi |está |há )?confirmad|não há (nenhuma )?confirmação|sem confirmação"
                        r"|não é (um )?fato|hipótese|ainda não se sabe", re.I)

# Frases de promessa ou conselho: o texto é descartado e refeito na próxima execução
HYPE_RX = re.compile(r"oportunidade|potencial de (ganho|lucro|valoriza)|lucr|vale a pena|bom momento|hora de (comprar|vender)"
                     r"|(deve|devem|precisa|precisam) ficar atent|fique atent|porto seguro|investidores devem"
                     r"|pode atrair|buscam segurança|indica que a empresa|mostra como (fundos|empresas|o setor|a indústria)", re.I)
# Termos do Brasil que a IA não pode trazer para notícia estrangeira que não fala do Brasil
BR_RX = re.compile(r"receita federal|\bcvm\b|banco central do brasil|\bbacen\b|\bstf\b|supremo tribunal federal|pol[íi]cia federal"
                   r"|congresso nacional|senado federal|c[âa]mara dos deputados|\bpix\b|\bdrex\b|r\$|\breais\b|brasil", re.I)
COUNTRY_PT = {"us": "Estados Unidos", "br": "Brasil", "de": "Alemanha", "fr": "França", "jp": "Japão",
              "gb": "Reino Unido", "es": "Espanha", "it": "Itália", "kr": "Coreia do Sul", "pt": "Portugal"}
COUNTRY_ADJ = {"us": "americano", "de": "alemão", "fr": "francês", "jp": "japonês", "gb": "britânico", "es": "espanhol",
               "it": "italiano", "kr": "sul-coreano", "pt": "português"}
# O tradutor às vezes "abrasileira" órgãos estrangeiros (Finanzamt -> Receita Federal). Corrige para o termo neutro.
FISCO_RX = re.compile(r"\b(à|a|da|na|pela)\s+Receita\s+Federal\b|\bReceita\s+Federal\b", re.I)


def unbrazil(text: str, country: str) -> str:
    if not text or country == "br":
        return text
    adj = COUNTRY_ADJ.get(country, "local")
    prep = {"à": "ao", "a": "o", "da": "do", "na": "no", "pela": "pelo"}
    return FISCO_RX.sub(lambda m: f"{prep.get((m.group(1) or '').lower(), '')} fisco {adj}".strip(), text)


# Em japonês, 億 vale 100 milhões. O tradutor às vezes lê como "bilhão" e o valor sai 10 vezes maior (66億 = 6,6 bilhões).
OKU_RX = re.compile(r"(?<![\d,.兆])(\d[\d,]*(?:\.\d+)?)\s*億(?!\d)")
# Nomes que o tradutor costuma trocar: (como está no original, o que sai errado, o certo). Para incluir outro, copie uma linha.
NAME_FIXES = [
    (r"ビットマイン", r"\bBitmain\b", "Bitmine"),                     # a Bitmain (fabricante) se escreve ビットメイン
    (r"セリグ|\bSelig\b", r"\b(?:Rostin\s+)?Behnam\b", "Michael Selig"),   # presidente da CFTC; Behnam é o anterior
]


def pt_amount(value: float) -> str:
    n, one, many = (value / 1e9, "bilhão", "bilhões") if value >= 1e9 else (value / 1e6, "milhão", "milhões")
    return f"{n:.10g}".replace(".", ",") + f" {one if n < 2 else many}"


def fix_translation(text: str, original: str) -> str:
    """Corrige erros conhecidos do tradutor, comparando com o texto original."""
    if not text or not original:
        return text
    amounts = [float(n.replace(",", "")) for n in OKU_RX.findall(original)]
    right = {round(n / 10, 6) for n in amounts}        # valores corretos, em bilhões
    for n in sorted(set(amounts), reverse=True):
        if n in right:                                 # o mesmo número também aparece certo: não dá para saber qual é
            continue
        plain = f"{n:.10g}"
        forms = {plain.replace(".", ",")}
        if n >= 1000 and n == int(n):
            forms.add(f"{int(n):,}".replace(",", "."))
        rx = r"(?<![\d.,])(?:" + "|".join(map(re.escape, forms)) + r")\s+(?:bilhões|bilhão)\b"
        text = re.sub(rx, pt_amount(n * 1e8), text)
    for orig_rx, wrong_rx, name in NAME_FIXES:
        if re.search(orig_rx, original) and not re.search(rf"{wrong_rx}", original):
            text = re.sub(wrong_rx, name, text)
    return text


def original_text(it) -> str:
    return " ".join(filter(None, [it["title_orig"], it["summary_orig"], it.get("lead_orig")]))


def contradicts(text: str, source: str) -> bool:
    """Erros de sentido que a IA já cometeu: moeda atrelada ao dólar quando é ao iene, e "moeda de banco central"
    quando a notícia fala de dólares digitais (stablecoins)."""
    if re.search(r"円建て|円連動|日本円ステーブル|\byen[- ](?:pegged|backed|denominated)", source, re.I) \
            and re.search(r"(?:atrelad|vinculad|lastread)\w*\s+ao\s+dólar", text, re.I):
        return True
    return bool(re.search(r"(?:moedas?|dinheiro) digita(?:l|is) (?:de|dos|do) bancos? centra", text, re.I)
                and not re.search(r"bancos? centra|central bank|\bCBDCs?\b|zentralbank|banques? centrale|中央銀行"
                                  r"|euro digital|digital euro|digitale[rn]? euro|euro numérique|デジタルユーロ", source, re.I))


# Notícia de algo que ainda não vale: o texto precisa deixar isso claro (futuro, condição ou etapa pendente)
PENDING_RX = re.compile(r"\bfalta(m)? (apenas|só|somente)\b|\baguarda|ainda precisa|ainda depende|\bem breve\b|\bserá\b|\bserão\b"
                        r"|\bawait|still needs|pending|\bwill\b|\bsoon\b|\bwird\b|\bwerden\b|\bbald\b", re.I)
FUTURE_RX = re.compile(r"\b(vai|vão|deve|devem|deverá|deverão|será|serão|ainda|só|quando|caso|depois|após|depende|precisa|precisam"
                       r"|futuro|em breve|pode passar|passará|entrará|entra em vigor quando|se o|se a)\b", re.I)
NUM_RX = re.compile(r"\d+(?:[.,]\d+)*")


def digits(text: str) -> set:
    return {re.sub(r"\D", "", n) for n in NUM_RX.findall(text)}


def ask_ai(messages):
    """Chama o Groq (ou o Gemini) pela API no formato da OpenAI. Devolve o texto ou None."""
    if GROQ_KEY:
        url, key, models = "https://api.groq.com/openai/v1/chat/completions", GROQ_KEY, ["openai/gpt-oss-120b", "openai/gpt-oss-20b"]
    elif GEMINI_KEY:
        url, key = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", GEMINI_KEY
        models = [os.environ.get("GEMINI_MODEL", "gemini-flash-latest")]
    else:
        return None
    for model in models:
        body = {"model": model, "messages": messages, "temperature": 0.3, "response_format": {"type": "json_object"}}
        if "gpt-oss" in model:
            body.update(reasoning_effort="low", max_completion_tokens=2500)
        try:
            r = requests.post(url, json=body, timeout=60, headers={"Authorization": f"Bearer {key}"})
        except Exception as exc:
            print(f"  ! IA: {type(exc).__name__}")
            continue
        if r.status_code == 200:
            return r.json()["choices"][0]["message"]["content"]
        print(f"  ! IA ({model}) respondeu {r.status_code}")   # nunca imprime a chave
    return None


def explain(items):
    if not (GROQ_KEY or GEMINI_KEY):
        print("Explicações: sem GROQ_API_KEY nem GEMINI_API_KEY; pulando.")
        return
    def needs(it):
        # notícia sem resumo também ganha texto, mas em modo "só título" (mais curto e mais preso ao título)
        # sem tradução (cota do MyMemory esgotada) também entra: a IA traduz e explica no mesmo pedido
        return (not ROUNDUP_RX.search(it["title_orig"]) and it.get("explain_fail", 0) < 3
                and (it.get("explain_v") != EXPLAIN_VERSION or not it.get("title_pt")))
    for it in items:                    # texto antigo ou de notícia que não deve ter explicação: sai do site
        spec_bad = SPEC_RX.search(it["title_orig"]) and not SPEC_OK_RX.search(it.get("explain_pt") or "")
        if it.get("explain_v") != EXPLAIN_VERSION or HYPE_RX.search(it.get("explain_pt") or "") or spec_bad:
            it.pop("explain_pt", None)
            it.pop("explain_v", None)
    recent = datetime.now(timezone.utc) - timedelta(hours=EXPLAIN_MAX_AGE_H)
    is_new = lambda it: datetime.fromisoformat(it["published"].replace("Z", "+00:00")) >= recent
    todo = sorted((it for it in items if needs(it) and is_new(it)), key=lambda it: it["published"], reverse=True)[:EXPLAIN_PER_RUN]
    done = translated = 0
    for i in range(0, len(todo), EXPLAIN_BATCH):
        batch = todo[i:i + EXPLAIN_BATCH]
        news = [{"id": it["id"], "pais_da_fonte": COUNTRY_PT.get(it["country"], it["country"]), "fonte": it["source"],
                 "so_titulo": not ((it.get("summary_pt") or it["summary_orig"]).strip() or (it.get("lead_pt") or "").strip()),
                 "traduzir": not it.get("title_pt"),
                 "titulo": it.get("title_pt") or it["title_orig"], "resumo": it.get("summary_pt") or it["summary_orig"],
                 "abertura": it.get("lead_pt") or it.get("lead_orig") or "", "titulo_original": it["title_orig"],
                 "resumo_original": "" if it["lang"] == "pt" else it["summary_orig"]} for it in batch]
        raw = ask_ai([{"role": "system", "content": EXPLAIN_PROMPT},
                      {"role": "user", "content": json.dumps({"noticias": news}, ensure_ascii=False)}])
        if raw is None:
            break                                   # cota ou chave com problema: tenta na próxima execução
        try:
            full = {str(a["id"]): a for a in json.loads(raw)["itens"]}
            answers = {k: str(a.get("texto") or "").strip() for k, a in full.items()}
        except Exception:
            full, answers = {}, {}
        for it, src in zip(batch, news):
            if src["traduzir"]:
                a = full.get(it["id"], {})
                t_pt, s_pt = str(a.get("titulo_pt") or "").strip(), str(a.get("resumo_pt") or "").strip()
                ok = lambda pt, orig: pt and len(pt) <= 3 * len(orig) + 40 and not (digits(pt) - digits(orig))
                if ok(t_pt, it["title_orig"]):
                    it["title_pt"] = fix_translation(unbrazil(t_pt, it["country"]), original_text(it))
                    if it["summary_orig"] and ok(s_pt, it["summary_orig"]):
                        it["summary_pt"] = fix_translation(unbrazil(s_pt, it["country"]), original_text(it))
                    translated += 1
                    src["titulo"], src["resumo"] = it["title_pt"], it.get("summary_pt") or it["summary_orig"]
                if not it.get("title_pt"):              # sem tradução válida, a explicação também fica para depois
                    it["explain_fail"] = it.get("explain_fail", 0) + 1
                    continue
            text = re.sub(r"\s+", " ", answers.get(it["id"], "")).strip()
            text = fix_translation(text, original_text(it))
            if it["id"] in answers and not text:          # a IA achou a notícia vaga demais: fica sem explicação
                it["explain_fail"] = 3
                continue
            if SPEC_RX.search(f'{it["title_orig"]} {src["titulo"]}') and not SPEC_OK_RX.search(text):
                text = ""                                 # especulação contada como fato: descarta
            source = " ".join(str(v) for k, v in src.items() if k not in ("id", "so_titulo", "traduzir"))
            original = original_text(it)
            invented = digits(text) - digits(source)
            if contradicts(text, f"{source} {original}"):
                invented = True
            brazil = it["country"] != "br" and BR_RX.search(text) and not BR_RX.search(original)
            if src["so_titulo"] and len(text) > 320:      # sem resumo: texto curto, para não inventar
                invented = True
            if PENDING_RX.search(f'{it["title_orig"]} {src["titulo"]}') and not FUTURE_RX.search(text):
                invented = True
            if 60 <= len(text) <= 700 and not invented and not brazil and not HYPE_RX.search(text):
                it["explain_pt"] = text
                it["explain_v"] = EXPLAIN_VERSION
                it.pop("explain_fail", None)
                done += 1
            else:
                it["explain_fail"] = it.get("explain_fail", 0) + 1
        time.sleep(20)                              # plano grátis: 8 mil tokens por minuto
    print(f"Explicações escritas nesta execução: {done} de {len(todo)} ({translated} traduzidas pela IA).")


# --------------------------------------------------------------------------
# "Resumo de ontem" (página Análises)
# --------------------------------------------------------------------------
RECAP_PROMPT = """Você escreve o "Resumo de ontem" do cript-one, um site brasileiro de notícias sobre criptomoedas
lido por iniciantes que nunca investiram. Você recebe as notícias de um dia, cada uma com título e, às vezes, uma explicação ou um resumo da fonte.

Escreva em português do Brasil, com frases curtas e palavras do dia a dia:
- "abertura": 1 ou 2 frases sobre o que marcou o dia, tiradas só das notícias.
- "itens": de 4 a 6 destaques do dia, do mais importante para o menos. Cada um com 1 ou 2 frases e o "id" da notícia
  em que se baseia. Junte num só item notícias sobre o mesmo assunto (use o id de uma delas).

Regras:
- Use só o que as notícias dizem. Não acrescente fatos, nomes, números, datas nem contas.
- Mantenha o país de cada notícia: nunca troque órgãos ou leis estrangeiros por brasileiros.
- Mantenha quem fez o quê e em que etapa está (aprovado não é em vigor; planeja não é fez).
- Títulos costumam ser curtos e chamativos: quando houver resumo, siga o resumo. Não reinterprete expressões como
  "inédito", "recorde" ou "há X anos"; repita o sentido exato ("caminha para" não é "atingiu"). Se uma notícia for
  vaga demais para entender sem chutar, deixe-a de fora.
- Não inclua especulações, rumores ou opiniões sobre o que alguém "pode" ou "vai" fazer: só fatos que aconteceram.
- Computador quântico é um tipo novo de computador, não um "supercomputador".
- Explique termos técnicos na hora, entre parênteses. Sem jargão.
- Não dê recomendação de investimento, não preveja preços e não fale com o leitor sobre o que ele deve fazer.

Responda apenas com JSON: {"abertura": "...", "itens": [{"id": "...", "texto": "..."}]}"""


def sp_day(iso: str) -> str:
    return datetime.fromisoformat(iso.replace("Z", "+00:00")).astimezone(SP).date().isoformat()


def update_days(items) -> dict:
    """Guarda as notícias de cada dia (horário de Brasília), mesmo depois que saem da lista do site."""
    try:
        log = json.loads(DAYS.read_text(encoding="utf-8"))
    except Exception:
        log = {}
    for it in items:
        if it.get("roundup"):
            continue
        day = log.setdefault(sp_day(it["published"]), {})
        old = day.get(it["url"], {})
        day[it["url"]] = {"id": it["id"], "source": it["source"], "country": it["country"],
                          "title": it.get("title_pt") or old.get("title") or it["title_orig"],
                          "explain": it.get("explain_pt") or old.get("explain", ""),
                          "summary": (it.get("summary_pt") or (it["summary_orig"] if it.get("lang") == "pt" else "")
                                      or old.get("summary", ""))[:300]}
    log = {k: log[k] for k in sorted(log)[-4:]}
    DAYS.write_text(json.dumps(log, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return log


def make_recap(log: dict):
    if not (GROQ_KEY or GEMINI_KEY):
        return
    yesterday = (datetime.now(SP).date() - timedelta(days=1)).isoformat()
    try:
        rec = json.loads(RECAP.read_text(encoding="utf-8"))
    except Exception:
        rec = {"days": []}
    if any(d["date"] == yesterday for d in rec["days"]):
        return
    day = sorted(((u, v) for u, v in (log.get(yesterday) or {}).items()
                  if not SPEC_RX.search(v["title"]) and (v["explain"] or v.get("summary"))),
                 key=lambda kv: not kv[1]["explain"])
    if len(day) < 6:
        print(f"Resumo de ontem: só {len(day)} notícias de {yesterday}; pulando.")
        return
    pick = [{"id": v["id"], "pais_da_fonte": COUNTRY_PT.get(v["country"], v["country"]), "fonte": v["source"],
             "titulo": v["title"], "explicacao": v["explain"][:170],
             "resumo": "" if v["explain"] else v.get("summary", "")[:250]} for _, v in day[:40]]
    raw = ask_ai([{"role": "system", "content": RECAP_PROMPT},
                  {"role": "user", "content": json.dumps({"dia": yesterday, "noticias": pick}, ensure_ascii=False)}])
    if raw is None:
        return
    allowed = digits(" ".join(f'{p["titulo"]} {p["explicacao"]}' for p in pick))
    good = lambda t: 30 <= len(t) <= 420 and not (digits(t) - allowed) and not HYPE_RX.search(t)
    try:
        data = json.loads(raw)
    except Exception:
        print("Resumo de ontem: resposta inválida da IA.")
        return
    urls = {v["id"]: (url, v) for url, v in day}
    out = []
    for a in data.get("itens") or []:
        t, i = re.sub(r"\s+", " ", str(a.get("texto") or "")).strip(), str(a.get("id") or "")
        if good(t) and i in urls:
            url, v = urls[i]
            out.append({"text": t, "id": i, "url": url, "title": v["title"], "source": v["source"]})
    intro = re.sub(r"\s+", " ", str(data.get("abertura") or "")).strip()
    if len(out) < 3 or not good(intro):
        print(f"Resumo de ontem: só {len(out)} destaques passaram nas travas; tenta na próxima execução.")
        return
    rec["days"] = ([{"date": yesterday, "intro": intro, "items": out[:6], "count": len(day),
                     "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds")}] + rec["days"])[:7]
    RECAP.write_text(json.dumps(rec, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Resumo de ontem ({yesterday}) salvo com {len(out[:6])} destaques.")


def main():
    previous = {}
    if OUTPUT.exists():
        try:
            for it in json.loads(OUTPUT.read_text(encoding="utf-8")).get("items", []):
                previous[it["url"]] = it
        except Exception:
            pass

    collected = []
    for feed in FEEDS:
        collected.extend(fetch_feed(feed))

    # Se todas as fontes falharem, mantém o arquivo antigo
    if not collected:
        print("Nenhuma fonte respondeu; news.json mantido.")
        return 0

    # Fonte que falhou agora: mantém as notícias dela da execução anterior
    responderam = {it["source"] for it in collected}
    collected += [it for it in previous.values() if it["source"] not in responderam]

    cutoff = datetime.now(timezone.utc) - timedelta(days=MAX_AGE_DAYS)
    now = datetime.now(timezone.utc) + timedelta(minutes=10)
    seen_urls, seen_titles, per_source, items = set(), set(), {}, []
    for it in sorted(collected, key=lambda x: x["published"], reverse=True):
        d = datetime.fromisoformat(it["published"].replace("Z", "+00:00"))
        if d < cutoff or d > now:
            continue
        nt = norm_title(it["title_orig"])
        if it["url"] in seen_urls or nt in seen_titles:
            continue
        if per_source.get(it["source"], 0) >= MAX_PER_SOURCE:
            continue
        seen_urls.add(it["url"]); seen_titles.add(nt)
        per_source[it["source"]] = per_source.get(it["source"], 0) + 1
        items.append(it)
        if len(items) >= MAX_ITEMS:
            break

    # Reaproveita traduções já feitas
    for it in items:
        old = previous.get(it["url"], {})
        if it["lang"] == "pt":
            it["title_pt"], it["summary_pt"], it["lead_pt"] = it["title_orig"], it["summary_orig"], it.get("lead_orig", "")
        else:
            it["title_pt"] = old.get("title_pt") if old.get("title_orig") == it["title_orig"] else None
            same = it["summary_orig"] in (old.get("summary_orig"), SOURCE_RX.sub("", old.get("summary_orig") or ""))
            it["summary_pt"] = SOURCE_RX.sub("", old["summary_pt"]) if same and old.get("summary_pt") else None
            it["lead_pt"] = old.get("lead_pt") if old.get("lead_orig") == it.get("lead_orig") else None
        if old.get("title_orig") == it["title_orig"]:
            for k in ("explain_pt", "explain_v", "explain_fail"):
                if k in old:
                    it[k] = old[k]

    # 1) Tradutor da Microsoft, se configurado: traduz tudo o que falta de uma vez, por idioma
    if AZURE_KEY:
        by_lang = {}
        for it in items:
            if it["lang"] == "pt":
                continue
            for field in ("title", "summary", "lead"):
                if not it.get(f"{field}_pt") and it.get(f"{field}_orig"):
                    by_lang.setdefault(it["lang"], []).append((it, field))
        done = 0
        for lang, pairs in by_lang.items():
            res = azure_translate_batch([it[f"{f}_orig"] for it, f in pairs], lang)
            if res:
                for (it, f), txt in zip(pairs, res):
                    it[f"{f}_pt"] = txt.strip()
                    done += 1
        print(f"Azure: {done} textos traduzidos.")

    # 2) Reserva: MyMemory, das notícias mais recentes para as mais antigas (título + resumo juntos)
    translate = Translator(TRANSLATE_BUDGET)
    for it in items:
        for field in ("title", "summary"):
            if it["lang"] != "pt" and not it.get(f"{field}_pt") and it.get(f"{field}_orig"):
                it[f"{field}_pt"] = translate(it[f"{field}_orig"], it["lang"])
    # Por último, os trechos de abertura, com uma cota própria para não faltar para os títulos
    translate.budget = min(TRANSLATE_BUDGET, translate.used + LEAD_BUDGET)
    for it in items:
        if it["lang"] != "pt" and not it.get("lead_pt") and it.get("lead_orig"):
            it["lead_pt"] = translate(it["lead_orig"], it["lang"])
    print(f"Traduzidos {translate.used} caracteres nesta execução.")
    for it in items:                    # inclusive traduções antigas
        if it["lang"] != "pt":
            for k in ("title_pt", "summary_pt", "lead_pt"):
                if it.get(k):
                    it[k] = fix_translation(unbrazil(it[k], it["country"]), original_text(it))

    for it in items:                    # resumões do dia vão para Análises, não para a lista de notícias
        it["roundup"] = bool(ROUNDUP_RX.search(it["title_orig"]))
    explain(items)
    try:
        make_recap(update_days(items))
    except Exception as exc:            # o resumo nunca pode impedir as notícias
        print(f"Resumo de ontem falhou: {type(exc).__name__}: {exc}")

    # Classificação usando original + tradução
    for it in items:
        title = " ".join(filter(None, [it["title_orig"], it.get("title_pt")]))
        it["category"] = classify(title)
        if it["category"] == "mercado":        # título neutro: olha o resumo, mas citar uma moeda de passagem não conta
            by_summary = classify(it["summary_orig"])
            it["category"] = by_summary if by_summary in ("regulamentacao", "defi") else "mercado"
        it["coin"] = detect_coin(title)        # só se a moeda for assunto do título

    old_items = [{k: v for k, v in p.items()} for p in previous.values()]
    if sorted(old_items, key=lambda x: x["url"]) == sorted(items, key=lambda x: x["url"]):
        print("Nada mudou desde a última execução; news.json mantido.")
        return 0

    payload = {
        "updated_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "sources": sorted({f["source"] for f in FEEDS}),
        "items": items,
    }
    OUTPUT.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"news.json salvo com {len(items)} notícias.")
    return 0


def merge_saved(ours_path: str):
    """Outra execução salvou antes: junta as duas versões em vez de perder o trabalho.
    Fica com a nossa lista e completa traduções e explicações com as da outra execução."""
    ours = json.loads(Path(ours_path).read_text(encoding="utf-8"))
    theirs = {it["url"]: it for it in json.loads(OUTPUT.read_text(encoding="utf-8")).get("items", [])}
    filled = 0
    for it in ours["items"]:
        other = theirs.get(it["url"])
        if not other or other.get("title_orig") != it.get("title_orig"):
            continue
        for k in ("title_pt", "summary_pt", "lead_pt"):
            if not it.get(k) and other.get(k):
                it[k] = other[k]
                filled += 1
        if not it.get("explain_pt") and other.get("explain_pt") and other.get("explain_v") == EXPLAIN_VERSION \
                and not HYPE_RX.search(other["explain_pt"]):
            it["explain_pt"], it["explain_v"] = other["explain_pt"], EXPLAIN_VERSION
            filled += 1
        if it.get("explain_pt"):
            it.pop("explain_fail", None)
    OUTPUT.write_text(json.dumps(ours, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Versões juntadas: {filled} campos aproveitados da outra execução.")


if __name__ == "__main__":
    if sys.argv[1:2] == ["--merge"]:
        merge_saved(sys.argv[2])
        sys.exit(0)
    try:
        update_market()
    except Exception as exc:     # cotação nunca pode impedir as notícias
        print(f"Cotações falharam: {type(exc).__name__}")
    sys.exit(main())

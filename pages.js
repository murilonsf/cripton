/* ==========================================================================
   cript-one — páginas internas
   Notícias · Mercados · Câmbio · Análises · Calendário · Glossário
   + faixa de indicadores no topo e cartões extras da página inicial.

   Fontes de dados (todas gratuitas e sem chave):
   - Câmbio: AwesomeAPI (economia.awesomeapi.com.br) e, como reserva,
     Frankfurter (taxas do Banco Central Europeu)
   - Mercado cripto: CoinGecko (/coins/markets e /global)
   - Medo & Ganância: alternative.me
   - Altura de bloco do Bitcoin (halving): mempool.space
   ========================================================================== */
(() => {
  'use strict';

  const CR = window.CR;
  const D = window.CRIPTON_DATA;
  const { $, $$, esc, icon } = CR;

  const ext = {
    fx: {},               // { USD: {bid, pct, high, low, ts}, ... } em reais
    fxSource: '',
    fxUpdated: null,
    fxHist: {},           // cache de histórico: 'USD|30' -> [{t, v}]
    fxSel: 'USD',
    fxRange: 30,
    conv: { amount: 100, from: 'USD', to: 'BRL' },
    global: null,
    fng: [],
    tipHeight: null,
    nf: { cat: 'todas', country: '', source: '', q: '', limit: 12 },
    mk: { sort: 'market_cap', dir: -1, q: '', limit: 50 },
    cal: { month: null, type: 'todos', day: null },
    glossQ: ''
  };

  const CATEGORY_LABEL = Object.fromEntries(D.categories.map(c => [c.id, c.label]));
  const FNG_PT = { 'Extreme Fear': 'Medo extremo', 'Fear': 'Medo', 'Neutral': 'Neutro', 'Greed': 'Ganância', 'Extreme Greed': 'Ganância extrema' };
  const nfBRL = v => {
    if (v == null || isNaN(v)) return '—';
    const a = Math.abs(v);
    const opts = a >= 1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
      : a >= 0.01 ? { minimumFractionDigits: 4, maximumFractionDigits: 4 }
        : { minimumFractionDigits: 6, maximumFractionDigits: 6 };
    return 'R$ ' + v.toLocaleString('pt-BR', opts);
  };
  const pct = v => CR.fmtPct(v);
  const isoDay = d => d.toISOString().slice(0, 10);
  const parseDay = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const daysBetween = (a, b) => Math.round((b - a) / 864e5);
  const currency = code => code === 'BRL'
    ? { code: 'BRL', name: 'Real brasileiro', flag: 'br', symbol: 'R$' }
    : D.currencies.find(c => c.code === code);
  const flagImg = (code, w = 40) => `<img class="flag" src="https://flagcdn.com/w${w}/${esc(code)}.png" alt="" loading="lazy">`;
  const colorFor = v => (v ?? 0) >= 0 ? '#22c55e' : '#ef4444';

  /* ==========================================================================
     CARREGAMENTO DE DADOS
     ========================================================================== */
  async function getJSON(url, timeout = 15000) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeout);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } finally { clearTimeout(t); }
  }

  /* ---------- Câmbio ---------- */
  async function awesomeLast(codes) {
    const j = await getJSON(`https://economia.awesomeapi.com.br/json/last/${codes.map(c => c + '-BRL').join(',')}`);
    const out = {};
    for (const c of codes) {
      const q = j[c + 'BRL'];
      if (q && +q.bid > 0) out[c] = { bid: +q.bid, pct: +q.pctChange, high: +q.high, low: +q.low, ts: (+q.timestamp) * 1000 };
    }
    if (!Object.keys(out).length) throw new Error('sem dados');
    return out;
  }
  const FRANKFURTER_OK = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'CNY', 'MXN'];
  async function frankfurterLast(codes) {
    const list = codes.filter(c => FRANKFURTER_OK.includes(c));
    const start = isoDay(new Date(Date.now() - 10 * 864e5));
    const j = await getJSON(`https://api.frankfurter.dev/v1/${start}..?base=BRL&symbols=${list.join(',')}`);
    const days = Object.keys(j.rates || {}).sort();
    if (!days.length) throw new Error('sem dados');
    const last = j.rates[days[days.length - 1]], prev = j.rates[days[days.length - 2]] || last;
    const out = {};
    for (const c of list) {
      if (!last[c]) continue;
      const bid = 1 / last[c], before = 1 / prev[c];
      out[c] = { bid, pct: (bid / before - 1) * 100, high: null, low: null, ts: parseDay(days[days.length - 1]).getTime() };
    }
    return out;
  }
  async function loadFX() {
    const codes = D.currencies.map(c => c.code);
    let fx = null, src = '';
    try { fx = await awesomeLast(codes); src = 'AwesomeAPI'; } catch {
      try { fx = await awesomeLast(FRANKFURTER_OK); src = 'AwesomeAPI'; } catch {
        try { fx = await frankfurterLast(codes); src = 'Frankfurter (Banco Central Europeu)'; } catch (e) {
          console.warn('[cript-one] câmbio indisponível', e);
        }
      }
    }
    if (fx) {
      ext.fx = fx; ext.fxSource = src; ext.fxUpdated = new Date();
      if (fx.USD) CR.setUsdBrl(fx.USD.bid);
    }
    renderTicker(); renderHomeFx();
    if (CR.currentRoute() === 'cambio') updateCambio();
  }

  async function loadFxHist(code, days) {
    const key = code + '|' + days;
    const c = ext.fxHist[key];
    if (c && Date.now() - c.t < 10 * 60e3) return c.pts;
    let pts = null;
    try {
      const arr = await getJSON(`https://economia.awesomeapi.com.br/json/daily/${code}-BRL/${days}`);
      pts = arr.map(x => ({ t: (+x.timestamp) * 1000, v: +x.bid })).filter(p => p.v > 0).sort((a, b) => a.t - b.t);
      if (pts.length < 2) throw new Error('curto');
    } catch {
      if (FRANKFURTER_OK.includes(code)) {
        try {
          const start = isoDay(new Date(Date.now() - days * 864e5));
          const j = await getJSON(`https://api.frankfurter.dev/v1/${start}..?base=${code}&symbols=BRL`);
          pts = Object.entries(j.rates).map(([d, r]) => ({ t: parseDay(d).getTime(), v: r.BRL })).sort((a, b) => a.t - b.t);
        } catch { pts = null; }
      }
    }
    if (pts && pts.length > 1) ext.fxHist[key] = { t: Date.now(), pts };
    return pts;
  }

  /* ---------- Mercado global, Medo & Ganância, bloco do Bitcoin ---------- */
  async function loadGlobal() {
    try { ext.global = (await getJSON('https://api.coingecko.com/api/v3/global')).data; } catch {
      // CoinGecko recusou: usa os números salvos pelo robô (de hora em hora), se ainda não houver nenhum
      if (!ext.global) ext.global = (await CR.loadSnapshot())?.global || null;
    }
    renderTicker(); renderHomeSummary();
    refreshPage(['mercados', 'analises']);
  }
  async function loadFng() {
    try { ext.fng = (await getJSON('https://api.alternative.me/fng/?limit=31')).data || []; } catch { }
    renderTicker(); renderHomeFng(); renderHomeSummary();
    refreshPage(['analises']);
  }
  async function loadTip() {
    try {
      const res = await fetch('https://mempool.space/api/blocks/tip/height');
      if (res.ok) ext.tipHeight = parseInt(await res.text(), 10) || null;
    } catch { }
    renderHomeEvents();
    refreshPage(['calendario']);
  }

  function refreshPage(names) {
    const r = CR.currentRoute();
    if (names.includes(r)) pages[r].render();
  }

  /* ==========================================================================
     COMPONENTES GRÁFICOS
     ========================================================================== */
  function sparkline(values, w = 120, h = 34) {
    if (!values || values.length < 2) return '';
    const step = Math.max(1, Math.floor(values.length / 60));
    const v = values.filter((_, i) => i % step === 0);
    const min = Math.min(...v), max = Math.max(...v), span = (max - min) || 1;
    const d = v.map((y, i) => `${i ? 'L' : 'M'}${(i / (v.length - 1) * w).toFixed(1)},${(h - 2 - (y - min) / span * (h - 4)).toFixed(1)}`).join('');
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">
      <path d="${d}" fill="none" stroke="${colorFor(v[v.length - 1] - v[0])}" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  }

  /* gráfico de linha com tooltip (usado no câmbio) */
  function lineChart(box, pts, { fmtY, fmtX, fmtTip }) {
    if (!box || !pts || pts.length < 2) { if (box) box.innerHTML = '<div class="chart-loading">Gráfico indisponível no momento.</div>'; return; }
    const W = box.clientWidth || 600, H = box.clientHeight || 240;
    const pad = { l: 8, r: 64, t: 10, b: 22 };
    const xs = pts.map(p => p.t), ys = pts.map(p => p.v);
    const minX = xs[0], maxX = xs[xs.length - 1];
    let minY = Math.min(...ys), maxY = Math.max(...ys);
    const span = (maxY - minY) || maxY * 0.01 || 1; minY -= span * 0.08; maxY += span * 0.08;
    const X = t => pad.l + (t - minX) / ((maxX - minX) || 1) * (W - pad.l - pad.r);
    const Y = v => pad.t + (1 - (v - minY) / (maxY - minY)) * (H - pad.t - pad.b);
    const color = colorFor(ys[ys.length - 1] - ys[0]);
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.t).toFixed(1)},${Y(p.v).toFixed(1)}`).join('');
    const area = `${line}L${X(maxX).toFixed(1)},${H - pad.b}L${X(minX).toFixed(1)},${H - pad.b}Z`;
    let grid = '';
    for (let i = 0; i <= 4; i++) {
      const v = minY + (maxY - minY) * i / 4, y = Y(v).toFixed(1);
      grid += `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${y}" y2="${y}"/><text x="${W - pad.r + 8}" y="${+y + 3}">${fmtY(v)}</text>`;
    }
    const ticks = W < 420 ? 3 : 5;
    for (let i = 0; i < ticks; i++) {
      const t = minX + (maxX - minX) * i / (ticks - 1);
      grid += `<text x="${X(t).toFixed(1)}" y="${H - 4}" text-anchor="${i === 0 ? 'start' : i === ticks - 1 ? 'end' : 'middle'}">${fmtX(t)}</text>`;
    }
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="100%">
      <defs><linearGradient id="lcFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".25"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
      ${grid}<path d="${area}" fill="url(#lcFill)"/><path d="${line}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>
      <g class="hv" visibility="hidden"><line class="hv-line" y1="${pad.t}" y2="${H - pad.b}" stroke="#5c6a88" stroke-dasharray="3 3"/><circle class="hv-dot" r="4.5" fill="${color}" stroke="#0b1220" stroke-width="2"/></g>
      <rect class="hv-area" x="${pad.l}" y="0" width="${W - pad.l - pad.r}" height="${H}" fill="transparent"/></svg>
      <div class="chart-tip" hidden></div>`;
    const svg = box.querySelector('svg'), g = svg.querySelector('.hv'), tip = box.querySelector('.chart-tip');
    const move = e => {
      const rect = svg.getBoundingClientRect();
      const px = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
      const t = minX + (px - pad.l) / (W - pad.l - pad.r) * (maxX - minX);
      let best = pts[0];
      for (const p of pts) if (Math.abs(p.t - t) < Math.abs(best.t - t)) best = p;
      const cx = X(best.t), cy = Y(best.v);
      g.setAttribute('visibility', 'visible');
      svg.querySelector('.hv-line').setAttribute('x1', cx); svg.querySelector('.hv-line').setAttribute('x2', cx);
      svg.querySelector('.hv-dot').setAttribute('cx', cx); svg.querySelector('.hv-dot').setAttribute('cy', cy);
      tip.innerHTML = fmtTip(best); tip.hidden = false;
      tip.style.left = Math.min(Math.max(cx - tip.offsetWidth / 2, 0), W - tip.offsetWidth) + 'px';
      tip.style.top = Math.max(cy - 54, 0) + 'px';
    };
    const area2 = svg.querySelector('.hv-area');
    area2.addEventListener('mousemove', move);
    area2.addEventListener('touchmove', move, { passive: true });
    area2.addEventListener('mouseleave', () => { g.setAttribute('visibility', 'hidden'); tip.hidden = true; });
  }

  /* medidor semicircular do índice de Medo & Ganância */
  function gauge(value, size = 220) {
    const cx = size / 2, cy = size / 2 + 6, r = size / 2 - 18;
    const seg = (a0, a1, color) => {
      const p = a => [cx + r * Math.cos(Math.PI * (1 - a / 100)), cy - r * Math.sin(Math.PI * (1 - a / 100))];
      const [x0, y0] = p(a0), [x1, y1] = p(a1);
      return `<path d="M${x0.toFixed(1)},${y0.toFixed(1)} A${r},${r} 0 0 1 ${x1.toFixed(1)},${y1.toFixed(1)}" stroke="${color}" stroke-width="14" fill="none" stroke-linecap="butt"/>`;
    };
    const ang = Math.PI * (1 - value / 100);
    const nx = cx + (r - 22) * Math.cos(ang), ny = cy - (r - 22) * Math.sin(ang);
    return `<svg class="gauge" viewBox="0 0 ${size} ${size / 2 + 22}" width="100%" aria-label="Índice ${value} de 100">
      ${seg(0, 24.5, '#ef4444')}${seg(25.5, 44.5, '#f97316')}${seg(45.5, 54.5, '#eab308')}${seg(55.5, 74.5, '#84cc16')}${seg(75.5, 100, '#22c55e')}
      <line x1="${cx}" y1="${cy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="#e7ecf6" stroke-width="3" stroke-linecap="round"/>
      <circle cx="${cx}" cy="${cy}" r="6" fill="#e7ecf6"/>
      <text x="${cx}" y="${cy - 26}" text-anchor="middle" class="g-val">${value}</text></svg>`;
  }
  const fngColor = v => v < 25 ? '#ef4444' : v < 45 ? '#f97316' : v < 55 ? '#eab308' : v < 75 ? '#84cc16' : '#22c55e';

  function donut(parts, size = 150) {
    const r = size / 2 - 14, c = 2 * Math.PI * r;
    let off = 0;
    const arcs = parts.map(p => {
      const len = c * p.value / 100;
      const s = `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${p.color}" stroke-width="20"
        stroke-dasharray="${len.toFixed(2)} ${(c - len).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>`;
      off += len; return s;
    }).join('');
    return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${arcs}</svg>`;
  }

  /* ==========================================================================
     FAIXA DE INDICADORES + CARTÕES DA PÁGINA INICIAL
     ========================================================================== */
  function renderTicker() {
    const g = ext.global, f = ext.fng[0], usd = ext.fx.USD, eur = ext.fx.EUR;
    const btc = CR.byId('bitcoin');
    const items = [];   // [rótulo, valor, variação, explicação]
    if (g) {
      items.push(['Mercado cripto', CR.fmtCompact(g.total_market_cap?.usd), g.market_cap_change_percentage_24h_usd,
        'Valor somado de todas as criptomoedas e a variação nas últimas 24 horas']);
      items.push(['Volume (24h)', CR.fmtCompact(g.total_volume?.usd), null, 'Total negociado em criptomoedas nas últimas 24 horas']);
      items.push(['Dominância do Bitcoin', CR.nf2.format(g.market_cap_percentage?.btc || 0) + '%', null,
        'Fatia do Bitcoin no valor total do mercado cripto']);
    }
    if (f) items.push(['Medo & Ganância', `<i class="tk-dot" style="background:${fngColor(+f.value)}"></i>${f.value}/100 · ${FNG_PT[f.value_classification] || ''}`, null,
      'Índice de sentimento do mercado: 0 = medo extremo, 100 = ganância extrema']);
    if (usd) items.push([`${flagImg('us', 20)} Dólar`, nfBRL(usd.bid), usd.pct, 'Dólar comercial em reais e a variação do dia']);
    if (eur) items.push([`${flagImg('eu', 20)} Euro`, nfBRL(eur.bid), eur.pct, 'Euro em reais e a variação do dia']);
    if (btc) items.push(['Bitcoin', CR.fmtPrice(btc.current_price), btc.price_change_percentage_24h, 'Preço de 1 bitcoin e a variação em 24h']);
    $('#ticker').innerHTML = items.length
      ? `<div class="ticker-inner">${items.map(([k, v, ch, tip]) => `<div class="tk" title="${esc(tip)}">
          <span class="tk-l">${k}</span>
          <span class="tk-v"><b>${v}</b>${ch != null ? `<em class="${CR.cls(ch)}">${pct(ch)}</em>` : ''}</span></div>`).join('')}</div>`
      : '';
  }

  function renderHomeFx() {
    const el = $('#homeFxList');
    if (!el) return;
    const list = ['USD', 'EUR', 'GBP', 'ARS'].filter(c => ext.fx[c]);
    el.innerHTML = list.length ? list.map(code => {
      const c = currency(code), q = ext.fx[code];
      return `<li><a href="#/cambio" data-fx-pick="${code}">${flagImg(c.flag)}<span class="grow"><b>${code}</b><small>${esc(c.name)}</small></span>
        <span class="num"><b>${nfBRL(q.bid)}</b><small class="${CR.cls(q.pct)}">${pct(q.pct)}</small></span></a></li>`;
    }).join('') : '<li class="empty-note">Câmbio indisponível no momento.</li>';
  }

  function renderHomeFng() {
    const el = $('#homeFngBody');
    if (!el) return;
    const f = ext.fng[0];
    if (!f) { el.innerHTML = '<p class="empty-note">Índice indisponível no momento.</p>'; return; }
    const v = +f.value, prev = ext.fng[1] ? +ext.fng[1].value : null;
    el.className = 'fng-mini';
    el.innerHTML = `${gauge(v, 180)}<p class="fng-label" style="color:${fngColor(v)}">${FNG_PT[f.value_classification] || f.value_classification}</p>
      <p class="fng-sub">${prev != null ? `Ontem: ${prev} · ` : ''}0 = medo extremo, 100 = ganância extrema</p>`;
  }

  function renderHomeEvents() {
    const el = $('#homeEventsList');
    if (!el) return;
    const today = startOfToday();
    const next = buildEvents().filter(e => e.date >= today).slice(0, 4);
    el.innerHTML = next.map(e => `<li><a href="#/calendario">
      <span class="ev-date"><b>${e.date.getDate()}</b><small>${e.date.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</small></span>
      <span class="grow"><span class="ev-title">${esc(e.short || e.title)}</span><small>${countdown(e.date)}</small></span>
      <i class="ev-dot t-${e.type}"></i></a></li>`).join('');
  }

  /* ==========================================================================
     PÁGINA: NOTÍCIAS
     ========================================================================== */
  function newsCard(n) {
    const c = n.coin && CR.bySymbol(n.coin), sum = CR.nPlain(n);
    return `<article class="ncard" data-news="${esc(n.id)}" tabindex="0">
      <div class="ncard-img">${CR.art(n, { shape: 'card' })}${c ? CR.coinIcon(c, 'sm') : ''}<span class="ncard-cat">${esc(CATEGORY_LABEL[n.category] || 'Mercado')}</span></div>
      <div class="ncard-body">
        <div class="nr-meta">${CR.flag(n.country)} ${esc(CR.country(n).name)} ${CR.trTag(n)}</div>
        <h3>${esc(CR.nTitle(n))}</h3>
        ${sum ? `<p>${esc(sum)}</p>` : ''}
        <div class="ncard-foot"><span>${esc(n.source)} · ${CR.timeAgo(n.date)}</span>${CR.coinChangeHtml(n)}</div>
      </div></article>`;
  }

  /* ==========================================================================
     PÁGINA: NOTÍCIA (#/noticia/ID)
     ========================================================================== */
  const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const STEMS = { 'Criptografia': 'criptograf', 'Computação quântica': 'quantic', 'Tokenização': 'tokeniz', 'Chave privada': 'chaves? privad' };
  const TERMS = D.glossary.map(([term, text]) => {
    if (STEMS[term]) return { term, text, rx: new RegExp(`(^|[^a-z0-9])${STEMS[term]}`) };
    const names = [...term.matchAll(/[^()]+/g)].map(m => plain(m[0]).trim()).filter(x => x.length > 2);
    return { term, text, rx: new RegExp(`(^|[^a-z0-9])(${names.map(x => x.replace(/[.*+?^${}|[\]\\]/g, '\\$&')).join('|')})(s|es)?(?![a-z0-9])`) };
  }).filter(t => !['Token', 'Volume', 'Satoshi', 'Exchange'].includes(t.term));
  const termsIn = text => { const t = plain(text); return TERMS.filter(x => x.rx.test(t)).slice(0, 4); };

  function related(n) {
    const theme = CR.themeOf(n);
    const score = x => (x.coin && x.coin === n.coin ? 2 : 0) + (CR.themeOf(x) === theme ? 2 : 0) + (x.category === n.category ? 1 : 0);
    return CR.getNews().filter(x => x.id !== n.id).map((x, i) => ({ x, s: score(x) * 100 - i })).sort((a, b) => b.s - a.s).slice(0, 4).map(r => r.x);
  }
  function renderNoticia() {
    const root = $('#pageNoticia'), n = CR.findNews(decodeURIComponent(location.hash.split('/')[2] || ''));
    const back = '<a class="back-link" href="#/noticias">← Todas as notícias</a>';
    if (!n) {
      root.innerHTML = back + (CR.newsLoaded()
        ? '<section class="card article"><h1>Esta notícia já saiu da lista</h1><p>O cript-one guarda só as notícias mais recentes. Veja o que está acontecendo agora em Notícias.</p></section>'
        : '<p class="muted">Carregando notícia…</p>');
      return;
    }
    const foreign = n.lang !== 'pt', tr = CR.isTranslated(n);
    const lang = (CR.LANGS[n.lang] || 'idioma original').toLowerCase();
    const summary = CR.nSummary(n) || (foreign && !tr ? n.summary_orig : '');
    const lead = (foreign ? (tr ? n.lead_pt : n.lead_orig) : n.lead_orig) || '';
    const repeats = summary && lead && plain(lead).startsWith(plain(summary).slice(0, 40));
    const paras = [repeats ? '' : summary, lead].filter(Boolean);
    const terms = termsIn([n.title_pt, n.title_orig, n.summary_pt, n.lead_pt].filter(Boolean).join(' '));
    const c = n.coin && CR.bySymbol(n.coin), more = related(n);
    root.innerHTML = `${back}
      <div class="article-grid">
        <article class="card article">
          <div class="article-art">${CR.art(n, { shape: 'wide' })}</div>
          <div class="hero-tags"><span class="country-chip">${CR.flag(n.country)} ${esc(CR.country(n).full)}</span><span class="chip">${esc(CATEGORY_LABEL[n.category] || 'Mercado')}</span>${CR.trTag(n)}</div>
          <h1>${esc(CR.nTitle(n))}</h1>
          <p class="meta">Fonte: ${esc(n.source)}<span class="sep">|</span>${esc(CR.fmtDate(n.date))}</p>
          ${paras.length ? paras.map(p => `<p class="article-text">${esc(p)}</p>`).join('') : n.explain_pt ? '' : `<p class="article-text muted">${foreign && n.summary_orig ? 'O resumo em português está sendo preparado.' : `${esc(n.source)} não liberou um resumo desta matéria.`}</p>`}
          ${n.explain_pt ? `<section class="explain" aria-labelledby="explainTitle">
            <h2 id="explainTitle">${icon('info')} Entenda a notícia</h2>
            <p>${esc(n.explain_pt)}</p>
            <small>Texto explicativo escrito por IA a partir do título e do resumo. Pode conter erros: confira os detalhes na fonte.</small>
          </section>` : ''}
          <div class="article-cta">
            <a class="btn-primary link-btn" href="${esc(n.url)}" target="_blank" rel="noopener">${foreign ? `Ler original em ${esc(lang)}` : 'Ler matéria completa'} ${icon('arrow')}</a>
            <p>${foreign ? `A matéria completa está em ${esc(lang)}, no site ${esc(n.source)}. No Chrome ou no Edge, use a opção “Traduzir” do menu do navegador para ler em português.` : `A matéria completa está no site ${esc(n.source)}, em português.`}</p>
          </div>
          ${foreign && tr ? `<p class="note">Título original: ${esc(n.title_orig)}. A tradução é automática e pode ter imprecisões.</p>` : ''}
        </article>
        <aside class="article-side">
          ${c ? `<button type="button" class="card side-coin" data-coin="${esc(c.id)}">${CR.coinIcon(c)}<span class="grow"><b>${esc(c.name)}</b><small>ver gráfico</small></span>
            <span class="num"><b>${CR.fmtPrice(c.current_price)}</b><small class="${CR.cls(c.price_change_percentage_24h)}">${pct(c.price_change_percentage_24h)} em 24h</small></span></button>` : ''}
          <section class="card about-news"><h2>Sobre esta notícia</h2><dl>
            <dt>Fonte</dt><dd>${esc(n.source)}</dd>
            <dt>País</dt><dd>${CR.flag(n.country)} ${esc(CR.country(n).full)}</dd>
            <dt>Idioma original</dt><dd>${foreign ? esc(CR.LANGS[n.lang] || n.lang) : 'Português'}${foreign ? (tr ? ' · traduzido automaticamente' : ' · mostrando o original') : ''}</dd>
            <dt>Publicada</dt><dd>${esc(CR.fmtDate(n.date))}</dd></dl>
            <a class="link-small" href="${esc(n.url)}" target="_blank" rel="noopener">Abrir no site da fonte ${icon('arrow')}</a></section>
          ${terms.length ? `<section class="card terms"><h2>Para entender</h2><dl>${terms.map(t => `<dt>${esc(t.term)}</dt><dd>${esc(t.text)}</dd>`).join('')}</dl><a class="link-small" href="#/glossario">Glossário completo</a></section>` : ''}
        </aside>
      </div>
      ${more.length ? `<section><h2 class="more-title">Continue lendo</h2><div class="news-grid">${more.map(newsCard).join('')}</div></section>` : ''}`;
    document.title = CR.nTitle(n) + ' · cript-one';
  }

  /* ==========================================================================
     PÁGINAS: SOBRE E PRIVACIDADE (texto fixo no index.html; aqui só o contato)
     ========================================================================== */
  function renderSobre() {
    const s = D.site, links = [];
    if (s.email) links.push(`<a href="mailto:${esc(s.email)}">${esc(s.email)}</a>`);
    if (s.social.instagram) links.push(`<a href="https://instagram.com/${encodeURIComponent(s.social.instagram)}" target="_blank" rel="noopener">Instagram @${esc(s.social.instagram)}</a>`);
    if (s.social.tiktok) links.push(`<a href="https://www.tiktok.com/@${encodeURIComponent(s.social.tiktok)}" target="_blank" rel="noopener">TikTok @${esc(s.social.tiktok)}</a>`);
    links.push(`<a href="https://github.com/${esc(s.repo)}/issues/new" target="_blank" rel="noopener">Enviar mensagem pelo GitHub</a> (a mensagem fica pública)`);
    $('#contactList').innerHTML = links.map(l => `<li>${l}</li>`).join('');
    $('#teamCard').hidden = !s.team;
    $('#teamText').textContent = s.team;
  }

  function renderNoticias() {
    const root = $('#pageNoticias');
    if (!root.dataset.built) {
      root.dataset.built = '1';
      root.innerHTML = `
        <header class="page-head">
          <div><h1>Notícias</h1><p id="npStats">Carregando…</p></div>
          <div class="seg" id="npLang"><button type="button" data-np-lang="pt">Português</button><button type="button" data-np-lang="orig">Original</button></div>
        </header>
        <div class="toolbar">
          <div class="pills" id="npCats">${D.categories.map(c => `<button type="button" data-np-cat="${c.id}">${esc(c.label)}</button>`).join('')}</div>
          <div class="toolbar-right">
            <select id="npCountry" class="select" aria-label="País"></select>
            <select id="npSource" class="select" aria-label="Fonte"></select>
            <input id="npQ" class="input" type="search" placeholder="Filtrar notícias…" aria-label="Filtrar notícias">
          </div>
        </div>
        <div class="news-grid" id="npGrid"></div>
        <button type="button" class="action-btn more-news" id="npMore" hidden></button>
        <section class="card sources-card"><h2>Fontes</h2><p id="npSources" class="muted"></p>
          <p class="muted small">O cript-one mostra o título e um trecho do feed RSS público de cada site, sempre com link para a matéria completa. As traduções são automáticas.</p></section>`;
      $('#npQ').addEventListener('input', e => { ext.nf.q = e.target.value.trim().toLowerCase(); ext.nf.limit = 12; updateNoticias(); });
      $('#npCountry').addEventListener('change', e => { ext.nf.country = e.target.value; ext.nf.limit = 12; updateNoticias(); });
      $('#npSource').addEventListener('change', e => { ext.nf.source = e.target.value; ext.nf.limit = 12; updateNoticias(); });
      $('#npMore').addEventListener('click', () => { const from = ext.nf.limit; ext.nf.limit += 12; updateNoticias(); $$('#npGrid .ncard')[from]?.focus({ preventScroll: true }); });
    }
    updateNoticias();
  }
  function updateNoticias() {
    const root = $('#pageNoticias');
    if (!root || !root.dataset.built) return;
    const news = CR.getNews(), f = ext.nf;
    const countries = [...new Set(news.map(n => n.country))];
    const sources = [...new Set(news.map(n => n.source))].sort();
    const upd = CR.newsUpdatedAt();
    $('#npStats').textContent = news.length
      ? `${news.length} notícias de ${sources.length} fontes em ${countries.length} países${upd ? ' · atualizadas a cada hora, última ' + CR.timeAgo(upd).toLowerCase() : ''}`
      : (CR.newsLoaded() ? 'Nenhuma notícia disponível agora.' : 'Carregando…');
    $$('#npCats button').forEach(b => b.classList.toggle('active', b.dataset.npCat === f.cat));
    $$('#npLang button').forEach(b => b.classList.toggle('active', (b.dataset.npLang === 'pt') === CR.state.translated));
    const cSel = $('#npCountry'), sSel = $('#npSource');
    const setOpts = (el, html) => { if (el.dataset.html !== html) { el.dataset.html = html; el.innerHTML = html; } };
    setOpts(cSel, `<option value="">Todos os países</option>` + countries.map(c => `<option value="${c}" ${c === f.country ? 'selected' : ''}>${esc(CR.country({ country: c }).full)}</option>`).join(''));
    setOpts(sSel, `<option value="">Todas as fontes</option>` + sources.map(s => `<option ${s === f.source ? 'selected' : ''}>${esc(s)}</option>`).join(''));
    const list = news.filter(n => (f.cat === 'todas' || n.category === f.cat)
      && (!f.country || n.country === f.country) && (!f.source || n.source === f.source)
      && (!f.q || [n.title_orig, n.title_pt, n.summary_orig, n.summary_pt].filter(Boolean).join(' ').toLowerCase().includes(f.q)));
    $('#npGrid').innerHTML = list.length ? list.slice(0, f.limit).map(newsCard).join('')
      : `<p class="news-empty">${news.length ? 'Nenhuma notícia com esses filtros.' : 'As notícias aparecem aqui assim que o robô terminar a próxima atualização.'}</p>`;
    const left = list.length - f.limit;
    $('#npMore').hidden = left <= 0;
    $('#npMore').textContent = `Mostrar mais notícias (${Math.max(left, 0)})`;
    $('#npSources').innerHTML = sources.map(s => `<span class="chip">${esc(s)}</span>`).join(' ');
  }

  /* ==========================================================================
     PÁGINA: MERCADOS
     ========================================================================== */
  const MK_COLS = [
    ['market_cap_rank', '#', 'num hide-sm'], ['name', 'Moeda', ''], ['current_price', 'Preço', 'num'],
    ['price_change_percentage_1h_in_currency', '1h', 'num hide-sm'], ['price_change_percentage_24h', '24h', 'num'],
    ['price_change_percentage_7d_in_currency', '7d', 'num hide-sm'], ['market_cap', 'Cap. de mercado', 'num hide-md'],
    ['total_volume', 'Volume (24h)', 'num hide-md'], ['spark', 'Últimos 7 dias', 'num hide-md']
  ];
  function renderMercados() {
    const root = $('#pageMercados');
    if (!root.dataset.built) {
      root.dataset.built = '1';
      root.innerHTML = `
        <header class="page-head"><div><h1>Mercados</h1><p>As 100 maiores criptomoedas por valor de mercado, sem stablecoins. Atualiza a cada minuto.</p></div></header>
        <div class="stat-grid" id="mkStats"></div>
        <div class="card table-card">
          <div class="toolbar"><input id="mkQ" class="input" type="search" placeholder="Buscar moeda…" aria-label="Buscar moeda">
            <span class="muted small">Clique no cabeçalho para ordenar · clique na moeda para ver o gráfico</span></div>
          <div class="table-wrap"><table class="mk-table" id="mkTable"></table></div>
          <button type="button" class="link-more" id="mkMore">Mostrar todas <i data-icon="arrow"></i></button>
        </div>`;
      CR.hydrateIcons(root);
      $('#mkQ').addEventListener('input', e => { ext.mk.q = e.target.value.trim().toLowerCase(); updateMercados(); });
      $('#mkMore').addEventListener('click', () => { ext.mk.limit = ext.mk.limit >= 100 ? 50 : 100; updateMercados(); });
    }
    updateMercados();
  }
  function updateMercados() {
    const root = $('#pageMercados');
    if (!root || !root.dataset.built) return;
    const coins = CR.state.coins, g = ext.global;
    const up = coins.filter(c => c.price_change_percentage_24h > 0).length;
    const dom = g?.market_cap_percentage || {};
    $('#mkStats').innerHTML = `
      <div class="stat"><span>Capitalização total</span><b>${g ? CR.fmtCompact(g.total_market_cap.usd) : '—'}</b>${g ? `<em class="${CR.cls(g.market_cap_change_percentage_24h_usd)}">${pct(g.market_cap_change_percentage_24h_usd)} em 24h</em>` : ''}</div>
      <div class="stat"><span>Volume negociado (24h)</span><b>${g ? CR.fmtCompact(g.total_volume.usd) : '—'}</b><em class="muted">${g ? CR.nf2.format(g.active_cryptocurrencies).replace(',00', '') + ' moedas ativas' : ''}</em></div>
      <div class="stat"><span>Dominância</span><b>BTC ${CR.nf2.format(dom.btc || 0)}%</b>
        <div class="dom-bar"><i style="width:${dom.btc || 0}%;background:#f7931a"></i><i style="width:${dom.eth || 0}%;background:#627eea"></i></div>
        <em class="muted">ETH ${CR.nf2.format(dom.eth || 0)}% · outras ${CR.nf2.format(100 - (dom.btc || 0) - (dom.eth || 0))}%</em></div>
      <div class="stat"><span>Moedas em alta (24h)</span><b>${coins.length ? `${up} de ${coins.length}` : '—'}</b>
        <div class="dom-bar"><i style="width:${coins.length ? up / coins.length * 100 : 0}%;background:#22c55e"></i><i style="width:${coins.length ? 100 - up / coins.length * 100 : 0}%;background:#ef4444"></i></div></div>`;

    const { sort, dir, q, limit } = ext.mk;
    let list = coins.filter(c => !q || c.name.toLowerCase().includes(q) || c.symbol.toLowerCase().includes(q));
    list = [...list].sort((a, b) => {
      const va = sort === 'name' ? a.name.toLowerCase() : (a[sort] ?? -Infinity), vb = sort === 'name' ? b.name.toLowerCase() : (b[sort] ?? -Infinity);
      return (va > vb ? 1 : va < vb ? -1 : 0) * dir;
    });
    const shown = list.slice(0, limit);
    const favs = CR.state.favorites;
    $('#mkTable').innerHTML = `<thead><tr><th></th>${MK_COLS.map(([k, label, c]) =>
      `<th class="${c} ${k === sort ? 'sorted' : ''}" ${k === sort ? `aria-sort="${dir > 0 ? 'ascending' : 'descending'}"` : ''}>${k === 'spark' ? label : `<button type="button" data-mk-sort="${k}">${label}${k === sort ? (dir > 0 ? ' ↑' : ' ↓') : ''}</button>`}</th>`).join('')}</tr></thead>
      <tbody>${shown.map(c => `<tr data-coin="${esc(c.id)}">
        <td><button type="button" class="star ${favs.includes(c.id) ? 'on' : ''}" data-mk-fav="${esc(c.id)}" aria-label="Favoritar">${icon('star')}</button></td>
        <td class="num muted hide-sm">${c.market_cap_rank ?? '—'}</td>
        <td><button type="button" class="mk-name" data-coin="${esc(c.id)}">${CR.coinIcon(c, 'sm')}<b>${esc(c.name)}</b><small>${esc(c.symbol.toUpperCase())}</small></button></td>
        <td class="num"><b>${CR.fmtPrice(c.current_price)}</b></td>
        <td class="num hide-sm ${CR.cls(c.price_change_percentage_1h_in_currency)}">${pct(c.price_change_percentage_1h_in_currency)}</td>
        <td class="num ${CR.cls(c.price_change_percentage_24h)}">${pct(c.price_change_percentage_24h)}</td>
        <td class="num hide-sm ${CR.cls(c.price_change_percentage_7d_in_currency)}">${pct(c.price_change_percentage_7d_in_currency)}</td>
        <td class="num hide-md">${CR.fmtCompact(c.market_cap)}</td>
        <td class="num hide-md">${CR.fmtCompact(c.total_volume)}</td>
        <td class="hide-md">${sparkline(c.sparkline_in_7d?.price)}</td></tr>`).join('')}</tbody>`;
    if (!coins.length) $('#mkTable').innerHTML = '<tbody><tr><td class="muted">Carregando cotações…</td></tr></tbody>';
    const more = $('#mkMore');
    more.hidden = list.length <= 50;
    more.firstChild.textContent = ext.mk.limit >= 100 ? 'Mostrar menos ' : 'Mostrar todas ';
  }

  /* ==========================================================================
     PÁGINA: CÂMBIO
     ========================================================================== */
  function renderCambio() {
    const root = $('#pageCambio');
    if (!root.dataset.built) {
      root.dataset.built = '1';
      const opts = ['BRL', ...D.currencies.map(c => c.code)].map(c => `<option value="${c}">${c} — ${esc(currency(c).name)}</option>`).join('');
      root.innerHTML = `
        <header class="page-head"><div><h1>Câmbio</h1><p>As principais moedas do mundo em relação ao real (R$) · <span id="fxUpd">carregando…</span></p></div></header>
        <div class="fx-top">
          <section class="card fx-conv">
            <h2>Conversor de moedas</h2>
            <div class="conv-row">
              <label>Valor<input id="cvAmount" class="input" type="number" min="0" step="any" value="${ext.conv.amount}"></label>
              <label>De<select id="cvFrom" class="select">${opts}</select></label>
              <button type="button" class="icon-btn swap" id="cvSwap" aria-label="Inverter moedas">⇄</button>
              <label>Para<select id="cvTo" class="select">${opts}</select></label>
            </div>
            <div class="conv-result" id="cvResult">—</div>
            <p class="muted small">Cotação comercial. No cartão ou em casas de câmbio entram spread e IOF, então o valor final é maior.</p>
          </section>
          <section class="card fx-crypto"><h2>Cripto em reais</h2><ul class="mini-fx" id="fxCrypto"></ul></section>
        </div>
        <div class="fx-grid" id="fxGrid"></div>
        <section class="card fx-chart-card">
          <div class="card-head"><h2 id="fxChartTitle">Dólar americano</h2>
            <div class="range-tabs" id="fxRanges">${[[7, '7D'], [30, '30D'], [90, '90D'], [365, '1A']].map(([d, l]) => `<button type="button" data-fx-range="${d}">${l}</button>`).join('')}</div></div>
          <div class="fx-chart-stats" id="fxChartStats"></div>
          <div class="chart fx-chart" id="fxChart"><div class="chart-loading">Carregando…</div></div>
        </section>
        <section class="card"><h2>Quanto vale R$ 1,00</h2><div class="inv-grid" id="fxInverse"></div></section>
        <p class="muted small source-note" id="fxSrc"></p>`;
      $('#cvFrom').value = ext.conv.from; $('#cvTo').value = ext.conv.to;
      $('#cvAmount').addEventListener('input', e => { ext.conv.amount = parseFloat(e.target.value) || 0; updateConverter(); });
      $('#cvFrom').addEventListener('change', e => { ext.conv.from = e.target.value; updateConverter(); });
      $('#cvTo').addEventListener('change', e => { ext.conv.to = e.target.value; updateConverter(); });
      $('#cvSwap').addEventListener('click', () => {
        [ext.conv.from, ext.conv.to] = [ext.conv.to, ext.conv.from];
        $('#cvFrom').value = ext.conv.from; $('#cvTo').value = ext.conv.to; updateConverter();
      });
      let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => CR.currentRoute() === 'cambio' && drawFxChart(), 150); });
    }
    updateCambio();
  }
  const rateBRL = code => code === 'BRL' ? 1 : ext.fx[code]?.bid;
  function updateConverter() {
    const a = rateBRL(ext.conv.from), b = rateBRL(ext.conv.to), el = $('#cvResult');
    if (!el) return;
    if (!a || !b) { el.textContent = 'Cotação indisponível para esse par.'; return; }
    const v = ext.conv.amount * a / b, to = currency(ext.conv.to);
    el.innerHTML = `<small>${CR.nf2.format(ext.conv.amount)} ${esc(ext.conv.from)} =</small>
      <b>${to.symbol} ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: v < 1 ? 6 : 2 })}</b>
      <small>1 ${esc(ext.conv.from)} = ${(a / b).toLocaleString('pt-BR', { maximumFractionDigits: 6 })} ${esc(ext.conv.to)}</small>`;
  }
  function updateCambio() {
    const root = $('#pageCambio');
    if (!root || !root.dataset.built) return;
    const has = Object.keys(ext.fx).length;
    $('#fxUpd').textContent = has ? `atualizado às ${ext.fxUpdated.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : 'cotações indisponíveis no momento';
    $('#fxGrid').innerHTML = D.currencies.map(c => {
      const q = ext.fx[c.code];
      if (!q) return '';
      return `<button type="button" class="fx-card ${c.code === ext.fxSel ? 'active' : ''}" data-fx-pick="${c.code}">
        <div class="fx-head">${flagImg(c.flag)}<span><b>${c.code}</b><small>${esc(c.name)}</small></span></div>
        <div class="fx-price">${nfBRL(q.bid)}</div>
        <div class="fx-foot"><span class="${CR.cls(q.pct)}">${pct(q.pct)}</span>
        ${q.high && q.bid >= 0.1 ? `<small><span>mín ${nfBRL(q.low)}</span><span>máx ${nfBRL(q.high)}</span></small>` : q.high ? '<small>hoje</small>' : '<small>fechamento do dia</small>'}</div></button>`;
    }).join('') || '<p class="news-empty">Não foi possível carregar o câmbio agora. Tente recarregar a página em instantes.</p>';
    $('#fxInverse').innerHTML = D.currencies.filter(c => ext.fx[c.code]).map(c =>
      `<div>${flagImg(c.flag, 20)}<span>${c.code}</span><b>${(1 / ext.fx[c.code].bid).toLocaleString('pt-BR', { maximumFractionDigits: c.code === 'JPY' || c.code === 'ARS' || c.code === 'CLP' ? 2 : 4 })}</b></div>`).join('');
    const usd = ext.fx.USD?.bid;
    $('#fxCrypto').innerHTML = usd ? ['bitcoin', 'ethereum', 'solana', 'ripple'].map(CR.byId).filter(Boolean).map(c =>
      `<li><a href="#/" data-coin="${esc(c.id)}">${CR.coinIcon(c, 'sm')}<span class="grow"><b>${esc(c.symbol.toUpperCase())}</b><small>${esc(c.name)}</small></span>
       <span class="num"><b>${nfBRL(c.current_price * usd)}</b><small class="${CR.cls(c.price_change_percentage_24h)}">${pct(c.price_change_percentage_24h)}</small></span></a></li>`).join('')
      : '<li class="empty-note">Carregando…</li>';
    $('#fxSrc').textContent = has ? `Fonte do câmbio: ${ext.fxSource}. Criptomoedas convertidas pelo dólar comercial.` : '';
    $$('#fxRanges button').forEach(b => b.classList.toggle('active', +b.dataset.fxRange === ext.fxRange));
    updateConverter();
    drawFxChart();
  }
  let fxToken = 0;
  async function drawFxChart() {
    const code = ext.fxSel, days = ext.fxRange, box = $('#fxChart');
    if (!box) return;
    const c = currency(code);
    $('#fxChartTitle').innerHTML = `${flagImg(c.flag)} ${esc(c.name)} <span class="muted">(${code}/BRL)</span>`;
    const token = ++fxToken;
    const pts = await loadFxHist(code, days);
    if (token !== fxToken) return;
    const dfmt = t => new Date(t).toLocaleDateString('pt-BR', days > 90 ? { month: 'short', year: '2-digit' } : { day: '2-digit', month: '2-digit' });
    lineChart(box, pts, {
      fmtY: v => v.toLocaleString('pt-BR', { minimumFractionDigits: v < 1 ? 4 : 2, maximumFractionDigits: v < 1 ? 4 : 2 }),
      fmtX: dfmt,
      fmtTip: p => `<b>${nfBRL(p.v)}</b><small>${new Date(p.t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })}</small>`
    });
    if (pts && pts.length > 1) {
      const vals = pts.map(p => p.v), ch = (vals[vals.length - 1] / vals[0] - 1) * 100;
      $('#fxChartStats').innerHTML = `<span>Variação no período <b class="${CR.cls(ch)}">${pct(ch)}</b></span>
        <span>Mínima <b>${nfBRL(Math.min(...vals))}</b></span><span>Máxima <b>${nfBRL(Math.max(...vals))}</b></span>`;
    } else $('#fxChartStats').innerHTML = '';
  }

  /* ==========================================================================
     PÁGINA: ANÁLISES (geradas automaticamente a partir dos dados)
     ========================================================================== */
  function heatColor(v) {
    const x = Math.max(-10, Math.min(10, v || 0)) / 10;
    return x >= 0 ? `rgba(34,197,94,${0.15 + x * 0.65})` : `rgba(239,68,68,${0.15 - x * 0.65})`;
  }
  /* O dia em um parágrafo: usado em Análises e na página inicial */
  function marketSummary() {
    const coins = CR.state.coins, g = ext.global, f = ext.fng;
    if (!coins.length) return '';
    const btc = CR.byId('bitcoin'), eth = CR.byId('ethereum');
    const up24 = coins.filter(c => c.price_change_percentage_24h > 0).length;
    const g24 = coins.filter(c => c.price_change_percentage_24h != null).sort((a, b) => b.price_change_percentage_24h - a.price_change_percentage_24h);
    const best = g24[0], worst = g24[g24.length - 1];
    const fv = f[0] ? +f[0].value : null;
    const mood = fv == null ? '' : fv < 25 ? 'medo extremo' : fv < 45 ? 'medo' : fv < 55 ? 'neutralidade' : fv < 75 ? 'ganância' : 'ganância extrema';
    const fWeek = f.length >= 8 ? f.slice(0, 7).reduce((t, x) => t + +x.value, 0) / 7 : null;
    return [
      g ? `O mercado cripto soma <b>${CR.fmtCompact(g.total_market_cap.usd)}</b> em valor de mercado, ${g.market_cap_change_percentage_24h_usd >= 0 ? 'alta' : 'queda'} de <b class="${CR.cls(g.market_cap_change_percentage_24h_usd)}">${pct(g.market_cap_change_percentage_24h_usd)}</b> nas últimas 24 horas.` : '',
      btc ? `O Bitcoin é negociado a <b>${CR.fmtPrice(btc.current_price)}</b> (<span class="${CR.cls(btc.price_change_percentage_24h)}">${pct(btc.price_change_percentage_24h)}</span> no dia, <span class="${CR.cls(btc.price_change_percentage_7d_in_currency)}">${pct(btc.price_change_percentage_7d_in_currency)}</span> na semana)${g ? ` e responde por ${CR.nf2.format(g.market_cap_percentage.btc)}% do mercado` : ''}.` : '',
      eth ? `O Ethereum está em <b>${CR.fmtPrice(eth.current_price)}</b> (<span class="${CR.cls(eth.price_change_percentage_24h)}">${pct(eth.price_change_percentage_24h)}</span> em 24h).` : '',
      `Entre as ${coins.length} maiores criptomoedas, <b>${up24} subiram</b> e <b>${coins.length - up24} caíram</b> no dia.`,
      best && worst ? `Maior alta: <b>${esc(best.name)}</b> (<span class="up">${pct(best.price_change_percentage_24h)}</span>); maior queda: <b>${esc(worst.name)}</b> (<span class="down">${pct(worst.price_change_percentage_24h)}</span>).` : '',
      fv != null ? `O índice de Medo & Ganância marca <b style="color:${fngColor(fv)}">${fv}</b>, indicando <b>${mood}</b>${fWeek != null ? ` (média de 7 dias: ${Math.round(fWeek)})` : ''}.` : ''
    ].filter(Boolean).join(' ');
  }
  function renderHomeSummary() {
    const text = marketSummary();
    $('#homeSummary').hidden = !text;
    $('#homeSummaryText').innerHTML = text;
    $('#homeSummaryTime').textContent = CR.state.updatedAt ? `Preços das ${CR.when(CR.state.updatedAt)}` : '';
  }
  /* "Resumo de ontem" (IA, uma vez por dia) e resumões das fontes */
  const dayName = iso => { const s = new Date(iso + 'T12:00:00-03:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }); return s[0].toUpperCase() + s.slice(1); };
  function recapHtml() {
    const days = ext.recap?.days || [], [y, ...older] = days, rounds = CR.getRoundups().slice(0, 6);
    const link = it => CR.findNews(it.id) ? `#/noticia/${encodeURIComponent(it.id)}` : it.url;
    const ext_ = it => CR.findNews(it.id) ? '' : ' target="_blank" rel="noopener"';
    const list = d => `<ol class="recap-list">${d.items.map(it => `<li><p>${esc(it.text)}</p>
        <a href="${esc(link(it))}"${ext_(it)}>${esc(it.source)}: ${esc(it.title)}</a></li>`).join('')}</ol>`;
    const recap = y ? `<section class="card recap">
        <div class="card-head"><h2>Resumo de ontem</h2><span class="upd-tag">${esc(dayName(y.date))}</span></div>
        <p class="recap-intro">${esc(y.intro)}</p>${list(y)}
        <p class="recap-note">Escrito por IA a partir das ${y.count} notícias do dia. Pode conter erros: confira cada notícia na fonte.</p>
        ${older.length ? `<details class="recap-older"><summary>Dias anteriores</summary>${older.map(d => `<h3>${esc(dayName(d.date))}</h3><p class="recap-intro">${esc(d.intro)}</p>${list(d)}`).join('')}</details>` : ''}
      </section>` : `<section class="card recap"><div class="card-head"><h2>Resumo de ontem</h2></div>
        <p class="muted">${ext.recapLoaded ? 'O resumo de ontem fica pronto na primeira atualização depois da meia-noite.' : 'Carregando…'}</p></section>`;
    const src = rounds.length ? `<section class="card"><div class="card-head"><h2>Resumões das fontes</h2><span class="upd-tag">o dia segundo cada site</span></div>
        <ul class="round-list">${rounds.map(n => `<li><a href="#/noticia/${encodeURIComponent(n.id)}">${CR.flag(n.country)} <b>${esc(CR.nTitle(n))}</b></a>
          <small>${esc(n.source)} · ${CR.timeAgo(n.date)}</small></li>`).join('')}</ul></section>` : '';
    return recap + src;
  }
  async function loadRecap() {
    ext.recap = await CR.loadData('recap.json');
    ext.recapLoaded = true;
    refreshPage(['analises']);
  }

  function renderAnalises() {
    const root = $('#pageAnalises');
    const coins = CR.state.coins, g = ext.global, f = ext.fng;
    if (!coins.length) { root.innerHTML = '<header class="page-head"><div><h1>Análises</h1><p>Carregando dados do mercado…</p></div></header>'; return; }
    const up24 = coins.filter(c => c.price_change_percentage_24h > 0).length;
    const up7 = coins.filter(c => c.price_change_percentage_7d_in_currency > 0).length;
    const by = k => [...coins].filter(c => c[k] != null).sort((a, b) => b[k] - a[k]);
    const g7 = by('price_change_percentage_7d_in_currency');
    const vol = [...coins].filter(c => c.high_24h && c.low_24h && c.current_price)
      .map(c => ({ c, r: (c.high_24h - c.low_24h) / c.current_price * 100 })).sort((a, b) => b.r - a.r).slice(0, 8);
    const fv = f[0] ? +f[0].value : null;

    const summary = marketSummary();

    const heat = coins.slice(0, 40);
    const dom = g?.market_cap_percentage || {};
    const domParts = [
      { label: 'Bitcoin', value: dom.btc || 0, color: '#f7931a' },
      { label: 'Ethereum', value: dom.eth || 0, color: '#627eea' },
      ...Object.entries(dom).filter(([k]) => k !== 'btc' && k !== 'eth').slice(0, 3)
        .map(([k, v], i) => ({ label: k.toUpperCase(), value: v, color: ['#14b8a6', '#a855f7', '#eab308'][i] }))
    ];
    domParts.push({ label: 'Outras', value: Math.max(0, 100 - domParts.reduce((s, p) => s + p.value, 0)), color: '#334155' });

    const hist = f.slice(0, 30).reverse();
    root.innerHTML = `
      <header class="page-head"><div><h1>Análises</h1><p>Leituras automáticas do mercado, calculadas com as cotações mais recentes. Não são recomendação de investimento.</p></div></header>
      <section class="card summary-card"><div class="card-head"><h2>Resumo do mercado agora</h2><span class="upd-tag">Gerado automaticamente</span></div><p>${summary}</p></section>
      ${recapHtml()}

      <div class="an-grid">
        <section class="card"><div class="card-head"><h2>Medo &amp; Ganância</h2><a class="link-small" href="https://alternative.me/crypto/fear-and-greed-index/" target="_blank" rel="noopener">Fonte</a></div>
          ${fv != null ? `<div class="fng-big">${gauge(fv, 240)}<p class="fng-label" style="color:${fngColor(fv)}">${FNG_PT[f[0].value_classification] || ''}</p></div>
          <div class="fng-hist" aria-label="Últimos 30 dias">${hist.map(x => `<i title="${new Date(x.timestamp * 1000).toLocaleDateString('pt-BR')}: ${x.value}" style="height:${x.value}%;background:${fngColor(+x.value)}"></i>`).join('')}</div>
          <p class="muted small">Últimos 30 dias. O índice combina volatilidade, volume, redes sociais e dominância: valores baixos indicam medo; altos, euforia.</p>`
          : '<p class="muted">Índice indisponível no momento.</p>'}
        </section>
        <section class="card"><div class="card-head"><h2>Dominância de mercado</h2></div>
          ${g ? `<div class="donut-wrap">${donut(domParts)}<ul class="legend">${domParts.map(p => `<li><i style="background:${p.color}"></i>${esc(p.label)}<b>${CR.nf2.format(p.value)}%</b></li>`).join('')}</ul></div>
          <p class="muted small">Quando a dominância do Bitcoin sobe, o dinheiro tende a se concentrar nele; quando cai, as altcoins ganham espaço.</p>` : '<p class="muted">Carregando…</p>'}
        </section>
      </div>

      <section class="card"><div class="card-head"><h2>Mapa de calor — 40 maiores (24h)</h2><span class="muted small">verde = alta · vermelho = queda</span></div>
        <div class="heatmap">${heat.map((c, i) => `<button type="button" class="tile ${i < 2 ? 'big' : i < 6 ? 'mid' : ''}" data-coin="${esc(c.id)}" style="background:${heatColor(c.price_change_percentage_24h)}">
          <b>${esc(c.symbol.toUpperCase())}</b><span>${pct(c.price_change_percentage_24h)}</span><small>${CR.fmtPrice(c.current_price)}</small></button>`).join('')}</div>
      </section>

      <div class="an-grid three">
        <section class="card"><h2>Amplitude do mercado</h2>
          ${[['24 horas', up24], ['7 dias', up7]].map(([l, u]) => `<div class="breadth"><div class="breadth-head"><span>${l}</span><span><b class="up">${u} sobem</b> · <b class="down">${coins.length - u} caem</b></span></div>
            <div class="dom-bar"><i style="width:${u / coins.length * 100}%;background:#22c55e"></i><i style="width:${100 - u / coins.length * 100}%;background:#ef4444"></i></div></div>`).join('')}
          <p class="muted small">Mostra se o movimento é geral ou concentrado em poucas moedas.</p></section>
        <section class="card"><h2>Destaques da semana (7d)</h2>
          <ul class="rank">${g7.slice(0, 4).map(c => rankRow(c, c.price_change_percentage_7d_in_currency)).join('')}</ul>
          <ul class="rank">${g7.slice(-4).reverse().map(c => rankRow(c, c.price_change_percentage_7d_in_currency)).join('')}</ul></section>
        <section class="card"><h2>Mais voláteis hoje</h2>
          <ul class="rank">${vol.map(({ c, r }) => `<li tabindex="0" data-coin="${esc(c.id)}">${CR.coinIcon(c, 'sm')}<span class="grow">${esc(c.name)}</span><b>${CR.nf2.format(r)}%</b></li>`).join('')}</ul>
          <p class="muted small">Diferença entre a máxima e a mínima das últimas 24h, em % do preço.</p></section>
      </div>`;
  }
  const rankRow = (c, v) => `<li tabindex="0" data-coin="${esc(c.id)}">${CR.coinIcon(c, 'sm')}<span class="grow">${esc(c.name)}</span><b class="${CR.cls(v)}">${pct(v)}</b></li>`;

  /* ==========================================================================
     PÁGINA: CALENDÁRIO
     ========================================================================== */
  const EV_TYPES = { eua: 'Juros EUA', brasil: 'Juros Brasil', cripto: 'Cripto', derivativos: 'Vencimentos' };
  function lastFriday(y, m) {
    const d = new Date(y, m + 1, 0);
    while (d.getDay() !== 5) d.setDate(d.getDate() - 1);
    return d;
  }
  function buildEvents() {
    const ev = [];
    const fmtRange = (a, b) => `${parseDay(a).getDate()} e ${parseDay(b).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}`;
    D.calendar.fomc.meetings.forEach(([a, b, kind]) => ev.push({
      date: parseDay(b), type: 'eua',
      title: kind === 'strategy' ? 'Fed: reunião de estratégia (sem decisão de juros)' : 'Fed decide os juros dos EUA (FOMC)',
      short: kind === 'strategy' ? 'Fed: reunião de estratégia' : 'Decisão de juros do Fed',
      desc: `Reunião do FOMC em ${fmtRange(a, b)}. ${kind === 'strategy' ? 'Encontro dedicado à estratégia de política monetária, sem anúncio de juros.' : 'Decisão divulgada às 14h de Nova York, seguida de entrevista do presidente do Fed. Juros mais altos nos EUA costumam pesar sobre as criptomoedas.'}`,
      src: D.calendar.fomc.source
    }));
    D.calendar.copom.meetings.forEach(([a, b]) => ev.push({
      date: parseDay(b), type: 'brasil', title: 'Copom decide a taxa Selic', short: 'Decisão da Selic (Copom)',
      desc: `Reunião do Copom em ${fmtRange(a, b)}. A decisão sai no fim da tarde do segundo dia e mexe com o dólar e com investimentos no Brasil.`,
      src: D.calendar.copom.source
    }));
    const now = new Date();
    for (let i = 0; i < 13; i++) {
      const y = now.getFullYear(), m = now.getMonth() + i;
      const d = lastFriday(y + Math.floor(m / 12), m % 12);
      const quarterly = [2, 5, 8, 11].includes(d.getMonth());
      ev.push({
        date: d, type: 'derivativos',
        title: `Vencimento ${quarterly ? 'trimestral ' : ''}de opções de Bitcoin e Ether`,
        short: `Vencimento ${quarterly ? 'trimestral ' : ''}de opções`,
        desc: `Contratos mensais de opções vencem na última sexta-feira do mês (às 5h de Brasília na Deribit, a maior bolsa de opções cripto).${quarterly ? ' Os vencimentos trimestrais costumam ser os maiores do ano e podem aumentar a volatilidade.' : ''}`,
        src: 'https://www.deribit.com/'
      });
    }
    // Halving do Bitcoin (estimativa a partir da altura atual do bloco)
    const h = ext.tipHeight;
    const next = h ? Math.ceil((h + 1) / 210000) * 210000 : 1050000;
    const date = h ? new Date(Date.now() + (next - h) * 600e3) : new Date(2028, 3, 15);
    date.setHours(0, 0, 0, 0);
    ev.push({
      date, type: 'cripto', title: `Próximo halving do Bitcoin (bloco ${next.toLocaleString('pt-BR')})`, short: 'Halving do Bitcoin (estimativa)',
      desc: h ? `Faltam ${(next - h).toLocaleString('pt-BR')} blocos (bloco atual: ${h.toLocaleString('pt-BR')}). A data é estimada considerando 10 minutos por bloco; a recompensa dos mineradores cairá de 3,125 para 1,5625 BTC.`
        : 'Data aproximada. A recompensa dos mineradores cairá de 3,125 para 1,5625 BTC.',
      src: 'https://mempool.space/'
    });
    return ev.sort((a, b) => a.date - b.date);
  }
  function countdown(d) {
    const n = daysBetween(startOfToday(), d);
    return n === 0 ? 'Hoje' : n === 1 ? 'Amanhã' : n < 0 ? `Há ${-n} dias` : `Em ${n} dias`;
  }
  function gcalLink(e) {
    const a = e.date, b = new Date(a.getTime() + 864e5);
    const f = d => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(e.title)}&dates=${f(a)}/${f(b)}&details=${encodeURIComponent(e.desc + ' (via cript-one)')}`;
  }
  function renderCalendario() {
    const root = $('#pageCalendario');
    const all = buildEvents(), today = startOfToday();
    if (!ext.cal.month) ext.cal.month = new Date(today.getFullYear(), today.getMonth(), 1);
    const m = ext.cal.month, y = m.getFullYear(), mo = m.getMonth();
    const type = ext.cal.type;
    const byType = all.filter(e => type === 'todos' || e.type === type);
    const firstDow = new Date(y, mo, 1).getDay(), daysIn = new Date(y, mo + 1, 0).getDate();
    let cells = '';
    for (let i = 0; i < firstDow; i++) cells += '<span class="cal-cell empty"></span>';
    for (let d = 1; d <= daysIn; d++) {
      const date = new Date(y, mo, d);
      const evs = byType.filter(e => +e.date === +date);
      cells += `<button type="button" class="cal-cell ${+date === +today ? 'today' : ''} ${ext.cal.day && +ext.cal.day === +date ? 'sel' : ''} ${evs.length ? 'has' : ''}" data-cal-day="${isoDay(new Date(y, mo, d, 12))}">
        <span>${d}</span><span class="dots">${evs.map(e => `<i class="ev-dot t-${e.type}"></i>`).join('')}</span></button>`;
    }
    let list = byType.filter(e => e.date >= today);
    if (ext.cal.day) list = byType.filter(e => +e.date === +ext.cal.day);
    const groups = {};
    list.forEach(e => { const k = e.date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); (groups[k] = groups[k] || []).push(e); });
    root.innerHTML = `
      <header class="page-head"><div><h1>Calendário</h1><p>Eventos que costumam mexer com o mercado cripto e com o câmbio.</p></div></header>
      <div class="pills" id="calTypes">${[['todos', 'Todos'], ...Object.entries(EV_TYPES)].map(([k, l]) => `<button type="button" data-cal-type="${k}" class="${k === type ? 'active' : ''}">${k !== 'todos' ? `<i class="ev-dot t-${k}"></i>` : ''}${l}</button>`).join('')}</div>
      <div class="cal-layout">
        <section class="card cal-month">
          <div class="cal-nav"><button type="button" class="icon-btn" data-cal-nav="-1" aria-label="Mês anterior">‹</button>
            <b>${(s => s[0].toUpperCase() + s.slice(1))(m.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }))}</b>
            <button type="button" class="icon-btn" data-cal-nav="1" aria-label="Próximo mês">›</button></div>
          <div class="cal-dow">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(d => `<span>${d}</span>`).join('')}</div>
          <div class="cal-days">${cells}</div>
          ${ext.cal.day ? '<button type="button" class="link-more" data-cal-clear>Ver todos os próximos eventos</button>' : ''}
        </section>
        <section class="cal-list">
          ${Object.keys(groups).length ? Object.entries(groups).map(([k, evs]) => `<h3 class="cal-group">${k}</h3>${evs.map(e => `
            <article class="card ev">
              <div class="ev-date big"><b>${e.date.getDate()}</b><small>${e.date.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')}</small></div>
              <div class="grow"><div class="ev-meta"><span class="ev-tag t-${e.type}">${EV_TYPES[e.type]}</span><span class="muted">${countdown(e.date)}</span></div>
                <h4>${esc(e.title)}</h4><p>${esc(e.desc)}</p>
                <div class="ev-links"><a href="${gcalLink(e)}" target="_blank" rel="noopener">+ Google Agenda</a><a href="${e.src}" target="_blank" rel="noopener">Fonte oficial</a></div></div>
            </article>`).join('')}`).join('') : '<p class="news-empty">Nenhum evento nesse dia.</p>'}
        </section>
      </div>
      <p class="muted small source-note">Datas do Fed: calendário revisado publicado em 12/11/2026. Datas do Copom: calendário oficial do Banco Central para 2027. Vencimentos e halving são calculados automaticamente.</p>`;
  }

  /* ==========================================================================
     PÁGINA: GLOSSÁRIO
     ========================================================================== */
  function renderGlossario() {
    const root = $('#pageGlossario');
    if (!root.dataset.built) {
      root.dataset.built = '1';
      root.innerHTML = `
        <header class="page-head"><div><h1>Glossário cripto</h1><p>Os termos mais usados no mercado de criptomoedas, explicados de forma simples.</p></div>
          <input id="glQ" class="input" type="search" placeholder="Buscar termo…" aria-label="Buscar termo"></header>
        <div class="gloss" id="glList"></div>`;
      $('#glQ').addEventListener('input', e => { ext.glossQ = e.target.value.trim().toLowerCase(); renderGlossario(); });
    }
    const q = ext.glossQ;
    const list = D.glossary.filter(([t, d]) => !q || (t + ' ' + d).toLowerCase().includes(q));
    const groups = {};
    list.forEach(([t, d]) => { const k = t[0].toUpperCase(); (groups[k] = groups[k] || []).push([t, d]); });
    $('#glList').innerHTML = Object.keys(groups).length ? Object.entries(groups).map(([k, items]) =>
      `<section class="gloss-group"><h2>${k}</h2>${items.map(([t, d]) => `<div class="card gloss-item"><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join('')}</section>`).join('')
      : '<p class="news-empty">Nenhum termo encontrado.</p>';
  }

  /* ==========================================================================
     REGISTRO DAS PÁGINAS E EVENTOS
     ========================================================================== */
  const pages = {
    noticias: { render: renderNoticias },
    mercados: { render: renderMercados },
    cambio: { render: renderCambio },
    analises: { render: renderAnalises },
    calendario: { render: renderCalendario },
    glossario: { render: renderGlossario },
    noticia: { render: renderNoticia },
    sobre: { render: renderSobre }
  };
  CR.pages = pages;
  CR.onNews = () => {
    if (CR.currentRoute() === 'noticias') updateNoticias();
    if (CR.currentRoute() === 'noticia') renderNoticia();
    if (CR.currentRoute() === 'analises') renderAnalises();
  };
  CR.onMarkets = () => {
    renderTicker(); renderHomeSummary();
    const r = CR.currentRoute();
    if (r === 'mercados') updateMercados();
    if (r === 'analises') renderAnalises();
    if (r === 'cambio') updateCambio();
    if (r === 'noticia') renderNoticia();
  };

  document.addEventListener('click', e => {
    const t = e.target;
    const pick = t.closest('[data-fx-pick]');
    if (pick) {
      ext.fxSel = pick.dataset.fxPick;
      if (CR.currentRoute() === 'cambio') { e.preventDefault(); updateCambio(); $('#fxChart').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      return;
    }
    const range = t.closest('[data-fx-range]');
    if (range) { ext.fxRange = +range.dataset.fxRange; updateCambio(); return; }
    const sort = t.closest('[data-mk-sort]');
    if (sort) {
      const k = sort.dataset.mkSort;
      ext.mk.dir = ext.mk.sort === k ? -ext.mk.dir : (k === 'name' || k === 'market_cap_rank' ? 1 : -1);
      ext.mk.sort = k; updateMercados();
      $(`#mkTable [data-mk-sort="${k}"]`)?.focus({ preventScroll: true }); return;
    }
    const fav = t.closest('[data-mk-fav]');
    if (fav) { e.stopPropagation(); CR.toggleFavorite(fav.dataset.mkFav); updateMercados(); return; }
    const cat = t.closest('[data-np-cat]');
    if (cat) { ext.nf.cat = cat.dataset.npCat; ext.nf.limit = 12; updateNoticias(); return; }
    const lang = t.closest('[data-np-lang]');
    if (lang) { CR.setLanguage(lang.dataset.npLang === 'pt'); return; }
    const ct = t.closest('[data-cal-type]');
    if (ct) { ext.cal.type = ct.dataset.calType; renderCalendario(); return; }
    const nav = t.closest('[data-cal-nav]');
    if (nav) { const m = ext.cal.month; ext.cal.month = new Date(m.getFullYear(), m.getMonth() + +nav.dataset.calNav, 1); renderCalendario(); return; }
    const day = t.closest('[data-cal-day]');
    if (day) {
      const d = parseDay(day.dataset.calDay);
      ext.cal.day = ext.cal.day && +ext.cal.day === +d ? null : d; renderCalendario(); return;
    }
    if (t.closest('[data-cal-clear]')) { ext.cal.day = null; renderCalendario(); }
  }, true);

  /* data-coin dentro das tabelas/análises é tratado pelo app.js (abre o gráfico na página inicial) */

  /* links das redes sociais no rodapé (preencha em data.js → site.social) */
  function renderSocial() {
    const soc = (D.site && D.site.social) || {};
    const ICON = {
      instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/>',
      tiktok: '<path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.5 2.6 2.4 4.5 5 4.8"/>'
    };
    const URL = { instagram: h => `https://instagram.com/${h}`, tiktok: h => `https://www.tiktok.com/@${h}` };
    const NAME = { instagram: 'Instagram', tiktok: 'TikTok' };
    const items = Object.entries(soc).filter(([k, h]) => h && URL[k]);
    const html = big => items.map(([k, h]) =>
      `<a href="${URL[k](encodeURIComponent(h))}" target="_blank" rel="noopener" aria-label="${NAME[k]} @${esc(h)}" title="@${esc(h)}">
        <svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>${big ? `<span>${NAME[k]}<small>@${esc(h)}</small></span>` : ''}</a>`).join('');
    $$('#socialLinks').forEach(el => { el.innerHTML = html(false); });
    $$('[data-social]').forEach(el => { el.innerHTML = html(true); el.closest('[data-social-box]')?.toggleAttribute('hidden', !items.length); });
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderSocial();
    renderHomeEvents();
    loadFX(); loadGlobal(); loadFng(); loadTip(); loadRecap();
    setInterval(loadRecap, 30 * 60e3);
    setInterval(loadFX, 2 * 60e3);
    setInterval(loadGlobal, 5 * 60e3);
    setInterval(loadFng, 30 * 60e3);
    setInterval(loadTip, 10 * 60e3);
  });
})();

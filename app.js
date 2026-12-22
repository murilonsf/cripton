/* ==========================================================================
   cript-one — lógica do site
   Cotações e gráficos: API pública da CoinGecko (sem chave).
   Favoritos, alertas e preferências ficam salvos no navegador (localStorage).
   ========================================================================== */
(() => {
  'use strict';

  const D = window.CRIPTON_DATA;
  const ART = window.CRIPTON_ART;
  const API = 'https://api.coingecko.com/api/v3';
  const REFRESH_MS = 60_000;          // atualiza cotações a cada 1 min
  const NEWS_PREVIEW = 9;             // notícias visíveis antes de "Ver todas"

  /* ---------- utilidades ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const store = {
    get(k, def) { try { const v = localStorage.getItem('cripton:' + k); return v ? JSON.parse(v) : def; } catch { return def; } },
    set(k, v) { try { localStorage.setItem('cripton:' + k, JSON.stringify(v)); } catch { /* modo privado etc. */ } }
  };

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const nf2 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const nf4 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  const nf8 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 4, maximumFractionDigits: 8 });
  const nfInt = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
  const nfCompact = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });

  const fmtNum = v => { const a = Math.abs(v); return (a >= 1 ? nf2 : a >= 0.01 ? nf4 : nf8).format(v); };
  const useBRL = () => state.fiat === 'brl' && state.usdbrl > 0;
  const fiatFactor = () => useBRL() ? state.usdbrl : 1;
  const fiatPrefix = () => useBRL() ? 'R$ ' : 'US$ ';
  /* preço de cripto na moeda escolhida (dados de origem sempre em US$) */
  function fmtPrice(v) {
    if (v == null || isNaN(v)) return '—';
    return fiatPrefix() + fmtNum(v * fiatFactor());
  }
  /* alertas guardam a moeda em que foram criados */
  const fmtIn = (v, cur) => (cur === 'brl' ? 'R$ ' : 'US$ ') + fmtNum(v);
  const fmtPct = v => (v == null || isNaN(v)) ? '—' : (v >= 0 ? '+' : '') + nf2.format(v) + '%';
  const fmtCompact = v => (v == null || isNaN(v)) ? '—' : fiatPrefix() + nfCompact.format(v * fiatFactor());
  const cls = v => (v ?? 0) >= 0 ? 'up' : 'down';
  function fmtAxis(v) {
    const a = Math.abs(v);
    if (a >= 1000) return nfInt.format(v);
    if (a >= 1) return nf2.format(v);
    return nf8.format(v);
  }
  const fmtDate = d => d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }) + ' · ' +
    d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  function timeAgo(d) {
    const m = Math.max(0, Math.round((Date.now() - d) / 60000));
    if (m < 1) return 'Agora';
    if (m < 60) return `Há ${m} min`;
    const h = Math.floor(m / 60);
    if (h < 24) return `Há ${h} hora${h > 1 ? 's' : ''}`;
    const dd = Math.floor(h / 24);
    return `Há ${dd} dia${dd > 1 ? 's' : ''}`;
  }

  /* ---------- ícones (SVG inline) ---------- */
  const ICONS = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    alarm: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M5 3 2 6"/><path d="m22 6-3-3"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15 15 0 0 1 0 20a15 15 0 0 1 0-20"/>',
    chart: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
    trend: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
    arrow: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>'
  };
  const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  function hydrateIcons(root = document) {
    $$('i[data-icon]', root).forEach(el => { if (!el.firstChild) el.innerHTML = icon(el.dataset.icon); });
  }

  /* ---------- estado ---------- */
  const LANGS = D.languages;
  const NEWS_REFRESH_MS = 5 * 60_000;   // procura notícias novas a cada 5 min
  let news = [];
  let newsUpdatedAt = null;
  let newsLoaded = false;
  let roundups = [];   // resumões do dia das fontes: aparecem em Análises

  const state = {
    coins: [],
    live: false,
    updatedAt: null,
    selected: 'bitcoin',
    range: '1',
    translated: store.get('translated', true),
    overrides: {},                       // tradução por notícia
    category: 'todas',
    showAllNews: false,
    marketLimit: 10,
    favorites: store.get('favorites', ['bitcoin', 'ethereum', 'solana']),
    alerts: store.get('alerts', []),
    notifications: store.get('notifications', [
      { id: 1, text: 'Bem-vindo ao cript-one! Crie alertas de preço no painel de cada moeda.', at: Date.now(), read: false }
    ]),
    trendTab: 'active',
    fiat: store.get('fiat', 'brl'),
    usdbrl: store.get('usdbrl', null),
    manageFavs: false,
    chartCache: {},
    chartPoints: [],
    chartToken: 0
  };

  const byId = id => state.coins.find(c => c.id === id);
  const bySymbol = sym => state.coins.find(c => c.symbol.toLowerCase() === String(sym).toLowerCase());

  /* ---------- componentes pequenos ---------- */
  function coinIcon(c, size = '') {
    const sym = (c?.symbol || '?').toLowerCase();
    const color = D.coinColors[sym] || '#3b82f6';
    const letter = esc(sym[0].toUpperCase());
    if (!c?.image) return `<span class="coin-ico fallback ${size}" style="--c:${color}">${letter}</span>`;
    return `<span class="coin-ico ${size}" style="--c:${color}"><img src="${esc(c.image)}" alt="" loading="lazy"
      onerror="this.parentNode.classList.add('fallback');this.parentNode.textContent='${letter}'"></span>`;
  }
  const flag = code => `<img class="flag" src="https://flagcdn.com/w40/${esc(code)}.png" alt="" loading="lazy">`;
  const country = n => D.countries[n.country] || { name: n.country.toUpperCase(), full: n.country, lang: '—' };

  const hasTranslation = n => n.lang !== 'pt' && !!n.title_pt;
  function isTranslated(n) {
    if (!hasTranslation(n)) return false;
    return state.overrides[n.id] ?? state.translated;
  }
  const nTitle = n => isTranslated(n) ? n.title_pt : n.title_orig;
  // com tradução ligada, não mostra resumo em outro idioma enquanto ele não for traduzido
  const nSummary = n => isTranslated(n) ? (n.summary_pt || '') : n.summary_orig;
  // texto simples do "Entenda a notícia" (escrito por IA) no lugar do resumo técnico, quando existe
  const hasPlain = n => !!n.explain_pt && (n.lang === 'pt' || isTranslated(n));
  const nPlain = n => hasPlain(n) ? n.explain_pt : nSummary(n);
  const findNews = id => [...news, ...roundups].find(x => String(x.id) === String(id));
  function trTag(n) {
    if (n.lang === 'pt') return '';
    if (!hasTranslation(n)) return `<button type="button" class="tag-tr orig" data-translate="${esc(n.id)}" title="Traduzir esta notícia para o português">${esc(LANGS[n.lang] || 'Original')} · Traduzir</button>`;
    const tr = isTranslated(n);
    return `<button type="button" class="tag-tr ${tr ? '' : 'orig'}" data-tr="${esc(n.id)}"
      title="Clique para ver ${tr ? 'o texto original' : 'a tradução'}">${tr ? 'Traduzido' : `${esc(LANGS[n.lang] || 'Original')} · Ver tradução`}</button>`;
  }

  /* ==========================================================================
     COTAÇÕES
     ========================================================================== */
  const EXCLUDE = new Set(D.excludeIds);
  const isExcluded = c => EXCLUDE.has(c.id) || /usd|eur/i.test(c.symbol) ||
    /(wrapped|staked|bridged|restaked|tokenized|gold)/i.test(c.name);

  /* não deixa a página esperando uma API lenta */
  const getFast = url => fetch(url, { signal: AbortSignal.timeout(12_000) });

  /* Cópia das cotações salva pelo robô de hora em hora (market.json) */
  let snapshot = null, snapshotAt = 0;
  async function loadSnapshot() {
    if (Date.now() - snapshotAt < 10 * 60_000) return snapshot;
    for (const url of dataUrls('market.json')) {
      try {
        const res = await getFast(`${url}?t=${Date.now()}`);
        const data = res.ok ? await res.json() : null;
        if (data?.coins?.length) { snapshot = data; snapshotAt = Date.now(); break; }
      } catch { /* tenta o próximo endereço */ }
    }
    return snapshot;
  }
  const hhmm = d => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  /* "10:33" se for de hoje; senão, "15 de dez., 10:33" */
  function when(d) {
    d = new Date(d);
    return d.toDateString() === new Date().toDateString() ? hhmm(d) : d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }) + ', ' + hhmm(d);
  }

  async function loadMarkets() {
    try {
      const res = await getFast(`${API}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&sparkline=true&price_change_percentage=1h,24h,7d`);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const list = data.filter(c => !isExcluded(c));
      if (!list.length) throw new Error('vazio');
      state.coins = list;
      state.live = true;
      state.updatedAt = new Date();
      store.set('lastMarkets', { t: Date.now(), list: list.map(({ sparkline_in_7d, ...c }) => c) });
    } catch (err) {
      console.warn('[cript-one] CoinGecko indisponível, mantendo a última cotação real.', err);
      const last = store.get('lastMarkets', null), snap = await loadSnapshot();
      const best = [last && { t: last.t, list: last.list }, snap && { t: snap.updated_at, list: snap.coins.filter(c => !isExcluded(c)) }]
        .filter(Boolean).sort((a, b) => b.t - a.t)[0];
      if (best && (!state.updatedAt || best.t > +state.updatedAt)) { state.coins = best.list; state.updatedAt = new Date(best.t); }
      if (snap?.usdbrl && !(state.usdbrl > 0)) state.usdbrl = snap.usdbrl;
      state.live = false;
    }
    if (state.coins.length && !byId(state.selected)) state.selected = state.coins[0].id;
    keepFocus(() => {
      renderStatus();
      renderMarkets();
      renderFavorites();
      renderTrendCoins();
      renderCoinPanel();
      renderNews();          // a variação da moeda aparece nas notícias
      window.CR?.onMarkets?.();
    });
    checkAlerts();
  }

  /* Redesenha sem tirar o foco de quem navega pelo teclado */
  function keepFocus(render) {
    const el = document.activeElement;
    const box = el?.parentElement?.closest('[id]');
    const data = el ? [...el.attributes].filter(a => a.name.startsWith('data-')) : [];
    render();
    if (!box || !data.length || el.isConnected) return;
    const sel = el.tagName + data.map(a => `[${a.name}="${CSS.escape(a.value)}"]`).join('');
    document.getElementById(box.id)?.querySelector(sel)?.focus({ preventScroll: true });
  }

  function renderStatus() {
    const el = $('#status');
    el.classList.toggle('live', state.live);
    el.classList.toggle('offline', !state.live);
    $('#statusText').textContent = state.live
      ? `Ao vivo · atualizado às ${hhmm(state.updatedAt)}`
      : state.updatedAt ? `Preços das ${when(state.updatedAt)} · buscando novos` : 'Buscando cotações…';
  }

  function coinRow(c, { removable = false } = {}) {
    const ch = c.price_change_percentage_24h;
    return `<li class="${removable ? 'removable' : ''}"><button type="button" class="coin-row ${c.id === state.selected ? 'active' : ''}" data-coin="${esc(c.id)}">
      ${coinIcon(c)}
      <span class="cr-name"><b>${esc(c.symbol.toUpperCase())}</b><small>${esc(c.name)}</small></span>
      <span class="cr-price"><b>${fmtPrice(c.current_price)}</b><small class="${cls(ch)}">${fmtPct(ch)}</small></span>
    </button>${removable ? `<button type="button" class="fav-remove" data-unfav="${esc(c.id)}" aria-label="Remover ${esc(c.name)} dos favoritos">${icon('x')}</button>` : ''}</li>`;
  }

  function renderMarkets() {
    $('#marketList').innerHTML = state.coins.slice(0, state.marketLimit).map(c => coinRow(c)).join('');
  }

  function renderFavorites() {
    const favs = state.favorites.map(byId).filter(Boolean);
    $('#favList').innerHTML = favs.length
      ? favs.map(c => coinRow(c, { removable: state.manageFavs })).join('')
      : '<li class="empty-note">Nenhum favorito ainda. Use “Adicionar aos favoritos” no painel da moeda.</li>';
    $('#manageFavs').textContent = state.manageFavs ? 'Concluir' : 'Gerenciar';
  }

  function renderTrendCoins() {
    const list = [...state.coins];
    if (state.trendTab === 'active') list.sort((a, b) => (b.total_volume || 0) - (a.total_volume || 0));
    if (state.trendTab === 'gainers') list.sort((a, b) => (b.price_change_percentage_24h ?? -999) - (a.price_change_percentage_24h ?? -999));
    if (state.trendTab === 'losers') list.sort((a, b) => (a.price_change_percentage_24h ?? 999) - (b.price_change_percentage_24h ?? 999));
    $('#trendList').innerHTML = list.slice(0, 5).map(c => coinRow(c)).join('');
  }

  function toggleFavorite(id) {
    const i = state.favorites.indexOf(id);
    if (i >= 0) { state.favorites.splice(i, 1); toast('Removido dos favoritos'); }
    else { state.favorites.push(id); toast('Adicionado aos favoritos ⭐', 'success'); }
    store.set('favorites', state.favorites);
    renderFavorites();
    renderCoinPanel();
  }

  function selectCoin(id, { scroll = false } = {}) {
    if (!byId(id)) return;
    if (currentRoute() !== '') {             // veio de outra página: volta ao início
      state.selected = id;
      location.hash = '#/';
      setTimeout(() => {
        renderMarkets(); renderCoinPanel(); loadChart();
        $('#coinPanel').scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
      return;
    }
    state.selected = id;
    $$('.coin-row').forEach(r => r.classList.toggle('active', r.dataset.coin === id));
    renderCoinPanel();
    loadChart();
    if (scroll) $('#coinPanel').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /* ==========================================================================
     PAINEL DA MOEDA + GRÁFICO
     ========================================================================== */
  function renderCoinPanel() {
    const c = byId(state.selected);
    if (!c) return;
    $('#cpIcon').innerHTML = coinIcon(c, 'lg');
    $('#cpName').innerHTML = `${esc(c.name)} <span>(${esc(c.symbol.toUpperCase())})</span>`;
    $('#cpPrice').textContent = fmtPrice(c.current_price);
    $('#cpTime').textContent = state.updatedAt ? `Preço das ${when(state.updatedAt)}` : '';
    const ch = $('#cpChange');
    ch.textContent = fmtPct(c.price_change_percentage_24h);
    ch.className = 'cp-change ' + cls(c.price_change_percentage_24h);
    $('#cpHigh').textContent = fmtPrice(c.high_24h);
    $('#cpLow').textContent = fmtPrice(c.low_24h);
    $('#cpVol').textContent = fmtCompact(c.total_volume);
    const fav = state.favorites.includes(c.id);
    $('#cpFav').classList.toggle('on', fav);
    $('#cpFav span').textContent = fav ? 'Remover dos favoritos' : 'Adicionar aos favoritos';
    $('#cpFull').href = `https://www.coingecko.com/pt/moedas/${encodeURIComponent(c.id)}`;
    $('#cpTV').href = `https://www.tradingview.com/symbols/${encodeURIComponent(c.symbol.toUpperCase())}USD/`;
  }

  async function loadChart() {
    const id = state.selected, range = state.range;
    if (!id) return;
    const token = ++state.chartToken;
    const key = id + '|' + range;
    const cached = state.chartCache[key];
    let pts, savedAt = null;
    if (cached && Date.now() - cached.t < 120_000) {
      pts = cached.pts;
    } else {
      $('#chartLoading').textContent = 'Carregando gráfico…';
      $('#chartLoading').hidden = false;
      try {
        const res = await getFast(`${API}/coins/${encodeURIComponent(id)}/market_chart?vs_currency=usd&days=${range}`);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const j = await res.json();
        pts = j.prices;
        if (!pts || pts.length < 2) throw new Error('sem dados');
        state.chartCache[key] = { t: Date.now(), pts };
        saveChart(key, pts);
      } catch (err) {
        console.warn('[cript-one] gráfico indisponível', err);
        const saved = await lastChart(key, id, range);
        pts = saved?.pts || [];
        savedAt = saved?.t;
      }
    }
    if (token !== state.chartToken) return;   // usuário já trocou de moeda/período
    if (!pts.length) {
      state.chartPoints = [];
      $('#chartSvg').innerHTML = '';
      $('#chartLoading').hidden = false;
      $('#chartNote').hidden = true;
      $('#chartLoading').textContent = 'Ainda não temos este período salvo. Tentamos de novo a cada minuto.';
      return;
    }
    if (pts.length > 400) {
      const step = Math.ceil(pts.length / 400);
      pts = pts.filter((_, i) => i % step === 0 || i === pts.length - 1);
    }
    state.chartPoints = pts;
    $('#chartLoading').hidden = true;
    $('#chartNote').hidden = !savedAt;
    $('#chartNote').textContent = savedAt ? `Gráfico salvo às ${when(savedAt)}. Buscando a versão atual.` : '';
    state.chartSaved = !!savedAt;
    drawChart();
  }

  /* Guarda os últimos gráficos no navegador, com a hora */
  function saveChart(key, pts) {
    const all = store.get('charts', {}), step = Math.ceil(pts.length / 150);
    delete all[key];
    all[key] = { t: Date.now(), pts: pts.filter((_, i) => i % step === 0 || i === pts.length - 1) };
    Object.keys(all).slice(0, -12).forEach(k => delete all[k]);
    store.set('charts', all);
  }
  /* Último gráfico real conhecido: do navegador, do robô ou da lista de moedas (o mais novo) */
  async function lastChart(key, id, range) {
    const spark = sparkPoints(byId(id), range), snap = await loadSnapshot();
    return [store.get('charts', {})[key], snap?.charts?.[key], spark.length && { t: +state.updatedAt, pts: spark }]
      .filter(c => c?.pts?.length > 1).sort((a, b) => b.t - a.t)[0];
  }

  /* Reserva do gráfico: preços reais (hora a hora) que já vêm com a lista de moedas */
  function sparkPoints(c, range) {
    const hours = { 1: 24, 7: 168 }[range], prices = c?.sparkline_in_7d?.price;
    if (!hours || !prices?.length || !state.updatedAt) return [];
    const end = state.updatedAt.getTime(), last = prices.slice(-hours);
    return [...last.map((p, i) => [end - (last.length - i) * 36e5, p]), [end, c.current_price]];
  }

  function drawChart() {
    const f = fiatFactor();
    const pts = state.chartPoints.map(p => [p[0], p[1] * f]);
    const box = $('#chart'), svg = $('#chartSvg');
    if (!pts.length || !box.clientWidth) return;
    const W = box.clientWidth || 500, H = box.clientHeight || 170;
    const pad = { l: 8, r: 54, t: 8, b: 20 };
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const minX = xs[0], maxX = xs[xs.length - 1];
    let minY = Math.min(...ys), maxY = Math.max(...ys);
    const span = (maxY - minY) || maxY * 0.01 || 1;
    minY -= span * 0.08; maxY += span * 0.08;
    const X = t => pad.l + (t - minX) / ((maxX - minX) || 1) * (W - pad.l - pad.r);
    const Y = v => pad.t + (1 - (v - minY) / (maxY - minY)) * (H - pad.t - pad.b);
    const up = ys[ys.length - 1] >= ys[0];
    const color = up ? '#22c55e' : '#ef4444';

    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('');
    const area = `${line}L${X(maxX).toFixed(1)},${H - pad.b}L${X(minX).toFixed(1)},${H - pad.b}Z`;

    let grid = '';
    for (let i = 0; i <= 3; i++) {
      const v = minY + (maxY - minY) * (i / 3);
      const y = Y(v).toFixed(1);
      grid += `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${y}" y2="${y}"/>
               <text x="${W - pad.r + 8}" y="${+y + 3}">${fmtAxis(v)}</text>`;
    }
    const range = state.range;
    const fmtX = t => {
      const d = new Date(t);
      if (range === '1') return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      if (range === '365' || range === 'max') return d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
      return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    };
    const ticks = W < 380 ? 3 : 5;
    for (let i = 0; i < ticks; i++) {
      const t = minX + (maxX - minX) * (i / (ticks - 1));
      const anchor = i === 0 ? 'start' : i === ticks - 1 ? 'end' : 'middle';
      grid += `<text x="${X(t).toFixed(1)}" y="${H - 4}" text-anchor="${anchor}">${fmtX(t)}</text>`;
    }

    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = `
      <defs><linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${color}" stop-opacity=".28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/>
      </linearGradient></defs>
      ${grid}
      <path d="${area}" fill="url(#chartFill)"/>
      <path d="${line}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round"/>
      <circle cx="${X(maxX)}" cy="${Y(ys[ys.length - 1])}" r="3.5" fill="${color}"/>
      <g id="hoverG" visibility="hidden">
        <line id="hoverLine" y1="${pad.t}" y2="${H - pad.b}" stroke="#5c6a88" stroke-dasharray="3 3"/>
        <circle id="hoverDot" r="4.5" fill="${color}" stroke="#0b1220" stroke-width="2"/>
      </g>
      <rect id="hoverArea" x="${pad.l}" y="0" width="${W - pad.l - pad.r}" height="${H}" fill="transparent"/>`;

    const tip = $('#chartTip'), g = $('#hoverG', svg);
    const hoverArea = $('#hoverArea', svg);
    const onMove = e => {
      const rect = svg.getBoundingClientRect();
      const px = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
      const t = minX + (px - pad.l) / (W - pad.l - pad.r) * (maxX - minX);
      let lo = 0, hi = pts.length - 1;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; (pts[mid][0] < t ? lo = mid : hi = mid); }
      const p = Math.abs(pts[lo][0] - t) < Math.abs(pts[hi][0] - t) ? pts[lo] : pts[hi];
      const cx = X(p[0]), cy = Y(p[1]);
      g.setAttribute('visibility', 'visible');
      $('#hoverLine', svg).setAttribute('x1', cx); $('#hoverLine', svg).setAttribute('x2', cx);
      $('#hoverDot', svg).setAttribute('cx', cx); $('#hoverDot', svg).setAttribute('cy', cy);
      const d = new Date(p[0]);
      tip.innerHTML = `<b>${fiatPrefix() + fmtNum(p[1])}</b><small>${fmtDate(d)}</small>`;
      tip.hidden = false;
      const tw = tip.offsetWidth;
      tip.style.left = Math.min(Math.max(cx - tw / 2, 0), W - tw) + 'px';
      tip.style.top = Math.max(cy - 52, 0) + 'px';
    };
    const onLeave = () => { g.setAttribute('visibility', 'hidden'); tip.hidden = true; };
    hoverArea.addEventListener('mousemove', onMove);
    hoverArea.addEventListener('touchmove', onMove, { passive: true });
    hoverArea.addEventListener('mouseleave', onLeave);
    hoverArea.addEventListener('touchend', onLeave);
  }

  /* ==========================================================================
     NOTÍCIAS
     ========================================================================== */
  /* ---------- Tradução no navegador (quando o robô ainda não traduziu) ---------- */
  let trCache = store.get('trcache', {});
  const translating = new Set();
  const enc = new TextEncoder();
  function fitBytes(text, max = 480) {
    let t = text || '';
    while (enc.encode(t).length > max) t = t.slice(0, Math.floor(t.length * 0.9));
    return t;
  }
  function decodeEntities(str) {
    const el = document.createElement('textarea');
    el.innerHTML = str;
    return el.value;
  }
  async function mmTranslate(text, lang) {
    if (!text) return '';
    const q = fitBytes(text);
    const res = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(q)}&langpair=${encodeURIComponent(lang)}|pt-BR`);
    const j = await res.json();
    const out = j?.responseData?.translatedText || '';
    if (String(j.responseStatus) !== '200' || /MYMEMORY WARNING|QUERY LENGTH/i.test(out)) throw new Error(out || 'falha');
    return decodeEntities(out).trim();
  }
  function applyTrCache() {
    news.forEach(n => {
      const c = trCache[n.id];
      if (c && n.lang !== 'pt') {
        if (!n.title_pt && c.t) n.title_pt = c.t;
        if (!n.summary_pt && c.s) n.summary_pt = c.s;
      }
    });
  }
  async function translateNow(id, { quiet = false } = {}) {
    const n = findNews(id);
    if (!n || n.lang === 'pt' || translating.has(n.id)) return false;
    if (n.title_pt && (n.summary_pt || !n.summary_orig)) { state.overrides[n.id] = true; renderNews(); return true; }
    translating.add(n.id);
    if (!quiet) toast('Traduzindo…');
    try {
      const t = n.title_pt || await mmTranslate(n.title_orig, n.lang);
      const sm = n.summary_pt || await mmTranslate(n.summary_orig, n.lang);
      n.title_pt = t; n.summary_pt = sm;
      trCache[n.id] = { t, s: sm };
      const keys = Object.keys(trCache);
      if (keys.length > 300) keys.slice(0, keys.length - 300).forEach(k => delete trCache[k]);
      store.set('trcache', trCache);
      if (!quiet) state.overrides[n.id] = true;
      renderNews();
      return true;
    } catch (err) {
      console.warn('[cript-one] tradução indisponível', err);
      if (!quiet) toast('Não foi possível traduzir agora (limite do tradutor gratuito). Tente mais tarde.', 'warn');
      return false;
    } finally {
      translating.delete(n.id);
    }
  }
  /* traduz em segundo plano as notícias que faltam (as mais recentes primeiro) */
  let autoTrRunning = false;
  async function autoTranslate() {
    if (autoTrRunning || !state.translated) return;
    autoTrRunning = true;
    const missing = news.filter(n => n.lang !== 'pt' && (!n.title_pt || (!n.summary_pt && n.summary_orig))).slice(0, 15);
    for (const n of missing) {
      const ok = await translateNow(n.id, { quiet: true });
      if (!ok) break;                       // provavelmente acabou a cota: para
      await new Promise(r => setTimeout(r, 350));
    }
    autoTrRunning = false;
  }

  /* No GitHub Pages lemos o news.json direto do repositório (raw), que atualiza
     assim que o robô salva; no computador usamos o arquivo local. */
  function dataUrls(file) {
    // funciona em qualquer endereço (github.io ou domínio próprio)
    const urls = [];
    const s = D.site || {};
    if (s.repo && location.protocol.startsWith('http') && !/^(localhost|127\.)/.test(location.hostname)) {
      urls.push(`https://raw.githubusercontent.com/${s.repo}/${s.branch || 'main'}/${file}`);
    }
    urls.push(file);
    return urls;
  }

  /* lê um arquivo de dados do robô (recap.json etc.) */
  async function loadData(file) {
    for (const url of dataUrls(file)) {
      try {
        const res = await getFast(`${url}?t=${Date.now()}`);
        if (res.ok) return await res.json();
      } catch { /* tenta o próximo endereço */ }
    }
    return null;
  }

  async function loadNews() {
    for (const url of dataUrls('news.json')) {
      try {
        const res = await fetch(`${url}?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) continue;
        const data = await res.json();
        if (!Array.isArray(data.items)) continue;
        const all = data.items
          .map(n => ({ ...n, date: new Date(n.published) }))
          .filter(n => !isNaN(n.date) && n.title_orig && n.url);
        const isRoundup = n => n.roundup || ROUNDUP.test(n.title_orig);
        news = all.filter(n => !isRoundup(n)).sort((a, b) => b.date - a.date);   // sempre da mais recente
        roundups = all.filter(isRoundup).sort((a, b) => b.date - a.date);
        newsUpdatedAt = data.updated_at ? new Date(data.updated_at) : null;
        applyTrCache();
        break;
      } catch (err) {
        console.warn('[cript-one] não consegui ler', url, err);
      }
    }
    newsLoaded = true;
    renderNews();
    autoTranslate();
  }

  function coinChangeHtml(n) {
    if (!n.coin) return '<div class="nr-change"></div>';
    const c = bySymbol(n.coin);
    if (!c) return `<div class="nr-change"><small>${esc(n.coin)}</small></div>`;
    const ch = c.price_change_percentage_24h;
    return `<div class="nr-change"><b class="${cls(ch)}">${fmtPct(ch)}</b><small>${esc(n.coin)}</small></div>`;
  }

  // Destaque: a notícia traduzível mais recente (ou a mais recente de todas)
  // resumões diários ("o que aconteceu hoje") não viram manchete
  const ROUNDUP = /what happened|o que aconteceu|daily (recap|brief)|morning minute|live updates|atualizações em tempo real/i;
  const heroOk = x => x.lang !== 'pt' && x.title_pt && !ROUNDUP.test(x.title_orig);
  // prefere, entre as 6 mais recentes, uma que já tenha o texto simples
  const heroNews = () => news.find(x => heroOk(x) && x.explain_pt) || news.find(heroOk) || news[0];
  function renderHero() {
    const n = heroNews();
    const read = $('#heroRead');
    if (!n) {
      $('#heroTags').innerHTML = '';
      $('#heroTitle').textContent = newsLoaded ? 'As notícias estão a caminho' : 'Carregando notícias…';
      $('#heroMeta').textContent = '';
      $('#heroSummary').textContent = newsLoaded
        ? 'O robô do cript-one busca notícias do mundo todo a cada hora. Volte em instantes.'
        : '';
      read.hidden = true;
      return;
    }
    const ct = country(n);
    const langName = LANGS[n.lang] || 'idioma original';
    let tag = '';
    if (n.lang !== 'pt') {
      tag = hasTranslation(n)
        ? `<span class="tag-tr ${isTranslated(n) ? '' : 'orig'}">${isTranslated(n) ? 'Título e resumo em português' : `Texto original (${esc(langName)})`}</span>`
        : `<span class="tag-tr orig">Tradução em breve</span>`;
    }
    $('#heroTags').innerHTML = `<span class="country-chip">${flag(n.country)} ${esc(ct.full)}</span>${tag}`;
    $('#heroTitle').textContent = nTitle(n);
    $('#heroMeta').innerHTML = `Fonte: ${esc(n.source)}<span class="sep">|</span>${esc(fmtDate(n.date))}`;
    $('#heroSummary').textContent = nPlain(n);
    $('#heroSummary').classList.toggle('plain', hasPlain(n));
    $('#heroAi').hidden = !hasPlain(n);
    read.hidden = false;
    read.href = newsHref(n);
    $('#langOrigLabel').textContent = `Original (${langName})`;
    $$('.lp-opt').forEach(b => {
      const active = (b.dataset.lang === 'pt') === (n.lang === 'pt' ? state.translated : isTranslated(n));
      b.classList.toggle('active', active);
      b.setAttribute('aria-checked', active);
    });
    if ($('#heroArt').dataset.id !== String(n.id)) { $('#heroArt').dataset.id = n.id; $('#heroArt').innerHTML = ART.art(n, { plain: true }); }
  }

  function renderCategoryTabs() {
    $('#categoryTabs').innerHTML = D.categories.map(c =>
      `<button type="button" data-cat="${c.id}" class="${c.id === state.category ? 'active' : ''}">${esc(c.label)}</button>`).join('');
  }

  function thumb(n) {
    const c = n.coin && bySymbol(n.coin);
    return `<div class="thumb">${ART.art(n)}${c ? coinIcon(c, 'sm') : ''}</div>`;
  }

  function renderLatest() {
    const list = news.filter(n => state.category === 'todas' ? n !== heroNews() : n.category === state.category);
    const shown = state.showAllNews ? list : list.slice(0, NEWS_PREVIEW);
    if (!newsLoaded) { $('#newsList').innerHTML = '<p class="news-empty">Carregando notícias…</p>'; $('#seeAllNews').hidden = true; return; }
    $('#newsList').innerHTML = shown.length ? shown.map(n => {
      const ct = country(n);
      return `<article class="news-row" data-news="${esc(n.id)}" tabindex="0">
        ${thumb(n)}
        <div>
          <div class="nr-meta">${flag(n.country)} ${esc(ct.name)} ${trTag(n)}</div>
          <h3 class="nr-title">${esc(nTitle(n))}</h3>
          <div class="nr-src">Fonte: ${esc(n.source)} · ${esc(fmtDate(n.date))}</div>
        </div>
        ${coinChangeHtml(n)}
      </article>`;
    }).join('') : `<p class="news-empty">${news.length ? 'Nenhuma notícia nesta categoria agora.' : 'Ainda não há notícias. Elas são atualizadas automaticamente a cada hora.'}</p>`;
    $('#seeAllNews').hidden = !news.length;
  }

  function renderHot() {
    $('#newsUpdated').textContent = newsUpdatedAt ? `De hora em hora · última ${timeAgo(newsUpdatedAt).toLowerCase()}` : '';
    if (!news.length) { $('#hotNews').innerHTML = `<li class="empty-note">${newsLoaded ? 'Sem notícias no momento.' : 'Carregando…'}</li>`; return; }
    const seen = new Set();       // a mais recente de cada país, sem repetir o destaque
    const tour = news.filter(n => n !== heroNews() && !seen.has(n.country) && seen.add(n.country)).slice(0, 6);
    $('#hotNews').innerHTML = tour.map(n => {
      const ct = country(n);
      return `<li><div class="tn-item" data-news="${esc(n.id)}" tabindex="0" role="button">
        <div class="nr-meta">${flag(n.country)} ${esc(ct.name)} ${trTag(n)}</div>
        <p>${esc(nTitle(n))}</p>
        <small>${timeAgo(n.date)}</small>
      </div></li>`;
    }).join('');
  }

  function renderNews() {
    renderHero();
    renderLatest();
    renderHot();
    $('#profileLang').textContent = `Idioma das notícias: ${state.translated ? 'Português' : 'Original'}`;
    window.CR?.onNews?.();
  }

  function setLanguage(translated) {
    state.translated = translated;
    state.overrides = {};
    store.set('translated', translated);
    renderNews();
    if (translated) autoTranslate();
    toast(translated ? 'Notícias exibidas em português' : 'Notícias exibidas no idioma original');
  }

  /* cada notícia tem página própria: #/noticia/ID */
  const newsHref = n => '#/noticia/' + encodeURIComponent(n.id);
  function openNews(id) {
    const n = findNews(id);
    if (n) location.hash = newsHref(n);
  }

  /* ==========================================================================
     ALERTAS E NOTIFICAÇÕES
     ========================================================================== */
  function openAlertForm() {
    const c = byId(state.selected), cur = useBRL() ? 'brl' : 'usd';
    if (!c) return;
    openModal(`
      <h2 id="modalTitle">Criar alerta de preço</h2>
      <p>Você será avisado aqui no site quando <b>${esc(c.name)}</b> atingir o valor escolhido. Preço atual: <b>${fmtPrice(c.current_price)}</b>.</p>
      <form id="alertForm">
        <div class="form-row">
          <label>Condição
            <select name="dir"><option value="above">Subir acima de</option><option value="below">Cair abaixo de</option></select>
          </label>
          <label>Preço (${useBRL() ? 'R$' : 'US$'})
            <input name="target" type="number" step="any" min="0" required value="${+(c.current_price * fiatFactor() * 1.05).toPrecision(6)}">
          </label>
        </div>
        <button type="submit" class="btn-primary">Salvar alerta</button>
      </form>
      <p class="note">Os alertas ficam salvos neste navegador e são verificados a cada atualização das cotações (1 min), enquanto o site estiver aberto.</p>`);
    $('#alertForm').addEventListener('submit', e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const target = parseFloat(String(fd.get('target')).replace(',', '.'));
      if (!(target > 0)) return toast('Informe um preço válido', 'warn');
      state.alerts.push({ id: Date.now(), coinId: c.id, symbol: c.symbol.toUpperCase(), name: c.name, dir: fd.get('dir'), target, cur, triggered: false });
      store.set('alerts', state.alerts);
      renderAlertsPanel();
      closeModal();
      toast(`Alerta criado: ${c.symbol.toUpperCase()} ${fd.get('dir') === 'above' ? 'acima de' : 'abaixo de'} ${fmtIn(target, cur)}`, 'success');
    });
  }

  function checkAlerts() {
    if (!state.live) return;           // não dispara alertas com dados de exemplo
    let changed = false;
    state.alerts.forEach(a => {
      if (a.triggered) return;
      const c = byId(a.coinId);
      if (!c) return;
      if (a.cur === 'brl' && !(state.usdbrl > 0)) return;
      const p = c.current_price * (a.cur === 'brl' ? state.usdbrl : 1);
      if ((a.dir === 'above' && p >= a.target) || (a.dir === 'below' && p <= a.target)) {
        a.triggered = true; changed = true;
        const msg = `${a.symbol} ${a.dir === 'above' ? 'passou de' : 'caiu abaixo de'} ${fmtIn(a.target, a.cur)} — agora em ${fmtIn(p, a.cur)}`;
        addNotification('🔔 ' + msg);
        toast('🔔 ' + msg, 'success');
      }
    });
    if (changed) { store.set('alerts', state.alerts); renderAlertsPanel(); }
  }

  function addNotification(text) {
    state.notifications.unshift({ id: Date.now() + Math.random(), text, at: Date.now(), read: false });
    state.notifications = state.notifications.slice(0, 30);
    store.set('notifications', state.notifications);
    renderNotifications();
  }

  function renderNotifications() {
    const unread = state.notifications.filter(n => !n.read).length;
    const badge = $('#notifBadge');
    badge.hidden = !unread;
    badge.textContent = unread > 9 ? '9+' : unread;
    $('#notifList').innerHTML = state.notifications.length
      ? state.notifications.map(n => `<li class="${n.read ? '' : 'unread'}"><div class="grow">${esc(n.text)}<small>${timeAgo(n.at)}</small></div></li>`).join('')
      : '<li><span class="empty">Nenhuma notificação.</span></li>';
  }

  function renderAlertsPanel() {
    $('#alertsList').innerHTML = state.alerts.length
      ? state.alerts.map(a => `<li><div class="grow"><b>${esc(a.symbol)}</b> ${a.dir === 'above' ? 'acima de' : 'abaixo de'} ${fmtIn(a.target, a.cur)}
          <small>${a.triggered ? '✅ Disparado' : '⏳ Aguardando'}</small></div>
          <button type="button" class="remove" data-del-alert="${a.id}" aria-label="Excluir alerta">${icon('trash')}</button></li>`).join('')
      : '<li><span class="empty">Nenhum alerta criado. Abra o painel de uma moeda e clique em “Criar alerta de preço”.</span></li>';
  }

  /* ==========================================================================
     BUSCA
     ========================================================================== */
  function renderSearch(q) {
    const box = $('#searchResults');
    q = q.trim().toLowerCase();
    if (!q) { box.hidden = true; return; }
    const coins = state.coins.filter(c => c.name.toLowerCase().includes(q) || c.symbol.toLowerCase().includes(q)).slice(0, 5);
    const found = news.filter(n => [n.title_pt, n.title_orig, n.source, country(n).full, n.category, n.coin]
      .filter(Boolean).join(' ').toLowerCase().includes(q)).slice(0, 5);
    let html = '';
    if (coins.length) {
      html += '<div class="sr-label">Criptomoedas</div>' + coins.map(c => `
        <button type="button" class="sr-item" data-coin-search="${esc(c.id)}">${coinIcon(c, 'sm')}
          <span class="grow"><span class="t">${esc(c.name)}</span><small>${esc(c.symbol.toUpperCase())}</small></span>
          <span>${fmtPrice(c.current_price)} <small class="${cls(c.price_change_percentage_24h)}">${fmtPct(c.price_change_percentage_24h)}</small></span>
        </button>`).join('');
    }
    if (found.length) {
      html += '<div class="sr-label">Notícias</div>' + found.map(n => `
        <button type="button" class="sr-item" data-news-search="${esc(n.id)}">${flag(n.country)}
          <span class="grow"><span class="t">${esc(nTitle(n))}</span><small>${esc(n.source)} · ${timeAgo(n.date)}</small></span>
        </button>`).join('');
    }
    box.innerHTML = html || `<div class="sr-empty">Nada encontrado para “${esc(q)}”.</div>`;
    box.hidden = false;
  }

  /* ==========================================================================
     MODAL, TOAST, DROPDOWNS
     ========================================================================== */
  let lastFocus = null;
  function openModal(html) {
    lastFocus = document.activeElement;
    $('#modalBody').innerHTML = html;
    $('#modal').hidden = false;
    document.body.style.overflow = 'hidden';
    $('#modalClose').focus();
  }
  /* Tab circula só dentro da janela aberta */
  function trapFocus(e) {
    const items = $$('button, a[href], input, select', $('#modal'));
    const first = items[0], last = items[items.length - 1];
    const inside = $('#modal').contains(document.activeElement);
    if (e.shiftKey && (!inside || document.activeElement === first)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (!inside || document.activeElement === last)) { e.preventDefault(); first.focus(); }
  }
  function closeModal() {
    $('#modal').hidden = true;
    document.body.style.overflow = '';
    lastFocus?.focus?.();
  }

  function toast(msg, type = '') {
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.textContent = msg;
    $('#toasts').appendChild(el);
    setTimeout(() => { el.style.transition = 'opacity .3s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 300); }, 3200);
  }

  function closePanels(except) {
    $$('.dropdown-panel').forEach(p => { if (p.id !== except) p.hidden = true; });
    $$('[data-toggle]').forEach(b => { if (b.dataset.toggle !== except) b.setAttribute('aria-expanded', 'false'); });
  }
  function togglePanel(id, force) {
    const p = document.getElementById(id);
    const open = force ?? p.hidden;
    closePanels(id);
    p.hidden = !open;
    $$(`[data-toggle="${id}"]`).forEach(b => b.setAttribute('aria-expanded', String(open)));
    if (open && id === 'notifPanel') {
      renderNotifications();
      state.notifications.forEach(n => (n.read = true));
      store.set('notifications', state.notifications);
      setTimeout(() => { $('#notifBadge').hidden = true; }, 0);
    }
  }

  /* ==========================================================================
     EVENTOS
     ========================================================================== */
  function bindEvents() {
    document.addEventListener('click', e => {
      const t = e.target;

      // Traduzir agora (notícia ainda sem tradução)
      const trNow = t.closest('[data-translate]');
      if (trNow) { e.preventDefault(); e.stopPropagation(); translateNow(trNow.dataset.translate); return; }

      // Tradução por notícia (tag "Traduzido")
      const tr = t.closest('[data-tr]');
      if (tr) {
        e.stopPropagation();
        const n = findNews(tr.dataset.tr);
        if (!n) return;
        state.overrides[n.id] = !isTranslated(n);
        renderNews();
        return;
      }
      // Remover favorito (modo gerenciar)
      const unfav = t.closest('[data-unfav]');
      if (unfav) { e.stopPropagation(); toggleFavorite(unfav.dataset.unfav); return; }

      // Moedas
      const coinBtn = t.closest('[data-coin]');
      if (coinBtn) { selectCoin(coinBtn.dataset.coin, { scroll: window.innerWidth < 900 }); return; }
      const coinSearch = t.closest('[data-coin-search]');
      if (coinSearch) { selectCoin(coinSearch.dataset.coinSearch, { scroll: true }); clearSearch(); return; }

      // Notícias
      const newsSearch = t.closest('[data-news-search]');
      if (newsSearch) { openNews(newsSearch.dataset.newsSearch); clearSearch(); return; }
      const newsEl = t.closest('[data-news]');
      if (newsEl) { openNews(newsEl.dataset.news); return; }

      // Excluir alerta
      const del = t.closest('[data-del-alert]');
      if (del) {
        state.alerts = state.alerts.filter(a => String(a.id) !== del.dataset.delAlert);
        store.set('alerts', state.alerts);
        renderAlertsPanel();
        return;
      }

      // Dropdowns
      const tog = t.closest('[data-toggle]');
      if (tog) { togglePanel(tog.dataset.toggle); return; }
      const opn = t.closest('[data-open]');
      if (opn) { togglePanel(opn.dataset.open, true); return; }

      if (t.closest('[data-about]')) { closePanels(); location.hash = '#/sobre'; return; }
      const fiatBtn = t.closest('[data-fiat]');
      if (fiatBtn) { setFiat(fiatBtn.dataset.fiat); return; }

      // Clique fora fecha painéis e busca
      if (!t.closest('.dropdown-panel')) closePanels();
      if (!t.closest('.search')) $('#searchResults').hidden = true;
      if (t.closest('.main-nav a, .dropdown-panel a')) { $('#mainNav').classList.remove('open'); closePanels(); }
    });

    // Teclado: Enter nas linhas de notícia, Esc, atalho "/"
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (!$('#modal').hidden) closeModal();
        closePanels();
        $('#searchResults').hidden = true;
      }
      if (e.key === 'Tab' && !$('#modal').hidden) trapFocus(e);
      if (e.key === 'Enter' && e.target.matches('[data-news]')) openNews(e.target.dataset.news);
      if (e.key === 'Enter' && e.target.matches('li[data-coin]')) selectCoin(e.target.dataset.coin, { scroll: true });
      if (e.key === '/' && !e.target.matches('input, textarea, select')) { e.preventDefault(); $('#searchInput').focus(); }
    });

    // Idioma
    $$('.lp-opt').forEach(b => b.addEventListener('click', () => setLanguage(b.dataset.lang === 'pt')));
    $('#profileLang').addEventListener('click', () => setLanguage(!state.translated));

    // Categorias e "ver todas"
    $('#categoryTabs').addEventListener('click', e => {
      const b = e.target.closest('[data-cat]');
      if (!b) return;
      state.category = b.dataset.cat;
      renderCategoryTabs();
      renderLatest();
    });

    // Mercados
    $('#marketLimit').addEventListener('change', e => { state.marketLimit = +e.target.value; renderMarkets(); });
    $('#manageFavs').addEventListener('click', () => { state.manageFavs = !state.manageFavs; renderFavorites(); });

    // Tendência
    $('#trendTabs').addEventListener('click', e => {
      const b = e.target.closest('[data-trend]');
      if (!b) return;
      state.trendTab = b.dataset.trend;
      $$('#trendTabs button').forEach(x => x.classList.toggle('active', x === b));
      renderTrendCoins();
    });

    // Gráfico
    $('#rangeTabs').addEventListener('click', e => {
      const b = e.target.closest('[data-range]');
      if (!b) return;
      state.range = b.dataset.range;
      $$('#rangeTabs button').forEach(x => x.classList.toggle('active', x === b));
      loadChart();
    });
    let rt;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(drawChart, 120); });

    // Ações rápidas
    $('#cpFav').addEventListener('click', () => toggleFavorite(state.selected));
    $('#cpAlert').addEventListener('click', openAlertForm);

    // Busca
    const input = $('#searchInput');
    input.addEventListener('input', () => renderSearch(input.value));
    input.addEventListener('focus', () => input.value && renderSearch(input.value));
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') { const first = $('#searchResults .sr-item'); first?.click(); }
    });

    // Modal
    $('#modalClose').addEventListener('click', closeModal);
    $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

    // Menu mobile
    $('#menuToggle').addEventListener('click', () => $('#mainNav').classList.toggle('open'));

    // Limpar dados
    $('#clearData').addEventListener('click', () => {
      try { Object.keys(localStorage).filter(k => k.startsWith('cripton:')).forEach(k => localStorage.removeItem(k)); } catch { }
      state.favorites = []; state.alerts = []; state.notifications = [];
      renderFavorites(); renderAlertsPanel(); renderNotifications(); renderCoinPanel(); closePanels();
      toast('Dados salvos foram apagados');
    });

    // Atualiza "há X min" a cada minuto mesmo sem novas cotações
    setInterval(renderHot, 60_000);
  }

  /* ==========================================================================
     NAVEGAÇÃO ENTRE PÁGINAS (#/mercados, #/cambio…)
     ========================================================================== */
  const ROUTES = { '': '', noticias: 'Notícias', mercados: 'Mercados', cambio: 'Câmbio',
    analises: 'Análises', calendario: 'Calendário', glossario: 'Glossário',
    noticia: 'Notícia', sobre: 'Sobre', privacidade: 'Privacidade' };
  function currentRoute() {
    const h = location.hash;
    if (!h.startsWith('#/')) return '';
    const r = h.slice(2).split(/[?/]/)[0];
    return r in ROUTES ? r : '';
  }
  function route() {
    const r = currentRoute();
    $$('[data-view]').forEach(v => { v.hidden = v.dataset.view !== r; });
    $$('.main-nav [data-route]').forEach(a => a.classList.toggle('active', a.dataset.route === (r === 'noticia' ? 'noticias' : r)));
    document.title = (r ? ROUTES[r] + ' · ' : '') + 'cript-one — Mais que notícias, o seu radar cripto';
    $('#mainNav').classList.remove('open');
    if (r === '') {
      requestAnimationFrame(drawChart);
      const h = location.hash;
      if (h.length > 1 && !h.startsWith('#/')) document.getElementById(h.slice(1))?.scrollIntoView();
    } else {
      window.scrollTo(0, 0);
    }
    window.CR?.pages?.[r]?.render?.();
  }

  /* ---------- moeda dos preços: US$ ou R$ ---------- */
  function renderFiatToggle() {
    $$('[data-fiat]').forEach(b => b.classList.toggle('active', b.dataset.fiat === (useBRL() ? 'brl' : 'usd')));
  }
  function rerenderPrices() {
    renderFiatToggle();
    renderMarkets(); renderFavorites(); renderTrendCoins(); renderCoinPanel(); drawChart(); renderLatest();
    window.CR?.onMarkets?.();
  }
  function setFiat(f) {
    if (f === 'brl' && !(state.usdbrl > 0)) { toast('Cotação do dólar ainda carregando, tente em instantes', 'warn'); return; }
    state.fiat = f;
    store.set('fiat', f);
    rerenderPrices();
  }
  function setUsdBrl(v) {
    const changed = state.usdbrl !== v;
    state.usdbrl = v;
    store.set('usdbrl', v);
    if (state.fiat === 'brl' && changed) keepFocus(rerenderPrices);
    else renderFiatToggle();
  }

  function clearSearch() {
    $('#searchInput').value = '';
    $('#searchResults').hidden = true;
  }

  /* ==========================================================================
     INÍCIO
     ========================================================================== */
  async function init() {
    $('#year').textContent = new Date().getFullYear();
    hydrateIcons();
    renderCategoryTabs();
    renderNotifications();
    renderAlertsPanel();
    bindEvents();
    renderFiatToggle();
    window.addEventListener('hashchange', route);
    route();
    renderNews();
    loadNews();
    setInterval(loadNews, NEWS_REFRESH_MS);
    await loadMarkets();
    loadChart();
    setInterval(async () => {
      await loadMarkets();
      if (!state.chartPoints.length || state.chartSaved) loadChart();   // o gráfico tinha falhado: tenta de novo
    }, REFRESH_MS);
  }

  window.CR = Object.assign(window.CR || {}, {
    $, $$, esc, icon, hydrateIcons, store, state,
    fmtPrice, fmtPct, when, loadSnapshot, findNews, newsHref, art: ART.art, themeOf: ART.themeOf, fmtCompact, fmtDate, timeAgo, fmtNum, cls, nf2, nf4, nfCompact,
    fiatFactor, fiatPrefix, useBRL,
    coinIcon, flag, country, byId, bySymbol,
    getNews: () => news, getRoundups: () => roundups, loadData, newsUpdatedAt: () => newsUpdatedAt, newsLoaded: () => newsLoaded,
    nTitle, nSummary, nPlain, hasPlain, trTag, isTranslated, hasTranslation, coinChangeHtml, setLanguage,
    openNews, openModal, closeModal, toast, selectCoin, toggleFavorite,
    currentRoute, setUsdBrl, LANGS
  });

  document.addEventListener('DOMContentLoaded', init);
})();

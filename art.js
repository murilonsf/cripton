/* ==========================================================================
   cript-one — ilustrações próprias por tema (SVG)
   Cada notícia ganha um desenho conforme o assunto; o id da notícia muda
   cores e detalhes, para a lista não ficar repetida.
   ========================================================================== */
(() => {
  'use strict';

  const THEMES = [   // [tema, matiz base, palavras no título]
    ['seguranca', 8, /hack|roub|golp|fraud|vulnerab|vazam|ataque|invas|falso|cilada|seguran[çc]a|chaves? privad|malware|phishing|scam/],
    ['tecnologia', 186, /qu[âa]ntic|\bia\b|intelig[êe]ncia artificial|criptogr[áa]f|algoritmo|protocolo|atualiza[çc]|rede de teste|testnet|mainnet|codex|claude|\bai\b|chips?\b/],
    ['regulacao', 232, /\bsec\b|\bcvm\b|\bmica\b|regul|\blei\b|senad|congress|tribunal|\bstf\b|justi[çc]a|impost|licen[çc]a|governo|banco central|san[çc][õo]|process/],
    ['instituicao', 212, /\betfs?\b|banco|blackrock|tesouro|(^|\s)a[çc][õo]es|nyse|bolsa|wisdomtree|empresa|seguradora/],
    ['defi', 160, /\bdefi\b|staking|empr[ée]stim|liquidez|\baave\b|uniswap|rendimento|stablecoin/],
    ['ethereum', 262, /ethereum|\beth\b|\bether\b/],
    ['bitcoin', 34, /bitcoin|\bbtc\b/],
    ['altcoins', 316, /\bxrp\b|ripple|solana|cardano|doge|memecoin|altcoin|zcash|\btron\b|token/]
  ];
  const BY_CATEGORY = { regulamentacao: 'regulacao', ethereum: 'ethereum', bitcoin: 'bitcoin', altcoins: 'altcoins', defi: 'defi' };
  const HUES = Object.fromEntries(THEMES.map(([k, h]) => [k, h]));

  function themeOf(n) {
    const title = `${n.title_pt || ''} ${n.title_pt ? '' : n.title_orig}`.toLowerCase();
    const hit = THEMES.find(([, , rx]) => rx.test(title));
    return hit ? hit[0] : BY_CATEGORY[n.category] || 'mercado';
  }
  function random(id) {
    let s = [...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  }

  /* ---------- desenhos (centro em 0,0; cerca de 100 de altura) ---------- */
  const coin = (x, y, r, a, b, mark = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${b}" stroke="${a}" stroke-width="3"/>
    <circle cx="${x}" cy="${y}" r="${r * .74}" fill="none" stroke="${a}" stroke-width="1.5" opacity=".55"/>${mark}`;
  const DRAW = {
    bitcoin(rnd, a, b) {
      const n = 2 + Math.floor(rnd() * 3), m = 2 + Math.floor(rnd() * 3);
      const pile = (x, k) => Array.from({ length: k }, (_, i) =>
        `<ellipse cx="${x}" cy="${38 - i * 10}" rx="24" ry="8" fill="${b}" stroke="${a}" stroke-width="2.5"/>`).join('');
      return pile(-62, n) + pile(62, m) + coin(0, 0, 40, a, b,
        `<text x="0" y="17" text-anchor="middle" font-size="48" font-weight="800" font-family="Inter,Arial,sans-serif" fill="${a}">₿</text>`);
    },
    ethereum(rnd, a, b) {
      const cube = (x, y, s) => `<g transform="translate(${x} ${y})" stroke="${a}" stroke-width="2.5" stroke-linejoin="round">
        <path d="M0 ${-s}L${s * .87} ${-s / 2}L0 0L${-s * .87} ${-s / 2}Z" fill="${a}" fill-opacity=".35"/>
        <path d="M${-s * .87} ${-s / 2}L0 0V${s}L${-s * .87} ${s / 2}Z" fill="${b}"/><path d="M${s * .87} ${-s / 2}L0 0V${s}L${s * .87} ${s / 2}Z" fill="${a}" fill-opacity=".14"/></g>`;
      const up = rnd() > .5 ? 1 : -1;
      return `<path d="M-70 ${12 * up}L0 0L70 ${-12 * up}" stroke="${a}" stroke-width="3" stroke-dasharray="5 6" fill="none"/>`
        + cube(-76, 12 * up, 24) + cube(0, 0, 36) + cube(76, -12 * up, 24);
    },
    altcoins(rnd, a, b) {
      return [[-66, 14, 22], [58, 20, 26], [30, -22, 18], [-24, -4, 34]].map(([x, y, r], i) => {
        const k = r * (.85 + rnd() * .3), p = 3 + ((i + Math.floor(rnd() * 4)) % 4);
        const poly = Array.from({ length: p }, (_, j) => { const t = j / p * 2 * Math.PI - Math.PI / 2; return `${(x + k * .4 * Math.cos(t)).toFixed(1)},${(y + k * .4 * Math.sin(t)).toFixed(1)}`; }).join(' ');
        return coin(x, y, k, a, b, `<polygon points="${poly}" fill="${a}"/>`);
      }).join('');
    },
    defi(rnd, a, b) {
      const pts = [[-78, -8], [-34, 30], [-26, -32], [24, 2], [66, -30], [78, 26]].map(([x, y]) => [x + (rnd() - .5) * 14, y + (rnd() - .5) * 12]);
      return [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [3, 5], [4, 5]].map(([i, j]) =>
        `<line x1="${pts[i][0]}" y1="${pts[i][1]}" x2="${pts[j][0]}" y2="${pts[j][1]}" stroke="${a}" stroke-width="2.5" opacity=".6"/>`).join('')
        + pts.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i === 3 ? 20 : 11}" fill="${b}" stroke="${a}" stroke-width="3"/><circle cx="${x}" cy="${y}" r="${i === 3 ? 7 : 4}" fill="${a}"/>`).join('');
    },
    regulacao(rnd, a, b) {
      const t = (rnd() - .5) * 18;
      const pan = (x, y) => `<path d="M${x} ${y}L${x - 20} ${y + 34}H${x + 20}Z" fill="none" stroke="${a}" stroke-width="2"/><path d="M${x - 24} ${y + 34}H${x + 24}A24 15 0 0 1 ${x - 24} ${y + 34}Z" fill="${b}" stroke="${a}" stroke-width="3"/>`;
      return `<path d="M0 -42V42M-26 44H26" stroke="${a}" stroke-width="5" stroke-linecap="round"/><path d="M-58 ${-30 + t}L58 ${-30 - t}" stroke="${a}" stroke-width="4" stroke-linecap="round"/>
        <circle cy="-30" r="7" fill="${a}"/>${pan(-58, -30 + t)}${pan(58, -30 - t)}`;
    },
    instituicao(rnd, a, b) {
      const k = 4 + Math.floor(rnd() * 2), w = 116;
      return `<path d="M0 -48L66 -18H-66Z" fill="${b}" stroke="${a}" stroke-width="3" stroke-linejoin="round"/><circle cy="-30" r="5" fill="${a}"/>
        ${Array.from({ length: k }, (_, i) => `<rect x="${-w / 2 + i * (w - 12) / (k - 1)}" y="-12" width="12" height="42" rx="2" fill="${a}" fill-opacity="${.45 + rnd() * .4}"/>`).join('')}
        <path d="M-66 36H66M-74 46H74" stroke="${a}" stroke-width="6" stroke-linecap="round"/>`;
    },
    mercado(rnd, a, b) {
      let y = 8, out = '', line = '';
      for (let i = 0; i < 9; i++) {
        const d = (rnd() - .5) * 34, top = Math.max(-38, Math.min(y, y + d)), h = Math.max(6, Math.abs(d)), x = -84 + i * 21;
        out += `<path d="M${x} ${top - 8}V${top + h + 8}" stroke="${a}" stroke-width="2"/><rect x="${x - 6}" y="${top}" width="12" height="${h}" rx="2" fill="${d < 0 ? a : b}" stroke="${a}" stroke-width="2"/>`;
        y = Math.max(-30, Math.min(30, y + d)); line += `${i ? 'L' : 'M'}${x} ${y - 14}`;
      }
      return out + `<path d="${line}" fill="none" stroke="${a}" stroke-width="1.5" opacity=".45"/>`;
    },
    seguranca(rnd, a, b) {
      const open = rnd() > .5;
      return `<path d="M0 -50L46 -34V4C46 30 24 44 0 52C-24 44 -46 30 -46 4V-34Z" fill="${b}" stroke="${a}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M-13 -4V-14A13 13 0 0 1 ${open ? '12 -19' : '13 -14V-4'}" fill="none" stroke="${a}" stroke-width="5" stroke-linecap="round"/>
        <rect x="-20" y="-4" width="40" height="29" rx="5" fill="${a}"/><circle cy="8" r="4" fill="${b}"/><path d="M0 9V17" stroke="${b}" stroke-width="3"/>`;
    },
    tecnologia(rnd, a, b) {
      const legs = [-20, 0, 20].map(p => `<path d="M${p} -32V-48M${p} 32V48M-32 ${p}H-${56 + Math.floor(rnd() * 34)}M32 ${p}H${56 + Math.floor(rnd() * 34)}" stroke="${a}" stroke-width="3" stroke-linecap="round"/>`).join('');
      return `${legs}<rect x="-32" y="-32" width="64" height="64" rx="10" fill="${b}" stroke="${a}" stroke-width="3"/>
        <g fill="none" stroke="${a}" stroke-width="2" transform="rotate(${Math.floor(rnd() * 60)})"><ellipse rx="21" ry="8"/><ellipse rx="21" ry="8" transform="rotate(60)"/><ellipse rx="21" ry="8" transform="rotate(120)"/></g><circle r="4" fill="${a}"/>`;
    }
  };

  let seq = 0;        // a mesma notícia aparece em mais de um lugar: cada fundo precisa de um id só dele
  /* shape: 'thumb' (centro), 'card' (à direita, livre da etiqueta), 'wide' (topo da notícia) */
  function art(n, { plain = false, shape = 'thumb' } = {}) {
    const theme = themeOf(n), rnd = random(n.id);
    const h = (HUES[theme] ?? 198) + Math.round((rnd() - .5) * 22);
    const line = `hsl(${h} 85% 72%)`, fill = `hsl(${h} 50% 22%)`;
    const size = .92 + rnd() * .12, gx = Math.round(rnd() * 100);
    const motif = `<g transform="translate(${shape === 'card' ? 186 : 160} 60) scale(${size.toFixed(2)})">${DRAW[theme](rnd, line, fill)}</g>`;
    if (plain) return `<svg class="art" viewBox="40 0 240 120" aria-hidden="true">${motif}</svg>`;
    const id = 'art' + (++seq);
    return `<svg class="art" viewBox="${shape === 'wide' ? '-140 -8 600 136' : '0 0 320 120'}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><radialGradient id="${id}" cx="${gx}%" cy="0%" r="110%"><stop offset="0" stop-color="hsl(${h} 55% 27%)"/><stop offset="1" stop-color="hsl(${h + 18} 48% 10%)"/></radialGradient></defs>
      <rect x="-440" y="-60" width="1200" height="240" fill="url(#${id})"/>${motif}</svg>`;
  }

  window.CRIPTON_ART = { art, themeOf };
})();

/* COHAB 2 · site público */
(() => {
'use strict';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BRL = n => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const fmtDate = ts => { const d = new Date(ts); return d.toLocaleDateString('pt-BR') + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const I = window.C2I;
const ic = (n, c) => I.svg(n, c);
const SEC_ICONS = ['doc', 'book', 'compass', 'scale', 'siren', 'users', 'flag', 'money', 'city', 'police'];
const secIcon = (sc, i) => I.firstIcon(sc.icon || '') || SEC_ICONS[i % 10];
const LINE_COLORS = ['#0455A1', '#00A88E', '#EE372F', '#FFD400', '#9B3894', '#CA016B', '#9E9E93', '#049FC3', '#F68368', '#27d17f'];

let D = null;          // dados públicos
let DEMO = false;      // sem backend (pré-visualização)
let INDEX = [];        // índice de busca
const read = new Set(store.get('c2_read', []));
let cart = store.get('c2_cart', []);

/* -------------------------------------------------------------- dados */
let PREVIEW = false;
async function load() {
  if (new URLSearchParams(location.search).get('preview') === '1') {
    try { const pv = JSON.parse(localStorage.getItem('c2_preview') || 'null'); if (pv) { D = pv; PREVIEW = true; DEMO = !!pv._static; } } catch {}
  }
  if (PREVIEW) {
    document.body.classList.add('preview'); if (DEMO) document.body.classList.add('static');
    D.status ||= { online: false, players: 0, maxPlayers: 0 };
    D.packages = (D.packages || []).filter(p => p.active !== false);
    const b = document.createElement('div'); b.className = 'pv-bar'; b.innerHTML = '<b>PRÉ-VISUALIZAÇÃO</b> Isto ainda não foi publicado. Feche esta aba e volte ao painel para publicar.'; document.body.prepend(b);
  } else try {
    const r = await fetch('/api/public', { cache: 'no-store' });
    if (!r.ok) throw 0;
    D = await r.json();
  } catch {
    DEMO = true; // GitHub Pages: dados vêm do site.json, editado pelo painel
    const r = await fetch('site.json', { cache: 'no-store' });
    D = await r.json();
    D.status = { online: false, players: 0, maxPlayers: 0 };
    D.packages = (D.packages || []).filter(p => p.active !== false).map(({ actions, ...p }) => p); // ocultos não aparecem
    document.body.classList.add('static');
  }
  const s = D.settings;
  if (s.accent) document.documentElement.style.setProperty('--siren', s.accent);
  if (s.logo) $$('img[data-logo]').forEach(i => (i.src = s.logo));
  if (s.emblem) $$('img[data-emblem]').forEach(i => (i.src = s.emblem));
  $('#brandName').textContent = $('#footName').textContent = s.serverName;
  $('#brandTag').textContent = $('#footTag').textContent = s.tagline;
  $('#footText').innerHTML = s.footerUrl ? `<a class="foot-credit" href="${esc(s.footerUrl)}" target="_blank" rel="noopener">${esc(s.footer || 'Delmondes Store')}</a>` : esc(s.footer || '');
  if (s.discordUrl && s.discordUrl.length > 20) { $('#ctaDc').hidden = false; $('#ctaBtn').href = s.discordUrl; $('#ctaName').textContent = s.serverName; }
  $('#footLinks').innerHTML = [['Discord', s.discordUrl], ['Instagram', s.instagramUrl], ['TikTok', s.tiktokUrl], ['YouTube', s.youtubeUrl]]
    .filter(x => x[1]).map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${n}</a>`).join('');
  buildIndex();
  fetchStatus();
}
/* status do servidor FiveM direto da API pública do Cfx.re (cfx.re/join/CODIGO) */
async function fetchStatus() {
  if (!DEMO) return;
  const code = (D.settings.fivemCode || (D.settings.connectUrl || '').match(/cfx\.re\/join\/(\w+)/)?.[1] || '').trim();
  if (!code) return;
  for (const base of ['https://frontend.cfx-services.net/api/servers/single/', 'https://servers-frontend.fivem.net/api/servers/single/']) {
    try {
      const r = await fetch(base + encodeURIComponent(code));
      if (!r.ok) continue;
      const j = await r.json(); const d = j.Data || j.data || {};
      D.status = { online: true, players: d.clients ?? (d.players || []).length, maxPlayers: d.sv_maxclients ?? d.svMaxclients ?? d.vars?.sv_maxClients ?? 0 };
      document.querySelectorAll('[data-live]').forEach(el => updateLive(el));
      return;
    } catch {}
  }
}
function updateLive(el) {
  const st = D.status;
  el.innerHTML = `<i class="dot ${st.online ? 'live' : ''}"></i>${st.online ? `${st.players}/${st.maxPlayers || '?'} jogando agora` : esc(D.settings.tagline)}`;
}

/* -------------------------------------------------------------- regras: utilidades */
function splitTitle(t) {
  const m = /^(?:(\S{1,3})\s+)?((?:ART\.\s*[\d]+(?:\s*&\s*\d+)?)|(?:\d+(?:\.\d+)+))\s*(?:[—:·]\s*)?(.*)$/.exec(t);
  if (m && m[2]) return { no: m[2].replace(/\s+/g, ' '), title: ((m[1] ? m[1] + ' ' : '') + m[3]).trim() };
  return { no: '§', title: t };
}
function severity(r) {
  if (r.severity && r.severity !== 'auto') return r.severity;
  const t = (r.punishments || []).join(' ').toLowerCase();
  if (!t) return 'info';
  if (/ban|delet|exclus|apagado|sai da corpora|pd do personagem|perde todos|conta zerada/.test(t)) return 'ban';
  if (/dia|suspens|\d+h/.test(t)) return 'media';
  return 'leve';
}
const SEV = {
  info: { label: 'Orientação', c: 'var(--sev-info)', n: 1 },
  leve: { label: 'Advertência', c: 'var(--sev-leve)', n: 2 },
  media: { label: 'Suspensão', c: 'var(--sev-media)', n: 3 },
  ban: { label: 'Banimento', c: 'var(--sev-ban)', n: 4 },
};
function allRules() {
  const out = [];
  D.sections.forEach((s, si) => s.groups.forEach(g => g.rules.forEach(r => out.push({ r, s, si, g }))));
  return out;
}
function buildIndex() {
  INDEX = allRules().map(x => ({ ...x, ...splitTitle(x.r.title), text: norm([x.r.title, ...(x.r.body || []), x.r.example, ...(x.r.punishments || [])].join(' ')) }));
}
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function hl(text, q) {
  const e = esc(text);
  if (!q) return e;
  const words = norm(q).split(/\s+/).filter(w => w.length > 1);
  if (!words.length) return e;
  // destaca ignorando acentos
  const n = norm(e); let out = '', i = 0;
  const re = new RegExp(words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
  let m; while ((m = re.exec(n))) { out += e.slice(i, m.index) + '<mark>' + e.slice(m.index, m.index + m[0].length) + '</mark>'; i = m.index + m[0].length; }
  return out + e.slice(i);
}
function renderBody(lines, q) {
  let html = '', list = [];
  const flush = () => { if (list.length) { html += '<ul>' + list.map(l => `<li>${hl(l, q)}</li>`).join('') + '</ul>'; list = []; } };
  for (const raw of lines || []) {
    const l = raw.trim(); if (!l) continue;
    if (l.startsWith('•')) { list.push(l.replace(/^•\s*/, '')); continue; }
    flush();
    if (/^(❌|🚫)/.test(l)) html += `<div class="no-line">${hl(l, q)}</div>`;
    else if (/^💡/.test(l)) html += `<div class="tip">${hl(l, q)}</div>`;
    else if (/^(⚠️|📌)/.test(l)) html += `<div class="note">${hl(l, q)}</div>`;
    else if ((/:$/.test(l) && l.length < 48) || (l.length < 34 && !/[.!]$/.test(l))) html += `<div class="sub">${hl(l.replace(/:$/, ''), q)}</div>`;
    else html += `<p>${hl(l, q)}</p>`;
  }
  flush();
  return I.iconize(html);
}

/* -------------------------------------------------------------- roteador */
function parseHash() {
  const h = location.hash.replace(/^#/, '') || '/';
  const [p, qs] = h.split('?');
  return { parts: p.split('/').filter(Boolean), q: new URLSearchParams(qs || '') };
}
let cleanup = null;
function router() {
  cleanup?.(); cleanup = null;
  document.body.classList.remove('menu-open');
  const { parts, q } = parseHash();
  const page = parts[0] || 'home';
  $$('#nav a').forEach(a => a.classList.toggle('on', a.dataset.r === page));
  $('#ddBtn')?.classList.toggle('on', ['como-entrar', 'avisos', 'faccoes', 'eventos', 'galeria'].includes(page));
  const app = $('#app');
  app.onclick = null;
  app.innerHTML = '';
  app.className = 'page-enter';
  void app.offsetWidth;
  if (page === 'regras') viewRules(app, parts[1], q);
  else if (page === 'loja') viewStore(app, parts[1]);
  else if (page === 'pedido') viewOrder(app, parts[1]);
  else if (page === 'como-entrar') viewHowto(app);
  else if (page === 'avisos') viewNews(app);
  else if (page === 'faccoes') viewFactions(app);
  else if (page === 'eventos') viewEvents(app);
  else if (page === 'galeria') viewGallery(app);
  else if (page === 'mudancas') viewChangelog(app);
  else viewHome(app);
  if (!(page === 'regras' && (q.get('r') || parts[1]))) window.scrollTo({ top: 0, behavior: 'instant' });
  observeReveal();
  onScroll();
}

/* -------------------------------------------------------------- HOME */
function viewHome(app) {
  const s = D.settings, st = D.status || {};
  const total = allRules().length;
  app.innerHTML = `
  <section class="hero">
    ${s.heroImage ? `<div class="hero-img" style="background-image:url('${esc(s.heroImage)}')"></div>` : '<canvas id="city"></canvas>'}<div class="siren"></div>
    <div class="hud" aria-hidden="true"><i></i><i></i><i></i><i></i><b class="tl rec">AO VIVO · NA CIDADE</b><b class="tr" id="hudClock"></b><b class="bl">${esc(s.serverName)} · ${esc(s.tagline)}</b><b class="br">FIVEM · ROLEPLAY</b></div>
    <div class="hero-in">
      <h1 class="hero-logo" id="logo3d"><span class="face"><img src="${esc(s.logo)}" alt="${esc(s.serverName)} Roleplay"></span></h1>
      <span class="kicker" data-live><i class="dot ${st.online ? 'live' : ''}"></i>${st.online ? `${st.players}/${st.maxPlayers || '?'} jogando agora` : esc(s.tagline)}</span>
      <p class="hero-sub">${esc(s.subtitle)}</p>
      <div class="hero-cta">
        <a class="btn" href="#/regras">Ler o código da quebrada</a>
        ${s.connectUrl ? `<a class="btn red" href="${esc(connectHref(s.connectUrl))}">Entrar na cidade</a>` : ''}
        <a class="btn ghost" href="#/loja">Loja VIP</a>
      </div>
      ${s.heroStats !== false ? `<div class="hero-stats">
        <div><b data-count="${D.sections.length}">0</b><span>Seções</span></div>
        <div><b data-count="${total}">0</b><span>Regras</span></div>
        ${st.online ? `<div><b data-count="${st.players}">0</b><span>Online agora</span></div>` : `<div><b data-count="${D.packages.length}">0</b><span>Pacotes na loja</span></div>`}
      </div>` : ''}
    </div>
  </section>
  <div class="led"><div class="led-track">${Array(2).fill(`<span>${esc(s.serverName)} ⇄ ${esc(s.tagline)}</span><span>${esc(s.announcement || 'Leia as regras antes de entrar')}</span><span>VIP não tem imunidade</span><span>Denúncias só com vídeo pelo Discord</span>`).join('')}</div></div>
  ${C('news').length || C('events').length ? `<section class="sect home-feed"><div class="wrap feed-grid">
    <div><div class="feed-h"><h2>${ic('siren')} Avisos</h2><a class="link" href="#/avisos">Ver todos</a></div>
      <div class="news-list">${sortedNews().slice(0, 3).map(n => newsCard(n, false)).join('') || emptyBox('Sem avisos', 'Nada por aqui ainda.')}</div></div>
    <div><div class="feed-h"><h2>${ic('calendar')} Próximos eventos</h2><a class="link" href="#/eventos">Agenda</a></div>
      <div class="evt-list">${C('events').filter(e => String(e.date) >= todayIso()).sort((a, b) => String(a.date).localeCompare(String(b.date))).slice(0, 3).map(eventCard).join('') || emptyBox('Nada marcado', 'Os próximos eventos aparecem aqui.')}</div></div>
  </div></section>` : ''}

  <section class="sect"><div class="wrap">
    <div class="reveal home-rules-h"><div><div class="eyebrow">Regras da cidade</div>
    <h2 class="h2">Conheça as regras<br><span class="out">antes de jogar</span></h2>
    <p class="lead">${D.sections.length} seções e ${total} regras organizadas por assunto. Escolha uma seção ou use a busca.</p></div>
    <a class="btn" href="#/regras">Ver todas as regras</a></div>
    <div class="sec-grid">
      ${D.sections.map((sc, i) => `<a class="sec-card spot reveal" href="#/regras/${sc.id}" style="--sc:${LINE_COLORS[i % 10]}"><span class="ico">${ic(secIcon(sc, i))}</span><span class="tx"><small>Seção ${i + 1}</small><b>${esc(sc.name)}</b><em>${sc.groups.reduce((n, g) => n + g.rules.length, 0)} regras</em></span>${ic('arrow', 'go')}</a>`).join('')}
    </div>
  </div></section>

  <section class="sect" style="padding-top:0"><div class="wrap">
    <div class="pillars">
      <div class="pillar spot reveal"><span class="num">01</span><div class="ico">${ic('book')}</div><h3>Leia antes de colar</h3><p>"Não sabia da regra" não anula punição. Busca instantânea em todas as ${total} regras com Ctrl+K.</p><a href="#/regras">Abrir regras ${ic('arrow')}</a></div>
      <div class="pillar spot reveal"><span class="num">02</span><div class="ico">${ic('bolt')}</div><h3>${DEMO ? 'Loja VIP' : 'Entrega automática'}</h3><p>${DEMO ? 'Veja os pacotes da cidade e garanta o seu direto com a staff no Discord.' : 'Pagou no Pix, o servidor entrega na sua conta pelo ID do passaporte. Sem ticket e sem esperar staff.'}</p><a href="#/loja">Ver pacotes ${ic('arrow')}</a></div>
      <div class="pillar spot reveal"><span class="num">03</span><div class="ico">${ic('headset')}</div><h3>Denúncia com prova</h3><p>Ticket no Discord com vídeo completo e áudio. Sem prova, sem análise. Staff imparcial.</p>${s.discordUrl ? `<a href="${esc(s.discordUrl)}" target="_blank" rel="noopener">Ir para o Discord ${ic('arrow')}</a>` : ''}</div>
    </div>
  </div></section>

  <section class="sect" style="padding-top:0"><div class="wrap">
    <div class="connect reveal">
      <div><div class="eyebrow">Conexão direta</div><h2>Bora pra<br>quebrada?</h2>
        <p>Abra o FiveM, cole o endereço no F8 ou clique para conectar direto.</p>
        ${s.connectUrl ? `<div class="ip"><span id="ipTxt">connect ${esc(s.connectUrl)}</span><button class="btn sm" id="copyIp">Copiar</button></div>` : ''}
      </div>
      <div class="connect-side">
        ${s.connectUrl ? `<a class="btn red block" href="${esc(connectHref(s.connectUrl))}">Conectar agora</a>` : ''}
        ${s.discordUrl ? `<a class="btn ghost block" href="${esc(s.discordUrl)}" target="_blank" rel="noopener">Entrar no Discord</a>` : ''}
        <a class="btn ghost block" href="#/regras">Ler as regras primeiro</a>
      </div>
    </div>
  </div></section>`;
  $('#copyIp')?.addEventListener('click', () => copy('connect ' + s.connectUrl));
  countUp();
  const clk = () => { const el = $('#hudClock'); if (el) el.textContent = new Date().toLocaleTimeString('pt-BR') + ' · BRT'; };
  clk(); const clkT = setInterval(clk, 1000);
  const stopCity = startCity($('#city'));
  const stopTilt = tilt($('#logo3d'), $('#logo3d .face'), 18);
  cleanup = () => { stopCity(); stopTilt(); clearInterval(clkT); };
}
function idInfo() {
  const b = D.settings.framework || 'creative';
  if (b === 'qbcore') return { label: 'Citizen ID', numeric: false, ph: 'Ex.: ABC12345', help: 'Digite /meuid dentro da cidade pra ver o seu. A compra cai nesse personagem.' };
  if (b === 'esx') return { label: 'Código do jogador', numeric: false, ph: 'Ex.: char1:abc123...', help: 'Digite /meuid dentro da cidade pra ver o seu. A compra cai nessa conta.' };
  return { label: 'ID / Passaporte na cidade', numeric: true, ph: 'Ex.: 1234', help: 'É nessa conta que a compra será entregue. Na dúvida, use /meuid na cidade.' };
}
function connectHref(u) { return /^https?:/.test(u) ? u : 'fivem://connect/' + u.replace(/^connect\s+/, ''); }
function countUp() {
  $$('[data-count]').forEach(el => {
    const to = +el.dataset.count; const t0 = performance.now();
    const f = t => { const p = Math.min(1, (t - t0) / 1400); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  });
}

/* fundo: favela de SP à noite (morro de tijolo, caixas-d'água, gatos de fio) + skyline */
function startCity(cv) {
  if (!cv) return () => {};
  const ctx = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W, H, dpr, u, raf, last = 0, mx = 0, my = 0;
  let skyL, hillL, wins = [], lamps = [], beacons = [], drops = [];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[(Math.random() * a.length) | 0];
  const layer = () => { const c = document.createElement('canvas'); c.width = (W + 80) * dpr; c.height = H * dpr; const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); return [c, x]; };
  const hillTop = x => { const r = x / W, g = (c, w) => Math.exp(-(((r - c) / w) ** 2));
    return H * (0.80 - 0.40 * g(0.1, 0.24) - 0.44 * g(0.9, 0.26) - 0.06 * Math.sin(r * Math.PI * 6 + 1.2) * 0.5); };
  const BRICK = ['#4d2a1d', '#5a311f', '#3f2318', '#62361f', '#46271b'];
  const PLASTER = ['#2c2f38', '#35302c', '#2b343b', '#3a3431', '#30293a'];

  function build() {
    dpr = Math.min(devicePixelRatio || 1, 1.75);
    W = cv.clientWidth; H = cv.clientHeight; u = Math.max(0.7, H / 900);
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    wins = []; lamps = []; beacons = [];

    // skyline de SP ao fundo
    let s; [skyL, s] = layer();
    for (let x = -40; x < W + 80;) {
      const w = rnd(26, 70) * u, h = rnd(0.16, 0.42) * H, y = H * 0.62 - h;
      s.fillStyle = `rgb(${18 + rnd(0, 6) | 0},${20 + rnd(0, 6) | 0},${32 + rnd(0, 8) | 0})`;
      s.fillRect(x, y, w, h + H);
      for (let wy = y + 6 * u; wy < H * 0.6; wy += 9 * u) for (let wx = x + 4 * u; wx < x + w - 4 * u; wx += 7 * u) if (Math.random() < 0.09) { s.fillStyle = `rgba(255,${200 + rnd(0, 40) | 0},140,${rnd(0.25, 0.6)})`; s.fillRect(wx, wy, 2.2 * u, 3 * u); }
      if (h > 0.3 * H && Math.random() < 0.6) { s.fillStyle = '#14161f'; s.fillRect(x + w / 2, y - 30 * u, 2 * u, 30 * u); beacons.push({ x: x + w / 2 + u, y: y - 30 * u, t: rnd(0, 6) }); }
      x += w + rnd(2, 18) * u;
    }

    // morro com casas empilhadas
    let c; [hillL, c] = layer();
    c.fillStyle = '#120c0a';
    c.beginPath(); c.moveTo(-40, H); for (let x = -40; x <= W + 80; x += 8) c.lineTo(x, hillTop(x) + 8 * u); c.lineTo(W + 80, H); c.fill();
    for (let x = -40; x < W + 80;) {
      const w = rnd(26, 58) * u, top = hillTop(x + w / 2);
      if (Math.random() < 0.08) { x += rnd(6, 14) * u; continue; } // beco
      let y = H + rnd(0, 10) * u, i = 0;
      while (y > top) {
        const h = rnd(20, 30) * u, bx = x + rnd(-3, 3) * u, bw = w + rnd(-5, 4) * u;
        const brick = Math.random() < 0.62;
        c.fillStyle = brick ? pick(BRICK) : pick(PLASTER);
        c.fillRect(bx, y - h, bw, h);
        if (brick) { c.fillStyle = 'rgba(0,0,0,.18)'; for (let ly = y - h + 4 * u; ly < y; ly += 4 * u) c.fillRect(bx, ly, bw, 0.7); }
        c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(bx, y - h, bw, 2 * u);              // laje
        c.fillStyle = 'rgba(255,170,90,.05)'; c.fillRect(bx, y - h, 1.5 * u, h);        // luz lateral
        const nw = Math.random() < 0.5 ? 1 : 2;
        for (let k = 0; k < nw; k++) {
          const ww = rnd(5, 8) * u, wh = rnd(6, 9) * u, wx = bx + (k + 0.5) * bw / nw - ww / 2, wy = y - h + h * 0.3;
          c.fillStyle = '#0a0a0c'; c.fillRect(wx, wy, ww, wh);
          if (Math.random() < 0.45) wins.push({ x: wx, y: wy, w: ww, h: wh, on: Math.random() < 0.6, k: Math.random() < 0.15 ? 'tv' : Math.random() < 0.8 ? 'warm' : 'cold', t: Math.random() * 6 });
        }
        if (i === 0 && Math.random() < 0.3) { c.fillStyle = '#0b0b0d'; c.fillRect(bx + bw * 0.6, y - h * 0.62, 6 * u, h * 0.62); } // porta
        y -= h - 1; i++;
        if (y <= top) { // telhado / laje do topo
          if (Math.random() < 0.6) { // caixa-d'água azul
            const tw = rnd(9, 13) * u, th = rnd(8, 11) * u, tx = bx + rnd(2, bw - tw - 2);
            c.fillStyle = '#123f78'; c.fillRect(tx, y - th, tw, th);
            c.fillStyle = '#1a55a0'; c.beginPath(); c.ellipse(tx + tw / 2, y - th, tw / 2, 2 * u, 0, 0, Math.PI * 2); c.fill();
          }
          if (Math.random() < 0.35) { c.fillStyle = '#5b5f66'; for (let r = 0; r < 3; r++) c.fillRect(bx + 3 * u + r * 5 * u, y - 7 * u, 1, 7 * u); } // ferro da laje
          if (Math.random() < 0.25) { c.strokeStyle = '#2a2c33'; c.lineWidth = 1; c.beginPath(); c.moveTo(bx + bw * 0.3, y); c.lineTo(bx + bw * 0.3, y - 16 * u); c.moveTo(bx + bw * 0.3 - 5 * u, y - 13 * u); c.lineTo(bx + bw * 0.3 + 5 * u, y - 13 * u); c.stroke(); }
        }
      }
      if (Math.random() < 0.18) lamps.push({ x: x + w / 2, y: hillTop(x + w / 2) + rnd(30, 0.4 * H), f: Math.random() });
      x += w - rnd(0, 3) * u;
    }
    // gatos de fio cruzando o morro
    c.strokeStyle = 'rgba(8,8,10,.85)'; c.lineWidth = 1;
    for (let n = 0; n < 9; n++) {
      const y0 = rnd(0.55, 0.92) * H; let x = -40; c.beginPath(); c.moveTo(x, y0);
      while (x < W + 80) { const nx = x + rnd(90, 200) * u, ny = y0 + rnd(-30, 30) * u; c.quadraticCurveTo((x + nx) / 2, Math.max(y0, ny) + rnd(10, 28) * u, nx, ny); x = nx; }
      c.stroke();
    }
    drops = reduce ? [] : Array.from({ length: Math.round(W / 14) }, () => ({ x: rnd(0, W), y: rnd(0, H), l: rnd(10, 22), v: rnd(9, 15) }));
  }

  function draw(t) {
    raf = requestAnimationFrame(draw);
    if (t - last < 33) return; last = t;
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#05060b'); sky.addColorStop(0.45, '#120b14'); sky.addColorStop(0.75, '#2a1208'); sky.addColorStop(1, '#130906');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W * 0.5, H * 0.62, 10, W * 0.5, H * 0.62, W * 0.7);
    glow.addColorStop(0, 'rgba(255,130,40,.22)'); glow.addColorStop(1, 'rgba(255,130,40,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    const ox1 = mx * 6, ox2 = mx * 16, oy2 = my * 6;
    ctx.drawImage(skyL, -40 + ox1, 0, W + 80, H);
    for (const b of beacons) if (Math.sin(t / 500 + b.t) > 0.2) { ctx.fillStyle = '#ff2a2a'; ctx.fillRect(b.x + ox1 - 1.5, b.y - 2, 3, 3); ctx.fillStyle = 'rgba(255,42,42,.25)'; ctx.beginPath(); ctx.arc(b.x + ox1, b.y, 6, 0, 7); ctx.fill(); }
    ctx.drawImage(hillL, -40 + ox2, oy2, W + 80, H);
    for (const w of wins) {
      if (Math.random() < 0.0008) w.on = !w.on;
      if (!w.on) continue;
      let col;
      if (w.k === 'tv') { const f = 0.55 + 0.45 * Math.sin(t / 90 + w.t * 7) * Math.sin(t / 230 + w.t); col = `rgba(120,160,255,${0.35 + f * 0.5})`; }
      else if (w.k === 'warm') col = `rgba(255,${165 + (w.t * 12 | 0)},80,.85)`;
      else col = 'rgba(230,236,255,.6)';
      ctx.fillStyle = col; ctx.fillRect(w.x + ox2 - 40 + 40, w.y + oy2, w.w, w.h);
    }
    for (const l of lamps) {
      const fl = l.f < 0.1 && Math.random() < 0.1 ? 0.2 : 1, x = l.x + ox2, y = l.y + oy2;
      const g = ctx.createRadialGradient(x, y, 1, x, y, 70 * u);
      g.addColorStop(0, `rgba(255,174,43,${0.55 * fl})`); g.addColorStop(1, 'rgba(255,174,43,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 70 * u, y - 70 * u, 140 * u, 140 * u);
      ctx.fillStyle = `rgba(255,210,140,${fl})`; ctx.fillRect(x - 2, y - 2, 4, 4);
    }
    ctx.strokeStyle = 'rgba(200,210,230,.13)'; ctx.lineWidth = 1; ctx.beginPath();
    for (const d of drops) { d.y += d.v; d.x -= d.v * 0.15; if (d.y > H) { d.y = -20; d.x = rnd(0, W + 100); } ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + d.l * 0.15, d.y - d.l); }
    ctx.stroke();
  }
  const onMove = e => { mx = (e.clientX / innerWidth - 0.5) * -2; my = (e.clientY / innerHeight - 0.5) * -2; };
  let rt; const onResize = () => { clearTimeout(rt); rt = setTimeout(build, 150); };
  build(); raf = requestAnimationFrame(draw);
  addEventListener('mousemove', onMove); addEventListener('resize', onResize);
  return () => { cancelAnimationFrame(raf); removeEventListener('mousemove', onMove); removeEventListener('resize', onResize); };
}
function tilt(host, face, max) {
  if (!host || matchMedia('(hover: none)').matches) return () => {};
  const mv = e => {
    const r = host.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    face.style.transform = `rotateY(${x * max}deg) rotateX(${-y * max}deg)`;
    face.style.setProperty('--mx', (x + 0.5) * 100 + '%'); face.style.setProperty('--my', (y + 0.5) * 100 + '%');
  };
  const doc = e => { const r = host.getBoundingClientRect(); if (Math.abs(e.clientY - r.top) < 600) mv(e); };
  addEventListener('mousemove', doc);
  return () => removeEventListener('mousemove', doc);
}

/* -------------------------------------------------------------- REGRAS */
let ruleFilter = { q: '', sev: 'all' };
const SEV_ORDER = ['info', 'leve', 'media', 'ban'];
const SEV_DESC = { info: 'sem punição fixa', leve: 'advertência ou multa', media: 'dias de suspensão', ban: 'pode banir' };
function viewRules(app, secId, qs) {
  const s = D.settings;
  const total = allRules().length;
  app.innerHTML = `
  <section class="rh"><img class="rh-mark" src="${esc(s.emblem || 'assets/emblema.png')}" alt=""><div class="wrap rh-in">
    <div>
      <p class="rh-eyebrow">${ic('book')} Regras oficiais · ${esc(s.serverName)}</p>
      <h1 class="rh-title">Regras da cidade</h1>
      <p class="rh-lead">Leia antes de entrar no servidor. Entrou na cidade, você declara que conhece todas as regras. Não saber não livra ninguém da punição.</p>
      <div class="rh-stats"><span><b>${D.sections.length}</b> seções</span><span><b>${total}</b> regras</span>${s.rulesUpdatedAt ? `<span>Atualizado em <b>${fmtDate(s.rulesUpdatedAt)}</b></span>` : ''}<a class="rh-chg" href="#/mudancas">${ic('repeat')} Ver o que mudou</a></div>
    </div>
    <div class="rh-quick"><p>Mais procuradas</p><div>${['Amor à Vida', 'Power Gaming', 'Metagaming', 'Combat Login', 'Safezones', 'Revenge Kill', 'Roubo a Residência', 'Helicóptero', 'Algemas', 'Lista Negra'].map(t => `<button data-quick="${esc(t)}">${esc(t)}</button>`).join('')}</div></div>
  </div></section>
  <div class="wrap rl">
    <aside class="rl-side">
      <p class="rl-side-t">Seções</p>
      <ol id="lineNav">${D.sections.map((sc, i) => `<li><a href="#/regras/${sc.id}" data-sec="${sc.id}" style="--sc:${LINE_COLORS[i % 10]}"><span class="n">${i + 1}</span><span class="t">${esc(sc.name)}</span><span class="c">${sc.groups.reduce((n, g) => n + g.rules.length, 0)}</span></a></li>`).join('')}</ol>
      <div class="rl-prog"><div class="bar"><i id="progBar"></i></div><small id="progTxt"></small></div>
    </aside>
    <div class="rl-main">
      <div class="rl-tools">
        <label class="rl-search">${ic('search')}<input id="rq" type="search" placeholder="Buscar regra: ex. amor à vida, helicóptero, CL…" value="${esc(ruleFilter.q)}" autocomplete="off"></label>
        <select id="secSel" aria-label="Ir para seção"><option value="">Ir para seção…</option>${D.sections.map((sc, i) => `<option value="${sc.id}">${i + 1}. ${esc(sc.name)}</option>`).join('')}</select>
        <button class="rl-btn" id="toggleAll">Abrir todas</button>
      </div>
      <div class="sev-cards" id="sevCards">${SEV_ORDER.map(k => `<button data-sev="${k}" class="sc-${k}${ruleFilter.sev === k ? ' on' : ''}"><i></i><span><b>${SEV[k].label}</b><small>${allRules().filter(x => severity(x.r) === k).length} regras · ${SEV_DESC[k]}</small></span></button>`).join('')}</div>
      <p class="rl-info" id="rlInfo"></p>
      <div id="ruleList"></div>
    </div>
  </div>`;
  const draw = () => {
    const q = ruleFilter.q.trim(); const nq = norm(q);
    let html = '', shown = 0;
    D.sections.forEach((sc, si) => {
      let body = '';
      sc.groups.forEach(g => {
        const rs = g.rules.filter(r => (ruleFilter.sev === 'all' || severity(r) === ruleFilter.sev) && (!nq || nq.split(/\s+/).every(w => INDEX.find(x => x.r === r).text.includes(w))));
        if (!rs.length) return;
        shown += rs.length;
        body += `<h3 class="rl-group">${esc(g.name)}</h3><div class="rl-list">${rs.map(r => ruleCard(r, q, !!nq)).join('')}</div>`;
      });
      if (body) {
        const rs = sc.groups.flatMap(g => g.rules);
        const lidas = rs.filter(r => read.has(r.id)).length;
        html += `<section class="rl-sec" id="${sc.id}" style="--sc:${LINE_COLORS[si % 10]}"><header class="rl-sec-h">
          <span class="n">${String(si + 1).padStart(2, '0')}</span>
          <span class="ico">${ic(secIcon(sc, si))}</span>
          <div class="tx"><small>Seção ${si + 1} de ${D.sections.length}</small><h2>${esc(sc.name)}</h2><p>${rs.length} regras · ${sc.groups.map(g => esc(g.name)).join(' · ')}</p></div>
          <div class="pr" title="Regras lidas nesta seção"><b>${lidas}/${rs.length}</b><small>lidas</small><i><s style="width:${rs.length ? lidas / rs.length * 100 : 0}%"></s></i></div>
        </header>${body}</section>`;
      }
    });
    $('#ruleList').innerHTML = html || `<div class="empty"><b>Nada encontrado</b>Tente outra palavra ou escolha "Todas as punições".</div>`;
    $('#rlInfo').innerHTML = nq || ruleFilter.sev !== 'all'
      ? `${shown} ${shown === 1 ? 'regra encontrada' : 'regras encontradas'}${q ? ` para "<b>${esc(q)}</b>"` : ''} · <button class="link" id="clearF">limpar filtros</button>`
      : `Toque no título para ler a regra completa.`;
    $('#clearF')?.addEventListener('click', () => { ruleFilter = { q: '', sev: 'all' }; $('#rq').value = ''; $$('#sevCards button').forEach(x => x.classList.remove('on')); draw(); });
    $('#toggleAll').textContent = $$('.ri.open').length && $$('.ri.open').length === $$('.ri').length ? 'Fechar todas' : 'Abrir todas';
    updateProgress();
  };
  draw();
  let tmr; $('#rq').addEventListener('input', e => { clearTimeout(tmr); tmr = setTimeout(() => { ruleFilter.q = e.target.value; draw(); }, 160); });
  $('#sevCards').onclick = e => { const b = e.target.closest('button'); if (!b) return; ruleFilter.sev = ruleFilter.sev === b.dataset.sev ? 'all' : b.dataset.sev; $$('#sevCards button').forEach(x => x.classList.toggle('on', x.dataset.sev === ruleFilter.sev)); draw(); };
  $$('[data-quick]').forEach(b => b.onclick = () => { ruleFilter.q = b.dataset.quick; $('#rq').value = b.dataset.quick; draw(); window.scrollTo({ top: $('.rl').getBoundingClientRect().top + scrollY - 80, behavior: 'smooth' }); });
  $('#secSel').onchange = e => { if (e.target.value) { goSec(e.target.value); e.target.value = ''; } };
  $('#toggleAll').onclick = () => {
    const all = $$('.ri'); const open = all.some(x => !x.classList.contains('open'));
    all.forEach(x => { x.classList.toggle('open', open); x.querySelector('.ri-h').setAttribute('aria-expanded', open); if (open) markRead(x.dataset.id); });
    $('#toggleAll').textContent = open ? 'Fechar todas' : 'Abrir todas';
  };
  $('#ruleList').addEventListener('click', e => {
    const h = e.target.closest('.ri-h');
    if (h) { const card = h.parentElement; const o = card.classList.toggle('open'); h.setAttribute('aria-expanded', o); if (o) markRead(card.dataset.id); return; }
    const cp = e.target.closest('[data-copy]');
    if (cp) copy(location.origin + location.pathname + '#/regras?r=' + cp.dataset.copy, 'Link da regra copiado');
  });
  $('#lineNav').addEventListener('click', e => { const a = e.target.closest('a'); if (!a) return; e.preventDefault(); history.replaceState(null, '', '#/regras/' + a.dataset.sec); goSec(a.dataset.sec); });
  const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) $$('#lineNav a').forEach(a => a.classList.toggle('on', a.dataset.sec === en.target.id)); }), { rootMargin: '-25% 0px -65% 0px' });
  $$('.rl-sec').forEach(p => io.observe(p));
  cleanup = () => io.disconnect();
  const rid = qs.get('r');
  if (rid) setTimeout(() => openRule(rid), 80);
  else if (secId) setTimeout(() => goSec(secId), 80);
}
function goSec(id) { const el = document.getElementById(id); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 140, behavior: 'smooth' }); }
function openRule(id) {
  const card = $(`.ri[data-id="${CSS.escape(id)}"]`);
  if (!card) return;
  card.classList.add('open', 'flash'); markRead(id);
  window.scrollTo({ top: card.getBoundingClientRect().top + scrollY - 150, behavior: 'smooth' });
  setTimeout(() => card.classList.remove('flash'), 1700);
}
function ruleCard(r, q, open) {
  const { no, title } = splitTitle(r.title);
  const sk = severity(r), sv = SEV[sk];
  const tIc = I.firstIcon(title) || 'doc';
  return `<article class="ri${open ? ' open' : ''}" data-id="${esc(r.id)}" data-sev="${sk}">
    <button class="ri-h" aria-expanded="${open}"><span class="ri-ic">${ic(tIc)}</span><span class="ri-no">${no !== '§' ? esc(no) : ''}</span><span class="ri-t">${hl(I.strip(title), q)}</span><span class="ri-sev s-${sk}"><i></i>${sv.label}</span>${ic('chevron', 'ri-chev')}</button>
    <div class="ri-b"><div><div class="ri-c${r.example || r.punishments?.length ? ' two' : ''}">
      <div class="ri-txt">${renderBody(r.body, q) || '<p>Sem texto adicional.</p>'}
        <button class="ri-link" data-copy="${esc(r.id)}">${ic('link')} Copiar link desta regra</button></div>
      ${r.example || r.punishments?.length ? `<aside class="ri-side">
        ${r.punishments?.length ? `<div class="ri-pun s-${sk}"><b>${ic('scale')} Punição</b><ol>${r.punishments.map(p => `<li>${I.iconize(hl(p, q))}</li>`).join('')}</ol></div>` : ''}
        ${r.example ? `<div class="ri-ex"><b>${ic('ban')} Não faça isso</b><p>${I.iconize(hl(r.example, q))}</p></div>` : ''}
      </aside>` : ''}
    </div></div></div></article>`;
}
function markRead(id) { if (read.has(id)) return; read.add(id); store.set('c2_read', [...read]); updateProgress(); }
function updateProgress() {
  const all = allRules(); const done = all.filter(x => read.has(x.r.id)).length;
  const bar = $('#progBar'); if (!bar) return;
  bar.style.width = (done / all.length * 100) + '%';
  $('#progTxt').textContent = `Você leu ${done} de ${all.length} regras`;
  D.sections.forEach(sc => {
    const rs = sc.groups.flatMap(g => g.rules);
    $(`#lineNav a[data-sec="${sc.id}"]`)?.classList.toggle('done', rs.length > 0 && rs.every(r => read.has(r.id)));
    const pr = document.querySelector(`#${CSS.escape(sc.id)} .pr`);
    if (pr) { const l = rs.filter(r => read.has(r.id)).length; pr.querySelector('b').textContent = `${l}/${rs.length}`; pr.querySelector('s').style.width = (l / rs.length * 100) + '%'; }
  });
}

/* -------------------------------------------------------------- páginas da cidade */
const C = k => (D.content && Array.isArray(D.content[k]) ? D.content[k] : []);
const fmtDay = iso => { if (!iso) return ''; const [y, m, d] = String(iso).slice(0, 10).split('-'); return `${d}/${m}/${y}`; };
const MES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
const paras = t => String(t || '').split(/\n+/).filter(x => x.trim()).map(x => `<p>${I.iconize(esc(x))}</p>`).join('');
const todayIso = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
function pageHead(eyebrow, title, lead, extra = '') {
  return `<section class="rh"><img class="rh-mark" src="${esc(D.settings.emblem || 'assets/emblema.png')}" alt=""><div class="wrap"><p class="rh-eyebrow">${eyebrow}</p><h1 class="rh-title">${title}</h1>${lead ? `<p class="rh-lead">${lead}</p>` : ''}${extra}</div></section>`;
}
const emptyBox = (t, s) => `<div class="empty"><b>${t}</b>${s}</div>`;

function viewHowto(app) {
  const steps = C('howto');
  app.innerHTML = pageHead(`${ic('flag')} Primeiros passos`, 'Como entrar na cidade', 'Do zero até a primeira cena. Siga na ordem e qualquer dúvida chame a staff no Discord.') + `
  <div class="wrap pg"><ol class="steps-big">${steps.map((s, i) => `
    <li class="sb reveal"><span class="sb-n">${i + 1}</span><div class="sb-t"><h3>${esc(s.title)}</h3>${paras(s.text)}
      ${s.link ? `<a class="btn sm" href="${esc(s.link)}" ${/^https?:/.test(s.link) ? 'target="_blank" rel="noopener"' : ''}>${esc(s.linkLabel || 'Abrir')}</a>` : ''}</div></li>`).join('') || emptyBox('Em breve', 'O passo a passo ainda vai ser publicado.')}</ol></div>`;
}

function newsCard(n, big) {
  return `<article class="news reveal${n.pinned ? ' pin' : ''}${big ? ' big' : ''}">
    ${n.image ? `<img class="news-img" src="${esc(n.image)}" alt="" loading="lazy">` : ''}
    <div class="news-b"><div class="news-m">${n.pinned ? `<span class="tagp">${ic('pin')} Fixado</span>` : ''}${n.tag ? `<span class="tagn">${esc(n.tag)}</span>` : ''}<time>${fmtDay(n.date)}</time></div>
    <h3>${esc(n.title)}</h3>${big ? paras(n.text) : `<p>${esc(String(n.text || '').slice(0, 180))}${String(n.text || '').length > 180 ? '...' : ''}</p>`}</div></article>`;
}
const sortedNews = () => C('news').slice().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.date).localeCompare(String(a.date)));
function viewNews(app) {
  const list = sortedNews();
  app.innerHTML = pageHead(`${ic('siren')} Mural da cidade`, 'Avisos', 'Novidades, manutenções, mudanças e recados da staff.') +
    `<div class="wrap pg"><div class="news-list">${list.map(n => newsCard(n, true)).join('') || emptyBox('Sem avisos', 'Nenhum aviso publicado ainda.')}</div></div>`;
}

const FTYPES = { faccao: 'Facções', policia: 'Polícia', saude: 'Saúde', emprego: 'Empregos', outro: 'Outros' };
let facF = 'all';
function viewFactions(app) {
  const all = C('factions');
  const types = Object.keys(FTYPES).filter(t => all.some(f => (f.type || 'outro') === t));
  app.innerHTML = pageHead(`${ic('users')} Quem é quem`, 'Facções e empregos', 'As organizações da cidade, quem comanda e como fazer parte.') + `
  <div class="wrap pg">${all.length ? `<div class="store-tabs" id="facTabs"><button data-t="all" class="${facF === 'all' ? 'on' : ''}">Todas</button>${types.map(t => `<button data-t="${t}" class="${facF === t ? 'on' : ''}">${FTYPES[t]}</button>`).join('')}</div>` : ''}
  <div class="fac-grid" id="facGrid"></div></div>`;
  const draw = () => {
    const list = all.filter(f => facF === 'all' || (f.type || 'outro') === facF);
    $('#facGrid').innerHTML = list.map(f => `<article class="fac reveal" style="--fc:${esc(f.color || '#ffae2b')}">
      <div class="fac-h"><span class="fac-logo">${f.logo ? `<img src="${esc(f.logo)}" alt="">` : ic({ faccao: 'swords', policia: 'police', saude: 'medic', emprego: 'bag' }[f.type] || 'users')}</span>
      <div><small>${FTYPES[f.type] || 'Outros'}</small><h3>${esc(f.name)}</h3>${f.leader ? `<span class="fac-lead">${ic('crown')} ${esc(f.leader)}</span>` : ''}</div></div>
      ${f.description ? `<div class="fac-d">${paras(f.description)}</div>` : ''}
      ${f.howToJoin ? `<div class="fac-j"><b>Como entrar</b>${paras(f.howToJoin)}</div>` : ''}
      ${f.discord ? `<a class="btn ghost sm" href="${esc(f.discord)}" target="_blank" rel="noopener">${ic('discord')} Discord</a>` : ''}
    </article>`).join('') || emptyBox('Em breve', 'As facções e empregos ainda vão ser cadastrados.');
    observeReveal();
  };
  draw();
  $('#facTabs')?.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; facF = b.dataset.t; $$('#facTabs button').forEach(x => x.classList.toggle('on', x === b)); draw(); });
}

function eventCard(e) {
  const [y, m, d] = String(e.date || '').split('-');
  return `<article class="evt reveal">
    <div class="evt-d"><b>${d || '--'}</b><span>${MES[(+m || 1) - 1]}</span><small>${y || ''}</small></div>
    <div class="evt-b">${e.type ? `<span class="tagn">${esc(e.type)}</span>` : ''}<h3>${esc(e.title)}</h3>
      <p class="evt-m">${e.time ? `${ic('clock')} ${esc(e.time)}` : ''}${e.place ? ` &nbsp;${ic('mappin')} ${esc(e.place)}` : ''}</p>
      ${paras(e.description)}</div>
    ${e.image ? `<img class="evt-img" src="${esc(e.image)}" alt="" loading="lazy">` : ''}
  </article>`;
}
function viewEvents(app) {
  const t = todayIso();
  const all = C('events').slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const next = all.filter(e => String(e.date) >= t), past = all.filter(e => String(e.date) < t).reverse();
  app.innerHTML = pageHead(`${ic('calendar')} Agenda`, 'Eventos', 'Corridas, invasões marcadas, eventos da prefeitura e tudo que vai rolar na cidade.') + `
  <div class="wrap pg"><h2 class="pg-h">Próximos</h2><div class="evt-list">${next.map(eventCard).join('') || emptyBox('Nada marcado', 'Nenhum evento marcado por enquanto. Fique de olho nos avisos.')}</div>
  ${past.length ? `<details class="past"><summary>Eventos que já aconteceram (${past.length})</summary><div class="evt-list">${past.map(eventCard).join('')}</div></details>` : ''}</div>`;
}

const ytId = u => (String(u).match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/) || [])[1];
const PLAT = { twitch: 'Twitch', kick: 'Kick', youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram' };
function viewGallery(app) {
  const st = C('streamers'), gal = C('gallery');
  app.innerHTML = pageHead(`${ic('camera')} Cidade em cena`, 'Galeria e streamers', 'Prints, clipes e quem transmite a COHAB 2.') + `
  <div class="wrap pg">
    <h2 class="pg-h">Streamers oficiais</h2>
    <div class="str-grid">${st.map((s, i) => `<article class="str reveal" data-pl="${esc(s.platform)}">
      <span class="str-av">${s.avatar ? `<img src="${esc(s.avatar)}" alt="">` : esc((s.name || '?').slice(0, 1).toUpperCase())}</span>
      <div class="str-t"><b>${esc(s.name)}</b><small>${PLAT[s.platform] || esc(s.platform || '')}</small></div>
      ${['twitch', 'kick'].includes(s.platform) && s.channel ? `<button class="btn sm" data-watch="${i}">${ic('play')} Assistir</button>` : s.url ? `<a class="btn sm ghost" href="${esc(s.url)}" target="_blank" rel="noopener">Abrir canal</a>` : ''}
    </article>`).join('') || emptyBox('Em breve', 'Os streamers oficiais ainda vão ser cadastrados.')}</div>
    <h2 class="pg-h">Galeria</h2>
    <div class="gal-grid">${gal.map((g, i) => {
      const y = ytId(g.url); const thumb = y ? `https://img.youtube.com/vi/${y}/hqdefault.jpg` : g.url;
      return `<button class="gal reveal" data-gal="${i}"><img src="${esc(thumb)}" alt="${esc(g.caption || '')}" loading="lazy">${y ? `<span class="gal-play">${ic('play')}</span>` : ''}${g.caption ? `<span class="gal-c">${esc(g.caption)}</span>` : ''}</button>`;
    }).join('') || emptyBox('Em breve', 'Prints e clipes da cidade vão aparecer aqui.')}</div>
  </div>`;
  app.onclick = e => {
    const w = e.target.closest('[data-watch]');
    if (w) { const s = st[+w.dataset.watch]; const src = s.platform === 'twitch' ? `https://player.twitch.tv/?channel=${encodeURIComponent(s.channel)}&parent=${location.hostname}` : `https://player.kick.com/${encodeURIComponent(s.channel)}`; return lightbox(`<iframe src="${src}" allowfullscreen allow="autoplay; fullscreen"></iframe>`, s.name); }
    const g = e.target.closest('[data-gal]');
    if (g) { const it = gal[+g.dataset.gal]; const y = ytId(it.url); lightbox(y ? `<iframe src="https://www.youtube.com/embed/${y}?autoplay=1" allowfullscreen allow="autoplay; fullscreen"></iframe>` : `<img src="${esc(it.url)}" alt="">`, it.caption); }
  };
}
function lightbox(inner, cap) {
  const el = document.createElement('div'); el.className = 'lb';
  el.innerHTML = `<div class="lb-in"><button class="x" aria-label="Fechar">×</button><div class="lb-m">${inner}</div>${cap ? `<p>${esc(cap)}</p>` : ''}</div>`;
  el.onclick = e => { if (e.target === el || e.target.closest('.x')) el.remove(); };
  document.body.append(el);
}

function viewChangelog(app) {
  const list = C('changelog');
  const T = { added: ['Nova', 'ok'], edited: ['Alterada', 'warn'], removed: ['Removida', 'bad'] };
  app.innerHTML = pageHead(`${ic('repeat')} Transparência`, 'Mudanças nas regras', 'Tudo que mudou nas regras, com data e quem alterou. Ninguém pode dizer que não viu.', `<p class="rh-meta"><a class="link" href="#/regras">Voltar para as regras</a></p>`) + `
  <div class="wrap pg"><ol class="chg">${list.map(c => `<li class="reveal"><div class="chg-h"><time>${fmtDate(c.at)}</time><span>por <b>${esc(c.by || 'Staff')}</b></span></div>
    ${c.note ? `<p class="chg-n">${esc(c.note)}</p>` : ''}
    <ul>${(c.changes || []).map(x => `<li><span class="chip-${T[x.type]?.[1] || 'warn'}">${T[x.type]?.[0] || 'Alterada'}</span> ${x.type !== 'removed' && x.id ? `<a href="#/regras?r=${esc(x.id)}">${esc(x.title)}</a>` : esc(x.title)} <small>${esc(x.section || '')}</small></li>`).join('')}</ul></li>`).join('') || emptyBox('Sem mudanças registradas', 'A partir de agora, toda alteração publicada nas regras aparece aqui.')}</ol></div>`;
}

/* -------------------------------------------------------------- busca rápida */
let palSel = 0, palList = [];
function openPalette() { $('#palette').hidden = false; $('#palInput').value = ''; drawPalette(''); setTimeout(() => $('#palInput').focus(), 20); }
function closePalette() { $('#palette').hidden = true; }
function drawPalette(q) {
  const nq = norm(q).trim();
  const words = nq.split(/\s+/).filter(Boolean);
  palList = (words.length ? INDEX.filter(x => words.every(w => x.text.includes(w))).sort((a, b) => (norm(b.r.title).includes(nq) ? 1 : 0) - (norm(a.r.title).includes(nq) ? 1 : 0)) : INDEX.slice(0, 8)).slice(0, 30);
  palSel = 0;
  $('#palRes').innerHTML = palList.length ? palList.map((x, i) => {
    const sv = SEV[severity(x.r)];
    const snippet = [...(x.r.body || []), x.r.example].find(l => words.some(w => norm(l).includes(w))) || x.r.body?.[0] || '';
    return `<button class="pal-item ${i === 0 ? 'on' : ''}" data-i="${i}" style="--sev:${sv.c}"><span class="no">${esc(x.no)}</span><span><b>${hl(I.strip(x.title), q)}</b><small>${esc(x.s.name)} · ${hl(I.strip(snippet), q)}</small></span></button>`;
  }).join('') : `<div class="pal-empty">Nenhuma regra com "${esc(q)}"</div>`;
}
function pickPalette(i) {
  const x = palList[i]; if (!x) return;
  closePalette(); ruleFilter = { q: '', sev: 'all' };
  location.hash = '#/regras?r=' + x.r.id;
}

/* -------------------------------------------------------------- LOJA */
let storeCat = 'all';
function emblem(p) {
  if (p.emblem) return p.emblem;
  return { vip: 'VIP', money: 'R$', cars: 'V8', extras: '+' }[p.category] || '★';
}
function viewStore(app) {
  const s = D.settings;
  const cats = [{ id: 'all', name: 'Tudo' }, ...(D.categories || []).filter(c => D.packages.some(p => p.category === c.id))];
  app.innerHTML = `
  <section class="page-head"><div class="wrap">
    <div class="eyebrow">${DEMO ? 'Loja oficial' : 'Loja oficial · Entrega automática'}</div>
    <h1 class="h2">Loja da<br><span class="out">Cohab</span></h1>
    <p class="lead">${esc(s.storeNotice || '')}</p>
  </div></section>
  <div class="wrap">
    ${s.storeOpen === false ? `<div class="empty" style="margin-bottom:100px"><b>Loja fechada</b>Volte em breve.</div>` : `
    <div class="store-trust">${(DEMO ? [['discord', 'Compra pelo Discord', 'Abra um ticket com a staff'], ['pad', 'Entregue na cidade', 'Direto no seu passaporte'], ['shieldok', 'VIP sem imunidade', 'As regras valem pra todos']] : [['pix', 'Pix na hora', 'Aprovação automática'], ['pad', 'Cai direto na conta', 'Pelo ID do seu passaporte'], ['shieldok', 'Acompanhe o pedido', 'Status em tempo real']]).map(([i, b, t]) => `<div class="trust spot"><span class="i">${ic(i)}</span><div><b>${b}</b><small>${t}</small></div></div>`).join('')}</div>
    <div class="store-tabs" id="tabs">${cats.map(c => `<button data-c="${c.id}" class="${storeCat === c.id ? 'on' : ''}">${esc(c.name)}</button>`).join('')}</div>
    <div class="grid-pk" id="pkGrid"></div>`}
  </div>`;
  if (s.storeOpen === false) return;
  const draw = () => {
    const list = D.packages.filter(p => storeCat === 'all' || p.category === storeCat);
    $('#pkGrid').innerHTML = list.map((p, i) => {
      const soldOut = p.stock !== '' && p.stock != null && +p.stock <= 0;
      const off = p.available === false || soldOut;
      return `
      <div class="pk reveal${off ? ' off' : ''}" data-tier="${esc(p.tier || '')}" style="transition-delay:${i * 50}ms">
        <div class="pk-in">
          ${p.badge ? `<span class="pk-badge">${esc(p.badge)}</span>` : ''}
          <div class="pk-art${p.image ? ' poster' : ''}"><div class="grid-bg"></div>${p.image ? `<img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">` : `<span class="emblem">${esc(emblem(p))}</span>`}${off ? `<div class="stamp">${ic('ban')}${p.available === false ? 'Produto indisponível' : 'Esgotado'}</div>` : ''}</div>
          <div class="pk-body">
            <span class="pk-tier">${esc((D.categories || []).find(c => c.id === p.category)?.name || '')}</span>
            <h3>${esc(p.name)}</h3>
            <p>${esc(p.description)}</p>
            <ul>${(p.perks || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
            <div class="pk-foot">
              <div class="price">${p.oldPrice ? `<small>${BRL(p.oldPrice)}</small>` : ''}<b>${BRL(p.price).replace('R$', '<sup>R$</sup>')}</b></div>
              ${off ? `<button class="add" disabled>${p.available === false ? 'Indisponível' : 'Esgotado'}</button>` : DEMO ? `<a class="add" href="${esc(D.settings.storeUrl || D.settings.discordUrl || '#')}" target="_blank" rel="noopener">${ic('discord')}Comprar no Discord</a>` : `<button class="add" data-add="${esc(p.id)}">${ic('cart')}Comprar</button>`}
            </div>
          </div>
        </div>
      </div>`; }).join('') || `<div class="empty"><b>Sem pacotes</b>Nenhum pacote nessa categoria.</div>`;
    observeReveal();
    $$('.pk').forEach(el => {
      el.addEventListener('mousemove', e => {
        const r = el.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(900px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg) translateY(-4px)`;
        el.style.setProperty('--sx', (x + 0.5) * 100 + '%');
      });
      el.addEventListener('mouseleave', () => (el.style.transform = ''));
    });
  };
  draw();
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; storeCat = b.dataset.c; $$('#tabs button').forEach(x => x.classList.toggle('on', x === b)); draw(); });
  $('#pkGrid').addEventListener('click', e => { const b = e.target.closest('[data-add]'); if (b && !b.disabled) addToCart(b.dataset.add); });
}

/* -------------------------------------------------------------- carrinho */
function saveCart() { store.set('c2_cart', cart); drawCart(); }
function addToCart(id) {
  const pk = D.packages.find(p => p.id === id); if (!pk || pk.available === false) return toast('Produto indisponível');
  const it = cart.find(x => x.id === id);
  if (it) it.qty = Math.min(10, it.qty + 1); else cart.push({ id, qty: 1 });
  saveCart(); toast('Adicionado ao carrinho');
  const b = $('#cartBtn'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
}
function cartItems() { return cart.map(c => ({ ...c, p: D.packages.find(p => p.id === c.id) })).filter(c => c.p && c.p.available !== false); }
let coupon = null;
function cartTotals() {
  const items = cartItems();
  const sub = items.reduce((s, c) => s + c.p.price * c.qty, 0);
  const disc = coupon ? Math.round(sub * coupon.percent) / 100 : 0;
  return { items, sub, disc, total: Math.max(items.length ? 1 : 0, sub - disc) };
}
function drawCart() {
  const { items, sub, disc, total } = cartTotals();
  const n = items.reduce((s, c) => s + c.qty, 0);
  const cc = $('#cartCount'); cc.textContent = n; cc.classList.toggle('has', n > 0);
  $('#cartList').innerHTML = items.length ? items.map(c => `
    <div class="ci" data-tier="${esc(c.p.tier || '')}"><span class="sw">${esc(emblem(c.p)).slice(0, 3)}</span>
      <div class="nm"><b>${esc(c.p.name)}</b><small>${BRL(c.p.price)}</small></div>
      <div class="qty"><button data-q="-1" data-id="${esc(c.id)}">−</button><span>${c.qty}</span><button data-q="1" data-id="${esc(c.id)}">+</button></div></div>`).join('')
    : `<div class="empty" style="margin-top:20px"><b>Vazio</b>Escolha um pacote na loja.</div>`;
  $('#cartFoot').innerHTML = items.length ? `
    <div class="sum-row"><span>Subtotal</span><span>${BRL(sub)}</span></div>
    ${disc ? `<div class="sum-row" style="color:var(--ok)"><span>Cupom ${esc(coupon.code)} (−${coupon.percent}%)</span><span>−${BRL(disc)}</span></div>` : ''}
    <div class="sum-row total"><span>Total</span><b>${BRL(total)}</b></div>
    <button class="btn block" id="goCheckout">Finalizar com Pix</button>` : `<a class="btn ghost block" href="#/loja" data-close-drawer>Ir para a loja</a>`;
}
function openDrawer() { $('#drawer').classList.add('on'); $('#scrim').classList.add('on'); $('#drawer').setAttribute('aria-hidden', 'false'); }
function closeDrawer() { $('#drawer').classList.remove('on'); $('#scrim').classList.remove('on'); $('#drawer').setAttribute('aria-hidden', 'true'); }

/* -------------------------------------------------------------- checkout */
let poll = null;
function closeCheckout() { $('#checkout').hidden = true; clearInterval(poll); }
function steps(n) { return `<div class="steps">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div>`; }
function openCheckout() {
  closeDrawer();
  const { total } = cartTotals();
  const saved = store.get('c2_buyer', {});
  $('#checkout').hidden = false;
  $('#checkoutBox').innerHTML = `
    <div class="mh"><h3>Identificação</h3><button class="x" data-close-modal>×</button></div>${steps(1)}
    <form class="mb" id="ckForm">
      <div class="row2">
        <div class="field"><label>${esc(idInfo().label)} *</label><input name="gameId" ${idInfo().numeric ? 'inputmode="numeric"' : ''} required placeholder="${esc(idInfo().ph)}" value="${esc(saved.gameId || '')}"><small>${esc(idInfo().help)}</small></div>
        <div class="field"><label>Nome do personagem</label><input name="name" placeholder="Ex.: Vinicius Kauã" value="${esc(saved.name || '')}"></div>
      </div>
      <div class="row2">
        <div class="field"><label>E-mail *</label><input name="email" type="email" required placeholder="voce@email.com" value="${esc(saved.email || '')}"></div>
        <div class="field"><label>Discord</label><input name="discord" placeholder="@seuusuario" value="${esc(saved.discord || '')}"></div>
      </div>
      <div class="field"><label>Cupom</label><div class="coupon"><input id="cpIn" placeholder="Opcional" value="${esc(coupon?.code || '')}" style="height:50px;padding:0 16px;border-radius:12px;background:var(--concrete);border:1px solid var(--line2);outline:0"><button type="button" class="btn ghost sm" id="cpBtn" style="height:50px">Aplicar</button></div></div>
      <label class="check"><input type="checkbox" name="accept" required> <span>Confirmo que o ID está correto, li as <a href="#/regras" style="color:var(--sodium)" data-close-modal>regras da cidade</a> e entendo que VIP não dá imunidade e que não há reembolso por punições.</span></label>
      <div class="err" id="ckErr"></div>
      <div class="sum-row total"><span>Total</span><b id="ckTotal">${BRL(total)}</b></div>
      <button class="btn block" id="ckBtn">Gerar Pix</button>
    </form>`;
  $('#cpBtn').onclick = applyCoupon;
  $('#ckForm').onsubmit = async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    f.accept = !!f.accept;
    store.set('c2_buyer', { gameId: f.gameId, name: f.name, email: f.email, discord: f.discord });
    const btn = $('#ckBtn'); btn.disabled = true; btn.textContent = 'Gerando Pix…'; $('#ckErr').textContent = '';
    try {
      const body = { ...f, items: cart, coupon: coupon?.code };
      const o = DEMO ? demoOrder(body) : await api('/api/orders', body);
      saveOrderRef(o.code);
      cart = []; coupon = null; saveCart();
      showPayment(o);
    } catch (err) { $('#ckErr').textContent = err.message; btn.disabled = false; btn.textContent = 'Gerar Pix'; }
  };
}
async function applyCoupon() {
  const code = $('#cpIn').value.trim();
  if (!code) { coupon = null; drawCart(); $('#ckTotal').textContent = BRL(cartTotals().total); return; }
  try {
    coupon = DEMO ? (code.toUpperCase() === 'COHAB10' ? { code: 'COHAB10', percent: 10 } : (() => { throw new Error('Cupom inválido ou esgotado'); })()) : await api('/api/coupon', { code });
    toast(`Cupom ${coupon.code}: −${coupon.percent}%`); drawCart(); $('#ckTotal').textContent = BRL(cartTotals().total); $('#ckErr').textContent = '';
  } catch (e) { coupon = null; $('#ckErr').textContent = e.message; }
}
function showPayment(o) {
  const box = $('#checkoutBox');
  if (o.status !== 'pending') return showDelivery(o);
  const pix = o.payMode === 'pix' && o.qr;
  box.innerHTML = `
    <div class="mh"><h3>Pagamento</h3><button class="x" data-close-modal>×</button></div>${steps(2)}
    <div class="mb">
      <div class="pix">
        <span class="chip">Pedido <b>${esc(o.code)}</b> · ${BRL(o.total)}</span>
        ${pix ? `<div class="qr">${o.qrBase64 ? `<img src="data:image/png;base64,${o.qrBase64}" alt="QR Code Pix">` : ''}</div>
          <div class="copyline"><input readonly value="${esc(o.qr)}" id="pixCode"><button class="btn sm" id="pixCopy">Copiar</button></div>
          <span class="timer" id="pixTimer">O Pix expira em 30:00</span>
          <p style="margin:0;color:var(--muted)">Abra o app do seu banco → Pix → <b>Pagar com QR Code</b> ou <b>Pix Copia e Cola</b>. A confirmação é automática.</p>`
        : `<div class="order-card" style="text-align:left;width:100%"><b>Pagamento manual</b><p style="color:var(--muted);margin:6px 0 10px">${esc(o.manualPixInstructions || 'Aguardando configuração do Pix automático pela staff.')}</p>
            ${o.manualPixKey ? `<div class="copyline"><input readonly value="${esc(o.manualPixKey)}" id="pixCode"><button class="btn sm" id="pixCopy">Copiar chave</button></div>` : ''}
            <p style="color:var(--muted);margin:10px 0 0;font-size:14px">Assim que a staff aprovar, a entrega na cidade é automática.</p></div>`}
        <div class="chip" id="waitChip"><i class="dot" style="width:8px;height:8px;border-radius:50%;background:var(--sodium);animation:pulse 1.4s infinite"></i> Aguardando pagamento…</div>
        ${DEMO ? `<button class="btn ghost sm" id="demoPay">Simular pagamento (demonstração)</button>` : ''}
        <a href="#/pedido/${esc(o.code)}" data-close-modal style="color:var(--muted);font-size:14px">Acompanhar depois pelo código ${esc(o.code)} →</a>
      </div>
    </div>`;
  $('#pixCopy')?.addEventListener('click', () => copy($('#pixCode').value, 'Código Pix copiado'));
  const exp = o.createdAt + 30 * 60e3;
  const tick = () => { const t = Math.max(0, exp - Date.now()); const el = $('#pixTimer'); if (el) el.textContent = t ? `O Pix expira em ${String(t / 60e3 | 0).padStart(2, '0')}:${String((t % 60e3) / 1e3 | 0).padStart(2, '0')}` : 'Pix expirado. Gere um novo pedido.'; };
  tick();
  clearInterval(poll);
  let n = 0;
  poll = setInterval(async () => {
    tick();
    if (++n % 4) return;
    const u = DEMO ? demoGet(o.code) : await api('/api/orders/' + o.id).catch(() => null);
    if (u && u.status !== 'pending') { clearInterval(poll); showDelivery(u); }
  }, 1000);
  $('#demoPay')?.addEventListener('click', () => { demoAdvance(o.code); });
}
function showDelivery(o) {
  clearInterval(poll);
  const box = $('#checkoutBox');
  const draw = o => {
    const ds = o.delivery?.status;
    const delivered = o.status === 'delivered';
    box.innerHTML = `
      <div class="mh"><h3>${delivered ? 'Entregue!' : o.status === 'cancelled' ? 'Cancelado' : 'Pagamento aprovado'}</h3><button class="x" data-close-modal>×</button></div>${steps(3)}
      <div class="mb">
        ${delivered ? `<div class="big-ok"><div class="seal">${ic('check')}</div><h4>Caiu na conta</h4><p style="color:var(--muted);margin:0">Tudo entregue no ID <b>${esc(o.gameId)}</b>. Bom jogo na Cohab!</p></div>` : ''}
        ${timeline(o)}
        <a class="btn ghost block" href="#/pedido/${esc(o.code)}" data-close-modal>Ver detalhes do pedido</a>
      </div>`;
    if (delivered) confetti();
    return delivered || o.status === 'cancelled';
  };
  if (draw(o)) return;
  poll = setInterval(async () => {
    const u = DEMO ? demoGet(o.code) : await api('/api/orders/' + o.id).catch(() => null);
    if (u && draw(u)) clearInterval(poll);
  }, 4000);
}
function timeline(o) {
  const ds = o.delivery?.status;
  const st = [
    { k: 'created', t: 'Pedido criado', d: fmtDate(o.createdAt), done: true },
    { k: 'paid', t: 'Pagamento aprovado', d: o.paidAt ? fmtDate(o.paidAt) : 'Aguardando Pix', done: !!o.paidAt || ['paid', 'delivered'].includes(o.status) },
    { k: 'queue', t: ds === 'waiting' ? 'Aguardando você entrar na cidade' : 'Na fila do servidor', d: ds === 'waiting' ? `Entre com o ID ${o.gameId} para receber` : ds === 'error' ? 'A staff foi avisada e vai reenviar' : 'O servidor verifica a fila a cada 30s', done: o.status === 'delivered' },
    { k: 'done', t: 'Entregue na conta', d: o.delivery?.at ? fmtDate(o.delivery.at) : `ID ${o.gameId}`, done: o.status === 'delivered' },
  ];
  const nowIdx = st.findIndex(s => !s.done);
  return `<ol class="timeline">${st.map((s, i) => `<li class="${s.done ? 'done' : i === nowIdx ? 'now' : ''}"><span class="b">${s.done ? ic('check') : ''}</span><div><b>${s.t}</b><small>${esc(s.d)}</small></div></li>`).join('')}</ol>`;
}

/* -------------------------------------------------------------- meu pedido */
function saveOrderRef(code) { const l = store.get('c2_orders', []).filter(c => c !== code); l.unshift(code); store.set('c2_orders', l.slice(0, 10)); }
function viewOrder(app, code) {
  const mine = store.get('c2_orders', []);
  app.innerHTML = `
  <section class="page-head"><div class="wrap">
    <div class="eyebrow">Rastreio</div><h1 class="h2">Meu<br><span class="out">pedido</span></h1>
    <p class="lead">Digite o código do pedido (ex.: C2-A1B2C3) para ver pagamento e entrega.</p>
  </div></section>
  <div class="wrap" style="padding-bottom:100px;display:grid;gap:20px;max-width:760px">
    <form id="ordForm" class="coupon"><input id="ordIn" placeholder="C2-XXXXXX" value="${esc(code || '')}" style="height:54px;padding:0 18px;border-radius:12px;background:var(--concrete);border:1px solid var(--line2);outline:0;font:600 16px var(--mono);text-transform:uppercase"><button class="btn">Buscar</button></form>
    ${mine.length ? `<div class="doc-meta" style="margin:0">${mine.map(c => `<a class="chip" href="#/pedido/${esc(c)}">${esc(c)}</a>`).join('')}</div>` : ''}
    <div id="ordOut"></div>
  </div>`;
  $('#ordForm').onsubmit = e => { e.preventDefault(); const v = $('#ordIn').value.trim().toUpperCase(); if (v) location.hash = '#/pedido/' + v; };
  if (!code) return;
  const out = $('#ordOut');
  const draw = async () => {
    const o = DEMO ? demoGet(code) : await api('/api/orders/' + code).catch(e => ({ error: e.message }));
    if (!o || o.error) { out.innerHTML = `<div class="empty"><b>Não encontrado</b>${esc(o?.error || 'Confira o código.')}</div>`; return true; }
    out.innerHTML = `<div class="order-card">
      <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><b style="font:400 30px var(--display)">${esc(o.code)}</b><span class="chip"><b>${{ pending: 'Aguardando pagamento', paid: 'Pago · entregando', delivered: 'Entregue', cancelled: 'Cancelado' }[o.status]}</b></span></div>
      <div class="items">${o.items.map(i => `<div><span>${i.qty}× ${esc(i.name)}</span><span>${BRL(i.price * i.qty)}</span></div>`).join('')}
      ${o.discount ? `<div style="color:var(--ok)"><span>Cupom ${esc(o.coupon)}</span><span>−${BRL(o.discount)}</span></div>` : ''}
      <div style="border-top:1px solid var(--line2);padding-top:8px"><span>Total</span><b>${BRL(o.total)}</b></div></div>
      <div style="margin-top:18px">${timeline(o)}</div>
      ${o.status === 'pending' ? `<button class="btn block" id="payNow">Ver Pix para pagar</button>` : ''}
    </div>`;
    $('#payNow')?.addEventListener('click', () => { $('#checkout').hidden = false; showPayment(o); });
    return ['delivered', 'cancelled'].includes(o.status);
  };
  draw().then(fin => { if (fin) return; const t = setInterval(async () => { if (await draw()) clearInterval(t); }, 6000); cleanup = () => clearInterval(t); });
}

/* -------------------------------------------------------------- modo demonstração (sem servidor) */
function demoDb() { return store.get('c2_demo_orders', {}); }
function demoOrder(b) {
  if (!/^\d+$/.test(b.gameId || '')) throw new Error('Informe seu ID (passaporte) da cidade, só números.');
  if (!b.accept) throw new Error('Você precisa aceitar os termos da loja.');
  const items = b.items.map(c => { const p = D.packages.find(p => p.id === c.id); return { id: p.id, name: p.name, price: p.price, qty: c.qty }; });
  const sub = items.reduce((s, i) => s + i.price * i.qty, 0);
  const discount = coupon ? Math.round(sub * coupon.percent) / 100 : 0;
  const o = { id: 'demo-' + Date.now(), code: 'C2-' + Math.random().toString(16).slice(2, 8).toUpperCase(), status: 'pending', createdAt: Date.now(), gameId: b.gameId, items, subtotal: sub, discount, coupon: coupon?.code, total: sub - discount, payMode: 'pix', qr: '00020126580014BR.GOV.BCB.PIX0136demonstracao-cohab2-sem-cobranca5204000053039865802BR5907COHAB 26009SAO PAULO6304DEMO', qrBase64: demoQr(), history: [] };
  const d = demoDb(); d[o.code] = o; store.set('c2_demo_orders', d); return o;
}
function demoGet(code) { return demoDb()[String(code).toUpperCase()] || null; }
function demoAdvance(code) {
  const d = demoDb(); const o = d[code]; if (!o) return;
  o.status = 'paid'; o.paidAt = Date.now(); o.delivery = { status: 'queued' }; store.set('c2_demo_orders', d);
  setTimeout(() => { const d2 = demoDb(); d2[code].delivery = { status: 'waiting' }; store.set('c2_demo_orders', d2); }, 2500);
  setTimeout(() => { const d3 = demoDb(); d3[code].status = 'delivered'; d3[code].delivery = { status: 'delivered', at: Date.now() }; store.set('c2_demo_orders', d3); }, 7000);
}
function demoQr() {
  const c = document.createElement('canvas'); c.width = c.height = 29; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 29, 29); x.fillStyle = '#000';
  for (let i = 0; i < 29; i++) for (let j = 0; j < 29; j++) if (Math.random() < 0.45) x.fillRect(i, j, 1, 1);
  [[0, 0], [22, 0], [0, 22]].forEach(([a, b]) => { x.fillStyle = '#000'; x.fillRect(a, b, 7, 7); x.fillStyle = '#fff'; x.fillRect(a + 1, b + 1, 5, 5); x.fillStyle = '#000'; x.fillRect(a + 2, b + 2, 3, 3); });
  return c.toDataURL('image/png').split(',')[1];
}

/* -------------------------------------------------------------- utilidades */
async function api(url, body) {
  const r = await fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Erro de conexão');
  return j;
}
function copy(t, msg = 'Copiado!') { navigator.clipboard?.writeText(t).then(() => toast(msg), () => toast('Não foi possível copiar')); }
function toast(t) { const el = document.createElement('div'); el.className = 'toast'; el.textContent = t; $('#toasts').append(el); setTimeout(() => el.remove(), 2900); }
function confetti() {
  const cv = document.createElement('canvas'); cv.style.cssText = 'position:fixed;inset:0;z-index:250;pointer-events:none'; document.body.append(cv);
  const c = cv.getContext('2d'); cv.width = innerWidth; cv.height = innerHeight;
  const cols = ['#ffae2b', '#ff2a2a', '#2f6bff', '#27d17f', '#ffffff'];
  const ps = Array.from({ length: 160 }, () => ({ x: innerWidth / 2, y: innerHeight / 2, vx: (Math.random() - 0.5) * 18, vy: Math.random() * -18 - 4, r: Math.random() * 6 + 3, c: cols[Math.random() * 5 | 0], a: Math.random() * 6 }));
  let f = 0; (function step() { c.clearRect(0, 0, cv.width, cv.height); ps.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += 0.5; p.vx *= 0.99; p.a += 0.2; c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.fillStyle = p.c; c.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 0.5); c.restore(); }); if (++f < 140) requestAnimationFrame(step); else cv.remove(); })();
}
let ro;
function observeReveal() {
  ro ||= new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); ro.unobserve(e.target); } }), { threshold: 0.12 });
  $$('.reveal:not(.in)').forEach(el => ro.observe(el));
}
function onScroll() { $('#topbar').classList.toggle('solid', scrollY > 40 || parseHash().parts[0]); }

/* -------------------------------------------------------------- eventos globais */
addEventListener('scroll', onScroll, { passive: true });
addEventListener('hashchange', router);
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('#palette').hidden ? openPalette() : closePalette(); }
  if (e.key === '/' && !/input|textarea/i.test(document.activeElement.tagName)) { e.preventDefault(); openPalette(); }
  if (e.key === 'Escape') { closePalette(); closeDrawer(); closeCheckout(); }
  if (!$('#palette').hidden) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); palSel = Math.max(0, Math.min(palList.length - 1, palSel + (e.key === 'ArrowDown' ? 1 : -1)));
      $$('.pal-item').forEach((el, i) => el.classList.toggle('on', i === palSel)); $$('.pal-item')[palSel]?.scrollIntoView({ block: 'nearest' });
    }
    if (e.key === 'Enter') { e.preventDefault(); pickPalette(palSel); }
  }
});
document.addEventListener('click', e => {
  if (e.target.closest('[data-close-drawer]') || e.target.id === 'scrim') closeDrawer();
  if (e.target.closest('[data-close-modal]') || e.target.id === 'checkout') closeCheckout();
  if (e.target.id === 'palette') closePalette();
  const pi = e.target.closest('.pal-item'); if (pi) pickPalette(+pi.dataset.i);
  const q = e.target.closest('[data-q]');
  if (q) { const it = cart.find(c => c.id === q.dataset.id); if (it) { it.qty += +q.dataset.q; if (it.qty <= 0) cart = cart.filter(c => c !== it); if (it.qty > 10) it.qty = 10; saveCart(); } }
  if (e.target.id === 'goCheckout') openCheckout();
});
$('#openSearch').onclick = openPalette;
document.addEventListener('pointermove', e => {
  const el = e.target.closest?.('.spot'); if (!el) return;
  const r = el.getBoundingClientRect();
  el.style.setProperty('--mx', e.clientX - r.left + 'px'); el.style.setProperty('--my', e.clientY - r.top + 'px');
}, { passive: true });
$('#palInput').addEventListener('input', e => drawPalette(e.target.value));
$('#cartBtn').onclick = openDrawer;
$('#burger').onclick = () => document.body.classList.toggle('menu-open');

load().then(() => { cart = cart.filter(c => D.packages.some(p => p.id === c.id && p.available !== false)); store.set('c2_cart', cart); drawCart(); router(); setTimeout(() => $('#boot').classList.add('off'), 350); }).catch(err => { $('#boot').classList.add('off'); $('#app').innerHTML = `<div class="wrap page-head"><div class="empty"><b>Erro ao carregar</b>${esc(err.message)}</div></div>`; });
// atualiza status do servidor a cada minuto
setInterval(async () => { if (DEMO) return; try { D.status = await (await fetch('/api/status')).json(); } catch {} }, 60e3);
})();

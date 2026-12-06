/* =====================================================================
   COHAB 2 RP · Servidor do site (regras, loja e painel administrativo)
   Node 18+ · sem dependências externas (não precisa de npm install)
   ===================================================================== */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const SEED_FILE = path.join(DATA_DIR, 'seed.json');
const UPLOADS = path.join(PUBLIC, 'uploads');

/* ---------------------------------------------------------- banco JSON */
const CATALOG_KEYS = ['items', 'vehicles', 'groups', 'commands'];
const CONTENT_KEYS = ['news', 'factions', 'events', 'gallery', 'streamers', 'howto'];
const SECRET_SETTINGS = ['mpAccessToken', 'fivemApiKey', 'discordWebhook', 'deliveryWebhook'];
let db;
function loadDb() {
  if (!fs.existsSync(DB_FILE)) {
    const seed = JSON.parse(fs.readFileSync(SEED_FILE, 'utf8'));
    // usa o conteúdo editado pelo painel do GitHub Pages (public/site.json), se existir
    const siteFile = path.join(PUBLIC, 'site.json');
    if (fs.existsSync(siteFile)) {
      const site = JSON.parse(fs.readFileSync(siteFile, 'utf8'));
      Object.assign(seed.settings, site.settings || {});
      for (const k of ['sections', 'packages', 'categories']) if (Array.isArray(site[k])) seed[k] = site[k];
      if (site.content) seed.content = site.content;
      if (site.catalog) seed.catalog = site.catalog;
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 1));
    console.log('[db] banco criado com as regras e a loja do site.json');
  }
  db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  db.orders ||= []; db.users ||= []; db.coupons ||= []; db.log ||= []; db.history ||= [];
  db.content ||= {};
  db.catalog ||= {};
  for (const k of CATALOG_KEYS) if (!Array.isArray(db.catalog[k])) db.catalog[k] = [];
  for (const k of CONTENT_KEYS.concat('changelog')) db.content[k] ||= [];
  db.settings.fivemApiKey ||= crypto.randomBytes(24).toString('hex');
  if (!db.users.length) {
    const pass = process.env.ADMIN_PASSWORD || crypto.randomBytes(6).toString('base64url');
    db.users.push({ user: process.env.ADMIN_USER || 'admin', name: 'Administrador', role: 'owner', hash: hashPass(pass) });
    console.log('\n==============================================');
    console.log(' PAINEL ADMIN  →  /admin');
    console.log(' usuário: ' + (process.env.ADMIN_USER || 'admin'));
    console.log(' senha:   ' + (process.env.ADMIN_PASSWORD ? '(definida em ADMIN_PASSWORD)' : pass));
    console.log('==============================================\n');
  }
  saveDb();
}
let saveTimer = null;
function saveDb() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const tmp = DB_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 1));
    fs.renameSync(tmp, DB_FILE);
  }, 50);
}
function snapshot(label, who) {
  const settings = { ...db.settings }; for (const k of SECRET_SETTINGS) delete settings[k];
  db.history.unshift({ id: crypto.randomBytes(5).toString('hex'), at: Date.now(), who, label,
    data: JSON.parse(JSON.stringify({ settings, sections: db.sections, packages: db.packages, categories: db.categories, content: db.content, catalog: db.catalog })) });
  db.history = db.history.slice(0, 25);
}
function audit(who, what) {
  db.log.unshift({ at: new Date().toISOString(), who, what });
  db.log = db.log.slice(0, 300);
}

/* ---------------------------------------------------------- senhas / sessões */
function hashPass(p) {
  const salt = crypto.randomBytes(16).toString('hex');
  return salt + ':' + crypto.scryptSync(p, salt, 64).toString('hex');
}
function checkPass(p, stored) {
  const [salt, h] = String(stored).split(':');
  const test = crypto.scryptSync(p, salt, 64);
  return crypto.timingSafeEqual(test, Buffer.from(h, 'hex'));
}
const sessions = new Map(); // token -> {user, exp}
/* perfis: o dono é o único que mexe no financeiro e na equipe */
const ROLE_PERMS = {
  owner: ['content', 'settings', 'store', 'catalog', 'orders', 'restore', 'fivem', 'finance', 'team', 'backup'],
  admin: ['content', 'settings', 'store', 'catalog', 'orders', 'restore', 'fivem'],
  staff: ['content'],
};
const ROLE_NAME = { owner: 'Dono', admin: 'Administrador', staff: 'Staff' };
const can = (u, perm) => (ROLE_PERMS[u?.role] || ROLE_PERMS.staff).includes(perm);
const GUARDS = [
  [/^PUT \/api\/admin\/settings$/, 'settings'], [/^POST \/api\/admin\/test-notify$/, 'settings'],
  [/^PUT \/api\/admin\/store$/, 'store'], [/^PUT \/api\/admin\/catalog$/, 'catalog'],
  [/^POST \/api\/admin\/orders\//, 'orders'], [/^POST \/api\/admin\/history\//, 'restore'],
  [/^POST \/api\/admin\/test-order$/, 'fivem'], [/^\w+ \/api\/admin\/finance/, 'finance'],
  [/^POST \/api\/admin\/users$/, 'team'], [/^\w+ \/api\/admin\/(export|import)$/, 'backup'],
  [/^PUT \/api\/admin\/(sections|content)$/, 'content'], [/^POST \/api\/admin\/upload$/, 'content'],
];
const FINANCE_KEYS = ['mpAccessToken', 'payPix', 'payCheckout', 'manualPixKey', 'manualPixInstructions', 'siteUrl'];
function newSession(user) {
  const t = crypto.randomBytes(32).toString('hex');
  sessions.set(t, { user, exp: Date.now() + 12 * 3600e3 });
  return t;
}
function getSession(req) {
  const m = /^Bearer\s+([a-f0-9]{64})$/.exec(req.headers.authorization || '') || /(?:^|;\s*)c2s=([a-f0-9]+)/.exec(req.headers.cookie || '');
  if (!m) return null;
  const s = sessions.get(m[1]);
  if (!s || s.exp < Date.now()) { sessions.delete(m?.[1]); return null; }
  return { token: m[1], ...s };
}

/* ---------------------------------------------------------- limites simples */
const hits = new Map();
function rateLimit(key, max, windowMs) {
  const now = Date.now();
  const h = hits.get(key) || { n: 0, t: now };
  if (now - h.t > windowMs) { h.n = 0; h.t = now; }
  h.n++; hits.set(key, h);
  return h.n <= max;
}
setInterval(() => { const n = Date.now(); for (const [k, v] of hits) if (n - v.t > 3600e3) hits.delete(k); }, 600e3).unref();

/* ---------------------------------------------------------- helpers HTTP */
function send(res, code, obj, headers = {}) {
  const body = typeof obj === 'string' ? obj : JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(body);
}
function readBody(req, limit = 6e6) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > limit) { reject(new Error('payload grande demais')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch { resolve({ _raw: raw }); }
    });
    req.on('error', reject);
  });
}
const dtBR = ts => new Date(ts).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const ip = req => (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
const clean = (v, max = 200) => String(v ?? '').replace(/[<>]/g, '').trim().slice(0, max);
const money = n => Math.round(Number(n) * 100) / 100;
const baseUrl = req => db.settings.publicUrl?.replace(/\/$/, '') || `https://${req.headers.host}`;

/* ---------------------------------------------------------- dados públicos */
/* o que o pacote entrega, com miniatura (para a vitrine da loja) */
function packageGives(pk, catalog, S) {
  const T = { item: 'items', vehicle: 'vehicles', group: 'groups', command: 'commands' }, seen = new Set(), out = [];
  for (const a of pk.actions || []) {
    const x = (catalog?.[T[a.type]] || []).find(c => c.code === String(a.value));
    const name = x?.label || String(a.value);
    const label = a.type === 'money' ? 'R$ ' + Number(a.value || 0).toLocaleString('pt-BR') + ' no banco'
      : a.type === 'item' ? (Number(a.amount) || 1) + 'x ' + name : a.type === 'group' ? name + (Number(a.days) > 0 ? ' · ' + a.days + ' dias' : '') : a.type === 'vehicle' ? name : (x?.label || 'Bônus especial');
    if (seen.has(label)) continue; seen.add(label);
    const img = x?.image || ''; // só a imagem conferida e aprovada no painel
    out.push({ type: a.type, label, img });
  }
  return out;
}
function payMethods() {
  if (!db.settings.mpAccessToken) return ['manual'];
  const m = [];
  if (db.settings.payPix !== false) m.push('pix');
  if (db.settings.payCheckout !== false) m.push('checkout');
  return m.length ? m : ['pix'];
}
function publicSettings() {
  const s = db.settings;
  return {
    serverName: s.serverName, tagline: s.tagline, subtitle: s.subtitle, discordUrl: s.discordUrl,
    connectUrl: s.connectUrl, instagramUrl: s.instagramUrl, tiktokUrl: s.tiktokUrl, youtubeUrl: s.youtubeUrl,
    announcement: s.announcement, accent: s.accent, logo: s.logo, emblem: s.emblem, storeOpen: s.storeOpen !== false,
    storeNotice: s.storeNotice, rulesUpdatedAt: s.rulesUpdatedAt, rulesUpdatedBy: s.rulesUpdatedBy,
    footer: s.footer, footerUrl: s.footerUrl, heroImage: s.heroImage, fivemCode: s.fivemCode, storeUrl: s.storeUrl, framework: s.framework || '', payMode: s.mpAccessToken ? 'pix' : 'manual', payMethods: payMethods(), heroStats: s.heroStats,
  };
}
/* -------- notificações de entrega */
const T2K = { item: 'items', vehicle: 'vehicles', group: 'groups', command: 'commands' };
function actionLabel(a) {
  if (a.type === 'money') return 'R$ ' + Number(a.value || 0).toLocaleString('pt-BR') + ' no banco';
  const x = (db.catalog?.[T2K[a.type]] || []).find(x => x.code === String(a.value));
  const name = x?.label || String(a.value);
  if (a.type === 'item') return (Number(a.amount) || 1) + 'x ' + name;
  if (a.type === 'group') return name + (Number(a.days) > 0 ? ' · ' + a.days + ' dias' : ' · permanente');
  if (a.type === 'vehicle') return 'Veículo: ' + name;
  return x?.label || 'Bônus especial';
}
function orderActions(o) {
  return o.testActions || o.items.flatMap(it => {
    const pk = db.packages.find(x => x.id === it.id);
    return Array.from({ length: it.qty }, () => (pk?.actions || [])).flat();
  });
}
function orderTitle(o) { return o.items.map(i => (i.qty > 1 ? i.qty + 'x ' : '') + i.name).join(', '); }
const TIER_COLOR = { bronze: 0xd58a4e, prata: 0xdfe5ee, ouro: 0xffcf4a, diamante: 0x7fe3ff, cash: 0x38e08a, car: 0xff4a4a, extra: 0xffae2b };
const TIER_HEX = { bronze: '#d58a4e', prata: '#dfe5ee', ouro: '#ffcf4a', diamante: '#7fe3ff', cash: '#38e08a', car: '#ff4a4a', extra: '#ffae2b' };
function orderTier(o) { const pk = db.packages.find(x => x.id === o.items[0]?.id); return pk?.tier || 'extra'; }
function deliveryEmbed(o, s = db.settings) {
  const base = (s.publicUrl || s.siteUrl || '').replace(/[#?].*$/, '').replace(/\/$/, '');
  const test = o.payMode === 'teste';
  const player = o.delivery?.player || o.name || '';
  const items = [...new Set(orderActions(o).map(actionLabel))];
  const city = s.serverName || 'COHAB 2';
  const fill = t => String(t || '').replace(/\{jogador\}/g, player || 'Um jogador').replace(/\{pacote\}/g, orderTitle(o)).replace(/\{cidade\}/g, city);
  const fields = [{ name: 'Liberado na conta', value: '```diff\n' + (items.map(x => '+ ' + x).join('\n') || '+ itens do pacote').slice(0, 980) + '\n```' }];
  if (s.discordShowPlayer !== false) {
    fields.push({ name: 'Jogador', value: '**' + (player || 'Na cidade') + '**', inline: true });
    fields.push({ name: 'Passaporte', value: '`#' + o.gameId + '`', inline: true });
  }
  fields.push({ name: 'Pedido', value: '`' + o.code + '`', inline: true });
  if (s.discordShowValue && !test) fields.push({ name: 'Valor', value: '**' + Number(o.total || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) + '**', inline: true });
  const pkImg = db.packages.find(x => x.id === o.items[0]?.id)?.image;
  const img = pkImg ? (/^https?:/.test(pkImg) ? pkImg : base && base + '/' + pkImg.replace(/^\//, '')) : base && base + '/assets/discord-entrega.jpg';
  const icon = base ? base + '/assets/emblema.png' : undefined;
  return {
    username: city + ' · Loja oficial',
    ...(icon ? { avatar_url: icon } : {}),
    embeds: [{
      author: { name: (test ? 'TESTE · ' : '') + 'ENTREGA CONFIRMADA NA CIDADE', ...(icon ? { icon_url: icon } : {}) },
      title: fill(s.deliveryTitle || '{pacote}').toUpperCase(),
      description: fill(s.deliveryMessage || '**{jogador}** acabou de receber o pacote direto na conta. Valeu por fortalecer a {cidade}!') + '\n​',
      color: test ? 0x2f6bff : (TIER_COLOR[orderTier(o)] || 0xffae2b), fields,
      ...(icon ? { thumbnail: { url: icon } } : {}),
      ...(img ? { image: { url: img } } : {}),
      ...(base ? { url: base + '/#/loja' } : {}),
      footer: { text: 'Entrega automática · ' + city, ...(icon ? { icon_url: icon } : {}) }, timestamp: new Date().toISOString(),
    }],
  };
}
async function notifyDelivery(o) {
  const s = db.settings, url = s.deliveryWebhook || s.discordWebhook;
  if (!url || s.notifyDiscord === false || !/^https:\/\/(\w+\.)?discord(app)?\.com\/api\/webhooks\//.test(url)) return;
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(deliveryEmbed(o)) });
    if (!r.ok) console.log('[discord] falha ao avisar entrega:', r.status);
  } catch (e) { console.log('[discord] erro ao avisar entrega:', e.message); }
}
function serverStatus() {
  const hb = db.heartbeat;
  const online = hb && Date.now() - hb.at < 120e3;
  return { online: !!online, players: online ? hb.players : 0, maxPlayers: online ? hb.maxPlayers : (hb?.maxPlayers || 0), lastSeen: hb?.at || null, base: online ? hb.base : '' };
}

/* ---------------------------------------------------------- Mercado Pago (Pix) */
/* erros do Mercado Pago em português */
function mpError(j, fallback) {
  const code = String(j?.error || j?.code || ''), msg = String(j?.message || '');
  if (code === 'PA_UNAUTHORIZED_RESULT_FROM_POLICIES' || /policy returned UNAUTHORIZED/i.test(msg))
    return 'o Mercado Pago bloqueou esta cobrança. Use um e-mail diferente do e-mail da conta que recebe (não dá para pagar a própria loja) e confira se a conta do Mercado Pago tem chave Pix cadastrada e a aplicação está com as credenciais de produção ativas.';
  if (/payer.*email|invalid.*email/i.test(msg)) return 'o Mercado Pago não aceitou o e-mail informado. Confira o e-mail.';
  if (/collector|seller/i.test(msg) && /payer/i.test(msg)) return 'quem paga não pode ser a mesma conta do Mercado Pago que recebe.';
  return msg || fallback;
}
async function mpCreatePix(order, req) {
  const r = await fetch('https://api.mercadopago.com/v1/payments', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + db.settings.mpAccessToken,
      'Content-Type': 'application/json',
      'X-Idempotency-Key': order.id,
    },
    body: JSON.stringify({
      transaction_amount: order.total,
      description: `${db.settings.serverName} - Pedido ${order.code}`,
      payment_method_id: 'pix',
      external_reference: order.id,
      notification_url: baseUrl(req) + '/api/webhooks/mercadopago',
      date_of_expiration: new Date(Date.now() + 30 * 60e3).toISOString().replace('Z', '-00:00'),
      payer: { email: order.email, first_name: order.name || 'Jogador' },
    }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(mpError(j, 'Falha ao gerar Pix'));
  const td = j.point_of_interaction?.transaction_data || {};
  return { paymentId: String(j.id), qr: td.qr_code, qrBase64: td.qr_code_base64, ticketUrl: td.ticket_url };
}
/* Checkout do Mercado Pago (cartão, boleto, saldo MP, Pix): o comprador paga na página do MP e volta pro site */
async function mpCreateCheckout(order, req, back) {
  const r = await fetch('https://api.mercadopago.com/checkout/preferences', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + db.settings.mpAccessToken, 'Content-Type': 'application/json', 'X-Idempotency-Key': 'pref-' + order.id },
    body: JSON.stringify({
      items: order.discount
        ? [{ id: order.code, title: `${db.settings.serverName} - Pedido ${order.code}`, quantity: 1, unit_price: order.total, currency_id: 'BRL' }]
        : order.items.map(i => ({ id: i.id, title: `${db.settings.serverName} - ${i.name}`, quantity: i.qty, unit_price: i.price, currency_id: 'BRL' })),
      external_reference: order.id,
      statement_descriptor: String(db.settings.serverName || 'COHAB2').replace(/[^\w ]/g, '').slice(0, 13),
      notification_url: baseUrl(req) + '/api/webhooks/mercadopago',
      payer: { email: order.email, name: order.name || 'Jogador' },
      back_urls: { success: back, pending: back, failure: back }, auto_return: 'approved',
      expires: true, expiration_date_to: new Date(Date.now() + 24 * 3600e3).toISOString(),
    }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(mpError(j, 'Falha ao abrir o checkout'));
  return { prefId: j.id, checkoutUrl: j.init_point };
}
async function mpFindPayment(order) {
  const r = await fetch('https://api.mercadopago.com/v1/payments/search?sort=date_created&criteria=desc&external_reference=' + encodeURIComponent(order.id), {
    headers: { Authorization: 'Bearer ' + db.settings.mpAccessToken },
  });
  if (!r.ok) return null;
  const list = (await r.json()).results || [];
  return list.find(x => x.status === 'approved') || list[0] || null;
}
async function mpCheck(order) {
  if (!db.settings.mpAccessToken) return;
  if (!order.paymentId) {
    const found = await mpFindPayment(order);
    if (!found) return;
    order.paymentId = String(found.id);
  }
  const r = await fetch('https://api.mercadopago.com/v1/payments/' + order.paymentId, {
    headers: { Authorization: 'Bearer ' + db.settings.mpAccessToken },
  });
  if (!r.ok) return;
  let p = await r.json();
  if (p.status !== 'approved' && order.payMode === 'checkout') { // no checkout o comprador pode tentar de novo com outro cartão
    const best = await mpFindPayment(order);
    if (best && best.status === 'approved') { order.paymentId = String(best.id); p = best; }
  }
  if (p.external_reference !== order.id) return;
  if (p.status === 'approved' && order.status === 'pending') markPaid(order, 'mercadopago');
  else if (['cancelled', 'expired'].includes(p.status) && order.status === 'pending' && order.payMode !== 'checkout') {
    order.status = 'cancelled'; order.history.push({ at: Date.now(), msg: 'Pagamento ' + p.status });
  }
  saveDb();
}
function markPaid(order, by) {
  order.status = 'paid';
  order.paidAt = Date.now();
  order.delivery = { status: 'queued', attempts: 0, nonce: crypto.randomBytes(4).toString('hex') };
  order.history.push({ at: Date.now(), msg: 'Pagamento aprovado (' + by + '). Entrega na fila do servidor' });
  const c = db.coupons.find(c => c.code === order.coupon);
  if (c) c.uses = (c.uses || 0) + 1;
  for (const it of order.items) {
    const p = db.packages.find(p => p.id === it.id);
    if (p && p.stock != null && p.stock !== '') p.stock = Math.max(0, Number(p.stock) - it.qty);
  }
  const hook = db.settings.discordWebhook || db.settings.deliveryWebhook;
  if (order.payMode !== 'teste' && hook && db.settings.notifyPaid !== false && /^https:\/\/(\w+\.)?discord(app)?\.com\/api\/webhooks\//.test(hook)) {
    const city = db.settings.serverName || 'COHAB 2';
    fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: city + ' · Loja oficial', embeds: [{
      author: { name: 'NOVA COMPRA APROVADA' }, title: orderTitle(order).toUpperCase(), color: 0x27d17f,
      description: '**' + (order.name || 'Um jogador') + '** fortaleceu a ' + city + '! O pagamento foi aprovado e a entrega já está na fila do servidor.',
      fields: [{ name: 'Vai cair na conta', value: '```diff\n' + [...new Set(orderActions(order).map(actionLabel))].map(x => '+ ' + x).join('\n') + '\n```' }, { name: 'Pedido', value: '`' + order.code + '`', inline: true }, { name: 'Passaporte', value: '`#' + order.gameId + '`', inline: true }],
      timestamp: new Date().toISOString() }] }) }).catch(e => console.log('[discord] compra:', e.message));
  }
}


/* ---------------------------------------------------------- tela de entrega no jogo (tamanho, posição, estilo) */
const NUI_NUM = { scale: [40, 180], width: [300, 700], mx: [0, 20], my: [-40, 40], seconds: [4, 30], volume: [0, 100], annScale: [50, 160] };
const NUI_OPT = { style: ['neon', 'vidro', 'compacto', 'cinema'], pos: ['tl', 'tc', 'tr', 'ml', 'mc', 'mr', 'bl', 'bc', 'br'], annPos: ['top', 'bottom'] };
function nuiClean(d) {
  if (!d || typeof d !== 'object') return null;
  const l = {};
  for (const [k, [a, b]] of Object.entries(NUI_NUM)) if (d[k] !== undefined && isFinite(d[k])) l[k] = Math.max(a, Math.min(b, Math.round(Number(d[k]))));
  for (const [k, ok] of Object.entries(NUI_OPT)) if (ok.includes(d[k])) l[k] = d[k];
  for (const k of ['sound', 'particles', 'annOn']) if (k in d) l[k] = !!d[k];
  l.color = /^#[0-9a-f]{6}$/i.test(d.color || '') ? d.color : '';
  l.at = Number(d.at) || Date.now();
  return l;
}

/* ---------------------------------------------------------- arquivos estáticos */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
function serveStatic(req, res, urlPath) {
  let p = decodeURIComponent(urlPath);
  if (p === '/admin' || p === '/admin/') p = '/admin.html';
  if (p.startsWith('/fivem-nui/')) { const f = path.normalize(path.join(__dirname, 'fivem/cohab2_loja/html', p.slice(11))); if (!f.startsWith(path.join(__dirname, 'fivem'))) { res.writeHead(403); return res.end(); } return fs.readFile(f, (e, buf) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(buf); }); }
  if (p === '/' || !path.extname(p)) p = '/index.html'; // SPA
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); return res.end('404'); }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(buf);
  });
}

/* ---------------------------------------------------------- rotas */
async function route(req, res) {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  const M = req.method;

  if (!p.startsWith('/api/')) return serveStatic(req, res, p);
  // rotas públicas liberadas para o site no GitHub Pages (ou outro domínio) usar este servidor como loja
  if (/^\/api\/(public|status|coupon|orders)(\/|$)/.test(p)) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Max-Age', '86400');
    if (M === 'OPTIONS') { res.writeHead(204); return res.end(); }
  }
  if (!rateLimit('all:' + ip(req), 600, 60e3)) return send(res, 429, { error: 'Muitas requisições' });

  /* -------- público */
  if (M === 'GET' && p === '/api/public') {
    return send(res, 200, {
      settings: publicSettings(),
      sections: db.sections,
      packages: db.packages.filter(x => x.active !== false).map(pk => { const { actions, ...rest } = pk; rest.gives = packageGives(pk, db.catalog, db.settings); return rest; }),
      categories: db.categories,
      content: db.content,
      status: serverStatus(),
    });
  }
  if (M === 'GET' && p === '/api/status') return send(res, 200, serverStatus());

  if (M === 'POST' && p === '/api/coupon') {
    const b = await readBody(req);
    const c = db.coupons.find(c => c.active && c.code === clean(b.code, 30).toUpperCase());
    if (!c || (c.maxUses && (c.uses || 0) >= c.maxUses)) return send(res, 404, { error: 'Cupom inválido ou esgotado' });
    return send(res, 200, { code: c.code, percent: c.percent });
  }

  if (M === 'POST' && p === '/api/orders') {
    if (!rateLimit('order:' + ip(req), 8, 10 * 60e3)) return send(res, 429, { error: 'Aguarde alguns minutos para gerar outro pedido.' });
    if (db.settings.storeOpen === false) return send(res, 400, { error: 'A loja está fechada no momento.' });
    const b = await readBody(req);
    const gameId = clean(b.gameId, 60);
    const email = clean(b.email, 120);
    const numericId = !['qbcore', 'esx', 'custom'].includes(db.settings.framework);
    if (numericId ? !/^\d{1,10}$/.test(gameId) : !/^[\w:.\-]{2,60}$/.test(gameId)) return send(res, 400, { error: numericId ? 'Informe seu ID (passaporte) da cidade, só números.' : 'Informe o código que aparece com /meuid dentro da cidade.' });
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return send(res, 400, { error: 'E-mail inválido.' });
    if (!b.accept) return send(res, 400, { error: 'Você precisa aceitar os termos da loja.' });
    const items = [];
    for (const it of (Array.isArray(b.items) ? b.items : []).slice(0, 20)) {
      const pk = db.packages.find(x => x.id === it.id && x.active !== false);
      const qty = Math.max(1, Math.min(10, parseInt(it.qty) || 1));
      if (!pk) return send(res, 400, { error: 'Pacote indisponível.' });
      if (pk.available === false) return send(res, 400, { error: `Produto indisponível: ${pk.name}` });
      if (pk.stock != null && pk.stock !== '' && Number(pk.stock) < qty) return send(res, 400, { error: `Sem estoque: ${pk.name}` });
      items.push({ id: pk.id, name: pk.name, price: money(pk.price), qty });
    }
    if (!items.length) return send(res, 400, { error: 'Carrinho vazio.' });
    let subtotal = money(items.reduce((s, i) => s + i.price * i.qty, 0));
    let discount = 0, coupon = null;
    if (b.coupon) {
      const c = db.coupons.find(c => c.active && c.code === clean(b.coupon, 30).toUpperCase());
      if (c && !(c.maxUses && (c.uses || 0) >= c.maxUses)) { coupon = c.code; discount = money(subtotal * c.percent / 100); }
    }
    const total = money(Math.max(1, subtotal - discount));
    const order = {
      id: crypto.randomUUID(),
      code: 'C2-' + crypto.randomBytes(3).toString('hex').toUpperCase(),
      createdAt: Date.now(), status: 'pending', gameId, email,
      name: clean(b.name, 60), discord: clean(b.discord, 60),
      items, subtotal, discount, coupon, total, history: [{ at: Date.now(), msg: 'Pedido criado' }],
    };
    const methods = payMethods();
    const method = methods.includes(b.method) ? b.method : methods[0];
    if (method === 'pix') {
      try { Object.assign(order, await mpCreatePix(order, req)); order.payMode = 'pix'; }
      catch (e) { return send(res, 502, { error: 'Não foi possível gerar o Pix agora: ' + e.message }); }
    } else if (method === 'checkout') {
      const site = /^https?:\/\/[\w.-]+(:\d+)?(\/[\w./-]*)?$/.test(String(b.returnUrl || '')) ? String(b.returnUrl).replace(/[#?].*$/, '') : (db.settings.siteUrl || baseUrl(req) + '/');
      try { Object.assign(order, await mpCreateCheckout(order, req, site.replace(/\/?$/, '/') + '#/pedido/' + order.code)); order.payMode = 'checkout'; }
      catch (e) { return send(res, 502, { error: 'Não foi possível abrir o Mercado Pago agora: ' + e.message }); }
    } else order.payMode = 'manual';
    db.orders.unshift(order); saveDb();
    return send(res, 201, orderView(order));
  }

  let m;
  if (M === 'GET' && (m = /^\/api\/orders\/([\w-]+)$/.exec(p))) {
    const o = db.orders.find(o => o.id === m[1] || o.code === m[1].toUpperCase());
    if (!o) return send(res, 404, { error: 'Pedido não encontrado' });
    if (o.status === 'pending' && (!o._chk || Date.now() - o._chk > 8000)) { o._chk = Date.now(); await mpCheck(o).catch(() => {}); }
    return send(res, 200, orderView(o));
  }

  if (p === '/api/webhooks/mercadopago') {
    const b = await readBody(req).catch(() => ({}));
    const pid = String(b?.data?.id || url.searchParams.get('data.id') || url.searchParams.get('id') || '');
    let o = db.orders.find(o => o.paymentId && o.paymentId === pid);
    if (!o && pid && /^\d+$/.test(pid) && db.settings.mpAccessToken) { // pagamento do checkout: descobre o pedido pela referência
      try {
        const r = await fetch('https://api.mercadopago.com/v1/payments/' + pid, { headers: { Authorization: 'Bearer ' + db.settings.mpAccessToken } });
        const pay = r.ok ? await r.json() : null;
        o = pay && db.orders.find(x => x.id === pay.external_reference);
        if (o && (!o.paymentId || pay.status === 'approved')) o.paymentId = pid;
      } catch {}
    }
    if (o) await mpCheck(o).catch(() => {}); // sempre confirma direto na API do MP
    return send(res, 200, { ok: true });
  }

  /* -------- FiveM (resource cohab2_loja) */
  if (p.startsWith('/api/fivem/')) {
    const key = req.headers['x-api-key'] || '';
    const ok = key && key.length === db.settings.fivemApiKey.length && crypto.timingSafeEqual(Buffer.from(key), Buffer.from(db.settings.fivemApiKey));
    if (!ok) return send(res, 401, { error: 'chave inválida' });

    if (M === 'POST' && p === '/api/fivem/heartbeat') {
      const b = await readBody(req);
      db.heartbeat = { at: Date.now(), players: Number(b.players) || 0, maxPlayers: Number(b.maxPlayers) || 0, resource: clean(b.version, 20), base: clean(b.base, 20) };
      saveDb(); return send(res, 200, { ok: true });
    }
    if (M === 'GET' && p === '/api/fivem/pending') {
      const list = db.orders.filter(o => o.status === 'paid' && o.delivery && ['queued', 'waiting'].includes(o.delivery.status)).slice(0, 25).map(o => ({
        orderId: o.id, code: o.code, gameId: o.gameId, nonce: o.delivery.nonce || 'x',
        actions: orderActions(o).map(a => ({ ...a, label: actionLabel(a) })),
        title: orderTitle(o), test: o.payMode === 'teste', color: TIER_HEX[orderTier(o)] || '#ffae2b',
      }));
      return send(res, 200, { deliveries: list, framework: db.settings.framework || '', announce: db.settings.announceInGame !== false, city: db.settings.serverName || 'COHAB 2', nui: db.settings.nui || null });
    }
    if (M === 'POST' && p === '/api/fivem/nui') {
      const b = await readBody(req), l = nuiClean(b.layout);
      if (!l) return send(res, 400, { error: 'layout inválido' });
      l.at = Date.now(); db.settings.nui = l; saveDb();
      return send(res, 200, { ok: true, nui: l });
    }
    if (M === 'POST' && p === '/api/fivem/ack') {
      const b = await readBody(req);
      const o = db.orders.find(o => o.id === b.orderId);
      if (!o || !o.delivery) return send(res, 404, { error: 'pedido não encontrado' });
      o.delivery.attempts++;
      if (b.status === 'delivered') {
        const first = o.delivery.status !== 'delivered';
        o.delivery.status = 'delivered'; o.delivery.at = Date.now(); o.status = 'delivered';
        if (b.player) o.delivery.player = clean(b.player, 60);
        o.history.push({ at: Date.now(), msg: 'Entregue na conta ID ' + o.gameId + (o.delivery.player ? ' (' + o.delivery.player + ')' : '') + (b.message ? ': ' + clean(b.message, 300) : '') });
        if (first) notifyDelivery(o);
      } else if (b.status === 'waiting') {
        if (o.delivery.status !== 'waiting') o.history.push({ at: Date.now(), msg: 'Aguardando o jogador entrar na cidade' });
        o.delivery.status = 'waiting';
      } else {
        o.delivery.status = 'error'; o.delivery.error = clean(b.message, 300);
        o.history.push({ at: Date.now(), msg: 'Falha na entrega: ' + o.delivery.error });
      }
      saveDb(); return send(res, 200, { ok: true });
    }
    return send(res, 404, { error: 'rota fivem inválida' });
  }

  /* -------- admin */
  if (p.startsWith('/api/admin/')) {
    // o painel no GitHub Pages conversa com este servidor usando token (Authorization), nunca cookie
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (M === 'OPTIONS') { res.writeHead(204); return res.end(); }
  }
  if (p === '/api/admin/login' && M === 'POST') {
    if (!rateLimit('login:' + ip(req), 10, 15 * 60e3)) return send(res, 429, { error: 'Muitas tentativas. Aguarde 15 minutos.' });
    const b = await readBody(req);
    const u = db.users.find(u => u.user === clean(b.user, 40));
    if (!u || !checkPass(String(b.pass || ''), u.hash)) return send(res, 401, { error: 'Usuário ou senha incorretos' });
    const t = newSession(u.user);
    audit(u.user, 'Login no painel' + (b.bearer ? ' (remoto)' : ''));
    if (b.bearer) return send(res, 200, { ok: true, token: t, me: { user: u.user, name: u.name, role: u.role } });
    return send(res, 200, { ok: true }, { 'Set-Cookie': `c2s=${t}; HttpOnly; Path=/; SameSite=Strict; Max-Age=43200${req.headers['x-forwarded-proto'] === 'https' || db.settings.publicUrl?.startsWith('https') ? '; Secure' : ''}` });
  }
  if (p.startsWith('/api/admin/')) {
    const s = getSession(req);
    if (!s) return send(res, 401, { error: 'Sessão expirada' });
    const me = db.users.find(u => u.user === s.user);
    if (!me) return send(res, 401, { error: 'Usuário removido' });
    const who = me.name || me.user;
    const guard = GUARDS.find(([re]) => re.test(M + ' ' + p));
    if (guard && !can(me, guard[1])) return send(res, 403, { error: guard[1] === 'finance' || guard[1] === 'team' || guard[1] === 'backup' ? 'Só o dono da cidade pode mexer nisso.' : 'Seu perfil não tem permissão para isso.' });

    if (p === '/api/admin/logout') { sessions.delete(s.token); return send(res, 200, { ok: true }, { 'Set-Cookie': 'c2s=; Path=/; Max-Age=0' }); }
    if (M === 'GET' && p === '/api/admin/data') {
      const { mpAccessToken, ...settings } = db.settings;
      if (!can(me, 'finance')) { delete settings.manualPixKey; }
      if (!can(me, 'settings')) for (const k of ['discordWebhook', 'deliveryWebhook', 'fivemApiKey']) delete settings[k];
      const money = can(me, 'orders');
      return send(res, 200, {
        me: { user: me.user, name: me.name, role: me.role }, perms: ROLE_PERMS[me.role] || ROLE_PERMS.staff,
        settings: { ...settings, mpConfigured: !!mpAccessToken },
        sections: db.sections, packages: db.packages, categories: db.categories, coupons: db.coupons, content: db.content, catalog: db.catalog,
        history: db.history.map(({ data, ...h }) => h),
        orders: db.orders.slice(0, 500).map(({ qrBase64, qr, ...o }) => money ? o : { ...o, total: undefined, subtotal: undefined, discount: undefined, items: o.items.map(({ price, ...i }) => i) }),
        users: db.users.map(u => ({ user: u.user, name: u.name, role: u.role, at: u.createdAt })),
        log: db.log.slice(0, 80), status: serverStatus(),
      });
    }
    if (M === 'PUT' && p === '/api/admin/settings') {
      const b = await readBody(req);
      snapshot('Configurações', who);
      const allowed = ['discordWebhook', 'serverName', 'tagline', 'subtitle', 'discordUrl', 'connectUrl', 'instagramUrl', 'tiktokUrl', 'youtubeUrl', 'announcement', 'accent', 'logo', 'emblem', 'storeOpen', 'storeNotice', 'footer', 'publicUrl', 'manualPixKey', 'manualPixInstructions', 'heroStats', 'fivemCode', 'storeUrl', 'framework', 'footerUrl', 'heroImage', 'deliveryWebhook', 'notifyDiscord', 'announceInGame', 'discordShowPlayer', 'discordShowValue', 'deliveryTitle', 'deliveryMessage', 'notifyPaid', 'vehicleImageUrl', 'itemImageUrl', 'payPix', 'payCheckout', 'siteUrl', 'look'];
      for (const k of allowed) if (k in b && !FINANCE_KEYS.includes(k)) db.settings[k] = b[k];
      if (b.nui) { const l = nuiClean(b.nui); if (l) { l.at = Date.now(); db.settings.nui = l; } }
      if (b.regenFivemKey) db.settings.fivemApiKey = crypto.randomBytes(24).toString('hex');
      audit(who, 'Alterou configurações'); saveDb(); return send(res, 200, { ok: true, fivemApiKey: db.settings.fivemApiKey });
    }
    if (M === 'PUT' && p === '/api/admin/sections') {
      const b = await readBody(req);
      if (!Array.isArray(b.sections)) return send(res, 400, { error: 'formato inválido' });
      snapshot('Regras', who);
      db.sections = b.sections;
      if (b.changeEntry && Array.isArray(b.changeEntry.changes) && b.changeEntry.changes.length) {
        db.content.changelog.unshift({ at: Date.now(), by: who, note: clean(b.note, 160), changes: b.changeEntry.changes.slice(0, 200).map(c => ({ type: clean(c.type, 10), title: clean(c.title, 160), section: clean(c.section, 80), id: clean(c.id, 40) })) });
        db.content.changelog = db.content.changelog.slice(0, 60);
      }
      db.settings.rulesUpdatedAt = Date.now(); db.settings.rulesUpdatedBy = who + (b.note ? ' · ' + clean(b.note, 120) : '');
      audit(who, 'Atualizou regras' + (b.note ? ': ' + clean(b.note, 120) : '')); saveDb(); return send(res, 200, { ok: true });
    }
    if (M === 'POST' && p === '/api/admin/test-notify') {
      const b = await readBody(req);
      const s = { ...db.settings, ...(b.settings || {}) };
      const url = s.deliveryWebhook || s.discordWebhook;
      if (!url) return send(res, 400, { error: 'Cole o webhook do Discord antes de testar.' });
      const pk = db.packages.find(x => (x.actions || []).length) || { id: 'x', name: 'Pacote de exemplo', actions: [{ type: 'money', value: 1000 }] };
      const fake = { code: 'TESTE-0000', gameId: '1', name: me.name, payMode: 'teste', total: pk.price || 0, items: [{ id: pk.id, name: pk.name, qty: 1, price: pk.price || 0 }], delivery: { player: 'Jogador Exemplo' } };
      try {
        const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(deliveryEmbed(fake, s)) });
        if (!r.ok) return send(res, 400, { error: 'O Discord recusou (HTTP ' + r.status + '). Confira o link do webhook.' });
      } catch (e) { return send(res, 400, { error: 'Não consegui falar com o Discord: ' + e.message }); }
      return send(res, 200, { ok: true });
    }
    if (M === 'PUT' && p === '/api/admin/catalog') {
      const b = await readBody(req);
      snapshot('Itens do jogo', who);
      const out = {};
      for (const k of CATALOG_KEYS) out[k] = (Array.isArray(b[k]) ? b[k] : []).slice(0, 2000).map(x => {
        const r = { code: clean(x.code, 200), label: clean(x.label, 80), note: clean(x.note, 160) };
        if (/^(uploads\/[\w.-]+|https:\/\/\S+)$/.test(String(x.image || ''))) r.image = String(x.image);
        if (x.days !== undefined && x.days !== '') r.days = Math.max(0, Number(x.days) || 0);
        if (x.qty !== undefined && x.qty !== '') r.qty = Math.max(0, Number(x.qty) || 0);
        return r;
      }).filter(x => x.code);
      db.catalog = out;
      audit(who, 'Atualizou os itens do jogo'); saveDb(); return send(res, 200, { ok: true });
    }
    if (M === 'PUT' && p === '/api/admin/store') {
      const b = await readBody(req);
      snapshot('Loja', who);
      if (Array.isArray(b.packages)) db.packages = b.packages;
      if (Array.isArray(b.categories)) db.categories = b.categories;
      if (Array.isArray(b.coupons)) db.coupons = b.coupons.map(c => ({ ...c, code: clean(c.code, 30).toUpperCase() }));
      audit(who, 'Atualizou a loja'); saveDb(); return send(res, 200, { ok: true });
    }
    if (M === 'POST' && (m = /^\/api\/admin\/orders\/([\w-]+)\/(approve|redeliver|cancel|delivered)$/.exec(p))) {
      const o = db.orders.find(o => o.id === m[1]);
      if (!o) return send(res, 404, { error: 'Pedido não encontrado' });
      if (m[2] === 'approve' && o.status === 'pending') markPaid(o, 'manual por ' + who);
      if (m[2] === 'redeliver' && ['paid', 'delivered'].includes(o.status)) { o.status = 'paid'; o.delivery = { status: 'queued', attempts: 0, nonce: crypto.randomBytes(4).toString('hex') }; o.history.push({ at: Date.now(), msg: 'Reenvio solicitado por ' + who }); }
      if (m[2] === 'cancel') { o.status = 'cancelled'; o.history.push({ at: Date.now(), msg: 'Cancelado por ' + who }); }
      if (m[2] === 'delivered') { o.status = 'delivered'; o.delivery = { ...(o.delivery || {}), status: 'delivered', at: Date.now() }; o.history.push({ at: Date.now(), msg: 'Marcado como entregue por ' + who }); }
      audit(who, `Pedido ${o.code}: ${m[2]}`); saveDb(); return send(res, 200, { ok: true });
    }
    if (M === 'PUT' && p === '/api/admin/content') {
      const b = await readBody(req, 4e6);
      if (!CONTENT_KEYS.includes(b.key) || !Array.isArray(b.items)) return send(res, 400, { error: 'conteúdo inválido' });
      snapshot('Página: ' + ({ news: 'Avisos', factions: 'Facções', events: 'Eventos', gallery: 'Galeria', streamers: 'Streamers', howto: 'Como entrar' }[b.key] || b.key), who);
      db.content[b.key] = b.items.slice(0, 500);
      audit(who, 'Atualizou a página ' + b.key); saveDb(); return send(res, 200, { ok: true });
    }
    if (M === 'POST' && (m = /^\/api\/admin\/history\/([a-f0-9]+)\/restore$/.exec(p))) {
      const h = db.history.find(x => x.id === m[1]);
      if (!h) return send(res, 404, { error: 'Versão não encontrada' });
      const data = h.data;
      snapshot('Antes de restaurar ' + dtBR(h.at), who);
      const keep = {}; for (const k of SECRET_SETTINGS) keep[k] = db.settings[k];
      db.settings = { ...data.settings, ...keep };
      for (const k of ['sections', 'packages', 'categories', 'content', 'catalog']) if (data[k]) db[k] = data[k];
      audit(who, 'Restaurou a versão de ' + dtBR(h.at)); saveDb(); return send(res, 200, { ok: true });
    }
    if (M === 'POST' && p === '/api/admin/test-order') {
      const b = await readBody(req);
      const gameId = clean(b.gameId, 60);
      const TYPES = ['money', 'item', 'vehicle', 'group', 'command'];
      const raw = Array.isArray(b.actions) ? b.actions.slice(0, 10).filter(x => x && TYPES.includes(x.type)).map(x => ({ type: x.type, value: x.type === 'money' ? Number(x.value) || 0 : clean(x.value, 200), amount: Number(x.amount) || 1, days: Number(x.days) || 0 })) : null;
      const pk = raw ? { id: 'teste-item', name: 'Teste: ' + clean(b.label || raw[0]?.value, 60), actions: raw } : db.packages.find(x => x.id === b.packageId);
      if (!/^[\w:.\-]{1,60}$/.test(gameId)) return send(res, 400, { error: 'Informe o ID / código do jogador (veja com /meuid).' });
      if (!pk) return send(res, 400, { error: 'Pacote não encontrado.' });
      if (!(pk.actions || []).length) return send(res, 400, { error: 'Esse pacote não tem nenhuma entrega configurada.' });
      const order = {
        id: crypto.randomUUID(), code: 'TESTE-' + crypto.randomBytes(2).toString('hex').toUpperCase(),
        createdAt: Date.now(), status: 'pending', gameId, email: 'teste@staff', name: 'Teste da staff', discord: '',
        items: [{ id: pk.id, name: pk.name, price: 0, qty: 1 }], subtotal: 0, discount: 0, coupon: null, total: 0,
        payMode: 'teste', ...(raw ? { testActions: raw } : {}), history: [{ at: Date.now(), msg: 'Entrega de teste criada por ' + who }],
      };
      markPaid(order, 'teste da staff');
      db.orders.unshift(order); audit(who, `Entrega de teste ${order.code} para o ID ${gameId}`); saveDb();
      return send(res, 200, { ok: true, code: order.code, id: order.id });
    }
    if (M === 'POST' && p === '/api/admin/upload') {
      const b = await readBody(req, 8e6);
      const mm = /^data:image\/(png|jpe?g|gif|webp);base64,(.+)$/.exec(b.data || '');
      if (!mm) return send(res, 400, { error: 'Envie uma imagem PNG, JPG, GIF ou WEBP' });
      const name = Date.now().toString(36) + crypto.randomBytes(3).toString('hex') + '.' + mm[1].replace('jpeg', 'jpg');
      fs.mkdirSync(UPLOADS, { recursive: true });
      fs.writeFileSync(path.join(UPLOADS, name), Buffer.from(mm[2], 'base64'));
      return send(res, 200, { url: '/uploads/' + name });
    }
    if (M === 'GET' && p === '/api/admin/finance') {
      const t = db.settings.mpAccessToken || '';
      return send(res, 200, {
        mpConfigured: !!t, mpHint: t ? '••••' + t.slice(-6) : '', mpMode: t.startsWith('TEST-') ? 'teste' : t ? 'produção' : '',
        payPix: db.settings.payPix !== false, payCheckout: db.settings.payCheckout !== false,
        manualPixKey: db.settings.manualPixKey || '', manualPixInstructions: db.settings.manualPixInstructions || '', siteUrl: db.settings.siteUrl || '',
        webhookUrl: baseUrl(req) + '/api/webhooks/mercadopago', methods: payMethods(),
      });
    }
    if (M === 'POST' && p === '/api/admin/finance/test') {
      const b = await readBody(req);
      const t = String(b.token || db.settings.mpAccessToken || '').trim();
      if (!t) return send(res, 400, { error: 'Cole o Access Token do Mercado Pago.' });
      try {
        const r = await fetch('https://api.mercadopago.com/users/me', { headers: { Authorization: 'Bearer ' + t } });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) return send(res, 400, { error: r.status === 401 ? 'Token recusado pelo Mercado Pago. Copie de novo o Access Token de produção.' : (j.message || 'Mercado Pago respondeu com erro ' + r.status) });
        return send(res, 200, { ok: true, account: { id: j.id, nickname: j.nickname, email: j.email, name: [j.first_name, j.last_name].filter(Boolean).join(' '), site: j.site_id }, mode: t.startsWith('TEST-') ? 'teste' : 'produção' });
      } catch (e) { return send(res, 502, { error: 'Não consegui falar com o Mercado Pago: ' + e.message }); }
    }
    if (M === 'PUT' && p === '/api/admin/finance') {
      const b = await readBody(req);
      if (b.mpAccessToken === null) db.settings.mpAccessToken = '';
      else if (b.mpAccessToken) {
        const t = String(b.mpAccessToken).trim();
        if (!/^(APP_USR|TEST)-[\w-]{20,}$/.test(t)) return send(res, 400, { error: 'Esse não parece um Access Token do Mercado Pago (começa com APP_USR- ou TEST-).' });
        db.settings.mpAccessToken = t;
      }
      for (const k of ['payPix', 'payCheckout']) if (k in b) db.settings[k] = !!b[k];
      if ('manualPixKey' in b) db.settings.manualPixKey = clean(b.manualPixKey, 140);
      if ('manualPixInstructions' in b) db.settings.manualPixInstructions = clean(b.manualPixInstructions, 300);
      if ('siteUrl' in b) db.settings.siteUrl = /^https?:\/\/[^\s]+$/.test(String(b.siteUrl || '').trim()) ? String(b.siteUrl).trim() : '';
      audit(who, b.mpAccessToken === null ? 'Desconectou o Mercado Pago' : b.mpAccessToken ? 'Conectou o Mercado Pago' : 'Alterou as formas de pagamento');
      saveDb(); return send(res, 200, { ok: true });
    }
    if (M === 'POST' && p === '/api/admin/users') {
      const b = await readBody(req);
      if (b.remove) {
        const u = db.users.find(u => u.user === b.remove);
        if (!u || u.role === 'owner') return send(res, 400, { error: 'O dono não pode ser removido.' });
        db.users = db.users.filter(x => x !== u);
        for (const [t, s] of sessions) if (s.user === u.user) sessions.delete(t);
        audit(who, `Removeu o perfil ${u.user}`);
      } else {
        const user = clean(b.user, 40).toLowerCase().replace(/[^\w.-]/g, '');
        const role = ['admin', 'staff'].includes(b.role) ? b.role : 'staff';
        const ex = db.users.find(u => u.user === user);
        if (!user) return send(res, 400, { error: 'Informe o usuário.' });
        if (!ex && String(b.pass || '').length < 6) return send(res, 400, { error: 'Senha com pelo menos 6 caracteres.' });
        if (ex && ex.role === 'owner' && ex !== me) return send(res, 400, { error: 'Não dá pra alterar o dono.' });
        if (ex) {
          if (b.pass) { if (String(b.pass).length < 6) return send(res, 400, { error: 'Senha com pelo menos 6 caracteres.' }); ex.hash = hashPass(b.pass); for (const [t, s] of sessions) if (s.user === ex.user && ex !== me) sessions.delete(t); }
          if (b.name) ex.name = clean(b.name, 60);
          if (ex.role !== 'owner') ex.role = role;
          audit(who, `Editou o perfil ${user} (${ROLE_NAME[ex.role]})`);
        } else {
          db.users.push({ user, name: clean(b.name, 60) || user, role, hash: hashPass(b.pass), createdAt: Date.now() });
          audit(who, `Criou o perfil ${user} (${ROLE_NAME[role]})`);
        }
      }
      saveDb(); return send(res, 200, { ok: true });
    }
    if (M === 'POST' && p === '/api/admin/password') {
      const b = await readBody(req);
      if (!checkPass(String(b.current || ''), me.hash)) return send(res, 400, { error: 'Senha atual incorreta' });
      if (String(b.next || '').length < 6) return send(res, 400, { error: 'Nova senha precisa de 6+ caracteres' });
      me.hash = hashPass(b.next); audit(who, 'Trocou a própria senha'); saveDb(); return send(res, 200, { ok: true });
    }
    if (M === 'GET' && p === '/api/admin/export') {
      const { users, ...rest } = db;
      return send(res, 200, rest, { 'Content-Disposition': 'attachment; filename="cohab2-backup.json"' });
    }
    if (M === 'POST' && p === '/api/admin/import') {
      const b = await readBody(req, 2e7);
      snapshot('Antes de importar backup', who);
      for (const k of ['settings', 'sections', 'packages', 'categories', 'coupons', 'orders', 'content']) if (b[k]) db[k] = b[k];
      audit(who, 'Importou backup'); saveDb(); return send(res, 200, { ok: true });
    }
    return send(res, 404, { error: 'rota admin inválida' });
  }
  return send(res, 404, { error: 'rota inválida' });
}

function orderView(o) {
  return {
    id: o.id, code: o.code, status: o.status, createdAt: o.createdAt, paidAt: o.paidAt,
    gameId: o.gameId, items: o.items, subtotal: o.subtotal, discount: o.discount, total: o.total, coupon: o.coupon,
    payMode: o.payMode, checkoutUrl: o.status === 'pending' ? o.checkoutUrl : undefined, qr: o.status === 'pending' ? o.qr : undefined, qrBase64: o.status === 'pending' ? o.qrBase64 : undefined,
    manualPixKey: o.payMode === 'manual' ? db.settings.manualPixKey : undefined,
    manualPixInstructions: o.payMode === 'manual' ? db.settings.manualPixInstructions : undefined,
    delivery: o.delivery ? { status: o.delivery.status, at: o.delivery.at } : null,
    history: o.history,
  };
}

loadDb();
http.createServer((req, res) => {
  route(req, res).catch(e => { console.error(e); if (!res.headersSent) send(res, 500, { error: 'Erro interno' }); });
}).listen(PORT, () => console.log(`[cohab2] site no ar na porta ${PORT}`));

/* =====================================================================
   COHAB 2 · Servidor da loja na Cloudflare (Workers + D1)
   - O site continua no GitHub Pages. Pacotes, itens do jogo e textos
     vêm do site.json publicado lá (SITE_URL).
   - Aqui ficam só as coisas privadas: pedidos, Mercado Pago, perfis da
     staff, chave do FiveM e webhooks do Discord.
   ===================================================================== */

const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, code TEXT UNIQUE NOT NULL, status TEXT NOT NULL, payment_id TEXT, created INTEGER NOT NULL, data TEXT NOT NULL)',
  'CREATE INDEX IF NOT EXISTS orders_status ON orders (status, created)',
  'CREATE INDEX IF NOT EXISTS orders_payment ON orders (payment_id)',
  'CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user TEXT NOT NULL, exp INTEGER NOT NULL)',
];

const ROLE_PERMS = {
  owner: ['content', 'settings', 'store', 'catalog', 'orders', 'restore', 'fivem', 'finance', 'team', 'backup'],
  admin: ['content', 'settings', 'store', 'catalog', 'orders', 'restore', 'fivem'],
  staff: ['content'],
};
const ROLE_NAME = { owner: 'Dono', admin: 'Administrador', staff: 'Staff' };
const GUARDS = [
  [/^PUT \/api\/admin\/settings$/, 'settings'], [/^POST \/api\/admin\/test-notify$/, 'settings'],
  [/^PUT \/api\/admin\/store$/, 'store'], [/^POST \/api\/admin\/orders\//, 'orders'],
  [/^POST \/api\/admin\/test-order$/, 'fivem'], [/^\w+ \/api\/admin\/finance/, 'finance'],
  [/^POST \/api\/admin\/users$/, 'team'], [/^\w+ \/api\/admin\/export$/, 'backup'],
];
const T2K = { item: 'items', vehicle: 'vehicles', group: 'groups', command: 'commands' };
const TIER_COLOR = { bronze: 0xd58a4e, prata: 0xdfe5ee, ouro: 0xffcf4a, diamante: 0x7fe3ff, cash: 0x38e08a, car: 0xff4a4a, extra: 0xffae2b };
const TIER_HEX = { bronze: '#d58a4e', prata: '#dfe5ee', ouro: '#ffcf4a', diamante: '#7fe3ff', cash: '#38e08a', car: '#ff4a4a', extra: '#ffae2b' };

/* ---------------------------------------------------------- utilidades */
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Api-Key', 'Access-Control-Max-Age': '86400' };
const json = (obj, status = 200, headers = {}) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS, ...headers } });
const clean = (v, max = 200) => String(v ?? '').replace(/[<>]/g, '').trim().slice(0, max);
const money = n => Math.round(Number(n) * 100) / 100;
const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
const BRL = n => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
async function body(req) { try { return await req.json(); } catch { return {}; } }
function safeEq(a, b) { a = String(a || ''); b = String(b || ''); if (!a || a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }

const hits = new Map();
function rateLimit(key, max, ms) {
  const now = Date.now(), h = hits.get(key) || { n: 0, t: now };
  if (now - h.t > ms) { h.n = 0; h.t = now; }
  h.n++; hits.set(key, h);
  if (hits.size > 5000) hits.clear();
  return h.n <= max;
}

/* senha: PBKDF2-SHA256 (o que a Cloudflare oferece nativamente) */
async function pbkdf2(pass, salt, iter) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: iter }, key, 256);
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function hashPass(pass) { const salt = hex(16), iter = 100000; return `pbkdf2$${iter}$${salt}$${await pbkdf2(pass, salt, iter)}`; }
async function checkPass(pass, stored) {
  const [kind, iter, salt, h] = String(stored || '').split('$');
  if (kind !== 'pbkdf2') return false;
  return safeEq(await pbkdf2(pass, salt, Number(iter)), h);
}

/* ---------------------------------------------------------- banco (D1) */
class Store {
  constructor(env) { this.db = env.DB; this.env = env; }
  async init() {
    if (Store.ready) return;
    for (const s of SCHEMA) await this.db.prepare(s).run();
    Store.ready = true;
  }
  async get(k, def) { const r = await this.db.prepare('SELECT v FROM kv WHERE k = ?').bind(k).first(); return r ? JSON.parse(r.v) : def; }
  async put(k, v) { await this.db.prepare('INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(k, JSON.stringify(v)).run(); }
  async order(idOrCode) {
    const r = await this.db.prepare('SELECT data FROM orders WHERE id = ? OR code = ?').bind(idOrCode, String(idOrCode).toUpperCase()).first();
    return r ? JSON.parse(r.data) : null;
  }
  async orderByPayment(pid) { const r = await this.db.prepare('SELECT data FROM orders WHERE payment_id = ?').bind(pid).first(); return r ? JSON.parse(r.data) : null; }
  async saveOrder(o) {
    await this.db.prepare('INSERT INTO orders (id, code, status, payment_id, created, data) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET status = excluded.status, payment_id = excluded.payment_id, data = excluded.data')
      .bind(o.id, o.code, o.status, o.paymentId || null, o.createdAt, JSON.stringify(o)).run();
  }
  async orders(limit = 500) { const r = await this.db.prepare('SELECT data FROM orders ORDER BY created DESC LIMIT ?').bind(limit).all(); return (r.results || []).map(x => JSON.parse(x.data)); }
  async paidQueue() { const r = await this.db.prepare("SELECT data FROM orders WHERE status = 'paid' ORDER BY created LIMIT 50").all(); return (r.results || []).map(x => JSON.parse(x.data)); }
  async audit(who, what) { const log = await this.get('log', []); log.unshift({ at: new Date().toISOString(), who, what }); await this.put('log', log.slice(0, 300)); }
}

/* ---------------------------------------------------------- dados do site (GitHub Pages) */
let siteCache = { at: 0, data: null, url: '' };
async function loadSite(env, priv) {
  const base = String(priv.siteUrl || env.SITE_URL || '').replace(/[#?].*$/, '').replace(/\/?$/, '/');
  if (siteCache.data && siteCache.url === base && Date.now() - siteCache.at < 60e3) return siteCache.data;
  try {
    const t = '?t=' + Math.floor(Date.now() / 60e3);
    let r = await fetch(base + 'site.json' + t, { cf: { cacheTtl: 30 } });
    if (r.status === 404) r = await fetch(base + 'public/site.json' + t, { cf: { cacheTtl: 30 } }); // site do GitHub fica em /public/
    if (!r.ok) throw new Error('HTTP ' + r.status);
    siteCache = { at: Date.now(), data: await r.json(), url: base };
  } catch (e) {
    if (!siteCache.data) throw new Error('Não consegui ler o site.json em ' + base + ' (' + e.message + ')');
  }
  return siteCache.data;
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
const nuiOf = c => { const a = c.site.settings?.nui, b = c.priv.nui; return (a && b ? ((a.at || 0) > (b.at || 0) ? a : b) : a || b) || null; };

/* ---------------------------------------------------------- contexto por requisição */
async function ctxOf(env, ctx) {
  const st = new Store(env); await st.init();
  const priv = await st.get('settings', {});
  if (!priv.fivemApiKey) { priv.fivemApiKey = hex(24); await st.put('settings', priv); }
  const site = await loadSite(env, priv);
  const S = { ...(site.settings || {}), ...priv };
  S.siteUrl = String(priv.siteUrl || env.SITE_URL || '').replace(/[#?].*$/, '').replace(/\/?$/, '/');
  const token = env.MP_ACCESS_TOKEN || priv.mpAccessToken || '';
  return { st, priv, site, S, token, ctx, packages: site.packages || [], catalog: site.catalog || {} };
}
function payMethods(c) {
  if (!c.token) return ['manual'];
  const m = [];
  if (c.priv.payPix !== false) m.push('pix');
  if (c.priv.payCheckout !== false) m.push('checkout');
  return m.length ? m : ['pix'];
}
function actionLabel(c, a) {
  if (a.type === 'money') return 'R$ ' + Number(a.value || 0).toLocaleString('pt-BR') + ' no banco';
  const x = (c.catalog[T2K[a.type]] || []).find(x => x.code === String(a.value));
  const name = x?.label || String(a.value);
  if (a.type === 'item') return (Number(a.amount) || 1) + 'x ' + name;
  if (a.type === 'group') return name + (Number(a.days) > 0 ? ' · ' + a.days + ' dias' : ' · permanente');
  if (a.type === 'vehicle') return 'Veículo: ' + name;
  return x?.label || 'Bônus especial';
}
function orderActions(c, o) {
  return o.testActions || o.items.flatMap(it => {
    const pk = c.packages.find(x => x.id === it.id);
    return Array.from({ length: it.qty }, () => (pk?.actions || [])).flat();
  });
}
const orderTitle = o => o.items.map(i => (i.qty > 1 ? i.qty + 'x ' : '') + i.name).join(', ');
const orderTier = (c, o) => c.packages.find(x => x.id === o.items[0]?.id)?.tier || 'extra';
function orderView(c, o) {
  return {
    id: o.id, code: o.code, status: o.status, createdAt: o.createdAt, paidAt: o.paidAt,
    gameId: o.gameId, items: o.items, subtotal: o.subtotal, discount: o.discount, total: o.total, coupon: o.coupon,
    payMode: o.payMode, checkoutUrl: o.status === 'pending' ? o.checkoutUrl : undefined,
    qr: o.status === 'pending' ? o.qr : undefined, qrBase64: o.status === 'pending' ? o.qrBase64 : undefined,
    manualPixKey: o.payMode === 'manual' ? c.priv.manualPixKey : undefined,
    manualPixInstructions: o.payMode === 'manual' ? c.priv.manualPixInstructions : undefined,
    delivery: o.delivery ? { status: o.delivery.status, at: o.delivery.at } : null,
    history: o.history,
  };
}
async function markPaid(c, o, by) {
  o.status = 'paid'; o.paidAt = Date.now();
  o.delivery = { status: 'queued', attempts: 0, nonce: hex(4) };
  o.history.push({ at: Date.now(), msg: 'Pagamento aprovado (' + by + '). Entrega na fila do servidor' });
  if (o.coupon) { const cs = await c.st.get('coupons', []); const cp = cs.find(x => x.code === o.coupon); if (cp) { cp.uses = (cp.uses || 0) + 1; await c.st.put('coupons', cs); } }
  const sold = await c.st.get('sold', {}); for (const it of o.items) sold[it.id] = (sold[it.id] || 0) + it.qty; await c.st.put('sold', sold);
  const hook = c.priv.discordWebhook || c.priv.deliveryWebhook;
  if (o.payMode !== 'teste' && c.S.notifyPaid !== false && c.ctx) {
    if (!hook) c.ctx.waitUntil(c.st.put('lastNotify', { at: Date.now(), ok: false, what: 'compra ' + o.code, msg: 'Nenhum webhook do Discord gravado no servidor da loja' }));
    else c.ctx.waitUntil(postWebhook(hook, paidEmbed(c, o), c.st, 'compra ' + o.code).catch(e => console.log('discord compra', e.message)));
  }
}
function paidEmbed(c, o) {
  const S = c.S, base = S.siteUrl.replace(/\/$/, ''), city = S.serverName || 'COHAB 2', icon = base + '/assets/emblema.png';
  const items = [...new Set(orderActions(c, o).map(a => actionLabel(c, a)))];
  const how = { pix: 'Pix', checkout: 'Mercado Pago (cartão/boleto/saldo)', manual: 'Aprovado pela staff' }[o.payMode] || o.payMode;
  const fields = [{ name: 'Vai cair na conta', value: '```diff\n' + (items.map(x => '+ ' + x).join('\n') || '+ itens do pacote').slice(0, 980) + '\n```' }];
  if (S.discordShowPlayer !== false) fields.push({ name: 'Jogador', value: '**' + (o.name || 'Na cidade') + '**', inline: true }, { name: 'Passaporte', value: '`#' + o.gameId + '`', inline: true });
  fields.push({ name: 'Pedido', value: '`' + o.code + '`', inline: true }, { name: 'Pagamento', value: how, inline: true });
  if (S.discordShowValue) fields.push({ name: 'Valor', value: '**' + BRL(o.total) + '**', inline: true });
  return {
    username: city + ' · Loja oficial', avatar_url: icon,
    embeds: [{
      author: { name: 'NOVA COMPRA APROVADA', icon_url: icon },
      title: orderTitle(o).toUpperCase(),
      description: '**' + (o.name || 'Um jogador') + '** fortaleceu a ' + city + '! O pagamento foi aprovado e a entrega já está na fila do servidor.\n\u200b',
      color: 0x27d17f, fields, thumbnail: { url: icon }, url: base + '/#/loja',
      footer: { text: 'Loja oficial · ' + city, icon_url: icon }, timestamp: new Date().toISOString(),
    }],
  };
}

/* ---------------------------------------------------------- Mercado Pago */
const MP = 'https://api.mercadopago.com';
/* erros do Mercado Pago em português */
function mpError(j, fallback) {
  const code = String(j?.error || j?.code || ''), msg = String(j?.message || '');
  if (code === 'PA_UNAUTHORIZED_RESULT_FROM_POLICIES' || /policy returned UNAUTHORIZED/i.test(msg))
    return 'o Mercado Pago bloqueou esta cobrança. Use um e-mail diferente do e-mail da conta que recebe (não dá para pagar a própria loja) e confira se a conta do Mercado Pago tem chave Pix cadastrada e a aplicação está com as credenciais de produção ativas.';
  if (/payer.*email|invalid.*email/i.test(msg)) return 'o Mercado Pago não aceitou o e-mail informado. Confira o e-mail.';
  if (/collector|seller/i.test(msg) && /payer/i.test(msg)) return 'quem paga não pode ser a mesma conta do Mercado Pago que recebe.';
  return msg || fallback;
}
async function mpCreatePix(c, o, origin) {
  const r = await fetch(MP + '/v1/payments', {
    method: 'POST', headers: { Authorization: 'Bearer ' + c.token, 'Content-Type': 'application/json', 'X-Idempotency-Key': o.id },
    body: JSON.stringify({
      transaction_amount: o.total, description: `${c.S.serverName || 'COHAB 2'} - Pedido ${o.code}`, payment_method_id: 'pix',
      external_reference: o.id, notification_url: origin + '/api/webhooks/mercadopago',
      date_of_expiration: new Date(Date.now() + 30 * 60e3).toISOString().replace('Z', '-00:00'),
      payer: { email: o.email, first_name: o.name || 'Jogador' },
    }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(mpError(j, 'Falha ao gerar Pix'));
  const td = j.point_of_interaction?.transaction_data || {};
  return { paymentId: String(j.id), qr: td.qr_code, qrBase64: td.qr_code_base64, ticketUrl: td.ticket_url };
}
async function mpCreateCheckout(c, o, origin, back) {
  const city = c.S.serverName || 'COHAB 2';
  const r = await fetch(MP + '/checkout/preferences', {
    method: 'POST', headers: { Authorization: 'Bearer ' + c.token, 'Content-Type': 'application/json', 'X-Idempotency-Key': 'pref-' + o.id },
    body: JSON.stringify({
      items: o.discount ? [{ id: o.code, title: `${city} - Pedido ${o.code}`, quantity: 1, unit_price: o.total, currency_id: 'BRL' }]
        : o.items.map(i => ({ id: i.id, title: `${city} - ${i.name}`, quantity: i.qty, unit_price: i.price, currency_id: 'BRL' })),
      external_reference: o.id, statement_descriptor: city.replace(/[^\w ]/g, '').slice(0, 13),
      notification_url: origin + '/api/webhooks/mercadopago', payer: { email: o.email, name: o.name || 'Jogador' },
      back_urls: { success: back, pending: back, failure: back }, auto_return: 'approved',
      expires: true, expiration_date_to: new Date(Date.now() + 24 * 3600e3).toISOString(),
    }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(mpError(j, 'Falha ao abrir o checkout'));
  return { prefId: j.id, checkoutUrl: j.init_point };
}
async function mpFindPayment(c, o) {
  const r = await fetch(MP + '/v1/payments/search?sort=date_created&criteria=desc&external_reference=' + encodeURIComponent(o.id), { headers: { Authorization: 'Bearer ' + c.token } });
  if (!r.ok) return null;
  const list = (await r.json()).results || [];
  return list.find(x => x.status === 'approved') || list[0] || null;
}
async function mpCheck(c, o) {
  if (!c.token || o.status !== 'pending') return;
  if (!o.paymentId) { const f = await mpFindPayment(c, o); if (!f) return; o.paymentId = String(f.id); }
  const r = await fetch(MP + '/v1/payments/' + o.paymentId, { headers: { Authorization: 'Bearer ' + c.token } });
  if (!r.ok) return;
  let p = await r.json();
  if (p.status !== 'approved' && o.payMode === 'checkout') { const best = await mpFindPayment(c, o); if (best?.status === 'approved') { o.paymentId = String(best.id); p = best; } }
  if (p.external_reference !== o.id) return;
  if (p.status === 'approved') await markPaid(c, o, 'mercadopago');
  else if (['cancelled', 'expired'].includes(p.status) && o.payMode !== 'checkout') { o.status = 'cancelled'; o.history.push({ at: Date.now(), msg: 'Pagamento ' + p.status }); }
  await c.st.saveOrder(o);
}

/* ---------------------------------------------------------- Discord */
function deliveryEmbed(c, o, S = c.S) {
  const base = S.siteUrl.replace(/\/$/, ''), test = o.payMode === 'teste';
  const player = o.delivery?.player || o.name || '', city = S.serverName || 'COHAB 2';
  const items = [...new Set(orderActions(c, o).map(a => actionLabel(c, a)))];
  const fill = t => String(t || '').replace(/\{jogador\}/g, player || 'Um jogador').replace(/\{pacote\}/g, orderTitle(o)).replace(/\{cidade\}/g, city);
  const fields = [{ name: 'Liberado na conta', value: '```diff\n' + (items.map(x => '+ ' + x).join('\n') || '+ itens do pacote').slice(0, 980) + '\n```' }];
  if (S.discordShowPlayer !== false) { fields.push({ name: 'Jogador', value: '**' + (player || 'Na cidade') + '**', inline: true }, { name: 'Passaporte', value: '`#' + o.gameId + '`', inline: true }); }
  fields.push({ name: 'Pedido', value: '`' + o.code + '`', inline: true });
  if (S.discordShowValue && !test) fields.push({ name: 'Valor', value: '**' + BRL(o.total) + '**', inline: true });
  const pkImg = c.packages.find(x => x.id === o.items[0]?.id)?.image;
  const img = pkImg ? (/^https?:/.test(pkImg) ? pkImg : base + '/' + pkImg.replace(/^\//, '')) : base + '/assets/discord-entrega.jpg';
  const icon = base + '/assets/emblema.png';
  return {
    username: city + ' · Loja oficial', avatar_url: icon,
    embeds: [{
      author: { name: (test ? 'TESTE · ' : '') + 'ENTREGA CONFIRMADA NA CIDADE', icon_url: icon },
      title: fill(S.deliveryTitle || '{pacote}').toUpperCase(),
      description: fill(S.deliveryMessage || '**{jogador}** acabou de receber o pacote direto na conta. Valeu por fortalecer a {cidade}!') + '\n​',
      color: test ? 0x2f6bff : (TIER_COLOR[orderTier(c, o)] || 0xffae2b), fields,
      thumbnail: { url: icon }, image: { url: img }, url: base + '/#/loja',
      footer: { text: 'Entrega automática · ' + city, icon_url: icon }, timestamp: new Date().toISOString(),
    }],
  };
}
async function postWebhook(url, payload, st, what) {
  const log = async (ok, msg) => { if (st) await st.put('lastNotify', { at: Date.now(), ok, what: what || 'aviso', msg }).catch(() => {}); };
  try {
    if (!/^https:\/\/(\w+\.)?discord(app)?\.com\/api\/webhooks\//.test(url || '')) throw new Error('Webhook do Discord inválido');
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    if (!r.ok) { const t = (await r.text().catch(() => '')).slice(0, 300); throw new Error('O Discord recusou (HTTP ' + r.status + ')' + (t ? ': ' + t : '')); }
    await log(true, 'Enviado');
  } catch (e) { await log(false, e.message); throw e; }
}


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

/* ---------------------------------------------------------- rotas */
async function handle(req, env, ctx) {
  const url = new URL(req.url), p = url.pathname, M = req.method, origin = url.origin;
  const ipAddr = req.headers.get('CF-Connecting-IP') || '';
  if (M === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (p === '/' || p === '/api') return json({ ok: true, loja: 'COHAB 2', info: 'Servidor da loja no ar. O site fica no GitHub Pages.' });
  if (!p.startsWith('/api/')) return json({ error: 'rota inválida' }, 404);
  if (!rateLimit('all:' + ipAddr, 600, 60e3)) return json({ error: 'Muitas requisições' }, 429);
  const c = await ctxOf(env, ctx);
  const { st } = c;

  /* -------- público */
  if (M === 'GET' && p === '/api/public') {
    const sold = await st.get('sold', {});
    return json({
      settings: { payMode: c.token ? 'pix' : 'manual', payMethods: payMethods(c), storeOpen: c.S.storeOpen !== false, framework: c.S.framework || '' },
      sections: c.site.sections || [], categories: c.site.categories || [], content: c.site.content || {},
      packages: c.packages.filter(x => x.active !== false).map(pk => { const { actions, ...x } = pk; x.gives = packageGives(pk, c.catalog, c.S); return x.stock !== '' && x.stock != null ? { ...x, stock: Math.max(0, Number(x.stock) - (sold[x.id] || 0)) } : x; }),
      status: await status(st),
    });
  }
  if (M === 'GET' && p === '/api/status') return json(await status(st));
  if (M === 'POST' && p === '/api/coupon') {
    const b = await body(req), cs = await st.get('coupons', []);
    const cp = cs.find(x => x.active && x.code === clean(b.code, 30).toUpperCase());
    if (!cp || (cp.maxUses && (cp.uses || 0) >= cp.maxUses)) return json({ error: 'Cupom inválido ou esgotado' }, 404);
    return json({ code: cp.code, percent: cp.percent });
  }
  if (M === 'POST' && p === '/api/orders') {
    if (!rateLimit('order:' + ipAddr, 8, 10 * 60e3)) return json({ error: 'Aguarde alguns minutos para gerar outro pedido.' }, 429);
    if (c.S.storeOpen === false) return json({ error: 'A loja está fechada no momento.' }, 400);
    const b = await body(req);
    const gameId = clean(b.gameId, 60), email = clean(b.email, 120);
    const numericId = !['qbcore', 'esx', 'custom'].includes(c.S.framework);
    if (numericId ? !/^\d{1,10}$/.test(gameId) : !/^[\w:.\-]{2,60}$/.test(gameId)) return json({ error: numericId ? 'Informe seu ID (passaporte) da cidade, só números.' : 'Informe o código que aparece com /meuid dentro da cidade.' }, 400);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'E-mail inválido.' }, 400);
    if (!b.accept) return json({ error: 'Você precisa aceitar os termos da loja.' }, 400);
    const sold = await st.get('sold', {}), items = [];
    for (const it of (Array.isArray(b.items) ? b.items : []).slice(0, 20)) {
      const pk = c.packages.find(x => x.id === it.id && x.active !== false);
      const qty = Math.max(1, Math.min(10, parseInt(it.qty) || 1));
      if (!pk) return json({ error: 'Pacote indisponível.' }, 400);
      if (pk.available === false) return json({ error: `Produto indisponível: ${pk.name}` }, 400);
      if (!(pk.actions || []).length) return json({ error: `${pk.name} ainda não tem entrega configurada. Avise a staff.` }, 400);
      if (pk.stock != null && pk.stock !== '' && Number(pk.stock) - (sold[pk.id] || 0) < qty) return json({ error: `Sem estoque: ${pk.name}` }, 400);
      items.push({ id: pk.id, name: pk.name, price: money(pk.price), qty });
    }
    if (!items.length) return json({ error: 'Carrinho vazio.' }, 400);
    const subtotal = money(items.reduce((s, i) => s + i.price * i.qty, 0));
    let discount = 0, coupon = null;
    if (b.coupon) {
      const cs = await st.get('coupons', []), cp = cs.find(x => x.active && x.code === clean(b.coupon, 30).toUpperCase());
      if (cp && !(cp.maxUses && (cp.uses || 0) >= cp.maxUses)) { coupon = cp.code; discount = money(subtotal * cp.percent / 100); }
    }
    const o = {
      id: crypto.randomUUID(), code: 'C2-' + hex(3).toUpperCase(), createdAt: Date.now(), status: 'pending', gameId, email,
      name: clean(b.name, 60), discord: clean(b.discord, 60), items, subtotal, discount, coupon, total: money(Math.max(1, subtotal - discount)),
      history: [{ at: Date.now(), msg: 'Pedido criado' }],
    };
    const methods = payMethods(c), method = methods.includes(b.method) ? b.method : methods[0];
    try {
      if (method === 'pix') { Object.assign(o, await mpCreatePix(c, o, origin)); o.payMode = 'pix'; }
      else if (method === 'checkout') {
        const ret = /^https?:\/\/[\w.-]+(:\d+)?(\/[\w./-]*)?$/.test(String(b.returnUrl || '')) ? String(b.returnUrl).replace(/[#?].*$/, '') : c.S.siteUrl;
        Object.assign(o, await mpCreateCheckout(c, o, origin, ret.replace(/\/?$/, '/') + '#/pedido/' + o.code)); o.payMode = 'checkout';
      } else o.payMode = 'manual';
    } catch (e) { return json({ error: 'Não foi possível abrir o pagamento agora: ' + e.message }, 502); }
    await st.saveOrder(o);
    return json(orderView(c, o), 201);
  }
  let m;
  if (M === 'GET' && (m = /^\/api\/orders\/([\w-]+)$/.exec(p))) {
    const o = await st.order(m[1]);
    if (!o) return json({ error: 'Pedido não encontrado' }, 404);
    if (o.status === 'pending' && (!o._chk || Date.now() - o._chk > 8000)) { o._chk = Date.now(); await mpCheck(c, o).catch(() => {}); await st.saveOrder(o); }
    return json(orderView(c, o));
  }
  if (p === '/api/webhooks/mercadopago') {
    const b = M === 'POST' ? await body(req) : {};
    const pid = String(b?.data?.id || url.searchParams.get('data.id') || url.searchParams.get('id') || '');
    let o = pid ? await st.orderByPayment(pid) : null;
    if (!o && /^\d+$/.test(pid) && c.token) {
      const r = await fetch(MP + '/v1/payments/' + pid, { headers: { Authorization: 'Bearer ' + c.token } }).catch(() => null);
      const pay = r?.ok ? await r.json() : null;
      if (pay?.external_reference) { o = await st.order(pay.external_reference); if (o && (!o.paymentId || pay.status === 'approved')) o.paymentId = pid; }
    }
    if (o) await mpCheck(c, o).catch(() => {}); // sempre confirma direto na API do Mercado Pago
    return json({ ok: true });
  }

  /* -------- FiveM (resource cohab2_loja) */
  if (p.startsWith('/api/fivem/')) {
    if (!safeEq(req.headers.get('X-Api-Key'), c.priv.fivemApiKey)) return json({ error: 'chave inválida' }, 401);
    if (M === 'POST' && p === '/api/fivem/heartbeat') {
      const b = await body(req);
      await st.put('heartbeat', { at: Date.now(), players: Number(b.players) || 0, maxPlayers: Number(b.maxPlayers) || 0, resource: clean(b.version, 20), base: clean(b.base, 20) });
      return json({ ok: true });
    }
    if (M === 'GET' && p === '/api/fivem/pending') {
      const list = (await c.st.paidQueue()).filter(o => o.delivery && ['queued', 'waiting'].includes(o.delivery.status)).slice(0, 25).map(o => ({
        orderId: o.id, code: o.code, gameId: o.gameId, nonce: o.delivery.nonce || 'x',
        actions: orderActions(c, o).map(a => ({ ...a, label: actionLabel(c, a) })),
        title: orderTitle(o), test: o.payMode === 'teste', color: TIER_HEX[orderTier(c, o)] || '#ffae2b',
      }));
      return json({ deliveries: list, framework: c.S.framework || '', announce: c.S.announceInGame !== false, city: c.S.serverName || 'COHAB 2', nui: nuiOf(c) });
    }
    if (M === 'POST' && p === '/api/fivem/nui') {
      const b = await body(req), l = nuiClean(b.layout);
      if (!l) return json({ error: 'layout inválido' }, 400);
      l.at = Date.now(); c.priv.nui = l; await st.put('settings', c.priv);
      await st.audit(clean(b.by, 40) || 'Jogo', 'Ajustou a tela de entrega pelo jogo');
      return json({ ok: true, nui: l });
    }
    if (M === 'POST' && p === '/api/fivem/ack') {
      const b = await body(req), o = await st.order(String(b.orderId || ''));
      if (!o || !o.delivery) return json({ error: 'pedido não encontrado' }, 404);
      o.delivery.attempts = (o.delivery.attempts || 0) + 1;
      if (b.status === 'delivered') {
        const first = o.delivery.status !== 'delivered';
        o.delivery.status = 'delivered'; o.delivery.at = Date.now(); o.status = 'delivered';
        if (b.player) o.delivery.player = clean(b.player, 60);
        o.history.push({ at: Date.now(), msg: 'Entregue na conta ID ' + o.gameId + (o.delivery.player ? ' (' + o.delivery.player + ')' : '') });
        const hook = c.priv.deliveryWebhook || c.priv.discordWebhook;
        if (first && hook && c.S.notifyDiscord !== false) ctx.waitUntil(postWebhook(hook, deliveryEmbed(c, o), st, 'entrega ' + o.code).catch(e => console.log('discord', e.message)));
      } else if (b.status === 'waiting') {
        if (o.delivery.status !== 'waiting') o.history.push({ at: Date.now(), msg: 'Aguardando o jogador entrar na cidade' });
        o.delivery.status = 'waiting';
      } else {
        o.delivery.status = 'error'; o.delivery.error = clean(b.message, 300);
        o.history.push({ at: Date.now(), msg: 'Falha na entrega: ' + o.delivery.error });
      }
      await st.saveOrder(o); return json({ ok: true });
    }
    return json({ error: 'rota fivem inválida' }, 404);
  }

  /* -------- painel (sempre com token no cabeçalho Authorization) */
  let users = await st.get('users', []);
  if (!users.length) {
    if (!env.ADMIN_PASSWORD) return json({ error: 'Defina o segredo ADMIN_PASSWORD na Cloudflare para criar o dono.' }, 503);
    users = [{ user: (env.ADMIN_USER || 'admin').toLowerCase(), name: 'Dono', role: 'owner', hash: await hashPass(env.ADMIN_PASSWORD), createdAt: Date.now() }];
    await st.put('users', users);
  }
  if (M === 'POST' && p === '/api/admin/login') {
    if (!rateLimit('login:' + ipAddr, 10, 15 * 60e3)) return json({ error: 'Muitas tentativas. Aguarde 15 minutos.' }, 429);
    const b = await body(req), u = users.find(x => x.user === clean(b.user, 40).toLowerCase());
    if (!u || !(await checkPass(String(b.pass || ''), u.hash))) return json({ error: 'Usuário ou senha incorretos' }, 401);
    const t = hex(32);
    await st.db.prepare('INSERT INTO sessions (token, user, exp) VALUES (?, ?, ?)').bind(t, u.user, Date.now() + 12 * 3600e3).run();
    await st.db.prepare('DELETE FROM sessions WHERE exp < ?').bind(Date.now()).run();
    await st.audit(u.name || u.user, 'Login no painel');
    return json({ ok: true, token: t, me: { user: u.user, name: u.name, role: u.role } });
  }
  if (!p.startsWith('/api/admin/')) return json({ error: 'rota inválida' }, 404);
  const tk = /^Bearer\s+([a-f0-9]{64})$/.exec(req.headers.get('Authorization') || '')?.[1];
  const sess = tk && await st.db.prepare('SELECT user, exp FROM sessions WHERE token = ?').bind(tk).first();
  if (!sess || sess.exp < Date.now()) return json({ error: 'Sessão expirada' }, 401);
  const me = users.find(u => u.user === sess.user);
  if (!me) return json({ error: 'Usuário removido' }, 401);
  const who = me.name || me.user, can = perm => (ROLE_PERMS[me.role] || ROLE_PERMS.staff).includes(perm);
  const guard = GUARDS.find(([re]) => re.test(M + ' ' + p));
  if (guard && !can(guard[1])) return json({ error: ['finance', 'team', 'backup'].includes(guard[1]) ? 'Só o dono da cidade pode mexer nisso.' : 'Seu perfil não tem permissão para isso.' }, 403);

  if (p === '/api/admin/logout') { await st.db.prepare('DELETE FROM sessions WHERE token = ?').bind(tk).run(); return json({ ok: true }); }
  if (M === 'GET' && p === '/api/admin/data') {
    const moneyOk = can('orders');
    const orders = (await st.orders(500)).map(({ qrBase64, qr, ...o }) => moneyOk ? o : { ...o, total: undefined, subtotal: undefined, discount: undefined, items: o.items.map(({ price, ...i }) => i) });
    const s = { mpConfigured: !!c.token, workerUrl: origin, siteUrl: c.S.siteUrl };
    if (can('fivem')) s.fivemApiKey = c.priv.fivemApiKey;
    s.nui = nuiOf(c);
    if (can('settings')) { s.discordWebhook = c.priv.discordWebhook || ''; s.deliveryWebhook = c.priv.deliveryWebhook || ''; s.lastNotify = await st.get('lastNotify', null); }
    return json({
      me: { user: me.user, name: me.name, role: me.role }, perms: ROLE_PERMS[me.role] || ROLE_PERMS.staff, settings: s,
      orders, coupons: can('store') ? await st.get('coupons', []) : [],
      users: users.map(u => ({ user: u.user, name: u.name, role: u.role, at: u.createdAt })),
      log: (await st.get('log', [])).slice(0, 80), status: await status(st),
    });
  }
  if (M === 'PUT' && p === '/api/admin/settings') {
    const b = await body(req);
    for (const k of ['discordWebhook', 'deliveryWebhook']) {
      if (!(k in b)) continue;
      const v = String(b[k] || '').trim();
      if (/^https:\/\//.test(v)) c.priv[k] = v;
      else if (b.clear?.includes?.(k)) c.priv[k] = '';
    }
    if (b.nui) { const l = nuiClean(b.nui); if (l) { l.at = Date.now(); c.priv.nui = l; } }
    if (b.regenFivemKey) c.priv.fivemApiKey = hex(24);
    await st.put('settings', c.priv); await st.audit(who, 'Alterou configurações do servidor');
    return json({ ok: true, fivemApiKey: c.priv.fivemApiKey });
  }
  if (M === 'PUT' && p === '/api/admin/store') {
    const b = await body(req);
    if (Array.isArray(b.coupons)) await st.put('coupons', b.coupons.slice(0, 200).map(x => ({ code: clean(x.code, 30).toUpperCase(), percent: Math.max(1, Math.min(90, Number(x.percent) || 0)), maxUses: Number(x.maxUses) || 0, uses: Number(x.uses) || 0, active: !!x.active })).filter(x => x.code));
    await st.audit(who, 'Atualizou os cupons'); return json({ ok: true });
  }
  if (M === 'POST' && (m = /^\/api\/admin\/orders\/([\w-]+)\/notify$/.exec(p))) {
    const o = await st.order(m[1]);
    if (!o) return json({ error: 'Pedido não encontrado' }, 404);
    const hook = c.priv.discordWebhook || c.priv.deliveryWebhook;
    if (!hook) return json({ error: 'Nenhum webhook do Discord gravado no servidor da loja. Cole em Configurações e salve com a loja conectada.' }, 400);
    if (!['paid', 'delivered'].includes(o.status)) return json({ error: 'Esse pedido ainda não foi pago.' }, 400);
    try { await postWebhook(hook, o.status === 'delivered' ? deliveryEmbed(c, o) : paidEmbed(c, o), st, 'reenvio ' + o.code); } catch (e) { return json({ error: e.message }, 400); }
    await st.audit(who, `Reenviou o aviso do pedido ${o.code} no Discord`);
    return json({ ok: true });
  }
  if (M === 'POST' && (m = /^\/api\/admin\/orders\/([\w-]+)\/(approve|redeliver|cancel|delivered)$/.exec(p))) {
    const o = await st.order(m[1]);
    if (!o) return json({ error: 'Pedido não encontrado' }, 404);
    const act = m[2];
    if (act === 'approve' && o.status === 'pending') await markPaid(c, o, 'manual por ' + who);
    if (act === 'redeliver' && ['paid', 'delivered'].includes(o.status)) { o.status = 'paid'; o.delivery = { status: 'queued', attempts: 0, nonce: hex(4) }; o.history.push({ at: Date.now(), msg: 'Reenvio solicitado por ' + who }); }
    if (act === 'cancel' && o.status !== 'delivered') { o.status = 'cancelled'; o.history.push({ at: Date.now(), msg: 'Cancelado por ' + who }); }
    if (act === 'delivered') { o.status = 'delivered'; o.delivery = { ...(o.delivery || {}), status: 'delivered', at: Date.now() }; o.history.push({ at: Date.now(), msg: 'Marcado como entregue por ' + who }); }
    await st.saveOrder(o); await st.audit(who, `Pedido ${o.code}: ${act}`); return json({ ok: true });
  }
  if (M === 'POST' && p === '/api/admin/test-order') {
    const b = await body(req), gameId = clean(b.gameId, 60);
    if (!/^[\w:.\-]{1,60}$/.test(gameId)) return json({ error: 'Informe o ID / código do jogador (veja com /meuid).' }, 400);
    const TYPES = ['money', 'item', 'vehicle', 'group', 'command'];
    const raw = Array.isArray(b.actions) ? b.actions.slice(0, 10).filter(x => x && TYPES.includes(x.type)).map(x => ({ type: x.type, value: x.type === 'money' ? Number(x.value) || 0 : clean(x.value, 200), amount: Number(x.amount) || 1, days: Number(x.days) || 0 })) : null;
    const pk = raw ? { id: 'teste-item', name: 'Teste: ' + clean(b.label || raw[0]?.value, 60), actions: raw } : c.packages.find(x => x.id === b.packageId);
    if (!pk) return json({ error: 'Pacote não encontrado.' }, 400);
    if (!(pk.actions || []).length) return json({ error: 'Esse pacote não tem nenhuma entrega configurada.' }, 400);
    const o = { id: crypto.randomUUID(), code: 'TESTE-' + hex(2).toUpperCase(), createdAt: Date.now(), status: 'pending', gameId, email: 'teste@staff', name: 'Teste da staff', discord: '',
      items: [{ id: pk.id, name: pk.name, price: 0, qty: 1 }], subtotal: 0, discount: 0, coupon: null, total: 0, payMode: 'teste', ...(raw ? { testActions: raw } : {}),
      history: [{ at: Date.now(), msg: 'Entrega de teste criada por ' + who }] };
    o.status = 'paid'; o.paidAt = Date.now(); o.delivery = { status: 'queued', attempts: 0, nonce: hex(4) };
    await st.saveOrder(o); await st.audit(who, `Entrega de teste ${o.code} para o ID ${gameId}`);
    return json({ ok: true, code: o.code, id: o.id });
  }
  if (M === 'POST' && p === '/api/admin/test-notify') {
    const b = await body(req), S = { ...c.S, ...(b.settings || {}) };
    const hook = S.deliveryWebhook || S.discordWebhook || c.priv.deliveryWebhook || c.priv.discordWebhook;
    if (!hook) return json({ error: 'Cole o webhook do Discord antes de testar.' }, 400);
    const pk = c.packages.find(x => (x.actions || []).length) || { id: 'x', name: 'Pacote de exemplo', actions: [{ type: 'money', value: 1000 }] };
    const fake = { code: 'TESTE-0000', gameId: '1', name: who, payMode: 'teste', total: pk.price || 0, items: [{ id: pk.id, name: pk.name, qty: 1, price: pk.price || 0 }], delivery: { player: 'Jogador Exemplo' } };
    try { await postWebhook(hook, b.kind === 'paid' ? paidEmbed(c, { ...fake, payMode: 'pix', name: 'Jogador Exemplo' }) : deliveryEmbed(c, fake, S), st, 'teste'); } catch (e) { return json({ error: e.message }, 400); }
    return json({ ok: true });
  }
  if (M === 'GET' && p === '/api/admin/finance') {
    const t = c.token;
    return json({
      mpConfigured: !!t, mpHint: t ? '••••' + t.slice(-6) : '', mpMode: t.startsWith('TEST-') ? 'teste' : t ? 'produção' : '', fromSecret: !!env.MP_ACCESS_TOKEN,
      payPix: c.priv.payPix !== false, payCheckout: c.priv.payCheckout !== false,
      manualPixKey: c.priv.manualPixKey || '', manualPixInstructions: c.priv.manualPixInstructions || '', siteUrl: c.S.siteUrl,
      webhookUrl: origin + '/api/webhooks/mercadopago', methods: payMethods(c),
    });
  }
  if (M === 'POST' && p === '/api/admin/finance/test') {
    const b = await body(req), t = String(b.token || c.token || '').trim();
    if (!t) return json({ error: 'Cole o Access Token do Mercado Pago.' }, 400);
    try {
      const r = await fetch(MP + '/users/me', { headers: { Authorization: 'Bearer ' + t } });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return json({ error: r.status === 401 ? 'Token recusado pelo Mercado Pago. Copie de novo o Access Token de produção.' : (j.message || 'Mercado Pago respondeu com erro ' + r.status) }, 400);
      return json({ ok: true, account: { id: j.id, nickname: j.nickname, email: j.email, name: [j.first_name, j.last_name].filter(Boolean).join(' '), site: j.site_id }, mode: t.startsWith('TEST-') ? 'teste' : 'produção' });
    } catch (e) { return json({ error: 'Não consegui falar com o Mercado Pago: ' + e.message }, 502); }
  }
  if (M === 'PUT' && p === '/api/admin/finance') {
    const b = await body(req);
    if (b.mpAccessToken === null) c.priv.mpAccessToken = '';
    else if (b.mpAccessToken) {
      const t = String(b.mpAccessToken).trim();
      if (!/^(APP_USR|TEST)-[\w-]{20,}$/.test(t)) return json({ error: 'Esse não parece um Access Token do Mercado Pago (começa com APP_USR- ou TEST-).' }, 400);
      c.priv.mpAccessToken = t;
    }
    for (const k of ['payPix', 'payCheckout']) if (k in b) c.priv[k] = !!b[k];
    if ('manualPixKey' in b) c.priv.manualPixKey = clean(b.manualPixKey, 140);
    if ('manualPixInstructions' in b) c.priv.manualPixInstructions = clean(b.manualPixInstructions, 300);
    if ('siteUrl' in b) c.priv.siteUrl = /^https?:\/\/\S+$/.test(String(b.siteUrl || '').trim()) ? String(b.siteUrl).trim() : '';
    await st.put('settings', c.priv);
    await st.audit(who, b.mpAccessToken === null ? 'Desconectou o Mercado Pago' : b.mpAccessToken ? 'Conectou o Mercado Pago' : 'Alterou as formas de pagamento');
    return json({ ok: true });
  }
  if (M === 'POST' && p === '/api/admin/users') {
    const b = await body(req);
    if (b.remove) {
      const u = users.find(x => x.user === b.remove);
      if (!u || u.role === 'owner') return json({ error: 'O dono não pode ser removido.' }, 400);
      users = users.filter(x => x !== u);
      await st.db.prepare('DELETE FROM sessions WHERE user = ?').bind(u.user).run();
      await st.audit(who, `Removeu o perfil ${u.user}`);
    } else {
      const user = clean(b.user, 40).toLowerCase().replace(/[^\w.-]/g, ''), role = ['admin', 'staff'].includes(b.role) ? b.role : 'staff';
      const ex = users.find(u => u.user === user);
      if (!user) return json({ error: 'Informe o usuário.' }, 400);
      if (!ex && String(b.pass || '').length < 6) return json({ error: 'Senha com pelo menos 6 caracteres.' }, 400);
      if (ex && ex.role === 'owner' && ex.user !== me.user) return json({ error: 'Não dá pra alterar o dono.' }, 400);
      if (ex) {
        if (b.pass) { if (String(b.pass).length < 6) return json({ error: 'Senha com pelo menos 6 caracteres.' }, 400); ex.hash = await hashPass(b.pass); if (ex.user !== me.user) await st.db.prepare('DELETE FROM sessions WHERE user = ?').bind(ex.user).run(); }
        if (b.name) ex.name = clean(b.name, 60);
        if (ex.role !== 'owner') ex.role = role;
        await st.audit(who, `Editou o perfil ${user} (${ROLE_NAME[ex.role]})`);
      } else {
        users.push({ user, name: clean(b.name, 60) || user, role, hash: await hashPass(b.pass), createdAt: Date.now() });
        await st.audit(who, `Criou o perfil ${user} (${ROLE_NAME[role]})`);
      }
    }
    await st.put('users', users); return json({ ok: true });
  }
  if (M === 'POST' && p === '/api/admin/password') {
    const b = await body(req);
    if (!(await checkPass(String(b.current || ''), me.hash))) return json({ error: 'Senha atual incorreta' }, 400);
    if (String(b.next || '').length < 6) return json({ error: 'Nova senha precisa de 6+ caracteres' }, 400);
    me.hash = await hashPass(b.next); await st.put('users', users); await st.audit(who, 'Trocou a própria senha');
    return json({ ok: true });
  }
  if (M === 'GET' && p === '/api/admin/export') {
    return json({ exportedAt: Date.now(), settings: c.priv, coupons: await st.get('coupons', []), orders: await st.orders(100000), log: await st.get('log', []) }, 200, { 'Content-Disposition': 'attachment; filename="cohab2-loja-backup.json"' });
  }
  return json({ error: 'rota admin inválida' }, 404);
}
async function status(st) {
  const hb = await st.get('heartbeat', null), online = hb && Date.now() - hb.at < 120e3;
  return { online: !!online, players: online ? hb.players : 0, maxPlayers: online ? hb.maxPlayers : (hb?.maxPlayers || 0), lastSeen: hb?.at || null, base: online ? hb.base : '' };
}

export default {
  async fetch(req, env, ctx) {
    try { return await handle(req, env, ctx); }
    catch (e) { console.log('erro', e.stack || e.message); return json({ error: 'Erro interno: ' + e.message }, 500); }
  },
};

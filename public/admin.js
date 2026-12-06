/* COHAB 2 · Central da Staff (funciona com o servidor Node ou direto no GitHub Pages) */
(() => {
'use strict';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BRL = n => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dt = ts => ts ? new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';
const uid = p => p + Math.random().toString(36).slice(2, 8);
const clone = o => JSON.parse(JSON.stringify(o));
const COLORS = ['#0455A1', '#00A88E', '#EE372F', '#FFD400', '#9B3894', '#CA016B', '#9E9E93', '#049FC3', '#F68368', '#27d17f'];
const BASES = { '': 'Escolha a base...', creative: 'Creative', vrpex: 'vRPex (vRP clássico)', qbcore: 'QBCore', esx: 'ESX', custom: 'Personalizada (outra base)' };
const BASE_HELP = {
  creative: 'O jogador informa o passaporte. VIP usa vRP.SetPermission, dinheiro vai pro banco, carro pra tabela vehicles.',
  vrpex: 'O jogador informa o passaporte (user_id). VIP usa addUserGroup, carro pra vrp_user_vehicles.',
  qbcore: 'O jogador informa o citizenid (aparece com /meuid). VIP usa permissão do QBCore, carro pra player_vehicles.',
  esx: 'O jogador informa o identifier (aparece com /meuid). Para VIP use a entrega do tipo Comando.',
  custom: 'Preencha as funções em Config.Custom no config.lua do resource.',
};
const SEVS = { auto: 'Automática (pelas punições)', info: 'Orientação', leve: 'Advertência', media: 'Suspensão', ban: 'Banimento' };
const SEVC = { info: '#2f6bff', leve: '#ffae2b', media: '#ff7a1a', ban: '#ff2a2a' };
const NAV = [
  ['Painel', [['dash', 'city', 'Visão geral']]],
  ['Conteúdo do site', [['rules', 'book', 'Regras'], ['pages', 'list', 'Páginas do site'], ['look', 'star', 'Aparência'], ['settings', 'compass', 'Configurações']]],
  ['Loja', [['store', 'store', 'Loja e pacotes'], ['orders', 'wallet', 'Pedidos'], ['sales', 'money', 'Vendas'], ['vips', 'crown', 'VIPs'], ['finance', 'pix', 'Financeiro']]],
  ['Servidor FiveM', [['fivem', 'bolt', 'Integração FiveM'], ['catalog', 'bag', 'Itens do jogo']]],
  ['Sistema', [['history', 'repeat', 'Versões'], ['team', 'users', 'Equipe e backup']]],
];
const SUBS = {
  dash: 'Resumo da cidade, da loja e do que falta para tudo funcionar.',
  rules: 'Edite seções, grupos e regras. Nada vai pro ar até você publicar.',
  pages: 'Avisos, eventos, facções, streamers, galeria e o passo a passo de como entrar.',
  look: 'Tema do site, cartões, fontes e a tela de entrega no jogo (tamanho, posição e estilo), com prévia ao vivo.',
  settings: 'Nome, logo, links, loja, pagamento e notificações de entrega.',
  store: 'Pacotes, categorias e cupons da loja.',
  orders: 'Pedidos do site, pagamentos e situação de cada entrega no jogo.',
  sales: 'Faturamento por mês, por dia, por pacote e por cupom.',
  finance: 'Mercado Pago, formas de pagamento e Pix. Só o dono da cidade vê e mexe aqui.',
  vips: 'Quem tem VIP com prazo, quem está vencendo e quem já venceu.',
  fivem: 'Conexão com o servidor, base, chave da API e entrega de teste.',
  catalog: 'Os nomes técnicos que o servidor entrega e o que cada pacote entrega de verdade.',
  history: 'Cada publicação vira uma versão. Volte para qualquer uma com um clique.',
  team: 'Perfis de administrador e staff, o que cada um pode fazer, sua senha e backup.',
};
const ROLE_NAME = { owner: 'Dono', admin: 'Administrador', staff: 'Staff' };
const ROLE_DESC = {
  owner: 'Tudo, inclusive Financeiro (Mercado Pago), vendas, equipe e backup.',
  admin: 'Regras, páginas, loja, pedidos, VIPs, FiveM, itens do jogo e configurações. Sem financeiro e sem equipe.',
  staff: 'Só regras e páginas do site. Vê os pedidos sem valores.',
};
const TAB_PERM = { sales: 'finance', finance: 'finance', store: 'store', catalog: 'catalog', fivem: 'fivem', settings: 'settings', look: 'settings', history: 'restore', vips: 'orders' };
const can = perm => MODE === 'github' || (D?.perms || []).includes(perm);
const groupOf = t => (NAV.find(([, l]) => l.some(x => x[0] === t)) || [''])[0];
function buildNav() {
  $('#sideNav').innerHTML = NAV.map(([g, l]) => `<div class="nav-g">${g}</div>` + l.map(([k, ic, n]) => `<a data-t="${k}"><i>${window.C2I.svg(ic)}</i>${n}${k === 'orders' ? '<em id="pendBadge"></em>' : ''}<kbd></kbd></a>`).join('')).join('');
}
function navKeys() { const vis = $$('#sideNav a').filter(a => a.style.display !== 'none'); vis.forEach((a, i) => { const k = $('kbd', a); if (k) k.textContent = i < 9 ? 'Alt ' + (i + 1) : ''; }); return vis; }
const ACTIONS = {
  money: { label: 'Dinheiro (banco)', v: 'Valor in-game', extra: null },
  item: { label: 'Item no inventário', v: 'Nome do item (spawn)', extra: 'Quantidade' },
  vehicle: { label: 'Veículo na garagem', v: 'Modelo (spawn)', extra: null },
  group: { label: 'Grupo / VIP', v: 'Nome do grupo', extra: 'Dias (0 = permanente)' },
  command: { label: 'Comando no console', v: 'Ex.: addvip {id} ouro', extra: null },
};

let D = null, tab = 'dash', draft = null, dirty = false;
let MODE = 'server';
const GH = { token: '', repo: 'EmersonAraujodeFreitas/cohab2', branch: 'main', file: 'public/site.json', sha: null, site: null, user: 'Staff' };
const b64e = str => { const by = new TextEncoder().encode(str); let bin = ''; for (let i = 0; i < by.length; i += 8192) bin += String.fromCharCode(...by.subarray(i, i + 8192)); return btoa(bin); };
const b64d = b => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\s/g, '')), c => c.charCodeAt(0)));
async function gh(path, opt = {}) {
  const r = await fetch('https://api.github.com' + path, { ...opt, headers: { Authorization: 'Bearer ' + GH.token, Accept: 'application/vnd.github+json', ...(opt.body ? { 'Content-Type': 'application/json' } : {}) } });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) throw new Error('Token inválido ou expirado. Gere um novo token.');
  if (r.status === 403 || r.status === 404) throw new Error('O token não tem acesso de escrita a ' + GH.repo + '. Confira "Contents: Read and write" no repositório certo.');
  if (r.status === 409) throw new Error('Alguém salvou antes de você. Recarregue a página e repita a alteração.');
  if (!r.ok) throw new Error(j.message || 'Erro no GitHub');
  return j;
}
async function ghLoad() {
  const f = await gh(`/repos/${GH.repo}/contents/${GH.file}?ref=${GH.branch}&t=${Date.now()}`);
  GH.sha = f.sha; GH.site = JSON.parse(b64d(f.content));
  try { const u = await gh('/user'); GH.user = u.name || u.login || 'Staff'; } catch { GH.user = 'Staff'; }
}
async function ghSave(msg) {
  const r = await gh(`/repos/${GH.repo}/contents/${GH.file}`, { method: 'PUT', body: JSON.stringify({ message: msg + ' (painel)', content: b64e(JSON.stringify(GH.site, null, 1)), sha: GH.sha, branch: GH.branch }) });
  GH.sha = r.content.sha;
}
async function ghStatus(code) {
  code = (code || '').replace(/^.*cfx\.re\/join\//, '').replace(/\/.*$/, '').trim();
  if (!code) return { online: false, players: 0, maxPlayers: 0 };
  for (const base of ['https://frontend.cfx-services.net/api/servers/single/', 'https://servers-frontend.fivem.net/api/servers/single/']) {
    try {
      const r = await fetch(base + encodeURIComponent(code));
      if (r.status === 404) return { online: false, players: 0, maxPlayers: 0, error: 'Código não encontrado na lista do FiveM. Confira o código e se o servidor está ligado.' };
      if (!r.ok) continue;
      const d = (await r.json()).Data || {};
      return { online: true, players: d.clients ?? 0, maxPlayers: d.sv_maxclients ?? d.svMaxclients ?? 0, name: (d.hostname || '').replace(/\^\d/g, '') };
    } catch {}
  }
  return { online: false, players: 0, maxPlayers: 0, error: 'A Cfx.re não respondeu a consulta pelo navegador (pode ser bloqueio da própria API). Pode salvar mesmo assim: o botão "Entrar na cidade" vai funcionar com esse código.' };
}
async function ghApi(url, method, body) {
  const S = () => GH.site.settings;
  if (url === '/api/admin/data') {
    await ghLoad();
    const st = await ghStatus(S().fivemCode || (S().connectUrl || '').match(/cfx\.re\/join\/(\w+)/)?.[1]);
    return { me: { user: GH.user, name: GH.user, role: 'owner' }, settings: { ...S(), mpConfigured: false }, sections: GH.site.sections, packages: GH.site.packages, categories: GH.site.categories || [], content: GH.site.content || {}, catalog: GH.site.catalog || {}, history: [], coupons: [], orders: [], users: [], log: [], status: { ...st, lastSeen: null } };
  }
  if (url === '/api/admin/content') { GH.site.content ||= {}; GH.site.content[body.key] = body.items; await ghSave('Página: ' + (PAGES[body.key]?.name || body.key)); return { ok: true }; }
  if (url === '/api/admin/sections') { GH.site.content ||= {}; if (body.changeEntry?.changes?.length) { GH.site.content.changelog = [{ at: Date.now(), by: GH.user, note: body.note || '', changes: body.changeEntry.changes }].concat(GH.site.content.changelog || []).slice(0, 60); } GH.site.sections = body.sections; S().rulesUpdatedAt = Date.now(); S().rulesUpdatedBy = GH.user + (body.note ? ' · ' + body.note : ''); await ghSave('Regras: ' + (body.note || 'atualização')); return { ok: true }; }
  if (url === '/api/admin/catalog') { GH.site.catalog = body; await ghSave('Itens do jogo (entregas)'); return { ok: true }; }
  if (url === '/api/admin/store') { if (body.packages) GH.site.packages = body.packages; if (body.categories) GH.site.categories = body.categories; await ghSave('Loja atualizada'); return { ok: true }; }
  if (url === '/api/admin/settings') {
    const keys = ['serverName', 'tagline', 'subtitle', 'discordUrl', 'connectUrl', 'instagramUrl', 'tiktokUrl', 'youtubeUrl', 'announcement', 'accent', 'logo', 'emblem', 'storeOpen', 'storeNotice', 'footer', 'footerUrl', 'heroImage', 'heroStats', 'fivemCode', 'storeUrl', 'framework', 'notifyDiscord', 'announceInGame', 'discordShowPlayer', 'discordShowValue', 'deliveryTitle', 'deliveryMessage', 'notifyPaid', 'apiUrl', 'vehicleImageUrl', 'itemImageUrl', 'look', 'nui'];
    for (const k of keys) if (k in body) S()[k] = body[k];
    await ghSave('Configurações do site'); return { ok: true };
  }
  if (url === '/api/admin/upload') {
    const m = /^data:image\/(png|jpe?g|gif|webp);base64,(.+)$/.exec(body.data || '');
    if (!m) throw new Error('Envie uma imagem PNG, JPG, GIF ou WEBP');
    if (m[2].length > 1.3e6) throw new Error('Imagem muito grande. Use uma de até 1 MB.');
    const name = Date.now().toString(36) + '.' + m[1].replace('jpeg', 'jpg');
    await gh(`/repos/${GH.repo}/contents/public/uploads/${name}`, { method: 'PUT', body: JSON.stringify({ message: 'Imagem enviada pelo painel', content: m[2], branch: GH.branch }) });
    return { url: 'uploads/' + name };
  }
  if (url === '/api/admin/logout') { localStorage.removeItem('c2_gh'); sessionStorage.removeItem('c2_gh'); return { ok: true }; }
  throw new Error('Essa função precisa do servidor do site.');
}

const REMOTE_RE = /^\/api\/admin\/(orders\/|test-order|test-notify|finance|users|password|export)/;
async function api(url, method = 'GET', body) {
  if (MODE === 'github' && remote() && REMOTE_RE.test(url)) return rapi(url, method, body);
  if (MODE === 'github' && remote() && url === '/api/admin/settings' && body?.nui) await rapi(url, 'PUT', { nui: body.nui }).catch(e => toast('Tela do jogo não foi para o servidor da loja: ' + e.message, 1));
  if (MODE === 'github' && remote() && url === '/api/admin/settings' && body && ('regenFivemKey' in body || 'deliveryWebhook' in body)) {
    const { regenFivemKey, deliveryWebhook, discordWebhook, ...rest } = body;
    const { clear, ...rest2 } = rest;
    const r = await rapi(url, 'PUT', { ...(regenFivemKey ? { regenFivemKey } : {}), ...('deliveryWebhook' in body ? { deliveryWebhook, discordWebhook: discordWebhook ?? D.remote?.discordWebhook ?? '', clear } : {}) });
    if (Object.keys(rest2).length) await ghApi(url, method, rest2);
    return r;
  }
  if (MODE === 'github' && remote() && url === '/api/admin/store' && Array.isArray(body?.coupons)) await rapi(url, 'PUT', { coupons: body.coupons });
  if (MODE === 'github') return ghApi(url, method, body);
  const r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && !url.endsWith('/login')) { showLogin(); throw new Error('Sessão expirada'); }
  if (!r.ok) throw new Error(j.error || 'Erro');
  return j;
}
function toast(t, bad) {
  const box = $('#toasts'); while (box.children.length > 3) box.firstChild.remove();
  const el = document.createElement('div'); el.className = 'toast' + (bad === 1 || bad === true ? ' bad' : bad === 'info' ? ' info' : '');
  el.innerHTML = window.C2I.svg(bad === 1 || bad === true ? 'alert' : bad === 'info' ? 'bolt' : 'check') + '<span></span>'; el.lastChild.textContent = t;
  box.append(el); setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, bad ? 5200 : 3400);
}
function showLogin() { $('#shell').hidden = true; $('#login').hidden = false; $('#loginForm').hidden = MODE !== 'server'; $('#ghForm').hidden = MODE !== 'github'; }
async function detectMode() {
  try { const r = await fetch('/api/admin/data', { credentials: 'same-origin' }); if (r.ok || r.status === 401) return 'server'; } catch {}
  return 'github';
}
async function boot() {
  MODE = await detectMode();
  if (MODE === 'github') {
    const saved = JSON.parse(localStorage.getItem('c2_gh') || sessionStorage.getItem('c2_gh') || 'null');
    if (!saved) return showLogin();
    Object.assign(GH, saved);
  }
  try { D = await api('/api/admin/data'); }
  catch (e) { showLogin(); if (MODE === 'github') $('#ghErr').textContent = e.message; return; }
  document.body.classList.toggle('gh', MODE === 'github');
  if (MODE === 'github') {
    for (const t of ['orders', 'sales', 'vips']) $(`[data-t=${t}]`).style.display = 'none';
    $('[data-t=team]').innerHTML = `<i>${window.C2I.svg('copy')}</i>Backup<kbd></kbd>`;
    TITLES.team = 'Equipe e backup';
    $('[data-t=team]').innerHTML = `<i>${window.C2I.svg('users')}</i>Equipe e backup<kbd></kbd>`;
    await syncRemote();
  }
  if (MODE === 'server') {
    for (const [t, perm] of Object.entries(TAB_PERM)) if (!can(perm)) $(`[data-t=${t}]`).style.display = 'none';
    if (!can('team')) { $('[data-t=team]').innerHTML = `<i>${window.C2I.svg('user')}</i>Minha conta<kbd></kbd>`; TITLES.team = 'Minha conta'; }
    if (TAB_PERM[tab] && !can(TAB_PERM[tab])) tab = 'dash';
  }
  admLook();
  $('#login').hidden = true; $('#shell').hidden = false;
  $('#meName').textContent = D.me.name; $('#meAv').textContent = (D.me.name || 'S').trim()[0].toUpperCase();
  $('#meMode').textContent = MODE === 'github' ? 'GitHub Pages' : (ROLE_NAME[D.me.role] || 'Staff') + ' · servidor';
  navKeys(); applyRemoteTabs(); startLive();
  const pend = D.orders.filter(o => o.status === 'pending' || o.delivery?.status === 'error').length;
  $('#pendBadge').textContent = pend || '';
  render();
}
async function reload() { D = await api('/api/admin/data'); await syncRemote(); const p = D.orders.filter(o => o.status === 'pending' || o.delivery?.status === 'error').length; $('#pendBadge').textContent = p || ''; srvPill(); }
function srvPill() {
  const st = D?.status || {}, el = $('#srvPill'); if (!el) return;
  el.className = 'srv-pill' + (st.online ? ' on' : '');
  el.innerHTML = `<i></i>${st.online ? `Cidade online · ${st.players}/${st.maxPlayers || '?'}` : 'Cidade offline'}`;
  el.title = st.online ? 'Servidor respondendo' : (MODE === 'server' ? 'O resource cohab2_loja não está conectado' : 'Sem resposta do FiveM');
}
/* pedidos ao vivo: avisa quando chega pagamento ou entrega */
let liveT = 0, seen = null;
function startLive() {
  srvPill();
  if (!(MODE === 'server' || remote()) || liveT) return;
  seen = new Map(D.orders.map(o => [o.id, o.status]));
  liveT = setInterval(async () => {
    if (document.hidden) return;
    try { if (MODE === 'server') await reload(); else { if (!remote()) return; await syncRemote(); } } catch { return; }
    D.orders.forEach(o => {
      const before = seen.get(o.id);
      if (before === o.status) return;
      if (o.payMode !== 'teste' && o.status === 'paid' && before !== 'paid') ping(`Pagamento aprovado: ${o.code}`, `${o.items.map(i => i.name).join(', ')} · ${BRL(o.total)}`);
      if (o.status === 'delivered' && before && before !== 'delivered') ping(`Entregue no jogo: ${o.code}`, `ID ${o.gameId}${o.delivery?.player ? ' · ' + o.delivery.player : ''}`);
      if (!before && o.status === 'pending') ping(`Novo pedido: ${o.code}`, `${o.items.map(i => i.name).join(', ')} · ${BRL(o.total)}`, true);
      seen.set(o.id, o.status);
    });
    if (tab === 'dash' && !dirty && $('#mod').hidden && $('#cmdk').hidden) dash();
  }, 20000);
}
function ping(title, body, quiet) {
  toast(title + ' · ' + body, 'info');
  if (!quiet && 'Notification' in window && Notification.permission === 'granted' && document.visibilityState !== 'visible') new Notification(title, { body, icon: 'assets/emblema.png' });
}

$('#loginForm').onsubmit = async e => {
  e.preventDefault(); $('#loginErr').textContent = '';
  try { await api('/api/admin/login', 'POST', Object.fromEntries(new FormData(e.target))); boot(); }
  catch (err) { $('#loginErr').textContent = err.message; }
};
$('#logout').onclick = async () => { await api('/api/admin/logout', 'POST').catch(() => {}); location.reload(); };
$('#ghForm').onsubmit = async e => {
  e.preventDefault(); $('#ghErr').textContent = '';
  const f = Object.fromEntries(new FormData(e.target));
  GH.token = f.token.trim(); GH.repo = f.repo.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\/$/, '');
  try {
    await ghLoad();
    const keep = JSON.stringify({ token: GH.token, repo: GH.repo });
    (f.remember ? localStorage : sessionStorage).setItem('c2_gh', keep);
    boot();
  } catch (err) { $('#ghErr').textContent = err.message; }
};
$('#sideNav').onclick = e => {
  const a = e.target.closest('a'); if (!a) return;
  if (dirty && !confirmLeave()) return;
  tab = a.dataset.t; draft = null; dirty = false; render();
};
$('#burgerAdm').onclick = () => document.body.classList.toggle('nav-open');
$('#scrimAdm').onclick = () => document.body.classList.remove('nav-open');
function confirmLeave() { return window.confirm('Há alterações não publicadas. Descartar?'); }
addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

const TITLES = { dash: 'Visão geral', rules: 'Regras', store: 'Loja e pacotes', pages: 'Páginas do site', sales: 'Vendas', vips: 'VIPs', history: 'Versões', orders: 'Pedidos', fivem: 'Integração FiveM', catalog: 'Itens do jogo', finance: 'Financeiro', settings: 'Configurações', look: 'Aparência', team: 'Equipe e backup' };
function render() {
  $$('#sideNav a').forEach(a => a.classList.toggle('on', a.dataset.t === tab));
  $('#tabTitle').textContent = TITLES[tab]; $('#tabGroup').textContent = groupOf(tab); $('#tabSub').textContent = SUBS[tab] || '';
  document.title = TITLES[tab] + ' · Painel COHAB 2';
  document.body.classList.remove('nav-open'); scrollTo(0, 0);
  $('#tabActions').innerHTML = ''; $('#tab').onclick = $('#tab').oninput = null;
  ({ dash, rules, store, pages, sales, vips, history, orders, fivem, catalog, finance, settings, look, team })[tab]();
}
function setDirty(v = true) {
  dirty = v;
  const bar = $('#dirtyBar'); if (bar) bar.hidden = !v;
}

/* ============================================================ visão geral */
function dash() {
  if (MODE === 'github' && !remote()) return dashGh();
  const paid = D.orders.filter(o => ['paid', 'delivered'].includes(o.status));
  const today = new Date().toDateString();
  const month = new Date().getMonth();
  const st = D.status;
  $('#tab').innerHTML = `
    <div class="cards">
      ${can('finance') ? '' : '<!--'}<div class="kpi"><small>Faturamento no mês</small><b>${BRL(paid.filter(o => new Date(o.paidAt || o.createdAt).getMonth() === month).reduce((s, o) => s + o.total, 0))}</b><span>${paid.length} pedidos pagos no total</span></div>${can('finance') ? '' : '-->'}
      <div class="kpi"><small>Pedidos hoje</small><b>${D.orders.filter(o => new Date(o.createdAt).toDateString() === today).length}</b><span>${BRL(paid.filter(o => new Date(o.paidAt || 0).toDateString() === today).reduce((s, o) => s + o.total, 0))} pagos hoje</span></div>
      <div class="kpi"><small>Aguardando</small><b>${D.orders.filter(o => o.status === 'pending').length}</b><span>pagamentos pendentes</span></div>
      <div class="kpi"><small>Entregas</small><b>${D.orders.filter(o => o.status === 'paid').length}</b><span>${D.orders.filter(o => o.delivery?.status === 'error').length} com erro · ${D.orders.filter(o => o.delivery?.status === 'waiting').length} aguardando jogador</span></div>
    </div>
    ${readiness()}
    <div class="two">
      <div class="panel"><h3>Servidor FiveM <span class="dotlive ${st.online ? 'on' : ''}"></span></h3>
        ${st.online ? `<p>Conectado · <b>${st.players}/${st.maxPlayers}</b> jogadores online.</p>` : `<p style="color:var(--muted)">O resource <b>cohab2_loja</b> ainda não se conectou${st.lastSeen ? ` (último sinal: ${dt(st.lastSeen)})` : ''}. Veja a aba <a style="color:var(--sodium);cursor:pointer" data-go="fivem">Integração FiveM</a>.</p>`}
        <p style="color:var(--muted);margin:0">Pix automático: <b style="color:${D.settings.mpConfigured ? 'var(--ok)' : 'var(--sodium)'}">${D.settings.mpConfigured ? 'Mercado Pago conectado' : 'Mercado Pago não conectado (Pix manual)'}</b> · <a data-go="finance" style="color:var(--sodium);cursor:pointer">Financeiro</a></p>
      </div>
      <div class="panel"><h3>Mais vendidos</h3>${topSellers(paid)}</div>
    </div>
    <div class="panel"><h3>Últimos pedidos <button class="mini" data-go="orders">Ver todos</button></h3>${orderTable(D.orders.slice(0, 8))}</div>
    <div class="panel"><h3>Atividade da staff</h3><ul class="hist log">${D.log.slice(0, 12).map(l => `<li><small>${dt(l.at)}</small><span><b>${esc(l.who)}</b>: ${esc(l.what)}</span></li>`).join('') || '<li>Nada ainda.</li>'}</ul></div>`;
  bindOrderActions();
}
function dashGh() {
  const st = D.status, s = D.settings;
  const total = D.sections.reduce((n, sc) => n + sc.groups.reduce((m, g) => m + g.rules.length, 0), 0);
  $('#tab').innerHTML = `
    <div class="cards">
      <div class="kpi"><small>Servidor FiveM</small><b style="display:flex;align-items:center;gap:10px"><span class="dotlive ${st.online ? 'on' : ''}"></span>${st.online ? st.players + '/' + st.maxPlayers : 'Offline'}</b><span>${st.online ? esc(st.name || 'jogadores online') : s.fivemCode ? 'sem resposta do FiveM' : 'configure em Integração FiveM'}</span></div>
      <div class="kpi"><small>Regras</small><b>${total}</b><span>${D.sections.length} seções</span></div>
      <div class="kpi"><small>Pacotes</small><b>${D.packages.length}</b><span>${D.packages.filter(p => p.available !== false && p.active !== false).length} à venda</span></div>
      <div class="kpi"><small>Última alteração nas regras</small><b style="font-size:24px">${s.rulesUpdatedAt ? dt(s.rulesUpdatedAt) : '-'}</b><span>${esc(s.rulesUpdatedBy || '')}</span></div>
    </div>
    ${readiness()}
    <div class="panel"><h3>Atalhos</h3><div style="display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn sm" data-go="rules">Editar regras</button><button class="btn ghost sm" data-go="store">Editar loja</button><button class="btn ghost sm" data-go="settings">Textos, logo e links</button><button class="btn ghost sm" data-go="fivem">Integração FiveM</button><a class="btn ghost sm" href="./" target="_blank">Abrir o site</a></div></div>
    <div class="panel"><h3>Como funciona aqui</h3><p class="help" style="margin:0">Tudo que você publica neste painel é salvo no repositório <b>${esc(GH.repo)}</b> e o GitHub Pages atualiza o site em cerca de 1 minuto. Vendas pelo site com Pix e entrega automática precisam do servidor do site rodando. Enquanto isso, a loja manda o jogador comprar pelo Discord.</p></div>`;
}
function whStatus() {
  if (MODE === 'github' && !remote()) return `<div class="wh-st bad full">${window.C2I.svg('alert')}<span><b>O servidor da loja não está conectado neste navegador.</b> Os avisos de compra no Discord saem do servidor da loja: entre em <a data-go="finance">Financeiro</a> com o usuário do servidor, volte aqui, cole o webhook e salve.</span></div>`;
  const R = MODE === 'github' ? (D.remote || {}) : D.settings, hook = R.discordWebhook || R.deliveryWebhook, ln = R.lastNotify;
  return `<div class="wh-st ${hook ? (ln && !ln.ok ? 'warn' : 'ok') : 'bad'} full">${window.C2I.svg(hook ? (ln && !ln.ok ? 'alert' : 'check') : 'alert')}<span>${hook ? `<b>Webhook gravado no servidor da loja</b> (termina em …${esc(hook.slice(-6))}).` : '<b>Nenhum webhook gravado no servidor da loja:</b> as compras NÃO são avisadas no Discord.'}
    ${ln ? `<br>Último aviso (${dt(ln.at)}, ${esc(ln.what)}): ${ln.ok ? '<b style="color:var(--ok)">enviado</b>' : `<b style="color:#ff7070">falhou</b>: ${esc(ln.msg)}`}` : ''}</span>
    ${hook ? '<button type="button" class="mini y" id="whPaidTest">Enviar aviso de compra de teste</button>' : ''}</div>`;
}
function readiness() {
  const s = { ...D.settings, ...(D.remote || {}) }, st = D.status || {}, srv = MODE === 'server' || !!remote();
  const selling = (D.packages || []).filter(p => p.active !== false && p.available !== false);
  const noDel = selling.filter(p => !(p.actions || []).length);
  const broken = (D.packages || []).filter(p => p.active !== false && pkMissing(p).length);
  const nCat = ['items', 'vehicles', 'groups', 'commands'].reduce((n, k) => n + ((D.catalog || {})[k] || []).length, 0);
  const wh = srv ? (s.deliveryWebhook || s.discordWebhook) : localStorage.getItem('c2_webhook');
  const L = [
    [s.storeOpen !== false, 'Loja aberta para compras', s.storeOpen !== false ? 'Jogadores podem comprar pelo site' : 'A loja está FECHADA: ninguém consegue comprar', 'settings'],
    [!!s.framework, 'Base do servidor escolhida', s.framework ? BASES[s.framework] : 'Creative, vRPex, QBCore, ESX...', 'fivem'],
    srv ? [!!st.online, 'Resource cohab2_loja conectado', st.online ? `${st.players}/${st.maxPlayers} jogadores agora` : 'Instale o resource e cole a chave da API', 'fivem']
        : [!!s.fivemCode, 'Código do servidor (status ao vivo no site)', s.fivemCode ? 'cfx.re/join/' + s.fivemCode : 'Cole o código cfx.re/join', 'fivem'],
    [nCat > 0, 'Itens do jogo cadastrados', nCat + ' nomes técnicos na lista', 'catalog'],
    [!noDel.length, 'Todo pacote à venda tem entrega', noDel.length ? noDel.map(p => p.name).join(', ') + ' sem entrega' : 'Tudo certo', 'catalog'],
    [!broken.length, 'Cards entregam o que prometem', broken.length ? broken.length + ' pacote(s) com aviso' : 'Nenhuma promessa sem entrega', 'catalog'],
    ...(MODE === 'github' ? [[!!remote(), 'Loja conectada ao servidor (Cloudflare)', remote() ? remote().url.replace(/^https?:\/\//, '') : (s.apiUrl ? 'Entre em Financeiro para conectar' : 'Informe o servidor da loja em Configurações'), s.apiUrl ? 'finance' : 'settings']] : []),
    [!!wh, 'Discord da cidade conectado', wh ? 'Avisos e entregas vão pro canal' : 'Cole o webhook em Configurações', 'settings'],
  ];
  if (srv) L.push([!!s.mpConfigured, 'Mercado Pago conectado', s.mpConfigured ? 'Pagou, aprovou e liberou sozinho' : 'Cole o Access Token na aba Financeiro', 'finance'], [!!s.siteUrl, 'Volta pro site depois de pagar', s.siteUrl || 'Informe o endereço do site em Financeiro', 'finance']);
  if (MODE === 'server') L.push([!!s.publicUrl, 'Endereço público do site', s.publicUrl || 'Necessário para links e imagens no Discord', 'settings']);
  const ok = L.filter(x => x[0]).length, pct = Math.round(ok / L.length * 100);
  return `<div class="panel"><div class="panel-h"><div style="display:flex;align-items:center;gap:16px"><div class="ring" style="--p:${pct}"><b>${pct}%</b></div><div><h3 style="margin:0">Prontidão da cidade</h3><p class="help" style="margin:4px 0 0">${ok} de ${L.length} itens prontos para vender e entregar sozinho.</p></div></div></div>
    <div class="chk">${L.map(([v, t, d, go]) => `<div class="chk-it ${v ? 'ok' : 'no'}">${window.C2I.svg(v ? 'check' : 'alert')}<span>${esc(t)}<small>${esc(d)}</small></span>${v ? '' : `<button class="mini y" data-go="${go}">Resolver</button>`}</div>`).join('')}</div></div>`;
}
function topSellers(paid) {
  const m = {};
  paid.forEach(o => o.items.forEach(i => { m[i.name] ??= { q: 0, v: 0 }; m[i.name].q += i.qty; m[i.name].v += i.qty * i.price; }));
  const l = Object.entries(m).sort((a, b) => b[1].v - a[1].v).slice(0, 6);
  return l.length ? `<table class="tbl"><tbody>${l.map(([n, x]) => `<tr><td>${esc(n)}</td><td class="mono">${x.q}×</td><td class="mono" style="text-align:right">${BRL(x.v)}</td></tr>`).join('')}</tbody></table>` : '<p style="color:var(--muted)">Sem vendas ainda.</p>';
}
document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) { if (dirty && !confirmLeave()) return; tab = g.dataset.go; draft = null; dirty = false; render(); } });

/* ============================================================ regras */
let secIdx = 0;
function rules() {
  draft ||= clone(D.sections);
  $('#tabActions').innerHTML = `<a class="btn ghost sm" href="./#/regras" target="_blank">Ver no site</a><button class="btn sm" id="addSec">+ Seção</button>`;
  $('#addSec').onclick = () => { draft.push({ id: uid('s'), name: 'Nova seção', icon: '', groups: [{ id: uid('g'), name: 'Geral', rules: [] }] }); secIdx = draft.length - 1; setDirty(); rules(); };
  secIdx = Math.min(secIdx, draft.length - 1);
  const sc = draft[secIdx];
  $('#tab').innerHTML = `
    <div class="re">
      <div class="re-secs">${draft.map((s, i) => `<div class="re-sec ${i === secIdx ? 'on' : ''}" data-si="${i}" style="--c:${COLORS[i % 10]}"><span class="n">${i + 1}</span>${esc(s.name)}<small>${s.groups.reduce((n, g) => n + g.rules.length, 0)}</small></div>`).join('')}</div>
      <div>${sc ? `
        <div class="sec-head"><input id="secName" value="${esc(sc.name)}">
          <button class="mini" data-mv="-1" title="Subir seção">↑</button><button class="mini" data-mv="1" title="Descer seção">↓</button>
          <button class="mini bad" id="delSec">Excluir seção</button></div>
        ${sc.groups.map((g, gi) => `
          <div class="re-group" data-gi="${gi}">
            <div class="re-gh"><input value="${esc(g.name)}" data-gname="${gi}"><button class="mini" data-gmv="${gi}:-1">↑</button><button class="mini" data-gmv="${gi}:1">↓</button><button class="mini bad" data-gdel="${gi}">Excluir</button></div>
            ${g.rules.map((r, ri) => `<div class="re-rule"><span class="dot" style="background:${SEVC[r.severity] || 'var(--line2)'}"></span><span class="t">${window.C2I.firstIcon(r.title) ? window.C2I.svg(window.C2I.firstIcon(r.title)) : ''}${esc(window.C2I.strip(r.title))}</span>
              <span class="acts"><button class="mini" data-rmv="${gi}:${ri}:-1">↑</button><button class="mini" data-rmv="${gi}:${ri}:1">↓</button><button class="mini y" data-redit="${gi}:${ri}">Editar</button><button class="mini bad" data-rdel="${gi}:${ri}">×</button></span></div>`).join('')}
            <div class="re-add"><button class="mini ok" data-radd="${gi}">+ Nova regra</button></div>
          </div>`).join('')}
        <button class="btn ghost sm" id="addGroup">+ Novo grupo nesta seção</button>` : '<div class="empty"><b>Sem seções</b>Crie a primeira.</div>'}
        <div class="dirty-bar" id="dirtyBar" ${dirty ? '' : 'hidden'}><span>Alterações não publicadas</span><input id="pubNote" placeholder="O que mudou? (aparece no site)"><label class="toggle" style="font-size:13px"><input type="checkbox" id="pubDc"> Avisar no Discord</label><button class="btn ghost sm" id="rPv">Pré-visualizar</button><button class="btn ghost sm" id="discard">Descartar</button><button class="btn sm" id="publish">Publicar regras</button></div>
      </div>
    </div>`;
  const T = $('#tab');
  T.onclick = e => {
    const t = e.target.closest('button,[data-si]'); if (!t) return;
    const d = t.dataset;
    if (d.si) { secIdx = +d.si; rules(); return; }
    if (d.mv) { const j = secIdx + +d.mv; if (j < 0 || j >= draft.length) return; [draft[secIdx], draft[j]] = [draft[j], draft[secIdx]]; secIdx = j; setDirty(); rules(); return; }
    if (t.id === 'delSec') { if (!confirm(`Excluir a seção "${sc.name}" e todas as regras dela?`)) return; draft.splice(secIdx, 1); secIdx = 0; setDirty(); rules(); return; }
    if (t.id === 'addGroup') { sc.groups.push({ id: uid('g'), name: 'Novo grupo', rules: [] }); setDirty(); rules(); return; }
    if (d.gmv) { const [gi, dir] = d.gmv.split(':').map(Number); const j = gi + dir; if (j < 0 || j >= sc.groups.length) return; [sc.groups[gi], sc.groups[j]] = [sc.groups[j], sc.groups[gi]]; setDirty(); rules(); return; }
    if (d.gdel) { const g = sc.groups[+d.gdel]; if (!confirm(`Excluir o grupo "${g.name}" (${g.rules.length} regras)?`)) return; sc.groups.splice(+d.gdel, 1); setDirty(); rules(); return; }
    if (d.rmv) { const [gi, ri, dir] = d.rmv.split(':').map(Number); const rs = sc.groups[gi].rules; const j = ri + dir; if (j < 0 || j >= rs.length) return; [rs[ri], rs[j]] = [rs[j], rs[ri]]; setDirty(); rules(); return; }
    if (d.rdel) { const [gi, ri] = d.rdel.split(':').map(Number); if (!confirm('Excluir esta regra?')) return; sc.groups[gi].rules.splice(ri, 1); setDirty(); rules(); return; }
    if (d.radd) { const g = sc.groups[+d.radd]; const r = { id: uid('r'), title: 'Nova regra', body: [], example: '', punishments: [], severity: 'auto' }; g.rules.push(r); editRule(r, true); return; }
    if (d.redit) { const [gi, ri] = d.redit.split(':').map(Number); editRule(sc.groups[gi].rules[ri]); return; }
    if (t.id === 'discard') { draft = null; setDirty(false); rules(); return; }
    if (t.id === 'publish') publishRules();
    if (t.id === 'rPv') { const d = publicSnapshot(); d.sections = draft; openPreview(d, 'regras'); return; }
  };
  T.oninput = e => {
    if (e.target.id === 'secName') { sc.name = e.target.value; $(`.re-sec[data-si="${secIdx}"]`).childNodes[1].textContent = sc.name; setDirty(); }
    if (e.target.dataset.gname) { sc.groups[+e.target.dataset.gname].name = e.target.value; setDirty(); }
  };
}
function editRule(r, isNew) {
  openModal(`
    <div class="mh"><h3>${isNew ? 'Nova regra' : 'Editar regra'}</h3><button class="x" data-close>×</button></div>
    <form class="mb" id="rf">
      <div class="field"><label>Título (com número, ex.: "0.2 Amor à Vida" ou "ART. 5 Prioridade")</label><input name="title" value="${esc(r.title)}" required></div>
      <div class="field"><label>Texto da regra (uma linha por parágrafo)</label><textarea name="body" rows="9">${esc((r.body || []).join('\n'))}</textarea>
        <small style="color:var(--dim)">Comece a linha com • para lista · ❌ ou 🚫 para proibição · 💡 para dica · ⚠️/📌 para aviso · termine com ":" para subtítulo. Os símbolos viram ícones no site.</small></div>
      <div class="field"><label>Exemplo do que NÃO fazer (faixa amarela)</label><textarea name="example" rows="3">${esc(r.example || '')}</textarea></div>
      <div class="field"><label>Punições (uma por linha)</label><textarea name="punishments" rows="4">${esc((r.punishments || []).join('\n'))}</textarea></div>
      <div class="field"><label>Gravidade</label><select name="severity">${Object.entries(SEVS).map(([k, v]) => `<option value="${k}" ${r.severity === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <button class="btn">Aplicar na regra</button>
    </form>`);
  $('#rf').onsubmit = e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const lines = s => s.split('\n').map(x => x.trim()).filter(Boolean);
    Object.assign(r, { title: f.title.trim(), body: lines(f.body), example: f.example.trim(), punishments: lines(f.punishments), severity: f.severity });
    closeModal(); setDirty(); rules(); toast('Regra atualizada. Lembre de publicar.');
  };
}
async function publishRules() {
  try {
    const changes = diffRules(D.sections, draft), note = $('#pubNote').value.trim(), dc = $('#pubDc')?.checked;
    await api('/api/admin/sections', 'PUT', { sections: draft, note, changeEntry: { changes } });
    if (dc && changes.length) {
      const L = { added: 'Nova', edited: 'Alterada', removed: 'Removida' };
      await postDiscord('📜 Regras atualizadas', (note ? note + '\n\n' : '') + changes.slice(0, 15).map(c => `**${L[c.type]}:** ${c.title}`).join('\n') + (changes.length > 15 ? `\n...e mais ${changes.length - 15}` : ''), 'mudancas', 0xff2a2a);
    }
    await reload(); draft = null; setDirty(false); rules(); toast(`Regras publicadas (${changes.length} mudança${changes.length === 1 ? '' : 's'})`);
  }
  catch (e) { toast(e.message, 1); }
}

/* ============================================================ loja */
function store() {
  draft ||= { packages: clone(D.packages), categories: clone(D.categories), coupons: clone(D.coupons) };
  $('#tabActions').innerHTML = `<a class="btn ghost sm" href="./#/loja" target="_blank">Ver loja</a><button class="btn sm" id="addPk">+ Pacote</button>`;
  $('#addPk').onclick = () => { const p = { id: uid('pk-'), category: draft.categories[0]?.id || '', name: 'Novo pacote', tier: 'prata', price: 10, oldPrice: null, badge: '', emblem: '', image: '', active: false, stock: '', description: '', perks: [], actions: [] }; draft.packages.push(p); editPk(p, true); };
  $('#tab').innerHTML = `
    <div class="panel"><h3>Pacotes <span style="display:flex;gap:6px"><button class="mini bad" id="allOff">Todos indisponíveis</button><button class="mini ok" id="allOn">Todos disponíveis</button></span></h3>
      <div class="pk-admin">${draft.packages.map((p, i) => `
        <div class="pka ${p.active === false ? 'off' : ''}">
          <div class="pka-h"><div><b>${esc(p.name)}</b><br><small>${esc(draft.categories.find(c => c.id === p.category)?.name || 'sem categoria')} · ${esc(p.tier || '')}</small></div><span class="price">${BRL(p.price)}</span></div>
          <small>${(p.actions || []).length} entrega(s) automática(s) · ${p.active === false ? 'oculto' : p.available === false ? 'indisponível' : 'à venda'}${p.stock !== '' && p.stock != null ? ' · estoque ' + p.stock : ''}</small>
          <div class="acts"><button class="mini y" data-pe="${i}">Editar</button><button class="mini" data-pt="${i}">${p.active === false ? 'Ativar' : 'Ocultar'}</button><button class="mini" data-pm="${i}:-1">←</button><button class="mini" data-pm="${i}:1">→</button><button class="mini bad" data-pd="${i}">Excluir</button></div>
        </div>`).join('')}</div></div>
    <div class="two">
      <div class="panel"><h3>Categorias <button class="mini ok" id="addCat">+ Categoria</button></h3>
        ${draft.categories.map((c, i) => `<div class="keyline" style="margin-bottom:8px"><input value="${esc(c.name)}" data-cn="${i}" style="color:var(--txt);font-family:var(--body)"><input value="${esc(c.id)}" data-ci="${i}" style="max-width:120px" title="ID"><button class="mini bad" data-cd="${i}">×</button></div>`).join('')}</div>
      <div class="panel" ${MODE === 'github' && !remote() ? 'hidden' : ''}><h3>Cupons <button class="mini ok" id="addCp">+ Cupom</button></h3>
        <table class="tbl"><thead><tr><th>Código</th><th>%</th><th>Limite</th><th>Usos</th><th>Ativo</th><th></th></tr></thead><tbody>
        ${draft.coupons.length ? '' : '<tr><td colspan="6"><div class="empty-mini">Nenhum cupom ainda. Crie um para campanhas, sorteios ou parceiros (ex.: <b>COHAB10</b> = 10% de desconto).</div></td></tr>'}
        ${draft.coupons.map((c, i) => `<tr><td><input value="${esc(c.code)}" data-kc="${i}" style="width:110px;height:34px;padding:0 8px;border-radius:8px;background:var(--asphalt);border:1px solid var(--line2);text-transform:uppercase"></td><td><input type="number" value="${c.percent}" data-kp="${i}" min="1" max="100" style="width:64px;height:34px;padding:0 8px;border-radius:8px;background:var(--asphalt);border:1px solid var(--line2)"></td><td><input type="number" value="${c.maxUses || ''}" data-km="${i}" placeholder="∞" style="width:70px;height:34px;padding:0 8px;border-radius:8px;background:var(--asphalt);border:1px solid var(--line2)"></td><td class="mono">${c.uses || 0}</td><td><label class="toggle"><input type="checkbox" data-ka="${i}" ${c.active ? 'checked' : ''}></label></td><td><button class="mini bad" data-kd="${i}">×</button></td></tr>`).join('')}
        </tbody></table></div>
    </div>
    <div class="dirty-bar" id="dirtyBar" ${dirty ? '' : 'hidden'}><span>Alterações na loja não publicadas</span><button class="btn ghost sm" id="sPv">Pré-visualizar</button><button class="btn ghost sm" id="discard">Descartar</button><button class="btn sm" id="publish">Publicar loja</button></div>`;
  const T = $('#tab');
  T.onclick = e => {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset; const P = draft.packages;
    if (d.pe) return editPk(P[+d.pe]);
    if (d.pt) { const p = P[+d.pt]; p.active = p.active === false; setDirty(); return store(); }
    if (d.pm) { const [i, dir] = d.pm.split(':').map(Number); const j = i + dir; if (j < 0 || j >= P.length) return; [P[i], P[j]] = [P[j], P[i]]; setDirty(); return store(); }
    if (d.pd) { if (!confirm(`Excluir "${P[+d.pd].name}"?`)) return; P.splice(+d.pd, 1); setDirty(); return store(); }
    if (t.id === 'allOff' || t.id === 'allOn') { P.forEach(p => (p.available = t.id === 'allOn')); setDirty(); return store(); }
    if (t.id === 'addCat') { draft.categories.push({ id: uid('cat'), name: 'Nova categoria' }); setDirty(); return store(); }
    if (d.cd) { draft.categories.splice(+d.cd, 1); setDirty(); return store(); }
    if (t.id === 'addCp') { draft.coupons.push({ code: 'NOVO' + Math.floor(Math.random() * 90 + 10), percent: 10, active: true, maxUses: 0, uses: 0 }); setDirty(); return store(); }
    if (d.kd) { draft.coupons.splice(+d.kd, 1); setDirty(); return store(); }
    if (t.id === 'discard') { draft = null; setDirty(false); return store(); }
    if (t.id === 'publish') publishStore();
    if (t.id === 'sPv') { const d = publicSnapshot(); d.packages = draft.packages; d.categories = draft.categories; openPreview(d, 'loja'); return; }
  };
  T.oninput = e => {
    const d = e.target.dataset;
    if (d.cn) draft.categories[+d.cn].name = e.target.value;
    else if (d.ci) draft.categories[+d.ci].id = e.target.value.trim();
    else if (d.kc) draft.coupons[+d.kc].code = e.target.value.toUpperCase();
    else if (d.kp) draft.coupons[+d.kp].percent = Math.max(1, Math.min(100, +e.target.value));
    else if (d.km) draft.coupons[+d.km].maxUses = +e.target.value || 0;
    else if (d.ka) draft.coupons[+d.ka].active = e.target.checked;
    else return;
    setDirty();
  };
}
function editPk(p, isNew) {
  const actRow = (a = { type: 'money', value: '' }) => `<div class="act-row"><select data-a="type">${Object.entries(ACTIONS).map(([k, v]) => `<option value="${k}" ${a.type === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select><input data-a="value" value="${esc(a.value)}" placeholder="${esc(ACTIONS[a.type]?.v || '')}" list="dl-${a.type}" autocomplete="off"><input data-a="extra" value="${esc(a.amount ?? a.days ?? '')}" placeholder="${esc(ACTIONS[a.type]?.extra || '-')}" ${ACTIONS[a.type]?.extra ? '' : 'disabled'}><button type="button" class="mini bad" data-arm>×</button></div>`;
  openModal(`
    <div class="mh"><h3>${isNew ? 'Novo pacote' : 'Editar pacote'}</h3><button class="x" data-close>×</button></div>
    <form class="mb" id="pf">
      <div class="form-grid">
        <div class="field"><label>Nome</label><input name="name" value="${esc(p.name)}" required></div>
        <div class="field"><label>ID (usado na integração)</label><input name="id" value="${esc(p.id)}" required pattern="[a-z0-9\\-_]+"></div>
        <div class="field"><label>Preço (R$)</label><input name="price" type="number" step="0.01" min="1" value="${p.price}" required></div>
        <div class="field"><label>Preço antigo (riscado)</label><input name="oldPrice" type="number" step="0.01" value="${p.oldPrice ?? ''}"></div>
        <div class="field"><label>Categoria</label><select name="category">${draft.categories.map(c => `<option value="${esc(c.id)}" ${p.category === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
        <div class="field"><label>Estilo do card</label><select name="tier">${['bronze', 'prata', 'ouro', 'diamante', 'cash', 'car', 'extra'].map(t => `<option ${p.tier === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="field"><label>Selo (ex.: MAIS VENDIDO)</label><input name="badge" value="${esc(p.badge || '')}"></div>
        <div class="field"><label>Texto grande do card (ex.: VIP, R$)</label><input name="emblem" value="${esc(p.emblem || '')}" maxlength="6"></div>
        <div class="field"><label>Estoque (vazio = ilimitado)</label><input name="stock" type="number" value="${p.stock ?? ''}"></div>
        <div class="field"><label>Imagem do card (opcional)</label><div class="img-pick">${p.image ? `<img src="${esc(p.image)}" id="pkImgPrev">` : ''}<input type="file" accept="image/*" id="pkImg"><input type="hidden" name="image" value="${esc(p.image || '')}"></div></div>
        <div class="field full"><label>Descrição</label><input name="description" value="${esc(p.description || '')}"></div>
        <div class="field full"><label>Vantagens (uma por linha)</label><textarea name="perks" rows="4">${esc((p.perks || []).join('\n'))}</textarea></div>
        <label class="toggle"><input type="checkbox" name="active" ${p.active !== false ? 'checked' : ''}> Visível na loja</label>
        <label class="toggle"><input type="checkbox" name="available" ${p.available !== false ? 'checked' : ''}> Disponível para compra (desmarcado = "Produto indisponível")</label>
      </div>
      <div class="panel" style="margin:6px 0 0"><h3>Entrega automática no servidor</h3>
        <p class="help">O que o resource <b>cohab2_loja</b> executa na conta do jogador quando o pagamento é aprovado (só funciona com o servidor do site). Use {id} nos comandos para o ID do jogador.</p>
        ${catDatalists()}<p class="help" style="margin:-4px 0 10px">${catCount() ? 'Comece a digitar para escolher da lista de <b>Itens do jogo</b>.' : 'Dica: peça ao programador para cadastrar os itens em <b>Itens do jogo</b>; aí é só escolher da lista aqui.'}</p>
        <div id="acts">${(p.actions || []).map(actRow).join('')}</div>
        <button type="button" class="mini ok" id="addAct">+ Adicionar entrega</button>
      </div>
      <button class="btn">Aplicar no pacote</button>
    </form>`);
  const acts = $('#acts');
  $('#addAct').onclick = () => acts.insertAdjacentHTML('beforeend', actRow());
  acts.onclick = e => { if (e.target.closest('[data-arm]')) e.target.closest('.act-row').remove(); };
  acts.addEventListener('input', e => {
    if (e.target.dataset.a !== 'value') return; const row = e.target.closest('.act-row'); if ($('[data-a=type]', row).value !== 'group') return;
    const g = (D.catalog?.groups || []).find(x => x.code === e.target.value.trim()); const ex = $('[data-a=extra]', row);
    if (g && g.days !== '' && g.days != null && !ex.value) ex.value = g.days;
  });
  acts.onchange = e => { if (e.target.dataset.a === 'type') { const row = e.target.closest('.act-row'); const A = ACTIONS[e.target.value]; row.querySelector('[data-a=value]').placeholder = A.v; row.querySelector('[data-a=value]').setAttribute('list', 'dl-' + e.target.value); const ex = row.querySelector('[data-a=extra]'); ex.placeholder = A.extra || '-'; ex.disabled = !A.extra; } };
  $('#pkImg').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    const data = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(f); });
    try { const { url } = await api('/api/admin/upload', 'POST', { data }); $('#pf [name=image]').value = url; toast('Imagem enviada'); } catch (err) { toast(err.message, 1); }
  };
  $('#pf').onsubmit = e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const actions = $$('.act-row', acts).map(row => {
      const type = $('[data-a=type]', row).value, value = $('[data-a=value]', row).value.trim(), extra = $('[data-a=extra]', row).value.trim();
      const a = { type, value: type === 'money' ? Number(value) || 0 : value };
      if (type === 'item') a.amount = Number(extra) || 1;
      if (type === 'group') a.days = Number(extra) || 0;
      return a;
    }).filter(a => a.value !== '' && a.value !== 0);
    Object.assign(p, {
      name: f.name.trim(), id: f.id.trim(), price: Number(f.price), oldPrice: f.oldPrice ? Number(f.oldPrice) : null,
      category: f.category, tier: f.tier, badge: f.badge.trim(), emblem: f.emblem.trim(), stock: f.stock === '' ? '' : Number(f.stock),
      image: f.image, description: f.description.trim(), perks: f.perks.split('\n').map(x => x.trim()).filter(Boolean), active: !!f.active, available: !!f.available, actions,
    });
    closeModal(); setDirty(); store(); toast('Pacote atualizado. Lembre de publicar.');
  };
}
async function publishStore() {
  const ids = draft.packages.map(p => p.id);
  if (new Set(ids).size !== ids.length) return toast('Há pacotes com o mesmo ID', 1);
  try { await api('/api/admin/store', 'PUT', draft); await reload(); draft = null; setDirty(false); store(); toast('Loja publicada'); }
  catch (e) { toast(e.message, 1); }
}

/* ============================================================ pedidos */
let ordF = { q: '', s: 'all' };
const STL = { pending: 'Aguardando Pix', paid: 'Pago · entregando', delivered: 'Entregue', cancelled: 'Cancelado' };
function orderTable(list) {
  if (!list.length) return '<p style="color:var(--muted)">Nenhum pedido.</p>';
  return `<div class="scroll-x"><table class="tbl tbl-cards"><thead><tr><th>Código</th><th>Data</th><th>ID jogo</th><th>Itens</th><th>Total</th><th>Status</th><th></th></tr></thead><tbody>
  ${list.map(o => {
    const err = o.delivery?.status === 'error', wait = o.delivery?.status === 'waiting';
    return `<tr><td class="mono" data-l="Pedido"><a style="cursor:pointer;color:var(--sodium)" data-od="${o.id}">${esc(o.code)}</a></td><td class="mono" data-l="Data">${dt(o.createdAt)}</td><td class="mono" data-l="ID no jogo">${esc(o.gameId)}${o.delivery?.player ? ` <small style="color:var(--dim)">${esc(o.delivery.player)}</small>` : ''}</td>
      <td data-l="Itens">${o.items.map(i => `${i.qty}× ${esc(i.name)}`).join(', ')}</td><td class="mono" data-l="Total">${o.total == null ? '-' : BRL(o.total)}</td>
      <td data-l="Status"><span class="st ${err ? 'error' : o.status}">${err ? 'Erro na entrega' : wait ? 'Aguardando jogador' : STL[o.status]}</span></td>
      <td class="acts" style="text-align:right;white-space:nowrap">
        ${o.status === 'pending' ? `<button class="mini ok" data-oa="${o.id}:approve">Aprovar</button> <button class="mini bad" data-oa="${o.id}:cancel">Cancelar</button>` : ''}
        ${['paid', 'delivered'].includes(o.status) ? `<button class="mini y" data-oa="${o.id}:redeliver">Reenviar</button>` : ''}
        ${o.status === 'paid' ? ` <button class="mini" data-oa="${o.id}:delivered">Marcar entregue</button>` : ''}
      </td></tr>`;
  }).join('')}</tbody></table></div>`;
}
function bindOrderActions() {
  $('#tab').onclick = async e => {
    const od = e.target.closest('[data-od]'); if (od) return orderDetail(D.orders.find(o => o.id === od.dataset.od));
    const b = e.target.closest('[data-oa]'); if (!b) return;
    orderAct(b);
  };
}
async function orderAct(b) {
  {
    const [id, act] = b.dataset.oa.split(':');
    const msg = { notify: 'Enviar de novo o aviso deste pedido no Discord?', approve: 'Aprovar este pagamento manualmente? A entrega será enviada ao servidor.', cancel: 'Cancelar este pedido?', redeliver: 'Enviar a entrega de novo para o servidor? (o jogador recebe tudo outra vez)', delivered: 'Marcar como entregue sem passar pelo servidor?' }[act];
    if (!confirm(msg)) return;
    try { await api(`/api/admin/orders/${id}/${act}`, 'POST'); closeModal(); await reload(); render(); toast(act === 'notify' ? 'Aviso enviado no Discord' : 'Pedido atualizado'); } catch (err) { toast(err.message, 1); }
  }
}
document.addEventListener('click', e => { const b = e.target.closest('#modBox [data-oa]'); if (b) orderAct(b); });
function orders() {
  $('#tabActions').innerHTML = `<button class="btn ghost sm" id="refresh">Atualizar</button><button class="btn ghost sm" id="csv">Exportar CSV</button>`;
  $('#refresh').onclick = async () => { await reload(); orders(); };
  $('#csv').onclick = () => {
    const rows = [['codigo', 'data', 'status', 'id_jogo', 'email', 'discord', 'itens', 'total']].concat(D.orders.map(o => [o.code, dt(o.createdAt), o.status, o.gameId, o.email, o.discord, o.items.map(i => i.qty + 'x ' + i.name).join(' | '), String(o.total).replace('.', ',')]));
    const blob = new Blob(['﻿' + rows.map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'pedidos-cohab2.csv'; a.click();
  };
  const draw = () => {
    const q = ordF.q.toLowerCase();
    const list = D.orders.filter(o => (ordF.s === 'all' || o.status === ordF.s || (ordF.s === 'error' && o.delivery?.status === 'error')) && (!q || [o.code, o.gameId, o.email, o.discord, o.name].join(' ').toLowerCase().includes(q)));
    $('#ordList').innerHTML = orderTable(list);
  };
  $('#tab').innerHTML = `<div class="panel"><div class="filters"><input id="oq" placeholder="Buscar código, ID, e-mail, Discord…" value="${esc(ordF.q)}">
    ${[['all', 'Todos'], ['pending', 'Aguardando'], ['paid', 'Entregando'], ['error', 'Com erro'], ['delivered', 'Entregues'], ['cancelled', 'Cancelados']].map(([k, v]) => `<button class="mini ${ordF.s === k ? 'y' : ''}" data-of="${k}">${v} <em class="cnt">${D.orders.filter(o => k === 'all' || o.status === k || (k === 'error' && o.delivery?.status === 'error')).length}</em></button>`).join('')}</div><div id="ordList"></div></div>`;
  draw();
  $('#oq').oninput = e => { ordF.q = e.target.value; draw(); };
  $('#tab').addEventListener('click', e => { const f = e.target.closest('[data-of]'); if (f) { ordF.s = f.dataset.of; orders(); } });
  bindOrderActions();
  const prev = $('#tab').onclick;
  $('#tab').onclick = e => { if (e.target.closest('[data-of]')) return; prev(e); };
}
function orderDetail(o) {
  openModal(`<div class="mh"><h3>Pedido ${esc(o.code)}</h3><button class="x" data-close>×</button></div>
    <div class="mb">
      <div class="form-grid">
        <div><small style="color:var(--muted)">ID no jogo</small><br><b class="mono">${esc(o.gameId)}</b></div>
        <div><small style="color:var(--muted)">Personagem</small><br><b>${esc(o.name || '-')}</b></div>
        <div><small style="color:var(--muted)">E-mail</small><br><b>${esc(o.email)}</b></div>
        <div><small style="color:var(--muted)">Discord</small><br><b>${esc(o.discord || '-')}</b></div>
        <div><small style="color:var(--muted)">Pagamento</small><br><b>${({ pix: 'Pix · Mercado Pago', checkout: 'Cartão/boleto · Mercado Pago', manual: 'Pix manual', teste: 'Entrega de teste' })[o.payMode] || '-'}${o.paymentId ? ' · #' + esc(o.paymentId) : ''}</b></div>
        <div><small style="color:var(--muted)">Total</small><br><b>${o.total == null ? '-' : BRL(o.total)}</b>${o.coupon ? ` <small>(cupom ${esc(o.coupon)} −${BRL(o.discount)})</small>` : ''}</div>
      </div>
      <div class="panel" style="margin:0"><h3>Itens</h3>${o.items.map(i => `<div style="display:flex;justify-content:space-between"><span>${i.qty}× ${esc(i.name)}</span><span class="mono">${BRL(i.price * i.qty)}</span></div>`).join('')}</div>
      <div class="panel" style="margin:0"><h3>Entrega no jogo</h3><p style="margin:0">${o.delivery ? `<span class="st ${o.delivery.status === 'error' ? 'error' : o.delivery.status === 'delivered' ? 'delivered' : 'paid'}">${({ queued: 'Na fila do servidor', waiting: 'Aguardando o jogador entrar', delivered: 'Entregue', error: 'Erro na entrega' })[o.delivery.status] || o.delivery.status}</span>${o.delivery.player ? ' para <b>' + esc(o.delivery.player) + '</b>' : ''}${o.delivery.error ? `<br><small style="color:#ff7070">${esc(o.delivery.error)}</small>` : ''}` : '<span style="color:var(--muted)">Ainda não pago</span>'}</p></div>
      <div class="panel" style="margin:0"><h3>Histórico</h3><ul class="hist timeline">${o.history.map(h => `<li><small>${dt(h.at)}</small><span>${esc(h.msg)}</span></li>`).join('')}</ul></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        ${o.status === 'pending' && can('orders') ? `<button class="btn sm" data-oa="${o.id}:approve">Aprovar pagamento</button><button class="btn ghost sm" data-oa="${o.id}:cancel">Cancelar</button>` : ''}
        ${['paid', 'delivered'].includes(o.status) && can('orders') ? `<button class="btn ghost sm" data-oa="${o.id}:redeliver">Reenviar para o jogo</button>` : ''}
        ${['paid', 'delivered'].includes(o.status) && (MODE === 'server' || remote()) && can('orders') ? `<button class="btn ghost sm" type="button" data-oa="${o.id}:notify">Reenviar aviso no Discord</button>` : ''}
        <button class="btn ghost sm" type="button" onclick="navigator.clipboard.writeText('${esc(o.code)}')">Copiar código</button>
      </div>
    </div>`);
}

/* ============================================================ FiveM */
function fivem() {
  if (MODE === 'github' && !remote()) return fivemGh();
  const s = { ...D.settings, ...(D.remote || {}) }, st = D.status;
  const url = (D.remote?.workerUrl || s.publicUrl || location.origin).replace(/\/$/, '');
  $('#tab').innerHTML = `
    <div class="cards">
      <div class="kpi"><small>Status do resource</small><b style="display:flex;align-items:center;gap:10px"><span class="dotlive ${st.online ? 'on' : ''}"></span>${st.online ? 'Conectado' : 'Desconectado'}</b><span>${st.lastSeen ? 'Último sinal: ' + dt(st.lastSeen) : 'Nunca conectou'}</span></div>
      <div class="kpi"><small>Jogadores</small><b>${st.online ? st.players + '/' + st.maxPlayers : '-'}</b><span>informado pelo servidor</span></div>
      <div class="kpi"><small>Fila de entrega</small><b>${D.orders.filter(o => o.status === 'paid').length}</b><span>pedidos pagos aguardando</span></div>
    </div>
    <form class="panel" id="baseF"><h3>Base do servidor</h3>
      <p class="help">Escolha a base da cidade. O resource lê essa escolha sozinho (deixe <b>Config.Framework = 'painel'</b> no config.lua). Trocou de base? É só mudar aqui.</p>
      <div class="form-grid"><div class="field"><label>Base</label><select name="framework">${Object.entries(BASES).map(([k, v]) => `<option value="${k}" ${(s.framework || '') === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div class="field"><label>&nbsp;</label><button class="btn sm">Salvar base</button></div></div>
      <p class="help" id="baseHelp" style="margin:10px 0 0">${esc(BASE_HELP[s.framework] || 'Nenhuma base escolhida: as entregas ficam pausadas até você escolher.')}${st.base ? ` · O servidor está usando: <b>${esc(BASES[st.base] || st.base)}</b>` : ''}</p>
    </form>
    <form class="panel" id="tstF"><h3>Enviar entrega de teste</h3>
      <p class="help">Entre na cidade, informe o seu ID e escolha um pacote. O pedido vai direto pra fila do servidor, sem pagamento. Em até ${30} segundos deve cair no jogo e aparecer como "Entregue" em Pedidos.</p>
      <div class="form-grid">
        <div class="field"><label>ID / código do jogador (veja com /meuid)</label><input name="gameId" required placeholder="ex.: 1"></div>
        <div class="field"><label>Pacote</label><select name="packageId">${D.packages.map(p => `<option value="${esc(p.id)}" ${p.id === 'teste-entrega' ? 'selected' : ''}>${esc(p.name)}${p.active === false ? ' (oculto)' : ''}</option>`).join('')}</select></div>
      </div>
      <div style="display:flex;gap:8px;margin-top:14px;align-items:center;flex-wrap:wrap"><button class="btn sm">Enviar teste</button><span id="tstOut" class="help" style="margin:0"></span></div>
    </form>
    ${MODE === 'github' ? `<div class="panel"><h3>Baixar o resource</h3><p class="help">Copie a pasta <b>fivem/cohab2_loja</b> do ZIP para a pasta <b>resources</b> do servidor e coloque <b>ensure cohab2_loja</b> no server.cfg.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn sm" href="https://github.com/${esc(GH.repo)}/archive/refs/heads/${esc(GH.branch)}.zip">Baixar (ZIP)</a><a class="btn ghost sm" href="https://github.com/${esc(GH.repo)}/blob/${esc(GH.branch)}/GUIA-CLOUDFLARE.md" target="_blank" rel="noopener">Guia passo a passo</a></div></div>` : ''}
    <div class="panel"><h3>Chave da API</h3><p class="help">Cole no <b>config.lua</b> do resource <b>cohab2_loja</b>. Quem tem esta chave consegue confirmar entregas não compartilhe.</p>
      <div class="keyline"><input readonly value="${esc(s.fivemApiKey)}" id="apiKey"><button class="mini" id="cpKey">Copiar</button><button class="mini bad" id="regen">Gerar nova</button></div></div>
    <div class="panel"><h3>config.lua</h3><p class="help">Arquivo <b>resources/cohab2_loja/config.lua</b> no servidor FiveM:</p>
<div class="code">${D.remote?.workerUrl ? `Config.ApiUrl      = '${esc(url)}'  -- servidor da loja na Cloudflare` : `Config.ApiUrl      = 'http://127.0.0.1:3000'  -- mesma VPS; se for outra máquina use ${esc(url)}`}
Config.ApiKey      = '${esc(s.fivemApiKey)}'
Config.Framework   = 'painel'  -- usa a base escolhida acima
Config.PollSeconds = 30</div></div>
    <div class="panel"><h3>Como funciona</h3>
      <ol style="margin:0;padding-left:20px;color:#cfd3dc;display:grid;gap:8px">
        <li>O jogador paga o Pix → o Mercado Pago confirma → o pedido vira <b>Pago</b>.</li>
        <li>A cada ${30} segundos o resource consulta <span class="mono">/api/fivem/pending</span> com a chave acima.</li>
        <li>Se o jogador com aquele ID estiver online, o resource entrega dinheiro, itens, veículos, grupos/VIP ou roda comandos, e avisa o jogador na tela.</li>
        <li>Se estiver offline, o pedido fica <b>Aguardando jogador</b> e é entregue assim que ele entrar.</li>
        <li>O resource confirma em <span class="mono">/api/fivem/ack</span> e o site mostra "Entregue" para o comprador.</li>
      </ol></div>`;
  $('#baseF [name=framework]').onchange = e => { $('#baseHelp').textContent = BASE_HELP[e.target.value] || 'Nenhuma base escolhida: as entregas ficam pausadas até você escolher.'; };
  $('#baseF').onsubmit = async e => {
    e.preventDefault();
    try { await api('/api/admin/settings', 'PUT', { framework: e.target.framework.value }); await reload(); toast('Base salva. O servidor FiveM usa a nova base em até 30 segundos.'); fivem(); } catch (err) { toast(err.message, 1); }
  };
  $('#tstF').onsubmit = async e => {
    e.preventDefault();
    const b = Object.fromEntries(new FormData(e.target));
    $('#tstOut').textContent = 'Enviando...';
    try {
      const r = await api('/api/admin/test-order', 'POST', b);
      $('#tstOut').innerHTML = `Pedido <b>${esc(r.code)}</b> na fila. Acompanhe abaixo:`;
      let n = 0;
      const t = setInterval(async () => {
        await reload(); const o = D.orders.find(x => x.id === r.id); n++;
        if (!o) return;
        const ds = o.delivery?.status;
        const txt = o.status === 'delivered' ? '<b style="color:var(--ok)">Entregue no jogo!</b>' : ds === 'waiting' ? 'Aguardando o jogador entrar na cidade...' : ds === 'error' ? '<b style="color:#ff7070">Erro: ' + esc(o.history.at(-1)?.msg || '') + '</b>' : 'Na fila, esperando o servidor buscar...';
        $('#tstOut').innerHTML = `Pedido <b>${esc(r.code)}</b>: ${txt}`;
        if (o.status === 'delivered' || ds === 'error' || n > 40) clearInterval(t);
      }, 5000);
    } catch (err) { $('#tstOut').textContent = err.message; }
  };
  $('#cpKey').onclick = () => { navigator.clipboard.writeText(s.fivemApiKey || ''); toast('Chave copiada'); };
  $('#regen').onclick = async () => { if (!confirm('Gerar nova chave? O servidor FiveM para de entregar até você atualizar o config.lua.')) return; await api('/api/admin/settings', 'PUT', { regenFivemKey: true }); await reload(); fivem(); toast('Nova chave gerada'); };
}

function fivemGh() {
  const s = D.settings;
  $('#tab').innerHTML = `
    <form class="panel" id="fvF"><h3>Conectar o servidor</h3>
      <p class="help">Cole o código do seu servidor. Ele aparece no link de convite <b>cfx.re/join/<u>CODIGO</u></b> ou no painel do seu host. Com ele, o site mostra os jogadores online e o botão "Entrar na cidade" conecta direto.</p>
      <div class="form-grid">
        <div class="field"><label>Código do servidor (cfx.re/join/...)</label><input name="fivemCode" value="${esc(s.fivemCode || '')}" placeholder="ex.: abc123"></div>
        <div class="field"><label>Endereço de conexão (opcional)</label><input name="connectUrl" value="${esc(s.connectUrl || '')}" placeholder="cfx.re/join/abc123 ou IP:porta"></div>
      </div>
      <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap"><button type="button" class="btn ghost sm" id="fvTest">Testar conexão</button><button class="btn sm">Salvar e publicar</button></div>
      <div id="fvOut" style="margin-top:14px"></div>
    </form>
    <form class="panel" id="baseGh"><h3>Base do servidor</h3>
      <p class="help">Escolha agora e ela já vai junto quando o site for para a VPS.</p>
      <div class="form-grid"><div class="field"><label>Base</label><select name="framework">${Object.entries(BASES).map(([k, v]) => `<option value="${k}" ${(s.framework || '') === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div class="field"><label>&nbsp;</label><button class="btn sm">Salvar base</button></div></div>
      <p class="help" style="margin:10px 0 0">${esc(BASE_HELP[s.framework] || 'Nenhuma base escolhida ainda.')}</p></form>
    <div class="panel"><h3>1. Baixar o resource</h3>
      <p class="help">O resource <b>cohab2_loja</b> entrega VIP, dinheiro, itens e carros direto na conta do jogador. Baixe e copie a pasta <b>fivem/cohab2_loja</b> para a pasta <b>resources</b> do servidor.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn sm" href="https://github.com/${esc(GH.repo)}/archive/refs/heads/${esc(GH.branch)}.zip">Baixar (ZIP)</a><a class="btn ghost sm" href="https://github.com/${esc(GH.repo)}/tree/${esc(GH.branch)}/fivem/cohab2_loja" target="_blank" rel="noopener">Ver arquivos no GitHub</a></div></div>
    <div class="panel"><h3>2. Configurar o config.lua</h3>
      <div class="form-grid"><div class="field"><label>Endereço do site na VPS</label><input id="apiUrlIn" value="http://127.0.0.1:3000" placeholder="http://127.0.0.1:3000 ou https://loja.seudominio.com.br"></div>
      <div class="field"><label>&nbsp;</label><p class="help" style="margin:0">Mesma VPS do FiveM: deixe <b>http://127.0.0.1:3000</b>. Outra máquina: use o domínio do site.</p></div></div>
      <div class="code" id="cfgOut" style="margin-top:12px"></div>
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button type="button" class="mini" id="cfgCopy">Copiar</button></div>
      <p class="help" style="margin:10px 0 0">A <b>chave da API</b> é criada pelo site quando ele liga na VPS. Pegue no painel da VPS (<b>/admin → Integração FiveM</b>) e cole no lugar de COLE_A_CHAVE_AQUI. No <b>server.cfg</b>, depois da base e do oxmysql: <b>ensure cohab2_loja</b>.</p></div>
    <div class="panel"><h3>3. Testar no console do servidor</h3>
      <p class="help">Entre na cidade, digite <b>/meuid</b> para ver o seu código e rode no console (ou txAdmin), trocando 1 pelo seu código:</p>
      <div class="code" id="tstCmds">cohab2_teste 1 money 1000
cohab2_teste 1 item NOME_DO_ITEM 1
cohab2_teste 1 vehicle MODELO_DO_CARRO
cohab2_teste 1 group NOME_DA_PERMISSAO 1</div>
      <div style="display:flex;gap:8px;margin-top:10px"><button type="button" class="mini" id="tstCopy">Copiar comandos</button></div>
      <p class="help" style="margin:10px 0 0">Cada linha responde <b>OK</b> e o item aparece no jogo, ou <b>FALHOU</b> com o motivo.</p></div>
    <div class="panel"><h3>4. Pedidos e entrega de teste pelo site</h3><p class="help" style="margin:0">A fila de pedidos, a chave da API e o botão <b>Enviar entrega de teste</b> funcionam no painel da VPS, porque precisam do servidor do site ligado. Siga o guia <a style="color:var(--sodium)" href="https://github.com/${esc(GH.repo)}/blob/${esc(GH.branch)}/INSTALAR-VPS.md" target="_blank" rel="noopener">INSTALAR-VPS.md</a>: ele traz tudo o que você já configurou aqui.</p></div>`;
  const cfg = () => {
    const url = ($('#apiUrlIn').value || 'http://127.0.0.1:3000').trim().replace(/\/$/, '');
    $('#cfgOut').textContent = `Config.ApiUrl      = '${url}'\nConfig.ApiKey      = 'COLE_A_CHAVE_AQUI'\nConfig.Framework   = 'painel'   -- base escolhida acima: ${s.framework ? BASES[s.framework] : 'ainda não escolhida'}\nConfig.PollSeconds = 30`;
  };
  cfg(); $('#apiUrlIn').oninput = cfg;
  $('#cfgCopy').onclick = () => { navigator.clipboard.writeText($('#cfgOut').textContent); toast('config.lua copiado'); };
  $('#tstCopy').onclick = () => { navigator.clipboard.writeText($('#tstCmds').textContent); toast('Comandos copiados'); };
  $('#baseGh').onsubmit = async e => {
    e.preventDefault();
    try { await api('/api/admin/settings', 'PUT', { framework: e.target.framework.value }); await reload(); toast('Base salva.'); fivemGh(); } catch (err) { toast(err.message, 1); }
  };
  const out = $('#fvOut');
  const test = async () => {
    const code = $('#fvF [name=fivemCode]').value.trim();
    if (!code) { out.innerHTML = '<p class="help">Informe o código para testar.</p>'; return; }
    out.innerHTML = '<p class="help">Consultando o FiveM...</p>';
    const st = await ghStatus(code);
    out.innerHTML = st.online ? `<div class="kpi"><small>Conectado</small><b style="display:flex;align-items:center;gap:10px"><span class="dotlive on"></span>${st.players}/${st.maxPlayers} online</b><span>${esc(st.name || '')}</span></div>` : `<p class="err">${esc(st.error || 'Servidor offline ou código errado.')}</p>`;
  };
  $('#fvTest').onclick = test;
  $('#fvF').onsubmit = async e => {
    e.preventDefault();
    const b = Object.fromEntries(new FormData(e.target));
    b.fivemCode = b.fivemCode.replace(/^.*cfx\.re\/join\//, '').trim();
    if (!b.connectUrl && b.fivemCode) b.connectUrl = 'cfx.re/join/' + b.fivemCode;
    try { await api('/api/admin/settings', 'PUT', b); await reload(); toast('Servidor salvo. O site atualiza em cerca de 1 minuto.'); fivemGh(); } catch (err) { toast(err.message, 1); }
  };
  if (s.fivemCode) test();
}


/* ============================================================ aparência (temas do site + tela de entrega no jogo) */
const THEMES = [
  ['padrao', 'Quebrada', 'Luz de poste e sirene (original)', '#07080b', '#ffae2b', '#ff2a2a'],
  ['neon', 'Neon', 'Ciano e magenta, noite cyberpunk', '#07051a', '#22e1ff', '#ff2bd6'],
  ['ouro', 'Ouro', 'Preto e dourado, cara de luxo', '#0a0806', '#e9c46a', '#f0b429'],
  ['policia', 'Polícia', 'Azul e vermelho de viatura', '#050a14', '#4da3ff', '#ff3040'],
  ['grafite', 'Grafite', 'Muro pichado, verde-limão', '#0b0b0b', '#b6ff2e', '#ff4fa0'],
  ['sunset', 'Pôr do sol', 'Laranja e rosa de fim de tarde', '#110707', '#ff8a3d', '#ff2e63'],
  ['gelo', 'Gelo', 'Azul gelo, limpo e frio', '#060b0f', '#7fe3ff', '#a8f0ff'],
];
const LOOK_OPTS = {
  cards: ['Cartões', [['padrao', 'Padrão'], ['vidro', 'Vidro'], ['solido', 'Sólido'], ['contorno', 'Contorno']]],
  corner: ['Cantos', [['reto', 'Retos'], ['padrao', 'Normais'], ['redondo', 'Bem redondos']]],
  hero: ['Abertura do site', [['padrao', 'Centralizada'], ['esquerda', 'Texto à esquerda'], ['compacto', 'Compacta']]],
  font: ['Fonte dos títulos', [['padrao', 'Anton'], ['bebas', 'Bebas Neue'], ['oswald', 'Oswald'], ['russo', 'Russo One'], ['bungee', 'Bungee']]],
  fx: ['Efeitos', [['calmo', 'Calmo'], ['padrao', 'Normal'], ['forte', 'Forte (luzes + TV)']]],
};
const NUI_DEF = { style: 'neon', pos: 'mr', scale: 100, width: 460, mx: 3, my: 0, seconds: 10, sound: true, volume: 60, particles: true, annOn: true, annPos: 'top', annScale: 100, color: '' };
const RESOS = [[1280, 720], [1366, 768], [1600, 900], [1920, 1080], [2560, 1080], [2560, 1440], [3840, 2160]];
const rgbOf = h => /^#[0-9a-f]{6}$/i.test(h || '') ? [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(' ') : '';
function paintLook(L = {}, el = document.documentElement) {
  for (const k of ['theme', 'cards', 'corner', 'font']) { if (L[k] && L[k] !== 'padrao') el.dataset[k] = L[k]; else delete el.dataset[k]; }
  el.style.removeProperty('--sodium'); el.style.removeProperty('--sod'); el.style.removeProperty('--siren'); el.style.removeProperty('--sir');
  if (rgbOf(L.main)) { el.style.setProperty('--sodium', L.main); el.style.setProperty('--sod', rgbOf(L.main)); }
  if (rgbOf(L.accent)) { el.style.setProperty('--siren', L.accent); el.style.setProperty('--sir', rgbOf(L.accent)); }
  const fam = { bebas: 'Bebas+Neue', oswald: 'Oswald:wght@500;700', russo: 'Russo+One', bungee: 'Bungee' }[L.font];
  if (fam) { let l = document.getElementById('lookFont'); if (!l) { l = document.createElement('link'); l.id = 'lookFont'; l.rel = 'stylesheet'; document.head.append(l); } l.href = 'https://fonts.googleapis.com/css2?family=' + fam + '&display=swap'; }
}
const admPref = () => { try { return JSON.parse(localStorage.getItem('c2_adm') || '{}'); } catch { return {}; } };
function admLook() {
  const P = admPref(), site = D?.settings?.look || {}, h = document.documentElement;
  paintLook(P.theme && P.theme !== 'site' ? { theme: P.theme, cards: site.cards, corner: site.corner } : site);
  if (P.dens === 'compacto') h.dataset.dens = 'compacto'; else delete h.dataset.dens;
  if (P.side === 'icones') h.dataset.side = 'icones'; else delete h.dataset.side;
}
const nuiNow = () => { const a = D.settings.nui, b = D.remote?.nui; return { ...NUI_DEF, ...((a && b ? ((a.at || 0) > (b.at || 0) ? a : b) : a || b) || {}) }; };
function look() {
  const L = { theme: 'padrao', ...(D.settings.look || {}) }, N = nuiNow(), P = admPref();
  let res = JSON.parse(localStorage.getItem('c2_res') || '[1920,1080]'), dirtyL = false;
  const nuiUrl = (MODE === 'server' ? '/fivem-nui/' : '../fivem/cohab2_loja/html/') + 'index.html?preview';
  const seg = (g, list, cur) => `<div class="seg" data-g="${g}">${list.map(([k, n]) => `<button type="button" data-v="${k}" class="${(cur || 'padrao') === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  const rg = (k, n, a, b, u) => `<div class="rng"><span>${n}</span><input type="range" min="${a}" max="${b}" value="${N[k]}" data-n="${k}" data-u="${u}"><output id="o_${k}">${N[k]}${u}</output></div>`;
  const pk = (D.packages || []).find(x => (x.actions || []).length);
  const sample = pk ? { title: pk.name, code: 'C2-AB12', city: D.settings.serverName || 'COHAB 2', color: { bronze: '#d58a4e', prata: '#dfe5ee', ouro: '#ffcf4a', diamante: '#7fe3ff', cash: '#38e08a', car: '#ff4a4a' }[pk.tier] || '#ffae2b',
    items: pk.actions.slice(0, 6).map(x => ({ type: x.type, label: x.type === 'money' ? 'R$ ' + Number(x.value).toLocaleString('pt-BR') + ' no banco' : (((D.catalog || {})[{ item: 'items', vehicle: 'vehicles', group: 'groups', command: 'commands' }[x.type]] || []).find(c => c.code === String(x.value))?.label || x.value) + (x.amount > 1 ? ' ×' + x.amount : '') })) } : null;
  $('#tab').innerHTML = `<nav class="subnav" id="lNav"><a data-sn="lSite" class="on">Site</a><a data-sn="lGame">Tela no jogo</a><a data-sn="lAdm">Este painel</a></nav>
  <div class="panel" id="lSite"><h3>Visual do site</h3><div class="look-grid"><div>
    <div class="look-row"><label>Tema</label><div class="themes" id="thList">${THEMES.map(([k, n, d, bg, a, b]) => `<button type="button" class="th-card ${L.theme === k ? 'on' : ''}" data-th="${k}"><div class="th-sw" style="background:radial-gradient(80% 90% at 100% 0%,${b}40,transparent 60%),${bg}"><b style="color:${a}">${esc(D.settings.serverName || 'COHAB 2').slice(0, 10)}</b><i style="left:10px;width:46%;background:${a}"></i><i style="left:60%;width:28%;background:${b}"></i></div><span>${n}</span><small>${d}</small></button>`).join('')}</div></div>
    <div class="look-row"><label>Cores próprias (opcional)</label><div class="colors"><label><input type="color" id="lMain" value="${L.main || '#ffae2b'}"> Cor principal</label><label><input type="color" id="lAcc" value="${L.accent || D.settings.accent || '#ff2a2a'}"> Destaque</label><button type="button" class="mini" id="lClr">Usar as do tema</button></div><span class="hint">Sem mexer aqui, valem as cores do tema escolhido.</span></div>
    ${Object.entries(LOOK_OPTS).map(([k, [n, list]]) => `<div class="look-row"><label>${n}</label>${seg(k, list, L[k])}</div>`).join('')}
  </div><div class="pv-frame"><div class="pvb"><i></i><i></i><i></i><span>${esc(location.host)} · prévia ao vivo</span><div class="seg" id="pvDev"><button type="button" data-v="pc" class="on">PC</button><button type="button" data-v="mob">Celular</button></div></div><div class="pv-site" id="pvSite"><iframe id="pvIf" src="index.html" title="Prévia do site" loading="lazy"></iframe></div></div></div></div>

  <div class="panel" id="lGame"><h3>Tela de entrega no jogo</h3><p class="help">É o cartão que o jogador vê quando a compra cai na conta. A prévia abaixo é do tamanho real em proporção à tela escolhida, por cima de um print da cidade. Também dá para ajustar dentro do jogo com <b>/cohab2_tela</b> (precisa da permissão <code>command.cohab2_tela</code>).</p>
    <div class="gm-res"><span class="help" style="margin:0">Tela do jogador:</span><div class="seg" id="resSeg">${RESOS.map(([w, h]) => `<button type="button" data-v="${w}x${h}" class="${res[0] === w && res[1] === h ? 'on' : ''}">${h === 2160 ? '4K' : w === 2560 && h === 1080 ? 'Ultrawide' : h + 'p'}</button>`).join('')}</div><b id="resTxt"></b></div>
    <div class="gm-stage" id="gmStage"><div class="gm-hud cash">$ 12.480</div><div class="gm-hud map"></div><div class="gm-hud hp"><i></i><i></i></div><iframe id="gmIf" src="${nuiUrl}" title="Prévia da tela no jogo" allowtransparency="true"></iframe></div>
    <div class="two" style="margin-top:16px"><div>
      <div class="look-row"><label>Estilo do cartão</label>${seg('style', [['neon', 'Neon'], ['vidro', 'Vidro'], ['compacto', 'Compacto'], ['cinema', 'Cinema (faixa)']], N.style)}</div>
      <div class="look-row"><label>Posição na tela</label><div class="posgrid" id="posG">${['tl', 'tc', 'tr', 'ml', 'mc', 'mr', 'bl', 'bc', 'br'].map(k => `<button type="button" data-v="${k}" class="${N.pos === k ? 'on' : ''}" title="${k}"></button>`).join('')}</div></div>
      <div class="look-row"><label>Cor</label><div class="colors"><label><input type="checkbox" id="nColOn" ${N.color ? 'checked' : ''}> Cor fixa</label><input type="color" id="nCol" value="${N.color || '#ffae2b'}"><span class="hint">Desligado: cada pacote usa a cor do nível (bronze, ouro...).</span></div></div>
      <div class="look-row"><label>Anúncio para a cidade</label>${seg('annPos', [['top', 'No topo'], ['bottom', 'Embaixo']], N.annPos)}</div>
    </div><div>
      ${rg('scale', 'Tamanho', 40, 180, '%')}${rg('width', 'Largura', 300, 700, 'px')}${rg('mx', 'Distância da borda', 0, 20, '')}${rg('my', 'Subir / descer', -40, 40, '')}${rg('seconds', 'Tempo na tela', 4, 30, 's')}${rg('volume', 'Volume do som', 0, 100, '%')}${rg('annScale', 'Tamanho do anúncio', 50, 160, '%')}
      <div class="colors" style="margin-top:6px"><label><input type="checkbox" data-c="sound" ${N.sound ? 'checked' : ''}> Som</label><label><input type="checkbox" data-c="particles" ${N.particles ? 'checked' : ''}> Confete</label><label><input type="checkbox" data-c="annOn" ${N.annOn ? 'checked' : ''}> Anúncio para todos</label></div>
      <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap"><button type="button" class="btn ghost sm" id="gmPlay">Ver animação</button><button type="button" class="btn ghost sm" id="gmReset">Voltar ao padrão</button></div>
    </div></div>
    ${N.at ? `<p class="help" style="margin:12px 0 0">Última alteração: ${dt(N.at)}.</p>` : ''}${MODE === 'github' && !remote() ? '<p class="help" style="margin:8px 0 0">O jogo lê esse ajuste pelo servidor da loja. Sem conectá-lo (aba Financeiro), ele chega pelo site.json em até 1 minuto.</p>' : ''}
  </div>

  <div class="panel" id="lAdm"><h3>Este painel</h3><p class="help">Vale só para você, neste navegador.</p>
    <div class="look-row"><label>Tema do painel</label>${seg('admTheme', [['site', 'Igual ao site'], ...THEMES.map(t => [t[0], t[1]])], P.theme || 'site')}</div>
    <div class="look-row"><label>Densidade</label>${seg('admDens', [['padrao', 'Confortável'], ['compacto', 'Compacta']], P.dens)}</div>
    <div class="look-row"><label>Menu lateral</label>${seg('admSide', [['padrao', 'Com nomes'], ['icones', 'Só ícones']], P.side)}</div>
  </div>
  <div class="look-save" id="lkBar" hidden><span>Alterações não publicadas</span><button type="button" class="btn ghost sm" id="lkUndo">Desfazer</button><button type="button" class="btn sm" id="lkSave">Publicar aparência</button></div>`;

  const dirtyOn = () => { dirtyL = true; $('#lkBar').hidden = false; };
  const pv = $('#pvIf'), gm = $('#gmIf');
  const sendSite = () => pv.contentWindow?.postMessage({ type: 'c2look', look: L, accent: D.settings.accent }, location.origin);
  const fitSite = () => { const box = $('#pvSite'); if (!box.classList.contains('mob')) pv.style.transform = `scale(${box.clientWidth / 1440})`; };
  pv.onload = () => { sendSite(); fitSite(); };
  const fitGame = () => { const st = $('#gmStage'), [w, h] = res; st.style.aspectRatio = w + '/' + h; gm.style.width = w + 'px'; gm.style.height = h + 'px'; gm.style.transform = `scale(${st.clientWidth / w})`; $('#resTxt').textContent = w + ' × ' + h; };
  const sendGame = replay => gm.contentWindow?.postMessage({ type: 'layout', layout: N, replay }, '*');
  gm.onload = () => { fitGame(); sendGame(); if (sample) gm.contentWindow.postMessage({ type: 'delivery', ...sample, hold: true }, '*'); };
  addEventListener('resize', () => { if (tab === 'look') { fitSite(); fitGame(); } });
  fitGame(); requestAnimationFrame(fitSite);

  $('#tab').onclick = e => {
    const th = e.target.closest('[data-th]');
    if (th) { L.theme = th.dataset.th; delete L.main; delete L.accent; $$('#thList .th-card').forEach(x => x.classList.toggle('on', x === th)); sendSite(); return dirtyOn(); }
    const sn = e.target.closest('[data-sn]'); if (sn) { $$('#lNav a').forEach(x => x.classList.toggle('on', x === sn)); $('#' + sn.dataset.sn).scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    const b = e.target.closest('.seg button, .posgrid button'); if (!b) return;
    const box = b.parentElement, g = box.dataset.g || box.id;
    [...box.children].forEach(x => x.classList.toggle('on', x === b));
    const v = b.dataset.v;
    if (g === 'pvDev') { $('#pvSite').classList.toggle('mob', v === 'mob'); pv.style.transform = ''; fitSite(); return; }
    if (g === 'resSeg') { res = v.split('x').map(Number); localStorage.setItem('c2_res', JSON.stringify(res)); fitGame(); return; }
    if (g === 'admTheme' || g === 'admDens' || g === 'admSide') { const p = admPref(); p[{ admTheme: 'theme', admDens: 'dens', admSide: 'side' }[g]] = v; localStorage.setItem('c2_adm', JSON.stringify(p)); admLook(); return; }
    if (g === 'posG' || g === 'style' || g === 'annPos') { N[g === 'posG' ? 'pos' : g] = v; sendGame(true); return dirtyOn(); }
    if (LOOK_OPTS[g]) { L[g] = v; sendSite(); dirtyOn(); }
  };
  $('#tab').oninput = e => {
    const t = e.target;
    if (t.dataset.n) { N[t.dataset.n] = Number(t.value); $('#o_' + t.dataset.n).textContent = t.value + t.dataset.u; sendGame(t.dataset.n === 'width'); return dirtyOn(); }
    if (t.dataset.c) { N[t.dataset.c] = t.checked; sendGame(); return dirtyOn(); }
    if (t.id === 'nCol' || t.id === 'nColOn') { N.color = $('#nColOn').checked ? $('#nCol').value : ''; sendGame(true); return dirtyOn(); }
    if (t.id === 'lMain') { L.main = t.value; sendSite(); return dirtyOn(); }
    if (t.id === 'lAcc') { L.accent = t.value; sendSite(); return dirtyOn(); }
  };
  $('#lClr').onclick = () => { delete L.main; delete L.accent; sendSite(); dirtyOn(); };
  $('#gmPlay').onclick = () => { if (sample) gm.contentWindow.postMessage({ type: 'delivery', ...sample, hold: false }, '*'); else sendGame(true); gm.contentWindow.postMessage({ type: 'announce', player: 'Jogador', title: sample?.title || 'VIP Ouro', city: D.settings.serverName || 'COHAB 2', color: sample?.color }, '*'); };
  $('#gmReset').onclick = () => { Object.assign(N, NUI_DEF); look.keep = { L, N }; dirtyOn(); renderKeep(); };
  $('#lkUndo').onclick = () => look();
  $('#lkSave').onclick = async () => {
    const btn = $('#lkSave'); btn.disabled = true;
    try { await api('/api/admin/settings', 'PUT', { look: L, nui: { ...N, at: Date.now() } }); await reload(); admLook(); toast('Aparência publicada. O site muda em cerca de 1 minuto e o jogo na próxima busca do resource.'); look(); }
    catch (err) { toast(err.message, 1); btn.disabled = false; }
  };
  function renderKeep() { // redesenha os controles mantendo o que já foi mexido
    const keep = { ...N }; $$('[data-n]').forEach(r => { r.value = keep[r.dataset.n]; $('#o_' + r.dataset.n).textContent = r.value + r.dataset.u; });
    $$('[data-c]').forEach(c => (c.checked = !!keep[c.dataset.c]));
    $$('.seg[data-g=style] button').forEach(x => x.classList.toggle('on', x.dataset.v === keep.style));
    $$('#posG button').forEach(x => x.classList.toggle('on', x.dataset.v === keep.pos));
    $('#nColOn').checked = !!keep.color; sendGame(true);
  }
  addEventListener('beforeunload', e => { if (dirtyL && tab === 'look') e.preventDefault(); }, { once: true });
}

/* ============================================================ configurações */
function settings() {
  const s = D.settings;
  const f = (k, label, ph = '', full) => `<div class="field ${full ? 'full' : ''}"><label>${label}</label><input name="${k}" value="${esc(s[k] ?? '')}" placeholder="${esc(ph)}"></div>`;
  $('#tab').innerHTML = `<nav class="subnav" id="sNav">${[['sId', 'Identidade'], ['sLinks', 'Links e redes'], ['sStore', 'Loja'], ['sNotif', 'Notificações']].map(([k, v], i) => `<a data-sn="${k}" class="${i ? '' : 'on'}">${v}</a>`).join('')}</nav>
  <form id="sf">
    <div class="panel" id="sId"><h3>Identidade</h3><div class="form-grid">
      ${f('serverName', 'Nome da cidade')}${f('tagline', 'Subtítulo curto (abaixo do nome)')}
      ${f('subtitle', 'Frase do topo do site', '', 1)}${f('announcement', 'Aviso (faixa amarela e letreiro)', '', 1)}
      <div class="field"><label>Logo completa (com o nome)</label><div class="img-pick"><img src="${esc(s.logo)}" id="logoPrev" style="width:120px;object-fit:contain;background:#000"><input type="file" accept="image/*" id="logoIn"><input type="hidden" name="logo" value="${esc(s.logo)}"></div></div>
      <div class="field"><label>Emblema (ícone sem o nome)</label><div class="img-pick"><img src="${esc(s.emblem || 'assets/emblema.png')}" id="emPrev" style="object-fit:contain;background:#000"><input type="file" accept="image/*" id="emIn"><input type="hidden" name="emblem" value="${esc(s.emblem || 'assets/emblema.png')}"></div></div>
      <div class="field full"><label>Imagem de fundo da abertura (opcional: troque por outro print da cidade). Sem imagem, fica o print padrão da favela.</label><div class="img-pick"><img src="${esc(s.heroImage || '')}" id="heroPrev" style="width:120px;object-fit:cover;background:#000" ${s.heroImage ? '' : 'hidden'}><input type="file" accept="image/*" id="heroIn"><input type="hidden" name="heroImage" value="${esc(s.heroImage || '')}">${s.heroImage ? '<button type="button" class="mini bad" id="heroRm">Remover imagem</button>' : ''}</div></div>
      <div class="field"><label>Cor de destaque (sirene)</label><input name="accent" type="color" value="${esc(s.accent || '#ff2a2a')}" style="height:50px;padding:4px"></div>
      ${f('footer', 'Rodapé (crédito)')}${f('footerUrl', 'Link do crédito do rodapé', 'https://delmondesstore.squareweb.app/')}
      <label class="toggle"><input type="checkbox" name="heroStats" ${s.heroStats !== false ? 'checked' : ''}> Mostrar números no topo</label>
    </div></div>
    <div class="panel" id="sLinks"><h3>Links e redes</h3><div class="form-grid">
      ${f('connectUrl', 'Endereço de conexão (cfx.re/join/xxxx ou IP:porta)', 'cfx.re/join/abc123')}${f('discordUrl', 'Discord', 'https://discord.gg/...')}
      ${whStatus()}
      <div class="field full"><label>Webhook do Discord (avisos e compras) ${MODE === 'github' ? (remote() ? '· vai também para o servidor da loja' : '· fica salvo só neste navegador até conectar o servidor da loja') : ''}</label><input name="${MODE === 'github' ? '_webhook' : 'discordWebhook'}" value="${esc(MODE === 'github' ? (remote() ? (D.remote?.discordWebhook || localStorage.getItem('c2_webhook') || '') : (localStorage.getItem('c2_webhook') || '')) : (s.discordWebhook || ''))}" placeholder="https://discord.com/api/webhooks/..." autocomplete="off"><small style="color:var(--dim)">No Discord: Configurações do canal → Integrações → Webhooks → Novo webhook → Copiar URL. <a href="#" id="whTest" style="color:var(--sodium)">Testar</a></small></div>
      ${f('instagramUrl', 'Instagram')}${f('tiktokUrl', 'TikTok')}${f('youtubeUrl', 'YouTube')}${MODE === 'github' ? f('fivemCode', 'Código do servidor FiveM (cfx.re/join/...)', 'abc123') : f('publicUrl', 'Endereço público do site', 'https://seusite.com')}
    </div></div>
    <div class="panel" id="sStore"><h3>Loja</h3><div class="form-grid">
      <label class="toggle full"><input type="checkbox" name="storeOpen" ${s.storeOpen !== false ? 'checked' : ''}> Loja aberta</label>
      ${f('storeNotice', 'Texto do topo da loja', '', 1)}
      <div class="field full"><label>Onde buscar sugestões de imagem dos veículos (use {model})</label><input name="vehicleImageUrl" value="${esc(s.vehicleImageUrl ?? VEH_IMG)}" placeholder="${VEH_IMG}"><small>Só sugere: nada vai para a loja sem você conferir em Itens do jogo. Carro de mod (addon) não tem sugestão: envie a imagem.</small></div>
      <div class="field full"><label>Onde buscar sugestões de imagem dos itens (opcional, use {item})</label><input name="itemImageUrl" value="${esc(s.itemImageUrl || '')}" placeholder="ex.: https://seu-cdn.com/inventario/{item}.png"><small>Se o inventário da sua base tem as imagens num endereço público, coloque aqui. Senão, envie a imagem de cada item.</small></div>
      ${MODE === 'github' ? `<div class="field full"><label>Servidor da loja (onde roda o pagamento do Mercado Pago e a entrega)</label><div class="keyline"><input name="apiUrl" value="${esc(s.apiUrl || '')}" placeholder="https://loja.seudominio.com.br" style="color:var(--txt);font-family:var(--body)"><button type="button" class="mini y" id="apiTest">Testar</button></div><small>O endereço do Worker da Cloudflare (ex.: https://cohab2-loja.SEU-NOME.workers.dev) ou da VPS. O site continua aqui no GitHub e as compras, o Mercado Pago e as entregas passam por esse servidor. Vazio = loja mostra "pagamento em manutenção".</small><div id="apiOut" class="help" style="margin:6px 0 0"></div></div>` : `<p class="help full" style="margin:0">Mercado Pago, formas de pagamento e Pix ficam na aba <b>Financeiro</b>, que só o dono acessa.</p>`}

    </div></div>
    <div class="panel" id="sNotif"><h3>Notificações de compra e entrega</h3>
      <p class="help">Quando o resource confirma que a compra caiu na conta, o site avisa no <b>Discord da cidade</b> e o jogador vê uma <b>tela exclusiva da COHAB 2</b> no jogo, com som e a lista do que recebeu. Tamanho, posição e estilo dessa tela ficam em <a href="#" data-go="look" style="color:var(--sodium)">Aparência → Tela no jogo</a>.${MODE === 'github' && !remote() ? ' Conecte o servidor da loja (aba Financeiro) para os avisos automáticos funcionarem.' : ''}</p>
      <div class="form-grid">
        <label class="toggle"><input type="checkbox" name="notifyPaid" ${s.notifyPaid !== false ? 'checked' : ''}> Avisar no Discord quando o pagamento for aprovado</label>
        <label class="toggle"><input type="checkbox" name="notifyDiscord" ${s.notifyDiscord !== false ? 'checked' : ''}> Avisar no Discord quando cair no jogo</label>
        <label class="toggle"><input type="checkbox" name="announceInGame" ${s.announceInGame !== false ? 'checked' : ''}> Anunciar no topo da tela de todos na cidade</label>
        <label class="toggle"><input type="checkbox" name="discordShowPlayer" ${s.discordShowPlayer !== false ? 'checked' : ''}> Mostrar nome e ID do jogador no Discord</label>
        <label class="toggle"><input type="checkbox" name="discordShowValue" ${s.discordShowValue ? 'checked' : ''}> Mostrar o valor pago no Discord</label>
        ${MODE === 'server' || remote() ? `<div class="field full"><label>Webhook do canal de entregas${MODE === 'github' ? ' (fica guardado no servidor da loja, não no GitHub)' : ' (opcional: vazio usa o webhook de avisos acima)'}</label><input name="deliveryWebhook" value="${esc((MODE === 'github' ? D.remote?.deliveryWebhook : s.deliveryWebhook) || '')}" placeholder="https://discord.com/api/webhooks/..." autocomplete="off"></div>` : ''}
        <div class="field"><label>Título no Discord</label><input name="deliveryTitle" value="${esc(s.deliveryTitle || '')}" placeholder="{pacote}"></div>
        <div class="field"><label>Mensagem no Discord</label><input name="deliveryMessage" value="${esc(s.deliveryMessage || '')}" placeholder="**{jogador}** acabou de receber o pacote direto na conta. Valeu por fortalecer a {cidade}!"></div>
        <p class="help full" style="margin:0">Use <b>{jogador}</b>, <b>{pacote}</b> e <b>{cidade}</b> nos textos.</p>
      </div>
      <div class="nprev" id="nprev"></div>
      ${MODE === 'server' || remote() ? '<div style="margin-top:14px"><button type="button" class="btn ghost sm" id="ntTest">Enviar exemplo no Discord</button></div>' : ''}
    </div>
    <div class="dirty-bar" id="sfBar" hidden><span>Alterações não salvas · Ctrl+S</span><button class="btn ghost sm" type="button" id="sfUndo">Desfazer</button><button class="btn sm" type="submit">Salvar configurações</button></div></form>`;
  $('#sf').addEventListener('input', () => { $('#sfBar').hidden = false; });
  $('#sf').addEventListener('change', () => { $('#sfBar').hidden = false; });
  $('#sfUndo').onclick = () => settings();
  $('#sNav').onclick = e => { const a = e.target.closest('[data-sn]'); if (!a) return; $$('#sNav a').forEach(x => x.classList.toggle('on', x === a)); $('#' + a.dataset.sn).scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  $('#apiTest')?.addEventListener('click', async () => {
    const u = $('#sf [name=apiUrl]').value.trim().replace(/\/+$/, ''), out = $('#apiOut');
    if (!/^https:\/\//.test(u)) { out.innerHTML = '<span style="color:#ff7070">Use um endereço com https:// (o GitHub Pages bloqueia http).</span>'; return; }
    out.textContent = 'Testando...';
    try {
      const j = await (await fetch(u + '/api/public', { cache: 'no-store' })).json();
      const m = j.settings?.payMethods || [];
      out.innerHTML = m.includes('manual') || !m.length ? '<span style="color:var(--sodium)">Servidor respondeu, mas o Mercado Pago ainda não foi configurado nele (Access Token).</span>' : `<span style="color:var(--ok)">Conectado! Pagamentos ativos: ${m.map(x => x === 'pix' ? 'Pix' : 'Cartão/boleto').join(' e ')}. ${j.packages?.length || 0} pacotes no servidor.</span>`;
    } catch { out.innerHTML = '<span style="color:#ff7070">Não respondeu. Confira o endereço (ex.: https://cohab2.SEU-NOME.workers.dev) e se a publicação na Cloudflare terminou.</span>'; }
  });
  $('#whPaidTest')?.addEventListener('click', async () => {
    try { await api('/api/admin/test-notify', 'POST', { kind: 'paid', settings: {} }); toast('Aviso de compra de teste enviado. Confira o canal.'); await reload(); settings(); } catch (err) { toast(err.message, 1); }
  });
  const prevN = () => {
    const g = n => $(`#sf [name=${n}]`), on = n => g(n)?.checked;
    const pk = (D.packages || []).find(x => (x.actions || []).length) || { name: 'VIP Ouro', actions: [] };
    const items = (pk.actions || []).map(x => x.type === 'money' ? 'R$ ' + Number(x.value).toLocaleString('pt-BR') + ' no banco' : ((D.catalog || {})[{ item: 'items', vehicle: 'vehicles', group: 'groups', command: 'commands' }[x.type]] || []).find(c => c.code === String(x.value))?.label || x.value);
    const city = g('serverName').value || 'COHAB 2', player = 'Jogador Exemplo';
    const fill = t => esc(t).replace(/\{jogador\}/g, player).replace(/\{pacote\}/g, esc(pk.name)).replace(/\{cidade\}/g, esc(city)).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
    const tc = { bronze: '#d58a4e', prata: '#dfe5ee', ouro: '#ffcf4a', diamante: '#7fe3ff', cash: '#38e08a', car: '#ff4a4a' }[pk.tier] || '#ffae2b';
    const em = esc(g('emblem')?.value || 'assets/emblema.png');
    const ic = t => window.C2I.svg({ money: 'money', group: 'crown', vehicle: 'car', item: 'bag', command: 'star' }[t] || 'bag');
    $('#nprev').innerHTML = `<div><p class="help" style="margin:10px 0 8px">Prévia no Discord${on('notifyDiscord') ? '' : ' (desligado)'}</p>
      <div class="dc" style="${on('notifyDiscord') ? '' : 'opacity:.4'}"><img src="${em}" alt=""><div style="min-width:0;flex:1"><span class="dc-n">${esc(city)} · Loja oficial<em>APP</em> <small>Hoje às 23:30</small></span>
      <div class="dc-e" style="border-left-color:${tc}"><img class="th" src="${em}" alt=""><span class="a"><img src="${em}" alt="">ENTREGA CONFIRMADA NA CIDADE</span><span class="t">${fill(g('deliveryTitle').value || '{pacote}').toUpperCase()}</span><span style="padding-right:70px">${fill(g('deliveryMessage').value || '**{jogador}** acabou de receber o pacote direto na conta. Valeu por fortalecer a {cidade}!')}</span>
      <span class="f"><b>Liberado na conta</b><span class="dc-code">${items.map(i => '<i>+ ' + esc(i) + '</i>').join('') || '<i>+ itens do pacote</i>'}</span></span>
      <div class="dc-row">${on('discordShowPlayer') ? `<span class="f"><b>Jogador</b><strong>${player}</strong></span><span class="f"><b>Passaporte</b><code>#1</code></span>` : ''}<span class="f"><b>Pedido</b><code>C2-AB12</code></span>${on('discordShowValue') ? `<span class="f"><b>Valor</b><strong>${BRL(pk.price)}</strong></span>` : ''}</div>
      <img class="dc-img" src="assets/discord-entrega.jpg" alt=""><span class="ft"><img src="${em}" alt="">Entrega automática · ${esc(city)} · hoje às 23:30</span></div></div></div></div>
      <div><p class="help" style="margin:10px 0 8px">Prévia no jogo</p><div class="gm" style="--c:${tc}">${on('announceInGame') ? `<div class="gm-ann"><img src="${em}" alt=""><span><small>NOVO APOIADOR</small><b>Outro jogador</b> garantiu <b>${esc(pk.name)}</b></span></div>` : ''}
      <div class="gm-card"><div class="gm-top"><img src="${em}" alt=""><div><small>LOJA OFICIAL · ${esc(city.toUpperCase())}</small><b>Entrega <span>confirmada</span></b></div></div><p><small>PACOTE LIBERADO</small>${esc(pk.name)}</p>
      <ul>${(pk.actions || []).slice(0, 4).map((x, n) => `<li>${ic(x.type)}<span>${esc(items[n] || '')}</span></li>`).join('')}</ul></div></div></div>`;
  };
  prevN(); $('#sf').addEventListener('input', prevN); $('#sf').addEventListener('change', prevN);
  $('#ntTest')?.addEventListener('click', async () => {
    const b = Object.fromEntries(new FormData($('#sf'))); ['notifyDiscord', 'discordShowPlayer', 'discordShowValue'].forEach(k => (b[k] = !!b[k]));
    if (!b.deliveryWebhook && !b.discordWebhook && !b._webhook) return toast('Cole um webhook do Discord primeiro', 1);
    try { await api('/api/admin/test-notify', 'POST', { settings: { deliveryWebhook: b.deliveryWebhook, discordWebhook: b.discordWebhook || b._webhook, deliveryTitle: b.deliveryTitle, deliveryMessage: b.deliveryMessage, discordShowPlayer: b.discordShowPlayer, discordShowValue: b.discordShowValue, serverName: b.serverName } }); toast('Exemplo enviado no Discord'); } catch (err) { toast(err.message, 1); }
  });
  $('#logoIn').onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    const data = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(file); });
    try { const { url } = await api('/api/admin/upload', 'POST', { data }); $('#sf [name=logo]').value = url; $('#logoPrev').src = url; } catch (err) { toast(err.message, 1); }
  };
  $('#whTest').onclick = async e => {
    e.preventDefault();
    const inp = $('#sf [name=_webhook]') || $('#sf [name=discordWebhook]'); const v = inp.value.trim();
    if (!v) return toast('Cole o webhook primeiro', 1);
    const old = D.settings.discordWebhook, oldL = localStorage.getItem('c2_webhook');
    if (MODE === 'github') localStorage.setItem('c2_webhook', v); else D.settings.discordWebhook = v;
    if (await postDiscord('✅ Teste do painel', 'O site da ' + (D.settings.serverName || 'cidade') + ' está conectado neste canal.', '')) toast('Mensagem de teste enviada no Discord');
    if (MODE === 'github') { if (oldL !== null) localStorage.setItem('c2_webhook', oldL); else localStorage.removeItem('c2_webhook'); } else D.settings.discordWebhook = old;
  };
  $('#heroIn').onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    const data = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(file); });
    try { toast('Enviando imagem...'); const { url } = await api('/api/admin/upload', 'POST', { data }); $('#sf [name=heroImage]').value = url; $('#heroPrev').src = url; $('#heroPrev').hidden = false; toast('Imagem enviada. Salve as configurações.'); } catch (err) { toast(err.message, 1); }
  };
  $('#heroRm')?.addEventListener('click', () => { $('#sf [name=heroImage]').value = ''; $('#heroPrev').hidden = true; toast('Imagem removida. Salve as configurações.'); });
  $('#emIn').onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    const data = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(file); });
    try { const { url } = await api('/api/admin/upload', 'POST', { data }); $('#sf [name=emblem]').value = url; $('#emPrev').src = url; } catch (err) { toast(err.message, 1); }
  };
  $('#sf').onsubmit = async e => {
    e.preventDefault();
    const b = Object.fromEntries(new FormData(e.target));
    b.storeOpen = !!b.storeOpen; b.heroStats = !!b.heroStats;
    if ('apiUrl' in b) b.apiUrl = b.apiUrl.trim().replace(/\/+$/, '');
    for (const k of ['notifyDiscord', 'notifyPaid', 'announceInGame', 'discordShowPlayer', 'discordShowValue']) b[k] = !!b[k];
    if ('_webhook' in b) {
      const v = b._webhook.trim(); localStorage.setItem('c2_webhook', v);
      if (remote()) {
        b.discordWebhook = v; b.deliveryWebhook ??= D.remote?.deliveryWebhook || '';
        const clear = [];
        if (!v && D.remote?.discordWebhook) { if (confirm('O campo do webhook está vazio. Quer APAGAR o webhook gravado no servidor da loja? (as compras deixam de ser avisadas)')) clear.push('discordWebhook'); }
        if (!b.deliveryWebhook && D.remote?.deliveryWebhook && confirm('Apagar também o webhook do canal de entregas?')) clear.push('deliveryWebhook');
        if (clear.length) b.clear = clear;
      } else if (v) toast('Webhook salvo só neste navegador: conecte o servidor da loja (Financeiro) para os avisos de compra funcionarem.', 1);
      delete b._webhook;
    }
    if (b.fivemCode) b.fivemCode = b.fivemCode.replace(/^.*cfx\.re\/join\//, '').trim();
    try { await api('/api/admin/settings', 'PUT', b); await reload(); settings(); toast('Configurações salvas'); } catch (err) { toast(err.message, 1); }
  };
}

/* ============================================================ equipe e backup */
/* ============================================================ conexão do painel do GitHub com o servidor da loja (token) */
const remote = () => { try { return JSON.parse(localStorage.getItem('c2_remote') || 'null'); } catch { return null; } };
async function rapi(path, method = 'GET', body) {
  const R = remote(); if (!R) throw new Error('Conecte ao servidor da loja');
  const r = await fetch(R.url + path, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + R.token }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) { localStorage.removeItem('c2_remote'); applyRemoteTabs(); throw new Error('A conexão com o servidor da loja expirou. Entre de novo.'); }
  if (!r.ok) throw new Error(j.error || 'Erro ' + r.status);
  return j;
}
const sapi = (path, method, body) => MODE === 'server' ? api(path, method, body) : rapi(path, method, body);
async function syncRemote() {
  if (MODE !== 'github' || !remote()) return;
  const R = remote();
  if (D.settings.apiUrl && R.url !== D.settings.apiUrl.replace(/\/+$/, '')) { localStorage.removeItem('c2_remote'); return; }
  try {
    const d = await rapi('/api/admin/data');
    Object.assign(D, { orders: d.orders || [], coupons: d.coupons || [], log: d.log || [], users: d.users || [], perms: d.perms, remote: d.settings || {} });
    D.settings.mpConfigured = !!d.settings?.mpConfigured;
    if (d.status?.lastSeen) D.status = { ...D.status, ...d.status, online: d.status.online || D.status.online };
    R.me = d.me; localStorage.setItem('c2_remote', JSON.stringify(R));
  } catch {}
}
function applyRemoteTabs() {
  if (MODE !== 'github') return;
  const on = !!remote();
  for (const t of ['orders', 'sales', 'vips']) { const a = $(`[data-t=${t}]`); if (a) a.style.display = on ? '' : 'none'; }
  const me = remote()?.me;
  $('#meMode').textContent = on ? 'GitHub + loja' + (me ? ' · ' + (ROLE_NAME[me.role] || 'Staff') : '') : 'GitHub Pages';
  navKeys();
}
function remoteGate(after, why) {
  const url = (D.settings.apiUrl || '').replace(/\/+$/, '');
  if (!url) return `<div class="panel lock-card">${window.C2I.svg('lock')}<div><h3>Servidor da loja não informado</h3><p class="help" style="margin:0">${why} fica guardado no servidor da loja (VPS), nunca no GitHub, porque o GitHub é público. Coloque o endereço em <b>Configurações → Servidor da loja</b>.</p><button class="btn sm" data-go="settings" style="margin-top:12px">Abrir Configurações</button></div></div>`;
  return `<form class="panel lock-card" id="rmF">${window.C2I.svg('lock')}<div style="flex:1;min-width:0"><h3>Entrar no servidor da loja</h3>
    <p class="help">${why} fica guardado em <b>${esc(url)}</b>. Entre com o usuário <b>dono</b> desse servidor.</p>
    <div class="form-grid"><div class="field"><label>Usuário</label><input name="user" required autocomplete="username"></div><div class="field"><label>Senha</label><input name="pass" type="password" required autocomplete="current-password"></div></div>
    <div class="err" id="rmErr"></div><button class="btn sm">Entrar</button></div></form>`;
}
function bindRemoteGate(after) {
  $('#rmF')?.addEventListener('submit', async e => {
    e.preventDefault(); $('#rmErr').textContent = 'Conectando...';
    const url = D.settings.apiUrl.replace(/\/+$/, ''), f = Object.fromEntries(new FormData(e.target));
    try {
      const r = await fetch(url + '/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...f, bearer: true }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.token) throw new Error(j.error || 'Servidor antigo ou fora do ar. Atualize o site na VPS.');
      localStorage.setItem('c2_remote', JSON.stringify({ url, token: j.token, me: j.me })); await syncRemote(); applyRemoteTabs(); toast('Conectado ao servidor da loja'); after();
    } catch (err) { $('#rmErr').textContent = err.message === 'Failed to fetch' ? 'O servidor não respondeu. Confira se está no ar com HTTPS.' : err.message; }
  });
}

/* ============================================================ financeiro (só o dono) */
async function finance() {
  if (MODE === 'github' && !remote()) { $('#tab').innerHTML = remoteGate(finance, 'O Access Token do Mercado Pago'); bindRemoteGate(finance); return; }
  if (MODE === 'github' && remote().me?.role !== 'owner') { $('#tab').innerHTML = `<div class="panel lock-card">${window.C2I.svg('lock')}<div><h3>Só o dono</h3><p class="help" style="margin:0">Você entrou como <b>${esc(ROLE_NAME[remote().me?.role] || 'Staff')}</b>. O financeiro é exclusivo do dono da cidade.</p></div></div>`; return; }
  $('#tab').innerHTML = '<div class="panel"><p class="help" style="margin:0">Carregando...</p></div>';
  let F; try { F = await sapi('/api/admin/finance'); } catch (err) { $('#tab').innerHTML = `<div class="panel"><p class="err">${esc(err.message)}</p></div>`; return; }
  const methods = F.mpConfigured ? [F.payPix && 'Pix no site', F.payCheckout && 'Cartão/boleto'].filter(Boolean).join(' e ') : 'Pix manual (staff aprova)';
  $('#tab').innerHTML = `
    <div class="fin-hero ${F.mpConfigured ? 'on' : ''}">
      <div class="fin-logo">${window.C2I.svg('pix')}</div>
      <div style="flex:1;min-width:0"><small>MERCADO PAGO</small><b>${F.mpConfigured ? 'Conectado' : 'Não conectado'}</b>
        <span>${F.mpConfigured ? `Token ${esc(F.mpHint)} · modo <b>${esc(F.mpMode)}</b>` : 'Sem o token, o pedido fica aguardando a staff aprovar o Pix na mão.'}</span><span id="finAcc"></span></div>
      <div class="fin-tags"><span class="st ${F.mpConfigured ? 'delivered' : 'pending'}">${esc(methods)}</span>${F.mpMode === 'teste' ? '<span class="st pending">Modo teste: não cobra de verdade</span>' : ''}</div>
    </div>
    <div class="two">
      <form class="panel" id="mpF"><h3>${F.mpConfigured ? 'Trocar o token' : 'Conectar o Mercado Pago'}</h3>
        <ol class="fin-steps"><li>Entre em <a href="https://www.mercadopago.com.br/developers/panel/app" target="_blank" rel="noopener">mercadopago.com.br/developers</a> com a conta que vai <b>receber</b> o dinheiro.</li><li>Abra (ou crie) uma aplicação e vá em <b>Credenciais de produção</b>.</li><li>Copie o <b>Access Token</b> (começa com APP_USR-) e cole aqui.</li></ol>
        <div class="field"><label>Access Token</label><input name="mpAccessToken" type="password" autocomplete="off" placeholder="${F.mpConfigured ? 'Deixe vazio para manter o atual' : 'APP_USR-...'}"></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button type="button" class="btn ghost sm" id="mpTest">Testar</button><button class="btn sm">Salvar token</button>${F.mpConfigured ? '<button type="button" class="btn ghost sm" id="mpOff" style="color:#ff7070">Desconectar</button>' : ''}</div>
        <div id="mpOut" class="help" style="margin:10px 0 0"></div>
      </form>
      <form class="panel" id="payF"><h3>Formas de pagamento</h3>
        <label class="pay-row"><input type="checkbox" name="payPix" ${F.payPix ? 'checked' : ''}><span>${window.C2I.svg('pix')}<b>Pix no site</b><small>QR Code e copia e cola na tela do pedido. Aprova em segundos.</small></span></label>
        <label class="pay-row"><input type="checkbox" name="payCheckout" ${F.payCheckout ? 'checked' : ''}><span>${window.C2I.svg('wallet')}<b>Cartão, boleto e saldo</b><small>O jogador paga na página segura do Mercado Pago e volta pro site.</small></span></label>
        <div class="field" style="margin-top:12px"><label>Endereço do site para voltar depois de pagar</label><input name="siteUrl" value="${esc(F.siteUrl)}" placeholder="https://emersonaraujodefreitas.github.io/cohab2/public/"></div>
        <details class="fin-more"><summary>Pix manual (quando o Mercado Pago não estiver conectado)</summary>
          <div class="form-grid" style="margin-top:10px"><div class="field"><label>Chave Pix</label><input name="manualPixKey" value="${esc(F.manualPixKey)}"></div><div class="field"><label>Instrução para o jogador</label><input name="manualPixInstructions" value="${esc(F.manualPixInstructions)}"></div></div></details>
        <button class="btn sm" style="margin-top:14px">Salvar formas de pagamento</button>
      </form>
    </div>
    <div class="panel"><h3>Como o dinheiro vira item no jogo</h3>
      <div class="fin-flow">${[['cart', 'Jogador compra', 'Escolhe o pacote e paga'], ['pix', 'Mercado Pago aprova', 'Avisa o servidor na hora'], ['bolt', 'Pedido vira Pago', 'Entra na fila de entrega'], ['pad', 'Item liberado', 'Cai na conta pelo ID']].map(([i, t, d], n) => `<div class="ff">${window.C2I.svg(i)}<b>${t}</b><small>${d}</small>${n < 3 ? '<i></i>' : ''}</div>`).join('')}</div>
      <p class="help" style="margin:12px 0 0">O aviso de pagamento chega em <code class="mono">${esc(F.webhookUrl)}</code>. O site já manda esse endereço em cada cobrança, não precisa cadastrar no Mercado Pago.</p></div>`;
  const out = $('#mpOut');
  const showAcc = r => { $('#finAcc').innerHTML = r?.account ? `<br>Conta: <b>${esc(r.account.nickname || r.account.name || r.account.id)}</b>${r.account.email ? ' · ' + esc(r.account.email) : ''}` : ''; };
  if (F.mpConfigured) sapi('/api/admin/finance/test', 'POST', {}).then(showAcc).catch(() => {});
  $('#mpTest').onclick = async () => {
    out.textContent = 'Testando com o Mercado Pago...';
    try { const r = await sapi('/api/admin/finance/test', 'POST', { token: $('#mpF [name=mpAccessToken]').value.trim() }); out.innerHTML = `<span style="color:var(--ok)">Token válido! Conta <b>${esc(r.account.nickname || r.account.name)}</b>${r.account.email ? ' (' + esc(r.account.email) + ')' : ''} · modo ${esc(r.mode)}.</span>`; }
    catch (err) { out.innerHTML = `<span style="color:#ff7070">${esc(err.message)}</span>`; }
  };
  $('#mpF').onsubmit = async e => {
    e.preventDefault(); const t = e.target.mpAccessToken.value.trim(); if (!t) return toast('Cole o Access Token', 1);
    try { await sapi('/api/admin/finance', 'PUT', { mpAccessToken: t }); toast('Mercado Pago conectado'); if (MODE === 'server') await reload(); finance(); } catch (err) { out.innerHTML = `<span style="color:#ff7070">${esc(err.message)}</span>`; }
  };
  $('#mpOff')?.addEventListener('click', async () => {
    if (!confirm('Desconectar o Mercado Pago? As compras voltam para o Pix manual até você conectar de novo.')) return;
    try { await sapi('/api/admin/finance', 'PUT', { mpAccessToken: null }); toast('Mercado Pago desconectado'); if (MODE === 'server') await reload(); finance(); } catch (err) { toast(err.message, 1); }
  });
  $('#payF').onsubmit = async e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    if (!f.payPix && !f.payCheckout) return toast('Deixe pelo menos uma forma de pagamento ligada', 1);
    try { await sapi('/api/admin/finance', 'PUT', { payPix: !!f.payPix, payCheckout: !!f.payCheckout, siteUrl: f.siteUrl.trim(), manualPixKey: f.manualPixKey, manualPixInstructions: f.manualPixInstructions }); toast('Formas de pagamento salvas'); finance(); } catch (err) { toast(err.message, 1); }
  };
}

/* ============================================================ equipe e perfis */
async function team() {
  if (MODE === 'github') {
    const R = remote();
    $('#tab').innerHTML = `<div id="ghTeam"></div>
      <div class="panel"><h3>Backup do site</h3><p class="help">Baixe uma cópia de tudo (regras, loja e configurações). Para voltar uma versão antiga, envie o arquivo de backup.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" id="bkDown">Baixar backup</button><label class="btn ghost sm" style="cursor:pointer">Restaurar backup<input type="file" accept=".json" id="bkUp" hidden></label></div></div>`;
    $('#bkDown').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(GH.site, null, 1)], { type: 'application/json' })); a.download = 'cohab2-site-backup.json'; a.click(); };
    $('#bkUp').onchange = async e => {
      const f = e.target.files[0]; if (!f || !confirm('Restaurar este backup? O conteúdo atual do site será substituído.')) return;
      try { const j = JSON.parse(await f.text()); if (!j.settings || !j.sections) throw new Error('Arquivo de backup inválido'); GH.site = j; await ghSave('Backup restaurado'); await reload(); toast('Backup restaurado'); } catch (err) { toast(err.message, 1); }
    };
    if (!R) { $('#ghTeam').innerHTML = remoteGate(team, 'A equipe (perfis de administrador e staff)'); bindRemoteGate(team); return; }
    try { const d = await rapi('/api/admin/data'); $('#ghTeam').innerHTML = teamHtml(d.users, d.me, d.log || []); bindTeam(d.me, team); } catch (err) { $('#ghTeam').innerHTML = `<div class="panel"><p class="err">${esc(err.message)}</p></div>`; }
    return;
  }
  $('#tab').innerHTML = teamHtml(D.users, D.me, D.log) + (can('backup') ? `<div class="panel"><h3>Backup</h3><p class="help">Baixe tudo (regras, loja, pedidos, configurações e o token do Mercado Pago) antes de reenviar o site para a hospedagem. Guarde em lugar seguro.</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn sm" href="/api/admin/export">Baixar backup</a><label class="btn ghost sm" style="cursor:pointer">Restaurar backup<input type="file" accept=".json" id="imp" hidden></label></div></div>` : '');
  bindTeam(D.me, async () => { await reload(); team(); });
  $('#imp')?.addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f || !confirm('Restaurar este backup? Os dados atuais serão substituídos.')) return;
    try { await api('/api/admin/import', 'POST', JSON.parse(await f.text())); await reload(); toast('Backup restaurado'); team(); } catch (err) { toast(err.message, 1); }
  });
}
function teamHtml(users, me, log) {
  const owner = me.role === 'owner';
  const perms = [['Regras e páginas', 1, 1, 1], ['Loja, pedidos e VIPs', 1, 1, 0], ['FiveM, itens do jogo e configurações', 1, 1, 0], ['Valores dos pedidos', 1, 1, 0], ['Financeiro e Mercado Pago', 1, 0, 0], ['Vendas e faturamento', 1, 0, 0], ['Equipe e backup', 1, 0, 0]];
  return `
    <div class="me-card"><span class="av big">${esc((me.name || me.user || 'S')[0].toUpperCase())}</span><div><small>VOCÊ ESTÁ COMO</small><b>${esc(me.name || me.user)}</b><span class="role r-${esc(me.role)}">${ROLE_NAME[me.role] || 'Staff'}</span></div><p>${esc(ROLE_DESC[me.role] || ROLE_DESC.staff)}</p></div>
    ${owner ? `<div class="two">
      <div class="panel"><div class="panel-h"><h3>Perfis <small>(${users.length})</small></h3><button class="mini ok" id="uNew">+ Novo perfil</button></div>
        <div class="u-list">${users.map(u => `<div class="u-row"><span class="av">${esc((u.name || u.user)[0].toUpperCase())}</span><div><b>${esc(u.name)}</b><small class="mono">${esc(u.user)}</small></div><span class="role r-${esc(u.role)}">${ROLE_NAME[u.role] || 'Staff'}</span>
          ${u.role === 'owner' ? '' : `<button class="mini" data-ue="${esc(u.user)}">Editar</button><button class="mini bad" data-ud="${esc(u.user)}">Remover</button>`}</div>`).join('')}</div></div>
      <div class="panel"><h3>O que cada perfil pode</h3><div class="scroll-x"><table class="tbl perm-tbl"><thead><tr><th></th><th>Dono</th><th>Admin</th><th>Staff</th></tr></thead><tbody>
        ${perms.map(([t, ...v]) => `<tr><td>${t}</td>${v.map(x => `<td>${x ? window.C2I.svg('check') : '<span class="no">—</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
        <p class="help" style="margin:10px 0 0">O dono é único e não pode ser removido. Remover ou trocar a senha de um perfil desconecta ele na hora.</p></div>
    </div>` : ''}
    <div class="two">
      <div class="panel"><h3>Minha senha</h3><form id="pw" class="form-grid">
        <div class="field"><label>Senha atual</label><input name="current" type="password" required autocomplete="current-password"></div>
        <div class="field"><label>Nova senha</label><input name="next" type="password" required minlength="6" autocomplete="new-password"></div>
        <button class="btn sm full">Trocar senha</button></form></div>
      <div class="panel"><h3>Atividade recente</h3><ul class="hist log">${(log || []).slice(0, 10).map(l => `<li><small>${dt(l.at)}</small><span><b>${esc(l.who)}</b>: ${esc(l.what)}</span></li>`).join('') || '<li>Nada ainda.</li>'}</ul></div>
    </div>`;
}
function bindTeam(me, refresh) {
  const users = MODE === 'server' ? D.users : null;
  const form = (u = {}) => openModal(`<h3>${u.user ? 'Editar perfil' : 'Novo perfil'}</h3>
    <form id="uf" class="form-grid">
      <div class="field"><label>Usuário (login)</label><input name="user" required value="${esc(u.user || '')}" ${u.user ? 'readonly' : ''} autocomplete="off" placeholder="ex.: gilmar"></div>
      <div class="field"><label>Nome</label><input name="name" value="${esc(u.name || '')}" placeholder="Como aparece no painel"></div>
      <div class="field full"><label>Perfil</label><div class="role-pick">${['admin', 'staff'].map(r => `<label><input type="radio" name="role" value="${r}" ${(u.role || 'admin') === r ? 'checked' : ''}><span><b>${ROLE_NAME[r]}</b><small>${ROLE_DESC[r]}</small></span></label>`).join('')}</div></div>
      <div class="field full"><label>${u.user ? 'Nova senha (vazio = manter)' : 'Senha (mín. 6)'}</label><input name="pass" type="password" ${u.user ? '' : 'required'} minlength="6" autocomplete="new-password"></div>
      <div class="full" style="display:flex;gap:8px"><button class="btn sm">${u.user ? 'Salvar' : 'Criar perfil'}</button><button type="button" class="btn ghost sm" data-close>Cancelar</button></div>
    </form>`);
  const all = async () => users || (await rapi('/api/admin/data')).users;
  $('#uNew')?.addEventListener('click', () => { form(); bindForm(); });
  $$('[data-ue]').forEach(b => b.addEventListener('click', async () => { const u = (await all()).find(x => x.user === b.dataset.ue); form(u); bindForm(); }));
  $$('[data-ud]').forEach(b => b.addEventListener('click', async () => { if (!confirm('Remover o perfil ' + b.dataset.ud + '? Ele perde o acesso na hora.')) return; try { await sapi('/api/admin/users', 'POST', { remove: b.dataset.ud }); toast('Perfil removido'); refresh(); } catch (err) { toast(err.message, 1); } }));
  function bindForm() { $('#uf').onsubmit = async e => { e.preventDefault(); try { await sapi('/api/admin/users', 'POST', Object.fromEntries(new FormData(e.target))); closeModal(); toast('Perfil salvo'); refresh(); } catch (err) { toast(err.message, 1); } }; }
  $('#pw').onsubmit = async e => { e.preventDefault(); try { await sapi('/api/admin/password', 'POST', Object.fromEntries(new FormData(e.target))); e.target.reset(); toast('Senha alterada'); } catch (err) { toast(err.message, 1); } };
}

/* ============================================================ pré-visualizar */
function publicSnapshot() {
  const base = MODE === 'github' ? clone(GH.site) : { settings: clone(D.settings), sections: clone(D.sections), packages: clone(D.packages), categories: clone(D.categories), content: clone(D.content || {}) };
  for (const k of ['mpAccessToken', 'fivemApiKey', 'discordWebhook', 'mpConfigured']) delete base.settings[k];
  base.content ||= {};
  return base;
}
function openPreview(data, route = '') {
  data._static = MODE === 'github';
  try { localStorage.setItem('c2_preview', JSON.stringify(data)); } catch { return toast('Não deu para preparar a pré-visualização', 1); }
  window.open('./?preview=1#/' + route, '_blank');
}

/* ============================================================ Discord (webhook) */
function webhookUrl() { return MODE === 'github' ? (localStorage.getItem('c2_webhook') || '') : (D.settings.discordWebhook || ''); }
function siteUrl() { const u = MODE === 'github' ? location.href.replace(/admin\.html.*$/, '') : (D.settings.publicUrl || location.origin + '/'); return u.endsWith('/') ? u : u + '/'; }
async function postDiscord(title, description, route = '', color = 0xff2a2a) {
  const url = webhookUrl();
  if (!url) { toast('Configure o webhook do Discord em Configurações', 1); return false; }
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: D.settings.serverName || 'COHAB 2', embeds: [{ title: String(title).slice(0, 250), description: String(description || '').slice(0, 3900), url: siteUrl() + '#/' + route, color, footer: { text: (D.settings.serverName || 'COHAB 2') + ' · site oficial' }, timestamp: new Date().toISOString() }] }) });
    if (!r.ok && r.status !== 204) throw new Error('HTTP ' + r.status);
    return true;
  } catch (e) { toast('Não consegui postar no Discord (' + e.message + '). Confira o webhook.', 1); return false; }
}

/* ============================================================ mudanças nas regras */
function diffRules(oldS, newS) {
  const idx = secs => { const m = new Map(); secs.forEach(s => s.groups.forEach(g => g.rules.forEach(r => m.set(r.id, { r, section: s.name })))); return m; };
  const a = idx(oldS), b = idx(newS), out = [];
  const same = (x, y) => JSON.stringify([x.title, x.body, x.example, x.punishments, x.severity]) === JSON.stringify([y.title, y.body, y.example, y.punishments, y.severity]);
  for (const [id, v] of b) { if (!a.has(id)) out.push({ type: 'added', id, title: v.r.title, section: v.section }); else if (!same(a.get(id).r, v.r)) out.push({ type: 'edited', id, title: v.r.title, section: v.section }); }
  for (const [id, v] of a) if (!b.has(id)) out.push({ type: 'removed', id, title: v.r.title, section: v.section });
  return out;
}

/* ============================================================ páginas do site (editor) */
const PAGES = {
  news: { name: 'Avisos', route: 'avisos', notify: true, title: x => x.title, sub: x => [x.date ? fmtDay(x.date) : '', x.tag, x.pinned ? 'fixado' : ''].filter(Boolean).join(' · '),
    fields: [['title', 'Título', 'text', 1], ['date', 'Data', 'date'], ['tag', 'Etiqueta (ex.: Novidade, Manutenção)', 'text'], ['text', 'Texto', 'textarea', 0, 'full'], ['image', 'Imagem (opcional)', 'image', 0, 'full'], ['pinned', 'Fixar no topo', 'check']],
    blank: () => ({ title: '', date: new Date().toISOString().slice(0, 10), tag: '', text: '', image: '', pinned: false }) },
  events: { name: 'Eventos', route: 'eventos', notify: true, title: x => x.title, sub: x => [fmtDay(x.date), x.time, x.place].filter(Boolean).join(' · '),
    fields: [['title', 'Nome do evento', 'text', 1], ['type', 'Tipo (ex.: Corrida, Invasão, Prefeitura)', 'text'], ['date', 'Data', 'date', 1], ['time', 'Horário', 'time'], ['place', 'Local', 'text'], ['description', 'Descrição', 'textarea', 0, 'full'], ['image', 'Imagem (opcional)', 'image', 0, 'full']],
    blank: () => ({ title: '', type: '', date: '', time: '', place: '', description: '', image: '' }) },
  factions: { name: 'Facções e empregos', route: 'faccoes', title: x => x.name, sub: x => [({ faccao: 'Facção', policia: 'Polícia', saude: 'Saúde', emprego: 'Emprego', outro: 'Outro' })[x.type], x.leader].filter(Boolean).join(' · '),
    fields: [['name', 'Nome', 'text', 1], ['type', 'Tipo', 'select', 1, '', { faccao: 'Facção', policia: 'Polícia', saude: 'Saúde', emprego: 'Emprego legal', outro: 'Outro' }], ['leader', 'Líder / responsável', 'text'], ['color', 'Cor', 'color'], ['description', 'Descrição', 'textarea', 0, 'full'], ['howToJoin', 'Como entrar', 'textarea', 0, 'full'], ['discord', 'Link do Discord (opcional)', 'text', 0, 'full'], ['logo', 'Logo (opcional)', 'image', 0, 'full']],
    blank: () => ({ name: '', type: 'faccao', leader: '', color: '#ff2a2a', description: '', howToJoin: '', discord: '', logo: '' }) },
  streamers: { name: 'Streamers', route: 'galeria', title: x => x.name, sub: x => [x.platform, x.channel].filter(Boolean).join(' · '),
    fields: [['name', 'Nome', 'text', 1], ['platform', 'Plataforma', 'select', 1, '', { twitch: 'Twitch', kick: 'Kick', youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram' }], ['channel', 'Canal (Twitch/Kick: só o nome do canal)', 'text'], ['url', 'Link do canal (YouTube, TikTok...)', 'text'], ['avatar', 'Foto (opcional)', 'image', 0, 'full']],
    blank: () => ({ name: '', platform: 'twitch', channel: '', url: '', avatar: '' }) },
  gallery: { name: 'Galeria', route: 'galeria', title: x => x.caption || '(sem legenda)', sub: x => /youtu/.test(x.url || '') ? 'vídeo do YouTube' : 'imagem',
    fields: [['url', 'Imagem (envie) ou link de vídeo do YouTube', 'image', 1, 'full'], ['caption', 'Legenda', 'text', 0, 'full']],
    blank: () => ({ url: '', caption: '' }) },
  howto: { name: 'Como entrar', route: 'como-entrar', title: x => x.title, sub: x => x.linkLabel || '',
    fields: [['title', 'Título do passo', 'text', 1], ['text', 'Explicação', 'textarea', 0, 'full'], ['linkLabel', 'Texto do botão (opcional)', 'text'], ['link', 'Link do botão (opcional)', 'text']],
    blank: () => ({ title: '', text: '', linkLabel: '', link: '' }) },
};
const fmtDay = iso => { if (!iso) return ''; const [y, m, d] = String(iso).slice(0, 10).split('-'); return `${d}/${m}/${y}`; };
let pageKey = 'news';
function pages() {
  draft ||= clone(D.content || {});
  for (const k in PAGES) draft[k] ||= [];
  const P = PAGES[pageKey], list = draft[pageKey];
  $('#tabActions').innerHTML = `<button class="btn ghost sm" id="pvBtn">Pré-visualizar</button><button class="btn sm" id="addIt">+ Adicionar</button>`;
  $('#tab').innerHTML = `
    <div class="store-tabs" id="pgTabs">${Object.entries(PAGES).map(([k, v]) => `<button data-k="${k}" class="${k === pageKey ? 'on' : ''}">${v.name} <small>${(draft[k] || []).length}</small></button>`).join('')}</div>
    <div class="panel"><div class="pg-list">${list.map((x, i) => `<div class="re-rule">${x._notify ? '<span class="st paid">Discord</span>' : ''}<span class="t"><b>${esc(P.title(x) || '(sem título)')}</b> <small style="color:var(--dim)">${esc(P.sub(x) || '')}</small></span>
      <span class="acts"><button class="mini" data-mv="${i}:-1">↑</button><button class="mini" data-mv="${i}:1">↓</button><button class="mini y" data-ed="${i}">Editar</button><button class="mini bad" data-del="${i}">×</button></span></div>`).join('') || `<div class="empty" style="margin:0"><b>Vazio</b>Clique em "+ Adicionar" para criar.</div>`}</div></div>
    <div class="dirty-bar" id="dirtyBar" ${dirty ? '' : 'hidden'}><span>Alterações nas páginas não publicadas</span><button class="btn ghost sm" id="pv2">Pré-visualizar</button><button class="btn ghost sm" id="discard">Descartar</button><button class="btn sm" id="publish">Publicar</button></div>`;
  const pv = () => { const d = publicSnapshot(); d.content = { ...d.content, ...draft }; openPreview(d, P.route); };
  $('#pvBtn').onclick = pv;
  $('#addIt').onclick = () => { const x = { id: uid('c'), ...P.blank() }; editItem(x, () => { draft[pageKey].unshift(x); }); };
  $('#tab').onclick = async e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.k) { pageKey = d.k; return pages(); }
    if (d.ed) return editItem(list[+d.ed]);
    if (d.mv) { const [i, dir] = d.mv.split(':').map(Number), j = i + dir; if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; setDirty(); return pages(); }
    if (d.del) { if (!confirm('Excluir este item?')) return; list.splice(+d.del, 1); setDirty(); return pages(); }
    if (b.id === 'pv2') return pv();
    if (b.id === 'discard') { draft = null; setDirty(false); return pages(); }
    if (b.id === 'publish') return publishPages();
  };
}
function editItem(x, onNew) {
  const P = PAGES[pageKey];
  const field = ([k, label, type, req, cls, opts]) => {
    const v = x[k] ?? '';
    if (type === 'textarea') return `<div class="field ${cls || ''}"><label>${label}</label><textarea name="${k}" rows="5">${esc(v)}</textarea></div>`;
    if (type === 'select') return `<div class="field ${cls || ''}"><label>${label}</label><select name="${k}">${Object.entries(opts).map(([o, t]) => `<option value="${o}" ${v === o ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`;
    if (type === 'check') return `<label class="toggle ${cls || ''}"><input type="checkbox" name="${k}" ${v ? 'checked' : ''}> ${label}</label>`;
    if (type === 'image') return `<div class="field ${cls || ''}"><label>${label}</label><div class="img-pick">${v && !/youtu/.test(v) ? `<img src="${esc(v)}" data-prev="${k}">` : `<img data-prev="${k}" hidden>`}<input name="${k}" value="${esc(v)}" placeholder="link ou envie um arquivo" style="flex:1;height:44px;padding:0 12px;border-radius:10px;background:var(--asphalt);border:1px solid var(--line2);color:var(--txt)"><label class="mini" style="display:grid;place-items:center;cursor:pointer">Enviar<input type="file" accept="image/*" data-up="${k}" hidden></label></div></div>`;
    return `<div class="field ${cls || ''}"><label>${label}</label><input name="${k}" type="${type}" value="${esc(v)}" ${req ? 'required' : ''}></div>`;
  };
  openModal(`<div class="mh"><h3>${onNew ? 'Novo' : 'Editar'}: ${P.name}</h3><button class="x" data-close>×</button></div>
    <form class="mb" id="itF"><div class="form-grid">${P.fields.map(field).join('')}</div>
    ${P.notify ? `<label class="toggle"><input type="checkbox" name="_notify" ${x._notify ? 'checked' : ''}> Postar no Discord quando eu publicar</label>` : ''}
    <button class="btn">Aplicar</button></form>`);
  $$('#itF [data-up]').forEach(inp => inp.onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    const data = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(f); });
    try { toast('Enviando imagem...'); const { url } = await api('/api/admin/upload', 'POST', { data }); const k = inp.dataset.up; $(`#itF [name=${k}]`).value = url; const pv = $(`#itF [data-prev=${k}]`); pv.src = url; pv.hidden = false; toast('Imagem enviada'); } catch (err) { toast(err.message, 1); }
  });
  $('#itF').onsubmit = e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    for (const [k, , type] of P.fields) x[k] = type === 'check' ? fd.get(k) === 'on' : String(fd.get(k) ?? '').trim();
    if (P.notify) x._notify = fd.get('_notify') === 'on';
    onNew?.(); closeModal(); setDirty(); pages(); toast('Aplicado. Lembre de publicar.');
  };
}
async function publishPages() {
  try {
    const toPost = [];
    for (const k in PAGES) {
      const items = draft[k] || [];
      items.forEach(x => { if (x._notify) toPost.push([k, x]); });
      const clean = items.map(({ _notify, ...x }) => x);
      if (JSON.stringify(clean) !== JSON.stringify((D.content || {})[k] || [])) await api('/api/admin/content', 'PUT', { key: k, items: clean });
    }
    for (const [k, x] of toPost) {
      if (k === 'news') await postDiscord('📢 ' + x.title, x.text, 'avisos', 0xffae2b);
      if (k === 'events') await postDiscord('📅 ' + x.title, [fmtDay(x.date), x.time, x.place].filter(Boolean).join(' · ') + '\n\n' + (x.description || ''), 'eventos', 0x2f6bff);
    }
    await reload(); draft = null; setDirty(false); pages(); toast('Páginas publicadas' + (toPost.length ? ' e postadas no Discord' : ''));
  } catch (e) { toast(e.message, 1); }
}

/* ============================================================ vendas (servidor) */
let saleMonth = new Date().toISOString().slice(0, 7);
function sales() {
  const paid = D.orders.filter(o => ['paid', 'delivered'].includes(o.status) && o.payMode !== 'teste');
  const inMonth = paid.filter(o => new Date(o.paidAt || o.createdAt).toISOString().slice(0, 7) === saleMonth);
  const total = inMonth.reduce((s, o) => s + o.total, 0);
  const canc = D.orders.filter(o => o.status === 'cancelled' && new Date(o.createdAt).toISOString().slice(0, 7) === saleMonth).length;
  const byPk = {}, byCp = {}, byDay = {};
  inMonth.forEach(o => {
    o.items.forEach(i => { byPk[i.name] ??= { q: 0, v: 0 }; byPk[i.name].q += i.qty; byPk[i.name].v += i.qty * i.price; });
    if (o.coupon) { byCp[o.coupon] ??= { q: 0, d: 0 }; byCp[o.coupon].q++; byCp[o.coupon].d += o.discount || 0; }
    const d = new Date(o.paidAt || o.createdAt).getDate(); byDay[d] = (byDay[d] || 0) + o.total;
  });
  const [yy, mm] = saleMonth.split('-').map(Number); const days = new Date(yy, mm, 0).getDate();
  const maxDay = Math.max(1, ...Object.values(byDay));
  const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const months = Array.from({ length: 24 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); });
  if (!months.includes(saleMonth)) months.unshift(saleMonth);
  $('#tabActions').innerHTML = `<select id="mSel" class="sel-pill">${months.map(m => `<option value="${m}" ${m === saleMonth ? 'selected' : ''}>${MESES[+m.slice(5) - 1]} de ${m.slice(0, 4)}</option>`).join('')}</select><button class="btn ghost sm" id="sCsv">Exportar CSV</button>`;
  $('#tab').innerHTML = `
    <div class="cards">
      <div class="kpi"><small>Faturamento</small><b>${BRL(total)}</b><span>${String(mm).padStart(2, '0')}/${yy}</span></div>
      <div class="kpi"><small>Pedidos pagos</small><b>${inMonth.length}</b><span>${canc} cancelados no mês</span></div>
      <div class="kpi"><small>Ticket médio</small><b>${BRL(inMonth.length ? total / inMonth.length : 0)}</b><span>por pedido</span></div>
      <div class="kpi"><small>Descontos (cupons)</small><b>${BRL(inMonth.reduce((s, o) => s + (o.discount || 0), 0))}</b><span>${Object.keys(byCp).length} cupons usados</span></div>
    </div>
    <div class="panel"><h3>Vendas por dia</h3><div class="bars">${Array.from({ length: days }, (_, i) => i + 1).map(d => `<div class="bar" title="${String(d).padStart(2, '0')}/${String(mm).padStart(2, '0')}: ${BRL(byDay[d] || 0)}"><i style="height:${(byDay[d] || 0) / maxDay * 100}%"></i><small>${d % 5 === 1 ? d : ''}</small></div>`).join('')}</div></div>
    <div class="two">
      <div class="panel"><h3>Por pacote</h3>${Object.keys(byPk).length ? `<table class="tbl"><thead><tr><th>Pacote</th><th>Qtd.</th><th style="text-align:right">Valor</th></tr></thead><tbody>${Object.entries(byPk).sort((a, b) => b[1].v - a[1].v).map(([n, x]) => `<tr><td>${esc(n)}</td><td class="mono">${x.q}</td><td class="mono" style="text-align:right">${BRL(x.v)}</td></tr>`).join('')}</tbody></table>` : '<p class="help">Nenhuma venda neste mês.</p>'}</div>
      <div class="panel"><h3>Por cupom</h3>${Object.keys(byCp).length ? `<table class="tbl"><thead><tr><th>Cupom</th><th>Pedidos</th><th style="text-align:right">Desconto dado</th></tr></thead><tbody>${Object.entries(byCp).map(([c, x]) => `<tr><td class="mono">${esc(c)}</td><td class="mono">${x.q}</td><td class="mono" style="text-align:right">${BRL(x.d)}</td></tr>`).join('')}</tbody></table>` : '<p class="help">Nenhum cupom usado neste mês.</p>'}</div>
    </div>`;
  $('#mSel').onchange = e => { saleMonth = e.target.value || saleMonth; sales(); };
  $('#sCsv').onclick = () => {
    const rows = [['codigo', 'pago_em', 'id_jogo', 'itens', 'cupom', 'desconto', 'total']].concat(inMonth.map(o => [o.code, dt(o.paidAt || o.createdAt), o.gameId, o.items.map(i => i.qty + 'x ' + i.name).join(' | '), o.coupon || '', String(o.discount || 0).replace('.', ','), String(o.total).replace('.', ',')]));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n')], { type: 'text/csv' })); a.download = `vendas-${saleMonth}.csv`; a.click();
  };
}

/* ============================================================ VIPs (servidor) */
let vipF = 'ativos';
function vipList() {
  const groupsOf = id => (D.packages.find(p => p.id === id)?.actions || []).filter(a => a.type === 'group' && +a.days > 0);
  const evs = [];
  D.orders.filter(o => o.status === 'delivered' && o.payMode !== 'teste').forEach(o => o.items.forEach(it => groupsOf(it.id).forEach(a => { for (let q = 0; q < it.qty; q++) evs.push({ gameId: o.gameId, name: o.name, group: a.value, days: +a.days, at: o.delivery?.at || o.paidAt || o.createdAt, code: o.code }); })));
  evs.sort((a, b) => a.at - b.at);
  const map = new Map();
  for (const e of evs) {
    const k = e.gameId + '|' + e.group, cur = map.get(k);
    const start = cur && cur.end > e.at ? cur.end : e.at; // renovação soma a partir do vencimento
    map.set(k, { ...e, since: cur && cur.end > e.at ? cur.since : e.at, end: start + e.days * 864e5, orders: (cur?.orders || 0) + 1 });
  }
  return [...map.values()].sort((a, b) => a.end - b.end);
}
function vips() {
  const now = Date.now(), all = vipList();
  const st = v => v.end < now ? 'vencido' : v.end - now < 3 * 864e5 ? 'vencendo' : 'ativo';
  const list = all.filter(v => vipF === 'todos' || (vipF === 'ativos' ? st(v) !== 'vencido' : st(v) === vipF));
  const left = v => { const d = Math.ceil((v.end - now) / 864e5); return d < 0 ? `venceu há ${-d} dia(s)` : d === 0 ? 'vence hoje' : `vence em ${d} dia(s)`; };
  $('#tabActions').innerHTML = `<button class="btn ghost sm" id="vCopy">Copiar lista</button><button class="btn sm" id="vDc">Avisar no Discord quem vence em 3 dias</button>`;
  $('#tab').innerHTML = `
    <div class="cards"><div class="kpi"><small>Ativos</small><b>${all.filter(v => st(v) !== 'vencido').length}</b><span>VIPs com prazo</span></div><div class="kpi"><small>Vencendo</small><b>${all.filter(v => st(v) === 'vencendo').length}</b><span>nos próximos 3 dias</span></div><div class="kpi"><small>Vencidos</small><b>${all.filter(v => st(v) === 'vencido').length}</b><span>o servidor já removeu</span></div></div>
    <div class="panel"><div class="filters">${[['ativos', 'Ativos'], ['vencendo', 'Vencendo'], ['vencido', 'Vencidos'], ['todos', 'Todos']].map(([k, v]) => `<button class="mini ${vipF === k ? 'y' : ''}" data-vf="${k}">${v}</button>`).join('')}</div>
    ${list.length ? `<div class="scroll-x"><table class="tbl"><thead><tr><th>ID jogo</th><th>Personagem</th><th>VIP</th><th>Desde</th><th>Vence</th><th>Situação</th></tr></thead><tbody>${list.map(v => `<tr><td class="mono">${esc(v.gameId)}</td><td>${esc(v.name || '-')}</td><td><b>${esc(v.group)}</b>${v.orders > 1 ? ` <small style="color:var(--dim)">(${v.orders} compras)</small>` : ''}</td><td class="mono">${dt(v.since)}</td><td class="mono">${dt(v.end)}</td><td><span class="st ${({ ativo: 'delivered', vencendo: 'pending', vencido: 'cancelled' })[st(v)]}">${left(v)}</span></td></tr>`).join('')}</tbody></table></div>` : '<p class="help">Nenhum VIP com prazo neste filtro. Só entram aqui pacotes com entrega do tipo "Grupo / VIP" com dias.</p>'}
    <p class="help" style="margin:12px 0 0">O resource do FiveM tira o VIP sozinho quando vence. Comprou de novo antes de vencer, os dias somam a partir do vencimento.</p></div>`;
  $('#tab').onclick = e => { const b = e.target.closest('[data-vf]'); if (b) { vipF = b.dataset.vf; vips(); } };
  $('#vCopy').onclick = () => { navigator.clipboard.writeText(list.map(v => `${v.gameId} · ${v.group} · ${left(v)} (${dt(v.end)})`).join('\n')); toast('Lista copiada'); };
  $('#vDc').onclick = async () => {
    const soon = all.filter(v => st(v) === 'vencendo');
    if (!soon.length) return toast('Ninguém vence nos próximos 3 dias');
    if (await postDiscord('⏳ VIPs vencendo', soon.map(v => `• ID **${v.gameId}**${v.name ? ` (${v.name})` : ''}: ${v.group}, ${left(v)}`).join('\n') + '\n\nRenove pela loja do site.', 'loja', 0xffae2b)) toast('Aviso enviado no Discord');
  };
}

/* ============================================================ versões (desfazer) */
async function history() {
  $('#tabActions').innerHTML = '';
  $('#tab').innerHTML = `<div class="panel"><h3>Versões do site</h3><p class="help">Toda publicação vira uma versão. Pré-visualize uma versão antiga e, se for ela mesmo, restaure com um clique. Restaurar também cria uma versão, então dá para desfazer a restauração.</p><div id="hList"><p class="help">Carregando...</p></div></div>`;
  let items = [];
  try {
    if (MODE === 'github') {
      const list = await gh(`/repos/${GH.repo}/commits?path=${GH.file}&sha=${GH.branch}&per_page=30`);
      items = list.map(c => ({ id: c.sha, at: new Date(c.commit.author.date).getTime(), who: c.commit.author.name, label: c.commit.message.split('\n')[0] }));
    } else items = D.history || [];
  } catch (e) { $('#hList').innerHTML = `<p class="err">${esc(e.message)}</p>`; return; }
  $('#hList').innerHTML = items.length ? `<table class="tbl"><thead><tr><th>Quando</th><th>Quem</th><th>O que foi</th><th></th></tr></thead><tbody>${items.map((h, i) => `<tr><td class="mono">${dt(h.at)}</td><td>${esc(h.who || '-')}</td><td>${esc(h.label)}${MODE === 'github' && i === 0 ? ' <span class="st delivered">atual</span>' : ''}</td>
    <td style="text-align:right;white-space:nowrap">${MODE === 'github' ? `<button class="mini" data-hpv="${h.id}">Pré-visualizar</button> ` : ''}${MODE === 'github' && i === 0 ? '' : `<button class="mini y" data-hr="${h.id}">Restaurar</button>`}</td></tr>`).join('')}</tbody></table>`
    : '<p class="help">Nenhuma versão ainda. Elas aparecem conforme você publica.</p>';
  $('#hList').onclick = async e => {
    const pv = e.target.closest('[data-hpv]'), rs = e.target.closest('[data-hr]');
    if (pv) { try { const f = await gh(`/repos/${GH.repo}/contents/${GH.file}?ref=${pv.dataset.hpv}`); openPreview(JSON.parse(b64d(f.content))); } catch (err) { toast(err.message, 1); } }
    if (rs) {
      const h = items.find(x => x.id === rs.dataset.hr);
      if (!confirm(`Restaurar a versão de ${dt(h.at)} (${h.label})? O site volta a ficar como estava.`)) return;
      try {
        if (MODE === 'github') { const f = await gh(`/repos/${GH.repo}/contents/${GH.file}?ref=${h.id}`); await ghLoad(); GH.site = JSON.parse(b64d(f.content)); await ghSave('Restaurada a versão de ' + dt(h.at)); }
        else await api(`/api/admin/history/${h.id}/restore`, 'POST');
        await reload(); toast('Versão restaurada'); history();
      } catch (err) { toast(err.message, 1); }
    }
  };
}

/* ============================================================ modal */
function pkMissing(p, c = D.catalog || {}) {
  const T = { item: 'items', vehicle: 'vehicles', group: 'groups', command: 'commands' };
  const acts = p.actions || [], has = t => acts.filter(a => a.type === t).length, txt = (p.perks || []).join(' | ').toLowerCase(), out = [];
  if (!acts.length) out.push('nenhuma entrega configurada');
  const cars = (txt.match(/(\d+)\s*carros?/) || [])[1];
  if (/carro|helic[oó]ptero|moto|ve[ií]culo/.test(txt) && !/tudo do/.test(txt.split('|').find(l => /carro|helic|moto|ve[ií]culo/.test(l)) || '') && has('vehicle') < (Number(cars) || 1)) out.push(`promete ${cars ? cars + ' carro(s)' : /helic/.test(txt) ? 'helicóptero' : 'veículo'}, entrega ${has('vehicle')}`);
  if (/casa|mans[aã]o|apartamento/.test(txt) && !has('item') && !has('command')) out.push('promete casa/mansão, mas nada é entregue para isso');
  if (/\d+\s*dias/.test(txt) && !has('group')) out.push('promete dias de VIP, mas não dá nenhum grupo');
  if (acts.some(a => T[a.type] && !(c[T[a.type]] || []).some(x => x.code === String(a.value)))) out.push('usa código fora da lista abaixo');
  return out;
}
/* -------------------------------------------------------------- ITENS DO JOGO (catálogo para o programador) */
const CAT = {
  items: { name: 'Itens do inventário', short: 'Itens', type: 'item', code: 'Nome do item (spawn)', ph: 'ex.: radio', extra: 'Qtd. padrão', help: 'O nome exato do item como está no inventário da base (Creative: config de itens; vRPex: itemlist; QBCore: shared/items.lua; ESX: tabela items).' },
  vehicles: { name: 'Veículos', short: 'Veículos', type: 'vehicle', code: 'Modelo (spawn)', ph: 'ex.: sultanrs', extra: null, help: 'O nome de spawn do carro, o mesmo usado no /car ou na lista de veículos da garagem.' },
  groups: { name: 'Grupos / VIP', short: 'VIP / grupos', type: 'group', code: 'Nome do grupo', ph: 'ex.: Ouro', extra: 'Dias padrão', help: 'O grupo ou permissão que o jogador recebe (Creative/vRPex: groups.lua; QBCore/ESX: job ou grupo). Dias padrão = 0 para permanente.' },
  commands: { name: 'Comandos de console', short: 'Comandos', type: 'command', code: 'Comando', ph: 'ex.: addvip {id} ouro 30', extra: null, help: 'Qualquer comando que o console do servidor aceite. Use {id} para o ID do jogador e {source} para o número dele online.' },
};
/* biblioteca de carros populares em cidades brasileiras (nomes de spawn SUGERIDOS: cada mod usa o seu) */
const CAR_LIB = {
  'Nacionais': [['fusca', 'Fusca'], ['kombi', 'Kombi'], ['celta', 'Celta'], ['gol', 'Gol'], ['uno', 'Uno Mille'], ['opala', 'Opala'], ['chevette', 'Chevette'], ['corsa', 'Corsa'], ['palio', 'Palio'], ['voyage', 'Voyage'], ['saveiro', 'Saveiro'], ['onix', 'Onix'], ['hb20', 'HB20'], ['golfgti', 'Golf GTI'], ['jetta', 'Jetta'], ['civic', 'Civic'], ['corolla', 'Corolla']],
  'Picapes e SUVs': [['hilux', 'Hilux'], ['s10', 'S10'], ['amarok', 'Amarok'], ['strada', 'Strada'], ['toro', 'Toro'], ['ranger', 'Ranger'], ['g63', 'Mercedes G63'], ['rrsport', 'Range Rover Sport'], ['urus', 'Lamborghini Urus'], ['cayenne', 'Porsche Cayenne']],
  'Esportivos e luxo': [['488', 'Ferrari 488'], ['laferrari', 'LaFerrari'], ['f8', 'Ferrari F8'], ['huracan', 'Lamborghini Huracán'], ['aventador', 'Lamborghini Aventador'], ['911turbos', 'Porsche 911 Turbo S'], ['720s', 'McLaren 720S'], ['r8', 'Audi R8'], ['m4', 'BMW M4'], ['camaro', 'Camaro'], ['mustang', 'Mustang'], ['gtr', 'Nissan GT-R'], ['supra', 'Toyota Supra']],
  'Motos': [['cg160', 'Honda CG 160'], ['biz', 'Honda Biz'], ['bros', 'Honda Bros'], ['hornet', 'Honda Hornet'], ['xj6', 'Yamaha XJ6'], ['r1', 'Yamaha R1'], ['hayabusa', 'Suzuki Hayabusa'], ['bmws1000rr', 'BMW S1000RR']],
};
let catQ = '', catT = 'all';
const VEH_IMG = 'https://docs.fivem.net/vehicles/{model}.webp';
/* imagem aprovada de um item do jogo (só aparece na loja depois de conferida) */
function giveImg(type, code, x) { return x?.image || ''; }
/* sugestão de imagem: nunca é usada sozinha, a staff confere antes */
function suggestImg(type, code, s = D.settings) {
  if (type === 'vehicle' && code) return (s.vehicleImageUrl ?? VEH_IMG).replace(/\{model\}/g, String(code).toLowerCase());
  if (type === 'item' && code && s.itemImageUrl) return s.itemImageUrl.replace(/\{item\}/g, String(code));
  return '';
}
/* janela para conferir a imagem antes de usar */
function reviewImage({ name, code, type, current, onUse }) {
  const sug = suggestImg(type, code);
  const box = (src, cls) => `<div class="rv-box ${cls}"><img src="${esc(src)}" alt="" onerror="this.parentNode.classList.add('fail');this.remove()"><span class="rv-fail">Não encontramos imagem para <b class="mono">${esc(code)}</b></span></div>`;
  openModal(`<h3>${window.C2I.svg('eye')} Conferir imagem</h3>
    <p class="help"><b>${esc(name || code)}</b> <span class="mono">(${esc(code)})</span>. Confira se é o modelo certo antes de usar. Nada vai para a loja sem você aprovar.</p>
    ${current ? `<div class="rv-row"><div><small>IMAGEM ATUAL</small>${box(current, 'dark')}</div></div>` : ''}
    ${sug ? `<div class="rv-row"><div><small>SUGESTÃO NO FUNDO ESCURO (como na loja)</small>${box(sug, 'dark')}</div><div><small>NO FUNDO CLARO (para ver recortes)</small>${box(sug, 'light')}</div></div>
      <p class="help" style="margin:8px 0 0">Fonte da sugestão: <span class="mono">${esc(sug.replace(/^https?:\/\//, '').slice(0, 70))}</span>. Carro de mod normalmente não tem: envie a sua.</p>`
      : '<div class="empty-mini">Sem sugestão automática para este tipo. Envie a imagem (PNG com fundo transparente fica melhor).</div>'}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">
      ${sug ? '<button class="btn sm" id="rvUse" disabled>Usar esta imagem</button>' : ''}
      <label class="btn ghost sm" style="cursor:pointer">Enviar outra imagem<input type="file" accept="image/*" id="rvFile" hidden data-pretty="1"></label>
      ${current ? '<button type="button" class="btn ghost sm" id="rvDel" style="color:#ff7070">Tirar imagem</button>' : ''}
      <button type="button" class="btn ghost sm" data-close>Cancelar</button></div>`);
  const im = $('#modBox .rv-box img');
  if (sug && $('#rvUse')) {
    const sImg = $$('#modBox .rv-box img').at(-1);
    const ok = () => { $('#rvUse').disabled = false; };
    if (sImg?.complete && sImg.naturalWidth) ok(); else sImg?.addEventListener('load', ok);
    $('#rvUse').onclick = () => { closeModal(); onUse(sug); };
  }
  $('#rvFile').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { toast('Enviando imagem...', 'info'); const url = await upImage(f); closeModal(); onUse(url); } catch (err) { toast(err.message || 'Imagem inválida', 1); } };
  $('#rvDel')?.addEventListener('click', () => { closeModal(); onUse(''); });
}
/* envia imagem reduzida (mantém fundo transparente) */
async function upImage(file, max = 512) {
  const url = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(file); });
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
  const k = Math.min(1, max / Math.max(img.width, img.height)), cv = document.createElement('canvas');
  cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
  cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
  const data = cv.toDataURL(/png|webp|gif/.test(file.type) ? 'image/png' : 'image/jpeg', 0.88);
  return (await api('/api/admin/upload', 'POST', { data })).url;
}
function catCount() { const c = D.catalog || {}; return Object.keys(CAT).reduce((n, k) => n + (c[k] || []).length, 0); }
function catDatalists() {
  const c = D.catalog || {};
  return Object.entries(CAT).map(([k, v]) => `<datalist id="dl-${v.type}">${(c[k] || []).map(x => `<option value="${esc(x.code)}">${esc(x.label || x.code)}</option>`).join('')}</datalist>`).join('');
}
function catalog() {
  const c = JSON.parse(JSON.stringify(D.catalog || {}));
  for (const k of Object.keys(CAT)) c[k] ||= [];
  let changed = false;
  const T2K = { item: 'items', vehicle: 'vehicles', group: 'groups', command: 'commands' };
  (D.packages || []).forEach(p => (p.actions || []).forEach(a => {
    const k = T2K[a.type]; if (!k || !a.value || c[k].some(x => x.code === String(a.value))) return;
    const x = { code: String(a.value), label: '', note: 'veio do pacote ' + p.name }; if (k === 'groups') x.days = a.days ?? ''; if (k === 'items') x.qty = a.amount ?? 1;
    c[k].push(x); changed = true;
  }));
  const usedIn = (type, code) => (D.packages || []).filter(p => (p.actions || []).some(a => a.type === type && String(a.value) === code)).map(p => p.name);
  const row = (k, x, i) => {
    const A = CAT[k], used = x.code ? usedIn(A.type, x.code) : [];
    const im = giveImg(A.type, x.code, x);
    return `<tr data-k="${k}" data-i="${i}">
      <td class="thumb-td"><button type="button" class="thumb ${im ? '' : 'empty'}" data-rv="${k}:${i}" title="${im ? 'Conferir ou trocar a imagem' : 'Escolher imagem'}">${im ? `<img src="${esc(im)}" alt="" onerror="this.parentNode.classList.add('empty');this.remove()">` : ''}${window.C2I.svg(A.type === 'vehicle' ? 'car' : A.type === 'group' ? 'crown' : A.type === 'command' ? 'star' : 'bag')}</button></td>
      <td><input class="cat-in mono" data-f="code" value="${esc(x.code || '')}" placeholder="${esc(A.ph)}"></td>
      <td><input class="cat-in" data-f="label" value="${esc(x.label || '')}" placeholder="Nome que a staff vê"></td>
      ${A.extra ? `<td style="width:110px"><input class="cat-in" data-f="${k === 'groups' ? 'days' : 'qty'}" type="number" min="0" value="${esc(x[k === 'groups' ? 'days' : 'qty'] ?? '')}" placeholder="${k === 'groups' ? '30' : '1'}"></td>` : ''}
      <td><input class="cat-in" data-f="note" value="${esc(x.note || '')}" placeholder="Observação (opcional)"></td>
      <td style="white-space:nowrap;text-align:right">${used.length ? `<span class="st delivered" title="${esc(used.join(', '))}">${used.length} pacote${used.length > 1 ? 's' : ''}</span> ` : ''}<button type="button" class="mini" data-ct="${k}:${i}" title="Testar no jogo">Testar</button> <button type="button" class="mini bad" data-cr="${k}:${i}" title="Remover">×</button></td>
    </tr>`;
  };

  const T = { item: 'items', vehicle: 'vehicles', group: 'groups', command: 'commands' };
  const nameOf = (a) => { const x = (c[T[a.type]] || []).find(x => x.code === String(a.value)); return x?.label || String(a.value); };
  const chip = a => a.type === 'money' ? `R$ ${Number(a.value || 0).toLocaleString('pt-BR')} no banco`
    : a.type === 'item' ? `${a.amount || 1}× ${esc(nameOf(a))}` : a.type === 'group' ? `${esc(nameOf(a))} · ${+a.days ? a.days + ' dias' : 'permanente'}`
    : a.type === 'vehicle' ? `Carro: ${esc(nameOf(a))}` : `Comando: ${esc(nameOf(a))}`;
  const missing = p => pkMissing(p, c);
  const pkPanel = () => {
    const pks = D.packages || [];
    return `<div class="panel"><h3>Entregas por pacote</h3>
      <p class="help">O que cada pacote da loja <b>promete</b> no card e o que ele <b>entrega de verdade</b> no jogo. Clique em <b>Configurar</b> para escolher da lista de itens abaixo.</p>
      ${pks.length ? `<div class="scroll-x"><table class="tbl tbl-cards"><thead><tr><th>Pacote</th><th>Promete no site</th><th>Entrega no jogo</th><th></th></tr></thead><tbody>${pks.map(p => { const miss = missing(p); return `<tr>
        <td data-l="Pacote"><b>${esc(p.name)}</b><br><small style="color:var(--dim)">${BRL(p.price)}${p.active === false ? ' · oculto' : p.available === false ? ' · indisponível' : ''}</small></td>
        <td data-l="Promete no site" style="max-width:260px"><small>${(p.perks || []).map(esc).join('<br>') || '-'}</small></td>
        <td data-l="Entrega no jogo">${(p.actions || []).map(a => { const im = giveImg(a.type, a.value, (c[T[a.type]] || []).find(x => x.code === String(a.value))); return `<span class="st delivered give-chip">${im ? `<img src="${esc(im)}" alt="" onerror="this.remove()">` : ''}${chip(a)}</span>`; }).join('') || ''}${miss.map(m => `<div class="cat-warn">${window.C2I.svg('alert')} ${esc(m)}</div>`).join('')}</td>
        <td class="acts" style="text-align:right"><button type="button" class="mini y" data-pe="${esc(p.id)}">Configurar</button></td></tr>`; }).join('')}</tbody></table></div>` : '<p class="help">Nenhum pacote cadastrado. Crie em Loja e pacotes.</p>'}
    </div>`;
  };
  const editDelivery = id => {
    const p = D.packages.find(x => x.id === id); if (!p) return;
    if (changed) return toast('Salve os itens do jogo antes de configurar um pacote.', 1);
    const opts = (type, val) => { const list = c[T[type]] || []; const known = list.some(x => x.code === String(val));
      return (val && !known ? `<option value="${esc(val)}" selected>${esc(val)} (não está na lista)</option>` : '') + (list.length ? '' : '<option value="">Cadastre na lista abaixo primeiro</option>')
        + list.map(x => `<option value="${esc(x.code)}" ${x.code === String(val) ? 'selected' : ''}>${esc(x.label ? x.label + ' (' + x.code + ')' : x.code)}</option>`).join(''); };
    const line = (a = { type: 'group', value: '' }) => `<div class="act-row dl-row"><select data-a="type">${Object.entries(ACTIONS).map(([k, v]) => `<option value="${k}" ${a.type === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select>
      ${a.type === 'money' ? `<input data-a="value" type="number" min="0" value="${esc(a.value)}" placeholder="Valor in-game">` : `<select data-a="value">${opts(a.type, a.value)}</select>`}
      <input data-a="extra" type="number" min="0" value="${esc(a.type === 'item' ? (a.amount ?? 1) : a.type === 'group' ? (a.days ?? 0) : '')}" placeholder="${esc(ACTIONS[a.type]?.extra || '-')}" ${ACTIONS[a.type]?.extra ? '' : 'disabled'}><button type="button" class="mini bad" data-arm>×</button></div>`;
    openModal(`<h3>Entrega no jogo: ${esc(p.name)}</h3>
      <p class="help">Promete no site: ${(p.perks || []).map(esc).join(' · ') || '-'}</p>
      <div id="dlRows">${(p.actions || []).map(line).join('')}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button type="button" class="mini ok" id="dlAdd">+ Adicionar entrega</button><button type="button" class="mini" id="dlNew">Não está na lista? Cadastrar item novo</button></div>
      <div style="display:flex;gap:8px;margin-top:16px"><button class="btn sm" id="dlSave">Salvar entrega do pacote</button><button class="btn ghost sm" type="button" onclick="document.getElementById('mod').hidden=true">Cancelar</button></div>`);
    const box = $('#dlRows');
    const read = row => { const type = $('[data-a=type]', row).value, v = $('[data-a=value]', row).value, ex = $('[data-a=extra]', row).value;
      const r = { type, value: type === 'money' ? Number(v) || 0 : v }; if (type === 'item') r.amount = Number(ex) || 1; if (type === 'group') r.days = Number(ex) || 0; return r; };
    $('#dlAdd').onclick = () => box.insertAdjacentHTML('beforeend', line());
    $('#dlNew').onclick = () => newItem(null, { pk: p.id });
    box.onclick = e => { if (e.target.closest('[data-arm]')) e.target.closest('.act-row').remove(); };
    box.onchange = e => {
      const row = e.target.closest('.act-row'); if (!row) return;
      if (e.target.dataset.a === 'type') { row.outerHTML = line({ type: e.target.value, value: '' }); return; }
      if (e.target.dataset.a === 'value') { const t = $('[data-a=type]', row).value, x = (c[T[t]] || []).find(x => x.code === e.target.value), ex = $('[data-a=extra]', row);
        if (x && t === 'group' && x.days !== '' && x.days != null) ex.value = x.days; if (x && t === 'item' && x.qty) ex.value = x.qty; }
    };
    $('#dlSave').onclick = async () => {
      const actions = $$('.act-row', box).map(read).filter(a => a.value !== '' && a.value !== 0);
      const packages = D.packages.map(x => x.id === p.id ? { ...x, actions } : x);
      try { await api('/api/admin/store', 'PUT', { packages }); await reload(); closeModal(); toast('Entrega do pacote salva.'); catalog(); } catch (err) { toast(err.message, 1); }
    };
  };
  const draw = () => {
    const q = norm(catQ.trim());
    const match = x => !q || norm(x.code + ' ' + (x.label || '') + ' ' + (x.note || '')).includes(q);
    const total = Object.keys(CAT).reduce((n, k) => n + c[k].length, 0);
    $('#tab').innerHTML = `
    <div class="cat-hero">
      <div class="cat-steps">${[['gem', 'Cadastre o item', 'Nome técnico do jogo + nome bonito para a staff'], ['store', 'Coloque no pacote', 'Escolha em qual pacote ele é entregue'], ['play', 'Teste no jogo', 'Manda para o seu ID e confere na hora']].map(([i, t, d], n) => `<div class="cs"><span>${n + 1}</span>${window.C2I.svg(i)}<b>${t}</b><small>${d}</small></div>`).join('')}</div>
      <div class="cat-cta"><button type="button" class="btn" id="catNew">+ Cadastrar item</button>
        <div class="field" style="margin:0"><label>Seu ID para testes (/meuid)</label><input id="catGid" placeholder="ex.: 1" value="${esc(sessionStorage.getItem('c2_tgid') || '')}"></div></div>
    </div>
        ${pkPanel()}
    <div class="cat-bar"><div class="cat-search">${window.C2I.svg('search')}<input id="catQ" placeholder="Buscar item, carro, VIP ou comando… (${total} cadastrados)" value="${esc(catQ)}"></div>
      <div class="chips">${[['all', 'Todos', total], ...Object.entries(CAT).map(([k, A]) => [k, A.short, c[k].length])].map(([k, n, cnt]) => `<button type="button" class="mini ${catT === k ? 'y' : ''}" data-ct2="${k}">${n} <em class="cnt">${cnt}</em></button>`).join('')}</div></div>
    ${Object.entries(CAT).filter(([k]) => catT === 'all' || catT === k).map(([k, A]) => `
    <div class="panel"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><h3 style="margin:0">${A.name} <small style="color:var(--dim);font-weight:500">(${c[k].length})</small></h3>
      <span style="display:flex;gap:6px">${k === 'vehicles' ? '<button type="button" class="mini y" id="carLib">Biblioteca de carros</button>' : ''}<button type="button" class="mini" data-cp="${k}">Colar lista</button><button type="button" class="mini ok" data-cn="${k}">+ Cadastrar</button></span></div>
      <p class="help">${A.help}</p>
      ${c[k].length ? `<div class="scroll-x"><table class="tbl cat-tbl"><thead><tr><th>Imagem</th><th>${A.code}</th><th>Nome exibido</th>${A.extra ? `<th>${A.extra}</th>` : ''}<th>Observação</th><th></th></tr></thead><tbody>${c[k].map((x, i) => match(x) ? row(k, x, i) : '').join('') || `<tr><td colspan="6"><div class="empty-mini">Nada encontrado para "${esc(catQ)}".</div></td></tr>`}</tbody></table></div>` : '<p class="help" style="margin:0;color:var(--dim)">Nada cadastrado ainda.</p>'}
    </div>`).join('')}
    <div class="panel"><h3>Dinheiro</h3><p class="help" style="margin:0">Não precisa cadastrar: no pacote, escolha <b>Dinheiro (banco)</b> e digite o valor. A conta que recebe (banco ou carteira) é definida no <b>config.lua</b> do resource.</p></div>`;
    $('#tabActions').innerHTML = `<button class="btn ghost sm" id="catNew2">+ Cadastrar item</button><button class="btn sm" id="catSave" ${changed ? '' : 'disabled'}>Salvar alterações</button>`;
    $('#catSave').onclick = () => save();
    $('#catNew').onclick = $('#catNew2').onclick = () => newItem();
    $('#catQ').oninput = e => { catQ = e.target.value; const pos = e.target.selectionStart; draw(); const i = $('#catQ'); i.focus(); i.setSelectionRange(pos, pos); };
  };
  const touch = () => { changed = true; const b = $('#catSave'); if (b) b.disabled = false; };
  const save = async (quiet) => {
    const out = {};
    for (const k of Object.keys(CAT)) {
      const seen = new Set();
      out[k] = c[k].map(x => ({ ...x, code: String(x.code || '').trim(), label: String(x.label || '').trim(), note: String(x.note || '').trim() }))
        .filter(x => x.code && !seen.has(x.code) && seen.add(x.code));
    }
    try { await api('/api/admin/catalog', 'PUT', out); await reload(); changed = false; if (!quiet) toast(MODE === 'github' ? 'Itens salvos. O site atualiza em cerca de 1 minuto.' : 'Itens salvos.'); catalog(); return true; } catch (err) { toast(err.message, 1); return false; }
  };
  /* ---------- biblioteca de carros personalizados */
  const carLibrary = () => {
    const have = new Set(c.vehicles.map(v => v.code.toLowerCase()));
    openModal(`<h3>${window.C2I.svg('car')} Biblioteca de carros</h3>
      <p class="help">Carros de mod usam o nome que o <b>seu</b> pacote de carros definiu. Os nomes abaixo são os mais comuns: <b>confira e corrija</b> antes de adicionar. No jogo, digite <b class="mono">/cohab2_checar fusca kombi urus</b> para ver quais existem no seu servidor.</p>
      <div class="lib-tools"><input id="libQ" placeholder="Filtrar: ferrari, moto, kombi..."><button type="button" class="mini" id="libAll">Marcar visíveis</button></div>
      <div class="lib">${Object.entries(CAR_LIB).map(([g, list]) => `<div class="lib-g"><h4>${g}</h4><div class="lib-grid">${list.map(([code, name]) => `<label class="lib-it ${have.has(code) ? 'has' : ''}" data-n="${esc(norm(name + ' ' + code + ' ' + g))}"><input type="checkbox" ${have.has(code) ? 'disabled checked' : ''} value="${esc(code)}" data-label="${esc(name)}"><span><b>${esc(name)}</b>${have.has(code) ? '<small>já cadastrado</small>' : `<input class="mono lib-code" value="${esc(code)}" title="Nome de spawn no seu servidor">`}</span></label>`).join('')}</div></div>`).join('')}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;align-items:center"><button class="btn sm" id="libAdd">Adicionar selecionados</button><button type="button" class="btn ghost sm" data-close>Cancelar</button><span class="help" id="libCnt" style="margin:0"></span></div>`);
    const cnt = () => { $('#libCnt').textContent = $$('#modBox .lib-it:not(.has) input[type=checkbox]:checked').length + ' selecionado(s)'; };
    $('#modBox .lib').addEventListener('change', cnt);
    $('#modBox .lib').addEventListener('click', e => { if (e.target.classList.contains('lib-code')) e.preventDefault(); });
    $('#libQ').oninput = e => { const q = norm(e.target.value); $$('#modBox .lib-it').forEach(it => { it.hidden = !!q && !it.dataset.n.includes(q); }); $$('#modBox .lib-g').forEach(g => { g.hidden = !$$('.lib-it:not([hidden])', g).length; }); };
    $('#libAll').onclick = () => { $$('#modBox .lib-it:not(.has):not([hidden]) input[type=checkbox]').forEach(x => (x.checked = true)); cnt(); };
    $('#libAdd').onclick = async () => {
      const sel = $$('#modBox .lib-it:not(.has)').filter(it => $('input[type=checkbox]', it).checked);
      if (!sel.length) return toast('Marque pelo menos um carro', 1);
      let n = 0;
      sel.forEach(it => { const code = $('.lib-code', it).value.trim(), label = $('input[type=checkbox]', it).dataset.label; if (code && !c.vehicles.some(v => v.code === code)) { c.vehicles.push({ code, label, note: 'nome sugerido: conferir no servidor' }); n++; } });
      if (!n) return toast('Esses carros já estão na lista', 1);
      closeModal(); catT = 'vehicles';
      if (await save(true)) toast(`${n} carro(s) adicionado(s). Envie as imagens e teste no jogo.`);
    };
    cnt();
  };
  /* ---------- assistente: cadastrar item em 3 passos */
  const TIPOS = { items: ['bag', 'Item do inventário', 'Rádio, lockpick, identidade...'], vehicles: ['car', 'Veículo', 'Carro, moto, helicóptero'], groups: ['crown', 'VIP / grupo', 'VIP Ouro, permissão, cargo'], commands: ['star', 'Comando', 'Casa, mansão, qualquer comando do console'] };
  const EX = { items: ['radio', 'Rádio'], vehicles: ['sultan', 'Sultan RS'], groups: ['VipOuro', 'VIP Ouro'], commands: ['addhouse {id} mansao', 'Mansão VIP'] };
  const newItem = (type, opts = {}) => {
    let k = type || null, niImg0 = '';
    const pks = D.packages || [];
    const step1 = () => openModal(`<h3>Cadastrar item do jogo</h3><p class="help">O que esse item é no jogo?</p>
      <div class="type-pick">${Object.entries(TIPOS).map(([t, [ic, n, d]]) => `<button type="button" data-tp="${t}">${window.C2I.svg(ic)}<b>${n}</b><small>${d}</small></button>`).join('')}</div>
      <p class="help" style="margin:12px 0 0">Dinheiro não precisa cadastrar: no pacote é só escolher <b>Dinheiro (banco)</b> e digitar o valor.</p>`) || bind1();
    const bind1 = () => $$('#modBox [data-tp]').forEach(b => b.onclick = () => { k = b.dataset.tp; step2(); });
    const step2 = () => {
      const A = CAT[k], [ic, n] = TIPOS[k], [exC, exL] = EX[k], gid = sessionStorage.getItem('c2_tgid') || '';
      const live = MODE === 'server' || remote();
      openModal(`<h3>${window.C2I.svg(ic)} ${n}</h3>
        <form id="niF" class="form-grid">
          <div class="field"><label>${A.code}</label><input name="code" required autocomplete="off" placeholder="ex.: ${esc(exC)}" class="mono"><small id="niWarn" class="ni-warn"></small></div>
          <div class="field"><label>Nome que a staff e o jogador veem</label><input name="label" placeholder="ex.: ${esc(exL)}"></div>
          ${k === 'items' ? `<div class="field"><label>Quantidade padrão</label><input name="qty" type="number" min="1" value="1"></div>` : ''}
          ${k === 'groups' ? `<div class="field"><label>Dias de duração</label><div class="days"><input name="days" type="number" min="0" value="30">${[7, 15, 30, 60, 0].map(d => `<button type="button" class="mini" data-dd="${d}">${d ? d + 'd' : 'Para sempre'}</button>`).join('')}</div></div>` : ''}
          <div class="field full"><p class="help" style="margin:0">${A.help}</p></div>
          <div class="ni-prev full"><div class="ni-img" id="niImg"></div><div><small>COMO VAI APARECER NA LOJA</small><span id="niPrev">-</span></div>
            <span style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="mini y" id="niSug" hidden>Ver imagem sugerida</button><label class="upl"><input type="file" accept="image/*" id="niFile" hidden>${window.C2I.svg('camera')}<b>Enviar imagem</b><small>PNG com fundo transparente</small></label></span></div>
          <div class="field full"><label>Colocar em um pacote agora (opcional)</label><select name="pk"><option value="">Só cadastrar, sem colocar em pacote</option>${pks.map(p => `<option value="${esc(p.id)}" ${opts.pk === p.id ? 'selected' : ''}>${esc(p.name)} · ${BRL(p.price)}</option>`).join('')}</select></div>
          ${live ? `<div class="field full"><label class="toggle"><input type="checkbox" name="test"> Testar no jogo depois de salvar</label><input name="gid" placeholder="Seu ID na cidade (/meuid)" value="${esc(gid)}" style="margin-top:8px"></div>` : ''}
          <div class="full" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm">Salvar item</button>${type ? '' : '<button type="button" class="btn ghost sm" id="niBack">Voltar</button>'}<button type="button" class="btn ghost sm" data-close>Cancelar</button></div>
        </form>`);
      const F = $('#niF');
      const upd = () => {
        const code = F.code.value.trim(), label = F.label.value.trim() || code;
        const a = { type: A.type, value: code, amount: Number(F.qty?.value) || 1, days: Number(F.days?.value) || 0 };
        const w = [];
        if (code && c[k].some(x => x.code === code)) w.push('Já existe na lista: salvar atualiza o nome.');
        if (k !== 'commands' && /\s/.test(code)) w.push('Nome técnico não costuma ter espaço. Confira no jogo.');
        if (k === 'commands' && code && !/\{(id|source)\}/.test(code)) w.push('Sem {id}: o comando não sabe para qual jogador vai.');
        if (k === 'vehicles' && code && code !== code.toLowerCase() && code !== code.toUpperCase()) w.push('Misturou maiúsculas e minúsculas: use igual à sua garagem.');
        $('#niWarn').textContent = w.join(' ');
        $('#niImg').innerHTML = niImage ? `<img src="${esc(niImage)}" alt="">` : window.C2I.svg({ item: 'bag', vehicle: 'car', group: 'crown', command: 'star' }[A.type]) + '<em>sem imagem</em>';
        const sb = $('#niSug'); if (sb) sb.hidden = !code || !suggestImg(A.type, code) || !!niImage;
        $('#niPrev').textContent = code ? (k === 'items' ? a.amount + 'x ' + label : k === 'groups' ? label + (a.days ? ' · ' + a.days + ' dias' : ' · permanente') : k === 'vehicles' ? 'Veículo: ' + label : label) : '-';
      };
      let niImage = niImg0; niImg0 = '';
      F.addEventListener('input', upd);
      const keep = () => ({ code: F.code.value, label: F.label.value, qty: F.qty?.value, days: F.days?.value, pk: F.pk.value, gid: F.gid?.value, test: F.test?.checked });
      $('#niSug').onclick = () => {
        const v = keep();
        reviewImage({ name: v.label, code: v.code.trim(), type: A.type, onUse: url => { reopen(v, url); } });
      };
      const reopen = (v, url) => { niImg0 = url || ''; step2(); const G = $('#niF'); G.code.value = v.code; G.label.value = v.label; if (G.qty) G.qty.value = v.qty; if (G.days) G.days.value = v.days; G.pk.value = v.pk; if (G.gid) G.gid.value = v.gid; if (G.test) G.test.checked = v.test; G.dispatchEvent(new Event('input')); };
      $('#niFile').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { e.target.closest('label').querySelector('small').textContent = 'Enviando...'; niImage = await upImage(f); e.target.closest('label').querySelector('small').textContent = f.name; upd(); } catch (err) { toast(err.message || 'Imagem inválida', 1); } };
      $$('#niF [data-dd]').forEach(b => b.onclick = () => { F.days.value = b.dataset.dd; upd(); });
      $('#niBack')?.addEventListener('click', step1);
      F.code.focus();
      F.onsubmit = async ev => {
        ev.preventDefault();
        const code = F.code.value.trim(); if (!code) return;
        const x = c[k].find(y => y.code === code) || (c[k].push({ code }), c[k][c[k].length - 1]);
        x.label = F.label.value.trim() || x.label || ''; if (niImage) x.image = niImage; if (F.qty) x.qty = Number(F.qty.value) || 1; if (F.days) x.days = Number(F.days.value) || 0;
        const btn = F.querySelector('.btn'); btn.disabled = true; btn.textContent = 'Salvando…';
        if (!(await save(true))) { btn.disabled = false; btn.textContent = 'Salvar item'; return; }
        const act = { type: A.type, value: code }; if (k === 'items') act.amount = x.qty || 1; if (k === 'groups') act.days = x.days || 0;
        if (F.pk.value) {
          const packages = D.packages.map(p => p.id === F.pk.value ? { ...p, actions: [...(p.actions || []), act] } : p);
          try { await api('/api/admin/store', 'PUT', { packages }); await reload(); } catch (err) { toast(err.message, 1); }
        }
        const gid = F.gid?.value.trim();
        if (F.test?.checked && gid) {
          sessionStorage.setItem('c2_tgid', gid);
          try { const r = await api('/api/admin/test-order', 'POST', { gameId: gid, actions: [act], label: x.label || code }); toast(`Teste ${r.code} enviado para o ID ${gid}. Confira no jogo e em Pedidos.`, 'info'); } catch (err) { toast(err.message, 1); }
        }
        closeModal(); toast(`${x.label || code} cadastrado${F.pk.value ? ' e colocado no pacote' : ''}`); catalog();
      };
      upd();
    };
    k ? step2() : step1();
  };
  const tab = $('#tab');
  tab.onchange = async e => {
    const f = e.target.dataset?.img; if (!f || !e.target.files[0]) return;
    const [k, i] = f.split(':');
    try { toast('Enviando imagem...', 'info'); c[k][+i].image = await upImage(e.target.files[0]); touch(); draw(); toast('Imagem pronta. Clique em Salvar alterações.'); } catch (err) { toast(err.message || 'Não deu pra ler essa imagem', 1); }
  };
  tab.oninput = e => {
    if (e.target.type === 'file') return;
    const tr = e.target.closest('tr[data-k]'); if (!tr) { if (e.target.id === 'catGid') sessionStorage.setItem('c2_tgid', e.target.value.trim()); return; }
    const f = e.target.dataset.f, x = c[tr.dataset.k][+tr.dataset.i];
    x[f] = (f === 'days' || f === 'qty') ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value; touch();
  };
  tab.onclick = async e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.pe) return editDelivery(t.dataset.pe);
    if (t.dataset.ct2) { catT = t.dataset.ct2; return draw(); }
    if (t.dataset.rv) {
      const [k, i] = t.dataset.rv.split(':'), x = c[k][+i];
      if (!x.code) return toast('Preencha o nome técnico antes', 1);
      return reviewImage({ name: x.label, code: x.code, type: CAT[k].type, current: x.image, onUse: async url => { if (url) x.image = url; else delete x.image; if (await save(true)) toast(url ? 'Imagem aprovada e salva' : 'Imagem removida'); } });
    }
    if (t.dataset.cn) return newItem(t.dataset.cn);
    if (t.id === 'carLib') return carLibrary();
    if (t.dataset.ca) { c[t.dataset.ca].push({ code: '', label: '' }); touch(); draw(); const ins = $$(`tr[data-k=${t.dataset.ca}] [data-f=code]`); ins.at(-1)?.focus(); }
    if (t.dataset.cr) { const [k, i] = t.dataset.cr.split(':'); c[k].splice(+i, 1); touch(); draw(); }
    if (t.dataset.cp) {
      const k = t.dataset.cp, A = CAT[k];
      openModal(`<h3>Colar lista: ${A.name}</h3><p class="help">Uma por linha: <b>código;nome exibido${A.extra ? ';' + A.extra.toLowerCase() : ''}</b>. O nome é opcional. Ex.:<br><code class="mono">${k === 'groups' ? 'Ouro;VIP Ouro;30' : k === 'items' ? 'radio;Rádio;1' : k === 'vehicles' ? 'sultanrs;Sultan RS' : 'addvip {id} ouro;VIP Ouro por comando'}</code></p>
        <textarea id="catPaste" rows="10" style="width:100%" placeholder="cole aqui"></textarea><div style="display:flex;gap:8px;margin-top:12px"><button class="btn sm" id="catPasteOk">Adicionar</button><button class="btn ghost sm" type="button" onclick="document.getElementById('mod').hidden=true">Cancelar</button></div>`);
      $('#catPasteOk').onclick = () => {
        let n = 0;
        $('#catPaste').value.split('\n').map(l => l.trim()).filter(Boolean).forEach(l => {
          const [code, label = '', ex = ''] = l.split(/[;\t]/).map(s => s.trim()); if (!code || c[k].some(x => x.code === code)) return;
          const x = { code, label }; if (A.extra && ex !== '') x[k === 'groups' ? 'days' : 'qty'] = Number(ex) || 0; c[k].push(x); n++;
        });
        closeModal(); if (n) touch(); draw(); toast(n ? `${n} adicionado(s). Clique em Salvar itens.` : 'Nada novo para adicionar.');
      };
    }
    if (t.dataset.ct) {
      const [k, i] = t.dataset.ct.split(':'), x = c[k][+i], A = CAT[k], gid = $('#catGid').value.trim();
      if (!x.code) return toast('Preencha o código antes de testar', 1);
      const act = { type: A.type, value: x.code }; if (k === 'items') act.amount = Number(x.qty) || 1; if (k === 'groups') act.days = Number(x.days) || 0;
      if (MODE !== 'server' && !remote()) {
        const cmd = `cohab2_teste ${gid || '<ID>'} ${A.type} ${A.type === 'command' ? '"' + x.code + '"' : x.code}${k === 'items' ? ' ' + act.amount : k === 'groups' ? ' ' + act.days : ''}`;
        navigator.clipboard?.writeText(cmd); return toast('Comando copiado: ' + cmd);
      }
      if (!gid) { $('#catGid').focus(); return toast('Informe o ID do jogador para o teste', 1); }
      try { const r = await api('/api/admin/test-order', 'POST', { gameId: gid, actions: [act], label: (x.label || x.code) }); toast(`Teste ${r.code} na fila. Veja o resultado em Pedidos.`); } catch (err) { toast(err.message, 1); }
    }
  };
  draw();
}
function openModal(html) { $('#modBox').innerHTML = html; $('#mod').hidden = false; }
function closeModal() { $('#mod').hidden = true; }
document.addEventListener('click', e => { if (e.target.closest('[data-close]') || e.target.id === 'mod') closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

/* ============================================================ paleta de comandos (Ctrl K) */
let cmdSel = 0, cmdItems = [];
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function cmdSource() {
  const L = [];
  navKeys().forEach(a => L.push({ sec: 'Ir para', ic: 'arrow', t: a.textContent.replace(/Alt \d/, '').trim(), s: groupOf(a.dataset.t), go: () => goTab(a.dataset.t) }));
  L.push({ sec: 'Ações', ic: 'store', t: 'Criar pacote novo', s: 'Loja', go: () => { goTab('store'); setTimeout(() => $('#addPk')?.click(), 80); } });
  L.push({ sec: 'Ações', ic: 'bag', t: 'Cadastrar item do jogo', s: 'Itens do jogo', go: () => { goTab('catalog'); setTimeout(() => $('[data-ca=items]')?.click(), 80); } });
  L.push({ sec: 'Ações', ic: 'eye', t: 'Abrir o site', s: 'nova aba', go: () => open('./', '_blank') });
  if ('Notification' in window && Notification.permission === 'default' && MODE === 'server') L.push({ sec: 'Ações', ic: 'bolt', t: 'Ativar alertas de pedidos no computador', s: 'notificações', go: () => Notification.requestPermission().then(p => toast(p === 'granted' ? 'Alertas ativados' : 'Alertas não autorizados', p !== 'granted')) });
  (D.packages || []).forEach(p => L.push({ sec: 'Pacotes', ic: 'gem', t: p.name, s: BRL(p.price), go: () => { goTab('catalog'); setTimeout(() => $(`[data-pe="${p.id}"]`)?.click(), 80); } }));
  (D.sections || []).forEach((sc, si) => sc.groups.forEach(g => g.rules.forEach(r => L.push({ sec: 'Regras', ic: 'book', t: r.title, s: sc.title, go: () => { goTab('rules'); setTimeout(() => { $$('.re-sec')[si]?.click(); }, 80); } }))));
  (D.orders || []).slice(0, 300).forEach(o => L.push({ sec: 'Pedidos', ic: 'wallet', t: o.code + ' · ID ' + o.gameId, s: (STL[o.status] || o.status), k: [o.email, o.discord, o.name].join(' '), go: () => { goTab('orders'); setTimeout(() => { const i = $('#oq'); if (i) { i.value = o.code; i.dispatchEvent(new Event('input', { bubbles: true })); } }, 80); } }));
  const c = D.catalog || {};
  ['items', 'vehicles', 'groups', 'commands'].forEach(k => (c[k] || []).forEach(x => L.push({ sec: 'Itens do jogo', ic: 'bag', t: x.label || x.code, s: x.code, go: () => goTab('catalog') })));
  return L;
}
function goTab(t) { if (tab === t) return; if (dirty && !confirmLeave()) return; tab = t; draft = null; dirty = false; render(); }
function openCmd() { if (!D) return; $('#cmdk').hidden = false; $('#cmdkInput').value = ''; drawCmd(''); setTimeout(() => $('#cmdkInput').focus(), 10); }
function closeCmd() { $('#cmdk').hidden = true; }
function drawCmd(q) {
  const all = cmdSource(), n = norm(q).trim().split(/\s+/).filter(Boolean);
  cmdItems = (n.length ? all.filter(x => { const h = norm(x.t + ' ' + x.s + ' ' + (x.k || '')); return n.every(w => h.includes(w)); }) : all.filter(x => ['Ir para', 'Ações'].includes(x.sec))).slice(0, 60);
  cmdSel = 0; let last = '';
  $('#cmdkList').innerHTML = cmdItems.length ? cmdItems.map((x, i) => { const h = x.sec !== last ? `<div class="cmdk-sec">${esc(x.sec)}</div>` : ''; last = x.sec; return h + `<div class="cmdk-it ${i ? '' : 'on'}" data-ci="${i}">${window.C2I.svg(x.ic)}<b>${esc(x.t)}</b><small>${esc(x.s || '')}</small></div>`; }).join('') : '<div class="cmdk-empty">Nada encontrado.</div>';
}
function pickCmd(i) { const x = cmdItems[i]; if (!x) return; closeCmd(); x.go(); }
$('#cmdkInput').addEventListener('input', e => drawCmd(e.target.value));
$('#cmdkList').addEventListener('click', e => { const it = e.target.closest('[data-ci]'); if (it) pickCmd(+it.dataset.ci); });
$('#cmdk').addEventListener('click', e => { if (e.target.id === 'cmdk') closeCmd(); });
$('#cmdBtn').onclick = openCmd; $('#sideSearch').onclick = openCmd;
document.addEventListener('keydown', e => {
  if ($('#shell').hidden) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('#cmdk').hidden ? openCmd() : closeCmd(); return; }
  if (!$('#cmdk').hidden) {
    if (e.key === 'Escape') return closeCmd();
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); cmdSel = Math.max(0, Math.min(cmdItems.length - 1, cmdSel + (e.key === 'ArrowDown' ? 1 : -1)));
      $$('.cmdk-it').forEach((el, i) => el.classList.toggle('on', i === cmdSel)); $$('.cmdk-it')[cmdSel]?.scrollIntoView({ block: 'nearest' });
    }
    if (e.key === 'Enter') { e.preventDefault(); pickCmd(cmdSel); }
    return;
  }
  if (e.altKey && /^[1-9]$/.test(e.key)) { const a = navKeys()[+e.key - 1]; if (a) { e.preventDefault(); a.click(); } }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    const b = (!$('#mod').hidden && ($('#modBox .btn:not(.ghost)'))) || ($('#dirtyBar') && !$('#dirtyBar').hidden && $('#publish')) || ($('#catSave') && !$('#catSave').disabled && $('#catSave')) || $('#tab form .btn:not(.ghost)[type=submit], #tab form > .btn:not(.ghost)');
    if (b) b.click(); else toast('Nada para salvar aqui', 'info');
  }
});

/* botões de arquivo em português, no visual do painel */
function prettyFiles(root = document) {
  root.querySelectorAll('input[type=file]:not([data-pretty])').forEach(inp => {
    inp.dataset.pretty = 1;
    if (inp.closest('label')) return;
    const lab = document.createElement('label'); lab.className = 'upl';
    lab.innerHTML = window.C2I.svg('camera') + '<b>Enviar imagem</b><small>PNG, JPG ou WEBP</small>';
    inp.replaceWith(lab); lab.prepend(inp); inp.hidden = true;
    inp.addEventListener('change', () => { const f = inp.files?.[0]; if (f) lab.querySelector('small').textContent = f.name; });
  });
}
new MutationObserver(() => prettyFiles($('#tab'))).observe($('#tab'), { childList: true, subtree: true });
new MutationObserver(() => prettyFiles($('#modBox'))).observe($('#modBox'), { childList: true, subtree: true });

buildNav();
$$('[data-ic]').forEach(el => (el.innerHTML = window.C2I.svg(el.dataset.ic)));
boot();
})();

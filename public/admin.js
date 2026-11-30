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
    return { me: { user: GH.user, name: GH.user, role: 'owner' }, settings: { ...S(), mpConfigured: false }, sections: GH.site.sections, packages: GH.site.packages, categories: GH.site.categories || [], coupons: [], orders: [], users: [], log: [], status: { ...st, lastSeen: null } };
  }
  if (url === '/api/admin/sections') { GH.site.sections = body.sections; S().rulesUpdatedAt = Date.now(); S().rulesUpdatedBy = GH.user + (body.note ? ' · ' + body.note : ''); await ghSave('Regras: ' + (body.note || 'atualização')); return { ok: true }; }
  if (url === '/api/admin/store') { if (body.packages) GH.site.packages = body.packages; if (body.categories) GH.site.categories = body.categories; await ghSave('Loja atualizada'); return { ok: true }; }
  if (url === '/api/admin/settings') {
    const keys = ['serverName', 'tagline', 'subtitle', 'discordUrl', 'connectUrl', 'instagramUrl', 'tiktokUrl', 'youtubeUrl', 'announcement', 'accent', 'logo', 'emblem', 'storeOpen', 'storeNotice', 'footer', 'heroStats', 'fivemCode', 'storeUrl', 'framework'];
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

async function api(url, method = 'GET', body) {
  if (MODE === 'github') return ghApi(url, method, body);
  const r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && !url.endsWith('/login')) { showLogin(); throw new Error('Sessão expirada'); }
  if (!r.ok) throw new Error(j.error || 'Erro');
  return j;
}
function toast(t, bad) { const el = document.createElement('div'); el.className = 'toast'; if (bad) el.style.background = '#ff7070'; el.textContent = t; $('#toasts').append(el); setTimeout(() => el.remove(), 2900); }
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
    $('[data-t=orders]').style.display = 'none';
    $('[data-t=team]').innerHTML = `<i>${window.C2I.svg('copy')}</i>Backup`;
    TITLES.team = 'Backup';
  }
  $('#login').hidden = true; $('#shell').hidden = false;
  $('#meName').innerHTML = esc(D.me.name) + (MODE === 'github' ? '<br><span class="mode-pill">● GitHub Pages</span>' : '');
  const pend = D.orders.filter(o => o.status === 'pending' || o.delivery?.status === 'error').length;
  $('#pendBadge').textContent = pend || '';
  render();
}
async function reload() { D = await api('/api/admin/data'); const p = D.orders.filter(o => o.status === 'pending' || o.delivery?.status === 'error').length; $('#pendBadge').textContent = p || ''; }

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
function confirmLeave() { return window.confirm('Há alterações não publicadas. Descartar?'); }
addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

const TITLES = { dash: 'Visão geral', rules: 'Regras', store: 'Loja e pacotes', orders: 'Pedidos', fivem: 'Integração FiveM', settings: 'Configurações', team: 'Equipe e backup' };
function render() {
  $$('#sideNav a').forEach(a => a.classList.toggle('on', a.dataset.t === tab));
  $('#tabTitle').textContent = TITLES[tab];
  $('#tabActions').innerHTML = '';
  ({ dash, rules, store, orders, fivem, settings, team })[tab]();
}
function setDirty(v = true) {
  dirty = v;
  const bar = $('#dirtyBar'); if (bar) bar.hidden = !v;
}

/* ============================================================ visão geral */
function dash() {
  if (MODE === 'github') return dashGh();
  const paid = D.orders.filter(o => ['paid', 'delivered'].includes(o.status));
  const today = new Date().toDateString();
  const month = new Date().getMonth();
  const st = D.status;
  $('#tab').innerHTML = `
    <div class="cards">
      <div class="kpi"><small>Faturamento no mês</small><b>${BRL(paid.filter(o => new Date(o.paidAt || o.createdAt).getMonth() === month).reduce((s, o) => s + o.total, 0))}</b><span>${paid.length} pedidos pagos no total</span></div>
      <div class="kpi"><small>Pedidos hoje</small><b>${D.orders.filter(o => new Date(o.createdAt).toDateString() === today).length}</b><span>${BRL(paid.filter(o => new Date(o.paidAt || 0).toDateString() === today).reduce((s, o) => s + o.total, 0))} pagos hoje</span></div>
      <div class="kpi"><small>Aguardando</small><b>${D.orders.filter(o => o.status === 'pending').length}</b><span>pagamentos pendentes</span></div>
      <div class="kpi"><small>Entregas</small><b>${D.orders.filter(o => o.status === 'paid').length}</b><span>${D.orders.filter(o => o.delivery?.status === 'error').length} com erro · ${D.orders.filter(o => o.delivery?.status === 'waiting').length} aguardando jogador</span></div>
    </div>
    <div class="two">
      <div class="panel"><h3>Servidor FiveM <span class="dotlive ${st.online ? 'on' : ''}"></span></h3>
        ${st.online ? `<p>Conectado · <b>${st.players}/${st.maxPlayers}</b> jogadores online.</p>` : `<p style="color:var(--muted)">O resource <b>cohab2_loja</b> ainda não se conectou${st.lastSeen ? ` (último sinal: ${dt(st.lastSeen)})` : ''}. Veja a aba <a style="color:var(--sodium);cursor:pointer" data-go="fivem">Integração FiveM</a>.</p>`}
        <p style="color:var(--muted);margin:0">Pix automático: <b style="color:${D.settings.mpConfigured ? 'var(--ok)' : 'var(--sodium)'}">${D.settings.mpConfigured ? 'Mercado Pago ativo' : 'não configurado (modo manual)'}</b></p>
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
    <div class="panel"><h3>Atalhos</h3><div style="display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn sm" data-go="rules">Editar regras</button><button class="btn ghost sm" data-go="store">Editar loja</button><button class="btn ghost sm" data-go="settings">Textos, logo e links</button><button class="btn ghost sm" data-go="fivem">Integração FiveM</button><a class="btn ghost sm" href="./" target="_blank">Abrir o site</a></div></div>
    <div class="panel"><h3>Como funciona aqui</h3><p class="help" style="margin:0">Tudo que você publica neste painel é salvo no repositório <b>${esc(GH.repo)}</b> e o GitHub Pages atualiza o site em cerca de 1 minuto. Vendas pelo site com Pix e entrega automática precisam do servidor do site rodando. Enquanto isso, a loja manda o jogador comprar pelo Discord.</p></div>`;
}
function topSellers(paid) {
  const m = {};
  paid.forEach(o => o.items.forEach(i => { m[i.name] ??= { q: 0, v: 0 }; m[i.name].q += i.qty; m[i.name].v += i.qty * i.price; }));
  const l = Object.entries(m).sort((a, b) => b[1].v - a[1].v).slice(0, 6);
  return l.length ? `<table class="tbl"><tbody>${l.map(([n, x]) => `<tr><td>${esc(n)}</td><td class="mono">${x.q}×</td><td class="mono" style="text-align:right">${BRL(x.v)}</td></tr>`).join('')}</tbody></table>` : '<p style="color:var(--muted)">Sem vendas ainda.</p>';
}
document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) { tab = g.dataset.go; render(); } });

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
        <div class="dirty-bar" id="dirtyBar" ${dirty ? '' : 'hidden'}><span>Alterações não publicadas</span><input id="pubNote" placeholder="O que mudou? (aparece no site)"><button class="btn ghost sm" id="discard">Descartar</button><button class="btn sm" id="publish">Publicar regras</button></div>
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
  try { await api('/api/admin/sections', 'PUT', { sections: draft, note: $('#pubNote').value }); await reload(); draft = null; setDirty(false); rules(); toast('Regras publicadas no site'); }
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
      <div class="panel" ${MODE === 'github' ? 'hidden' : ''}><h3>Cupons <button class="mini ok" id="addCp">+ Cupom</button></h3>
        <table class="tbl"><thead><tr><th>Código</th><th>%</th><th>Limite</th><th>Usos</th><th>Ativo</th><th></th></tr></thead><tbody>
        ${draft.coupons.map((c, i) => `<tr><td><input value="${esc(c.code)}" data-kc="${i}" style="width:110px;height:34px;padding:0 8px;border-radius:8px;background:var(--asphalt);border:1px solid var(--line2);text-transform:uppercase"></td><td><input type="number" value="${c.percent}" data-kp="${i}" min="1" max="100" style="width:64px;height:34px;padding:0 8px;border-radius:8px;background:var(--asphalt);border:1px solid var(--line2)"></td><td><input type="number" value="${c.maxUses || ''}" data-km="${i}" placeholder="∞" style="width:70px;height:34px;padding:0 8px;border-radius:8px;background:var(--asphalt);border:1px solid var(--line2)"></td><td class="mono">${c.uses || 0}</td><td><label class="toggle"><input type="checkbox" data-ka="${i}" ${c.active ? 'checked' : ''}></label></td><td><button class="mini bad" data-kd="${i}">×</button></td></tr>`).join('')}
        </tbody></table></div>
    </div>
    <div class="dirty-bar" id="dirtyBar" ${dirty ? '' : 'hidden'}><span>Alterações na loja não publicadas</span><button class="btn ghost sm" id="discard">Descartar</button><button class="btn sm" id="publish">Publicar loja</button></div>`;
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
  const actRow = (a = { type: 'money', value: '' }) => `<div class="act-row"><select data-a="type">${Object.entries(ACTIONS).map(([k, v]) => `<option value="${k}" ${a.type === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select><input data-a="value" value="${esc(a.value)}" placeholder="${esc(ACTIONS[a.type]?.v || '')}"><input data-a="extra" value="${esc(a.amount ?? a.days ?? '')}" placeholder="${esc(ACTIONS[a.type]?.extra || '-')}" ${ACTIONS[a.type]?.extra ? '' : 'disabled'}><button type="button" class="mini bad" data-arm>×</button></div>`;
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
        <div id="acts">${(p.actions || []).map(actRow).join('')}</div>
        <button type="button" class="mini ok" id="addAct">+ Adicionar entrega</button>
      </div>
      <button class="btn">Aplicar no pacote</button>
    </form>`);
  const acts = $('#acts');
  $('#addAct').onclick = () => acts.insertAdjacentHTML('beforeend', actRow());
  acts.onclick = e => { if (e.target.closest('[data-arm]')) e.target.closest('.act-row').remove(); };
  acts.onchange = e => { if (e.target.dataset.a === 'type') { const row = e.target.closest('.act-row'); const A = ACTIONS[e.target.value]; row.querySelector('[data-a=value]').placeholder = A.v; const ex = row.querySelector('[data-a=extra]'); ex.placeholder = A.extra || '-'; ex.disabled = !A.extra; } };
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
  return `<div class="scroll-x"><table class="tbl"><thead><tr><th>Código</th><th>Data</th><th>ID jogo</th><th>Itens</th><th>Total</th><th>Status</th><th></th></tr></thead><tbody>
  ${list.map(o => {
    const err = o.delivery?.status === 'error', wait = o.delivery?.status === 'waiting';
    return `<tr><td class="mono"><a style="cursor:pointer;color:var(--sodium)" data-od="${o.id}">${esc(o.code)}</a></td><td class="mono">${dt(o.createdAt)}</td><td class="mono">${esc(o.gameId)}</td>
      <td>${o.items.map(i => `${i.qty}× ${esc(i.name)}`).join(', ')}</td><td class="mono">${BRL(o.total)}</td>
      <td><span class="st ${err ? 'error' : o.status}">${err ? 'Erro na entrega' : wait ? 'Aguardando jogador' : STL[o.status]}</span></td>
      <td style="text-align:right;white-space:nowrap">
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
    const [id, act] = b.dataset.oa.split(':');
    const msg = { approve: 'Aprovar este pagamento manualmente? A entrega será enviada ao servidor.', cancel: 'Cancelar este pedido?', redeliver: 'Enviar a entrega de novo para o servidor? (o jogador recebe tudo outra vez)', delivered: 'Marcar como entregue sem passar pelo servidor?' }[act];
    if (!confirm(msg)) return;
    try { await api(`/api/admin/orders/${id}/${act}`, 'POST'); await reload(); render(); toast('Pedido atualizado'); } catch (err) { toast(err.message, 1); }
  };
}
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
    ${[['all', 'Todos'], ['pending', 'Aguardando'], ['paid', 'Entregando'], ['error', 'Com erro'], ['delivered', 'Entregues'], ['cancelled', 'Cancelados']].map(([k, v]) => `<button class="mini ${ordF.s === k ? 'y' : ''}" data-of="${k}">${v}</button>`).join('')}</div><div id="ordList"></div></div>`;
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
        <div><small style="color:var(--muted)">Pagamento</small><br><b>${o.payMode === 'pix' ? 'Pix Mercado Pago' : 'Manual'}${o.paymentId ? ' · #' + esc(o.paymentId) : ''}</b></div>
        <div><small style="color:var(--muted)">Total</small><br><b>${BRL(o.total)}</b>${o.coupon ? ` <small>(cupom ${esc(o.coupon)} −${BRL(o.discount)})</small>` : ''}</div>
      </div>
      <div class="panel" style="margin:0"><h3>Itens</h3>${o.items.map(i => `<div style="display:flex;justify-content:space-between"><span>${i.qty}× ${esc(i.name)}</span><span class="mono">${BRL(i.price * i.qty)}</span></div>`).join('')}</div>
      <div class="panel" style="margin:0"><h3>Histórico</h3><ul class="hist">${o.history.map(h => `<li><small>${dt(h.at)}</small><span>${esc(h.msg)}</span></li>`).join('')}</ul></div>
    </div>`);
}

/* ============================================================ FiveM */
function fivem() {
  if (MODE === 'github') return fivemGh();
  const s = D.settings, st = D.status;
  const url = (s.publicUrl || location.origin).replace(/\/$/, '');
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
    <div class="panel"><h3>Chave da API</h3><p class="help">Cole no <b>config.lua</b> do resource <b>cohab2_loja</b>. Quem tem esta chave consegue confirmar entregas não compartilhe.</p>
      <div class="keyline"><input readonly value="${esc(s.fivemApiKey)}" id="apiKey"><button class="mini" id="cpKey">Copiar</button><button class="mini bad" id="regen">Gerar nova</button></div></div>
    <div class="panel"><h3>config.lua</h3><p class="help">Arquivo <b>resources/cohab2_loja/config.lua</b> no servidor FiveM:</p>
<div class="code">Config.ApiUrl      = 'http://127.0.0.1:3000'  -- mesma VPS; se for outra máquina use ${esc(url)}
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
  $('#cpKey').onclick = () => { navigator.clipboard.writeText(s.fivemApiKey); toast('Chave copiada'); };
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

/* ============================================================ configurações */
function settings() {
  const s = D.settings;
  const f = (k, label, ph = '', full) => `<div class="field ${full ? 'full' : ''}"><label>${label}</label><input name="${k}" value="${esc(s[k] ?? '')}" placeholder="${esc(ph)}"></div>`;
  $('#tab').innerHTML = `<form id="sf">
    <div class="panel"><h3>Identidade</h3><div class="form-grid">
      ${f('serverName', 'Nome da cidade')}${f('tagline', 'Subtítulo curto (abaixo do nome)')}
      ${f('subtitle', 'Frase do topo do site', '', 1)}${f('announcement', 'Aviso (faixa amarela e letreiro)', '', 1)}
      <div class="field"><label>Logo completa (com o nome)</label><div class="img-pick"><img src="${esc(s.logo)}" id="logoPrev" style="width:120px;object-fit:contain;background:#000"><input type="file" accept="image/*" id="logoIn"><input type="hidden" name="logo" value="${esc(s.logo)}"></div></div>
      <div class="field"><label>Emblema (ícone sem o nome)</label><div class="img-pick"><img src="${esc(s.emblem || 'assets/emblema.png')}" id="emPrev" style="object-fit:contain;background:#000"><input type="file" accept="image/*" id="emIn"><input type="hidden" name="emblem" value="${esc(s.emblem || 'assets/emblema.png')}"></div></div>
      <div class="field"><label>Cor de destaque (sirene)</label><input name="accent" type="color" value="${esc(s.accent || '#ff2a2a')}" style="height:50px;padding:4px"></div>
      ${f('footer', 'Rodapé', '', 1)}
      <label class="toggle"><input type="checkbox" name="heroStats" ${s.heroStats !== false ? 'checked' : ''}> Mostrar números no topo</label>
    </div></div>
    <div class="panel"><h3>Links</h3><div class="form-grid">
      ${f('connectUrl', 'Endereço de conexão (cfx.re/join/xxxx ou IP:porta)', 'cfx.re/join/abc123')}${f('discordUrl', 'Discord', 'https://discord.gg/...')}
      ${f('instagramUrl', 'Instagram')}${f('tiktokUrl', 'TikTok')}${f('youtubeUrl', 'YouTube')}${MODE === 'github' ? f('fivemCode', 'Código do servidor FiveM (cfx.re/join/...)', 'abc123') : f('publicUrl', 'Endereço público do site', 'https://seusite.com')}
    </div></div>
    <div class="panel"><h3>Loja e pagamento</h3><div class="form-grid">
      <label class="toggle full"><input type="checkbox" name="storeOpen" ${s.storeOpen !== false ? 'checked' : ''}> Loja aberta</label>
      ${f('storeNotice', 'Texto do topo da loja', '', 1)}
      ${f('storeUrl', 'Link do canal de compras/ticket no Discord (o botão "Comprar no Discord" abre aqui)', 'https://discord.com/channels/ID_DO_SERVIDOR/ID_DO_CANAL', 1)}
      ${MODE === 'github' ? '' : `<div class="field full"><label>Access Token do Mercado Pago (produção) ${s.mpConfigured ? '· <span style="color:var(--ok)">configurado</span>' : ''}</label><input name="mpAccessToken" type="password" placeholder="${s.mpConfigured ? '•••••••• (deixe vazio para manter)' : 'APP_USR-...'}" autocomplete="off"><small style="color:var(--dim)">Mercado Pago → Suas integrações → Credenciais de produção. Com o token, o Pix é gerado e aprovado automaticamente.</small></div>
      ${s.mpConfigured ? `<label class="toggle full"><input type="checkbox" id="mpRemove"> Remover token (voltar ao modo manual)</label>` : ''}
      ${f('manualPixKey', 'Chave Pix (modo manual, sem token)')}${f('manualPixInstructions', 'Instrução do modo manual')}`}
    </div></div>
    <button class="btn">Salvar configurações</button></form>`;
  $('#logoIn').onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    const data = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(file); });
    try { const { url } = await api('/api/admin/upload', 'POST', { data }); $('#sf [name=logo]').value = url; $('#logoPrev').src = url; } catch (err) { toast(err.message, 1); }
  };
  $('#emIn').onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    const data = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(file); });
    try { const { url } = await api('/api/admin/upload', 'POST', { data }); $('#sf [name=emblem]').value = url; $('#emPrev').src = url; } catch (err) { toast(err.message, 1); }
  };
  $('#sf').onsubmit = async e => {
    e.preventDefault();
    const b = Object.fromEntries(new FormData(e.target));
    b.storeOpen = !!b.storeOpen; b.heroStats = !!b.heroStats;
    if (!b.mpAccessToken) delete b.mpAccessToken;
    if (b.fivemCode) b.fivemCode = b.fivemCode.replace(/^.*cfx\.re\/join\//, '').trim();
    if ($('#mpRemove')?.checked) b.mpAccessToken = null;
    try { await api('/api/admin/settings', 'PUT', b); await reload(); settings(); toast('Configurações salvas'); } catch (err) { toast(err.message, 1); }
  };
}

/* ============================================================ equipe e backup */
function team() {
  if (MODE === 'github') {
    $('#tab').innerHTML = `<div class="panel"><h3>Backup do site</h3><p class="help">Baixe uma cópia de tudo (regras, loja e configurações). Para voltar uma versão antiga, envie o arquivo de backup.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" id="bkDown">Baixar backup</button><label class="btn ghost sm" style="cursor:pointer">Restaurar backup<input type="file" accept=".json" id="bkUp" hidden></label></div></div>
      <div class="panel"><h3>Histórico</h3><p class="help" style="margin:0">Cada publicação vira um commit no GitHub. Veja tudo em <a style="color:var(--sodium)" href="https://github.com/${esc(GH.repo)}/commits/${esc(GH.branch)}/public/site.json" target="_blank" rel="noopener">histórico de alterações</a>.</p></div>`;
    $('#bkDown').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(GH.site, null, 1)], { type: 'application/json' })); a.download = 'cohab2-site-backup.json'; a.click(); };
    $('#bkUp').onchange = async e => {
      const f = e.target.files[0]; if (!f || !confirm('Restaurar este backup? O conteúdo atual do site será substituído.')) return;
      try { const j = JSON.parse(await f.text()); if (!j.settings || !j.sections) throw new Error('Arquivo de backup inválido'); GH.site = j; await ghSave('Backup restaurado'); await reload(); toast('Backup restaurado'); } catch (err) { toast(err.message, 1); }
    };
    return;
  }
  $('#tab').innerHTML = `
    <div class="two">
      <div class="panel"><h3>Equipe</h3>
        <table class="tbl"><tbody>${D.users.map(u => `<tr><td><b>${esc(u.name)}</b><br><small class="mono" style="color:var(--muted)">${esc(u.user)}</small></td><td><span class="st ${u.role === 'owner' ? 'delivered' : 'paid'}">${u.role === 'owner' ? 'Dono' : 'Staff'}</span></td><td style="text-align:right">${u.role !== 'owner' && D.me.role === 'owner' ? `<button class="mini bad" data-ud="${esc(u.user)}">Remover</button>` : ''}</td></tr>`).join('')}</tbody></table>
        ${D.me.role === 'owner' ? `<form id="uf" class="form-grid" style="margin-top:16px">
          <div class="field"><label>Usuário</label><input name="user" required></div><div class="field"><label>Nome</label><input name="name"></div>
          <div class="field full"><label>Senha (mín. 6)</label><input name="pass" type="password" required minlength="6"></div>
          <button class="btn sm full">Adicionar / redefinir staff</button></form>` : ''}
      </div>
      <div>
        <div class="panel"><h3>Minha senha</h3><form id="pw" class="form-grid">
          <div class="field"><label>Senha atual</label><input name="current" type="password" required></div>
          <div class="field"><label>Nova senha</label><input name="next" type="password" required minlength="6"></div>
          <button class="btn sm full">Trocar senha</button></form></div>
        <div class="panel"><h3>Backup</h3><p class="help">Baixe tudo (regras, loja, pedidos, configurações) antes de reenviar o site para a hospedagem.</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn sm" href="/api/admin/export">Baixar backup</a>
          ${D.me.role === 'owner' ? `<label class="btn ghost sm" style="cursor:pointer">Restaurar backup<input type="file" accept=".json" id="imp" hidden></label>` : ''}</div></div>
      </div>
    </div>
    <div class="panel"><h3>Registro de atividade</h3><ul class="hist log">${D.log.map(l => `<li><small>${dt(l.at)}</small><span><b>${esc(l.who)}</b>: ${esc(l.what)}</span></li>`).join('')}</ul></div>`;
  $('#uf') && ($('#uf').onsubmit = async e => { e.preventDefault(); try { await api('/api/admin/users', 'POST', Object.fromEntries(new FormData(e.target))); await reload(); team(); toast('Staff salvo'); } catch (err) { toast(err.message, 1); } });
  $('#pw').onsubmit = async e => { e.preventDefault(); try { await api('/api/admin/password', 'POST', Object.fromEntries(new FormData(e.target))); e.target.reset(); toast('Senha alterada'); } catch (err) { toast(err.message, 1); } };
  $('#tab').onclick = async e => { const b = e.target.closest('[data-ud]'); if (!b || !confirm('Remover ' + b.dataset.ud + '?')) return; await api('/api/admin/users', 'POST', { remove: b.dataset.ud }); await reload(); team(); };
  $('#imp')?.addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f || !confirm('Restaurar este backup? Os dados atuais serão substituídos.')) return;
    try { await api('/api/admin/import', 'POST', JSON.parse(await f.text())); await reload(); toast('Backup restaurado'); team(); } catch (err) { toast(err.message, 1); }
  });
}

/* ============================================================ modal */
function openModal(html) { $('#modBox').innerHTML = html; $('#mod').hidden = false; }
function closeModal() { $('#mod').hidden = true; }
document.addEventListener('click', e => { if (e.target.closest('[data-close]') || e.target.id === 'mod') closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

$$('[data-ic]').forEach(el => (el.innerHTML = window.C2I.svg(el.dataset.ic)));
boot();
})();

/* COHAB 2 — conjunto de ícones SVG (traço 24px) + conversão de emoji → ícone */
(() => {
'use strict';
const P = {
  ban: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M4 12.5l5 5L20 6.5"/>',
  alert: '<path d="M12 3.5L2.5 20h19z"/><path d="M12 10v4.5M12 17.2v.3"/>',
  pin: '<path d="M12 16.5V22M8.5 3h7l-1 6 3.5 3.5h-12L9.5 9z"/>',
  money: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v.01M18 14.5v.01"/>',
  scale: '<path d="M12 3v18M6 21h12M4 7h16M7 7l-3 7a3 3 0 006 0zM17 7l-3 7a3 3 0 006 0z"/>',
  siren: '<path d="M7 18v-5.5a5 5 0 0110 0V18M4 21h16M5.5 18h13M12 2v2.2M4.2 5.2l1.5 1.5M19.8 5.2l-1.5 1.5"/>',
  users: '<circle cx="9" cy="8" r="3.4"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.8a3.4 3.4 0 010 6.4M21.5 20c0-2.6-1.4-4.5-3.6-5.4"/>',
  police: '<path d="M5 17H3v-4.5L5.2 8h13.6L21 12.5V17h-2M3 12.5h18M9.5 17h5M10 3.5h4M12 3.5V8"/><circle cx="7.3" cy="17" r="2"/><circle cx="16.7" cy="17" r="2"/>',
  car: '<path d="M5 17H3v-4.5L5.2 7.5h13.6L21 12.5V17h-2M3 12.5h18M9.5 17h5"/><circle cx="7.3" cy="17" r="2"/><circle cx="16.7" cy="17" r="2"/>',
  camera: '<rect x="2.5" y="7" width="13" height="10" rx="2"/><path d="M15.5 11l6-3.5v9l-6-3.5"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 00-4 10.5c.8.8 1 1.6 1 2.5h6c0-.9.2-1.7 1-2.5A6 6 0 0012 3z"/>',
  fire: '<path d="M12 21.5c3.9 0 7-2.8 7-6.8 0-3.7-2.6-5.6-3.8-9.7-1.8 1.6-2.7 3.7-2.9 5.6-1-.8-1.8-2-2-3.7-2.4 2.2-5.3 5-5.3 7.8 0 4 3.1 6.8 7 6.8z"/>',
  medic: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 7.5v9M7.5 12h9"/>',
  bank: '<path d="M3 21h18M4 10h16M12 3l8.5 4.5h-17zM6.5 10v8M10.5 10v8M13.5 10v8M17.5 10v8"/>',
  gun: '<path d="M3 8.5h16.5l1.5 2v2h-6.5l-1.5 3h-3.5l-1 4.5H5l1.2-5.5H3z"/>',
  moto: '<circle cx="5.5" cy="16.5" r="3.5"/><circle cx="18.5" cy="16.5" r="3.5"/><path d="M5.5 16.5l4-7h5l4 7M12.5 6h3.5l2 3.5"/>',
  flag: '<path d="M5 22V3.5M5 4h13l-2.5 4.5L18 13H5"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.4 8-8 9.2C7.4 20 4 17 4 12V6z"/>',
  shieldok: '<path d="M12 3l8 3v6c0 5-3.4 8-8 9.2C7.4 20 4 17 4 12V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  boom: '<path d="M12 2.5l1.8 5.6 5.7-1.9-3.2 5 4.9 3.3-5.9.5.6 6-4-4.4-3.9 4.4.6-6-5.9-.5 4.9-3.3-3.2-5 5.7 1.9z"/>',
  tire: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5"/><path d="M12 3v5.5M12 15.5V21M3 12h5.5M15.5 12H21"/>',
  heli: '<path d="M3 4.5h18M12 4.5V8M6 11h9.5a4 4 0 010 8H9.5A3.5 3.5 0 016 15.5zM15 14h6.5M9 19v2.5M15 19v2.5"/>',
  run: '<circle cx="14.5" cy="4" r="2"/><path d="M8.5 21l3-6.5 3.5 3V22M6 12.5l3.2-4h5.3l2.2 4 3 1M11.5 14.5L13 8.5"/>',
  hand: '<path d="M8 12V5.5a1.5 1.5 0 013 0V11M11 11V4a1.5 1.5 0 013 0v7M14 11V5.5a1.5 1.5 0 013 0V13M8 12V9.5a1.5 1.5 0 00-3 0V14c0 4.4 3 7.5 7 7.5s6-3.1 6-7.5v-3"/>',
  barrier: '<rect x="2.5" y="8" width="19" height="6" rx="1"/><path d="M7.5 8l-4 6M13.5 8l-4 6M19.5 8l-4 6M6 14v6.5M18 14v6.5"/>',
  bag: '<path d="M6 9a6 6 0 0112 0v11.5H6zM9.5 3.5h5M9 14h6"/>',
  doc: '<path d="M6 2.5h9l4 4v15H6zM14.5 2.5V7H19M9 12.5h7M9 16.5h7"/>',
  book: '<path d="M4 4.5A2 2 0 016 3h14v15H6a2 2 0 00-2 2zM4 19.5V4.5M20 18v3H6a2 2 0 01-2-2"/>',
  heart: '<path d="M12 20.5s-8.5-5-8.5-11.2A4.5 4.5 0 0112 6.5a4.5 4.5 0 018.5 2.8c0 6.2-8.5 11.2-8.5 11.2z"/><path d="M9.5 12h5M12 9.5v5"/>',
  pad: '<rect x="2" y="7" width="20" height="11" rx="5.5"/><path d="M7 10.5v4M5 12.5h4M15.5 11.5v.01M18 13.5v.01"/>',
  eye: '<path d="M2 12s3.7-7 10-7 10 7 10 7-3.7 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  bug: '<rect x="7.5" y="7" width="9" height="13.5" rx="4.5"/><path d="M12 7v13.5M9 4.5l1.5 2.5M15 4.5L13.5 7M3.5 11h4M16.5 11h4M3.5 16h4M16.5 16h4"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  spiral: '<path d="M12 12a1.6 1.6 0 101.6-1.6A3.2 3.2 0 1010.4 13.6a4.8 4.8 0 104.8-4.8A6.4 6.4 0 108.8 15.2"/>',
  door: '<path d="M5.5 21V3h11v18M3 21h16.5M13.5 12v.01"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/>',
  ticket: '<path d="M3 8a2 2 0 002-2h14a2 2 0 002 2v8a2 2 0 00-2 2H5a2 2 0 00-2-2z"/><path d="M14.5 6v2M14.5 11v2M14.5 16v2"/>',
  clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4.2l2.8 1.8M9.5 2.5h5"/>',
  crown: '<path d="M3 18.5h18M3.2 18.5L2 7l5.2 4.2L12 5l4.8 6.2L22 7l-1.2 11.5"/>',
  skull: '<path d="M12 3a8 8 0 00-8 8c0 2.8 1.6 4.6 3 5.6v3.9h10v-3.9c1.4-1 3-2.8 3-5.6a8 8 0 00-8-8zM10 20.5v-2.5M14 20.5v-2.5"/><circle cx="9" cy="11.5" r="1.6"/><circle cx="15" cy="11.5" r="1.6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 14h3"/>',
  headset: '<path d="M4 15v-3a8 8 0 0116 0v3"/><rect x="3" y="14" width="4" height="6.5" rx="1.5"/><rect x="17" y="14" width="4" height="6.5" rx="1.5"/>',
  house: '<path d="M3 11l9-7.5 9 7.5M5 9.5V20.5h14V9.5M10 20.5v-5.5h4v5.5"/>',
  flask: '<path d="M9 3h6M10 3v6.2L5 19a1.5 1.5 0 001.3 2.2h11.4A1.5 1.5 0 0019 19l-5-9.8V3M7.3 15h9.4"/>',
  gem: '<path d="M6 3.5h12L22 9 12 21 2 9zM2 9h20M9.5 3.5L8 9l4 12M14.5 3.5L16 9l-4 12"/>',
  mappin: '<path d="M12 22s7-6.2 7-12.2a7 7 0 10-14 0C5 15.8 12 22 12 22z"/><circle cx="12" cy="9.8" r="2.6"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.5 7.8L20 17M8.5 16.2L20 7"/>',
  store: '<path d="M3 9.5L5 4h14l2 5.5M4 9.5v11h16v-11M3 9.5h18M9.5 20.5V15h5v5.5"/>',
  ship: '<path d="M3 16.5l2.2 4h13.6l2.2-4zM5.5 16.5v-5h13v5M9 11.5V7.5h6v4M12 3v4.5"/>',
  truck: '<path d="M2 6h12v10.5H2zM14 9.5h4l3 3.5v3.5h-7"/><circle cx="6" cy="18" r="2"/><circle cx="17.5" cy="18" r="2"/>',
  city: '<path d="M2 21h20M3.5 21V9.5h5.5V21M9 21V3h8v18M17 21v-9.5h4V21M12 7h2M12 11h2M12 15h2"/>',
  repeat: '<path d="M17 2.5l3.5 3.5L17 9.5M3.5 11V9.5A3.5 3.5 0 017 6h13.5M7 21.5L3.5 18 7 14.5M20.5 13v1.5A3.5 3.5 0 0117 18H3.5"/>',
  link: '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20.5 20.5l-4.5-4.5"/>',
  swords: '<path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4.5 4.5M9.5 6.5L18 3h3v3l-3.5 8.5M5 13l6 6M3 21l4.5-4.5"/>',
  hands: '<path d="M8 13.5l2.8 2.8a2 2 0 002.9 0L19 11M2.5 11.5L7 7l4 1.8 3-1.3M21.5 11.5L17 7l-3.5 1.6L10 12M6.5 15.5l2 2"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 018 0V11M12 15v2"/>',
  unlock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 017.6-1.8M12 15v2"/>',
  bolt: '<path d="M13 2.5L4.5 14H11l-1 7.5 8.5-11.5H12z"/>',
  dot: '<circle cx="12" cy="12" r="3.5"/>',
  cart: '<path d="M3 4h2l2.4 11.2a2 2 0 002 1.6h7.7a2 2 0 002-1.5L21 8H6"/><circle cx="10" cy="20.5" r="1.3"/><circle cx="17" cy="20.5" r="1.3"/>',
  chevron: '<path d="M6 9l6 6 6-6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  discord: '<path d="M8.5 7.5C9.6 7 10.8 6.8 12 6.8s2.4.2 3.5.7M8.5 16.5c1.1.5 2.3.7 3.5.7s2.4-.2 3.5-.7M7 7.8C5 10 4 13 4.2 16.6c1.4 1.3 3 2.1 4.6 2.4l1-1.9M17 7.8c2 2.2 3 5.2 2.8 8.8-1.4 1.3-3 2.1-4.6 2.4l-1-1.9"/><circle cx="9.3" cy="13" r="1.2"/><circle cx="14.7" cy="13" r="1.2"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1L3.2 9.4l6.1-.8z"/>',
  wallet: '<path d="M3.5 7.5A2 2 0 015.5 5.5h12v3M3.5 7.5v11a2 2 0 002 2h15v-12h-15a2 2 0 01-2-2z"/><path d="M16 14.5h1.5"/>',
  pix: '<path d="M12 2.5l4 4-4 4-4-4zM12 13.5l4 4-4 4-4-4zM2.5 12l4-4 4 4-4 4zM13.5 12l4-4 4 4-4 4z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6v.01M3.5 12v.01M3.5 18v.01"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
  copy: '<rect x="8" y="8" width="12.5" height="12.5" rx="2"/><path d="M16 8V5.5a2 2 0 00-2-2H5.5a2 2 0 00-2 2V14a2 2 0 002 2H8"/>',
};
const E = {
  '❤️‍🩹': 'heart', '🚗💥': 'boom',
  '❌': 'x', '🚫': 'ban', '⛔': 'ban', '⚠️': 'alert', '⚠': 'alert', '📌': 'pin', '💰': 'money', '💵': 'money', '🏧': 'money',
  '⚖️': 'scale', '⚖': 'scale', '🚨': 'siren', '👥': 'users', '🚔': 'police', '🚓': 'police', '🚒': 'police', '🚗': 'car', '🚘': 'car',
  '🎥': 'camera', '💡': 'bulb', '🔥': 'fire', '🏥': 'medic', '🏦': 'bank', '🔫': 'gun', '🏍️': 'moto', '🏍': 'moto', '🛵': 'moto',
  '🏁': 'flag', '🛡️': 'shield', '🛡': 'shield', '💥': 'boom', '🛞': 'tire', '🚁': 'heli', '🏃': 'run', '✋': 'hand', '🚧': 'barrier',
  '🎒': 'bag', '📜': 'doc', '📄': 'doc', '📖': 'book', '🧠': 'book', '🎮': 'pad', '👁': 'eye', '👁️': 'eye', '🐞': 'bug', '🧭': 'compass',
  '🌀': 'spiral', '🚪': 'door', '🌐': 'globe', '🎫': 'ticket', '⏳': 'clock', '🕒': 'clock', '🕘': 'clock', '⏱': 'clock', '⏱️': 'clock',
  '👑': 'crown', '💀': 'skull', '☠️': 'skull', '☠': 'skull', '📅': 'calendar', '🎧': 'headset', '🏠': 'house', '🏘️': 'house', '🏘': 'house',
  '🧪': 'flask', '💎': 'gem', '🐔': 'mappin', '💈': 'scissors', '🏪': 'store', '🚢': 'ship', '🚚': 'truck', '🏙️': 'city', '🏙': 'city',
  '🔁': 'repeat', '🧷': 'link', '🔗': 'link', '🔎': 'search', '🔍': 'search', '🕊️': 'shieldok', '🕊': 'shieldok', '⚔️': 'swords', '⚔': 'swords',
  '🤝': 'hands', '🔓': 'unlock', '🔒': 'lock', '🔐': 'lock', '⚡': 'bolt', '✅': 'check', '✔️': 'check', '⭐': 'star', '👤': 'user',
};
const svg = (name, cls = '') => `<svg class="ic ic-${name} ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[name] || P.dot}</svg>`;
const RE = /\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic}|‍|\p{Extended_Pictographic})*/gu;
/* troca emojis de um HTML/texto já escapado por ícones SVG; emojis desconhecidos viram um ponto discreto */
function iconize(html) {
  return String(html).replace(RE, m => {
    const k = E[m] || E[m.replace(/️/g, '')] || E[[...m][0]];
    return svg(k || 'dot', 'ie');
  });
}
function strip(t) { return String(t).replace(RE, '').replace(/\s{2,}/g, ' ').trim(); }
function firstIcon(t) { const m = String(t).match(RE); return m ? (E[m[0]] || E[m[0].replace(/️/g, '')] || null) : null; }
window.C2I = { svg, iconize, strip, firstIcon, names: Object.keys(P) };
})();

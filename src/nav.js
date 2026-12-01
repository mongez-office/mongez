import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { el, app, favorites, mostUsed, store } from './ui/core.js';
import { GROUPS, TOOLS, BADGES } from './tools.js';
import { CONTACT, VERSION } from './config.js';
import { screens as tables } from './screens/tables.js';
import { screens as text } from './screens/text.js';
import { screens as numbers } from './screens/numbers.js';
import { screens as docs } from './screens/docs.js';
import { screens as misc } from './screens/misc.js';

const screens = { ...tables, ...text, ...numbers, ...docs, ...misc };
export const screenIds = Object.keys(screens);

function card(t, onFav) {
  const fav = favorites.has(t.id);
  return el('div', { class: 'cardwrap' },
    el('button', { class: 'card', onclick: () => show(t.id), 'aria-label': t.name },
      el('span', { class: 'ic', style: `background:${t.c}22` }, t.icon), el('b', {}, t.name, t.isNew ? el('span', { class: 'new' }, 'جديد') : ''), el('small', {}, t.desc),
      el('span', { class: 'badges' }, [...t.b].map(k => el('i', { class: 'bdg b' + k }, BADGES[k])))),
    el('button', { class: 'star' + (fav ? ' on' : ''), 'aria-label': fav ? 'شيل من المفضلة' : 'ضيف للمفضلة', 'aria-pressed': String(fav), onclick: e => { e.stopPropagation(); favorites.toggle(t.id); onFav(); } }, fav ? '★' : '☆'));
}

export function home() {
  const grid = el('div');
  const q = el('input', { type: 'search', placeholder: '🔎 دوّر على أداة: فاتورة، تكرار، PDF...', 'aria-label': 'بحث عن أداة', class: 'homesearch' });
  const byId = Object.fromEntries(TOOLS.map(t => [t.id, t]));
  const draw = () => {
    const k = q.value.trim(), parts = [];
    const section = (title, items) => items.length && parts.push(el('h4', { class: 'gh' }, title), el('div', { class: 'grid' }, items.map(t => card(t, draw))));
    if (!k) {
      const favs = favorites.list().map(i => byId[i]).filter(Boolean);
      section('⭐ المفضلة', favs);
      const used = mostUsed(4).filter(i => !favorites.has(i)).map(i => byId[i]).filter(Boolean);
      if (!favs.length && !used.length) parts.push(el('p', { class: 'hint' }, 'اضغط ☆ على أي أداة تثبّتها هنا في الأعلى.'));
      section('🔥 الأكثر استخداماً', used);
    }
    GROUPS.forEach((g, gi) => section(g, TOOLS.filter(t => t.g === gi && (!k || (t.name + t.desc + (t.id)).includes(k)))));
    if (!k || parts.length) { /* ok */ } if (k && !parts.length) parts.push(el('p', { class: 'muted', style: 'text-align:center;padding:20px' }, 'مفيش أداة بالاسم ده'));
    grid.replaceChildren(...parts);
  };
  q.addEventListener('input', draw); draw();
  app.replaceChildren(
    el('header', { class: 'hero' }, el('img', { class: 'logo', src: 'logo.svg', alt: 'مُنجِز' }), el('h1', {}, 'مُنجِز'), el('p', {}, 'أنجز مهامك المكتبية في ثواني'), q),
    grid,
    el('p', { class: 'foot' }, 'كل المعالجة على جهازك. بياناتك ما بتتبعتش لأي سيرفر.', el('br'), 'للإعلانات والتواصل: ', el('a', { href: 'mailto:' + CONTACT }, CONTACT), el('br'), 'الإصدار ' + VERSION));
}

export function show(id) {
  const t = TOOLS.find(x => x.id === id); if (!t || !screens[id]) return home();
  const root = el('div', { class: 'screen' });
  app.replaceChildren(el('div', { class: 'bar' }, el('button', { class: 'back', 'aria-label': 'رجوع', onclick: () => history.back() }, '›'), el('h2', {}, t.icon + ' ' + t.name),
    el('button', { class: 'star hdr' + (favorites.has(id) ? ' on' : ''), 'aria-label': 'مفضلة', onclick: e => { const on = favorites.toggle(id); e.target.classList.toggle('on', on); e.target.textContent = on ? '★' : '☆'; } }, favorites.has(id) ? '★' : '☆')), root);
  try { screens[id](root); } catch (e) { root.append(el('div', { class: 'errbox' }, el('b', {}, '⚠️ حصلت مشكلة في الشاشة دي'), el('p', {}, 'ارجع وجرّب تاني. لو اتكررت ابعتلنا على الإيميل اللي في «عن مُنجِز».'))); console.error(e); }
  window.scrollTo(0, 0); history.pushState({ id }, '');
}

export function initNav() {
  window.addEventListener('popstate', () => home());
  window.addEventListener('mongez:go', e => show(e.detail));
  if (Capacitor.isNativePlatform()) CapApp.addListener('backButton', () => { if (history.state && history.state.id) history.back(); else CapApp.exitApp(); });
}

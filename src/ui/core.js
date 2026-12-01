import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export const $ = (s, r = document) => r.querySelector(s);
export const el = (t, a = {}, ...kids) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); } kids.flat().forEach(c => e.append(c)); return e; };
export const app = $('#app');
export const isNative = () => Capacitor.isNativePlatform();
export const sleep = (ms = 0) => new Promise(r => setTimeout(r, ms));

// ---- theme ----
export function setTheme(t) { document.documentElement.dataset.theme = t; localStorage.setItem('mongez_theme', t); const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === 'dark' ? '#0b1f1d' : '#0f766e'; }
export function initTheme() { setTheme(localStorage.getItem('mongez_theme') || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')); }

// ---- local storage helpers (all data stays on device) ----
export const store = {
  get(k, d) { try { const v = localStorage.getItem('mongez_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('mongez_' + k, JSON.stringify(v)); return true; } catch { toast('مساحة التخزين ممتلية'); return false; } },
  del(k) { localStorage.removeItem('mongez_' + k); },
};
const LOG = 'mongez_log_v1';
export const getLog = () => { try { return JSON.parse(localStorage.getItem(LOG) || '[]'); } catch { return []; } };
export const clearLog = () => localStorage.removeItem(LOG);
export const logUse = (tool, size) => { const l = getLog(); l.push({ t: Date.now(), tool, size }); localStorage.setItem(LOG, JSON.stringify(l.slice(-500))); };
export const favorites = { list: () => store.get('fav', []), has: id => store.get('fav', []).includes(id), toggle(id) { const l = store.get('fav', []); const i = l.indexOf(id); i >= 0 ? l.splice(i, 1) : l.push(id); store.set('fav', l); return i < 0; } };
export function mostUsed(n = 4) { const c = {}; getLog().forEach(x => c[x.tool] = (c[x.tool] || 0) + 1); return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0]); }

// ---- toast / modal / loading ----
export function toast(msg, ms = 2200) { const t = el('div', { class: 'toast', role: 'status' }, msg); document.body.append(t); setTimeout(() => t.remove(), ms); }
export function modal({ title, body, actions = [] }) {
  return new Promise(res => {
    const close = v => { ov.remove(); document.removeEventListener('keydown', onKey); res(v); };
    const onKey = e => { if (e.key === 'Escape') close(null); };
    const ov = el('div', { class: 'overlay', onclick: e => { if (e.target === ov) close(null); } },
      el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' }, title ? el('h3', {}, title) : '', typeof body === 'string' ? el('p', {}, body) : body || '',
        el('div', { class: 'row' }, actions.map(a => el('button', { class: 'btn' + (a.primary ? ' primary' : ''), onclick: () => close(a.value) }, a.label)))));
    document.addEventListener('keydown', onKey); document.body.append(ov);
  });
}
export const confirmBox = (title, body, yes = 'تأكيد', no = 'إلغاء') => modal({ title, body, actions: [{ label: no, value: false }, { label: yes, value: true, primary: true }] }).then(v => !!v);
// Inline status area: loading, progress bar, friendly errors
export function loading(host, msg = 'لحظة...') { const bar = el('div', { class: 'bar-fill' }); const m = el('span', {}, msg); host.replaceChildren(el('div', { class: 'loading', role: 'status' }, el('div', { class: 'spin' }), m, el('div', { class: 'bar' }, bar)));
  return { set(pct, text) { if (text) m.textContent = text; if (pct != null) { bar.style.width = Math.max(3, Math.min(100, pct)) + '%'; } else bar.style.width = '35%'; } }; }
export function errorBox(host, title, hint, actions = []) { host.replaceChildren(el('div', { class: 'errbox', role: 'alert' }, el('b', {}, '⚠️ ' + title), hint ? el('p', {}, hint) : '', actions.length ? el('div', { class: 'row' }, actions) : '')); }

export async function copy(text) { try { await navigator.clipboard.writeText(text); toast('تم النسخ ✓'); } catch { const ta = el('textarea'); ta.value = text; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast('تم النسخ ✓'); } }
export async function saveShare(name, b64, mime) {
  try {
    if (isNative()) { const w = await Filesystem.writeFile({ path: name, data: b64, directory: Directory.Cache }); await Share.share({ title: name, url: w.uri }); }
    else { const a = el('a', { href: `data:${mime};base64,${b64}`, download: name }); document.body.append(a); a.click(); a.remove(); }
  } catch (e) { toast('تعذر الحفظ أو المشاركة'); }
}
export const shareText = text => isNative() ? Share.share({ text }) : (navigator.share ? navigator.share({ text }).catch(() => {}) : copy(text));
export const openWhatsApp = text => window.open('https://wa.me/?text=' + encodeURIComponent(text), '_system');
export function resultText(host, text, { extra } = {}) {
  host.replaceChildren(el('pre', { class: 'out' }, text), actionBar([
    el('button', { class: 'btn primary', onclick: () => copy(text) }, '📋 نسخ'),
    el('button', { class: 'btn', onclick: () => shareText(text) }, '↗️ مشاركة'),
    el('button', { class: 'btn', onclick: () => openWhatsApp(text) }, '💬 واتساب'), ...(extra || [])]));
}
export const actionBar = buttons => el('div', { class: 'actionbar' }, buttons);
// keyboard-safe layout: keep the focused field visible, hide sticky bars while the keyboard is open
export function initKeyboardSafety() {
  document.addEventListener('focusin', e => { if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) setTimeout(() => e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 320); });
  if (window.visualViewport) { const f = () => document.documentElement.classList.toggle('kbd', window.visualViewport.height < window.innerHeight * 0.75); visualViewport.addEventListener('resize', f); f(); }
}
export const go = id => window.dispatchEvent(new CustomEvent('mongez:go', { detail: id }));

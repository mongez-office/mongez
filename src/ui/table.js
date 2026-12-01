import * as XLSX from 'xlsx';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import * as L from '../logic.js';
import { el, toast, copy, actionBar, openWhatsApp, shareText, loading, sleep } from './core.js';
import { LIMITS } from '../config.js';

export const rowsToTsv = rows => rows.map(r => r.join('\t')).join('\n');

export async function exportXlsx(rows, name = 'mongez') {
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const sample = rows.slice(0, 500);
  ws['!cols'] = (rows[0] || []).map((_, j) => ({ wch: Math.min(40, Math.max(8, ...sample.map(r => String(r[j] ?? '').length + 2))) }));
  const wb = XLSX.utils.book_new(); wb.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  const fname = `${name}-${Date.now()}.xlsx`;
  if (Capacitor.isNativePlatform()) {
    const data = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });
    const f = await Filesystem.writeFile({ path: fname, data, directory: Directory.Cache });
    await Share.share({ title: fname, url: f.uri, dialogTitle: 'حفظ أو مشاركة ملف Excel' });
  } else XLSX.writeFile(wb, fname);
}
export async function exportCsv(rows) {
  const name = `mongez-${Date.now()}.csv`, csv = '\ufeff' + L.toCsv(rows);
  if (Capacitor.isNativePlatform()) { const f = await Filesystem.writeFile({ path: name, data: btoa(unescape(encodeURIComponent(csv))), directory: Directory.Cache }); await Share.share({ title: name, url: f.uri }); }
  else { const a = el('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: name }); document.body.append(a); a.click(); a.remove(); }
}

// Editable preview. rows[0] is the header. Cells can be edited, rows deleted, columns deleted.
// opts: { note, onRerun }
export function resultTable(host, rows, opts = {}) {
  if (typeof opts === 'string') opts = { note: opts };
  const data = rows; // array of row arrays, mutated by edits
  let view = data, dir = 1, lastCol = -1, edited = 0;
  const holder = el('div'); const q = el('input', { type: 'search', placeholder: 'ابحث في النتيجة...', 'aria-label': 'بحث' });
  const counts = el('p', { class: 'muted counts' });
  const cols = () => (data[0] || []).length;
  const upd = () => { counts.textContent = `${(opts.note ? opts.note + ' ' : '')}${data.length - 1} صف × ${cols()} عمود` + (edited ? ` · عدّلت ${edited} خلية` : ''); };
  const draw = () => {
    const body = view === data ? data : view;
    const t = el('table');
    const hr = el('tr', {}, el('th', { class: 'rn' }, '#'), (data[0] || []).map((c, j) => el('th', { role: 'button', tabindex: '0', title: 'اضغط للترتيب', onclick: () => { dir = j === lastCol ? -dir : 1; lastCol = j; const sorted = L.sortRows(data, j, dir); data.splice(0, data.length, ...sorted); view = data; draw(); } }, String(c) + ' ⇅')), el('th', { class: 'rn' }, ''));
    t.append(hr);
    body.slice(1, LIMITS.previewRows + 1).forEach((r, i) => {
      const tr = el('tr', {}, el('td', { class: 'rn' }, String(i + 1)));
      r.forEach((c, j) => { const td = el('td', { contenteditable: 'plaintext-only', spellcheck: 'false', 'aria-label': 'خلية قابلة للتعديل', inputmode: 'text' }, String(c)); td.addEventListener('blur', () => { const v = td.textContent; if (v !== String(r[j])) { r[j] = v; edited++; upd(); } }); tr.append(td); });
      tr.append(el('td', { class: 'rn' }, el('button', { class: 'x', 'aria-label': 'حذف الصف', onclick: () => { const k = data.indexOf(r); if (k > 0) data.splice(k, 1); if (view !== data) { const k2 = view.indexOf(r); if (k2 > 0) view.splice(k2, 1); } upd(); draw(); } }, '✕')));
      t.append(tr);
    });
    holder.replaceChildren(el('div', { class: 'tablewrap' }, t), data.length - 1 > LIMITS.previewRows ? el('p', { class: 'muted' }, `المعروض أول ${LIMITS.previewRows} صف من ${data.length - 1}. الملف المصدَّر فيه الكل.`) : '');
  };
  q.addEventListener('input', () => { view = L.filterRows(data, q.value); draw(); });
  upd(); draw();
  const wa = () => { const t = rowsToTsv(data.slice(0, 200)); openWhatsApp(t); };
  host.replaceChildren(counts, data.length > 6 ? q : '', el('p', { class: 'muted' }, '✏️ اضغط على أي خلية لتعديلها قبل التصدير.'), holder,
    actionBar([
      el('button', { class: 'btn', onclick: () => copy(rowsToTsv(data)) }, '📋 نسخ'),
      el('button', { class: 'btn', onclick: () => exportCsv(data) }, 'CSV'),
      el('button', { class: 'btn primary', onclick: () => exportXlsx(data) }, '⬇️ Excel'),
      el('button', { class: 'btn', onclick: wa }, '💬 واتساب'),
      opts.onRerun ? el('button', { class: 'btn', onclick: opts.onRerun }, '⚙️ إعدادات تانية') : '']));
  return { data, refresh: () => { upd(); draw(); } };
}

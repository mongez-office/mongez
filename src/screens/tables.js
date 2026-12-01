import * as L from '../logic.js';
import * as M from '../logic2.js';
import { el, toast, copy, logUse, go, sleep, loading, errorBox, resultText, actionBar, saveShare, store, favorites, getLog, clearLog, confirmBox, setTheme, isNative, shareText, openWhatsApp } from '../ui/core.js';
import { resultTable, exportXlsx, exportCsv, rowsToTsv } from '../ui/table.js';
import { pickFile, readPdf, readWorkbook, sheetRows, sheetPicker, SCANNED_HINT, ocrImageFile, ocrPdfFile } from '../files.js';
import { VERSION, CONTACT, PRIVACY, DOWNLOAD_PAGE, LIMITS, RELEASE } from '../config.js';

export const screens = {
  clean(root) {
    const ta = el('textarea', { placeholder: 'الصق الجدول هنا (من إكسل أو CSV)، أو اختار ملف', rows: 6, 'aria-label': 'الجدول' });
    const opt = (label, on = true) => { const c = el('input', { type: 'checkbox', ...(on ? { checked: '' } : {}) }); return [c, el('label', { class: 'chk' }, c, ' ' + label)]; };
    const [dg, dgL] = opt('حوّل الأرقام العربية ١٢٣ لـ 123'), [dt, dtL] = opt('وحّد التواريخ (يوم/شهر/سنة ← 2026-12-31)'), [nm, nmL] = opt('وحّد الأرقام (شيل الفواصل و"ج.م")', false), [ph, phL] = opt('وحّد أرقام الموبايل (+20)', false);
    const dup = el('select', { 'aria-label': 'التكرار' }, el('option', { value: 'review' }, 'المكرر: راجعه قبل الحذف'), el('option', { value: 'remove' }, 'المكرر: احذفه تلقائي'), el('option', { value: 'keep' }, 'المكرر: سيبه'));
    const picker = el('div'), info = el('p', { class: 'muted' }), out = el('div', { class: 'result' });
    let source = null; // rows from a file
    const run = async (rows) => {
      if (rows.length > LIMITS.tableRows) rows = rows.slice(0, LIMITS.tableRows);
      const ld = loading(out, `بنضّف ${rows.length} صف...`); await sleep(40);
      let r = M.advancedClean(rows, { digits: dg.checked, dates: dt.checked, numbers: nm.checked, phones: ph.checked, phoneFn: L.normPhone });
      let removed = 0;
      if (dup.value === 'remove') { const d = M.removeDuplicates(r.rows); r.rows = d.rows; removed = d.removed; r.dupGroups = []; }
      logUse('clean', rows.length);
      const s = r.stats;
      const note = `تم: تنظيف ${s.trimmed} خلية، ${s.emptyRows} صف فاضي` + (s.dates ? `، ${s.dates} تاريخ` : '') + (s.numbers ? `، ${s.numbers} رقم` : '') + (s.phones ? `، ${s.phones} موبايل` : '') + (removed ? `، حذف ${removed} مكرر` : '') + '.';
      const holder = el('div'), tableHost = el('div');
      const h = resultTable(tableHost, r.rows, { note, onRerun: () => root.scrollIntoView({ behavior: 'smooth' }) });
      const dupBox = el('div');
      const drawDup = () => {
        const groups = M.findDuplicates(h.data);
        if (dup.value !== 'review' || !groups.length) { dupBox.replaceChildren(dup.value === 'review' ? el('p', { class: 'okbox' }, '✅ مفيش صفوف مكررة.') : ''); return; }
        const total = groups.reduce((a, g) => a + g.length - 1, 0);
        dupBox.replaceChildren(el('details', { class: 'dupbox', open: '' }, el('summary', {}, `⚠️ لقيت ${groups.length} مجموعة مكررة (${total} صف زيادة)`),
          el('div', { class: 'duplist' }, groups.slice(0, 15).map(g => el('div', { class: 'dupitem' }, el('small', {}, 'الصفوف ' + g.join('، ')), el('span', {}, h.data[g[0]].join(' | '))))), groups.length > 15 ? el('p', { class: 'muted' }, `و ${groups.length - 15} مجموعة تانية...`) : '',
          el('div', { class: 'row' }, el('button', { class: 'btn primary', onclick: () => { const d = M.removeDuplicates(h.data); h.data.splice(0, h.data.length, ...d.rows); h.refresh(); toast(`اتحذف ${d.removed} صف مكرر`); drawDup(); } }, 'احذف المكرر (أسيب أول نسخة)'), el('button', { class: 'btn', onclick: () => { dupBox.replaceChildren(); } }, 'سيبهم'))));
      };
      drawDup(); out.replaceChildren(dupBox, tableHost);
    };
    const useWorkbook = async f => {
      ta.value = ''; // الملف المختار يغلب أي نص متلصق قبل كده
      const ld = loading(out, 'بفتح الملف...');
      try {
        const rows0 = /\.(xlsx|xls)$/i.test(f.name) ? null : L.parseTable(await f.text());
        if (rows0) { source = rows0; info.textContent = `الملف: ${f.name} (${rows0.length} صف)`; out.replaceChildren(); return; }
        const wb = await readWorkbook(f);
        out.replaceChildren();
        const choose = n => { const r = sheetRows(wb, n); source = r.rows; info.textContent = `الملف: ${f.name} · ورقة «${n}» (${r.rows.length} صف)` + (r.truncated ? ` · قريت أول ${LIMITS.tableRows} من ${r.truncated}` : ''); picker.replaceChildren(); out.replaceChildren(); };
        sheetPicker(picker, wb, choose); if (wb.SheetNames.length === 1) choose(wb.SheetNames[0]);
      } catch (e) { errorBox(out, 'مقدرتش أفتح الملف', 'اتأكد إنه Excel (xlsx) أو CSV سليم وغير محمي بكلمة سر.'); }
    };
    root.append(ta, el('div', { class: 'row' }, el('button', { class: 'btn', onclick: () => pickFile('.xlsx,.xls,.csv,.txt', useWorkbook) }, '📂 ملف Excel/CSV')), picker, info, dgL, dtL, nmL, phL, dup,
      el('button', { class: 'btn primary wide', onclick: () => { const rows = ta.value.trim() ? L.parseTable(ta.value) : source; rows && rows.length ? run(rows) : toast('الصق جدول أو اختار ملف الأول'); } }, 'نظّف'), out);
  },
  structure(root) {
    const ta = el('textarea', { placeholder: 'مثال:\nأحمد علي 01012345678 500 جنيه 12/5/2026\nسارة sara@mail.com 200 جنيه', rows: 8 });
    const out = el('div', { class: 'result' });
    root.append(ta, el('div', { class: 'row' }, el('button', { class: 'btn primary', onclick: () => {
      if (!ta.value.trim()) return toast('الصق نص الأول');
      const r = L.structure(ta.value); logUse('structure', r.rows.length); resultTable(out, r.rows, `تم استخراج ${r.rows.length - 1} سجل.`);
    } }, 'رتّب')), out);
  },
  compare(root) {
    const a = el('textarea', { placeholder: 'القائمة الأولى (كل عنصر في سطر)', rows: 5 }), b = el('textarea', { placeholder: 'القائمة التانية', rows: 5 });
    const out = el('div', { class: 'result' });
    root.append(a, b, el('button', { class: 'btn primary wide', onclick: () => {
      if (!a.value.trim() || !b.value.trim()) return toast('املا القائمتين الأول');
      const r = L.compareLists(a.value, b.value); logUse('compare', r.both.length + r.onlyA.length + r.onlyB.length);
      const sec = (t, arr) => el('details', { open: '' }, el('summary', {}, `${t} (${arr.length})`), el('pre', { class: 'out' }, arr.join('\n') || '—'), el('button', { class: 'btn', onclick: () => copy(arr.join('\n')) }, '📋 نسخ'));
      out.replaceChildren(sec('في الاتنين', r.both), sec('في الأولى فقط', r.onlyA), sec('في التانية فقط', r.onlyB));
    } }, 'قارن'), out);
  },
  lines(root) {
    const ta = el('textarea', { placeholder: 'الصق قائمة (كل عنصر في سطر): أسماء، أرقام، إيميلات...', rows: 8 });
    const so = el('input', { type: 'checkbox' }), ci = el('input', { type: 'checkbox', checked: '' });
    const out = el('div', { class: 'result' });
    root.append(ta, el('label', { class: 'chk' }, ci, ' تجاهل حالة الأحرف (A = a)'), el('label', { class: 'chk' }, so, ' رتّب أبجدياً'),
      el('button', { class: 'btn primary wide', onclick: () => {
        if (!ta.value.trim()) return toast('الصق القائمة الأول');
        const r = L.dedupeLines(ta.value, { sort: so.checked, ci: ci.checked }); logUse('lines', r.lines.length);
        resultText(out, r.lines.join('\n')); out.prepend(el('p', { class: 'muted' }, `${r.lines.length} سطر، تم حذف ${r.removed} مكرر أو فاضي.`));
      } }, 'نظّف القائمة'), out);
  },
};

import * as L from '../logic.js';
import * as M from '../logic2.js';
import { el, toast, copy, logUse, go, sleep, loading, errorBox, resultText, actionBar, saveShare, store, favorites, getLog, clearLog, confirmBox, setTheme, isNative, shareText, openWhatsApp } from '../ui/core.js';
import { resultTable, exportXlsx, exportCsv, rowsToTsv } from '../ui/table.js';
import { pickFile, readPdf, readWorkbook, sheetRows, sheetPicker, SCANNED_HINT, ocrImageFile, ocrPdfFile } from '../files.js';
import { VERSION, CONTACT, PRIVACY, DOWNLOAD_PAGE, LIMITS, RELEASE } from '../config.js';

export const screens = {
  tafqeet(root) {
    const inp = el('input', { type: 'text', inputmode: 'decimal', placeholder: 'اكتب المبلغ مثلاً 3250.50', 'aria-label': 'المبلغ' });
    const cur = el('select', {}, el('option', { value: 'EGP' }, 'جنيه مصري'), el('option', { value: 'USD' }, 'دولار'), el('option', { value: 'SAR' }, 'ريال سعودي'), el('option', { value: 'none' }, 'بدون عملة'), el('option', { value: 'EN-EGP' }, 'English: pounds'), el('option', { value: 'EN-USD' }, 'English: dollars'), el('option', { value: 'EN-SAR' }, 'English: riyals'));
    const out = el('div', { class: 'result' });
    const run = () => { const r = cur.value.startsWith('EN-') ? M.tafqeetEnglish(inp.value, cur.value.slice(3)) : L.tafqeet(inp.value, { currency: cur.value }); if (!inp.value.trim()) { out.replaceChildren(); return; } if (!r.ok) { out.replaceChildren(el('p', { class: 'muted' }, 'اكتب رقم صحيح (لحد 999 مليار).')); return; } resultText(out, r.text); };
    inp.addEventListener('input', run); cur.addEventListener('change', run);
    root.append(inp, cur, el('button', { class: 'btn primary wide', onclick: () => { run(); if (inp.value.trim()) logUse('tafqeet', 1); } }, 'فقّط المبلغ'), out,
      el('p', { class: 'muted' }, 'راجع الصياغة قبل استخدامها في مستند رسمي.'));
  },
  calc(root) {
    const amt = el('input', { type: 'text', inputmode: 'decimal', placeholder: 'المبلغ', 'aria-label': 'المبلغ' }), rate = el('input', { type: 'text', inputmode: 'decimal', value: '14', 'aria-label': 'النسبة %' });
    const out = el('div', { class: 'result' });
    const show = (rows, title) => { out.replaceChildren(el('p', { class: 'muted' }, title), ...rows.map(([k, v]) => el('div', { class: 'stat' }, el('span', {}, k), el('b', {}, v))), el('button', { class: 'btn', onclick: () => copy(rows.map(r => r.join(': ')).join('\n')) }, '📋 نسخ')); logUse('calc', 1); };
    const need = () => { const a = L.parseNum(amt.value), r = L.parseNum(rate.value); if (isNaN(a) || isNaN(r)) { toast('اكتب المبلغ والنسبة'); return null; } return [a, r]; };
    const F = L.fmtNum;
    const btn = (label, fn) => el('button', { class: 'btn', onclick: () => { const v = need(); if (v) fn(...v); } }, label);
    const txt = el('textarea', { placeholder: 'ألصق أرقام (سطر أو مفصولة بمسافة/فاصلة) لحساب المجموع والمتوسط', rows: 4 });
    root.append(el('div', { class: 'row' }, amt, rate), el('p', { class: 'muted' }, 'الخانة التانية هي النسبة المئوية (الافتراضي 14% ضريبة القيمة المضافة).'),
      el('div', { class: 'row' }, btn('+ ضريبة', (a, r) => { const c = L.vatCalc(a, r, 'add'); show([['الصافي', F(c.net)], ['الضريبة', F(c.tax)], ['الإجمالي', F(c.total)]], 'إضافة الضريبة'); }), btn('استخراج الضريبة', (a, r) => { const c = L.vatCalc(a, r, 'extract'); show([['الصافي', F(c.net)], ['الضريبة', F(c.tax)], ['الإجمالي', F(c.total)]], 'المبلغ شامل الضريبة'); })),
      el('div', { class: 'row' }, btn('خصم', (a, r) => show([['قيمة الخصم', F(a * r / 100)], ['بعد الخصم', F(a - a * r / 100)]], 'خصم ' + r + '%')), btn('نسبة من المبلغ', (a, r) => show([[r + '% من ' + F(a), F(a * r / 100)]], 'نسبة'))),
      out, el('h3', {}, 'مجموع ومتوسط'), txt,
      el('button', { class: 'btn primary wide', onclick: () => { const r = L.numStats(txt.value); if (!r) return toast('مفيش أرقام'); show([['العدد', String(r.count)], ['المجموع', F(r.sum)], ['المتوسط', F(r.avg)], ['الأصغر', F(r.min)], ['الأكبر', F(r.max)], ['الوسيط', F(r.median)]], 'ملخص الأرقام'); } }, 'احسب'));
  },
  dates(root) {
    const today = new Date().toISOString().slice(0, 10);
    const d1 = el('input', { type: 'date', value: today, 'aria-label': 'التاريخ الأول' }), d2 = el('input', { type: 'date', value: today, 'aria-label': 'التاريخ التاني' }), n = el('input', { type: 'number', value: '30', 'aria-label': 'عدد الأيام' });
    const out = el('div', { class: 'result' });
    const hijri = (d) => new Intl.DateTimeFormat('ar-EG-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(d + 'T12:00:00Z'));
    const greg = (d) => new Intl.DateTimeFormat('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z'));
    const row = (k, v) => el('div', { class: 'stat' }, el('span', {}, k), el('b', {}, v));
    root.append(el('label', { class: 'muted' }, 'من تاريخ'), d1, el('label', { class: 'muted' }, 'إلى تاريخ'), d2,
      el('button', { class: 'btn primary wide', onclick: () => { if (!d1.value || !d2.value) return toast('اختار التاريخين'); const r = L.dateDiff(d1.value, d2.value); logUse('dates', 1); out.replaceChildren(row('الفرق بالأيام', String(r.days)), row('بالأسابيع', String(r.weeks)), row('بالتفصيل', `${r.y} سنة، ${r.m} شهر، ${r.d} يوم`), row('التاريخ الأول', greg(d1.value)), row('هجري', hijri(d1.value)), row('التاريخ التاني', greg(d2.value)), row('هجري', hijri(d2.value))); } }, 'احسب الفرق'),
      el('h3', {}, 'إضافة أو طرح أيام'), n,
      el('div', { class: 'row' }, el('button', { class: 'btn', onclick: () => { const r = L.addDays(d1.value, +n.value || 0); if (!r) return toast('اختار تاريخ'); logUse('dates', 1); out.replaceChildren(row('النتيجة', greg(r)), row('هجري', hijri(r))); } }, '+ أضف'), el('button', { class: 'btn', onclick: () => { const r = L.addDays(d1.value, -(+n.value || 0)); if (!r) return toast('اختار تاريخ'); logUse('dates', 1); out.replaceChildren(row('النتيجة', greg(r)), row('هجري', hijri(r))); } }, '− اطرح')), out,
      el('p', { class: 'muted' }, 'التاريخ الهجري تقريبي حسب تقويم أم القرى وقد يختلف يوم عن الرؤية الشرعية.'));
  },
  loan(root) {
    const pr = el('input', { type: 'text', inputmode: 'decimal', placeholder: 'مبلغ القرض', 'aria-label': 'مبلغ القرض' }), rt = el('input', { type: 'text', inputmode: 'decimal', placeholder: 'الفائدة السنوية %', 'aria-label': 'الفائدة' }), mo = el('input', { type: 'text', inputmode: 'numeric', placeholder: 'عدد الشهور', 'aria-label': 'الشهور' });
    let kind = 'reducing'; const out = el('div', { class: 'result' });
    const seg = el('div', { class: 'seg' }, [['reducing', 'فائدة متناقصة'], ['flat', 'فائدة ثابتة']].map(([v, l]) => el('button', { class: 'segb' + (kind === v ? ' on' : ''), onclick: e => { kind = v; [...e.target.parentNode.children].forEach(c => c.classList.remove('on')); e.target.classList.add('on'); } }, l)));
    const row = (k, v) => el('div', { class: 'stat' }, el('span', {}, k), el('b', {}, v));
    root.append(pr, rt, mo, seg, el('button', { class: 'btn primary wide', onclick: () => {
      const r = M.installment(L.parseNum(pr.value), L.parseNum(rt.value) || 0, Math.round(L.parseNum(mo.value)), kind); if (!r) return toast('اكتب المبلغ وعدد الشهور');
      logUse('loan', 1); out.replaceChildren(row('القسط الشهري', L.fmtNum(r.monthly)), row('إجمالي المدفوع', L.fmtNum(r.total)), row('إجمالي الفوائد', L.fmtNum(r.interest)));
    } }, 'احسب القسط'), out, el('p', { class: 'muted' }, 'حساب تقريبي للمساعدة فقط، البنك ممكن يضيف مصاريف.'));
    const a = el('input', { type: 'text', inputmode: 'decimal', placeholder: 'القيمة القديمة', 'aria-label': 'القيمة القديمة' }), b = el('input', { type: 'text', inputmode: 'decimal', placeholder: 'القيمة الجديدة', 'aria-label': 'القيمة الجديدة' }), o2 = el('div', { class: 'result' });
    const c = () => { const p = M.pctChange(L.parseNum(a.value), L.parseNum(b.value)); o2.replaceChildren(isNaN(p) ? '' : row(p >= 0 ? 'زيادة' : 'نقص', L.fmtNum(Math.abs(p)) + '%')); };
    a.addEventListener('input', c); b.addEventListener('input', c);
    root.append(el('h3', {}, 'نسبة التغيّر'), a, b, o2);
  },
  units(root) {
    const catSel = el('select', {}, Object.entries(M.UNITS).map(([k, v]) => el('option', { value: k }, v.name)));
    const from = el('select'), to = el('select'), val = el('input', { type: 'text', inputmode: 'decimal', value: '1', 'aria-label': 'القيمة' }), out = el('div', { class: 'result' });
    const fill = () => { const u = M.UNITS[catSel.value].u; const o = () => Object.entries(u).map(([k, v]) => el('option', { value: k }, v[0])); from.replaceChildren(...o()); to.replaceChildren(...o()); to.selectedIndex = Math.min(1, to.options.length - 1); calc(); };
    const calc = () => { const v = L.parseNum(val.value); if (isNaN(v)) { out.replaceChildren(); return; } const r = M.convertUnit(catSel.value, v, from.value, to.value); out.replaceChildren(el('div', { class: 'stat' }, el('span', {}, `${L.fmtNum(v, 4)} ${M.UNITS[catSel.value].u[from.value][0]}`), el('b', {}, `${L.fmtNum(r, 4)} ${M.UNITS[catSel.value].u[to.value][0]}`))); };
    catSel.addEventListener('change', fill); [from, to].forEach(x => x.addEventListener('change', calc)); val.addEventListener('input', calc);
    root.append(catSel, val, from, el('button', { class: 'btn', onclick: () => { const t = from.value; from.value = to.value; to.value = t; calc(); } }, '⇅ بدّل'), to, out, el('p', { class: 'muted' }, 'الفدان = 24 قيراط = 4200.833 م²، والقيراط = 24 سهم.'));
    fill();
    const amt = el('input', { type: 'text', inputmode: 'decimal', placeholder: 'المبلغ', 'aria-label': 'المبلغ' }), rate = el('input', { type: 'text', inputmode: 'decimal', placeholder: 'سعر الصرف (اكتب سعر النهارده)', 'aria-label': 'سعر الصرف' }), o2 = el('div', { class: 'result' });
    const c2 = () => { const a = L.parseNum(amt.value), r = L.parseNum(rate.value); o2.replaceChildren(!isNaN(a) && !isNaN(r) ? el('div', { class: 'stat' }, el('span', {}, 'النتيجة'), el('b', {}, L.fmtNum(M.currencyConvert(a, r), 2))) : ''); };
    amt.addEventListener('input', c2); rate.addEventListener('input', c2);
    root.append(el('h3', {}, 'تحويل عملة'), el('p', { class: 'muted' }, 'التطبيق شغّال من غير إنترنت فمبيعرفش الأسعار. اكتب سعر الصرف بنفسك: النتيجة = المبلغ × السعر.'), amt, rate, o2);
  },
};

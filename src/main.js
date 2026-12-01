import * as L from './logic.js';
import * as XLSX from 'xlsx';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { App as CapApp } from '@capacitor/app';
import QRCode from 'qrcode';
import * as M from './logic2.js';
import * as pdfjs from 'pdfjs-dist/build/pdf.js';
pdfjs.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js';

const $ = (s, r = document) => r.querySelector(s);
const el = (t, a = {}, ...kids) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); } kids.flat().forEach(c => e.append(c)); return e; };
const app = $('#app');
const VERSION = '1.2', CONTACT = 'ahmedr.pro111@gmail.com', PRIVACY = 'https://mongez-office.github.io/mongez/privacy.html';
function setTheme(t) { document.documentElement.dataset.theme = t; localStorage.setItem('mongez_theme', t); const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === 'dark' ? '#0b1f1d' : '#0f766e'; }
setTheme(localStorage.getItem('mongez_theme') || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));

// ---- local usage log (stays on device) ----
const LOG = 'mongez_log_v1';
const getLog = () => { try { return JSON.parse(localStorage.getItem(LOG) || '[]'); } catch { return []; } };
const logUse = (tool, size) => { const l = getLog(); l.push({ t: Date.now(), tool, size }); localStorage.setItem(LOG, JSON.stringify(l.slice(-500))); };

const GROUPS = ['الجداول والنصوص', 'حسابات وأرقام', 'أدوات سريعة', 'التطبيق'];
const TOOLS = [
  { g: 0, id: 'clean', icon: '🧹', c: '#0f766e', name: 'تنظيف جدول', desc: 'احذف التكرار والصفوف الفاضية ووحّد الأرقام' },
  { g: 0, id: 'structure', icon: '🧩', c: '#7c3aed', name: 'هيكلة بيانات', desc: 'حوّل نص مبعثر لجدول: اسم، هاتف، مبلغ' },
  { g: 0, id: 'summary', icon: '📝', c: '#2563eb', name: 'تلخيص نص أو PDF', desc: 'نقاط رئيسية من أي نص طويل أو ملف' },
  { g: 0, id: 'draft', icon: '✉️', c: '#db2777', name: 'صياغة رسالة', desc: '13 قالب رسمي أو ودّي بعربي أو إنجليزي' },
  { g: 0, id: 'arabic', icon: '🔤', c: '#ea580c', name: 'تنظيف النص العربي', desc: 'شيل التشكيل والتطويل ووحّد الحروف' },
  { g: 0, id: 'lines', icon: '📃', c: '#0891b2', name: 'قوائم وأسطر', desc: 'احذف المكرر ورتّب أي قائمة' },
  { g: 0, id: 'compare', icon: '⚖️', c: '#65a30d', name: 'مقارنة قائمتين', desc: 'اللي في الاتنين واللي في واحدة بس' },
  { g: 1, id: 'tafqeet', icon: '🔢', c: '#b45309', name: 'تفقيط المبالغ', desc: 'حوّل الرقم لكلام للشيكات والفواتير' },
  { g: 1, id: 'calc', icon: '🧮', c: '#be123c', name: 'حاسبة الضريبة والنسب', desc: 'ضريبة 14%، خصم، نسبة، ومجموع أرقام' },
  { g: 1, id: 'dates', icon: '📅', c: '#4f46e5', name: 'التواريخ', desc: 'هجري/ميلادي، الفرق بين تاريخين، إضافة أيام' },
  { g: 0, id: 'diff', icon: '🆚', c: '#9333ea', name: 'مقارنة نصين', desc: 'اعرف إيه اتغير بين نسختين من نص' },
  { g: 1, id: 'invoice', icon: '🧾', c: '#0d9488', name: 'فاتورة PDF', desc: 'اعمل فاتورة أو عرض سعر وشاركها PDF' },
  { g: 1, id: 'loan', icon: '🏦', c: '#c2410c', name: 'أقساط ونسبة تغيّر', desc: 'القسط الشهري، الفوائد، ونسبة الزيادة أو النقص' },
  { g: 2, id: 'units', icon: '📐', c: '#0369a1', name: 'تحويل وحدات وعملة', desc: 'فدان/قيراط/سهم، كيلو، حرارة، وعملة بسعر تكتبه' },
  { g: 2, id: 'formula', icon: '📗', c: '#15803d', name: 'مساعد معادلات Excel', desc: 'دوّر على المعادلة المناسبة وانسخها' },
  { g: 2, id: 'qr', icon: '🔳', c: '#111827', name: 'QR ورابط واتساب', desc: 'كود QR لأي رابط أو رابط واتساب برسالة جاهزة' },
  { g: 3, id: 'stats', icon: '📊', c: '#0f766e', name: 'استخدامي', desc: 'عدد العمليات اللي نفذتها على جهازك' },
  { g: 3, id: 'about', icon: 'ℹ️', c: '#475569', name: 'عن مُنجِز وتواصل', desc: 'الخصوصية، الإعلانات، الدعم' },
];

function toast(msg) { const t = el('div', { class: 'toast' }, msg); document.body.append(t); setTimeout(() => t.remove(), 1800); }
async function copy(text) { try { await navigator.clipboard.writeText(text); toast('تم النسخ ✓'); } catch { const ta = el('textarea'); ta.value = text; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast('تم النسخ ✓'); } }

async function exportXlsx(rows, name = 'mongez') {
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = rows[0].map((_, j) => ({ wch: Math.min(40, Math.max(8, ...rows.map(r => String(r[j] ?? '').length + 2))) }));
  const wb = XLSX.utils.book_new(); wb.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  const fname = `${name}-${Date.now()}.xlsx`;
  if (Capacitor.isNativePlatform()) {
    const data = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });
    const f = await Filesystem.writeFile({ path: fname, data, directory: Directory.Cache });
    await Share.share({ title: fname, url: f.uri, dialogTitle: 'حفظ أو مشاركة ملف Excel' });
  } else XLSX.writeFile(wb, fname);
}

function tableView(rows, onSort) {
  const t = el('table');
  rows.slice(0, 301).forEach((r, i) => t.append(el('tr', {}, r.map((c, j) => i === 0 ? el('th', { onclick: () => onSort && onSort(j), role: 'button', tabindex: '0' }, String(c) + (onSort ? ' ⇅' : '')) : el('td', {}, String(c))))));
  const w = el('div', { class: 'tablewrap' }, t);
  if (rows.length > 301) w.append(el('p', { class: 'muted' }, `المعروض أول 300 صف من ${rows.length - 1}. الملف المصدَّر فيه الكل.`));
  return w;
}
const rowsToTsv = rows => rows.map(r => r.join('\t')).join('\n');

function resultTable(host, rows, extra = '') {
  let cur = rows, dir = 1, lastCol = -1;
  const holder = el('div'); const q = el('input', { type: 'search', placeholder: 'ابحث في النتيجة...', 'aria-label': 'بحث' });
  const info = el('p', { class: 'muted' }, extra);
  const draw = () => { const v = L.filterRows(cur, q.value); holder.replaceChildren(tableView(v, j => { dir = j === lastCol ? -dir : 1; lastCol = j; cur = L.sortRows(cur, j, dir); draw(); })); info.textContent = extra + ` (${rows.length - 1} صف)`; };
  q.addEventListener('input', draw); draw();
  host.replaceChildren(info, rows.length > 6 ? q : '', holder,
    el('div', { class: 'row' },
      el('button', { class: 'btn', onclick: () => copy(rowsToTsv(cur)) }, '📋 نسخ'),
      el('button', { class: 'btn', onclick: () => exportCsv(cur) }, 'CSV'),
      el('button', { class: 'btn primary', onclick: () => exportXlsx(cur) }, '⬇️ تصدير Excel')));
}
async function exportCsv(rows) {
  const name = `mongez-${Date.now()}.csv`, csv = L.toCsv(rows);
  if (Capacitor.isNativePlatform()) { const f = await Filesystem.writeFile({ path: name, data: btoa(unescape(encodeURIComponent(csv))), directory: Directory.Cache }); await Share.share({ title: name, url: f.uri }); }
  else { const a = el('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: name }); a.click(); }
}
function resultText(host, text) {
  host.replaceChildren(el('pre', { class: 'out' }, text),
    el('div', { class: 'row' },
      el('button', { class: 'btn primary', onclick: () => copy(text) }, '📋 نسخ'),
      el('button', { class: 'btn', onclick: () => Capacitor.isNativePlatform() ? Share.share({ text }) : (navigator.share ? navigator.share({ text }).catch(() => {}) : copy(text)) }, '↗️ مشاركة'),
      el('button', { class: 'btn', onclick: () => window.open('https://wa.me/?text=' + encodeURIComponent(text), '_system') }, '💬 واتساب')));
}

function pickFile(accept, cb) {
  const i = el('input', { type: 'file', accept }); i.onchange = () => i.files[0] && cb(i.files[0]); i.click();
}
async function readPdf(file) {
  const buf = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: buf }).promise;
  let out = '';
  for (let p = 1; p <= Math.min(doc.numPages, 100); p++) {
    const pg = await doc.getPage(p); const c = await pg.getTextContent();
    out += L.pdfItemsToText(c.items) + '\n';
  }
  return out;
}

const screens = {
  clean(root) {
    const ta = el('textarea', { placeholder: 'الصق الجدول هنا (من إكسل أو CSV)، أو اختار ملف', rows: 7 });
    const dg = el('input', { type: 'checkbox', checked: '' }), dd = el('input', { type: 'checkbox', checked: '' });
    const out = el('div', { class: 'result' });
    const run = (rows) => {
      const r = L.cleanTable(rows, { digits: dg.checked, dedupe: dd.checked });
      logUse('clean', rows.length);
      resultTable(out, r.rows, `تم: حذف ${r.stats.removedDup} مكرر، ${r.stats.removedEmpty} صف فاضي، تنظيف ${r.stats.trimmed} خلية.`);
    };
    root.append(ta,
      el('label', { class: 'chk' }, dg, ' حوّل الأرقام العربية ١٢٣ لـ 123'),
      el('label', { class: 'chk' }, dd, ' احذف الصفوف المكررة'),
      el('div', { class: 'row' },
        el('button', { class: 'btn primary', onclick: () => ta.value.trim() ? run(L.parseTable(ta.value)) : toast('الصق جدول الأول') }, 'نظّف'),
        el('button', { class: 'btn', onclick: () => pickFile('.xlsx,.xls,.csv,.txt', async f => {
          if (/\.(xlsx|xls)$/i.test(f.name)) { const wb = XLSX.read(await f.arrayBuffer()); run(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' })); }
          else run(L.parseTable(await f.text()));
        }) }, '📂 ملف Excel/CSV')), out);
  },
  summary(root) {
    const ta = el('textarea', { placeholder: 'الصق النص الطويل هنا، أو اختار ملف PDF', rows: 8 });
    const n = el('select', {}, ...[3, 5, 8].map(v => el('option', { value: v, ...(v === 5 ? { selected: '' } : {}) }, `${v} نقاط`)));
    const out = el('div', { class: 'result' });
    const run = (text) => {
      const s = L.summarize(text, +n.value);
      if (!s.length) return toast('النص قصير أو مفيش نص قابل للقراءة');
      logUse('summary', text.length);
      const st = L.textStats(text), kw = L.keywords(text);
      resultText(out, s.map(x => '• ' + x).join('\n'));
      out.prepend(el('p', { class: 'muted' }, `النص: ${st.words} كلمة، قراءة حوالي ${st.minutes} دقيقة.` + (kw.length ? ` كلمات مفتاحية: ${kw.join('، ')}` : '')));
    };
    root.append(ta, el('div', { class: 'row' }, n,
      el('button', { class: 'btn primary', onclick: () => ta.value.trim() ? run(ta.value) : toast('الصق نص الأول') }, 'لخّص'),
      el('button', { class: 'btn', onclick: () => pickFile('.pdf,.txt', async f => {
        out.replaceChildren(el('p', { class: 'muted' }, 'بقرا الملف...'));
        try { const t = f.name.toLowerCase().endsWith('.pdf') ? await readPdf(f) : await f.text(); if (t.trim().length < 40) out.replaceChildren(el('p', { class: 'muted' }, 'الملف مفيهوش نص قابل للقراءة (ممكن يكون صور ممسوحة). التعرف على النص من الصور مش متاح حالياً.')); else run(t); }
        catch (e) { out.replaceChildren(el('p', { class: 'muted' }, 'مقدرتش أقرا الملف ده.')); }
      }) }, '📂 ملف PDF')),
      el('p', { class: 'muted' }, 'التلخيص بيتم على جهازك: بيختار أهم الجمل من النص نفسه، من غير إنترنت.'), out);
  },
  structure(root) {
    const ta = el('textarea', { placeholder: 'مثال:\nأحمد علي 01012345678 500 جنيه 12/5/2026\nسارة sara@mail.com 200 جنيه', rows: 8 });
    const out = el('div', { class: 'result' });
    root.append(ta, el('div', { class: 'row' }, el('button', { class: 'btn primary', onclick: () => {
      if (!ta.value.trim()) return toast('الصق نص الأول');
      const r = L.structure(ta.value); logUse('structure', r.rows.length); resultTable(out, r.rows, `تم استخراج ${r.rows.length - 1} سجل.`);
    } }, 'رتّب')), out);
  },
  draft(root) {
    let kind = 'request', tone = 'formal', lang = 'ar';
    const fieldsHost = el('div'), out = el('div', { class: 'result' });
    const inputs = {};
    const seg = (opts, get, set) => el('div', { class: 'seg' }, opts.map(([v, l]) => el('button', { class: 'segb' + (get() === v ? ' on' : ''), onclick: (e) => { set(v); [...e.target.parentNode.children].forEach(c => c.classList.remove('on')); e.target.classList.add('on'); if (set === setKind) renderFields(); } }, l)));
    function setKind(v) { kind = v; } const setTone = v => tone = v, setLang = v => lang = v;
    function renderFields() { fieldsHost.replaceChildren(...L.TEMPLATES[kind].fields.map(f => { inputs[f] = el('input', { placeholder: f }); return inputs[f]; })); }
    root.append(seg(Object.entries(L.TEMPLATES).map(([k, v]) => [k, v.ar]), () => kind, setKind), fieldsHost,
      el('div', { class: 'row' }, seg([['formal', 'رسمي'], ['friendly', 'ودّي']], () => tone, setTone), seg([['ar', 'عربي'], ['en', 'English']], () => lang, setLang)),
      el('button', { class: 'btn primary wide', onclick: () => {
        const f = {}; L.TEMPLATES[kind].fields.forEach(k => f[k] = inputs[k].value);
        logUse('draft', 1); resultText(out, L.draft(kind, f, tone, lang));
      } }, 'اكتب الرسالة'), out);
    renderFields();
  },
  arabic(root) {
    const ta = el('textarea', { placeholder: 'الصق النص العربي هنا', rows: 7 });
    const opts = [['tashkeel', 'شيل التشكيل (الفتحة والضمة...)', 1], ['tatweel', 'شيل التطويل (ـــ)', 1], ['spaces', 'نظّف المسافات والأسطر الزيادة', 1], ['digits', 'حوّل الأرقام العربية ١٢٣ لـ 123', 0], ['alef', 'وحّد الألف (أ إ آ ← ا)', 0], ['yaa', 'ى ← ي', 0], ['taa', 'ة ← ه', 0], ['punct', 'علامات الترقيم العربية ← إنجليزية', 0]];
    const boxes = {}; const out = el('div', { class: 'result' });
    const stat = el('p', { class: 'muted' });
    const upd = () => { const s = L.textStats(ta.value); stat.textContent = `${s.words} كلمة، ${s.chars} حرف، ${s.lines} سطر`; };
    ta.addEventListener('input', upd); upd();
    root.append(ta, stat, ...opts.map(([k, l, on]) => el('label', { class: 'chk' }, boxes[k] = el('input', { type: 'checkbox', ...(on ? { checked: '' } : {}) }), ' ' + l)),
      el('button', { class: 'btn primary wide', onclick: () => {
        if (!ta.value.trim()) return toast('الصق نص الأول');
        const o = {}; for (const [k] of opts) o[k] = boxes[k].checked;
        const r = L.cleanArabic(ta.value, o); logUse('arabic', ta.value.length);
        resultText(out, r.text); out.prepend(el('p', { class: 'muted' }, `قبل: ${r.stats.before} حرف، بعد: ${r.stats.after} حرف`));
      } }, 'نظّف النص'), out);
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
  diff(root) {
    const a = el('textarea', { placeholder: 'النص القديم', rows: 5 }), b = el('textarea', { placeholder: 'النص الجديد', rows: 5 });
    let mode = 'word'; const out = el('div', { class: 'result' });
    const seg = el('div', { class: 'seg' }, [['word', 'كلمات'], ['line', 'أسطر']].map(([v, l]) => el('button', { class: 'segb' + (mode === v ? ' on' : ''), onclick: e => { mode = v; [...e.target.parentNode.children].forEach(c => c.classList.remove('on')); e.target.classList.add('on'); } }, l)));
    root.append(a, b, seg, el('button', { class: 'btn primary wide', onclick: () => {
      if (!a.value.trim() && !b.value.trim()) return toast('اكتب النصين الأول');
      const r = M.diffText(a.value, b.value, mode); if (!r.ok) return toast('النصين طويلين قوي، قارن جزء جزء');
      logUse('diff', r.added + r.removed);
      const box = el('div', { class: 'diffbox' }); r.parts.forEach(p => box.append(el(p.t === '=' ? 'span' : p.t === '+' ? 'ins' : 'del', {}, p.v)));
      out.replaceChildren(el('p', { class: 'muted' }, r.added + r.removed === 0 ? 'النصين متطابقين.' : `أخضر = مضاف (${r.added})، أحمر مشطوب = محذوف (${r.removed})`), box);
    } }, 'قارن'), out);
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
  formula(root) {
    const q = el('input', { type: 'search', placeholder: 'دوّر: جمع، بحث، تاريخ، تكرار، شرط...', 'aria-label': 'بحث في المعادلات' }), list = el('div', { class: 'flist' });
    const draw = () => { const r = M.searchFormulas(q.value); list.replaceChildren(...(r.length ? r.map(f => el('div', { class: 'fcard' }, el('b', {}, f[0]), el('small', {}, f[1]), el('code', { dir: 'ltr' }, f[2]), el('button', { class: 'btn', onclick: () => copy(f[2]) }, '📋 نسخ'))) : [el('p', { class: 'muted' }, 'مفيش نتيجة، جرّب كلمة تانية.')])); };
    q.addEventListener('input', () => { draw(); }); draw();
    root.append(q, el('p', { class: 'muted' }, 'غيّر أسماء الأعمدة والخانات حسب ملفك. لو Excel رفض الفاصلة (,) استخدم الفاصلة المنقوطة (;).'), list);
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
  invoice(root) {
    const sv = JSON.parse(localStorage.getItem('mongez_inv') || '{}');
    const f = {}; const inp = (k, ph, v = '') => (f[k] = el('input', { placeholder: ph, value: sv[k] || v, 'aria-label': ph }));
    const items = el('div'); const rows = [];
    const addRow = (d = '', q = '1', p = '') => { const r = { d: el('input', { placeholder: 'البند', value: d, 'aria-label': 'البند' }), q: el('input', { placeholder: 'الكمية', inputmode: 'decimal', value: q, 'aria-label': 'الكمية', class: 'sm' }), p: el('input', { placeholder: 'السعر', inputmode: 'decimal', value: p, 'aria-label': 'السعر', class: 'sm' }) }; r.el = el('div', { class: 'irow' }, r.d, r.q, r.p, el('button', { class: 'btn x', 'aria-label': 'حذف', onclick: () => { if (rows.length > 1) { rows.splice(rows.indexOf(r), 1); r.el.remove(); } } }, '✕')); rows.push(r); items.append(r.el); };
    addRow();
    const preview = el('div', { class: 'result' });
    const today = new Date().toISOString().slice(0, 10);
    const collect = () => ({ seller: f.seller.value.trim(), sellerInfo: f.sellerInfo.value.trim(), client: f.client.value.trim(), no: f.no.value.trim(), date: f.date.value || today, vat: L.parseNum(f.vat.value) || 0, disc: L.parseNum(f.disc.value) || 0, notes: f.notes.value.trim(), title: f.title.value.trim() || 'فاتورة', items: rows.map(r => ({ desc: r.d.value.trim(), qty: L.parseNum(r.q.value) || 0, price: L.parseNum(r.p.value) || 0 })).filter(i => i.desc || i.price) });
    const build = async () => {
      const d = collect(); if (!d.items.length) { toast('أضف بند واحد على الأقل'); return null; }
      localStorage.setItem('mongez_inv', JSON.stringify({ seller: d.seller, sellerInfo: d.sellerInfo, vat: String(d.vat) })); logUse('invoice', d.items.length);
      return drawInvoice(d);
    };
    root.append(
      el('p', { class: 'muted' }, 'بياناتك (الاسم والعنوان) بتتحفظ على جهازك للمرة الجاية.'),
      inp('title', 'العنوان (فاتورة / عرض سعر)', 'فاتورة'), inp('seller', 'اسمك أو اسم شركتك'), inp('sellerInfo', 'هاتف / عنوان / رقم ضريبي'), inp('client', 'اسم العميل'), inp('no', 'رقم الفاتورة'),
      Object.assign(inp('date', 'التاريخ', today), {}), el('h3', {}, 'البنود'), items, el('button', { class: 'btn', onclick: () => addRow() }, '+ بند'),
      el('div', { class: 'row' }, inp('vat', 'ضريبة % (0 لو مفيش)', '0'), inp('disc', 'خصم %', '0')), inp('notes', 'ملاحظات (اختياري)'),
      el('button', { class: 'btn primary wide', onclick: async () => { const pg = await build(); if (!pg) return; preview.replaceChildren(...pg.canvases.map(c => { const im = el('img', { class: 'invimg', alt: 'معاينة الفاتورة' }); im.src = c.toDataURL('image/jpeg', 0.7); return im; }), el('div', { class: 'row' },
        el('button', { class: 'btn primary', onclick: () => saveShare('invoice-' + (collect().no || Date.now()) + '.pdf', M.toB64(pg.pdf()), 'application/pdf') }, '📄 PDF'),
        el('button', { class: 'btn', onclick: () => saveShare('invoice-' + (collect().no || Date.now()) + '.png', pg.canvases[0].toDataURL('image/png').split(',')[1], 'image/png') }, '🖼️ صورة'))); } }, 'اعمل الفاتورة'), preview);
    f.date.type = 'date';
  },
  qr(root) {
    const mode = el('select', {}, el('option', { value: 'text' }, 'نص أو رابط'), el('option', { value: 'wa' }, 'رابط واتساب'));
    const ta = el('textarea', { placeholder: 'اكتب الرابط أو النص', rows: 3 }), ph = el('input', { type: 'tel', placeholder: 'رقم واتساب مثلاً 01012345678' }), msg = el('textarea', { placeholder: 'الرسالة الجاهزة (اختياري)', rows: 2 });
    const out = el('div', { class: 'result' });
    const sync = () => { ph.style.display = msg.style.display = mode.value === 'wa' ? '' : 'none'; ta.style.display = mode.value === 'wa' ? 'none' : ''; }; mode.addEventListener('change', sync); sync();
    root.append(mode, ta, ph, msg, el('button', { class: 'btn primary wide', onclick: async () => {
      let data = ta.value.trim();
      if (mode.value === 'wa') { const p = L.normPhone(ph.value).replace('+', ''); if (!/^\d{8,15}$/.test(p)) return toast('اكتب رقم صحيح'); data = 'https://wa.me/' + p + (msg.value.trim() ? '?text=' + encodeURIComponent(msg.value.trim()) : ''); }
      if (!data) return toast('اكتب الرابط أو النص الأول');
      if (data.length > 1000) return toast('النص طويل (أقصى 1000 حرف)');
      const url = await QRCode.toDataURL(data, { width: 600, margin: 2, errorCorrectionLevel: 'M' }); logUse('qr', 1);
      const img = el('img', { src: url, alt: 'QR', class: 'qrimg' });
      out.replaceChildren(img, mode.value === 'wa' ? el('pre', { class: 'out' }, data) : '', el('div', { class: 'row' },
        mode.value === 'wa' ? el('button', { class: 'btn', onclick: () => copy(data) }, '📋 نسخ الرابط') : '',
        el('button', { class: 'btn primary', onclick: async () => { const name = `qr-${Date.now()}.png`; if (Capacitor.isNativePlatform()) { const f = await Filesystem.writeFile({ path: name, data: url.split(',')[1], directory: Directory.Cache }); await Share.share({ title: name, url: f.uri }); } else el('a', { href: url, download: name }).click(); } }, '⬇️ حفظ / مشاركة الصورة')));
    } }, 'اعمل QR'), out);
  },
  about(root) {
    const dark = el('input', { type: 'checkbox', ...(document.documentElement.dataset.theme === 'dark' ? { checked: '' } : {}) });
    dark.addEventListener('change', () => setTheme(dark.checked ? 'dark' : 'light'));
    const mail = (subj) => 'mailto:' + CONTACT + '?subject=' + encodeURIComponent(subj);
    root.append(el('div', { class: 'aboutlogo' }, 'م'), el('h3', {}, 'مُنجِز - الإصدار ' + VERSION),
      el('p', {}, 'مجموعة أدوات سريعة لإنجاز المهام المكتبية. كل شيء بيتعالج على جهازك، من غير إنترنت ومن غير حساب.'),
      el('label', { class: 'chk' }, dark, ' الوضع الداكن'),
      el('h3', {}, 'للإعلانات والتواصل'),
      el('p', {}, 'للإعلانات والرعاية والتعاون أو الدعم الفني وإبلاغ المشاكل:'),
      el('a', { class: 'btn primary wide linkbtn', href: mail('إعلان / تعاون - مُنجِز') }, '📧 ' + CONTACT),
      el('a', { class: 'btn wide linkbtn', href: mail('اقتراح أو مشكلة - مُنجِز') }, '💡 أرسل اقتراح أو بلّغ عن مشكلة'),
      el('a', { class: 'btn wide linkbtn', href: PRIVACY, target: '_blank', rel: 'noopener' }, '🔒 سياسة الخصوصية'),
      el('p', { class: 'muted' }, 'التطبيق ما بيعرضش إعلانات حالياً، ومفيش أي تتبع لبياناتك.'));
  },
  stats(root) {
    const l = getLog(); const by = {}; l.forEach(x => by[x.tool] = (by[x.tool] || 0) + 1);
    const names = { diff: 'مقارنة نصين', invoice: 'فاتورة', loan: 'أقساط', units: 'وحدات', formula: 'معادلات', tafqeet: 'تفقيط', calc: 'حاسبة', dates: 'تواريخ', qr: 'QR', compare: 'مقارنة', clean: 'تنظيف جدول', summary: 'تلخيص', structure: 'هيكلة', draft: 'صياغة رسالة', arabic: 'تنظيف النص العربي', lines: 'قوائم وأسطر' };
    root.append(el('div', { class: 'big' }, String(l.length)), el('p', { class: 'muted' }, 'عملية منفذة (محفوظة على جهازك فقط)'),
      ...Object.entries(by).map(([k, v]) => el('div', { class: 'stat' }, el('span', {}, names[k] || k), el('b', {}, String(v)))),
      el('button', { class: 'btn', onclick: () => { localStorage.removeItem(LOG); show('stats'); } }, 'مسح السجل'));
  },
};

function home() {
  const grid = el('div');
  const q = el('input', { type: 'search', placeholder: '🔎 دوّر على أداة...', 'aria-label': 'بحث عن أداة', class: 'homesearch' });
  const draw = () => {
    const k = q.value.trim();
    grid.replaceChildren(...GROUPS.flatMap((g, gi) => {
      const items = TOOLS.filter(t => t.g === gi && (!k || (t.name + t.desc).includes(k)));
      return items.length ? [el('h4', { class: 'gh' }, g), el('div', { class: 'grid' }, items.map(t => el('button', { class: 'card', onclick: () => show(t.id) }, el('span', { class: 'ic', style: `background:${t.c}22` }, t.icon), el('b', {}, t.name), el('small', {}, t.desc))))] : [];
    }));
    if (!grid.children.length) grid.append(el('p', { class: 'muted', style: 'text-align:center;padding:20px' }, 'مفيش أداة بالاسم ده'));
  };
  q.addEventListener('input', draw); draw();
  app.replaceChildren(
    el('header', { class: 'hero' }, el('div', { class: 'logo' }, 'م'), el('h1', {}, 'مُنجِز'), el('p', {}, 'أنجز مهامك المكتبية في ثواني'), q),
    grid,
    el('p', { class: 'foot' }, 'كل المعالجة على جهازك. بياناتك ما بتتبعتش لأي سيرفر.', el('br'), 'للإعلانات والتواصل: ', el('a', { href: 'mailto:' + CONTACT }, CONTACT)));
}

async function saveShare(name, b64, mime) {
  try {
    if (Capacitor.isNativePlatform()) { const w = await Filesystem.writeFile({ path: name, data: b64, directory: Directory.Cache }); await Share.share({ title: name, url: w.uri }); }
    else { const a = el('a', { href: `data:${mime};base64,${b64}`, download: name }); document.body.append(a); a.click(); a.remove(); }
  } catch (e) { toast('تعذر الحفظ أو المشاركة'); }
}
function drawInvoice(d) {
  const W = 1240, H = 1754, M_ = 80, pages = [];
  const t = M.invoiceTotals(d.items, { vatPct: d.vat, discountPct: d.disc });
  const fmt = n => L.fmtNum(n, 2);
  const newPage = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.direction = 'rtl'; x.textAlign = 'right'; x.textBaseline = 'alphabetic'; pages.push(c); return x; };
  const FONT = 'system-ui, "Noto Naskh Arabic", "Noto Sans Arabic", Arial, sans-serif';
  let x = newPage(), y = 0;
  x.fillStyle = '#0f766e'; x.fillRect(0, 0, W, 170);
  x.fillStyle = '#fff'; x.font = `bold 64px ${FONT}`; x.fillText(d.title, W - M_, 105);
  x.font = `28px ${FONT}`; x.textAlign = 'left'; x.fillText((d.no ? '#' + d.no + '  ' : '') + d.date, M_, 105); x.textAlign = 'right';
  y = 240; x.fillStyle = '#111'; x.font = `bold 36px ${FONT}`; x.fillText(d.seller || ' ', W - M_, y); y += 44;
  x.fillStyle = '#555'; x.font = `28px ${FONT}`; for (const l of (d.sellerInfo || '').split(/\n|\|/).filter(Boolean)) { x.fillText(l.trim(), W - M_, y); y += 38; }
  y += 14; x.fillStyle = '#0f766e'; x.font = `bold 28px ${FONT}`; x.fillText('العميل', W - M_, y); y += 42; x.fillStyle = '#111'; x.font = `34px ${FONT}`; x.fillText(d.client || '—', W - M_, y); y += 70;
  const cols = { n: W - M_, q: 360 + 280, p: 360 + 130, t: M_ + 10 };
  const head = () => { x.fillStyle = '#e6f4f1'; x.fillRect(M_, y, W - 2 * M_, 60); x.fillStyle = '#0f766e'; x.font = `bold 28px ${FONT}`; x.textAlign = 'right'; x.fillText('البند', cols.n - 14, y + 40); x.textAlign = 'center'; x.fillText('الكمية', cols.q, y + 40); x.fillText('السعر', cols.p, y + 40); x.textAlign = 'left'; x.fillText('الإجمالي', cols.t + 4, y + 40); y += 60; x.textAlign = 'right'; };
  head();
  const wrap = (txt, maxW) => { const words = txt.split(' '), lines = []; let cur = ''; for (const w of words) { const tt = cur ? cur + ' ' + w : w; if (x.measureText(tt).width > maxW && cur) { lines.push(cur); cur = w; } else cur = tt; } lines.push(cur); return lines; };
  t.lines.forEach((l, i) => {
    x.font = `30px ${FONT}`; const ls = wrap(l.desc || '—', 460).slice(0, 3), h = Math.max(64, ls.length * 38 + 24);
    if (y + h > H - 330) { x = newPage(); y = M_; head(); }
    x.fillStyle = i % 2 ? '#fafafa' : '#fff'; x.fillRect(M_, y, W - 2 * M_, h); x.fillStyle = '#111'; x.font = `30px ${FONT}`; x.textAlign = 'right';
    ls.forEach((s, k) => x.fillText(s, cols.n - 14, y + 42 + k * 38));
    x.textAlign = 'center'; x.fillText(fmt(l.qty), cols.q, y + 42); x.fillText(fmt(l.price), cols.p, y + 42); x.textAlign = 'left'; x.fillText(fmt(l.total), cols.t + 4, y + 42); x.textAlign = 'right';
    x.strokeStyle = '#e5e5e5'; x.beginPath(); x.moveTo(M_, y + h); x.lineTo(W - M_, y + h); x.stroke(); y += h;
  });
  if (y + 300 > H - 80) { x = newPage(); y = M_; }
  y += 40; const line = (k, v, bold) => { x.font = `${bold ? 'bold ' : ''}${bold ? 38 : 30}px ${FONT}`; x.fillStyle = bold ? '#0f766e' : '#333'; x.textAlign = 'right'; x.fillText(k, W - M_ - 14, y); x.textAlign = 'left'; x.direction = 'ltr'; x.fillText(v, M_ + 300, y); x.direction = 'rtl'; y += bold ? 56 : 44; };
  line('المجموع', fmt(t.sub)); if (t.disc) line('الخصم', '-' + fmt(t.disc)); if (t.vat) line('ضريبة ' + d.vat + '%', fmt(t.vat)); line('الإجمالي المستحق', fmt(t.total), true);
  const w = L.tafqeet(t.total.toFixed(2), { currency: 'EGP' }); if (w.ok) { x.textAlign = 'right'; x.fillStyle = '#555'; x.font = `26px ${FONT}`; for (const s of wrap(w.text, W - 2 * M_)) { x.fillText(s, W - M_, y); y += 36; } }
  if (d.notes) { y += 20; x.fillStyle = '#555'; x.font = `26px ${FONT}`; x.fillText('ملاحظات: ' + d.notes, W - M_, y); }
  x.fillStyle = '#aaa'; x.font = `22px ${FONT}`; x.textAlign = 'center'; x.fillText('تم الإنشاء بواسطة مُنجِز', W / 2, H - 40);
  return { canvases: pages, pdf: () => M.makePdf(pages.map(c => { const b = atob(c.toDataURL('image/jpeg', 0.92).split(',')[1]); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return { jpeg: u, w: c.width, h: c.height }; })) };
}
function show(id) {
  const t = TOOLS.find(x => x.id === id); const root = el('div', { class: 'screen' });
  app.replaceChildren(el('div', { class: 'bar' }, el('button', { class: 'back', onclick: () => { history.back(); } }, '›'), el('h2', {}, t.icon + ' ' + t.name)), root);
  screens[id](root); history.pushState({ id }, '');
}
window.addEventListener('popstate', () => home());
if (Capacitor.isNativePlatform()) CapApp.addListener('backButton', () => { if (history.state && history.state.id) history.back(); else CapApp.exitApp(); });
if (!window.__nohome) home();
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !Capacitor.isNativePlatform()) navigator.serviceWorker.register('sw.js').catch(() => {});

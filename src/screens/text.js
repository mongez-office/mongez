import * as L from '../logic.js';
import * as M from '../logic2.js';
import { el, toast, copy, logUse, go, sleep, loading, errorBox, resultText, actionBar, saveShare, store, favorites, getLog, clearLog, confirmBox, setTheme, isNative, shareText, openWhatsApp } from '../ui/core.js';
import { resultTable, exportXlsx, exportCsv, rowsToTsv } from '../ui/table.js';
import { pickFile, readPdf, readWorkbook, sheetRows, sheetPicker, SCANNED_HINT, ocrImageFile, ocrPdfFile } from '../files.js';
import { VERSION, CONTACT, PRIVACY, DOWNLOAD_PAGE, LIMITS, RELEASE } from '../config.js';

export const screens = {
  summary(root) {
    const ta = el('textarea', { placeholder: 'الصق النص الطويل هنا، أو اختار ملف PDF', rows: 8 });
    const n = el('select', { 'aria-label': 'عدد النقاط' }, ...[3, 5, 8].map(v => el('option', { value: v, ...(v === 5 ? { selected: '' } : {}) }, `${v} نقاط`)));
    const out = el('div', { class: 'result' });
    const run = (text) => {
      const s = L.summarize(text, +n.value);
      if (!s.length) return errorBox(out, 'النص قصير قوي', 'اكتب أو الصق نص أطول (كام جملة على الأقل) عشان أقدر ألخصه.');
      logUse('summary', text.length);
      const st = L.textStats(text), kw = L.keywords(text);
      resultText(out, s.map(x => '• ' + x).join('\n'));
      out.prepend(el('p', { class: 'muted' }, `النص: ${st.words} كلمة، قراءة حوالي ${st.minutes} دقيقة.` + (kw.length ? ` كلمات مفتاحية: ${kw.join('، ')}` : '')));
    };
    const fromFile = async f => {
      const ld = loading(out, 'بقرا الملف...');
      try {
        if (!f.name.toLowerCase().endsWith('.pdf')) { const t = await f.text(); return t.trim().length < 40 ? errorBox(out, 'الملف فيه نص قليل جداً', 'جرّب ملف تاني أو الصق النص يدوي.') : run(t); }
        const r = await readPdf(f, (p, m) => ld.set(p, m));
        if (r.scanned) return errorBox(out, 'مفيش نص قابل للقراءة في الـPDF', SCANNED_HINT, [el('button', { class: 'btn primary', onclick: async () => {
          const l2 = loading(out, 'تجهيز القراءة بالـOCR...');
          try { const o = await ocrPdfFile(f, 'ara+eng', (p, m) => l2.set(p, m)); o.text.trim().length < 40 ? errorBox(out, 'ما قدرتش أقرا نص واضح', 'جرّب نسخة أوضح من الملف.') : run(o.text); } catch (e) { errorBox(out, 'القراءة بالـOCR فشلت', 'جرّب تاني أو استخدم أداة «قراءة النص من الصور».'); }
        } }, '🔍 اقرا بالـOCR (أول ' + LIMITS.ocrPdfPages + ' صفحات)')]);
        if (r.truncated) toast(`قريت أول ${r.read} صفحة من ${r.pages} (الحد الآمن).`, 3500);
        run(r.text);
      } catch (e) { errorBox(out, 'مقدرتش أقرا الملف ده', 'ممكن يكون تالف أو محمي بكلمة سر. جرّب ملف تاني.'); }
    };
    root.append(ta, el('div', { class: 'row' }, n,
      el('button', { class: 'btn primary', onclick: () => ta.value.trim() ? run(ta.value) : toast('الصق نص الأول') }, 'لخّص'),
      el('button', { class: 'btn', onclick: () => pickFile('.pdf,.txt', fromFile) }, '📂 ملف PDF')),
      el('p', { class: 'muted' }, 'التلخيص بيتم على جهازك: بيختار أهم الجمل من النص نفسه، من غير إنترنت.'), out);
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
};

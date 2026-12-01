import * as L from '../logic.js';
import * as M from '../logic2.js';
import { el, toast, copy, logUse, go, sleep, loading, errorBox, resultText, actionBar, saveShare, store, favorites, getLog, clearLog, confirmBox, setTheme, isNative, shareText, openWhatsApp } from '../ui/core.js';
import { resultTable, exportXlsx, exportCsv, rowsToTsv } from '../ui/table.js';
import { pickFile, readPdf, readWorkbook, sheetRows, sheetPicker, SCANNED_HINT, ocrImageFile, ocrPdfFile } from '../files.js';
import { VERSION, CONTACT, PRIVACY, DOWNLOAD_PAGE, LIMITS, RELEASE } from '../config.js';
import QRCode from 'qrcode';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export const screens = {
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
  formula(root) {
    const q = el('input', { type: 'search', placeholder: 'دوّر: جمع، بحث، تاريخ، تكرار، شرط...', 'aria-label': 'بحث في المعادلات' }), list = el('div', { class: 'flist' });
    const draw = () => { const r = M.searchFormulas(q.value); list.replaceChildren(...(r.length ? r.map(f => el('div', { class: 'fcard' }, el('b', {}, f[0]), el('small', {}, f[1]), el('code', { dir: 'ltr' }, f[2]), el('button', { class: 'btn', onclick: () => copy(f[2]) }, '📋 نسخ'))) : [el('p', { class: 'muted' }, 'مفيش نتيجة، جرّب كلمة تانية.')])); };
    q.addEventListener('input', () => { draw(); }); draw();
    root.append(q, el('p', { class: 'muted' }, 'غيّر أسماء الأعمدة والخانات حسب ملفك. لو Excel رفض الفاصلة (,) استخدم الفاصلة المنقوطة (;).'), list);
  },
  ocr(root) {
    const out = el('div', { class: 'result' });
    const lang = el('select', { 'aria-label': 'اللغة' }, el('option', { value: 'ara+eng' }, 'عربي + إنجليزي'), el('option', { value: 'ara' }, 'عربي فقط'), el('option', { value: 'eng' }, 'إنجليزي فقط'));
    const run = async f => {
      const ld = loading(out, 'تجهيز القراءة...'); ld.set(2);
      try {
        const isPdf = /\.pdf$/i.test(f.name) || f.type === 'application/pdf';
        const r = isPdf ? await ocrPdfFile(f, lang.value, (p, m) => ld.set(p, m)) : await ocrImageFile(f, lang.value, (p, m) => ld.set(p, m));
        const text = r.text.trim(); logUse('ocr', text.length);
        if (text.length < 3) return errorBox(out, 'ما لقيتش نص في الصورة', 'صوّر المستند بإضاءة كويسة ومن غير ميلان، وخلّي النص كبير وواضح.');
        const ta = el('textarea', { rows: 10, 'aria-label': 'النص المقروء' }); ta.value = text;
        out.replaceChildren(el('p', { class: r.confidence < 60 ? 'warnbox' : 'muted' }, `دقة القراءة التقريبية ${r.confidence}%` + (r.confidence < 60 ? ' · الصورة مش واضحة قوي، راجع النص قبل ما تعتمد عليه.' : '') + (isPdf && r.pages > r.read ? ` · قريت أول ${r.read} صفحة من ${r.pages}.` : '')),
          el('p', { class: 'muted' }, '✏️ تقدر تعدّل النص قبل النسخ.'), ta, actionBar([
            el('button', { class: 'btn primary', onclick: () => copy(ta.value) }, '📋 نسخ'), el('button', { class: 'btn', onclick: () => shareText(ta.value) }, '↗️ مشاركة'),
            el('button', { class: 'btn', onclick: () => { const t = el('div'); const rr = L.structure(ta.value); if (rr.rows.length < 2) return toast('مقدرتش أطلع جدول من النص ده'); out.append(t); resultTable(t, rr.rows, { note: 'جدول من النص المقروء.' }); t.scrollIntoView({ behavior: 'smooth' }); } }, '🧩 حوّله لجدول')]));
      } catch (e) { errorBox(out, 'القراءة فشلت', 'ممكن الصورة كبيرة قوي أو الذاكرة قليلة. جرّب صورة أصغر أو اقتطع الجزء المهم.'); }
    };
    const cam = el('input', { type: 'file', accept: 'image/*', capture: 'environment' }); cam.onchange = () => cam.files[0] && (cam.files[0].size > LIMITS.imageMB * 1048576 ? toast('الصورة كبيرة قوي') : run(cam.files[0]));
    root.append(el('p', { class: 'muted' }, 'بيقرا النص من صور الفواتير والمستندات وصفحات PDF الممسوحة، عربي وإنجليزي، على جهازك من غير إنترنت.'), lang,
      el('div', { class: 'row' }, el('button', { class: 'btn primary', onclick: () => pickFile('image/*,.pdf', run, { maxMB: LIMITS.imageMB }) }, '🖼️ صورة أو PDF'), el('button', { class: 'btn', onclick: () => cam.click() }, '📷 صوّر')),
      el('p', { class: 'muted' }, 'أول مرة بياخد ثواني لتجهيز النماذج. الخط المطبوع الواضح بيطلع أدق من الخط اليدوي.'), out);
  },
  about(root) {
    const dark = el('input', { type: 'checkbox', ...(document.documentElement.dataset.theme === 'dark' ? { checked: '' } : {}) });
    dark.addEventListener('change', () => setTheme(dark.checked ? 'dark' : 'light'));
    const mail = (subj) => 'mailto:' + CONTACT + '?subject=' + encodeURIComponent(subj);
    root.append(el('img', { class: 'aboutlogo', src: 'logo.svg', alt: 'مُنجِز' }), el('h3', {}, 'مُنجِز - الإصدار ' + VERSION),
      el('a', { class: 'btn wide linkbtn', href: DOWNLOAD_PAGE, target: '_blank', rel: 'noopener' }, '⬇️ صفحة التحميل وآخر الإصدارات'),
      el('ul', { class: 'hl' }, RELEASE.highlights.map(h => el('li', {}, h))),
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
    const names = { ocr: 'قراءة الصور', quote: 'عرض سعر', profile: 'بيانات النشاط', diff: 'مقارنة نصين', invoice: 'فاتورة', loan: 'أقساط', units: 'وحدات', formula: 'معادلات', tafqeet: 'تفقيط', calc: 'حاسبة', dates: 'تواريخ', qr: 'QR', compare: 'مقارنة', clean: 'تنظيف جدول', summary: 'تلخيص', structure: 'هيكلة', draft: 'صياغة رسالة', arabic: 'تنظيف النص العربي', lines: 'قوائم وأسطر' };
    root.append(el('div', { class: 'big' }, String(l.length)), el('p', { class: 'muted' }, 'عملية منفذة (محفوظة على جهازك فقط)'),
      ...Object.entries(by).map(([k, v]) => el('div', { class: 'stat' }, el('span', {}, names[k] || k), el('b', {}, String(v)))),
      el('button', { class: 'btn', onclick: () => { clearLog(); go('stats'); } }, 'مسح السجل'));
  },
};

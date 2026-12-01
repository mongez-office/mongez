import * as L from '../logic.js';
import * as M from '../logic2.js';
import { el, toast, copy, logUse, go, sleep, loading, errorBox, resultText, actionBar, saveShare, store, favorites, getLog, clearLog, confirmBox, setTheme, isNative, shareText, openWhatsApp } from '../ui/core.js';
import { resultTable, exportXlsx, exportCsv, rowsToTsv } from '../ui/table.js';
import { pickFile, readPdf, readWorkbook, sheetRows, sheetPicker, SCANNED_HINT, ocrImageFile, ocrPdfFile } from '../files.js';
import { VERSION, CONTACT, PRIVACY, DOWNLOAD_PAGE, LIMITS, RELEASE } from '../config.js';

export const PROFILE_KEY = 'profile';
const getProfile = () => store.get(PROFILE_KEY, { name: '', info: '', logo: '', vat: '0', inv: 1, qt: 1, validity: '15' });
async function resizeLogo(file) {
  const bmp = await createImageBitmap(file); const k = Math.min(1, 320 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}
function docScreen(kind) {
  const isQ = kind === 'quote';
  return function (root) {
    const P = getProfile(); const f = {};
    const inp = (k, ph, v = '', type = 'text') => (f[k] = el('input', { placeholder: ph, value: v, 'aria-label': ph, type, ...(type === 'text' ? {} : {}) }));
    const items = el('div'); const rows = [];
    const totals = el('div', { class: 'result' });
    const preview = el('div', { class: 'result' });
    const today = new Date().toISOString().slice(0, 10);
    const collect = () => ({ title: f.title.value.trim() || (isQ ? 'عرض سعر' : 'فاتورة'), seller: P.name, sellerInfo: P.info, logo: P.logo, client: f.client.value.trim(), no: f.no.value.trim(), date: f.date.value || today,
      vat: L.parseNum(f.vat.value) || 0, disc: L.parseNum(f.disc.value) || 0, notes: [f.notes.value.trim(), isQ && f.terms.value.trim() ? 'الشروط: ' + f.terms.value.trim() : ''].filter(Boolean).join(' | '),
      meta: isQ ? ['صالح لمدة ' + (f.valid.value || P.validity) + ' يوم'] : [], items: rows.map(r => ({ desc: r.d.value.trim(), qty: L.parseNum(r.q.value) || 0, price: L.parseNum(r.p.value) || 0 })).filter(i => i.desc || i.price) });
    const live = () => {
      const d = collect(); const t = M.invoiceTotals(d.items, { vatPct: d.vat, discountPct: d.disc }); if (!d.items.length) { totals.replaceChildren(); return; }
      const w = L.tafqeet(t.total.toFixed(2), { currency: 'EGP' });
      totals.replaceChildren(el('div', { class: 'stat' }, el('span', {}, 'المجموع'), el('b', {}, L.fmtNum(t.sub))), t.disc ? el('div', { class: 'stat' }, el('span', {}, 'الخصم'), el('b', {}, '-' + L.fmtNum(t.disc))) : '', t.vat ? el('div', { class: 'stat' }, el('span', {}, 'الضريبة'), el('b', {}, L.fmtNum(t.vat))) : '',
        el('div', { class: 'stat tot' }, el('span', {}, 'الإجمالي'), el('b', {}, L.fmtNum(t.total))), w.ok ? el('p', { class: 'muted words' }, w.text) : '');
    };
    const addRow = (d = '', q = '1', p = '') => { const r = { d: el('input', { placeholder: 'البند', value: d, 'aria-label': 'البند' }), q: el('input', { placeholder: 'الكمية', inputmode: 'decimal', value: q, 'aria-label': 'الكمية', class: 'sm' }), p: el('input', { placeholder: 'السعر', inputmode: 'decimal', value: p, 'aria-label': 'السعر', class: 'sm' }) };
      r.el = el('div', { class: 'irow' }, r.d, r.q, r.p, el('button', { class: 'btn x', 'aria-label': 'حذف البند', onclick: () => { if (rows.length > 1) { rows.splice(rows.indexOf(r), 1); r.el.remove(); live(); } } }, '✕'));
      [r.d, r.q, r.p].forEach(i => i.addEventListener('input', live)); rows.push(r); items.append(r.el); };
    addRow();
    const noPrefix = isQ ? 'QT-' : 'INV-', cnt = isQ ? P.qt : P.inv;
    const header = P.name ? el('div', { class: 'profbar' }, P.logo ? el('img', { src: P.logo, alt: 'الشعار' }) : '', el('div', {}, el('b', {}, P.name), el('small', {}, P.info || 'بدون عنوان')), el('button', { class: 'btn', onclick: () => go('profile') }, 'تعديل'))
      : el('div', { class: 'warnbox' }, el('b', {}, 'اضبط بيانات نشاطك مرة واحدة'), el('p', {}, 'الاسم والعنوان والشعار بيظهروا تلقائي في كل فاتورة وعرض سعر.'), el('button', { class: 'btn primary', onclick: () => go('profile') }, 'بيانات النشاط'));
    root.append(header,
      inp('title', 'العنوان', isQ ? 'عرض سعر' : 'فاتورة'), inp('client', 'اسم العميل'), el('div', { class: 'row' }, inp('no', 'الرقم', noPrefix + String(cnt).padStart(4, '0')), Object.assign(inp('date', 'التاريخ', today, 'date'), {})),
      isQ ? el('div', { class: 'row' }, inp('valid', 'صلاحية العرض (أيام)', P.validity || '15'), inp('terms', 'شروط الدفع (اختياري)')) : '',
      el('h3', {}, 'البنود'), items, el('button', { class: 'btn', onclick: () => addRow() }, '+ بند'),
      el('div', { class: 'row' }, inp('vat', 'ضريبة % (0 لو مفيش)', P.vat || '0'), inp('disc', 'خصم %', '0')), inp('notes', 'ملاحظات (اختياري)'), totals,
      el('button', { class: 'btn primary wide', onclick: async () => {
        const d = collect(); if (!d.items.length) return toast('أضف بند واحد على الأقل');
        const ld = loading(preview, 'برسم المستند...'); await sleep(30);
        try {
          const pg = await drawDoc(d); logUse(kind, d.items.length);
          const p2 = getProfile(); if (isQ) p2.qt = cnt + 1; else p2.inv = cnt + 1; store.set(PROFILE_KEY, p2);
          const nm = (isQ ? 'quote-' : 'invoice-') + (d.no || Date.now());
          preview.replaceChildren(...pg.canvases.map(c => { const im = el('img', { class: 'invimg', alt: 'معاينة' }); im.src = c.toDataURL('image/jpeg', 0.7); return im; }),
            actionBar([el('button', { class: 'btn primary', onclick: () => saveShare(nm + '.pdf', M.toB64(pg.pdf()), 'application/pdf') }, '📄 PDF'), el('button', { class: 'btn', onclick: () => saveShare(nm + '.png', pg.canvases[0].toDataURL('image/png').split(',')[1], 'image/png') }, '🖼️ صورة'),
              el('button', { class: 'btn', onclick: () => { const t = M.invoiceTotals(d.items, { vatPct: d.vat, discountPct: d.disc }); openWhatsApp(`${d.title} ${d.no}\nالعميل: ${d.client || '-'}\nالإجمالي: ${L.fmtNum(t.total)} جنيه`); } }, '💬 ملخص واتساب')]));
        } catch (e) { errorBox(preview, 'مقدرتش أعمل المستند', 'جرّب تاني بعد ما تقلل عدد البنود أو طول النصوص.'); }
      } }, isQ ? 'اعمل عرض السعر' : 'اعمل الفاتورة'), preview);
  };
}
const profile = function (root) {
  const P = getProfile(); let logo = P.logo;
  const name = el('input', { placeholder: 'اسم النشاط / الشركة', value: P.name, 'aria-label': 'اسم النشاط' }), info = el('textarea', { placeholder: 'هاتف، عنوان، رقم ضريبي (سطر لكل بند)', rows: 3, 'aria-label': 'بيانات التواصل' }, P.info);
  const field = (lbl, input) => el('label', { class: 'fld' }, el('small', { class: 'muted' }, lbl), input);
  const vat = el('input', { placeholder: 'الضريبة الافتراضية %', inputmode: 'decimal', value: P.vat, 'aria-label': 'الضريبة' }), val = el('input', { placeholder: 'صلاحية العروض (أيام)', inputmode: 'numeric', value: P.validity, 'aria-label': 'صلاحية العرض' });
  const iN = el('input', { placeholder: 'رقم الفاتورة الجاية', inputmode: 'numeric', value: String(P.inv), 'aria-label': 'رقم الفاتورة الجاية' }), qN = el('input', { placeholder: 'رقم عرض السعر الجاي', inputmode: 'numeric', value: String(P.qt), 'aria-label': 'رقم عرض السعر الجاي' });
  const prev = el('div', { class: 'logoprev' });
  const showLogo = () => prev.replaceChildren(logo ? el('img', { src: logo, alt: 'الشعار' }) : el('span', { class: 'muted' }, 'مفيش شعار'), logo ? el('button', { class: 'btn', onclick: () => { logo = ''; showLogo(); } }, 'شيل الشعار') : '');
  showLogo();
  root.append(el('p', { class: 'muted' }, 'بتتحفظ على جهازك فقط وبتظهر تلقائي في الفواتير وعروض الأسعار.'), name, info,
    el('b', {}, 'الشعار'), prev, el('button', { class: 'btn', onclick: () => pickFile('image/*', async f => { try { logo = await resizeLogo(f); showLogo(); } catch { toast('الصورة دي مش مدعومة'); } }, { maxMB: 10 }) }, '🖼️ اختار شعار'),
    el('div', { class: 'row' }, field('الضريبة الافتراضية %', vat), field('صلاحية العروض (أيام)', val)), el('div', { class: 'row' }, field('رقم الفاتورة الجاية', iN), field('رقم عرض السعر الجاي', qN)),
    el('button', { class: 'btn primary wide', onclick: () => { if (!name.value.trim()) return toast('اكتب اسم النشاط'); store.set(PROFILE_KEY, { name: name.value.trim(), info: info.value.trim(), logo, vat: vat.value || '0', validity: val.value || '15', inv: Math.max(1, +iN.value || 1), qt: Math.max(1, +qN.value || 1) }); toast('اتحفظت ✓'); } }, 'حفظ'));
};

async function drawDoc(d) {
  const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const W = 1240, H = 1754, M_ = 80, pages = [];
  const t = M.invoiceTotals(d.items, { vatPct: d.vat, discountPct: d.disc });
  const fmt = n => L.fmtNum(n, 2);
  const newPage = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.direction = 'rtl'; x.textAlign = 'right'; x.textBaseline = 'alphabetic'; pages.push(c); return x; };
  const FONT = 'system-ui, "Noto Naskh Arabic", "Noto Sans Arabic", Arial, sans-serif';
  let x = newPage(), y = 0;
  x.fillStyle = '#0f766e'; x.fillRect(0, 0, W, 170);
  x.fillStyle = '#fff'; x.font = `bold 64px ${FONT}`; x.fillText(d.title, W - M_, 92);
  x.font = `28px ${FONT}`; x.fillText((d.no ? '#' + d.no + '   ' : '') + d.date, W - M_, 148);
  if (d.logo) { try { const im = await loadImg(d.logo); const s = 120, k = Math.min(s / im.width, s / im.height); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(M_, 25, s, s, 18); x.fill(); x.drawImage(im, M_ + (s - im.width * k) / 2, 25 + (s - im.height * k) / 2, im.width * k, im.height * k); } catch (e) {} }
  y = 240; x.fillStyle = '#111'; x.font = `bold 36px ${FONT}`; x.fillText(d.seller || ' ', W - M_, y); y += 44;
  x.fillStyle = '#555'; x.font = `28px ${FONT}`; for (const l of (d.sellerInfo || '').split(/\n|\|/).filter(Boolean)) { x.fillText(l.trim(), W - M_, y); y += 38; }
  y += 14; x.fillStyle = '#0f766e'; x.font = `bold 28px ${FONT}`; x.fillText('العميل', W - M_, y); y += 42; x.fillStyle = '#111'; x.font = `34px ${FONT}`; x.fillText(d.client || '—', W - M_, y); y += 70;
  if (d.meta && d.meta.length) { x.fillStyle = '#555'; x.font = `26px ${FONT}`; x.textAlign = 'left'; d.meta.forEach((m, i) => x.fillText(m, M_, y - 100 + i * 36)); x.textAlign = 'right'; }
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

export const screens = { invoice: docScreen('invoice'), quote: docScreen('quote'), profile };

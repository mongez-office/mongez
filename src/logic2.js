import { normDigits } from './logic.js';

// ---------- units ----------
export const UNITS = {
  length: { name: 'طول', base: 'm', u: { m: ['متر', 1], km: ['كيلومتر', 1000], cm: ['سنتيمتر', 0.01], mm: ['ملّيمتر', 0.001], in: ['بوصة', 0.0254], ft: ['قدم', 0.3048], yd: ['ياردة', 0.9144], mi: ['ميل', 1609.344] } },
  weight: { name: 'وزن', base: 'kg', u: { kg: ['كيلوجرام', 1], g: ['جرام', 0.001], ton: ['طن', 1000], lb: ['رطل إنجليزي (باوند)', 0.45359237], oz: ['أونصة', 0.028349523125] } },
  area: { name: 'مساحة', base: 'm2', u: { m2: ['متر مربع', 1], km2: ['كم²', 1e6], ha: ['هكتار', 10000], feddan: ['فدان', 4200.833], qirat: ['قيراط', 4200.833 / 24], sahm: ['سهم', 4200.833 / 576], ft2: ['قدم مربع', 0.09290304] } },
  volume: { name: 'حجم', base: 'l', u: { l: ['لتر', 1], ml: ['مللي', 0.001], m3: ['متر مكعب', 1000], gal: ['جالون أمريكي', 3.785411784], cup: ['كوب (240 مل)', 0.24] } },
  data: { name: 'بيانات', base: 'B', u: { B: ['بايت', 1], KB: ['كيلوبايت', 1024], MB: ['ميجابايت', 1048576], GB: ['جيجابايت', 1073741824], TB: ['تيرابايت', 1099511627776] } },
  temp: { name: 'حرارة', base: 'C', u: { C: ['مئوية', 1], F: ['فهرنهايت', 1], K: ['كلفن', 1] } },
};
export function convertUnit(cat, v, from, to) {
  const c = UNITS[cat]; if (!c || !c.u[from] || !c.u[to] || !isFinite(v)) return NaN;
  if (cat === 'temp') { const C = from === 'C' ? v : from === 'F' ? (v - 32) * 5 / 9 : v - 273.15; return to === 'C' ? C : to === 'F' ? C * 9 / 5 + 32 : C + 273.15; }
  return v * c.u[from][1] / c.u[to][1];
}
export function currencyConvert(amount, rate) { return amount * rate; }

// ---------- text diff (word level LCS) ----------
export function diffText(a, b, mode = 'word') {
  const tok = t => mode === 'line' ? t.replace(/\r/g, '').split('\n') : t.split(/(\s+)/).filter(x => x !== '');
  const A = tok(a), B = tok(b), n = A.length, m = B.length;
  if (n * m > 4e6) return { ok: false, parts: [], added: 0, removed: 0 };
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const parts = []; let i = 0, j = 0, added = 0, removed = 0;
  const push = (t, v) => { const l = parts[parts.length - 1]; if (l && l.t === t) l.v += v; else parts.push({ t, v }); };
  const sep = mode === 'line' ? '\n' : '';
  while (i < n && j < m) {
    if (A[i] === B[j]) { push('=', A[i] + sep); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { push('-', A[i] + sep); if (A[i].trim()) removed++; i++; }
    else { push('+', B[j] + sep); if (B[j].trim()) added++; j++; }
  }
  while (i < n) { push('-', A[i] + sep); if (A[i].trim()) removed++; i++; }
  while (j < m) { push('+', B[j] + sep); if (B[j].trim()) added++; j++; }
  return { ok: true, parts, added, removed };
}

// ---------- English number words ----------
const EO = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const ET = 'x x twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
export function intToEnglish(n) {
  if (n < 20) return EO[n];
  if (n < 100) return ET[Math.floor(n / 10)] + (n % 10 ? '-' + EO[n % 10] : '');
  if (n < 1000) return EO[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' and ' + intToEnglish(n % 100) : '');
  for (const [v, w] of [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']]) if (n >= v) { const r = n % v; return intToEnglish(Math.floor(n / v)) + ' ' + w + (r ? (r < 100 ? ' and ' : ' ') + intToEnglish(r) : ''); }
}
export function tafqeetEnglish(value, cur = 'EGP') {
  const s = normDigits(String(value)).replace(/[,\s]/g, '');
  if (!/^\d+(\.\d+)?$/.test(s)) return { ok: false, text: '' };
  const [ip, fp = ''] = s.split('.'); const whole0 = Number(ip); if (whole0 >= 1e12) return { ok: false, text: '' };
  let frac = Math.round(Number('0.' + fp) * 100), whole = whole0; if (frac === 100) { whole++; frac = 0; }
  const C = { EGP: ['Egyptian pound', 'Egyptian pounds', 'piastre', 'piastres'], USD: ['US dollar', 'US dollars', 'cent', 'cents'], SAR: ['Saudi riyal', 'Saudi riyals', 'halala', 'halalas'], EUR: ['euro', 'euros', 'cent', 'cents'] }[cur] || ['', '', '', ''];
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  let t = intToEnglish(whole) + ' ' + (whole === 1 ? C[0] : C[1]);
  if (frac) t += ' and ' + intToEnglish(frac) + ' ' + (frac === 1 ? C[2] : C[3]);
  return { ok: true, text: cap(t.trim()) + ' only' };
}

// ---------- finance ----------
export function installment(principal, annualRate, months, kind = 'reducing') {
  if (!(principal > 0) || !(months > 0) || annualRate < 0) return null;
  const r = annualRate / 100 / 12;
  if (kind === 'flat') { const interest = principal * annualRate / 100 * months / 12; const total = principal + interest; return { monthly: total / months, total, interest }; }
  const monthly = r === 0 ? principal / months : principal * r / (1 - Math.pow(1 + r, -months));
  return { monthly, total: monthly * months, interest: monthly * months - principal };
}
export function pctChange(a, b) { return a === 0 ? NaN : (b - a) / Math.abs(a) * 100; }
export function invoiceTotals(items, o = {}) {
  const lines = items.map(it => { const q = +it.qty || 0, p = +it.price || 0; return { ...it, total: Math.round(q * p * 100) / 100 }; });
  const sub = lines.reduce((a, l) => a + l.total, 0);
  const disc = o.discountPct ? sub * o.discountPct / 100 : (+o.discount || 0);
  const taxable = Math.max(0, sub - disc), vat = taxable * (o.vatPct || 0) / 100;
  const R = x => Math.round(x * 100) / 100;
  return { lines, sub: R(sub), disc: R(disc), vat: R(vat), total: R(taxable + vat) };
}

// ---------- Excel formula helper ----------
export const FORMULAS = [
  ['مجموع', 'جمع أرقام عمود', '=SUM(B2:B100)', 'SUM', 'جمع مجموع إجمالي'],
  ['مجموع بشرط', 'جمع المبالغ لو العمود الأول = قيمة', '=SUMIF(A:A,"أحمد",B:B)', 'SUMIF', 'جمع بشرط لو اسم عميل'],
  ['مجموع بعدة شروط', 'جمع بأكتر من شرط', '=SUMIFS(C:C,A:A,"أحمد",B:B,">100")', 'SUMIFS', 'شروط متعددة'],
  ['عدد الخانات المليانة', 'عدّ الخانات اللي فيها قيم', '=COUNTA(A2:A100)', 'COUNTA', 'عد عدد'],
  ['عدّ بشرط', 'عدّ كام مرة ظهرت قيمة', '=COUNTIF(A:A,"القاهرة")', 'COUNTIF', 'تكرار كام مرة'],
  ['متوسط', 'متوسط عمود', '=AVERAGE(B2:B100)', 'AVERAGE', 'معدل متوسط'],
  ['بحث عن قيمة (VLOOKUP)', 'هات سعر/بيان من جدول تاني بالكود', '=VLOOKUP(A2,Sheet2!A:C,3,FALSE)', 'VLOOKUP', 'بحث جلب ربط جدولين'],
  ['بحث حديث (XLOOKUP)', 'بديل VLOOKUP أسهل (Excel 2021+)', '=XLOOKUP(A2,Sheet2!A:A,Sheet2!C:C,"غير موجود")', 'XLOOKUP', 'بحث جلب'],
  ['لو (IF)', 'نتيجة حسب شرط', '=IF(B2>=50,"ناجح","راسب")', 'IF', 'شرط لو'],
  ['لو بعدة شروط', 'أكتر من حالة', '=IFS(B2>=90,"ممتاز",B2>=75,"جيد",TRUE,"مقبول")', 'IFS', 'شروط متعددة تقدير'],
  ['تجاهل الأخطاء', 'اعرض قيمة بديلة لو في خطأ', '=IFERROR(A2/B2,0)', 'IFERROR', 'خطأ DIV'],
  ['دمج نصوص', 'دمج الاسم الأول والأخير', '=A2&" "&B2', '&', 'دمج ضم نص'],
  ['دمج نصوص بفاصل', 'دمج عدة خانات بفاصل', '=TEXTJOIN("، ",TRUE,A2:A10)', 'TEXTJOIN', 'دمج ضم'],
  ['أخذ جزء من نص', 'أول/آخر/وسط حروف', '=LEFT(A2,3)  أو  =RIGHT(A2,4)  أو  =MID(A2,2,5)', 'LEFT', 'قص جزء نص'],
  ['شيل المسافات الزيادة', 'تنظيف مسافات', '=TRIM(A2)', 'TRIM', 'مسافات تنظيف'],
  ['حروف كبيرة/صغيرة', 'تحويل إنجليزي', '=UPPER(A2)  أو  =LOWER(A2)  أو  =PROPER(A2)', 'UPPER', 'كبير صغير'],
  ['استبدال نص', 'غيّر كلمة بكلمة', '=SUBSTITUTE(A2,"قديم","جديد")', 'SUBSTITUTE', 'استبدال تغيير'],
  ['طول النص', 'عدد الحروف', '=LEN(A2)', 'LEN', 'عدد حروف'],
  ['تاريخ النهارده', 'التاريخ الحالي', '=TODAY()', 'TODAY', 'تاريخ اليوم'],
  ['الفرق بين تاريخين', 'بالأيام أو الشهور أو السنين', '=DATEDIF(A2,B2,"D")  (استخدم "M" للشهور و"Y" للسنين)', 'DATEDIF', 'فرق مدة عمر'],
  ['إضافة شهور لتاريخ', 'تاريخ بعد N شهر', '=EDATE(A2,3)', 'EDATE', 'شهور تاريخ استحقاق'],
  ['أيام العمل', 'عدد أيام العمل بين تاريخين', '=NETWORKDAYS(A2,B2)', 'NETWORKDAYS', 'ايام عمل'],
  ['تقريب', 'تقريب لعدد خانات عشرية', '=ROUND(A2,2)', 'ROUND', 'تقريب عشري'],
  ['أكبر/أصغر قيمة', 'الحد الأعلى أو الأدنى', '=MAX(B:B)  أو  =MIN(B:B)', 'MAX', 'اكبر اصغر'],
  ['ترتيب', 'ترتيب القيمة بين الباقي', '=RANK(B2,B$2:B$100)', 'RANK', 'ترتيب'],
  ['إزالة التكرار', 'قائمة فريدة (Excel 365)', '=UNIQUE(A2:A100)', 'UNIQUE', 'تكرار فريد حذف مكرر'],
  ['ترتيب وفلترة', 'فلترة صفوف بشرط (Excel 365)', '=FILTER(A2:C100,B2:B100>100)', 'FILTER', 'فلتر تصفية'],
  ['نسبة مئوية', 'القيمة كنسبة من الإجمالي', '=B2/SUM(B$2:B$100)  (ثم نسّق الخانة كنسبة %)', '%', 'نسبة مئوية'],
  ['ضريبة القيمة المضافة 14%', 'إضافة الضريبة', '=B2*1.14', 'VAT', 'ضريبة قيمة مضافة 14'],
  ['جدول محوري', 'تلخيص بيانات بالمجموعات', 'Insert > PivotTable (إدراج > جدول محوري)', 'PIVOT', 'محوري تلخيص'],
];
export function searchFormulas(q) {
  q = normDigits(q || '').toLowerCase().trim(); if (!q) return FORMULAS;
  const terms = q.split(/\s+/);
  return FORMULAS.filter(f => { const h = (f.join(' ')).toLowerCase(); return terms.every(t => h.includes(t)); });
}

// ---------- minimal PDF from JPEG pages (A4) ----------
export function makePdf(pages) { // pages: [{jpeg:Uint8Array,w,h}]
  const enc = new TextEncoder(); const chunks = []; let len = 0; const offs = [];
  const put = x => { const b = typeof x === 'string' ? enc.encode(x) : x; chunks.push(b); len += b.length; };
  const n = pages.length; put('%PDF-1.4\n');
  const obj = (id, body, stream) => { offs[id] = len; put(`${id} 0 obj\n${body}`); if (stream) { put('\nstream\n'); put(stream); put('\nendstream'); } put('\nendobj\n'); };
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] /Count ${n} >>`);
  pages.forEach((pg, i) => {
    const pid = 3 + i * 3, cid = pid + 1, iid = pid + 2, content = enc.encode('q 595 0 0 842 0 0 cm /Im0 Do Q');
    obj(pid, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 ${iid} 0 R >> >> /Contents ${cid} 0 R >>`);
    obj(cid, `<< /Length ${content.length} >>`, content);
    obj(iid, `<< /Type /XObject /Subtype /Image /Width ${pg.w} /Height ${pg.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.jpeg.length} >>`, pg.jpeg);
  });
  const total = 3 + n * 3, xr = len;
  put(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for (let i = 1; i < total; i++) put(String(offs[i]).padStart(10, '0') + ' 00000 n \n');
  put(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`);
  const out = new Uint8Array(len); let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; } return out;
}
export function toB64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }

// ---------- advanced table cleaning ----------
const pad2 = n => String(n).padStart(2, '0');
// Egyptian convention: day/month/year. Returns YYYY-MM-DD or null.
export function normDate(v) {
  const s = normDigits(String(v ?? '')).trim();
  let m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})$/);
  let y, mo, d;
  if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if ((m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2}|\d{4})$/))) { d = +m[1]; mo = +m[2]; y = +m[3]; if (y < 100) y += y < 70 ? 2000 : 1900; }
  else return null;
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1900 || y > 2100) return null;
  const dt = new Date(Date.UTC(y, mo - 1, d)); if (dt.getUTCMonth() !== mo - 1) return null;
  return `${y}-${pad2(mo)}-${pad2(d)}`;
}
// "١٬٢٣٤٫٥ ج.م" / "1,234.50" / "EGP 1 234" -> "1234.5". Returns null if it is not a clean number-with-decoration.
export function normNumberCell(v) {
  let s = normDigits(String(v ?? '')).replace(/[٬،]/g, ',').replace(/٫/g, '.').trim();
  const m = s.match(/^(?:[A-Za-z$€£]{0,4}\s?|ج\.?م\.?\s?)(-?[\d][\d,\s]*(?:\.\d+)?)\s*(?:ج\.?م\.?|جنيه|EGP|LE|L\.E|%|[A-Za-z$€£]{0,4})?$/);
  if (!m) return null;
  const n = m[1].replace(/[,\s]/g, ''); if (!/^-?\d+(\.\d+)?$/.test(n)) return null;
  return String(parseFloat(n));
}
export function findDuplicates(rows, header = true) {
  const map = new Map();
  rows.forEach((r, i) => { if (i === 0 && header) return; const k = r.map(c => String(c).trim().toLowerCase()).join('\u0001'); if (!r.some(c => String(c).trim() !== '')) return; (map.get(k) || map.set(k, []).get(k)).push(i); });
  return [...map.values()].filter(g => g.length > 1);
}
export function removeDuplicates(rows, header = true) {
  const groups = findDuplicates(rows, header), drop = new Set(); groups.forEach(g => g.slice(1).forEach(i => drop.add(i)));
  return { rows: rows.filter((_, i) => !drop.has(i)), removed: drop.size };
}
export function advancedClean(rows, o = {}) {
  const st = { dates: 0, numbers: 0, phones: 0, trimmed: 0, emptyRows: 0 };
  const before = rows.length;
  let out = rows.map(r => r.map(c => {
    let v = c == null ? '' : String(c); const t = v.replace(/[\u200f\u200e\u00a0\u200b]/g, ' ').replace(/\s+/g, ' ').trim(); if (t !== v) st.trimmed++; v = t;
    if (o.digits) v = normDigits(v);
    if (o.dates) { const d = normDate(v); if (d && d !== v) { v = d; st.dates++; } }
    if (o.phones) { const p = o.phoneFn ? o.phoneFn(v) : v; if (p !== v && /^\+?\d{8,15}$/.test(p)) { v = p; st.phones++; } }
    if (o.numbers && !/^\+?0\d{9,}$/.test(v)) { const n = normNumberCell(v); if (n !== null && n !== v && !(/^\d{4}-\d{2}-\d{2}$/.test(v))) { v = n; st.numbers++; } }
    return v;
  }));
  const w = Math.max(0, ...out.map(r => r.length)); out = out.map(r => { while (r.length < w) r.push(''); return r; });
  out = out.filter(r => r.some(c => c !== '')); st.emptyRows = before - out.length;
  const keep = out[0] ? out[0].map((_, j) => out.some(r => r[j] !== '')) : [];
  out = out.map(r => r.filter((_, j) => keep[j]));
  return { rows: out, stats: st, dupGroups: findDuplicates(out) };
}

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
export const normDigits = s => s.replace(/[٠-٩]/g, d => AR_DIGITS.indexOf(d)).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776);

export function parseTable(text) {
  const lines = text.replace(/\r/g, '').split('\n').filter(l => l.trim() !== '');
  if (!lines.length) return [];
  const count = (c) => lines.slice(0, 20).reduce((a, l) => a + (l.split(c).length - 1), 0);
  const delims = ['\t', ',', ';', '|', '،'];
  let best = delims.map(d => [d, count(d)]).sort((a, b) => b[1] - a[1])[0];
  if (best[1] === 0) return lines.map(l => l.trim().split(/\s{2,}/));
  return lines.map(l => parseLine(l, best[0]));
}
function parseLine(l, d) {
  if (d !== ',' && d !== ';') return l.split(d);
  const out = []; let cur = '', q = false;
  for (let i = 0; i < l.length; i++) {
    const c = l[i];
    if (c === '"') { if (q && l[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
    else if (c === d && !q) { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur); return out;
}

export function cleanTable(rows, o = {}) {
  const stats = { removedEmpty: 0, removedDup: 0, trimmed: 0 };
  let out = rows.map(r => r.map(c => {
    let v = c == null ? '' : String(c);
    const t = v.replace(/[\u200f\u200e\u00a0]/g, ' ').replace(/\s+/g, ' ').trim();
    if (t !== v) stats.trimmed++;
    v = o.digits ? normDigits(t) : t;
    return v;
  }));
  const width = Math.max(0, ...out.map(r => r.length));
  out = out.map(r => { while (r.length < width) r.push(''); return r; });
  const before = out.length;
  out = out.filter(r => r.some(c => c !== ''));
  stats.removedEmpty = before - out.length;
  if (o.dedupe !== false) {
    const seen = new Set(); const b2 = out.length;
    out = out.filter((r, i) => { if (i === 0 && o.header !== false) return true; const k = r.join('\u0001').toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
    stats.removedDup = b2 - out.length;
  }
  // drop fully empty columns
  const keep = out[0] ? out[0].map((_, j) => out.some((r, i) => r[j] !== '' && (i > 0 || true))) : [];
  out = out.map(r => r.filter((_, j) => keep[j]));
  return { rows: out, stats };
}

const STOP = new Set('في من على الى إلى عن مع هذا هذه ذلك التي الذي التى ان أن إن كان كانت يكون هو هي هم ما لا لم لن قد كل بعد قبل او أو ثم حتى عند كما لكن أي اي بين the a an of to and in is are was were for on with that this it as by be at or from'.split(' '));
export function splitSentences(t) {
  return t.replace(/\r/g, '').split(/(?<=[.!؟?!۔])\s+|\n+/).map(s => s.trim()).filter(s => s.length > 15);
}
const stem = w => w.replace(/^(وال|بال|كال|فال|لل|ال)/, '').replace(/(ات|ون|ين|ها|هم|ية|ة|ه)$/, '') || w;
export function summarize(text, n = 5) {
  const sents = splitSentences(text);
  if (sents.length <= n) return sents;
  const words = s => normDigits(s).toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(w => w.length > 2 && !STOP.has(w)).map(stem);
  const W = sents.map(words);
  const df = {}; W.forEach(ws => new Set(ws).forEach(w => df[w] = (df[w] || 0) + 1));
  const tf = {}; W.forEach(ws => ws.forEach(w => tf[w] = (tf[w] || 0) + 1));
  const N = sents.length;
  const wt = w => tf[w] * (1 + Math.log(N / df[w]) * 0.5);
  const base = sents.map((s, i) => {
    const w = W[i]; if (w.length < 3) return 0;
    let sc = new Set(w).size ? [...new Set(w)].reduce((a, x) => a + wt(x), 0) / Math.sqrt(w.length) : 0;
    if (i === 0) sc *= 1.35; else if (i < 3) sc *= 1.15; else if (i === N - 1) sc *= 1.05;
    if (/\d/.test(s)) sc *= 1.08;
    if (/(الخلاصة|باختصار|نستنتج|أهم|خلاصة|in conclusion|summary)/i.test(s)) sc *= 1.2;
    if (s.length > 300) sc *= 0.7; if (s.length < 30) sc *= 0.8;
    return sc;
  });
  const chosen = [], sim = (a, b) => { const A = new Set(W[a]), B = new Set(W[b]); let c = 0; A.forEach(x => B.has(x) && c++); return c / (Math.min(A.size, B.size) || 1); };
  while (chosen.length < n) {
    let best = -1, bs = -1;
    for (let i = 0; i < N; i++) { if (chosen.includes(i)) continue; const red = chosen.length ? Math.max(...chosen.map(c => sim(i, c))) : 0; const sc = base[i] * (1 - 0.8 * Math.max(0, red - 0.45)); if (sc > bs) { bs = sc; best = i; } }
    if (best < 0) break; chosen.push(best);
  }
  return chosen.sort((a, b) => a - b).map(i => sents[i]);
}

export function structure(text) {
  const t = normDigits(text.replace(/\r/g, ''));
  const blocks = t.split(/\n\s*\n/).map(b => b.trim()).filter(Boolean);
  const kvRe = /^\s*([^:：\-–=]{1,30})\s*[:：=]\s*(.+)$/;
  const isKV = blocks.length && blocks.every(b => b.split('\n').filter(l => kvRe.test(l)).length >= Math.min(2, b.split('\n').length));
  if (isKV) {
    const keys = [];
    const recs = blocks.map(b => { const o = {}; b.split('\n').forEach(l => { const m = l.match(kvRe); if (m) { const k = m[1].trim(); if (!keys.includes(k)) keys.push(k); o[k] = m[2].trim(); } }); return o; });
    return { rows: [keys, ...recs.map(r => keys.map(k => r[k] || ''))], mode: 'حقول' };
  }
  const lines = t.split('\n').map(l => l.trim()).filter(Boolean);
  const rows = [['النص', 'الاسم/الوصف', 'هاتف', 'إيميل', 'مبلغ', 'تاريخ']];
  for (const l of lines) {
    const phoneRaw = (l.match(/(?:\+?20|0)?1[0-25]\d{8}|\+?\d[\d\s\-]{8,14}\d/) || [''])[0];
    const phone = normPhone(phoneRaw);
    const email = (l.match(/[\w.+-]+@[\w-]+\.[\w.-]+/) || [''])[0];
    const date = (l.match(/\b\d{1,4}[\/\-.]\d{1,2}[\/\-.]\d{1,4}\b/) || [''])[0];
    let rest = l.replace(phoneRaw, ' ').replace(email, ' ').replace(date, ' ');
    const amt = (rest.match(/(\d[\d,]*(?:\.\d+)?)\s*(جنيه|ج\.م|EGP|LE|دولار|\$|ريال|SAR|USD)?/i) || []);
    const amount = amt[2] ? amt[1] + ' ' + amt[2] : '';
    if (amount) rest = rest.replace(amt[0], ' ');
    const name = rest.replace(/[|,;،\-–:]+/g, ' ').replace(/\s+/g, ' ').trim();
    rows.push([l, name, phone, email, amount, date]);
  }
  // drop all-empty columns after the first two
  const keep = rows[0].map((_, j) => j < 2 || rows.slice(1).some(r => r[j]));
  return { rows: rows.map(r => r.filter((_, j) => keep[j])), mode: 'تلقائي' };
}

export const TEMPLATES = {
  request: { ar: 'طلب', fields: ['المستلم', 'الموضوع', 'التفاصيل', 'الموعد'] },
  followup: { ar: 'متابعة', fields: ['المستلم', 'الموضوع', 'آخر تواصل', 'الموعد'] },
  apology: { ar: 'اعتذار', fields: ['المستلم', 'السبب', 'البديل المقترح', 'الموعد'] },
  thanks: { ar: 'شكر', fields: ['المستلم', 'على ماذا', 'تفاصيل', 'الموعد'] },
  quote: { ar: 'عرض سعر', fields: ['المستلم', 'الخدمة', 'السعر', 'مدة التنفيذ'] },
  leave: { ar: 'إجازة', fields: ['المستلم', 'من تاريخ', 'إلى تاريخ', 'السبب'] },
  meeting: { ar: 'اجتماع', fields: ['المستلم', 'الموضوع', 'الموعد', 'المكان'] },
  complaint: { ar: 'شكوى', fields: ['المستلم', 'الموضوع', 'التفاصيل', 'المطلوب'] },
  payment: { ar: 'تذكير بدفعة', fields: ['المستلم', 'رقم الفاتورة', 'المبلغ', 'تاريخ الاستحقاق'] },
  delay: { ar: 'تأخير', fields: ['المستلم', 'الموضوع', 'السبب', 'الموعد الجديد'] },
  inquiry: { ar: 'استفسار', fields: ['المستلم', 'الموضوع', 'الأسئلة', 'الموعد'] },
  job: { ar: 'تقديم وظيفة', fields: ['المستلم', 'الوظيفة', 'الخبرة', 'ملاحظة'] },
  congrats: { ar: 'تهنئة', fields: ['المستلم', 'المناسبة', 'رسالة إضافية'] },
};
const EXTRA = {
  payment: (g, ar) => ar ? `أود تذكيركم بالفاتورة${g('رقم الفاتورة') ? ' رقم ' + g('رقم الفاتورة') : ''}${g('المبلغ') ? ' بمبلغ ' + g('المبلغ') : ''}${g('تاريخ الاستحقاق') ? ' والمستحقة بتاريخ ' + g('تاريخ الاستحقاق') : ''}.\nأرجو التكرم بإفادتي بموعد السداد، أو إخباري إن كان هناك ما يعطّل الدفع.` : `This is a friendly reminder about invoice${g('رقم الفاتورة') ? ' #' + g('رقم الفاتورة') : ''}${g('المبلغ') ? ' for ' + g('المبلغ') : ''}${g('تاريخ الاستحقاق') ? ', due on ' + g('تاريخ الاستحقاق') : ''}.\nPlease let me know when payment will be made, or if anything is holding it up.`,
  delay: (g, ar) => ar ? `أعتذر عن التأخير في ${g('الموضوع') || 'التسليم'}${g('السبب') ? ' بسبب ' + g('السبب') : ''}.\n${g('الموعد الجديد') ? 'الموعد الجديد المتوقع هو ' + g('الموعد الجديد') + '.' : 'سأوافيكم بموعد محدد قريباً.'}\nأشكر لكم تفهمكم.` : `I apologize for the delay with ${g('الموضوع') || 'the delivery'}${g('السبب') ? ' due to ' + g('السبب') : ''}.\n${g('الموعد الجديد') ? 'The new expected date is ' + g('الموعد الجديد') + '.' : 'I will share a firm date shortly.'}\nThank you for your understanding.`,
  inquiry: (g, ar) => ar ? `أود الاستفسار بخصوص ${g('الموضوع') || 'الموضوع'}.${g('الأسئلة') ? '\n' + g('الأسئلة') : ''}${g('الموعد') ? `\nأرجو الرد قبل ${g('الموعد')}.` : ''}\nشاكر لكم وقتكم.` : `I would like to ask about ${g('الموضوع') || 'the topic'}.${g('الأسئلة') ? '\n' + g('الأسئلة') : ''}${g('الموعد') ? `\nPlease reply by ${g('الموعد')}.` : ''}\nThank you for your time.`,
  job: (g, ar) => ar ? `يسعدني التقدم لوظيفة ${g('الوظيفة') || '...'}.${g('الخبرة') ? `\nلدي خبرة: ${g('الخبرة')}.` : ''}${g('ملاحظة') ? '\n' + g('ملاحظة') : ''}\nمرفق السيرة الذاتية، وأتشرف بإجراء مقابلة في الوقت الذي يناسبكم.` : `I am pleased to apply for the ${g('الوظيفة') || '...'} position.${g('الخبرة') ? `\nMy experience: ${g('الخبرة')}.` : ''}${g('ملاحظة') ? '\n' + g('ملاحظة') : ''}\nMy CV is attached, and I would welcome an interview at your convenience.`,
  congrats: (g, ar) => ar ? `ألف مبروك${g('المناسبة') ? ' بمناسبة ' + g('المناسبة') : ''}!${g('رسالة إضافية') ? '\n' + g('رسالة إضافية') : ''}\nمتمنياً لكم دوام التوفيق والنجاح.` : `Congratulations${g('المناسبة') ? ' on ' + g('المناسبة') : ''}!${g('رسالة إضافية') ? '\n' + g('رسالة إضافية') : ''}\nWishing you continued success.`,
};
export function draft(kind, f, tone, lang) {
  const g = (k) => (f[k] || '').trim();
  const who = g('المستلم');
  const ar = lang === 'ar';
  const formal = tone === 'formal';
  const hi = ar ? (formal ? `السيد/ة ${who || '...'} المحترم/ة،\nتحية طيبة وبعد،` : `أهلاً ${who || ''}،`) : (formal ? `Dear ${who || 'Sir/Madam'},` : `Hi ${who || ''},`);
  const bye = ar ? (formal ? 'وتفضلوا بقبول فائق الاحترام والتقدير.' : 'تحياتي،') : (formal ? 'Kind regards,' : 'Thanks,');
  let body = '';
  const D = g('التفاصيل'), S = g('الموضوع'), T = g('الموعد');
  if (kind === 'request') body = ar ? `أكتب إليكم بخصوص ${S || 'طلب'}.${D ? '\n' + D : ''}${T ? `\nأرجو إفادتي في موعد أقصاه ${T}.` : ''}\nشاكر لكم حسن تعاونكم.` : `I am writing regarding ${S || 'a request'}.${D ? '\n' + D : ''}${T ? `\nCould you please get back to me by ${T}?` : ''}\nThank you for your help.`;
  if (kind === 'followup') body = ar ? `أتابع معكم بخصوص ${S || 'الموضوع السابق'}${g('آخر تواصل') ? ` (آخر تواصل: ${g('آخر تواصل')})` : ''}.${T ? `\nهل يمكنني الحصول على رد قبل ${T}؟` : '\nأرجو إفادتي بآخر المستجدات.'}` : `I am following up on ${S || 'our previous conversation'}${g('آخر تواصل') ? ` (last contact: ${g('آخر تواصل')})` : ''}.${T ? `\nCould I have an update by ${T}?` : '\nPlease let me know the latest.'}`;
  if (kind === 'apology') body = ar ? `أعتذر بشدة عن ${g('السبب') || 'ما حدث'}.${g('البديل المقترح') ? `\nأقترح ${g('البديل المقترح')}${T ? ` في ${T}` : ''}.` : ''}\nأقدّر تفهمكم.` : `I sincerely apologize for ${g('السبب') || 'the inconvenience'}.${g('البديل المقترح') ? `\nI suggest ${g('البديل المقترح')}${T ? ` on ${T}` : ''}.` : ''}\nThank you for your understanding.`;
  if (kind === 'thanks') body = ar ? `أشكرك جزيل الشكر على ${g('على ماذا') || 'مساعدتك'}.${D ? '\n' + D : ''}\nسعدت بالتعامل معكم.` : `Thank you very much for ${g('على ماذا') || 'your help'}.${D ? '\n' + D : ''}\nIt was a pleasure working with you.`;
  if (kind === 'quote') body = ar ? `بخصوص ${g('الخدمة') || 'الخدمة المطلوبة'}، يسعدني تقديم العرض التالي:\nالسعر: ${g('السعر') || '...'}\nمدة التنفيذ: ${g('مدة التنفيذ') || '...'}\nفي انتظار موافقتكم للبدء.` : `Regarding ${g('الخدمة') || 'the requested service'}, here is my offer:\nPrice: ${g('السعر') || '...'}\nDelivery time: ${g('مدة التنفيذ') || '...'}\nI look forward to your confirmation.`;
  if (kind === 'leave') body = ar ? `أرجو التكرم بالموافقة على منحي إجازة${g('من تاريخ') ? ` من ${g('من تاريخ')}` : ''}${g('إلى تاريخ') ? ` إلى ${g('إلى تاريخ')}` : ''}${g('السبب') ? ` وذلك بسبب ${g('السبب')}` : ''}.\nوأتعهد بإنهاء أعمالي قبل الإجازة.` : `I would like to request leave${g('من تاريخ') ? ` from ${g('من تاريخ')}` : ''}${g('إلى تاريخ') ? ` to ${g('إلى تاريخ')}` : ''}${g('السبب') ? ` due to ${g('السبب')}` : ''}.\nI will complete my pending work before I go.`;
  if (kind === 'meeting') body = ar ? `أود تحديد اجتماع بخصوص ${S || 'الموضوع'}${T ? ` يوم ${T}` : ''}${g('المكان') ? ` في ${g('المكان')}` : ''}.\nأرجو تأكيد مناسبة الموعد لحضرتك.` : `I would like to schedule a meeting about ${S || 'the topic'}${T ? ` on ${T}` : ''}${g('المكان') ? ` at ${g('المكان')}` : ''}.\nPlease confirm if that works for you.`;
  if (kind === 'complaint') body = ar ? `أتقدم بشكوى بخصوص ${S || 'مشكلة'}.${D ? '\n' + D : ''}${g('المطلوب') ? `\nالمطلوب: ${g('المطلوب')}.` : ''}\nأرجو النظر في الأمر في أقرب وقت.` : `I am writing to file a complaint regarding ${S || 'an issue'}.${D ? '\n' + D : ''}${g('المطلوب') ? `\nRequested action: ${g('المطلوب')}.` : ''}\nI would appreciate your prompt attention.`;
  if (EXTRA[kind]) body = EXTRA[kind](g, ar);
  return `${hi}\n\n${body}\n\n${bye}`;
}

export function normPhone(raw) {
  const d = normDigits(String(raw || '')).replace(/[^\d+]/g, '');
  if (!d) return '';
  let m = d.match(/^(?:\+?20|0)?(1[0-25]\d{8})$/);
  return m ? '+20' + m[1] : d;
}

export function cleanArabic(text, o = {}) {
  let t = text;
  const st = { before: text.length };
  if (o.tashkeel) t = t.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '');
  if (o.tatweel) t = t.replace(/\u0640/g, '');
  if (o.alef) t = t.replace(/[\u0622\u0623\u0625]/g, '\u0627');
  if (o.yaa) t = t.replace(/\u0649/g, '\u064A');
  if (o.taa) t = t.replace(/\u0629/g, '\u0647');
  if (o.digits) t = normDigits(t);
  if (o.punct) t = t.replace(/،/g, ',').replace(/؛/g, ';').replace(/؟/g, '?');
  if (o.spaces) t = t.replace(/[\u200b\u200c\u200d\u200e\u200f\ufeff]/g, '').replace(/[ \t\u00a0]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  st.after = t.length;
  return { text: t, stats: st };
}

export function textStats(text) {
  const t = text.trim();
  const words = t ? t.split(/\s+/).length : 0;
  return { chars: text.length, words, lines: t ? t.split(/\n/).length : 0, sentences: t ? (t.match(/[.!؟?!۔]+/g) || [1]).length : 0, minutes: Math.max(words ? 1 : 0, Math.round(words / 180)) };
}

export function keywords(text, n = 8) {
  const f = {};
  normDigits(text).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(w => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w)).forEach(w => f[w] = (f[w] || 0) + 1);
  return Object.entries(f).filter(e => e[1] > 1).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n).map(e => e[0]);
}

export function dedupeLines(text, o = {}) {
  let lines = text.replace(/\r/g, '').split('\n');
  const before = lines.length;
  if (o.trim !== false) lines = lines.map(l => l.replace(/\s+/g, ' ').trim());
  if (o.empty !== false) lines = lines.filter(l => l !== '');
  const seen = new Set();
  lines = lines.filter(l => { const k = o.ci === false ? l : l.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
  if (o.sort) lines.sort((a, b) => a.localeCompare(b, 'ar'));
  return { lines, removed: before - lines.length };
}

export function sortRows(rows, col, dir = 1) {
  if (!rows.length) return rows;
  const head = rows[0], body = rows.slice(1);
  const num = v => { const n = parseFloat(normDigits(String(v)).replace(/,/g, '')); return isNaN(n) ? null : n; };
  body.sort((a, b) => { const x = num(a[col]), y = num(b[col]); if (x !== null && y !== null) return (x - y) * dir; return String(a[col] ?? '').localeCompare(String(b[col] ?? ''), 'ar') * dir; });
  return [head, ...body];
}
export function filterRows(rows, q) {
  if (!q.trim()) return rows;
  const k = normDigits(q).toLowerCase();
  return [rows[0], ...rows.slice(1).filter(r => r.some(c => normDigits(String(c)).toLowerCase().includes(k)))];
}
export function toCsv(rows) {
  return '\ufeff' + rows.map(r => r.map(c => { const v = String(c ?? ''); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\r\n');
}

// Rebuild reading order for PDF text items (pdf.js getTextContent). Handles Arabic PDFs where glyphs
// come as separate items or in visual order with presentation forms.
export function pdfItemsToText(items) {
  const PF = /[\uFB50-\uFDFF\uFE70-\uFEFF]/, AR = /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
  const its = items.filter(i => i.str !== undefined).map(i => {
    let s = i.str; const vis = PF.test(s);
    if (vis && s.length > 1) s = [...s].reverse().join('');
    return { s: s.normalize('NFKC'), x: i.transform[4], y: i.transform[5], w: i.width || 0, h: Math.abs(i.height || i.transform[3] || 10) };
  });
  const lines = [];
  its.forEach(it => {
    if (!it.s) return;
    const tol = Math.max(2, it.h * 0.45);
    let ln = lines.find(l => Math.abs(l.y - it.y) <= tol);
    if (!ln) { ln = { y: it.y, items: [] }; lines.push(ln); }
    ln.items.push(it);
  });
  lines.sort((a, b) => b.y - a.y);
  const out = lines.map(ln => {
    const rtl = ln.items.filter(i => AR.test(i.s)).length * 2 > ln.items.length;
    const its2 = ln.items.slice().sort((a, b) => rtl ? (b.x + b.w) - (a.x + a.w) : a.x - b.x);
    let str = '', prevEdge = null;
    for (const it of its2) {
      const gap = prevEdge === null ? 0 : (rtl ? prevEdge - (it.x + it.w) : it.x - prevEdge);
      if (prevEdge !== null && gap > it.h * 0.18 && !/^\s/.test(it.s) && !/\s$/.test(str)) str += ' ';
      str += it.s;
      prevEdge = rtl ? it.x : it.x + it.w;
    }
    return str.replace(/ {2,}/g, ' ').trim();
  }).filter(Boolean);
  return out.join('\n');
}

// ---------- Arabic number to words (تفقيط) ----------
const ONES = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
const TENS = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
const HUND = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];
function triple(n) {
  const parts = [];
  const h = Math.floor(n / 100), r = n % 100;
  if (h) parts.push(HUND[h]);
  if (r) {
    if (r < 20) parts.push(ONES[r]);
    else { const t = Math.floor(r / 10), o = r % 10; parts.push(o ? ONES[o] + ' و' + TENS[t] : TENS[t]); }
  }
  return parts.join(' و');
}
function scaleWords(n, one, two, few, many) {
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return triple(n) + ' ' + few;
  const w = triple(n);
  return w + ' ' + many;
}
export function intToArabicWords(n) {
  n = Math.floor(Math.abs(n));
  if (n === 0) return 'صفر';
  if (n >= 1e12) return String(n);
  const parts = [];
  const b = Math.floor(n / 1e9), m = Math.floor((n % 1e9) / 1e6), t = Math.floor((n % 1e6) / 1e3), r = n % 1e3;
  if (b) parts.push(scaleWords(b, 'مليار', 'ملياران', 'مليارات', 'ملياراً'));
  if (m) parts.push(scaleWords(m, 'مليون', 'مليونان', 'ملايين', 'مليوناً'));
  if (t) parts.push(scaleWords(t, 'ألف', 'ألفان', 'آلاف', t % 100 === 0 && t > 100 ? 'ألف' : (t === 100 ? 'ألف' : 'ألفاً')));
  if (r) parts.push(triple(r));
  return parts.join(' و');
}
const ACC = { 'جنيه مصري': 'جنيهاً مصرياً', 'دولار أمريكي': 'دولاراً أمريكياً', 'ريال سعودي': 'ريالاً سعودياً', 'قرشاً': 'قرشاً', 'سنتاً': 'سنتاً', 'هللة': 'هللة', 'قروش': 'قروش' };
function unitNoun(n, one, two, few, many) { if (n === 1) return one; if (n === 2) return two; if (n >= 3 && n <= 10) return few; return many; }
export function tafqeet(value, opts = {}) {
  const s = normDigits(String(value)).replace(/[,\s٬]/g, '').replace('٫', '.');
  if (!/^\d+(\.\d+)?$/.test(s)) return { ok: false, text: '' };
  const [ip, fp = ''] = s.split('.');
  const intPart = Number(ip);
  if (intPart >= 1e12) return { ok: false, text: '' };
  const cur = opts.currency || 'EGP';
  let frac = Math.round(Number(('0.' + fp)) * 100);
  let whole = intPart; if (frac === 100) { whole += 1; frac = 0; }
  if (cur === 'none') {
    let t = intToArabicWords(whole); if (fp && Number(fp)) t += ' فاصلة ' + [...fp].map(d => d === '0' ? 'صفر' : ONES[+d]).join(' ');
    return { ok: true, text: t };
  }
  const C = { EGP: ['جنيه واحد', 'جنيهان', 'جنيهات', 'جنيه مصري', 'قرش واحد', 'قرشان', 'قروش', 'قرشاً'], USD: ['دولار واحد', 'دولاران', 'دولارات', 'دولار أمريكي', 'سنت واحد', 'سنتان', 'سنتات', 'سنتاً'], SAR: ['ريال واحد', 'ريالان', 'ريالات', 'ريال سعودي', 'هللة واحدة', 'هللتان', 'هللات', 'هللة'] }[cur];
  const word = (n, k) => n === 1 ? C[k === 0 ? 0 : 4] : n === 2 ? C[k === 0 ? 1 : 5] : (() => { let w = intToArabicWords(n); if (n <= 10) return w + ' ' + C[k === 0 ? 2 : 6]; if (n % 100 >= 11) return w + ' ' + ACC[C[k === 0 ? 3 : 7]]; return w.replace(/(مائتان|ألفان|مليونان)$/, m => m.slice(0, -2) + 'ا') + ' ' + C[k === 0 ? 3 : 7]; })();
  let out = whole === 0 && frac ? '' : (whole === 1 || whole === 2 ? C[whole - 1] : word(whole, 0));
  if (whole === 0 && !frac) out = 'صفر ' + C[3];
  if (frac) out += (out ? ' و' : '') + (frac === 1 || frac === 2 ? C[4 + frac - 1] : word(frac, 1));
  return { ok: true, text: (opts.wrap === false ? '' : 'فقط ') + out + (opts.wrap === false ? '' : ' لا غير') };
}

// ---------- calculators ----------
export function parseNum(v) { const n = parseFloat(normDigits(String(v)).replace(/[,\s٬]/g, '').replace('٫', '.')); return isNaN(n) ? NaN : n; }
export function vatCalc(amount, rate, mode) { // mode 'add' (amount excludes tax) | 'extract' (amount includes tax)
  const r = rate / 100;
  const R = x => Math.round(x * 100) / 100;
  if (mode === 'add') { const tax = amount * r; return { net: R(amount), tax: R(tax), total: R(amount + tax) }; }
  const net = amount / (1 + r); return { net: R(net), tax: R(amount - net), total: R(amount) };
}
export function numStats(text) {
  const nums = (normDigits(text).match(/-?\d[\d,]*\.?\d*/g) || []).map(x => parseFloat(x.replace(/,/g, ''))).filter(x => !isNaN(x));
  if (!nums.length) return null;
  const sorted = nums.slice().sort((a, b) => a - b), sum = nums.reduce((a, b) => a + b, 0);
  const mid = Math.floor(sorted.length / 2), median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return { count: nums.length, sum, avg: sum / nums.length, min: sorted[0], max: sorted[sorted.length - 1], median };
}
export function compareLists(a, b) {
  const norm = t => [...new Set(t.replace(/\r/g, '').split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean))];
  const A = norm(a), B = norm(b); const sb = new Set(B.map(x => x.toLowerCase())), sa = new Set(A.map(x => x.toLowerCase()));
  return { both: A.filter(x => sb.has(x.toLowerCase())), onlyA: A.filter(x => !sb.has(x.toLowerCase())), onlyB: B.filter(x => !sa.has(x.toLowerCase())) };
}
export function fmtNum(n, d = 2) { return Number(n).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: d }); }
export function dateDiff(d1, d2) {
  const a = new Date(d1 + 'T00:00:00Z'), b = new Date(d2 + 'T00:00:00Z');
  if (isNaN(a) || isNaN(b)) return null;
  const days = Math.round((b - a) / 864e5); let y = b.getUTCFullYear() - a.getUTCFullYear(), m = b.getUTCMonth() - a.getUTCMonth(), dd = b.getUTCDate() - a.getUTCDate();
  if (dd < 0) { m--; dd += new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), 0)).getUTCDate(); }
  if (m < 0) { y--; m += 12; }
  return { days, weeks: Math.floor(Math.abs(days) / 7), y, m, d: dd };
}
export function addDays(d, n) { const a = new Date(d + 'T00:00:00Z'); if (isNaN(a)) return null; a.setUTCDate(a.getUTCDate() + n); return a.toISOString().slice(0, 10); }

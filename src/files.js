import * as XLSX from 'xlsx';
import * as pdfjs from 'pdfjs-dist/build/pdf.js';
import * as L from './logic.js';
import { el, toast, sleep, loading, errorBox } from './ui/core.js';
import { LIMITS } from './config.js';

pdfjs.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js';

// Opens the system file picker and enforces the size limit before anything is read.
export function pickFile(accept, cb, { maxMB = LIMITS.fileMB } = {}) {
  const i = el('input', { type: 'file', accept });
  i.onchange = () => {
    const f = i.files[0]; if (!f) return;
    if (f.size > maxMB * 1048576) return toast(`الملف كبير (${(f.size / 1048576).toFixed(1)} ميجا). الحد الأقصى ${maxMB} ميجا عشان التطبيق ما يهنجش.`, 4000);
    if (f.size === 0) return toast('الملف فاضي');
    cb(f);
  };
  i.click();
}

// Reads PDF text page by page. Returns { text, pages, read, truncated, scanned }.
export async function readPdf(file, onProgress) {
  const buf = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: buf }).promise;
  const n = Math.min(doc.numPages, LIMITS.pdfPages);
  let out = '';
  for (let p = 1; p <= n; p++) {
    const pg = await doc.getPage(p); const c = await pg.getTextContent();
    out += L.pdfItemsToText(c.items) + '\n';
    if (onProgress) onProgress(p / n * 100, `صفحة ${p} من ${n}`);
    if (p % 3 === 0) await sleep(0);
  }
  const clean = out.replace(/\s+/g, '');
  return { text: out, pages: doc.numPages, read: n, truncated: doc.numPages > n, scanned: clean.length < 20 * Math.min(n, 3), doc };
}
export const SCANNED_HINT = 'الملف ده شكله ممسوح ضوئياً (صور مش نص). استخدم أداة «قراءة النص من الصور» وهي بتقرا صفحاته بالـOCR على جهازك.';

// Excel/CSV: returns workbook so the caller can offer a sheet picker.
export async function readWorkbook(file) {
  await sleep(30);
  const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true, dense: true });
  return wb;
}
export function sheetRows(wb, name) {
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '', raw: false, dateNF: 'yyyy-mm-dd' });
  return rows.length > LIMITS.tableRows ? { rows: rows.slice(0, LIMITS.tableRows), truncated: rows.length } : { rows };
}
// Shows a sheet picker (when the workbook has several sheets) then calls cb(rows, sheetName).
export function sheetPicker(host, wb, cb) {
  const names = wb.SheetNames;
  if (names.length === 1) return cb(names[0]);
  const info = (n) => { const ref = wb.Sheets[n]['!ref']; if (!ref) return 'فاضية'; const r = XLSX.utils.decode_range(ref); return `${r.e.r - r.s.r + 1} صف × ${r.e.c - r.s.c + 1} عمود`; };
  host.replaceChildren(el('div', { class: 'sheetpick' }, el('b', {}, `الملف فيه ${names.length} أوراق. اختار الورقة:`),
    names.map(n => el('button', { class: 'btn wide', onclick: () => cb(n) }, `${n}  ·  ${info(n)}`))));
}

// ---------- OCR (fully offline: engine + Arabic/English models ship inside the app) ----------
let tessReady = null;
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('ocr-assets')); document.head.append(s); }); }
const abs = p => new URL(p, document.baseURI).href;
let worker = null, workerLangs = '';
export async function getOcrWorker(langs, onStatus) {
  if (!window.Tesseract) { onStatus && onStatus(2, 'تحميل محرك القراءة...'); await loadScript(abs('ocr/tesseract.min.js')); }
  if (worker && workerLangs === langs) return worker;
  if (worker) { await worker.terminate(); worker = null; }
  workerLangs = langs;
  worker = await window.Tesseract.createWorker(langs.split('+'), 1, {
    workerPath: abs('ocr/worker.min.js'), corePath: abs('ocr/tesseract-core-lstm.wasm.js'), langPath: abs('ocr/lang'), gzip: true, cacheMethod: 'none',
    logger: m => { if (onStatus && m.status) onStatus(Math.round((m.progress || 0) * 100), m.status === 'recognizing text' ? 'جاري القراءة...' : 'تجهيز النماذج...'); },
  });
  return worker;
}
// Down-scale and boost contrast so phone photos read better and use less memory.
export async function prepImage(blob, maxSide = 2200) {
  const bmp = await createImageBitmap(blob);
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
  const img = x.getImageData(0, 0, c.width, c.height), d = img.data; let lo = 255, hi = 0;
  for (let i = 0; i < d.length; i += 4) { const g = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) | 0; d[i] = d[i + 1] = d[i + 2] = g; if (g < lo) lo = g; if (g > hi) hi = g; }
  const span = Math.max(1, hi - lo); for (let i = 0; i < d.length; i += 4) { const v = Math.max(0, Math.min(255, ((d[i] - lo) / span) * 255)); d[i] = d[i + 1] = d[i + 2] = v; }
  x.putImageData(img, 0, 0); bmp.close && bmp.close();
  return c;
}
export async function ocrImageFile(file, langs, onStatus) {
  const c = await prepImage(file); const w = await getOcrWorker(langs, onStatus);
  const r = await w.recognize(c); return { text: r.data.text, confidence: Math.round(r.data.confidence) };
}
export async function ocrPdfFile(file, langs, onStatus, maxPages = LIMITS.ocrPdfPages) {
  const buf = await file.arrayBuffer(); const doc = await pdfjs.getDocument({ data: buf }).promise; const n = Math.min(doc.numPages, maxPages);
  const w = await getOcrWorker(langs, onStatus); let text = '', conf = 0;
  for (let p = 1; p <= n; p++) {
    const pg = await doc.getPage(p); const vp = pg.getViewport({ scale: 2 }); const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
    await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    const g = await prepImage(await new Promise(r => c.toBlob(r, 'image/png')));
    onStatus && onStatus((p - 1) / n * 100, `صفحة ${p} من ${n}`);
    const r = await w.recognize(g); text += r.data.text + '\n'; conf += r.data.confidence;
  }
  return { text, confidence: Math.round(conf / n), pages: doc.numPages, read: n };
}

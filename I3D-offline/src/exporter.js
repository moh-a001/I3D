/**
 * I3D – التصدير: Excel / PDF / نسخة احتياطية JSON + حفظ ومشاركة الملفات على الجهاز.
 *
 * لماذا نرسم الـ PDF عبر html2canvas؟
 * المتصفح (WebView) يعرف تشكيل الحروف العربية وربطها واتجاه الكتابة تلقائياً، بينما مكتبات PDF
 * المباشرة تحتاج خطوطاً مدمجة ومعالجة يدوية للعربية. لذلك نرسم كل صفحة كعنصر HTML ثم نحوّلها لصورة
 * داخل ملف PDF. النتيجة مضمونة المظهر للعربية والإنجليزية (النص غير قابل للتحديد، وهذا مقايضة مقصودة).
 */
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { buildSections, labelsFor, rangeText, fileStamp } from './report-data.js';
import { buildWorkbookBuffer, XLSX_MIME } from './xlsx-builder.js';

export const PDF_MIME = 'application/pdf';
export const JSON_MIME = 'application/json';

/* ------------------------------------------------------------------ */
/* حفظ ومشاركة الملفات                                                  */
/* ------------------------------------------------------------------ */
function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = () => reject(new Error('read failed'));
    r.readAsDataURL(blob);
  });
}

/**
 * على Android: يكتب الملف في ذاكرة التطبيق المؤقتة ثم يفتح نافذة المشاركة (فتح بـ Excel/Sheets/عارض PDF،
 * أو الحفظ في الملفات/Drive، أو الإرسال عبر واتساب...). ويحاول أيضاً حفظ نسخة في Documents/I3D.
 * على المتصفح: تنزيل عادي.
 * @returns {{where:'native'|'download', savedPath:string|null}}
 */
export async function saveFile(filename, blob, opts = {}) {
  if (Capacitor.isNativePlatform()) {
    const data = await blobToBase64(blob);
    const cached = await Filesystem.writeFile({ path: `I3D/${filename}`, data, directory: Directory.Cache, recursive: true });
    let savedPath = null;
    try {
      await Filesystem.writeFile({ path: `I3D/${filename}`, data, directory: Directory.Documents, recursive: true });
      savedPath = `Documents/I3D/${filename}`;
    } catch (e) { /* بعض الأجهزة تمنع الكتابة في Documents؛ نكتفي بالمشاركة */ }
    if (opts.share !== false) {
      try {
        await Share.share({ title: filename, dialogTitle: opts.dialogTitle || filename, url: cached.uri });
      } catch (e) { /* ألغى المستخدم نافذة المشاركة: ليس خطأً */ }
    }
    return { where: 'native', savedPath };
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return { where: 'download', savedPath: null };
}

/* ------------------------------------------------------------------ */
/* Excel                                                                */
/* ------------------------------------------------------------------ */
export async function makeXlsxBlob(sections, lang) {
  const buf = await buildWorkbookBuffer(sections, { lang, labels: labelsFor(lang) });
  return new Blob([buf], { type: XLSX_MIME });
}

/* ------------------------------------------------------------------ */
/* PDF – محرك الصفحات                                                   */
/* ------------------------------------------------------------------ */
const SIZES = { a4: { portrait: [794, 1123], landscape: [1123, 794] }, a5: { portrait: [559, 794], landscape: [794, 559] } };
const PAD_T = 28, PAD_B = 50, PAD_X = 34;
const nf = {
  money: new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  num: new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }),
  int: new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
};
const esc = v => String(v === undefined || v === null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tick = () => new Promise(r => setTimeout(r, 0));

const CSS = `
.i3dpdf,.i3dpdf *{box-sizing:border-box;margin:0;padding:0}
.i3dpdf{font-family:'Noto Naskh Arabic','Noto Sans Arabic','Droid Arabic Naskh','Segoe UI',Tahoma,Arial,sans-serif;color:#0f172a;background:#fff;line-height:1.45}
.i3dpdf .hdr{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;border-bottom:3px solid #22c7e8;padding-bottom:9px;margin-bottom:12px}
.i3dpdf .brand{font-weight:900;font-size:27px;color:#0b1220;direction:ltr}
.i3dpdf .brand b{color:#22c7e8}
.i3dpdf .ttl{font-size:18px;font-weight:800}
.i3dpdf .sub{font-size:11px;color:#64748b;margin-top:2px}
.i3dpdf .hl{display:flex;flex-direction:column;align-items:flex-start}
.i3dpdf table{width:100%;border-collapse:collapse;font-size:11px}
.i3dpdf th{background:#142235;color:#fff;padding:7px 6px;text-align:center;font-weight:700;border:1px solid #142235}
.i3dpdf td{padding:6px;border:1px solid #dbe3ee;vertical-align:top;word-break:break-word}
.i3dpdf tbody tr:nth-child(even) td{background:#f5f8fb}
.i3dpdf td.n{text-align:center;white-space:nowrap}
.i3dpdf td.t{text-align:start}
.i3dpdf .ltr{direction:ltr;unicode-bidi:isolate;display:inline-block}
.i3dpdf tr.tot td{background:#e8f7fb;font-weight:800;border-top:2px solid #22c7e8}
.i3dpdf td.empty{text-align:center;color:#64748b;padding:22px}
.i3dpdf .meta{display:grid;grid-template-columns:1fr 1fr;gap:6px 18px;font-size:12px;margin-bottom:12px}
.i3dpdf .meta div span{color:#64748b}
.i3dpdf .box{margin-top:14px;border:1px solid #dbe3ee;border-radius:8px;overflow:hidden;font-size:13px}
.i3dpdf .box div{display:flex;justify-content:space-between;padding:8px 12px;border-bottom:1px solid #eef2f7}
.i3dpdf .box div:last-child{border:0}
.i3dpdf .box .grand{background:#e8f7fb;font-weight:900;font-size:15px}
.i3dpdf .thanks{text-align:center;color:#64748b;font-size:11px;margin-top:18px}
.i3dpdf .ftr{position:absolute;bottom:16px;left:${PAD_X}px;right:${PAD_X}px;display:flex;justify-content:space-between;font-size:10px;color:#64748b}
`;

function fmtCell(col, v) {
  if (col.type === 'text') return v === undefined || v === null ? '' : String(v);
  if (col.type === 'date') return String(v || '').slice(0, 10);
  const n = Number(v); const x = isFinite(n) ? n : 0;
  return (col.type === 'money' ? nf.money : col.type === 'int' ? nf.int : nf.num).format(x);
}

function rowHtml(cols, row) {
  return '<tr>' + cols.map(c => {
    const txt = esc(fmtCell(c, row[c.key]));
    if (c.type === 'text') return `<td class="t">${c.key === 'id' || c.key === 'phone' || c.key === 'email' ? `<span class="ltr">${txt}</span>` : txt}</td>`;
    return `<td class="n">${c.type === 'date' ? `<span class="ltr">${txt}</span>` : txt}</td>`;
  }).join('') + '</tr>';
}
function totalsHtml(cols, sec, lang) {
  if (!sec.totals) return '';
  const T = labelsFor(lang);
  return '<tr class="tot">' + cols.map((c, i) => {
    if (i === 0) return `<td class="t">${esc(T.total + (sec.totalNote ? ' ' + sec.totalNote : ''))}</td>`;
    return Object.prototype.hasOwnProperty.call(sec.totals, c.key) ? `<td class="n">${esc(fmtCell(c, sec.totals[c.key]))}</td>` : '<td></td>';
  }).join('') + '</tr>';
}

function makeShell(block, dims, lang) {
  const [w, h] = dims;
  const root = document.createElement('div');
  root.className = 'i3dpdf';
  root.setAttribute('dir', lang === 'en' ? 'ltr' : 'rtl');
  root.style.cssText = `position:fixed;top:0;left:0;z-index:-1;pointer-events:none;width:${w}px;height:${h}px;padding:${PAD_T}px ${PAD_X}px ${PAD_B}px;overflow:hidden;`;
  root.innerHTML = `<style>${CSS}</style><div class="content">
    <div class="hdr"><div class="hl"><div class="ttl"></div><div class="sub"></div></div><div class="brand">I3<b>D</b></div></div>
    <div class="pre"></div>
    <table><thead><tr>${block.columns.map(c => `<th>${esc(c.label)}</th>`).join('')}</tr></thead><tbody></tbody></table>
    <div class="post"></div></div>
    <div class="ftr"><span class="f1"></span><span class="f2"></span></div>`;
  const q = s => root.querySelector(s);
  q('.ttl').textContent = block.title || '';
  q('.sub').textContent = block.subtitle || '';
  document.body.appendChild(root);
  return { root, content: q('.content'), tbody: q('tbody'), pre: q('.pre'), post: q('.post'), f1: q('.f1'), f2: q('.f2'), limit: h - PAD_T - PAD_B };
}

function emptyRow(block, lang) {
  return `<tr><td class="empty" colspan="${block.columns.length}">${lang === 'en' ? 'No data' : 'لا توجد بيانات'}</td></tr>`;
}

/** المرحلة 1: قياس كم صف يتسع في الصفحة (مع مراعاة التفاف النص) */
function paginate(block, dims, lang) {
  const sh = makeShell(block, dims, lang);
  const pages = [];
  try {
    let cur = [], pageIdx = 0;
    const setPre = () => { sh.pre.innerHTML = pageIdx === 0 ? (block.pre || '') : ''; };
    setPre();
    block.rows.forEach((html, i) => {
      sh.tbody.insertAdjacentHTML('beforeend', html);
      if (sh.content.offsetHeight > sh.limit && cur.length) {
        sh.tbody.lastElementChild.remove();
        pages.push({ rows: cur, tail: false });
        cur = []; pageIdx++; sh.tbody.innerHTML = ''; setPre();
        sh.tbody.insertAdjacentHTML('beforeend', html);
      }
      cur.push(i);
    });
    if (!block.rows.length) sh.tbody.insertAdjacentHTML('beforeend', emptyRow(block, lang));
    if (block.totalsRow) sh.tbody.insertAdjacentHTML('beforeend', block.totalsRow);
    sh.post.innerHTML = block.post || '';
    if (sh.content.offsetHeight > sh.limit && cur.length) {
      pages.push({ rows: cur, tail: false });
      pages.push({ rows: [], tail: true });
    } else {
      pages.push({ rows: cur, tail: true });
    }
  } finally { sh.root.remove(); }
  return pages;
}

/**
 * blocks: [{title, subtitle, columns, rows:[trHtml], totalsRow?, pre?, post?, orient?}]
 * @returns {Promise<Blob>}
 */
export async function renderBlocksToPdf(blocks, opts = {}) {
  const lang = opts.lang === 'en' ? 'en' : 'ar';
  const format = opts.format || 'a4';
  const onProgress = opts.onProgress || (() => {});
  const [{ jsPDF }, h2c] = await Promise.all([import('jspdf'), import('html2canvas')]);
  const html2canvas = h2c.default || h2c;
  if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (e) { /* ignore */ } }

  // مرحلة 1
  const plan = [];
  blocks.forEach(b => {
    const orient = b.orient || 'portrait';
    const dims = SIZES[format][orient];
    paginate(b, dims, lang).forEach(p => plan.push({ block: b, page: p, orient, dims }));
  });
  const total = plan.length;

  // مرحلة 2
  let pdf = null;
  const firstOrient = plan[0].orient;
  const seen = new Map();
  for (let n = 0; n < total; n++) {
    const { block, page, orient, dims } = plan[n];
    const idx = seen.get(block) || 0; seen.set(block, idx + 1);
    const sh = makeShell(block, dims, lang);
    try {
      sh.pre.innerHTML = idx === 0 ? (block.pre || '') : '';
      sh.tbody.innerHTML = page.rows.map(i => block.rows[i]).join('') + (!block.rows.length && page.tail ? emptyRow(block, lang) : '') + (page.tail && block.totalsRow ? block.totalsRow : '');
      sh.post.innerHTML = page.tail ? (block.post || '') : '';
      sh.f1.textContent = opts.footer || (lang === 'en' ? 'I3D – 3D Printing Manager' : 'I3D – إدارة الطباعة ثلاثية الأبعاد');
      sh.f2.textContent = lang === 'en' ? `Page ${n + 1} / ${total}` : `صفحة ${n + 1} / ${total}`;
      await tick();
      const canvas = await html2canvas(sh.root, {
        scale: 2, backgroundColor: '#ffffff', logging: false,
        width: dims[0], height: dims[1], windowWidth: dims[0], windowHeight: dims[1], scrollX: 0, scrollY: 0
      });
      if (!pdf) pdf = new jsPDF({ orientation: firstOrient, unit: 'mm', format, compress: true });
      else pdf.addPage(format, orient);
      const pw = pdf.internal.pageSize.getWidth(), ph = pdf.internal.pageSize.getHeight();
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pw, ph, undefined, 'FAST');
      canvas.width = canvas.height = 0;
    } finally { sh.root.remove(); }
    onProgress(n + 1, total);
  }
  pdf.setProperties({ title: opts.title || 'I3D', creator: 'I3D' });
  return pdf.output('blob');
}

/* ------------------------------------------------------------------ */
/* واجهات عالية المستوى                                                 */
/* ------------------------------------------------------------------ */
export function sectionsToBlocks(sections, { lang, from, to }) {
  return sections.map(sec => ({
    title: sec.title,
    subtitle: [rangeText(from, to, lang), `${sec.rows.length} ${lang === 'en' ? 'rows' : 'سجل'}`, new Date().toLocaleString(lang === 'en' ? 'en-GB' : 'fr-DZ')].join('  ·  '),
    columns: sec.columns,
    rows: sec.rows.map(r => rowHtml(sec.columns, r)),
    totalsRow: sec.rows.length ? totalsHtml(sec.columns, sec, lang) : '',
    orient: sec.columns.length > 6 ? 'landscape' : 'portrait'
  }));
}

/**
 * يبني ملف التصدير ويعيد { blob, filename, mime }.
 * @param {{format:'xlsx'|'pdf', state:object, tables:string[], from?:string, to?:string, lang:'ar'|'en', onProgress?:Function}} o
 */
export async function buildExport(o) {
  const lang = o.lang === 'en' ? 'en' : 'ar';
  const sections = buildSections(o.state, { tables: o.tables, from: o.from, to: o.to, lang });
  if (!sections.length) throw new Error(lang === 'en' ? 'Choose at least one table.' : 'اختر جدولاً واحداً على الأقل.');
  const stamp = fileStamp();
  const base = sections.length === 1 ? `I3D-${sections[0].id}-${stamp}` : `I3D-export-${stamp}`;
  if (o.format === 'xlsx') {
    return { blob: await makeXlsxBlob(sections, lang), filename: `${base}.xlsx`, mime: XLSX_MIME };
  }
  const blob = await renderBlocksToPdf(sectionsToBlocks(sections, { lang, from: o.from, to: o.to }), { lang, format: 'a4', onProgress: o.onProgress, title: base });
  return { blob, filename: `${base}.pdf`, mime: PDF_MIME };
}

/** وصل طلب بصيغة PDF (A5) */
export async function buildReceipt({ order, items, lang, currency, onProgress }) {
  lang = lang === 'en' ? 'en' : 'ar';
  const T = labelsFor(lang);
  const m = v => `${nf.money.format(Number(v) || 0)} ${currency || ''}`.trim();
  const tr = {
    receipt: lang === 'en' ? 'Receipt' : 'وصل', customer: lang === 'en' ? 'Customer' : 'الزبون', date: lang === 'en' ? 'Date' : 'التاريخ', orderId: lang === 'en' ? 'Order ID' : 'رقم الطلب',
    status: lang === 'en' ? 'Status' : 'الحالة', item: lang === 'en' ? 'Item' : 'القطعة', qty: lang === 'en' ? 'Qty' : 'الكمية', unit: lang === 'en' ? 'Unit price' : 'سعر الوحدة', line: lang === 'en' ? 'Amount' : 'المبلغ',
    total: lang === 'en' ? 'Total' : 'الإجمالي', paid: lang === 'en' ? 'Paid' : 'المدفوع', rest: lang === 'en' ? 'Remaining' : 'المتبقي', thanks: lang === 'en' ? 'Thank you for your business' : 'شكراً لتعاملكم معنا'
  };
  const cols = [{ key: 'n', label: tr.item, type: 'text' }, { key: 'q', label: tr.qty, type: 'int' }, { key: 'u', label: tr.unit, type: 'text' }, { key: 'l', label: tr.line, type: 'text' }];
  const rows = items.map(i => `<tr><td class="t">${esc(i.name)}</td><td class="n">${esc(i.quantity)}</td><td class="n">${esc(m(i.unitPrice))}</td><td class="n">${esc(m(i.lineTotal))}</td></tr>`);
  const remaining = Math.max(0, Number(order.totalAmount) - Number(order.paidAmount));
  const block = {
    title: tr.receipt, subtitle: '', columns: cols, rows, orient: 'portrait',
    pre: `<div class="meta"><div><span>${esc(tr.customer)}:</span> <b>${esc(order.customerName)}</b></div><div><span>${esc(tr.date)}:</span> <b class="ltr">${esc(String(order.date).slice(0, 10))}</b></div>
          <div><span>${esc(tr.orderId)}:</span> <b class="ltr">${esc(order.id)}</b></div><div><span>${esc(tr.status)}:</span> <b>${esc(T.status[order.status] || order.status)}</b></div></div>`,
    post: `<div class="box"><div class="grand"><span>${esc(tr.total)}</span><span>${esc(m(order.totalAmount))}</span></div><div><span>${esc(tr.paid)}</span><span>${esc(m(order.paidAmount))}</span></div><div><span>${esc(tr.rest)}</span><span>${esc(m(remaining))}</span></div></div><div class="thanks">${esc(tr.thanks)}</div>`
  };
  const blob = await renderBlocksToPdf([block], { lang, format: 'a5', onProgress, title: `${tr.receipt} ${order.id}`, footer: 'I3D' });
  return { blob, filename: `I3D-receipt-${order.id}.pdf`, mime: PDF_MIME };
}

/** نسخة احتياطية JSON كاملة */
export function buildBackup(state) {
  const payload = { app: 'I3D', format: 'i3d-backup', exportedAt: new Date().toISOString(), version: state.version, settings: state.settings, data: state.data };
  return { blob: new Blob([JSON.stringify(payload, null, 2)], { type: JSON_MIME }), filename: `I3D-backup-${fileStamp()}.json`, mime: JSON_MIME };
}

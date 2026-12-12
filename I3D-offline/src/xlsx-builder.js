/**
 * بناء ملف Excel (.xlsx) من جداول التصدير.
 * - ورقة لكل جدول، اتجاه RTL تلقائي للعربية، تجميد صف العناوين، فلتر تلقائي.
 * - الأرقام تُكتب كأرقام حقيقية والتواريخ كتواريخ حقيقية (قابلة للفرز والفلترة).
 * - صف الإجمالي يستخدم معادلة SUM حتى يتحدّث إن عدّلت الأرقام.
 * الملف الناتج يفتح في Excel و Google Sheets و LibreOffice.
 */

export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const NUM_FMT = { money: '#,##0.00', num: '#,##0.00', kg: '#,##0.00', int: '#,##0', date: 'yyyy-mm-dd' };

function colLetter(n) { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }

function safeSheetName(name, used) {
  let base = String(name || 'Sheet').replace(/[\\/*?:[\]]/g, ' ').trim().slice(0, 31) || 'Sheet';
  let candidate = base, i = 2;
  while (used.has(candidate.toLowerCase())) { const suffix = ` ${i++}`; candidate = base.slice(0, 31 - suffix.length) + suffix; }
  used.add(candidate.toLowerCase());
  return candidate;
}

function cellValue(col, v) {
  if (col.type === 'date') {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || ''));
    return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : (v || '');
  }
  if (col.type === 'text') return v === undefined || v === null ? '' : String(v);
  const n = Number(v);
  return isFinite(n) ? n : 0;
}

/**
 * @param {Array} sections  ناتج buildSections
 * @param {{lang?:string, labels?:{total:string,totalNote?:string}, ExcelJS?:any}} opts
 * @returns {Promise<ArrayBuffer|Uint8Array>}
 */
export async function buildWorkbookBuffer(sections, opts = {}) {
  const ExcelJS = opts.ExcelJS || (await import('exceljs')).default;
  const rtl = opts.lang !== 'en';
  const totalLabel = (opts.labels && opts.labels.total) || 'Total';
  const wb = new ExcelJS.Workbook();
  wb.creator = 'I3D';
  wb.created = new Date();
  const used = new Set();

  sections.forEach(sec => {
    const ws = wb.addWorksheet(safeSheetName(sec.title, used), {
      views: [{ rightToLeft: rtl, state: 'frozen', ySplit: 1 }],
      properties: { tabColor: { argb: 'FF22C7E8' } }
    });
    ws.columns = sec.columns.map(c => ({ header: c.label, key: c.key, width: c.width || 16 }));

    const head = ws.getRow(1);
    head.height = 24;
    head.eachCell(cell => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF142235' } };
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      cell.border = { bottom: { style: 'thin', color: { argb: 'FF22C7E8' } } };
    });

    sec.rows.forEach(r => ws.addRow(sec.columns.map(c => cellValue(c, r[c.key]))));

    sec.columns.forEach((c, idx) => {
      const col = ws.getColumn(idx + 1);
      if (NUM_FMT[c.type]) col.numFmt = NUM_FMT[c.type];
      col.alignment = { vertical: 'top', horizontal: c.type === 'text' ? (rtl ? 'right' : 'left') : 'center', wrapText: c.type === 'text' };
    });
    // تنسيقات الرأس تُعاد بعد ضبط الأعمدة (أنماط الأعمدة تُطبَّق على كل الخلايا)
    head.eachCell(cell => { cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }; });

    // صف الإجمالي بمعادلات SUM
    if (sec.totals && sec.rows.length) {
      const first = 2, last = 1 + sec.rows.length;
      const totalRow = ws.addRow([]);
      sec.columns.forEach((c, idx) => {
        const cell = totalRow.getCell(idx + 1);
        if (idx === 0) {
          cell.value = totalLabel + (sec.totalNote ? ' ' + sec.totalNote : '');
        } else if (Object.prototype.hasOwnProperty.call(sec.totals, c.key)) {
          const L = colLetter(idx + 1);
          if (sec.id === 'orders' || sec.id === 'orderItems') {
            // الطلبات الملغاة مستثناة: نكتب القيمة المحسوبة مباشرة
            cell.value = sec.totals[c.key];
          } else {
            cell.value = { formula: `SUM(${L}${first}:${L}${last})`, result: sec.totals[c.key] };
          }
          if (NUM_FMT[c.type]) cell.numFmt = NUM_FMT[c.type];
          cell.alignment = { horizontal: 'center' };
        }
        cell.font = { bold: true };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8F7FB' } };
        cell.border = { top: { style: 'thin', color: { argb: 'FF22C7E8' } } };
      });
    }

    if (sec.rows.length) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: sec.columns.length } };
    ws.pageSetup = { orientation: sec.columns.length > 6 ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 };
  });

  return wb.xlsx.writeBuffer();
}

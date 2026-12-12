import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createApi } from '../src/local-api.js';
import { buildSections, EXPORT_TABLES, rangeText } from '../src/report-data.js';
import { buildWorkbookBuffer } from '../src/xlsx-builder.js';

const mem = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) }; };

async function sample() {
  const a = createApi({ storage: mem() });
  let st = await a.api('getState');
  const [pla, petg] = st.data.filaments;
  await a.api('saveSettings', { electricityRate: 10 });
  await a.api('saveFilament', Object.assign({}, pla, { pricePerKg: 2500 }));
  await a.api('saveFilament', Object.assign({}, petg, { pricePerKg: 3000 }));
  const sup = await a.api('saveSupplier', { name: 'مورد الشرق', phone: '0555', email: 'm@x.dz' });
  await a.api('addStock', { filamentId: pla.id, quantityG: 3000, unitPricePerKg: 2400, supplierId: sup.supplier.id, date: '2026-11-20' });
  await a.api('saveOrder', { customerName: 'علي', phone: '0666', date: '2026-11-25', paidAmount: 200, items: [{ name: 'مزهرية', filamentId: pla.id, weightG: 120, hours: 3, minutes: 15, quantity: 2, unitPrice: '' }] });
  const o2 = await a.api('saveOrder', { customerName: 'Sara', date: '2026-12-05', status: 'new', items: [{ name: 'Box', filamentId: petg.id, weightG: 60, hours: 1, minutes: 30, quantity: 1, unitPrice: 800 }] });
  const o3 = await a.api('saveOrder', { customerName: 'Sara', date: '2026-12-06', items: [{ name: 'Cancelled', filamentId: pla.id, weightG: 10, hours: 1, minutes: 0, quantity: 1, unitPrice: 999 }] });
  await a.api('updateOrder', { id: o3.order.id, status: 'cancelled' });
  await a.api('saveExpense', { date: '2026-12-02', category: 'shipping', amount: 700, notes: 'شحن' });
  await a.api('saveExpense', { date: '2026-10-02', category: 'tools', amount: 111 });
  return a.api('getState');
}

test('buildSections: كل الجداول + فلترة بالتاريخ + استثناء الملغاة من الإجماليات', async () => {
  const st = await sample();
  const all = buildSections(st, { lang: 'ar' });
  assert.deepEqual(all.map(s => s.id), EXPORT_TABLES);
  const orders = all.find(s => s.id === 'orders');
  assert.equal(orders.rows.length, 3);
  const live = st.data.orders.filter(o => o.status !== 'cancelled');
  assert.equal(orders.totals.totalAmount, Math.round(live.reduce((a, o) => a + o.totalAmount, 0) * 100) / 100);
  assert.equal(orders.rows[0].date >= orders.rows[1].date, true, 'مرتبة من الأحدث');

  const dec = buildSections(st, { lang: 'en', tables: ['orders', 'expenses', 'summary'], from: '2026-12-01', to: '2026-12-31' });
  assert.equal(dec.find(s => s.id === 'orders').rows.length, 2);
  assert.equal(dec.find(s => s.id === 'expenses').rows.length, 1);
  const summary = dec.find(s => s.id === 'summary');
  assert.equal(summary.rows.length, 1);
  assert.equal(summary.rows[0].period, '2026-12');
  assert.equal(summary.rows[0].netProfit, Math.round((summary.rows[0].sales - summary.rows[0].cost - 700) * 100) / 100);
  assert.equal(dec[0].title, 'Orders');
  assert.match(rangeText('2026-12-01', '', 'ar'), /من 2026-12-01/);
});

test('ملخص كل الفترات يطابق منطق تقارير الواجهة (مبيعات − تكلفة − مصاريف)', async () => {
  const st = await sample();
  const s = buildSections(st, { tables: ['summary'], lang: 'ar' })[0];
  const live = st.data.orders.filter(o => o.status !== 'cancelled');
  const sales = live.reduce((a, o) => a + o.totalAmount, 0), cost = live.reduce((a, o) => a + o.totalCost, 0), exp = st.data.expenses.reduce((a, e) => a + e.amount, 0);
  assert.ok(Math.abs(s.totals.sales - sales) < 0.011);
  assert.ok(Math.abs(s.totals.netProfit - (sales - cost - exp)) < 0.02);
  assert.ok(s.rows.length >= 3, 'أكتوبر ونوفمبر وديسمبر');
});

test('Excel: يُنشأ ملف صالح ويحفظه للفحص الخارجي', async () => {
  const st = await sample();
  const sections = buildSections(st, { lang: 'ar' });
  const buf = await buildWorkbookBuffer(sections, { lang: 'ar', labels: { total: 'الإجمالي' } });
  assert.ok(buf.byteLength > 5000);
  fs.writeFileSync('/tmp/i3d_test.xlsx', Buffer.from(buf));
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf);
  assert.equal(wb.worksheets.length, EXPORT_TABLES.length);
  const ws = wb.getWorksheet('الطلبات');
  assert.ok(ws, 'ورقة الطلبات');
  assert.equal(ws.rowCount, 1 + 3 + 1);
  assert.equal(ws.views[0].rightToLeft, true);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import { createApi } from '../src/local-api.js';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const mem = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) }; };

const windows = [];
test.after(() => windows.forEach(w => w.close()));
async function launch() {
  const errors = [], calls = { build: [], save: [], receipt: [], backup: 0 };
  const { api } = createApi({ storage: mem() });
  const dom = new JSDOM(html, {
    runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://localhost/',
    beforeParse(w) {
      w.I3D = { api, version: '0.5.0', exporter: {
        buildExport: async o => { calls.build.push({ format: o.format, tables: [...o.tables], from: o.from, to: o.to, lang: o.lang, n: o.state.data.orders.length }); return { blob: new w.Blob(['x']), filename: 'f.' + o.format }; },
        buildReceipt: async o => { calls.receipt.push(o.order.id); return { blob: new w.Blob(['x']), filename: 'r.pdf' }; },
        buildBackup: st => { calls.backup++; return { blob: new w.Blob([JSON.stringify(st)]), filename: 'b.json' }; },
        saveFile: async (n, b) => { calls.save.push(n); return { where: 'download', savedPath: null }; }
      } };
      w.addEventListener('error', e => errors.push(e.message));
      w.confirm = () => true;
      w.scrollTo = () => {};
    }
  });
  const w = dom.window; windows.push(w); const $ = id => w.document.getElementById(id);
  await sleep(150);
  return { w, $, errors, calls, api };
}
const click = (w, el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
const type = (w, el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); el.dispatchEvent(new w.Event('change', { bubbles: true })); };

test('الإقلاع بدون Google: الواجهة تظهر وتعمل محلياً', async () => {
  const { w, $, errors } = await launch();
  assert.equal($('app').style.visibility, 'visible');
  assert.equal($('loading').style.display, 'none');
  assert.match($('accountEmail').textContent, /وضع محلي/);
  assert.doesNotMatch(w.document.body.textContent, /Google Drive|حساب Google|Execute as/);
  assert.deepEqual(errors, []);
});

test('الحاسبة + طلب جديد من الواجهة + عرضه في السجل', async () => {
  const { w, $, errors, api } = await launch();
  const st = await api('getState');
  const f = st.data.filaments[0];
  await api('saveFilament', Object.assign({}, f, { pricePerKg: 2000 }));
  click(w, $('refreshData')); await sleep(80);
  type(w, $('calcWeight'), '100'); type(w, $('calcHours'), '2');
  assert.notEqual($('quotePrice').textContent.trim().slice(0, 1), '—');
  click(w, $('saveQuoteOrder')); await sleep(30);
  const row = w.document.querySelector('.item-row');
  row.querySelector('.item-name').value = 'قطعة اختبار';
  $('orderCustomer').value = 'زبون تجريبي';
  click(w, $('submitOrder')); await sleep(150);
  assert.match($('ordersTable').textContent, /زبون تجريبي/);
  assert.match($('ordersTable').textContent, /قطعة اختبار/);
  const s2 = await api('getState');
  assert.equal(s2.data.orders.length, 1);
  assert.deepEqual(errors, []);
});

test('نافذة التصدير: اختيار الجداول، الفترة، Excel وPDF', async () => {
  const { w, $, calls } = await launch();
  click(w, w.document.querySelector('#page-orders [data-export="orders"]')); await sleep(20);
  assert.ok($('exportModal').classList.contains('open'));
  const boxes = [...w.document.querySelectorAll('#exportTables input')];
  assert.equal(boxes.length, 8);
  assert.deepEqual(boxes.filter(b => b.checked).map(b => b.value), ['orders', 'orderItems']);
  $('exportFrom').value = '2026-12-01'; $('exportTo').value = '2026-12-31';
  click(w, $('exportXlsx')); await sleep(60);
  assert.equal(calls.build[0].format, 'xlsx');
  assert.deepEqual(calls.build[0].tables, ['orders', 'orderItems']);
  assert.equal(calls.build[0].from, '2026-12-01');
  assert.equal(calls.save.length, 1);
  assert.ok(!$('exportModal').classList.contains('open'));
  click(w, w.document.querySelector('#page-account [data-export="all"]')); await sleep(20);
  click(w, $('exportPdf')); await sleep(60);
  assert.equal(calls.build[1].format, 'pdf');
  assert.equal(calls.build[1].tables.length, 8);
  // لا جداول => تنبيه
  click(w, w.document.querySelector('#page-customers [data-export="customers"]')); await sleep(10);
  w.document.querySelectorAll('#exportTables input').forEach(b => { b.checked = false; });
  click(w, $('exportXlsx')); await sleep(20);
  assert.equal(calls.build.length, 2);
  assert.ok($('toast').classList.contains('error'));
});

test('وصل الطلب PDF، النسخة الاحتياطية، الاستيراد والمسح', async () => {
  const { w, $, calls, api, errors } = await launch();
  const f = (await api('getState')).data.filaments[0];
  await api('saveFilament', Object.assign({}, f, { pricePerKg: 1500 }));
  const o = await api('saveOrder', { customerName: 'X', date: '2026-12-01', items: [{ name: 'A', filamentId: f.id, weightG: 50, hours: 1, minutes: 0, quantity: 1, unitPrice: '' }] });
  click(w, $('refreshData')); await sleep(80);
  click(w, w.document.querySelector('.print-receipt')); await sleep(80);
  assert.deepEqual(calls.receipt, [o.order.id]);
  click(w, $('downloadBackup')); await sleep(60);
  assert.equal(calls.backup, 1);
  // استيراد
  const backup = JSON.parse(JSON.stringify(await api('exportData')));
  backup.data.customers.push({ id: 'cX', name: 'مستورد', phone: '', notes: '', createdAt: '' });
  const file = { text: async () => JSON.stringify(backup) };
  const input = $('importFile');
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  input.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(150);
  assert.ok((await api('getState')).data.customers.some(c => c.name === 'مستورد'));
  assert.equal($('toast').classList.contains('error'), false);
  // مسح
  click(w, $('deleteData')); await sleep(80); // jsdom يتجاهل reload
  assert.equal((await api('getState')).data.orders.length, 0);
  assert.deepEqual(errors, []);
});

test('تبديل اللغة والمظهر وزر الرجوع', async () => {
  const { w, $, api } = await launch();
  click(w, $('langToggle')); await sleep(60);
  assert.equal(w.document.documentElement.dir, 'ltr');
  assert.equal((await api('getState')).settings.language, 'en');
  click(w, $('themeToggle')); await sleep(40);
  click(w, w.document.querySelector('#page-customers [data-export="customers"]'));
  assert.equal(w.I3D_onBack(), true);
  assert.ok(!$('exportModal').classList.contains('open'));
  assert.equal(w.I3D_onBack(), false, 'في الصفحة الرئيسية يترك الخروج للنظام');
});

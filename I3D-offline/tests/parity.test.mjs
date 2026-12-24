// اختبار تكافؤ: يشغّل Code.gs الأصلي (مع محاكاة Google Sheets) ويقارنه بالمحرك المحلي الجديد
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApi } from '../src/local-api.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const gsSource = fs.readFileSync(path.join(here, 'Code.original.gs'), 'utf8');

function makeUuid() {
  let a = 123456789; // mulberry32 بذرة ثابتة => نفس التسلسل في النسختين
  const rnd = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return () => { const h = Array.from({ length: 32 }, () => Math.floor(rnd() * 16).toString(16)).join(''); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20)}`; };
}

/* ---------- محاكاة بسيطة لـ Google Apps Script ---------- */
function makeGasContext(uuid) {
  const sheets = new Map(); const order = [];
  class Range {
    constructor(sh, r, c, nr, nc) { Object.assign(this, { sh, r, c, nr, nc }); }
    getValues() { const out = []; for (let i = 0; i < this.nr; i++) { const row = []; for (let j = 0; j < this.nc; j++) row.push((this.sh.rows[this.r - 1 + i] || [])[this.c - 1 + j] ?? ''); out.push(row); } return out; }
    getValue() { return this.getValues()[0][0]; }
    setValues(vals) { vals.forEach((vr, i) => { const idx = this.r - 1 + i; this.sh.rows[idx] = this.sh.rows[idx] || []; vr.forEach((v, j) => { this.sh.rows[idx][this.c - 1 + j] = v; }); }); return this; }
    setFontWeight() { return this; } setBackground() { return this; } setFontColor() { return this; }
  }
  class Sheet {
    constructor(name) { this.name = name; this.rows = []; }
    getLastRow() { return this.rows.length; }
    getRange(r, c, nr = 1, nc = 1) { return new Range(this, r, c, nr, nc); }
    appendRow(row) { this.rows.push(row.slice()); }
    deleteRow(i) { this.rows.splice(i - 1, 1); }
    setFrozenRows() {} setName(n) { this.name = n; }
  }
  class Spreadsheet {
    constructor() { this.id = 'ss1'; }
    getSheetByName(n) { return sheets.get(n) || (n === 'Sheet1' && sheets.has('__Sheet1') ? sheets.get('__Sheet1') : null) || null; }
    insertSheet(n) { const s = new Sheet(n); sheets.set(n, s); return s; }
    getUrl() { return 'https://docs.google.com/x'; } getId() { return this.id; }
  }
  const ss = new Spreadsheet(); const props = {};
  const ctx = {
    console, Date, JSON, Math, Number, String, Array, Object, Set, isFinite, parseInt, Error,
    PropertiesService: { getUserProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; } }) },
    SpreadsheetApp: { create: () => ss, openById: () => ss },
    Utilities: { getUuid: uuid },
    LockService: { getUserLock: () => ({ waitLock() {}, hasLock: () => true, releaseLock() {} }) },
    Session: { getActiveUser: () => ({ getEmail: () => 't@example.com' }) },
    HtmlService: {}
  };
  vm.createContext(ctx);
  vm.runInContext(gsSource, ctx);
  return ctx;
}

const MASK = new Set(['createdAt', 'updatedAt', 'serverTime', 'account', 'spreadsheetUrl', 'storageBytes', 'version']);
function mask(v) {
  if (Array.isArray(v)) return v.map(mask);
  if (v && typeof v === 'object') { const o = {}; Object.keys(v).sort().forEach(k => { if (!MASK.has(k)) o[k] = mask(v[k]); }); return o; }
  return v;
}

function setup() {
  const store = new Map();
  const storage = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) };
  const gas = makeGasContext(makeUuid());
  const port = createApi({ storage, uuid: makeUuid() });
  const orig = (action, payload) => { const r = gas.api(action, payload); return r && r.ok === false ? { __error: r.error } : r; };
  const loc = async (action, payload) => { try { return await port.api(action, payload); } catch (e) { return { __error: e.message }; } };
  return { orig, loc };
}

async function both(h, action, payload = {}) {
  const a = h.orig(action, JSON.parse(JSON.stringify(payload)));
  const b = await h.loc(action, JSON.parse(JSON.stringify(payload)));
  const norm = x => mask(JSON.parse(JSON.stringify(x === undefined ? null : x)));
  assert.deepStrictEqual(norm(b), norm(a), `الفرق في action=${action}`);
  return b;
}

test('تكافؤ كامل مع Code.gs الأصلي عبر سيناريو عمل حقيقي', async () => {
  const h = setup();
  let st = await both(h, 'getState');
  const [pla, petg] = st.data.filaments;
  assert.equal(st.data.filaments.length, 2);

  await both(h, 'saveSettings', { electricityRate: 10, profitMargin: 40, laborPerHour: 200, packagingCost: 15, currency: 'USD', language: 'en' });
  await both(h, 'saveSettings', { language: 'ar', currency: 'DZD', theme: 'light' });
  await both(h, 'saveFilament', Object.assign({}, pla, { pricePerKg: 2500 }));
  const f3 = await both(h, 'saveFilament', { name: 'PLA Red', material: 'PLA', color: 'Red', pricePerKg: 3000, stockG: 2000, lowStockG: 300 });
  const sup = await both(h, 'saveSupplier', { name: 'Supplier A', phone: '0555', email: 'a@b.c', notes: 'n' });
  await both(h, 'addStock', { filamentId: petg.id, quantityG: 1000, unitPricePerKg: 3200, supplierId: sup.supplier.id, notes: 'roll' });
  await both(h, 'addStock', { filamentId: petg.id, quantityG: -250 });
  await both(h, 'calculate', { filamentId: pla.id, weightG: 100, hours: 2, minutes: 30, laborMinutes: 20 });
  await both(h, 'calculate', { filamentId: pla.id, weightG: 0, hours: 2 });
  await both(h, 'saveCustomer', { name: 'Ali', phone: '0666' });
  st = await both(h, 'getState');
  const ali = st.data.customers[0];

  const o1 = await both(h, 'saveOrder', { customerId: ali.id, date: '2026-12-01', status: 'production', paidAmount: 100,
    items: [{ name: 'Vase', filamentId: pla.id, weightG: 120, hours: 3, minutes: 15, quantity: 2, unitPrice: '' },
            { name: 'Gear', filamentId: f3.filament.id, weightG: 40, hours: 1, minutes: 0, quantity: 5, unitPrice: 500, laborMinutes: 10 }] });
  await both(h, 'saveOrder', { customerName: 'Sara', phone: '0777', date: '2026-12-05', items: [{ name: 'Box', filamentId: pla.id, weightG: 60, hours: 1, minutes: 30, quantity: 1, unitPrice: '' }], paidAmount: 0, notes: 'rush' });
  await both(h, 'saveOrder', { customerName: 'ali', date: '2026-12-06', items: [{ name: 'Clip', filamentId: pla.id, weightG: 5, hours: 0, minutes: 20, quantity: 10, unitPrice: 50 }], paidAmount: 99999 });
  await both(h, 'updateOrder', { id: o1.order.id, status: 'delivered', paidAmount: 100000 });
  await both(h, 'updateOrder', { id: o1.order.id, paidAmount: 0 });
  const ex = await both(h, 'saveExpense', { date: '2026-12-02', category: 'shipping', amount: 700, notes: 'x' });
  await both(h, 'saveExpense', { id: ex.expense.id, category: 'tools', amount: 900 });
  await both(h, 'saveExpense', { date: '2026-12-03', category: 'maintenance', amount: 50 });
  await both(h, 'deleteExpense', { id: ex.expense.id });
  st = await both(h, 'getState');
  assert.equal(st.data.orders.length, 3);
  assert.equal(st.data.orderItems.length, 4);
});

test('تكافؤ رسائل الأخطاء والتحقق', async () => {
  const h = setup();
  const st = await both(h, 'getState');
  const pla = st.data.filaments[0];
  const bad = [
    ['saveSettings', { profitMargin: 99 }], ['saveSettings', { language: 'fr' }], ['saveSettings', { currency: 'JPY' }], ['saveSettings', { theme: 'blue' }],
    ['saveFilament', { name: '', pricePerKg: 1 }], ['saveFilament', { name: 'x', pricePerKg: -1 }], ['saveFilament', { name: 'x', pricePerKg: 1, supplierId: 'nope' }],
    ['saveFilament', Object.assign({}, pla, { stockG: 50 })],
    ['saveCustomer', { name: '  ' }], ['saveSupplier', { name: '' }],
    ['calculate', { filamentId: pla.id, weightG: 10, hours: 1 }],            // سعر 0
    ['calculate', { filamentId: 'zzz', weightG: 10, hours: 1 }],
    ['saveOrder', { customerName: 'A', items: [] }], ['saveOrder', { customerName: '', items: [{}] }], ['saveOrder', { customerId: 'ghost', items: [{}] }],
    ['saveOrder', { customerName: 'A', date: '2026-02-31', items: [{ name: 'a', filamentId: pla.id, weightG: 1, hours: 1 }] }],
    ['updateOrder', { id: 'none' }], ['addStock', { filamentId: pla.id, quantityG: 0 }], ['addStock', { filamentId: pla.id, quantityG: -5 }],
    ['addStock', { filamentId: 'zz', quantityG: 5 }], ['saveExpense', { category: 'weird', amount: 1 }], ['saveExpense', { category: 'tools', amount: -1 }],
    ['saveExpense', { category: 'tools', amount: 1, date: '12/12/2026' }], ['deleteExpense', {}], ['bogusAction', {}]
  ];
  for (const [a, p] of bad) {
    const r = await both(h, a, p);
    assert.ok(r.__error, `كان يجب أن يفشل: ${a}`);
  }
  // حذف فيلامنت مرتبط بسجلات
  await both(h, 'saveFilament', Object.assign({}, pla, { pricePerKg: 1000 }));
  await both(h, 'addStock', { filamentId: pla.id, quantityG: 500 });
  const r = await both(h, 'deleteFilament', { id: pla.id });
  assert.ok(r.__error);
  await both(h, 'addStock', { filamentId: pla.id, quantityG: -500 });
  const r2 = await both(h, 'deleteFilament', { id: pla.id });
  assert.ok(r2.__error, 'ما زال له سجل حركات فيجب ألا يُحذف');
});

test('قيمة حسابية مرجعية للتسعير (حساب يدوي مستقل)', async () => {
  const { loc } = setup();
  const st = await loc('getState');
  const f = st.data.filaments[0];
  await loc('saveSettings', { electricityRate: 10, laborPerHour: 0, packagingCost: 0, maintenancePerHour: 0 });
  await loc('saveFilament', Object.assign({}, f, { pricePerKg: 1000 }));
  const q = await loc('calculate', { filamentId: f.id, weightG: 100, hours: 2, minutes: 0 });
  const base = 100 + 0.12 * 2 * 10 + (65000 / 3000) * 2;
  const total = base * 1.08;
  assert.equal(q.totalCost, Math.round(total * 100) / 100);
  const margin = 15 + 25 * Math.exp(-total / 5000);
  assert.equal(q.suggestedPrice, Math.round(total / (1 - margin / 100) * 100) / 100);
});

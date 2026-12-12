import test from 'node:test';
import assert from 'node:assert/strict';
import { createApi, DB_KEY } from '../src/local-api.js';

const mem = () => { const m = new Map(); return { m, getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };

async function seed(api) {
  const st = await api.api('getState');
  const f = st.data.filaments[0];
  await api.api('saveSettings', { electricityRate: 5 });
  await api.api('saveFilament', Object.assign({}, f, { pricePerKg: 2000 }));
  await api.api('saveOrder', { customerName: 'Ali', phone: '1', date: '2026-12-01', paidAmount: 50, items: [{ name: 'Vase', filamentId: f.id, weightG: 100, hours: 2, minutes: 0, quantity: 1, unitPrice: '' }] });
  await api.api('saveExpense', { date: '2026-12-02', category: 'tools', amount: 300 });
  return f;
}

test('البيانات تبقى بعد إعادة تشغيل التطبيق (نفس التخزين)', async () => {
  const s = mem();
  const a = createApi({ storage: s });
  await seed(a);
  const before = await a.api('getState');
  const b = createApi({ storage: s }); // "تشغيل جديد"
  const after = await b.api('getState');
  assert.deepEqual(after.data, before.data);
  assert.equal(after.settings.electricityRate, 5);
  assert.equal(after.data.orders.length, 1);
});

test('العمليات ذرّية: فشل عنصر في الطلب لا يترك زبوناً/طلباً نصف محفوظ', async () => {
  const s = mem(); const a = createApi({ storage: s });
  const f = await seed(a);
  const before = await a.api('getState');
  await assert.rejects(a.api('saveOrder', { customerName: 'NewGuy', date: '2026-12-03', items: [
    { name: 'ok', filamentId: f.id, weightG: 10, hours: 1, minutes: 0, quantity: 1, unitPrice: '' },
    { name: 'bad', filamentId: f.id, weightG: 10, hours: 1, minutes: 0, quantity: 0, unitPrice: '' }] }), /Quantity/);
  const after = await a.api('getState');
  assert.deepEqual(after.data, before.data);
  assert.equal(after.data.customers.some(c => c.name === 'NewGuy'), false);
});

test('النسخة الاحتياطية: تصدير ثم استيراد في تطبيق جديد يعطي نفس البيانات', async () => {
  const a = createApi({ storage: mem() }); await seed(a);
  const backup = await a.api('exportData');
  const text = JSON.stringify(backup); // ما يُحفظ في ملف JSON
  const b = createApi({ storage: mem() });
  const r = await b.api('importData', { backup: JSON.parse(text) });
  assert.equal(r.counts.orders, 1);
  const sb = await b.api('getState');
  assert.deepEqual(sb.data, backup.data);
  assert.deepEqual(sb.settings, backup.settings);
});

test('استيراد نسخة قديمة من Google Sheets (تواريخ ISO وأرقام نصية) يُطبَّع بشكل سليم', async () => {
  const legacy = { ok: true, version: '0.4.0', account: { email: 'x@y.z' }, spreadsheetUrl: 'https://docs.google.com/..', settings: { currency: 'USD', profitMargin: '35' },
    data: { customers: [{ id: 'c1', name: 'Old', phone: '', notes: '', createdAt: '2026-01-01T00:00:00.000Z' }],
      orders: [{ id: 'I3D-AAAA-BBBB-CCCC', customerId: 'c1', customerName: 'Old', date: '2026-03-15T12:00:00.000Z', status: 'delivered', paymentStatus: 'paid', paidAmount: '100', totalAmount: '100', totalCost: '60', profit: '40', notes: '', createdAt: '' }],
      orderItems: [], filaments: [], suppliers: [], stockMovements: [], expenses: [{ id: 'e1', date: '2026-03-01', category: 'tools', amount: '12.5', notes: 'z', createdAt: '' }], extraGarbage: 5 } };
  const a = createApi({ storage: mem() });
  await a.api('importData', { backup: legacy });
  const st = await a.api('getState');
  assert.equal(st.data.orders[0].date, '2026-03-15');
  assert.equal(st.data.orders[0].totalAmount, 100);
  assert.equal(typeof st.data.expenses[0].amount, 'number');
  assert.equal(st.settings.currency, 'USD');
  assert.equal(st.settings.profitMargin, 35);
  assert.ok(st.data.filaments.length >= 1, 'يضيف أنواع الفيلامنت الافتراضية إن لم تكن في النسخة');
  assert.equal(Object.prototype.hasOwnProperty.call(st.data, 'extraGarbage'), false);
});

test('رفض ملفات غير صالحة عند الاستيراد دون المساس بالبيانات الحالية', async () => {
  const a = createApi({ storage: mem() }); await seed(a);
  const before = await a.api('getState');
  for (const bad of [{}, { hello: 1 }, 'not json', null, { data: { orders: 'x' } }]) {
    await assert.rejects(a.api('importData', { backup: bad }), /غير صالح/);
  }
  assert.deepEqual((await a.api('getState')).data, before.data);
});

test('بيانات تالفة: لا يُمسح شيء بصمت، ويمكن البدء من جديد صراحةً', async () => {
  const s = mem(); s.setItem(DB_KEY, '{broken json');
  const a = createApi({ storage: s });
  await assert.rejects(a.api('getState'), /تالفة/);
  assert.ok([...s.m.keys()].some(k => k.startsWith(DB_KEY + '_corrupt_')), 'تُحفظ نسخة من النص التالف');
  const r = await a.api('resetData');
  assert.equal(r.reset, true);
  const st = await a.api('getState');
  assert.equal(st.data.orders.length, 0);
});

test('امتلاء التخزين: خطأ واضح ولا تتغير الحالة في الذاكرة', async () => {
  const s = mem(); const a = createApi({ storage: s });
  const st0 = await a.api('getState');
  s.setItem = () => { throw new Error('QuotaExceededError'); };
  await assert.rejects(a.api('saveCustomer', { name: 'Zed' }), /تعذر حفظ البيانات/);
  assert.equal((await a.api('getState')).data.customers.length, st0.data.customers.length);
});

test('الإرجاع نسخ مستقلة: تعديل الواجهة للحالة لا يفسد المخزن', async () => {
  const a = createApi({ storage: mem() });
  const st = await a.api('getState');
  st.data.filaments[0].name = 'HACKED'; st.settings.currency = 'EUR';
  const st2 = await a.api('getState');
  assert.notEqual(st2.data.filaments[0].name, 'HACKED');
  assert.equal(st2.settings.currency, 'DZD');
});

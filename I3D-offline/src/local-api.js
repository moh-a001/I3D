/**
 * I3D – محرك البيانات المحلي (Offline)
 *
 * هذا الملف هو النسخة المحلية من Code.gs الأصلي (Google Apps Script):
 * نفس الجداول، نفس عمليات التحقق، ونفس معادلات التسعير، لكن بدل Google Sheets
 * يتم الحفظ في ذاكرة الجهاز (localStorage داخل التطبيق) بدون أي اتصال بالإنترنت.
 *
 * واجهة الاستخدام لم تتغير: api(action, payload) تعيد Promise بنفس شكل الردود السابقة.
 */

export const I3D_VERSION = '0.6.0';
export const DB_KEY = 'I3D_DB_v1';

export const TABLES = {
  Customers: ['id', 'name', 'phone', 'notes', 'createdAt'],
  Orders: ['id', 'customerId', 'customerName', 'date', 'status', 'paymentStatus', 'paidAmount', 'totalAmount', 'totalCost', 'profit', 'notes', 'createdAt'],
  OrderItems: ['id', 'orderId', 'name', 'filamentId', 'filamentName', 'weightG', 'hours', 'minutes', 'quantity', 'unitCost', 'unitPrice', 'lineCost', 'lineTotal', 'lineProfit'],
  Filaments: ['id', 'name', 'material', 'color', 'pricePerKg', 'stockG', 'lowStockG', 'supplierId', 'updatedAt'],
  Suppliers: ['id', 'name', 'phone', 'email', 'notes', 'createdAt'],
  StockMovements: ['id', 'date', 'filamentId', 'filamentName', 'type', 'quantityG', 'unitPricePerKg', 'totalCost', 'supplierId', 'supplierName', 'notes'],
  Expenses: ['id', 'date', 'category', 'amount', 'notes', 'createdAt']
};
// اسم الجدول -> مفتاحه في الحالة (state.data.*)
const KEY = {
  Customers: 'customers', Orders: 'orders', OrderItems: 'orderItems', Filaments: 'filaments',
  Suppliers: 'suppliers', StockMovements: 'stockMovements', Expenses: 'expenses'
};
const NUMERIC_COLS = {
  Orders: ['paidAmount', 'totalAmount', 'totalCost', 'profit'],
  OrderItems: ['weightG', 'hours', 'minutes', 'quantity', 'unitCost', 'unitPrice', 'lineCost', 'lineTotal', 'lineProfit'],
  Filaments: ['pricePerKg', 'stockG', 'lowStockG'],
  StockMovements: ['quantityG', 'unitPricePerKg', 'totalCost'],
  Expenses: ['amount']
};
const DATE_COLS = { Orders: 'date', StockMovements: 'date', Expenses: 'date' };

export const DEFAULT_SETTINGS = {
  currency: 'DZD', language: 'ar', theme: 'dark',
  profitMargin: 40, minimumProfitMargin: 15, profitDecayScale: 5000,
  electricityRate: 0, printerPowerW: 120,
  printerName: 'Anycubic Kobra 2', printerCost: 65000,
  printerLifetimeHours: 3000, maintenancePerHour: 0,
  wastePercent: 8, laborPerHour: 0, packagingCost: 0,
  defaultFilamentId: ''
};
const NUMERIC_RANGES = {
  profitMargin: [0, 94.99], minimumProfitMargin: [0, 94.99], profitDecayScale: [1, 1000000000],
  electricityRate: [0, 1000000], printerPowerW: [0, 10000],
  printerCost: [0, 10000000000], printerLifetimeHours: [0.01, 10000000],
  maintenancePerHour: [0, 10000000], wastePercent: [0, 100],
  laborPerHour: [0, 10000000], packagingCost: [0, 10000000]
};
const ORDER_STATUSES = ['new', 'production', 'completed', 'delivered', 'cancelled'];
const EXPENSE_CATEGORIES = ['maintenance', 'shipping', 'tools', 'other'];
const READ_ONLY = new Set(['getState', 'calculate', 'exportData']);

/* ------------------------------------------------------------------ */
/* أدوات مساعدة                                                        */
/* ------------------------------------------------------------------ */
const clone = v => JSON.parse(JSON.stringify(v));

function defaultUuid() {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  const b = new Uint8Array(16);
  if (c && c.getRandomValues) c.getRandomValues(b); else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function round2_(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
function profitMarginForCost_(cost, settings) {
  const maximum = Number(settings.profitMargin);
  const minimum = Number(settings.minimumProfitMargin);
  const scale = Math.max(1, Number(settings.profitDecayScale));
  const margin = minimum + (maximum - minimum) * Math.exp(-Math.max(0, Number(cost) || 0) / scale);
  return Math.max(minimum, Math.min(maximum, margin));
}
function today_() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
}
function required_(value, label, maxLength) {
  const s = String(value === undefined || value === null ? '' : value).trim();
  if (!s) throw new Error(label + ' is required.');
  if (maxLength && s.length > maxLength) throw new Error(label + ' is too long.');
  return s;
}
function nonNegative_(value, label) {
  const n = Number(value);
  if (!isFinite(n) || n < 0) throw new Error(label + ' must be a non-negative number.');
  return n;
}
function boundedNonNegative_(value, label, max) {
  const n = nonNegative_(value, label);
  if (n > max) throw new Error(label + ' exceeds the allowed maximum.');
  return n;
}
function validateDate_(value) {
  const date = String(value || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Date must use YYYY-MM-DD format.');
  const parts = date.split('-').map(Number);
  const test = new Date(parts[0], parts[1] - 1, parts[2]);
  if (test.getFullYear() !== parts[0] || test.getMonth() !== parts[1] - 1 || test.getDate() !== parts[2]) throw new Error('Date is not valid.');
  return date;
}
function validateOrderStatus_(value) {
  const status = String(value || '');
  if (ORDER_STATUSES.indexOf(status) === -1) throw new Error('Order status is not supported.');
  return status;
}
function safeErrorMessage_(err) {
  const message = err && err.message ? String(err.message) : String(err || 'Unknown error');
  return message.slice(0, 300);
}

/** يحوّل كائناً إلى صف بالأعمدة المعرّفة فقط (نفس سلوك appendObject_ الأصلي) */
function rowOf_(table, obj) {
  const row = {};
  TABLES[table].forEach(h => { row[h] = obj[h] === undefined || obj[h] === null ? '' : obj[h]; });
  return row;
}
function append_(db, table, obj) { db[KEY[table]].push(rowOf_(table, obj)); }
function update_(db, table, id, obj) {
  const list = db[KEY[table]];
  const index = list.findIndex(v => String(v.id) === String(id));
  if (index < 0) throw new Error('Record not found.');
  list[index] = rowOf_(table, obj);
}

/* ------------------------------------------------------------------ */
/* الإعدادات                                                           */
/* ------------------------------------------------------------------ */
function normalizeSettings_(s) {
  const out = Object.assign({}, DEFAULT_SETTINGS, s || {});
  Object.keys(NUMERIC_RANGES).forEach(key => {
    const n = Number(out[key]);
    const [min, max] = NUMERIC_RANGES[key];
    if (!isFinite(n) || n < min || n > max) out[key] = DEFAULT_SETTINGS[key]; else out[key] = n;
  });
  if (out.minimumProfitMargin > out.profitMargin) out.minimumProfitMargin = Math.min(DEFAULT_SETTINGS.minimumProfitMargin, out.profitMargin);
  if (['ar', 'en'].indexOf(out.language) === -1) out.language = DEFAULT_SETTINGS.language;
  if (['dark', 'light', 'system'].indexOf(out.theme) === -1) out.theme = DEFAULT_SETTINGS.theme;
  if (['DZD', 'USD', 'EUR'].indexOf(out.currency) === -1) out.currency = DEFAULT_SETTINGS.currency;
  out.printerName = String(out.printerName || DEFAULT_SETTINGS.printerName).slice(0, 80);
  out.defaultFilamentId = String(out.defaultFilamentId || '').slice(0, 100);
  return out;
}
const readSettings_ = db => normalizeSettings_(Object.assign({}, DEFAULT_SETTINGS, db.settings || {}));

/* ------------------------------------------------------------------ */
/* المصنع: createApi                                                   */
/* ------------------------------------------------------------------ */
export function createApi(options = {}) {
  const storage = options.storage || globalThis.localStorage;
  const uuid = options.uuid || defaultUuid;
  let cache = null;

  function freshDb() {
    const now = new Date().toISOString();
    const db = {
      schema: 1, settings: Object.assign({}, DEFAULT_SETTINGS),
      customers: [], orders: [], orderItems: [], filaments: [], suppliers: [], stockMovements: [], expenses: []
    };
    // نفس البذور الأصلية: PLA+ و PETG
    [['PLA+', 'PLA+', 'Gray'], ['PETG', 'PETG', 'Natural']].forEach(([name, material, color]) => {
      db.filaments.push(rowOf_('Filaments', { id: uuid(), name, material, color, pricePerKg: 0, stockG: 0, lowStockG: 250, supplierId: '', updatedAt: now }));
    });
    return db;
  }

  function persist(db) {
    try {
      storage.setItem(DB_KEY, JSON.stringify(db));
    } catch (e) {
      throw new Error('تعذر حفظ البيانات على الجهاز (قد تكون المساحة ممتلئة). صدّر نسخة احتياطية ثم حرّر مساحة وأعد المحاولة.');
    }
    cache = db;
  }

  function load() {
    if (cache) return cache;
    const raw = storage.getItem(DB_KEY);
    if (!raw) {
      const db = freshDb();
      persist(db);
      return db;
    }
    let parsed;
    try { parsed = JSON.parse(raw); } catch (e) { parsed = null; }
    if (!parsed || typeof parsed !== 'object') {
      // لا نستبدل بياناتك بصمت: ننسخ النص التالف أولاً ثم نُبلغ المستخدم
      try { storage.setItem(DB_KEY + '_corrupt_' + Date.now(), raw); } catch (e) { /* ignore */ }
      throw new Error('بيانات التطبيق المحلية تالفة. لم نحذف شيئاً. يمكنك استيراد نسخة احتياطية أو مسح البيانات والبدء من جديد.');
    }
    // ضمان وجود كل الجداول
    Object.keys(KEY).forEach(t => { if (!Array.isArray(parsed[KEY[t]])) parsed[KEY[t]] = []; });
    parsed.settings = readSettings_(parsed);
    cache = parsed;
    return cache;
  }

  /* ---------------- getState ---------------- */
  function getState_(db) {
    const data = {};
    Object.keys(KEY).forEach(t => { data[KEY[t]] = db[KEY[t]]; });
    return {
      ok: true, version: I3D_VERSION,
      account: { email: '', storage: 'local' },
      storageBytes: JSON.stringify(db).length,
      spreadsheetUrl: '', settings: readSettings_(db), data,
      serverTime: new Date().toISOString()
    };
  }

  /* ---------------- settings ---------------- */
  function saveSettings_(db, input) {
    const current = readSettings_(db);
    Object.keys(DEFAULT_SETTINGS).forEach(k => { if (input[k] !== undefined) current[k] = input[k]; });
    Object.keys(NUMERIC_RANGES).forEach(k => {
      const n = Number(current[k]);
      const [min, max] = NUMERIC_RANGES[k];
      if (!isFinite(n) || n < min || n > max) throw new Error('قيمة غير صالحة في الإعداد: ' + k);
      current[k] = n;
    });
    if (current.minimumProfitMargin > current.profitMargin) throw new Error('هامش الربح الأدنى لا يمكن أن يتجاوز الهامش الأقصى.');
    if (['ar', 'en'].indexOf(current.language) === -1) throw new Error('لغة غير مدعومة.');
    if (['dark', 'light', 'system'].indexOf(current.theme) === -1) throw new Error('مظهر غير مدعوم.');
    if (['DZD', 'USD', 'EUR'].indexOf(current.currency) === -1) throw new Error('عملة غير مدعومة.');
    current.printerName = String(current.printerName || '').trim().slice(0, 80);
    current.defaultFilamentId = String(current.defaultFilamentId || '').slice(0, 100);
    db.settings = current;
    return { ok: true, settings: current };
  }

  /* ---------------- filaments ---------------- */
  function saveFilament_(db, p) {
    const id = String(p.id || uuid());
    const existing = db.filaments.find(x => String(x.id) === id);
    const stockG = boundedNonNegative_(p.stockG === undefined ? (existing ? existing.stockG : 0) : p.stockG, 'Stock', 1000000000);
    if (existing && stockG !== Number(existing.stockG)) {
      throw new Error('لتعديل المخزون استخدم تسجيل حركة مخزون؛ لا تغيّر الكمية مباشرة حتى يبقى سجل الحركة صحيحاً.');
    }
    const pricePerKg = boundedNonNegative_(p.pricePerKg, 'Price per kg', 100000000);
    const supplierId = String(p.supplierId || '').slice(0, 100);
    const supplier = supplierId ? db.suppliers.find(x => String(x.id) === supplierId) : null;
    if (supplierId && !supplier) throw new Error('The selected supplier does not exist.');
    const obj = {
      id, name: required_(p.name, 'Filament name', 80),
      material: String(p.material || p.name || '').trim().slice(0, 60),
      color: String(p.color || '').trim().slice(0, 60),
      pricePerKg, stockG,
      lowStockG: boundedNonNegative_(p.lowStockG || 0, 'Low stock threshold', 1000000000),
      supplierId: supplier ? supplier.id : '',
      updatedAt: new Date().toISOString()
    };
    if (existing) {
      update_(db, 'Filaments', id, obj);
    } else {
      append_(db, 'Filaments', obj);
      if (stockG > 0) {
        append_(db, 'StockMovements', {
          id: uuid(), date: today_(), filamentId: id, filamentName: obj.name,
          type: 'in', quantityG: stockG, unitPricePerKg: pricePerKg,
          totalCost: round2_(stockG * pricePerKg / 1000), supplierId: obj.supplierId,
          supplierName: supplier ? supplier.name : '', notes: 'Initial stock'
        });
      }
    }
    return { ok: true, filament: obj };
  }

  function deleteRowById_(db, table, id) {
    if (['Filaments', 'Expenses'].indexOf(table) === -1) throw new Error('This record type cannot be deleted.');
    if (!id) throw new Error('Missing record ID.');
    const list = db[KEY[table]];
    if (table === 'Filaments') {
      const filament = list.find(row => String(row.id) === String(id));
      if (!filament) return { ok: true };
      const usedInOrders = db.orderItems.some(row => String(row.filamentId) === String(id));
      const hasMovements = db.stockMovements.some(row => String(row.filamentId) === String(id));
      if (Number(filament.stockG || 0) > 0 || usedInOrders || hasMovements) {
        throw new Error('لا يمكن حذف هذا النوع لأنه مرتبط بمخزون أو سجل طلبات/حركات. صفّر المخزون واحتفظ بالسجل التاريخي بدلاً من حذفه.');
      }
    }
    const index = list.findIndex(v => String(v.id) === String(id));
    if (index >= 0) list.splice(index, 1);
    return { ok: true };
  }

  /* ---------------- customers / suppliers ---------------- */
  function saveCustomer_(db, p) {
    const obj = {
      id: p.id || uuid(), name: required_(p.name, 'Customer name', 120),
      phone: String(p.phone || '').trim().slice(0, 40), notes: String(p.notes || '').slice(0, 1000),
      createdAt: p.createdAt || new Date().toISOString()
    };
    if (db.customers.some(x => String(x.id) === String(obj.id))) update_(db, 'Customers', obj.id, obj); else append_(db, 'Customers', obj);
    return { ok: true, customer: obj };
  }

  function saveSupplier_(db, p) {
    const obj = {
      id: p.id || uuid(), name: required_(p.name, 'Supplier name', 120),
      phone: String(p.phone || '').trim().slice(0, 40), email: String(p.email || '').trim().slice(0, 254),
      notes: String(p.notes || '').slice(0, 1000), createdAt: p.createdAt || new Date().toISOString()
    };
    if (db.suppliers.some(x => String(x.id) === String(obj.id))) update_(db, 'Suppliers', obj.id, obj); else append_(db, 'Suppliers', obj);
    return { ok: true, supplier: obj };
  }

  /* ---------------- calculator ---------------- */
  function calculateQuote_(db, p) {
    const settings = readSettings_(db);
    const filament = db.filaments.find(x => String(x.id) === String(p.filamentId || settings.defaultFilamentId));
    if (!filament) throw new Error('Choose a filament in the calculator.');
    if (Number(filament.pricePerKg || 0) <= 0) throw new Error('Set a positive price for this filament before calculating or saving an order.');
    const weight = boundedNonNegative_(p.weightG, 'Weight', 1000000);
    const hours = boundedNonNegative_(p.hours || 0, 'Hours', 10000);
    const minutes = boundedNonNegative_(p.minutes || 0, 'Minutes', 59);
    const timeHours = hours + minutes / 60;
    if (weight <= 0) throw new Error('Weight must be greater than zero.');
    if (timeHours <= 0) throw new Error('Print time must be greater than zero.');
    const laborMinutes = boundedNonNegative_(p.laborMinutes || 0, 'Labor minutes', 100000);
    const material = weight * Number(filament.pricePerKg || 0) / 1000;
    const electricity = (Number(settings.printerPowerW) / 1000) * timeHours * Number(settings.electricityRate);
    const depreciation = Number(settings.printerCost) / Number(settings.printerLifetimeHours) * timeHours;
    const maintenance = Number(settings.maintenancePerHour) * timeHours;
    const labor = Number(settings.laborPerHour) * laborMinutes / 60;
    const packaging = Number(settings.packagingCost);
    const base = material + electricity + depreciation + maintenance + labor + packaging;
    const waste = base * Number(settings.wastePercent) / 100;
    const totalCost = base + waste;
    const marginPercent = profitMarginForCost_(totalCost, settings);
    const suggestedPrice = totalCost / (1 - marginPercent / 100);
    return {
      ok: true, filamentId: filament.id, filamentName: filament.name,
      weightG: weight, timeHours,
      breakdown: {
        material: round2_(material), electricity: round2_(electricity), depreciation: round2_(depreciation),
        maintenance: round2_(maintenance), labor: round2_(labor), packaging: round2_(packaging), waste: round2_(waste)
      },
      totalCost: round2_(totalCost), suggestedPrice: round2_(suggestedPrice),
      profit: round2_(suggestedPrice - totalCost), marginPercent: round2_(marginPercent)
    };
  }

  /* ---------------- orders ---------------- */
  function generateOrderId_(db) {
    const existing = new Set(db.orders.map(o => String(o.id)));
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (let attempt = 0; attempt < 30; attempt++) {
      const raw = uuid().replace(/-/g, '').toUpperCase();
      let code = '';
      for (let i = 0; i < 12; i++) code += alphabet[parseInt(raw[i], 16) % alphabet.length];
      const id = 'I3D-' + code.slice(0, 4) + '-' + code.slice(4, 8) + '-' + code.slice(8, 12);
      if (!existing.has(id)) return id;
    }
    throw new Error('Could not generate a unique order ID. Please try again.');
  }

  function saveOrder_(db, p) {
    const requestedCustomerId = String(p.customerId || '').trim();
    const customerName = String(p.customerName || '').trim();
    const date = validateDate_(p.date || today_());
    const status = validateOrderStatus_(p.status || 'new');
    const items = Array.isArray(p.items) ? p.items : [];
    if (!items.length) throw new Error('Add at least one item to the order.');
    if (items.length > 100) throw new Error('An order cannot contain more than 100 different items.');
    let customer = null, newCustomer = false, updateCustomer = false;
    if (requestedCustomerId) {
      customer = db.customers.find(c => String(c.id) === requestedCustomerId);
      if (!customer) throw new Error('The selected customer no longer exists. Refresh the page and choose a customer again.');
    } else {
      const validatedName = required_(customerName, 'Customer name', 120);
      customer = db.customers.find(c => String(c.name).trim().toLowerCase() === validatedName.toLowerCase());
      if (!customer) {
        customer = { id: uuid(), name: validatedName, phone: String(p.phone || '').trim().slice(0, 40), notes: '', createdAt: new Date().toISOString() };
        newCustomer = true;
      }
    }
    if (!newCustomer && p.phone && !customer.phone) {
      customer.phone = String(p.phone).trim().slice(0, 40);
      updateCustomer = true;
    }
    const orderId = generateOrderId_(db);
    let totalAmount = 0, totalCost = 0;
    const itemRows = [];
    items.forEach(item => {
      const quote = calculateQuote_(db, {
        filamentId: item.filamentId, weightG: item.weightG, hours: item.hours,
        minutes: item.minutes, laborMinutes: item.laborMinutes || 0
      });
      const qtyRaw = Number(item.quantity === undefined || item.quantity === '' ? 1 : item.quantity);
      if (!isFinite(qtyRaw) || qtyRaw < 1 || qtyRaw > 10000 || Math.floor(qtyRaw) !== qtyRaw) throw new Error('Quantity must be a whole number from 1 to 10,000.');
      const qty = qtyRaw;
      const unitPrice = item.unitPrice !== '' && item.unitPrice !== null && item.unitPrice !== undefined
        ? boundedNonNegative_(item.unitPrice, 'Unit price', 1000000000)
        : quote.suggestedPrice;
      const lineCost = quote.totalCost * qty;
      const lineTotal = unitPrice * qty;
      totalAmount += lineTotal;
      totalCost += lineCost;
      itemRows.push({
        id: uuid(), orderId, name: required_(item.name, 'Item name', 120),
        filamentId: quote.filamentId, filamentName: quote.filamentName,
        weightG: Number(item.weightG), hours: Number(item.hours || 0), minutes: Number(item.minutes || 0),
        quantity: qty, unitCost: quote.totalCost, unitPrice: round2_(unitPrice),
        lineCost: round2_(lineCost), lineTotal: round2_(lineTotal), lineProfit: round2_(lineTotal - lineCost)
      });
    });
    const paidAmount = Math.min(boundedNonNegative_(p.paidAmount || 0, 'Paid amount', 1000000000), totalAmount);
    if (newCustomer) append_(db, 'Customers', customer);
    else if (updateCustomer) update_(db, 'Customers', customer.id, customer);
    const order = {
      id: orderId, customerId: customer.id, customerName: customer.name, date, status,
      paymentStatus: paidAmount >= totalAmount ? 'paid' : (paidAmount > 0 ? 'partial' : 'unpaid'),
      paidAmount: round2_(paidAmount), totalAmount: round2_(totalAmount), totalCost: round2_(totalCost),
      profit: round2_(totalAmount - totalCost), notes: String(p.notes || '').slice(0, 2000),
      createdAt: new Date().toISOString()
    };
    append_(db, 'Orders', order);
    itemRows.forEach(row => append_(db, 'OrderItems', row));
    return { ok: true, order, items: itemRows };
  }

  function updateOrder_(db, p) {
    const order = db.orders.find(x => String(x.id) === String(p.id));
    if (!order) throw new Error('Order not found.');
    if (p.status !== undefined) order.status = validateOrderStatus_(p.status);
    if (p.paidAmount !== undefined) {
      order.paidAmount = Math.min(boundedNonNegative_(p.paidAmount, 'Paid amount', 1000000000), Number(order.totalAmount));
      order.paymentStatus = order.paidAmount >= Number(order.totalAmount) ? 'paid' : (order.paidAmount > 0 ? 'partial' : 'unpaid');
    }
    update_(db, 'Orders', order.id, order);
    return { ok: true, order };
  }

  /* ---------------- stock / expenses ---------------- */
  function addStock_(db, p) {
    const filament = db.filaments.find(x => String(x.id) === String(p.filamentId));
    if (!filament) throw new Error('Choose a filament.');
    const qty = Number(p.quantityG);
    if (!isFinite(qty) || qty === 0 || Math.abs(qty) > 1000000000) throw new Error('Quantity must be a non-zero number within the allowed range.');
    const type = qty > 0 ? 'in' : 'out';
    const supplierId = String(p.supplierId || '');
    const supplier = supplierId ? db.suppliers.find(x => String(x.id) === supplierId) : null;
    if (supplierId && !supplier) throw new Error('The selected supplier does not exist.');
    if (type === 'out' && supplier) throw new Error('A supplier can only be attached to an incoming stock movement.');
    const unitPrice = boundedNonNegative_(p.unitPricePerKg === '' || p.unitPricePerKg === undefined ? filament.pricePerKg : p.unitPricePerKg, 'Price per kg', 100000000);
    const nextStock = Number(filament.stockG || 0) + qty;
    if (nextStock < 0) throw new Error('This movement would make stock negative.');
    const movement = {
      id: uuid(), date: validateDate_(p.date || today_()), filamentId: filament.id,
      filamentName: filament.name, type, quantityG: qty, unitPricePerKg: unitPrice,
      totalCost: round2_(Math.abs(qty) * unitPrice / 1000),
      supplierId: supplier ? supplier.id : '', supplierName: supplier ? supplier.name : '',
      notes: String(p.notes || '').slice(0, 1000)
    };
    filament.stockG = nextStock;
    if (type === 'in' && unitPrice > 0) filament.pricePerKg = unitPrice;
    filament.updatedAt = new Date().toISOString();
    update_(db, 'Filaments', filament.id, filament);
    append_(db, 'StockMovements', movement);
    return { ok: true, movement, filament };
  }

  function saveExpense_(db, p) {
    const id = String(p.id || uuid());
    const existing = db.expenses.find(x => String(x.id) === id);
    const category = required_(p.category, 'Expense category', 40);
    if (EXPENSE_CATEGORIES.indexOf(category) === -1) throw new Error('Expense category is not supported.');
    const obj = {
      id, date: validateDate_(p.date || (existing && existing.date) || today_()),
      category, amount: boundedNonNegative_(p.amount, 'Expense amount', 1000000000),
      notes: String(p.notes || '').slice(0, 2000),
      createdAt: (existing && existing.createdAt) || p.createdAt || new Date().toISOString()
    };
    if (existing) update_(db, 'Expenses', id, obj); else append_(db, 'Expenses', obj);
    return { ok: true, expense: obj };
  }

  /* ---------------- استيراد / مسح ---------------- */
  function normDate_(v) {
    const s = String(v === undefined || v === null ? '' : v);
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    // نسخ Google Sheets القديمة قد تحوي تاريخاً بصيغة ISO كاملة
    if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
      const d = new Date(s);
      if (!isNaN(d)) return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
    }
    return s.slice(0, 10);
  }

  /** يقبل ملف النسخة الاحتياطية (JSON) المُصدَّر من هذه النسخة أو من نسخة Google Sheets القديمة */
  function importData_(db, payload) {
    let src = payload && (payload.backup || payload);
    if (typeof src === 'string') { try { src = JSON.parse(src); } catch (e) { src = null; } }
    const data = src && typeof src === 'object' ? (src.data && typeof src.data === 'object' ? src.data : src) : null;
    const known = data ? Object.keys(KEY).filter(t => Array.isArray(data[KEY[t]])) : [];
    if (!known.length) throw new Error('ملف النسخة الاحتياطية غير صالح: لم نجد أي جداول بيانات I3D.');
    const next = { schema: 1, settings: normalizeSettings_(src.settings), customers: [], orders: [], orderItems: [], filaments: [], suppliers: [], stockMovements: [], expenses: [] };
    const counts = {};
    Object.keys(KEY).forEach(table => {
      const list = Array.isArray(data[KEY[table]]) ? data[KEY[table]] : [];
      const rows = [];
      list.forEach(rec => {
        if (!rec || typeof rec !== 'object') return;
        const row = rowOf_(table, rec);
        if (row.id === '' || row.id === undefined) return;
        row.id = String(row.id);
        (NUMERIC_COLS[table] || []).forEach(c => { const n = Number(row[c]); row[c] = isFinite(n) ? n : 0; });
        if (DATE_COLS[table]) row[DATE_COLS[table]] = normDate_(row[DATE_COLS[table]]);
        rows.push(row);
      });
      next[KEY[table]] = rows;
      counts[KEY[table]] = rows.length;
    });
    if (!next.filaments.length) next.filaments = freshDb().filaments;
    Object.keys(KEY).forEach(t => { db[KEY[t]] = next[KEY[t]]; });
    db.settings = next.settings;
    return { ok: true, counts };
  }

  function resetData_(db) {
    const f = freshDb();
    Object.keys(f).forEach(k => { db[k] = f[k]; });
    return { ok: true, reset: true };
  }

  /* ---------------- الموزّع ---------------- */
  const handlers = {
    getState: db => getState_(db),
    exportData: db => getState_(db),
    calculate: (db, p) => calculateQuote_(db, p),
    saveSettings: saveSettings_,
    saveFilament: saveFilament_,
    deleteFilament: (db, p) => deleteRowById_(db, 'Filaments', p.id),
    saveCustomer: saveCustomer_,
    saveSupplier: saveSupplier_,
    saveOrder: saveOrder_,
    updateOrder: updateOrder_,
    deleteOrder: (db, p) => deleteOrder_(db, p.id),
    addStock: addStock_,
    saveExpense: saveExpense_,
    deleteExpense: (db, p) => deleteRowById_(db, 'Expenses', p.id),
    importData: importData_,
    resetData: resetData_,
    disconnectDatabase: resetData_ // اسم قديم للتوافق
  };

  /**
   * api(action, payload) → Promise
   * - كل عملية كتابة تعمل على نسخة عمل ثم تُحفظ دفعة واحدة، فإن فشل أي تحقق لا يتغير شيء.
   */
  async function api(action, payload) {
    payload = payload || {};
    try {
      const handler = handlers[action];
      if (!handler) throw new Error('Unknown action.');
      let db;
      if (action === 'resetData' || action === 'disconnectDatabase') {
        db = freshDb(); // يعمل حتى لو كانت البيانات القديمة تالفة
      } else {
        db = clone(load());
      }
      const result = handler(db, payload);
      if (!READ_ONLY.has(action)) persist(db);
      return clone(result);
    } catch (err) {
      return Promise.reject(new Error(safeErrorMessage_(err)));
    }
  }

  return { api, version: I3D_VERSION };
}

  function deleteOrder_(db, id) {
    const orderId = required_(id, 'Order ID', 100);
    const index = db.orders.findIndex(order => String(order.id) === orderId);
    if (index < 0) throw new Error('Order not found.');
    db.orders.splice(index, 1);
    const before = db.orderItems.length;
    db.orderItems = db.orderItems.filter(item => String(item.orderId) !== orderId);
    return { ok: true, deleted: true, itemsDeleted: before - db.orderItems.length };
  }

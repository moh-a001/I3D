/**
 * I3D - 3D Printing Business Manager
 * Storage model: one Google Spreadsheet per Google account.
 * Deployment: Execute as USER_ACCESSING; access ANYONE (logged-in Google users).
 *
 * Security note: this script deliberately does not use DriveApp's broad Drive scope.
 * A user can open/delete their own spreadsheet directly in Google Drive.
 */
const I3D_VERSION = '0.5.0';
const DB_PROPERTY = 'I3D_DATABASE_SPREADSHEET_ID';
const TABLES = {
  Settings: ['key', 'value'],
  Customers: ['id', 'name', 'phone', 'notes', 'createdAt'],
  Orders: ['id', 'customerId', 'customerName', 'date', 'status', 'paymentStatus', 'paidAmount', 'totalAmount', 'totalCost', 'profit', 'notes', 'createdAt'],
  OrderItems: ['id', 'orderId', 'name', 'filamentId', 'filamentName', 'weightG', 'hours', 'minutes', 'quantity', 'unitCost', 'unitPrice', 'lineCost', 'lineTotal', 'lineProfit'],
  Filaments: ['id', 'name', 'material', 'color', 'pricePerKg', 'stockG', 'lowStockG', 'supplierId', 'updatedAt'],
  Suppliers: ['id', 'name', 'phone', 'email', 'notes', 'createdAt'],
  StockMovements: ['id', 'date', 'filamentId', 'filamentName', 'type', 'quantityG', 'unitPricePerKg', 'totalCost', 'supplierId', 'supplierName', 'notes'],
  Expenses: ['id', 'date', 'category', 'amount', 'notes', 'createdAt']
};
const DEFAULT_SETTINGS = {
  currency: 'DZD', language: 'ar', theme: 'dark',
  profitMargin: 40, minimumProfitMargin: 15, profitDecayScale: 5000,
  electricityRate: 0, printerPowerW: 120,
  printerName: 'Anycubic Kobra 2', printerCost: 65000,
  printerLifetimeHours: 3000, maintenancePerHour: 0,
  wastePercent: 8, laborPerHour: 0, packagingCost: 0,
  defaultFilamentId: ''
};
const ORDER_STATUSES = ['new', 'production', 'completed', 'delivered', 'cancelled'];
const EXPENSE_CATEGORIES = ['maintenance', 'shipping', 'tools', 'other'];

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('I3D – 3D Printing Manager')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
}

/** All RPC calls share a per-user lock. This protects first-run DB creation and multi-step writes. */
function api(action, payload) {
  payload = payload || {};
  let lock;
  try {
    lock = LockService.getUserLock();
    lock.waitLock(20000);
    switch (action) {
      case 'getState': return getState_();
      case 'calculate': return calculateQuote_(payload);
      case 'saveSettings': return saveSettings_(payload);
      case 'saveFilament': return saveFilament_(payload);
      case 'deleteFilament': return deleteRowById_('Filaments', payload.id);
      case 'saveCustomer': return saveCustomer_(payload);
      case 'saveSupplier': return saveSupplier_(payload);
      case 'saveOrder': return saveOrder_(payload);
      case 'updateOrder': return updateOrder_(payload);
      case 'deleteOrder': return deleteOrder_(payload.id);
      case 'addStock': return addStock_(payload);
      case 'saveExpense': return saveExpense_(payload);
      case 'deleteExpense': return deleteRowById_('Expenses', payload.id);
      case 'exportData': return getState_();
      case 'disconnectDatabase': return disconnectDatabase_();
      default: throw new Error('Unknown action.');
    }
  } catch (err) {
    return { ok: false, error: safeErrorMessage_(err) };
  } finally {
    if (lock && lock.hasLock()) lock.releaseLock();
  }
}

function safeErrorMessage_(err) {
  const message = err && err.message ? String(err.message) : String(err || 'Unknown error');
  // Avoid returning long stack traces or internal identifiers to the browser.
  return message.slice(0, 300);
}

function getState_() {
  const db = getDatabase_();
  const settings = readSettings_(db);
  const data = {};
  Object.keys(TABLES).forEach(name => {
    if (name !== 'Settings') data[name.charAt(0).toLowerCase() + name.slice(1)] = readObjects_(db, name);
  });
  let email = '';
  try { email = Session.getActiveUser().getEmail() || ''; } catch (e) {}
  return {
    ok: true, version: I3D_VERSION,
    account: { email: email, storage: 'Google Sheets' },
    spreadsheetUrl: db.getUrl(), settings: settings, data: data,
    serverTime: new Date().toISOString()
  };
}

/** Never silently replace a stored DB pointer after a temporary access/API error. */
function getDatabase_() {
  const props = PropertiesService.getUserProperties();
  const storedId = props.getProperty(DB_PROPERTY);
  if (storedId) {
    try {
      const existing = SpreadsheetApp.openById(storedId);
      ensureTables_(existing);
      return existing;
    } catch (e) {
      throw new Error('تعذر فتح ملف بيانات I3D المرتبط بهذا الحساب. لم ننشئ ملفاً بديلاً ولم نستبدل بياناتك. تحقق من وجود جدول البيانات وصلاحية حسابك ثم أعد المحاولة.');
    }
  }
  const ss = SpreadsheetApp.create('I3D - My 3D Printing Data');
  ensureTables_(ss);
  props.setProperty(DB_PROPERTY, ss.getId());
  return ss;
}

function ensureTables_(ss) {
  if (!ss.getSheetByName('Settings') && ss.getSheetByName('Sheet1')) ss.getSheetByName('Sheet1').setName('Settings');
  Object.keys(TABLES).forEach(name => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    const headers = TABLES[name];
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, headers.length).setValues([headers]);
      sh.setFrozenRows(1);
      sh.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#142235').setFontColor('#ffffff');
      return;
    }
    const actual = sh.getRange(1, 1, 1, headers.length).getValues()[0].map(String);
    if (headers.some((header, index) => actual[index] !== header)) {
      throw new Error('بنية ورقة البيانات غير متوافقة: ' + name + '. لا تعدّل عناوين الأعمدة يدوياً.');
    }
  });
  const settingsSh = ss.getSheetByName('Settings');
  if (settingsSh.getLastRow() < 2) {
    settingsSh.getRange(2, 1, 1, 2).setValues([['config', JSON.stringify(DEFAULT_SETTINGS)]]);
  }
  const filamentsSh = ss.getSheetByName('Filaments');
  if (filamentsSh.getLastRow() < 2) {
    const now = new Date().toISOString();
    const seeds = [
      [Utilities.getUuid(), 'PLA+', 'PLA+', 'Gray', 0, 0, 250, '', now],
      [Utilities.getUuid(), 'PETG', 'PETG', 'Natural', 0, 0, 250, '', now]
    ];
    filamentsSh.getRange(2, 1, seeds.length, TABLES.Filaments.length).setValues(seeds);
  }
}

function readSettings_(ss) {
  const sh = ss.getSheetByName('Settings');
  const raw = sh.getRange(2, 2).getValue();
  let value = {};
  try { value = raw ? JSON.parse(raw) : {}; } catch (e) {}
  const merged = Object.assign({}, DEFAULT_SETTINGS, value || {});
  return normalizeSettings_(merged);
}

function normalizeSettings_(s) {
  const out = Object.assign({}, DEFAULT_SETTINGS, s || {});
  const numericRanges = {
    profitMargin: [0, 94.99], minimumProfitMargin: [0, 94.99], profitDecayScale: [1, 1000000000],
    electricityRate: [0, 1000000], printerPowerW: [0, 10000],
    printerCost: [0, 10000000000], printerLifetimeHours: [0.01, 10000000],
    maintenancePerHour: [0, 10000000], wastePercent: [0, 100],
    laborPerHour: [0, 10000000], packagingCost: [0, 10000000]
  };
  Object.keys(numericRanges).forEach(key => {
    const n = Number(out[key]);
    const range = numericRanges[key];
    if (!isFinite(n) || n < range[0] || n > range[1]) out[key] = DEFAULT_SETTINGS[key];
    else out[key] = n;
  });
  if (out.minimumProfitMargin > out.profitMargin) out.minimumProfitMargin = Math.min(DEFAULT_SETTINGS.minimumProfitMargin, out.profitMargin);
  if (['ar', 'en'].indexOf(out.language) === -1) out.language = DEFAULT_SETTINGS.language;
  if (['dark', 'light', 'system'].indexOf(out.theme) === -1) out.theme = DEFAULT_SETTINGS.theme;
  if (['DZD', 'USD', 'EUR'].indexOf(out.currency) === -1) out.currency = DEFAULT_SETTINGS.currency;
  out.printerName = String(out.printerName || DEFAULT_SETTINGS.printerName).slice(0, 80);
  out.defaultFilamentId = String(out.defaultFilamentId || '').slice(0, 100);
  return out;
}

function readObjects_(ss, table) {
  const sh = ss.getSheetByName(table);
  if (!sh || sh.getLastRow() < 2) return [];
  const headers = TABLES[table];
  const values = sh.getRange(2, 1, sh.getLastRow() - 1, headers.length).getValues();
  return values.filter(row => row.some(v => v !== '' && v !== null)).map(row => {
    const obj = {};
    headers.forEach((h, i) => obj[h] = row[i] instanceof Date ? row[i].toISOString() : row[i]);
    return obj;
  });
}

function appendObject_(ss, table, obj) {
  const headers = TABLES[table];
  const row = headers.map(h => obj[h] === undefined || obj[h] === null ? '' : obj[h]);
  ss.getSheetByName(table).appendRow(row);
}

function updateObject_(ss, table, id, obj) {
  const sh = ss.getSheetByName(table);
  const headers = TABLES[table];
  if (sh.getLastRow() < 2) throw new Error('Record not found.');
  const ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().flat();
  const index = ids.findIndex(v => String(v) === String(id));
  if (index < 0) throw new Error('Record not found.');
  const row = headers.map(h => obj[h] === undefined || obj[h] === null ? '' : obj[h]);
  sh.getRange(index + 2, 1, 1, headers.length).setValues([row]);
}

function deleteRowById_(table, id) {
  if (['Filaments', 'Expenses'].indexOf(table) === -1) throw new Error('This record type cannot be deleted.');
  if (!id) throw new Error('Missing record ID.');
  const ss = getDatabase_();
  const sh = ss.getSheetByName(table);
  if (sh.getLastRow() < 2) return { ok: true };
  if (table === 'Filaments') {
    const filament = readObjects_(ss, 'Filaments').find(row => String(row.id) === String(id));
    if (!filament) return { ok: true };
    const usedInOrders = readObjects_(ss, 'OrderItems').some(row => String(row.filamentId) === String(id));
    const hasMovements = readObjects_(ss, 'StockMovements').some(row => String(row.filamentId) === String(id));
    if (Number(filament.stockG || 0) > 0 || usedInOrders || hasMovements) {
      throw new Error('لا يمكن حذف هذا النوع لأنه مرتبط بمخزون أو سجل طلبات/حركات. صفّر المخزون واحتفظ بالسجل التاريخي بدلاً من حذفه.');
    }
  }
  const ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().flat();
  const index = ids.findIndex(v => String(v) === String(id));
  if (index < 0) return { ok: true };
  sh.deleteRow(index + 2);
  return { ok: true };
}

function saveSettings_(input) {
  const ss = getDatabase_();
  const current = readSettings_(ss);
  const allowed = Object.keys(DEFAULT_SETTINGS);
  allowed.forEach(k => { if (input[k] !== undefined) current[k] = input[k]; });
  const numericRanges = {
    profitMargin: [0, 94.99], minimumProfitMargin: [0, 94.99], profitDecayScale: [1, 1000000000],
    electricityRate: [0, 1000000], printerPowerW: [0, 10000],
    printerCost: [0, 10000000000], printerLifetimeHours: [0.01, 10000000],
    maintenancePerHour: [0, 10000000], wastePercent: [0, 100],
    laborPerHour: [0, 10000000], packagingCost: [0, 10000000]
  };
  Object.keys(numericRanges).forEach(k => {
    const n = Number(current[k]);
    const [min, max] = numericRanges[k];
    if (!isFinite(n) || n < min || n > max) throw new Error('قيمة غير صالحة في الإعداد: ' + k);
    current[k] = n;
  });
  if (current.minimumProfitMargin > current.profitMargin) throw new Error('هامش الربح الأدنى يجب ألا يتجاوز الهامش الأعلى.');
  if (['ar', 'en'].indexOf(current.language) === -1) throw new Error('لغة غير مدعومة.');
  if (['dark', 'light', 'system'].indexOf(current.theme) === -1) throw new Error('مظهر غير مدعوم.');
  if (['DZD', 'USD', 'EUR'].indexOf(current.currency) === -1) throw new Error('عملة غير مدعومة.');
  current.printerName = String(current.printerName || '').trim().slice(0, 80);
  current.defaultFilamentId = String(current.defaultFilamentId || '').slice(0, 100);
  ss.getSheetByName('Settings').getRange(2, 1, 1, 2).setValues([['config', JSON.stringify(current)]]);
  return { ok: true, settings: current };
}

function saveFilament_(p) {
  const ss = getDatabase_();
  const id = String(p.id || Utilities.getUuid());
  const existing = readObjects_(ss, 'Filaments').find(x => String(x.id) === id);
  const stockG = boundedNonNegative_(p.stockG === undefined ? (existing ? existing.stockG : 0) : p.stockG, 'Stock', 1000000000);
  if (existing && stockG !== Number(existing.stockG)) {
    throw new Error('لتعديل المخزون استخدم تسجيل حركة مخزون؛ لا تغيّر الكمية مباشرة حتى يبقى سجل الحركة صحيحاً.');
  }
  const pricePerKg = boundedNonNegative_(p.pricePerKg, 'Price per kg', 100000000);
  const supplierId = String(p.supplierId || '').slice(0, 100);
  const supplier = supplierId ? readObjects_(ss, 'Suppliers').find(x => String(x.id) === supplierId) : null;
  if (supplierId && !supplier) throw new Error('The selected supplier does not exist.');
  const obj = {
    id: id,
    name: required_(p.name, 'Filament name', 80),
    material: String(p.material || p.name || '').trim().slice(0, 60),
    color: String(p.color || '').trim().slice(0, 60),
    pricePerKg: pricePerKg,
    stockG: stockG,
    lowStockG: boundedNonNegative_(p.lowStockG || 0, 'Low stock threshold', 1000000000),
    supplierId: supplier ? supplier.id : '',
    updatedAt: new Date().toISOString()
  };
  if (existing) {
    updateObject_(ss, 'Filaments', id, obj);
  } else {
    appendObject_(ss, 'Filaments', obj);
    if (stockG > 0) {
      appendObject_(ss, 'StockMovements', {
        id: Utilities.getUuid(), date: today_(), filamentId: id, filamentName: obj.name,
        type: 'in', quantityG: stockG, unitPricePerKg: pricePerKg,
        totalCost: round2_(stockG * pricePerKg / 1000), supplierId: obj.supplierId, supplierName: obj.supplierId ? ((readObjects_(ss, 'Suppliers').find(x => String(x.id) === String(obj.supplierId)) || {}).name || '') : '', notes: 'Initial stock'
      });
    }
  }
  return { ok: true, filament: obj };
}

function saveCustomer_(p) {
  const ss = getDatabase_();
  const obj = {
    id: p.id || Utilities.getUuid(), name: required_(p.name, 'Customer name', 120),
    phone: String(p.phone || '').trim().slice(0, 40), notes: String(p.notes || '').slice(0, 1000),
    createdAt: p.createdAt || new Date().toISOString()
  };
  const exists = readObjects_(ss, 'Customers').some(x => String(x.id) === String(obj.id));
  if (exists) updateObject_(ss, 'Customers', obj.id, obj); else appendObject_(ss, 'Customers', obj);
  return { ok: true, customer: obj };
}

function saveSupplier_(p) {
  const ss = getDatabase_();
  const obj = {
    id: p.id || Utilities.getUuid(), name: required_(p.name, 'Supplier name', 120),
    phone: String(p.phone || '').trim().slice(0, 40), email: String(p.email || '').trim().slice(0, 254),
    notes: String(p.notes || '').slice(0, 1000), createdAt: p.createdAt || new Date().toISOString()
  };
  const exists = readObjects_(ss, 'Suppliers').some(x => String(x.id) === String(obj.id));
  if (exists) updateObject_(ss, 'Suppliers', obj.id, obj); else appendObject_(ss, 'Suppliers', obj);
  return { ok: true, supplier: obj };
}

function profitMarginForCost_(cost, settings) {
  const maximum = Number(settings.profitMargin);
  const minimum = Number(settings.minimumProfitMargin);
  const scale = Math.max(1, Number(settings.profitDecayScale));
  const margin = minimum + (maximum - minimum) * Math.exp(-Math.max(0, Number(cost) || 0) / scale);
  return Math.max(minimum, Math.min(maximum, margin));
}

function calculateQuote_(p) {
  const ss = getDatabase_();
  const settings = readSettings_(ss);
  const filament = readObjects_(ss, 'Filaments').find(x => String(x.id) === String(p.filamentId || settings.defaultFilamentId));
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
  const margin = marginPercent / 100;
  const suggestedPrice = totalCost / (1 - margin);
  return {
    ok: true, filamentId: filament.id, filamentName: filament.name,
    weightG: weight, timeHours: timeHours,
    breakdown: {
      material: round2_(material), electricity: round2_(electricity), depreciation: round2_(depreciation),
      maintenance: round2_(maintenance), labor: round2_(labor), packaging: round2_(packaging), waste: round2_(waste)
    },
    totalCost: round2_(totalCost), suggestedPrice: round2_(suggestedPrice),
    profit: round2_(suggestedPrice - totalCost), marginPercent: round2_(marginPercent)
  };
}

function saveOrder_(p) {
  const ss = getDatabase_();
  const requestedCustomerId = String(p.customerId || '').trim();
  const customerName = String(p.customerName || '').trim();
  const date = validateDate_(p.date || today_());
  const status = validateOrderStatus_(p.status || 'new');
  const items = Array.isArray(p.items) ? p.items : [];
  if (!items.length) throw new Error('Add at least one item to the order.');
  if (items.length > 100) throw new Error('An order cannot contain more than 100 different items.');
  const customers = readObjects_(ss, 'Customers');
  let customer = null;
  let newCustomer = false;
  let updateCustomer = false;
  if (requestedCustomerId) {
    customer = customers.find(c => String(c.id) === requestedCustomerId);
    if (!customer) throw new Error('The selected customer no longer exists. Refresh the page and choose a customer again.');
  } else {
    const validatedName = required_(customerName, 'Customer name', 120);
    customer = customers.find(c => String(c.name).trim().toLowerCase() === validatedName.toLowerCase());
    if (!customer) {
      customer = { id: Utilities.getUuid(), name: validatedName, phone: String(p.phone || '').trim().slice(0, 40), notes: '', createdAt: new Date().toISOString() };
      newCustomer = true;
    }
  }
  if (!newCustomer && p.phone && !customer.phone) {
    customer.phone = String(p.phone).trim().slice(0, 40);
    updateCustomer = true;
  }
  const orderId = generateOrderId_(ss);
  let totalAmount = 0, totalCost = 0;
  const itemRows = [];
  items.forEach(item => {
    const quote = calculateQuote_({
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
      id: Utilities.getUuid(), orderId: orderId, name: required_(item.name, 'Item name', 120),
      filamentId: quote.filamentId, filamentName: quote.filamentName,
      weightG: Number(item.weightG), hours: Number(item.hours || 0), minutes: Number(item.minutes || 0),
      quantity: qty, unitCost: quote.totalCost, unitPrice: round2_(unitPrice),
      lineCost: round2_(lineCost), lineTotal: round2_(lineTotal), lineProfit: round2_(lineTotal - lineCost)
    });
  });
  const paidAmount = Math.min(boundedNonNegative_(p.paidAmount || 0, 'Paid amount', 1000000000), totalAmount);
  if (newCustomer) appendObject_(ss, 'Customers', customer);
  else if (updateCustomer) updateObject_(ss, 'Customers', customer.id, customer);
  const order = {
    id: orderId, customerId: customer.id, customerName: customer.name,
    date: date, status: status,
    paymentStatus: paidAmount >= totalAmount ? 'paid' : (paidAmount > 0 ? 'partial' : 'unpaid'),
    paidAmount: round2_(paidAmount), totalAmount: round2_(totalAmount), totalCost: round2_(totalCost),
    profit: round2_(totalAmount - totalCost), notes: String(p.notes || '').slice(0, 2000),
    createdAt: new Date().toISOString()
  };
  appendObject_(ss, 'Orders', order);
  itemRows.forEach(row => appendObject_(ss, 'OrderItems', row));
  return { ok: true, order: order, items: itemRows };
}

function generateOrderId_(ss) {
  const existing = new Set(readObjects_(ss, 'Orders').map(o => String(o.id)));
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 30; attempt++) {
    const raw = Utilities.getUuid().replace(/-/g, '').toUpperCase();
    let code = '';
    for (let i = 0; i < 12; i++) code += alphabet[parseInt(raw[i], 16) % alphabet.length];
    const id = 'I3D-' + code.slice(0, 4) + '-' + code.slice(4, 8) + '-' + code.slice(8, 12);
    if (!existing.has(id)) return id;
  }
  throw new Error('Could not generate a unique order ID. Please try again.');
}

function updateOrder_(p) {
  const ss = getDatabase_();
  const orders = readObjects_(ss, 'Orders');
  const order = orders.find(x => String(x.id) === String(p.id));
  if (!order) throw new Error('Order not found.');
  if (p.status !== undefined) order.status = validateOrderStatus_(p.status);
  if (p.paidAmount !== undefined) {
    order.paidAmount = Math.min(boundedNonNegative_(p.paidAmount, 'Paid amount', 1000000000), Number(order.totalAmount));
    order.paymentStatus = order.paidAmount >= Number(order.totalAmount) ? 'paid' : (order.paidAmount > 0 ? 'partial' : 'unpaid');
  }
  updateObject_(ss, 'Orders', order.id, order);
  return { ok: true, order: order };
}

/** Permanently deletes one order and only its associated line items from this user's database. */
function deleteOrder_(id) {
  const orderId = required_(id, 'Order ID', 100);
  const ss = getDatabase_();
  const ordersSheet = ss.getSheetByName('Orders');
  if (ordersSheet.getLastRow() < 2) throw new Error('Order not found.');
  const orderIds = ordersSheet.getRange(2, 1, ordersSheet.getLastRow() - 1, 1).getValues().flat();
  const orderIndex = orderIds.findIndex(value => String(value) === orderId);
  if (orderIndex < 0) throw new Error('Order not found.');
  const itemsSheet = ss.getSheetByName('OrderItems');
  let deletedItems = 0;
  if (itemsSheet && itemsSheet.getLastRow() >= 2) {
    const itemOrderIds = itemsSheet.getRange(2, 2, itemsSheet.getLastRow() - 1, 1).getValues().flat();
    for (let i = itemOrderIds.length - 1; i >= 0; i--) {
      if (String(itemOrderIds[i]) === orderId) { itemsSheet.deleteRow(i + 2); deletedItems++; }
    }
  }
  ordersSheet.deleteRow(orderIndex + 2);
  return { ok: true, deleted: true, itemsDeleted: deletedItems };
}

function addStock_(p) {
  const ss = getDatabase_();
  const filament = readObjects_(ss, 'Filaments').find(x => String(x.id) === String(p.filamentId));
  if (!filament) throw new Error('Choose a filament.');
  const qty = Number(p.quantityG);
  if (!isFinite(qty) || qty === 0 || Math.abs(qty) > 1000000000) throw new Error('Quantity must be a non-zero number within the allowed range.');
  const type = qty > 0 ? 'in' : 'out';
  const supplierId = String(p.supplierId || '');
  const supplier = supplierId ? readObjects_(ss, 'Suppliers').find(x => String(x.id) === supplierId) : null;
  if (supplierId && !supplier) throw new Error('The selected supplier does not exist.');
  if (type === 'out' && supplier) throw new Error('A supplier can only be attached to an incoming stock movement.');
  const unitPrice = boundedNonNegative_(p.unitPricePerKg === '' || p.unitPricePerKg === undefined ? filament.pricePerKg : p.unitPricePerKg, 'Price per kg', 100000000);
  const nextStock = Number(filament.stockG || 0) + qty;
  if (nextStock < 0) throw new Error('This movement would make stock negative.');
  const movement = {
    id: Utilities.getUuid(), date: validateDate_(p.date || today_()), filamentId: filament.id,
    filamentName: filament.name, type: type, quantityG: qty, unitPricePerKg: unitPrice,
    totalCost: round2_(Math.abs(qty) * unitPrice / 1000),
    supplierId: supplier ? supplier.id : '', supplierName: supplier ? supplier.name : '',
    notes: String(p.notes || '').slice(0, 1000)
  };
  filament.stockG = nextStock;
  if (type === 'in' && unitPrice > 0) filament.pricePerKg = unitPrice;
  filament.updatedAt = new Date().toISOString();
  updateObject_(ss, 'Filaments', filament.id, filament);
  appendObject_(ss, 'StockMovements', movement);
  return { ok: true, movement: movement, filament: filament };
}

function saveExpense_(p) {
  const ss = getDatabase_();
  const id = String(p.id || Utilities.getUuid());
  const existing = readObjects_(ss, 'Expenses').find(x => String(x.id) === id);
  const category = required_(p.category, 'Expense category', 40);
  if (EXPENSE_CATEGORIES.indexOf(category) === -1) throw new Error('Expense category is not supported.');
  const obj = {
    id: id, date: validateDate_(p.date || (existing && existing.date) || today_()),
    category: category, amount: boundedNonNegative_(p.amount, 'Expense amount', 1000000000),
    notes: String(p.notes || '').slice(0, 2000),
    createdAt: (existing && existing.createdAt) || p.createdAt || new Date().toISOString()
  };
  if (existing) updateObject_(ss, 'Expenses', id, obj); else appendObject_(ss, 'Expenses', obj);
  return { ok: true, expense: obj };
}

/** Removes the app's link to the sheet; it intentionally does not delete the user's Drive file. */
function disconnectDatabase_() {
  PropertiesService.getUserProperties().deleteProperty(DB_PROPERTY);
  return { ok: true, disconnected: true };
}

function validateOrderStatus_(value) {
  const status = String(value || '');
  if (ORDER_STATUSES.indexOf(status) === -1) throw new Error('Order status is not supported.');
  return status;
}
function validateDate_(value) {
  const date = String(value || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Date must use YYYY-MM-DD format.');
  const parts = date.split('-').map(Number);
  const test = new Date(parts[0], parts[1] - 1, parts[2]);
  if (test.getFullYear() !== parts[0] || test.getMonth() !== parts[1] - 1 || test.getDate() !== parts[2]) throw new Error('Date is not valid.');
  return date;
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
function round2_(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }

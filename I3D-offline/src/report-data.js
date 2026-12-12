/**
 * تحويل حالة التطبيق إلى "جداول تصدير" جاهزة لـ Excel و PDF.
 * هذا الملف لا يلمس الـ DOM ولا الملفات، لذلك يمكن اختباره في Node مباشرة.
 *
 * شكل الجدول (section):
 * { id, title, columns:[{key,label,type,width}], rows:[{key:value}], totals?:{key:number} }
 * أنواع الأعمدة: text | date | int | num | money | kg
 */

export const EXPORT_TABLES = ['summary', 'orders', 'orderItems', 'customers', 'filaments', 'stockMovements', 'suppliers', 'expenses'];

const L = {
  ar: {
    total: 'الإجمالي',
    totalNote: '(بدون الطلبات الملغاة)',
    titles: {
      summary: 'ملخص المبيعات والأرباح', orders: 'الطلبات', orderItems: 'تفاصيل قطع الطلبات', customers: 'الزبائن',
      filaments: 'مخزون الفيلامنت', stockMovements: 'حركات المخزون', suppliers: 'الموردون', expenses: 'المصاريف'
    },
    cols: {
      period: 'الفترة', ordersCount: 'عدد الطلبات', sales: 'المبيعات', cost: 'التكلفة', grossProfit: 'الربح الإجمالي', expenses: 'المصاريف', netProfit: 'صافي الربح',
      id: 'رقم الطلب', date: 'التاريخ', customerName: 'الزبون', status: 'الحالة', paymentStatus: 'الدفع', totalAmount: 'الإجمالي', paidAmount: 'المدفوع', remaining: 'المتبقي', totalCost: 'التكلفة', profit: 'الربح', notes: 'ملاحظات',
      itemName: 'القطعة', filamentName: 'الفيلامنت', weightG: 'الوزن (غ)', printTime: 'وقت الطباعة', quantity: 'الكمية', unitCost: 'تكلفة الوحدة', unitPrice: 'سعر الوحدة', lineTotal: 'إجمالي السطر', lineProfit: 'ربح السطر',
      name: 'الاسم', phone: 'الهاتف', createdAt: 'تاريخ الإضافة', ordersN: 'عدد الطلبات', purchases: 'إجمالي المشتريات',
      material: 'المادة', color: 'اللون', pricePerKg: 'سعر الكيلو', stockKg: 'المخزون (كغ)', lowStockKg: 'حد التنبيه (كغ)', supplierName: 'المورد', stockValue: 'قيمة المخزون',
      type: 'النوع', quantityG: 'الكمية (غ)', unitPricePerKg: 'سعر الكيلو', email: 'البريد', category: 'الفئة', amount: 'المبلغ'
    },
    status: { new: 'جديد', production: 'قيد الإنتاج', completed: 'مكتمل', delivered: 'تم التسليم', cancelled: 'ملغى' },
    payment: { paid: 'مدفوع', partial: 'جزئي', unpaid: 'غير مدفوع' },
    category: { maintenance: 'صيانة', shipping: 'شحن', tools: 'أدوات', other: 'أخرى' },
    move: { in: 'دخول', out: 'خروج' },
    hm: (h, m) => `${h}س ${m}د`
  },
  en: {
    total: 'Total',
    totalNote: '(excluding cancelled orders)',
    titles: {
      summary: 'Sales & profit summary', orders: 'Orders', orderItems: 'Order items', customers: 'Customers',
      filaments: 'Filament stock', stockMovements: 'Stock movements', suppliers: 'Suppliers', expenses: 'Expenses'
    },
    cols: {
      period: 'Period', ordersCount: 'Orders', sales: 'Sales', cost: 'Cost', grossProfit: 'Gross profit', expenses: 'Expenses', netProfit: 'Net profit',
      id: 'Order ID', date: 'Date', customerName: 'Customer', status: 'Status', paymentStatus: 'Payment', totalAmount: 'Total', paidAmount: 'Paid', remaining: 'Remaining', totalCost: 'Cost', profit: 'Profit', notes: 'Notes',
      itemName: 'Item', filamentName: 'Filament', weightG: 'Weight (g)', printTime: 'Print time', quantity: 'Qty', unitCost: 'Unit cost', unitPrice: 'Unit price', lineTotal: 'Line total', lineProfit: 'Line profit',
      name: 'Name', phone: 'Phone', createdAt: 'Added', ordersN: 'Orders', purchases: 'Total purchases',
      material: 'Material', color: 'Color', pricePerKg: 'Price / kg', stockKg: 'Stock (kg)', lowStockKg: 'Low-stock alert (kg)', supplierName: 'Supplier', stockValue: 'Stock value',
      type: 'Type', quantityG: 'Quantity (g)', unitPricePerKg: 'Price / kg', email: 'Email', category: 'Category', amount: 'Amount'
    },
    status: { new: 'New', production: 'In production', completed: 'Completed', delivered: 'Delivered', cancelled: 'Cancelled' },
    payment: { paid: 'Paid', partial: 'Partial', unpaid: 'Unpaid' },
    category: { maintenance: 'Maintenance', shipping: 'Shipping', tools: 'Tools', other: 'Other' },
    move: { in: 'In', out: 'Out' },
    hm: (h, m) => `${h}h ${m}m`
  }
};

export const labelsFor = lang => (lang === 'en' ? L.en : L.ar);

const day = v => String(v || '').slice(0, 10);
const num = v => { const n = Number(v); return isFinite(n) ? n : 0; };
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * state: ناتج api('getState')
 * opts: { tables:[...], from:'YYYY-MM-DD'|'', to:'YYYY-MM-DD'|'', lang:'ar'|'en' }
 * يعيد قائمة جداول بالترتيب المطلوب (الفارغة تبقى لتظهر رؤوسها).
 */
export function buildSections(state, opts = {}) {
  const lang = opts.lang === 'en' ? 'en' : 'ar';
  const T = labelsFor(lang);
  const cur = (state.settings && state.settings.currency) || 'DZD';
  const from = opts.from || '', to = opts.to || '';
  const inRange = d => { const x = day(d); if (!x) return !(from || to); if (from && x < from) return false; if (to && x > to) return false; return true; };
  const wanted = (opts.tables && opts.tables.length ? opts.tables : EXPORT_TABLES).filter(x => EXPORT_TABLES.includes(x));
  const data = state.data || {};
  const customers = data.customers || [], orders = data.orders || [], items = data.orderItems || [];
  const filaments = data.filaments || [], moves = data.stockMovements || [], suppliers = data.suppliers || [], expenses = data.expenses || [];
  const money = label => `${label} (${cur})`;
  const C = (key, type, label, width) => ({ key, type: type || 'text', label: label || T.cols[key], width: width || 16 });
  const sorted = (arr, k) => arr.slice().sort((a, b) => String(b[k] || '').localeCompare(String(a[k] || '')));
  const supplierName = id => ((suppliers.find(s => String(s.id) === String(id)) || {}).name) || '';

  const orderInRange = orders.filter(o => inRange(o.date));
  const out = [];

  wanted.forEach(id => {
    let sec = null;
    if (id === 'summary') {
      const live = orderInRange.filter(o => o.status !== 'cancelled');
      const buckets = {};
      const b = k => (buckets[k] = buckets[k] || { period: k, ordersCount: 0, sales: 0, cost: 0, expenses: 0 });
      live.forEach(o => { const x = b(day(o.date).slice(0, 7)); x.ordersCount++; x.sales += num(o.totalAmount); x.cost += num(o.totalCost); });
      expenses.filter(e => inRange(e.date)).forEach(e => { b(day(e.date).slice(0, 7)).expenses += num(e.amount); });
      const rows = Object.values(buckets).filter(x => x.period).sort((a, c) => a.period.localeCompare(c.period)).map(x => ({
        period: x.period, ordersCount: x.ordersCount, sales: r2(x.sales), cost: r2(x.cost), grossProfit: r2(x.sales - x.cost),
        expenses: r2(x.expenses), netProfit: r2(x.sales - x.cost - x.expenses)
      }));
      sec = {
        columns: [C('period', 'text', null, 14), C('ordersCount', 'int', null, 12), C('sales', 'money', money(T.cols.sales)), C('cost', 'money', money(T.cols.cost)),
          C('grossProfit', 'money', money(T.cols.grossProfit)), C('expenses', 'money', money(T.cols.expenses)), C('netProfit', 'money', money(T.cols.netProfit))],
        rows, totals: sumOf(rows, ['ordersCount', 'sales', 'cost', 'grossProfit', 'expenses', 'netProfit'])
      };
    } else if (id === 'orders') {
      const rows = sorted(orderInRange, 'date').map(o => ({
        id: o.id, date: day(o.date), customerName: o.customerName, status: T.status[o.status] || o.status, paymentStatus: T.payment[o.paymentStatus] || o.paymentStatus,
        totalAmount: num(o.totalAmount), paidAmount: num(o.paidAmount), remaining: r2(Math.max(0, num(o.totalAmount) - num(o.paidAmount))),
        totalCost: num(o.totalCost), profit: num(o.profit), notes: o.notes || '', _cancelled: o.status === 'cancelled'
      }));
      const live = rows.filter(r => !r._cancelled);
      sec = {
        columns: [C('id', 'text', null, 22), C('date', 'date', null, 13), C('customerName', 'text', null, 20), C('status', 'text', null, 14), C('paymentStatus', 'text', null, 12),
          C('totalAmount', 'money', money(T.cols.totalAmount)), C('paidAmount', 'money', money(T.cols.paidAmount)), C('remaining', 'money', money(T.cols.remaining)),
          C('totalCost', 'money', money(T.cols.totalCost)), C('profit', 'money', money(T.cols.profit)), C('notes', 'text', null, 24)],
        rows, totals: sumOf(live, ['totalAmount', 'paidAmount', 'remaining', 'totalCost', 'profit']), totalNote: T.totalNote
      };
    } else if (id === 'orderItems') {
      const orderById = new Map(orders.map(o => [String(o.id), o]));
      const rows = items.filter(i => { const o = orderById.get(String(i.orderId)); return o && inRange(o.date); })
        .map(i => ({ o: orderById.get(String(i.orderId)), i }))
        .sort((a, b) => String(b.o.date).localeCompare(String(a.o.date)))
        .map(({ o, i }) => ({
          id: o.id, date: day(o.date), customerName: o.customerName, itemName: i.name, filamentName: i.filamentName, weightG: num(i.weightG),
          printTime: T.hm(num(i.hours), num(i.minutes)), quantity: num(i.quantity), unitCost: num(i.unitCost), unitPrice: num(i.unitPrice),
          lineTotal: num(i.lineTotal), lineProfit: num(i.lineProfit), _cancelled: o.status === 'cancelled'
        }));
      const live = rows.filter(r => !r._cancelled);
      sec = {
        columns: [C('id', 'text', null, 22), C('date', 'date', null, 13), C('customerName', 'text', null, 18), C('itemName', 'text', null, 20), C('filamentName', 'text', null, 16),
          C('weightG', 'num', null, 11), C('printTime', 'text', null, 12), C('quantity', 'int', null, 9), C('unitCost', 'money', money(T.cols.unitCost)),
          C('unitPrice', 'money', money(T.cols.unitPrice)), C('lineTotal', 'money', money(T.cols.lineTotal)), C('lineProfit', 'money', money(T.cols.lineProfit))],
        rows, totals: sumOf(live, ['quantity', 'lineTotal', 'lineProfit']), totalNote: T.totalNote
      };
    } else if (id === 'customers') {
      const rows = customers.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), lang)).map(c => {
        const mine = orders.filter(o => String(o.customerId) === String(c.id) && o.status !== 'cancelled');
        return { name: c.name, phone: c.phone || '', ordersN: mine.length, purchases: r2(mine.reduce((a, o) => a + num(o.totalAmount), 0)), notes: c.notes || '', createdAt: day(c.createdAt) };
      });
      sec = {
        columns: [C('name', 'text', null, 24), C('phone', 'text', null, 16), C('ordersN', 'int', null, 12), C('purchases', 'money', money(T.cols.purchases)), C('notes', 'text', null, 28), C('createdAt', 'date', null, 13)],
        rows, totals: sumOf(rows, ['ordersN', 'purchases'])
      };
    } else if (id === 'filaments') {
      const rows = filaments.slice().sort((a, b) => String(a.name).localeCompare(String(b.name))).map(f => ({
        name: f.name, material: f.material || '', color: f.color || '', pricePerKg: num(f.pricePerKg), stockKg: r2(num(f.stockG) / 1000),
        lowStockKg: r2(num(f.lowStockG) / 1000), supplierName: supplierName(f.supplierId), stockValue: r2(num(f.stockG) * num(f.pricePerKg) / 1000)
      }));
      sec = {
        columns: [C('name', 'text', null, 20), C('material', 'text', null, 14), C('color', 'text', null, 12), C('pricePerKg', 'money', money(T.cols.pricePerKg)),
          C('stockKg', 'num', null, 14), C('lowStockKg', 'num', null, 16), C('supplierName', 'text', null, 18), C('stockValue', 'money', money(T.cols.stockValue))],
        rows, totals: sumOf(rows, ['stockKg', 'stockValue'])
      };
    } else if (id === 'stockMovements') {
      const rows = sorted(moves.filter(m => inRange(m.date)), 'date').map(m => ({
        date: day(m.date), filamentName: m.filamentName, type: T.move[m.type] || m.type, quantityG: num(m.quantityG), unitPricePerKg: num(m.unitPricePerKg),
        totalCost: num(m.totalCost), supplierName: m.supplierName || '', notes: m.notes || ''
      }));
      sec = {
        columns: [C('date', 'date', null, 13), C('filamentName', 'text', null, 20), C('type', 'text', null, 10), C('quantityG', 'num', null, 14),
          C('unitPricePerKg', 'money', money(T.cols.unitPricePerKg)), C('totalCost', 'money', money(T.cols.totalCost)), C('supplierName', 'text', null, 18), C('notes', 'text', null, 26)],
        rows
      };
    } else if (id === 'suppliers') {
      const rows = suppliers.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), lang)).map(s => ({ name: s.name, phone: s.phone || '', email: s.email || '', notes: s.notes || '', createdAt: day(s.createdAt) }));
      sec = { columns: [C('name', 'text', null, 24), C('phone', 'text', null, 16), C('email', 'text', null, 26), C('notes', 'text', null, 28), C('createdAt', 'date', null, 13)], rows };
    } else if (id === 'expenses') {
      const rows = sorted(expenses.filter(e => inRange(e.date)), 'date').map(e => ({ date: day(e.date), category: T.category[e.category] || e.category, amount: num(e.amount), notes: e.notes || '' }));
      sec = { columns: [C('date', 'date', null, 13), C('category', 'text', null, 16), C('amount', 'money', money(T.cols.amount)), C('notes', 'text', null, 36)], rows, totals: sumOf(rows, ['amount']) };
    }
    if (sec) out.push(Object.assign({ id, title: T.titles[id] }, sec));
  });
  return out;
}

function sumOf(rows, keys) {
  const t = {};
  keys.forEach(k => { t[k] = r2(rows.reduce((a, r) => a + num(r[k]), 0)); });
  return t;
}

/** وصف الفترة للعنوان الفرعي */
export function rangeText(from, to, lang) {
  if (!from && !to) return lang === 'en' ? 'All periods' : 'كل الفترات';
  if (lang === 'en') return `From ${from || '…'} to ${to || '…'}`;
  return `من ${from || '…'} إلى ${to || '…'}`;
}

/** اسم ملف آمن */
export function fileStamp(d = new Date()) {
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
}

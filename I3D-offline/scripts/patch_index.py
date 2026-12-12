#!/usr/bin/env python3
"""
يحوّل src/Index.html الأصلي (Google Apps Script) إلى index.html يعمل محلياً بدون إنترنت.
كل استبدال يتحقق أن النص الأصلي موجود بالضبط (مرة واحدة) وإلا يتوقف بخطأ واضح.
الاستخدام: python3 scripts/patch_index.py <الأصلي Index.html> <الناتج index.html>
"""
import re
import sys

src_path, out_path = sys.argv[1], sys.argv[2]
s = open(src_path, encoding='utf-8').read()


def rep(old, new, count=1):
    global s
    n = s.count(old)
    assert n == count, f'استبدال فاشل (وُجد {n} بدل {count}): {old[:90]!r}'
    s = s.replace(old, new)


def line_with(prefix):
    """يعيد السطر الوحيد الذي يبدأ بـ prefix (بعد إزالة المسافات من بدايته)."""
    found = [l for l in s.split('\n') if l.lstrip().startswith(prefix)]
    assert len(found) == 1, f'سطر غير فريد/غير موجود: {prefix[:70]!r} ({len(found)})'
    return found[0]


def rep_line(prefix, new):
    global s
    old = line_with(prefix)
    s = s.replace(old, new, 1)


# ---------------------------------------------------------------- <head>
rep('  <base target="_top">\n', '')
rep('<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">')
_i = s.index('</head>')
s = s[:_i] + '  <script type="module" src="/src/main.js"></script>\n' + s[_i:]

CSS_ADD = """
    .head-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
    .page-head{flex-wrap:wrap}
    .chk-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
    .chk{display:flex;align-items:center;gap:9px;padding:10px 12px;border:1px solid var(--line);border-radius:11px;background:var(--panel2);font-size:12px;font-weight:650;cursor:pointer}
    .chk input{width:17px;height:17px;accent-color:var(--accent);flex:none}
    .export-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px}
    .export-actions .btn{flex:1 1 160px;justify-content:center}
    .busy{position:fixed;inset:0;z-index:90;background:var(--bg);display:none;align-items:center;justify-content:center;flex-direction:column;gap:16px}
    .busy.open{display:flex}
    @media(max-width:480px){.chk-grid{grid-template-columns:1fr}}
  </style>"""
rep('\n  </style>', CSS_ADD)

# ---------------------------------------------------------------- شاشة التحميل وأشرطة الواجهة
rep('data-i18n="connecting">جارٍ الاتصال ببياناتك…', 'data-i18n="connecting">جارٍ التحميل…')
rep('<strong>☁ Google Sheets</strong><span data-i18n="personalStorage">تخزين خاص بحساب Google الخاص بك</span>',
    '<strong data-i18n="offlineTitle">● يعمل بدون إنترنت</strong><span data-i18n="personalStorage">بياناتك محفوظة على هذا الجهاز فقط</span>')
rep('<span data-i18n="personalStorage">تخزين خاص بحساب Google الخاص بك</span></span><button class="icon-btn" id="refreshData"',
    '<span data-i18n="personalStorage">بياناتك محفوظة على هذا الجهاز فقط</span></span><button class="icon-btn" id="refreshData"')
rep('white-space:nowrap">Google Account</span>', 'white-space:nowrap">I3D</span>')
rep('I3D v0.4.0', 'I3D v0.5.0 · Offline')

# ---------------------------------------------------------------- أزرار التصدير في رؤوس الصفحات
EXP_BTN = lambda preset: f'<button class="btn btn-secondary" data-export="{preset}">⇪ <span data-i18n="exportBtn">تصدير</span></button>'

rep('<p data-i18n="customersDesc">دليل مستقل لجميع الزبائن المحفوظين.</p></div></div>',
    '<p data-i18n="customersDesc">دليل مستقل لجميع الزبائن المحفوظين.</p></div>' + EXP_BTN('customers') + '</div>')
rep('<button class="btn btn-primary" id="toggleOrderForm">＋ <span data-i18n="newOrder">طلب جديد</span></button></div>',
    '<div class="head-actions">' + EXP_BTN('orders') + '<button class="btn btn-primary" id="toggleOrderForm">＋ <span data-i18n="newOrder">طلب جديد</span></button></div></div>')
rep('<p data-i18n="inventoryDesc">تابع رولات الفيلامنت والمشتريات والموردين والمصاريف.</p></div></div>',
    '<p data-i18n="inventoryDesc">تابع رولات الفيلامنت والمشتريات والموردين والمصاريف.</p></div>' + EXP_BTN('inventory') + '</div>')
rep('<p data-i18n="reportsDesc">تابع المبيعات والأرباح والتكاليف بمرور الوقت.</p></div><select id="reportPeriod"',
    '<p data-i18n="reportsDesc">تابع المبيعات والأرباح والتكاليف بمرور الوقت.</p></div><div class="head-actions">' + EXP_BTN('reports') + '<select id="reportPeriod"')
rep('<option value="all" data-i18n="allTime">كل الفترات</option></select></div>',
    '<option value="all" data-i18n="allTime">كل الفترات</option></select></div></div>')

# ---------------------------------------------------------------- صفحة الحساب
rep_line('<div class="grid grid-2"><div class="card"><h3 class="card-title" data-i18n="profile">',
         '''        <div class="grid grid-2"><div class="card"><h3 class="card-title" data-i18n="profile">التخزين والخصوصية</h3><div class="settings-line"><div><strong data-i18n="storageLocation">مكان تخزين البيانات</strong><span data-i18n="yourOwnDrive">ذاكرة هذا الجهاز · لا حاجة لإنترنت أو حساب</span></div><span class="tag good">● <span data-i18n="offlineTag">بدون إنترنت</span></span></div><div class="settings-line"><div><strong data-i18n="dataSize">حجم البيانات</strong><span id="storageSize">—</span></div></div><div class="settings-line"><div><strong data-i18n="recordsCount">عدد السجلات</strong><span id="recordsCount">—</span></div></div><div class="settings-line"><div><strong data-i18n="appVersion">إصدار التطبيق</strong><span id="appVersion">—</span></div></div></div>''')

rep_line('<div class="card"><h3 class="card-title" data-i18n="backup">',
         '''          <div class="card"><h3 class="card-title" data-i18n="exportTitle">تصدير البيانات</h3><p class="muted small" data-i18n="exportDesc">صدّر جداولك كملف Excel (يفتح أيضاً في Google Sheets) أو PDF.</p><button class="btn btn-primary" data-export="all">⇪ <span data-i18n="exportBtn">تصدير</span></button></div>
          <div class="card"><h3 class="card-title" data-i18n="backup">النسخ الاحتياطي</h3><p class="muted small" data-i18n="backupDesc">نزّل نسخة JSON كاملة من بياناتك، أو استورد نسخة سابقة.</p><div class="head-actions"><button class="btn btn-secondary" id="downloadBackup">↓ <span data-i18n="downloadBackup">تنزيل نسخة احتياطية</span></button><button class="btn btn-secondary" id="importBackup">↑ <span data-i18n="importBackup">استيراد نسخة احتياطية</span></button></div><input type="file" id="importFile" accept=".json,application/json" hidden></div>''')

rep_line('<div class="card"><h3 class="card-title" data-i18n="dataControl">',
         '''          <div class="card"><h3 class="card-title" data-i18n="dataControl">إدارة البيانات</h3><p class="muted small" data-i18n="deleteDataWarning">يحذف كل بياناتك من هذا الجهاز نهائياً.</p><button class="btn btn-danger" id="deleteData"><span data-i18n="deleteMyData">مسح كل البيانات</span></button></div>''')

# ---------------------------------------------------------------- نافذة التصدير + شاشة الانتظار
MODALS = '''<!-- Export modal -->
<div class="modal-backdrop" id="exportModal"><div class="modal">
  <div class="modal-head"><h3 data-i18n="exportTitle">تصدير البيانات</h3><button class="close-btn" data-close="exportModal">✕</button></div>
  <p class="muted small" data-i18n="exportDesc" style="margin:0 0 14px">صدّر جداولك كملف Excel (يفتح أيضاً في Google Sheets) أو PDF.</p>
  <div class="field"><label data-i18n="exportTables">الجداول المطلوبة</label><div class="chk-grid" id="exportTables"></div></div>
  <div class="form-grid" style="grid-template-columns:1fr 1fr;margin-top:14px"><div class="field"><label data-i18n="exportFrom">من تاريخ</label><input type="date" id="exportFrom" class="input"></div><div class="field"><label data-i18n="exportTo">إلى تاريخ</label><input type="date" id="exportTo" class="input"></div></div>
  <p class="muted small" data-i18n="exportRangeHint" style="margin:8px 0 0">الفترة تُطبَّق على الطلبات والمصاريف وحركات المخزون والملخص فقط.</p>
  <div class="export-actions"><button class="btn btn-primary" id="exportXlsx">▦ <span data-i18n="exportXlsx">ملف Excel (.xlsx)</span></button><button class="btn btn-secondary" id="exportPdf">▤ <span data-i18n="exportPdf">ملف PDF</span></button></div>
</div></div>
<div class="busy" id="busy"><div class="brand-mark">I3D</div><div class="spinner"></div><div class="muted" id="busyMsg">…</div></div>
<div class="toast" id="toast"></div>'''
rep('<div class="toast" id="toast"></div>', MODALS)

# ---------------------------------------------------------------- JavaScript
rep_line('function callApi(action,payload={})',
         "function callApi(action,payload={}){return window.I3D.api(action,payload);}")

rep_line('function renderAccount()',
         "function renderAccount(){$('accountEmail').textContent=t('localMode');const kb=(state.storageBytes||0)/1024;$('storageSize').textContent=kb<1024?kb.toFixed(1)+' KB':(kb/1024).toFixed(2)+' MB';const d=state.data||{};$('recordsCount').textContent=['customers','orders','orderItems','filaments','suppliers','stockMovements','expenses'].reduce((a,k)=>a+(d[k]||[]).length,0);$('appVersion').textContent='v'+(state.version||'');$('prefLanguage').value=state.settings.language||lang;$('prefTheme').value=state.settings.theme||theme;$('prefCurrency').value=state.settings.currency||'DZD';}")

RECEIPT = """async function printOrderReceipt(orderId){const order=(state.data.orders||[]).find(o=>String(o.id)===String(orderId));if(!order)return;const items=(state.data.orderItems||[]).filter(i=>String(i.orderId)===String(order.id));busy(true,t('receiptBusy'));try{const res=await I3D.exporter.buildReceipt({order,items,lang,currency:state.settings.currency});busy(false);const out=await I3D.exporter.saveFile(res.filename,res.blob,{dialogTitle:res.filename});toast(out.savedPath?t('exportSaved')+' '+out.savedPath:t('exportDone'));}catch(e){busy(false);toast((e&&e.message)||t('exportFail'),true)}}"""
rep_line('function printOrderReceipt(orderId)', RECEIPT)

rep_line('function downloadJson(data)', '')

rep_line("$('downloadBackup').addEventListener('click'",
         "$('downloadBackup').addEventListener('click',async()=>{try{const st=await callApi('exportData');const res=I3D.exporter.buildBackup(st);const out=await I3D.exporter.saveFile(res.filename,res.blob,{dialogTitle:res.filename});toast(out.savedPath?t('exportSaved')+' '+out.savedPath:t('downloaded'));}catch(e){toast(e.message,true)}});")
rep("callApi('disconnectDatabase')", "callApi('resetData')")

NEW_BLOCK = r"""/* ===== وضع الأوفلاين: التصدير والاستيراد ===== */
const EXPORT_ALL=['summary','orders','orderItems','customers','filaments','stockMovements','suppliers','expenses'];
const EXPORT_PRESETS={all:EXPORT_ALL,customers:['customers'],orders:['orders','orderItems'],reports:['summary'],stock:['filaments','stockMovements'],suppliers:['suppliers'],expenses:['expenses']};
function busy(on,msg){$('busy').classList.toggle('open',!!on);if(msg!==undefined)$('busyMsg').textContent=msg}
function openExport(preset){const sel=new Set(EXPORT_PRESETS[preset]||EXPORT_ALL);$('exportTables').innerHTML=EXPORT_ALL.map(k=>`<label class="chk"><input type="checkbox" value="${k}" ${sel.has(k)?'checked':''}><span>${esc(t('tbl_'+k))}</span></label>`).join('');$('exportFrom').value='';$('exportTo').value='';if(preset==='reports'){const days=$('reportPeriod').value;if(days&&days!=='all'){const d=new Date();d.setDate(d.getDate()-Number(days)+1);$('exportFrom').value=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');$('exportTo').value=today();}}openModal('exportModal')}
async function runExport(format){const tables=[...document.querySelectorAll('#exportTables input:checked')].map(i=>i.value);if(!tables.length){toast(t('exportPick'),true);return}const from=$('exportFrom').value,to=$('exportTo').value;if(from&&to&&from>to){toast(t('exportRangeBad'),true);return}closeModal('exportModal');busy(true,t('exporting'));try{const res=await I3D.exporter.buildExport({format,state,tables,from,to,lang,onProgress:(a,b)=>{$('busyMsg').textContent=t('exporting')+' '+a+'/'+b}});busy(false);const out=await I3D.exporter.saveFile(res.filename,res.blob,{dialogTitle:res.filename});toast(out.savedPath?t('exportSaved')+' '+out.savedPath:t('exportDone'));}catch(e){busy(false);toast((e&&e.message)||t('exportFail'),true)}}
document.querySelectorAll('[data-export]').forEach(b=>b.addEventListener('click',()=>{let p=b.dataset.export;if(p==='inventory'){const tab=(document.querySelector('.tab-btn.active')||{dataset:{}}).dataset.tab;p=tab==='suppliers'?'suppliers':tab==='expenses'?'expenses':'stock'}openExport(p)}));
$('exportXlsx').addEventListener('click',()=>runExport('xlsx'));$('exportPdf').addEventListener('click',()=>runExport('pdf'));
$('exportModal').addEventListener('click',e=>{if(e.target.id==='exportModal')closeModal('exportModal')});
$('importBackup').addEventListener('click',()=>$('importFile').click());
$('importFile').addEventListener('change',async e=>{const file=e.target.files&&e.target.files[0];e.target.value='';if(!file)return;if(!confirm(t('importConfirm')))return;try{let parsed;try{parsed=JSON.parse(await file.text())}catch(_){throw new Error(t('importInvalid'))}await callApi('importData',{backup:parsed});await reloadState();toast(t('importDone'))}catch(err){toast((err&&err.message)||t('importInvalid'),true)}});
window.I3D_onBack=function(){if($('busy').classList.contains('open'))return true;const m=document.querySelector('.modal-backdrop.open');if(m){m.classList.remove('open');return true}if($('orderForm').classList.contains('open')){$('orderForm').classList.remove('open');return true}if(activePage!=='calculator'){navigate('calculator');return true}return false};

async function boot(){try{state=await callApi('getState');lang=state.settings.language||'ar';theme=state.settings.theme||'dark';setTheme(theme);applyLanguage();renderAll();$('loading').style.display='none';$('app').style.visibility='visible';if(!$('expenseDate').value)$('expenseDate').value=today();if(!$('orderDate').value)$('orderDate').value=today();if(!$('orderItems').children.length)addOrderItem();}catch(e){$('loading').innerHTML=`<div class="brand-mark">I3D</div><div style="font-weight:800">${t('dbError')}</div><div class="muted" style="max-width:480px;text-align:center;padding:12px">${esc(e.message)}</div><div class="head-actions" style="justify-content:center"><button class="btn btn-primary" id="bootRetry">${t('retry')}</button><button class="btn btn-danger" id="bootReset">${t('deleteMyData')}</button></div>`;$('bootRetry').addEventListener('click',()=>location.reload());$('bootReset').addEventListener('click',async()=>{if(!confirm(t('deleteConfirm')))return;try{await callApi('resetData');location.reload()}catch(err){toast(err.message,true)}});}}
if(window.I3D)boot();else window.addEventListener('i3d-ready',boot,{once:true});"""
rep_line('(async function boot(){try{', NEW_BLOCK)

# ---------------------------------------------------------------- I18N
m = re.search(r"const I18N=\{(.*?)\n\};", s, re.S)
assert m, 'لم أجد كائن I18N'
i18n = m.group(0)
ar_start = i18n.index('ar:{')
en_start = i18n.index('en:{')
ar_blk, en_blk = i18n[ar_start:en_start], i18n[en_start:]


def setkey(blk, key, val):
    assert "'" not in val, f'استخدم ’ بدل الفاصلة العليا في {key}'
    pat = re.compile(r"(?<![A-Za-z0-9_])" + re.escape(key) + r":'(?:[^'\\]|\\.)*'")
    assert len(pat.findall(blk)) == 1, f'مفتاح I18N غير فريد/غير موجود: {key} ({len(pat.findall(blk))})'
    return pat.sub(lambda _: f"{key}:'{val}'", blk, count=1)


AR_SET = {
    'connecting': 'جارٍ التحميل…', 'personalStorage': 'بياناتك محفوظة على هذا الجهاز فقط', 'profile': 'التخزين والخصوصية',
    'storageLocation': 'مكان تخزين البيانات', 'yourOwnDrive': 'ذاكرة هذا الجهاز · لا حاجة لإنترنت أو حساب',
    'backupDesc': 'نزّل نسخة JSON كاملة من بياناتك، أو استورد نسخة سابقة (تعمل أيضاً مع النسخ القديمة المصدّرة من إصدار Google Sheets).',
    'deleteDataWarning': 'يحذف كل الزبائن والطلبات والمخزون والمصاريف من هذا الجهاز نهائياً ويعيد الإعدادات الافتراضية. نزّل نسخة احتياطية أولاً.',
    'deleteMyData': 'مسح كل البيانات', 'dbError': 'تعذر تحميل البيانات.',
    'googleAccount': 'الجهاز', 'noEmail': 'الجهاز', 'deleteConfirm': 'سيتم حذف كل بياناتك من هذا الجهاز ولا يمكن التراجع. هل أنت متأكد؟', 'deleted': 'تم مسح البيانات.'
}
EN_SET = {
    'connecting': 'Loading…', 'personalStorage': 'Your data stays on this device', 'profile': 'Storage & privacy',
    'storageLocation': 'Data storage', 'yourOwnDrive': 'This device · no internet or account needed',
    'backupDesc': 'Download a full JSON copy of your data, or import a previous one (also works with backups from the old Google Sheets version).',
    'deleteDataWarning': 'Permanently deletes all customers, orders, stock and expenses from this device and restores default settings. Download a backup first.',
    'deleteMyData': 'Erase all data', 'dbError': 'Could not load the data.',
    'googleAccount': 'Device', 'noEmail': 'Device', 'deleteConfirm': 'All your data will be permanently deleted from this device. This cannot be undone. Are you sure?', 'deleted': 'Data erased.'
}
for k, v in AR_SET.items():
    ar_blk = setkey(ar_blk, k, v)
for k, v in EN_SET.items():
    en_blk = setkey(en_blk, k, v)

AR_NEW = {
    'offlineTitle': '● يعمل بدون إنترنت', 'offlineTag': 'بدون إنترنت', 'localMode': 'وضع محلي', 'dataSize': 'حجم البيانات', 'recordsCount': 'عدد السجلات', 'appVersion': 'إصدار التطبيق',
    'exportBtn': 'تصدير', 'exportTitle': 'تصدير البيانات', 'exportDesc': 'صدّر جداولك كملف Excel (يفتح أيضاً في Google Sheets) أو PDF.',
    'exportTables': 'الجداول المطلوبة', 'exportFrom': 'من تاريخ', 'exportTo': 'إلى تاريخ',
    'exportRangeHint': 'الفترة تُطبَّق على الطلبات والمصاريف وحركات المخزون والملخص فقط.', 'exportRangeBad': 'تاريخ البداية بعد تاريخ النهاية.',
    'exportXlsx': 'ملف Excel (.xlsx)', 'exportPdf': 'ملف PDF', 'exporting': 'جارٍ تجهيز الملف…', 'exportDone': 'تم تجهيز الملف.',
    'exportSaved': 'حُفظت نسخة في', 'exportPick': 'اختر جدولاً واحداً على الأقل.', 'exportFail': 'تعذر إنشاء الملف.', 'receiptBusy': 'جارٍ إنشاء الوصل…',
    'tbl_summary': 'ملخص المبيعات والأرباح', 'tbl_orders': 'الطلبات', 'tbl_orderItems': 'تفاصيل قطع الطلبات', 'tbl_customers': 'الزبائن',
    'tbl_filaments': 'مخزون الفيلامنت', 'tbl_stockMovements': 'حركات المخزون', 'tbl_suppliers': 'الموردون', 'tbl_expenses': 'المصاريف',
    'importBackup': 'استيراد نسخة احتياطية', 'importConfirm': 'سيتم استبدال كل بيانات التطبيق الحالية بمحتوى الملف. يُنصح بتنزيل نسخة احتياطية أولاً. هل تريد المتابعة؟',
    'importDone': 'تم استيراد البيانات بنجاح.', 'importInvalid': 'تعذر قراءة الملف. اختر ملف نسخة احتياطية JSON صالحاً.', 'retry': 'إعادة المحاولة'
}
EN_NEW = {
    'offlineTitle': '● Works offline', 'offlineTag': 'Offline', 'localMode': 'Local mode', 'dataSize': 'Data size', 'recordsCount': 'Records', 'appVersion': 'App version',
    'exportBtn': 'Export', 'exportTitle': 'Export data', 'exportDesc': 'Export your tables as Excel (also opens in Google Sheets) or PDF.',
    'exportTables': 'Tables to export', 'exportFrom': 'From date', 'exportTo': 'To date',
    'exportRangeHint': 'The date range applies to orders, expenses, stock movements and the summary only.', 'exportRangeBad': 'The start date is after the end date.',
    'exportXlsx': 'Excel file (.xlsx)', 'exportPdf': 'PDF file', 'exporting': 'Preparing the file…', 'exportDone': 'The file is ready.',
    'exportSaved': 'A copy was saved in', 'exportPick': 'Choose at least one table.', 'exportFail': 'Could not create the file.', 'receiptBusy': 'Creating the receipt…',
    'tbl_summary': 'Sales & profit summary', 'tbl_orders': 'Orders', 'tbl_orderItems': 'Order items', 'tbl_customers': 'Customers',
    'tbl_filaments': 'Filament stock', 'tbl_stockMovements': 'Stock movements', 'tbl_suppliers': 'Suppliers', 'tbl_expenses': 'Expenses',
    'importBackup': 'Import backup', 'importConfirm': 'This replaces ALL current app data with the file contents. Download a backup first. Continue?',
    'importDone': 'Data imported successfully.', 'importInvalid': 'Could not read the file. Choose a valid JSON backup file.', 'retry': 'Retry'
}
for d in (AR_NEW, EN_NEW):
    for v in d.values():
        assert "'" not in v and '\\' not in v, v

ar_anchor = "dataRefreshed:'تم تحديث البيانات'"
en_anchor = "dataRefreshed:'Data refreshed'"
assert ar_blk.count(ar_anchor) == 1 and en_blk.count(en_anchor) == 1
ar_blk = ar_blk.replace(ar_anchor, ar_anchor + ''.join(f",{k}:'{v}'" for k, v in AR_NEW.items()))
en_blk = en_blk.replace(en_anchor, en_anchor + ''.join(f",{k}:'{v}'" for k, v in EN_NEW.items()))
new_i18n = i18n[:ar_start] + ar_blk + en_blk
s = s.replace(i18n, new_i18n, 1)

# ---------------------------------------------------------------- فحص نهائي: لا بقايا للاتصال بـ Google
open(out_path,"w",encoding="utf-8").write(s)
for bad in ['google.script', 'Google Sheets', 'Google Drive', 'حساب Google', 'sheetLink', 'profileEmail', 'disconnectDatabase', 'downloadJson']:
    # العبارة مسموحة فقط داخل نصوص مساعدة تشرح التوافق (Google Sheets في exportDesc/backupDesc)
    hits = [m.start() for m in re.finditer(re.escape(bad), s)]
    allowed = {'Google Sheets': 8}
    if bad in allowed:
        assert len(hits) <= allowed[bad], f'{bad} أكثر من المتوقع: {len(hits)}'
    else:
        assert not hits, f'بقيت إشارة إلى {bad}'

open(out_path, 'w', encoding='utf-8').write(s)
print('OK ->', out_path, len(s), 'bytes')

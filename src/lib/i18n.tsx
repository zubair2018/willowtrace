'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';

export const dict = {
  en: {
    app: 'WillowTrace', home: 'Home', logs: 'Logs', newLog: 'New log', batches: 'Batches', newBatch: 'New batch',
    sell: 'Sell', sales: 'Sales', ledger: 'Ledger', seasoning: 'Seasoning', bats: 'Bats', makeBats: 'Make bats',
    scan: 'Scan QR', admin: 'Admin', settings: 'Settings', signOut: 'Sign out', save: 'Save', cancel: 'Cancel',
    village: 'Village', treeOwner: 'Tree owner', girth: 'Girth (cm)', length: 'Length (cm)', date: 'Date',
    volume: 'Volume', estClefts: 'Estimated clefts', gradeA: 'Grade A', gradeB: 'Grade B', gradeC: 'Grade C',
    buyer: 'Buyer', seller: 'Seller', quantity: 'Quantity', pricePerCleft: 'Price per cleft', total: 'Total', paid: 'Paid',
    balance: 'Balance', status: 'Status', pending: 'Pending', confirmed: 'Confirmed', rejected: 'Rejected',
    confirm: 'Confirm', reject: 'Reject', receipt: 'Receipt', print: 'Print', moisture: 'Moisture %', target: 'Target %',
    ready: 'Ready to use', addReading: 'Add reading', model: 'Model', weight: 'Weight (g)', maker: 'Maker',
    remaining: 'Remaining', sold: 'Sold', flagged: 'Flag: sold more than produced', online: 'Online', offline: 'Offline',
    syncNow: 'Sync now', syncing: 'Syncing…', waiting: 'Waiting for admin approval', approve: 'Approve', login: 'Sign in',
    sendOtp: 'Send code', verify: 'Verify', phone: 'Phone (+91…)', email: 'Email', enterOtp: 'Enter the code',
    name: 'Your name', business: 'Business name', role: 'I am a', sawmill: 'Sawmill', factory: 'Bat factory',
    language: 'Language', incoming: 'Incoming', purchases: 'Purchases', loading: 'Loading…', noData: 'Nothing here yet',
    exportCsv: 'Export CSV', origin: 'Wood origin', chain: 'Chain of custody', verified: 'Verified Kashmir willow bat',
    notFound: 'Not found', batchCode: 'Batch code', yieldSettings: 'Yield settings', yieldFactor: 'Usable share of log (0-1)',
    cleftSize: 'Cleft size L x W x T (cm)', selectLogs: 'Select logs for this batch', cleftCount: 'Cleft count',
    unsynced: 'unsynced', failedItems: 'Failed items', retry: 'Retry', stockIn: 'Stock produced', moneyPending: 'Money pending',
    moneyReceived: 'Money received', month: 'Month', all: 'All', allMonths: 'All months', printTag: 'Print tag',
    labelSheet: 'Label sheet (PDF)', howMany: 'How many bats', pickBatch: 'Pick a batch', pickBuyer: 'Pick a buyer',
    notes: 'Notes', addPayment: 'Update paid amount', cutOn: 'Cut on', seasonedFrom: 'Seasoned from', to: 'to',
    lastMoisture: 'Last moisture', readings: 'readings', madeOn: 'Made on', sawmillLbl: 'Sawmill', factoryLbl: 'Maker',
    pendingApproval: 'Pending approvals', counts: 'Totals', noAccess: 'No access', or: 'or', code: 'Code',
    manualCode: 'Or type a code', open: 'Open', soldTo: 'Sold to', bought: 'Bought', from: 'From', thanks: 'Thank you',
  },
  ur: {
    app: 'ول ٹریس', home: 'ہوم', logs: 'لاگز', newLog: 'نیا لاگ', batches: 'بیچز', newBatch: 'نیا بیچ',
    sell: 'فروخت', sales: 'فروخت کا ریکارڈ', ledger: 'کھاتہ', seasoning: 'سوکھنے کا عمل', bats: 'بلے', makeBats: 'بلے بنائیں',
    scan: 'کیو آر اسکین', admin: 'ایڈمن', settings: 'سیٹنگز', signOut: 'لاگ آؤٹ', save: 'محفوظ کریں', cancel: 'منسوخ',
    village: 'گاؤں', treeOwner: 'درخت کا مالک', girth: 'گھیراؤ (سینٹی میٹر)', length: 'لمبائی (سینٹی میٹر)', date: 'تاریخ',
    volume: 'حجم', estClefts: 'اندازاً کلیفٹ', gradeA: 'گریڈ اے', gradeB: 'گریڈ بی', gradeC: 'گریڈ سی',
    buyer: 'خریدار', seller: 'بیچنے والا', quantity: 'تعداد', pricePerCleft: 'فی کلیفٹ قیمت', total: 'کل', paid: 'ادا شدہ',
    balance: 'باقی', status: 'حالت', pending: 'زیر التوا', confirmed: 'تصدیق شدہ', rejected: 'مسترد',
    confirm: 'تصدیق', reject: 'مسترد کریں', receipt: 'رسید', print: 'پرنٹ', moisture: 'نمی %', target: 'ہدف %',
    ready: 'استعمال کے لیے تیار', addReading: 'ریڈنگ شامل کریں', model: 'ماڈل', weight: 'وزن (گرام)', maker: 'بنانے والا',
    remaining: 'باقی', sold: 'فروخت شدہ', flagged: 'خبردار: پیداوار سے زیادہ فروخت', online: 'آن لائن', offline: 'آف لائن',
    syncNow: 'ابھی سنک کریں', syncing: 'سنک ہو رہا ہے…', waiting: 'ایڈمن کی منظوری کا انتظار', approve: 'منظور کریں', login: 'لاگ ان',
    sendOtp: 'کوڈ بھیجیں', verify: 'تصدیق کریں', phone: 'فون (+91…)', email: 'ای میل', enterOtp: 'کوڈ درج کریں',
    name: 'آپ کا نام', business: 'کاروبار کا نام', role: 'میں ہوں', sawmill: 'آرا مل', factory: 'بلے کا کارخانہ',
    language: 'زبان', incoming: 'آمدہ', purchases: 'خریداری', loading: 'لوڈ ہو رہا ہے…', noData: 'ابھی کچھ نہیں',
    exportCsv: 'سی ایس وی ایکسپورٹ', origin: 'لکڑی کا ماخذ', chain: 'ہاتھوں کا سلسلہ', verified: 'تصدیق شدہ کشمیری ولو بلا',
    notFound: 'نہیں ملا', batchCode: 'بیچ کوڈ', yieldSettings: 'پیداوار کی سیٹنگز', yieldFactor: 'لاگ کا قابل استعمال حصہ (0-1)',
    cleftSize: 'کلیفٹ سائز L x W x T (سینٹی میٹر)', selectLogs: 'اس بیچ کے لیے لاگز چنیں', cleftCount: 'کلیفٹ کی تعداد',
    unsynced: 'غیر سنک', failedItems: 'ناکام اندراجات', retry: 'دوبارہ کوشش', stockIn: 'تیار مال', moneyPending: 'بقایا رقم',
    moneyReceived: 'وصول شدہ رقم', month: 'مہینہ', all: 'سب', allMonths: 'تمام مہینے', printTag: 'ٹیگ پرنٹ',
    labelSheet: 'لیبل شیٹ (پی ڈی ایف)', howMany: 'کتنے بلے', pickBatch: 'بیچ چنیں', pickBuyer: 'خریدار چنیں',
    notes: 'نوٹس', addPayment: 'ادا شدہ رقم اپڈیٹ', cutOn: 'کٹائی کی تاریخ', seasonedFrom: 'سوکھنے کی مدت', to: 'تا',
    lastMoisture: 'آخری نمی', readings: 'ریڈنگز', madeOn: 'تیاری کی تاریخ', sawmillLbl: 'آرا مل', factoryLbl: 'بنانے والا',
    pendingApproval: 'زیر التوا منظوریاں', counts: 'کل تعداد', noAccess: 'رسائی نہیں', or: 'یا', code: 'کوڈ',
    manualCode: 'یا کوڈ لکھیں', open: 'کھولیں', soldTo: 'فروخت بنام', bought: 'خریدا', from: 'از', thanks: 'شکریہ',
  },
} as const;

export type Lang = keyof typeof dict;
export type Key = keyof typeof dict.en;

const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: (k: Key) => string }>({
  lang: 'en', setLang: () => {}, t: (k) => dict.en[k],
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('en');
  useEffect(() => {
    const saved = window.localStorage.getItem('wt_lang') as Lang | null;
    if (saved === 'en' || saved === 'ur') setLangState(saved);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
  }, [lang]);
  const setLang = useCallback((l: Lang) => { setLangState(l); window.localStorage.setItem('wt_lang', l); }, []);
  const t = useCallback((k: Key) => (dict[lang] as any)[k] ?? dict.en[k] ?? k, [lang]);
  return <Ctx.Provider value={{ lang, setLang, t }}>{children}</Ctx.Provider>;
}
export const useT = () => useContext(Ctx);

import { money } from '@/lib/util';
import { rupeesInWords } from '@/lib/words';

export interface Party { name: string; address?: string | null; village?: string | null; phone?: string | null; gstin?: string | null }
export interface InvoiceProps {
  title: string; from: Party; toLabel: string; to: Party; no: string; date: string; vehicle?: string | null;
  items: { label: string; unit: string; qty: number; rate: number; amount: number }[];
  subtotal: number; transport?: number; total: number; paid: number; notes?: string | null; payments?: { date: string; amount: number; mode: string }[];
}
const line = (v?: string | null) => (v ? <p>{v}</p> : null);

/** Standard A4 bill used for every bill in the app (sale, purchase, lot). Printing shows only this sheet. */
export default function Invoice(p: InvoiceProps) {
  const due = Math.max(0, p.total - p.paid);
  return (
    <div className="invoice-sheet mx-auto min-w-[640px] max-w-[794px] border border-stone-500 bg-white p-5 text-[13px] leading-snug text-black">
      <div className="border-b-2 border-black pb-2 text-center">
        <p className="text-2xl font-extrabold uppercase tracking-wide">{p.from.name}</p>
        {line(p.from.address)}{line(p.from.village)}
        <p>{[p.from.phone && `Mob: ${p.from.phone}`, p.from.gstin && `GSTIN: ${p.from.gstin}`].filter(Boolean).join('  |  ')}</p>
      </div>
      <p className="my-2 bg-stone-200 py-1 text-center text-base font-bold tracking-widest">{p.title}</p>
      <div className="grid grid-cols-2 border border-black">
        <div className="border-r border-black p-2"><p className="text-xs font-bold uppercase text-stone-600">{p.toLabel}</p><p className="text-base font-bold">{p.to.name}</p>{line(p.to.address)}{line(p.to.village)}{p.to.phone && <p>Mob: {p.to.phone}</p>}{p.to.gstin && <p>GSTIN: {p.to.gstin}</p>}</div>
        <div className="p-2"><p><b>Bill No:</b> {p.no}</p><p><b>Date:</b> {p.date.split('-').reverse().join('/')}</p>{p.vehicle && <p><b>Vehicle No:</b> {p.vehicle}</p>}</div>
      </div>
      <table className="mt-2 w-full border-collapse border border-black">
        <thead><tr className="bg-stone-100 text-left">{['#', 'Description', 'Unit', 'Qty', 'Rate (₹)', 'Amount (₹)'].map((h, i) => <th key={h} className={`border border-black px-2 py-1 ${i > 2 ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
        <tbody>
          {p.items.map((i, n) => <tr key={n}><td className="border border-black px-2 py-1">{n + 1}</td><td className="border border-black px-2 py-1">{i.label}</td><td className="border border-black px-2 py-1">{i.unit}</td>
            <td className="border border-black px-2 py-1 text-right">{i.qty}</td><td className="border border-black px-2 py-1 text-right">{i.rate.toFixed(2)}</td><td className="border border-black px-2 py-1 text-right">{i.amount.toFixed(2)}</td></tr>)}
          {Array.from({ length: Math.max(0, 5 - p.items.length) }).map((_, n) => <tr key={'b' + n}>{[0, 1, 2, 3, 4, 5].map((c) => <td key={c} className="border border-black px-2 py-3">&nbsp;</td>)}</tr>)}
        </tbody>
      </table>
      <div className="grid grid-cols-2 gap-3 pt-2">
        <div><p className="text-xs font-bold uppercase text-stone-600">Amount in words</p><p className="font-semibold">{rupeesInWords(p.total)}</p>
          {p.notes && <p className="mt-2"><b>Notes:</b> {p.notes}</p>}
          {!!p.payments?.length && <div className="mt-2"><p className="text-xs font-bold uppercase text-stone-600">Payments</p>{p.payments.map((x, n) => <p key={n}>{x.date.split('-').reverse().join('/')} · {x.mode} · {money(x.amount)}</p>)}</div>}</div>
        <table className="h-fit w-full border-collapse border border-black"><tbody>
          <tr><td className="border border-black px-2 py-1">Sub total</td><td className="border border-black px-2 py-1 text-right">{p.subtotal.toFixed(2)}</td></tr>
          {!!p.transport && <tr><td className="border border-black px-2 py-1">Transport</td><td className="border border-black px-2 py-1 text-right">{p.transport.toFixed(2)}</td></tr>}
          <tr className="bg-stone-100 text-base font-extrabold"><td className="border border-black px-2 py-1">Total</td><td className="border border-black px-2 py-1 text-right">₹ {p.total.toFixed(2)}</td></tr>
          <tr><td className="border border-black px-2 py-1">Paid</td><td className="border border-black px-2 py-1 text-right">{p.paid.toFixed(2)}</td></tr>
          <tr className="font-bold"><td className="border border-black px-2 py-1">Balance due</td><td className="border border-black px-2 py-1 text-right">{due.toFixed(2)}</td></tr></tbody></table>
      </div>
      <p className="mt-3 text-xs text-stone-600">Goods once sold will not be taken back. Please check quantity and quality at the time of delivery.</p>
      <div className="mt-10 grid grid-cols-2 text-center text-xs"><p className="border-t border-black pt-1 mx-6">Receiver’s signature</p><p className="border-t border-black pt-1 mx-6">For {p.from.name}<br />Authorised signatory</p></div>
    </div>);
}
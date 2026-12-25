import { useState } from 'react';
import { DAY, MIN, NOW } from '../data';
import { can, live } from '../api';
import { useDb } from '../store';
import { ago, Bars, Columns, date, dayKey, Figures, Head, inr, Panel } from '../ui';
import { breakEvenGmv, finance, vendorOf } from '../select';

export function Overview() {
  const db = useDb(); const f = finance(NOW - 30 * DAY);
  const subs = db.orders.flatMap((o) => o.subs);
  const late = subs.filter((s) => s.status === 'awaiting').map((s) => ({ s, left: 15 - (NOW - s.placed) / MIN }));
  const q = db.overview?.queue, t = db.overview?.totals;
  const queue: [string, number, string, string][] = [
    ['Orders waiting for a vendor', q?.awaitingVendor ?? late.length, 'exceptions', late.length ? `${late.filter((x) => x.left < 0).length} past the 15 minute limit` : 'All answered'],
    ['Refunds to send', q?.refunds ?? subs.filter((s) => s.refund === 'Pending').length, 'refunds', 'Customers have already paid'],
    ['Returns to decide', q?.returns ?? subs.filter((s) => s.status === 'return_requested').length, 'returns', 'Vendor and customer are waiting'],
    ['Vendors to review', q?.vendors ?? db.vendors.filter((v) => v.status === 'Pending review').length, 'vendor-queue', 'Cannot sell until approved'],
    ['Products to review', q?.products ?? db.products.filter((p) => p.status === 'Pending approval').length, 'products', 'Hidden from customers'],
    ['Open tickets', q?.tickets ?? db.tickets.filter((t) => t.status === 'Open' || t.status === 'Escalated').length, 'tickets', live ? 'Customers and vendors' : `${db.tickets.filter((t) => t.status === 'Escalated').length} escalated`],
  ];
  const days = db.overview ? db.overview.byDay.map((d) => ({ label: date(new Date(`${d.day}T12:00:00+05:30`).getTime()), value: d.value })) : daily(30);
  const parts: [string, number, string][] = [['Owed or paid to vendors', f.vendorNet, 'a'], ['Gateway fees', f.gateway, 'b'], ['Tax set aside', f.taxes, 'c'], ['Our commission', f.commission, 'd']];
  const sum = parts.reduce((a, p) => a + p[1], 0);
  return <><Head title="Overview" note={`Last 30 days to ${date(NOW)}${live ? '.' : '. Sample data.'}`} />
    <div className="split"><Panel title="Needs a decision"><ul className="queue">{queue.filter((x) => x[1]).map(([t, n, to, why]) => <li key={t}><a href={'#' + to}><b>{n}</b><span>{t}<small>{why}</small></span></a></li>)}</ul></Panel>
      {can('Finance') && <Panel title="Where completed sales went"><p className="big">{inr(f.customerPaid)}</p><p>Paid by customers on {f.count} completed vendor orders.</p>
        <div className="flow" role="img" aria-label={parts.map((p) => `${p[0]} ${inr(p[1])}`).join(', ')}>{parts.map(([l, v, c]) => <i key={l} className={c} style={{ flexGrow: Math.max(v / sum, 0.008) }} />)}</div>
        <dl className="key">{parts.map(([l, v, c]) => <div key={l}><dt className={c}>{l}</dt><dd>{inr(v)}</dd></div>)}</dl><a href="#pnl">See profit and loss</a></Panel>}</div>
    <Panel title="Orders by day"><Columns label="Order value" rows={days} fmt={inr} /></Panel>
    <Panel title="Marketplace"><Figures rows={[['Orders', t?.orders ?? db.orders.filter((o) => o.pay === 'Paid').length], ['Active vendors', t?.activeVendors ?? db.vendors.filter((v) => v.status === 'Active').length, `of ${t?.vendors ?? db.vendors.length} registered`], ['Live products', t?.liveProducts ?? db.products.filter((p) => p.status === 'Active').length], ['Customers', t?.customers ?? db.customers.length], ['Failed payments', t?.failedPayments ?? db.orders.filter((o) => o.pay === 'Failed').length], ['Payable to vendors now', inr(subs.filter((s) => s.settled === 'Payable').reduce((a, s) => a + s.money.vendorNet, 0))]]} /></Panel>
    <Panel title="Latest orders"><ul className="lines">{db.orders.slice(0, 5).map((o) => <li key={o.id}><a href={'#order_' + o.id}>{o.id}</a><span>{o.subs.map((s) => vendorOf(s.vendorId).shop).join(', ') || 'Payment failed'}</span><span>{inr(o.total)}</span><time>{ago(o.placed)}</time></li>)}</ul></Panel></>;
}

function daily(n: number) {
  const db = useDb(); const today = dayKey(NOW);
  return Array.from({ length: n }, (_, i) => { const k = today - n + 1 + i; return { label: date(NOW - (n - 1 - i) * DAY), value: db.orders.filter((o) => o.pay === 'Paid' && dayKey(o.placed) === k).reduce((a, o) => a + o.total, 0) }; });
}

export function Analytics() {
  const db = useDb(); const [days, setDays] = useState(30); const [vendor, setVendor] = useState('');
  const from = NOW - days * DAY;
  const orders = db.orders.filter((o) => o.placed >= from); const subs = orders.flatMap((o) => o.subs).filter((s) => !vendor || s.vendorId === vendor);
  const by = (key: (s: typeof subs[0]) => string) => { const m = new Map<string, number>(); subs.forEach((s) => m.set(key(s), (m.get(key(s)) ?? 0) + s.goods)); return [...m].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value })); };
  const done = subs.filter((s) => s.status === 'completed').length, answered = subs.filter((s) => s.status !== 'awaiting');
  const p = (a: number, b: number) => b ? `${Math.round(a / b * 100)}%` : 'No orders';
  return <><Head title="Analytics" note="Change the period or vendor to update every figure below."><select aria-label="Period" value={days} onChange={(e) => setDays(+e.target.value)}><option value={7}>Last 7 days</option><option value={14}>Last 14 days</option><option value={30}>Last 30 days</option></select>
    <select aria-label="Vendor" value={vendor} onChange={(e) => setVendor(e.target.value)}><option value="">All vendors</option>{[...new Map(db.orders.flatMap((o) => o.subs).map((s) => [s.vendorId, vendorOf(s.vendorId)])).values()].map((v) => <option key={v.id} value={v.id}>{v.shop}</option>)}</select></Head>
    <Panel><Figures rows={[['Order value', inr(subs.reduce((a, s) => a + s.goods, 0))], ['Vendor orders', subs.length], ['Accepted by vendors', p(answered.filter((s) => !['rejected', 'expired'].includes(s.status)).length, answered.length)], ['Completed', p(done, subs.length)], ['Cancelled', p(subs.filter((s) => s.status === 'cancelled').length, subs.length)], ['Break-even order value', inr(breakEvenGmv()), 'Per month, at current costs']]} /></Panel>
    <div className="split"><Panel title="By vendor"><Bars rows={by((s) => vendorOf(s.vendorId).shop)} fmt={inr} /></Panel><Panel title="By category"><Bars rows={by((s) => db.products.find((x) => x.id === s.lines[0].productId)?.category ?? 'Other')} fmt={inr} /></Panel></div></>;
}

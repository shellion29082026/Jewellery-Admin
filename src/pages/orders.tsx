import { useState, type FormEvent } from 'react';
import { MIN, NOW, type SubOrder } from '../data';
import { patch, post } from '../api';
import { act, me, useDb } from '../store';
import { allSubs, customerOf, findSub, vendorOf } from '../select';
import { ago, Ask, Empty, Facts, grams, Head, inr, Jewel, makeup, Panel, Pill, Table, time, Timeline } from '../ui';
import { parentStatus, statusLabel } from '../rules';
import { PriceTable } from './catalogue';

const orderStatus = (o: { pay: string; subs: SubOrder[] }) => o.pay === 'Failed' ? 'Payment failed' : parentStatus(o.subs.map((s) => s.status));
const log = (s: SubOrder, text: string) => s.events.push({ at: NOW, text });

/** Ends a vendor order before handover: restores stock, queues the refund and stops any payout. */
function stop(db: ReturnType<typeof useDb>, s: SubOrder, status: 'cancelled' | 'expired', reason: string) {
  s.status = status; s.reason = reason; s.refund = 'Pending'; s.settled = 'Not due';
  s.lines.forEach((l) => { const v = db.products.find((p) => p.id === l.productId)?.variants.find((x) => x.sku === l.sku); if (v) { v.stock += l.qty; if (l.huid) { v.huids.push(l.huid); if (l.cert) v.certs[l.huid] = l.cert; } } });
  log(s, `${statusLabel[status]}: ${reason}. Stock restored, refund queued.`);
}

export function Orders() {
  const db = useDb();
  return <><Head title="Orders" note="One checkout can hold orders for several shops. Open it to see each shop's part." /><Panel><Table csv="orders" rows={db.orders} id={(o) => o.id} href={(o) => 'order_' + o.id} find={(o) => `${o.id} ${customerOf(o.customerId).name} ${o.subs.map((s) => vendorOf(s.vendorId).shop).join(' ')}`} filters={[{ label: 'Status', of: orderStatus }, { label: 'Payment', of: (o) => o.method }]} cols={[
    { h: 'Order', v: (o) => o.id, s: (o) => o.id }, { h: 'Customer', v: (o) => customerOf(o.customerId).name, s: (o) => customerOf(o.customerId).name }, { h: 'Shops', v: (o) => o.subs.length || 'None', s: (o) => o.subs.length, n: true }, { h: 'Total', v: (o) => inr(o.total), s: (o) => o.total / 100, n: true }, { h: 'Placed', v: (o) => ago(o.placed), s: (o) => o.placed }, { h: 'Status', v: (o) => <Pill>{orderStatus(o)}</Pill>, s: orderStatus }]} /></Panel></>;
}
const Lines = ({ s }: { s: SubOrder }) => <ul className="items">{s.lines.map((l) => <li key={l.sku}><Jewel kind={l.kind} metal={l.metal} gem={l.hex} size={68} /><span>{l.name}<small>{makeup(l)}, {l.color}</small><small>{l.huid ? `Hallmark ID ${l.huid}` : l.sku}{l.cert && `, certificate ${l.cert}`}</small></span><span>{l.qty} × {inr(l.price)}</span></li>)}</ul>;

export function OrderPage({ id }: { id: string }) {
  const db = useDb(); const o = db.orders.find((x) => x.id === id); if (!o) return <Empty>This order does not exist.</Empty>;
  const c = customerOf(o.customerId);
  return <><Head back={['orders', 'Orders']} title={o.id} note={<><Pill>{orderStatus(o)}</Pill> Placed {time(o.placed)}</>} />
    <Panel><Facts rows={[['Customer', <a href={'#customer_' + c.id}>{c.name}</a>], ['Paid by', o.method], ['Gateway reference', o.gatewayRef], ['Coupon', o.coupon ?? 'None'], ['PAN, for orders above ₹2 lakh', o.pan], ['Total', inr(o.total)], ['Payment', <Pill>{o.pay}</Pill>]]} /></Panel>
    {o.subs.map((s) => <Panel key={s.id} title={vendorOf(s.vendorId).shop} side={<Pill>{statusLabel[s.status]}</Pill>}><Lines s={s} /><p className="foot"><span>{s.mode}</span><span>Customer paid {inr(s.money.customerPays)}</span><a href={'#suborder_' + s.id}>Open {s.id}</a></p></Panel>)}
    {!o.subs.length && <Empty>The payment failed, so no shop received this order and no stock was taken.</Empty>}</>;
}
export function SubOrderPage({ id }: { id: string }) {
  const db = useDb(); const s = findSub(id); if (!s) return <Empty>This order does not exist.</Empty>;
  const m = s.money, early = ['awaiting', 'accepted', 'preparing', 'ready_pickup', 'ready_dispatch'].includes(s.status);
  return <><Head back={['order_' + s.orderId, s.orderId]} title={s.id} note={<><Pill>{statusLabel[s.status]}</Pill> {vendorOf(s.vendorId).shop}, {s.mode.toLowerCase()}</>}>
    {s.status === 'ready_pickup' && <Ask label="Record handover" title="Complete without the pickup code?" body="Use this only when the code will not work. Confirm the customer's identity with the shop." field={{ label: 'Reason' }} run={(r) => act('Completed pickup without code', s.id, () => post(`/admin/suborders/${s.id}/complete`, { reason: r }), () => { s.status = 'completed'; s.settled = 'On hold'; log(s, `Collected. Code skipped by ${me}: ${r}`); }, { reason: r })} />}
    {early && <Ask label="Cancel order" tone="danger" title={`Cancel ${s.id}?`} body={`${inr(m.customerPays)} goes to the refund queue. Other shops in this checkout are not affected.`} field={{ label: 'Reason' }} run={(r) => act('Cancelled order', s.id, () => post(`/admin/suborders/${s.id}/cancel`, { reason: r }), () => stop(db, s, 'cancelled', r), { reason: r, done: 'Cancelled. Refund added to the queue.' })} />}</Head>
    {s.reason && <p className="notice">Reason given: {s.reason}</p>}
    <div className="split"><Panel title="Items"><Lines s={s} /></Panel><Panel title="History"><Timeline items={s.events} /></Panel></div>
    <Panel title="Price at checkout"><PriceTable parts={s.lines[0].parts} diamond={!!s.lines[0].cert} rate={`${grams(s.lines[0].weightMg)} at ${inr(s.lines[0].rate)} a gram`} /></Panel>
    <Panel title="Money"><table className="sum"><tbody>
      {([['Items', s.goods], ['Marketplace coupon', -s.discount], ['Delivery', s.delivery], ['Customer paid', m.customerPays, 1], ['Marketplace coupon paid back to vendor', s.discount], ['Commission', -m.commission], ['GST on commission', -m.commissionGst], ['Gateway fee with GST', db.money.gatewayPaidBy === 'vendor' ? -m.gatewayFee : 0], ['Income tax deducted (TDS)', -m.tds], ['GST collected (TCS)', -m.tcs], ['Vendor receives', m.vendorNet, 1]] as [string, number, number?][]).filter((r) => r[1] || r[2]).map(([k, v, t]) => <tr key={k} className={t ? 'total' : ''}><td>{k}</td><td className="n">{inr(v, true)}</td></tr>)}</tbody></table><p>Payout: {s.settled}</p></Panel></>;
}
export function Exceptions() {
  const db = useDb();
  const rows = allSubs().filter((s) => ['awaiting', 'no_show', 'delivery_failed'].includes(s.status)).sort((a, b) => a.placed - b.placed);
  const age = (s: SubOrder) => Math.round((NOW - s.placed) / MIN);
  return <><Head title="Late and stuck orders" note="After 15 minutes without a reply the order is cancelled and refunded. Call the shop before then." /><Panel><Table rows={rows} id={(s) => s.id} empty="Nothing is late or stuck." href={(s) => 'suborder_' + s.id} cols={[{ h: 'Order', v: (s) => s.id }, { h: 'Shop', v: (s) => vendorOf(s.vendorId).shop }, { h: 'Shop phone', v: (s) => vendorOf(s.vendorId).phone }, { h: 'Problem', v: (s) => s.status === 'awaiting' ? age(s) > 15 ? <span className="alarm">{age(s) - 15} min over the limit</span> : `${15 - age(s)} min left to accept` : statusLabel[s.status] }, { h: 'Value', v: (s) => inr(s.money.customerPays), n: true },
    { h: 'Action', v: (s) => s.status === 'awaiting' ? <Ask label="Cancel and refund" title={`Cancel ${s.id}?`} body="The customer is refunded in full and the stock goes back on sale." run={() => act('Cancelled after no reply', s.id, () => post(`/admin/suborders/${s.id}/cancel`, { reason: 'No reply from shop' }), () => stop(db, s, 'expired', 'No reply from shop'), { done: 'Cancelled. Refund added to the queue.' })} /> : s.refund ? <Pill>{s.refund === 'Refunded' ? 'Refunded' : 'Refund pending'}</Pill> : <Ask label="Refund" title={`Refund ${s.id}?`} body="Confirm the shop has the item back first." run={() => act('Closed as not delivered', s.id, () => post(`/admin/suborders/${s.id}/cancel`, { reason: statusLabel[s.status] }), () => stop(db, s, 'cancelled', statusLabel[s.status]), { done: 'Refund added to the queue' })} /> }]} /></Panel></>;
}
export function Cancellations() {
  useDb(); const rows = allSubs().filter((s) => ['rejected', 'expired', 'cancelled'].includes(s.status));
  return <><Head title="Cancellations" note="Rejected by the shop, timed out, or cancelled by the customer." /><Panel><Table csv="cancellations" rows={rows} id={(s) => s.id} href={(s) => 'suborder_' + s.id} filters={[{ label: 'Type', of: (s) => statusLabel[s.status] }, { label: 'Vendor', of: (s) => vendorOf(s.vendorId).shop }]} cols={[{ h: 'Order', v: (s) => s.id, s: (s) => s.id }, { h: 'Shop', v: (s) => vendorOf(s.vendorId).shop, s: (s) => vendorOf(s.vendorId).shop }, { h: 'Type', v: (s) => <Pill>{statusLabel[s.status]}</Pill>, s: (s) => statusLabel[s.status] }, { h: 'Reason', v: (s) => s.reason ?? 'No reply', s: (s) => s.reason ?? 'No reply' }, { h: 'Refund', v: (s) => <Pill>{s.refund ?? 'Pending'}</Pill>, s: (s) => s.refund ?? '' }]} /></Panel></>;
}
export function Returns() {
  useDb(); const rows = allSubs().filter((s) => ['return_requested', 'returned'].includes(s.status) || s.refund === 'Declined');
  return <><Head title="Returns" note="Stock goes back on sale only after the shop has checked its weight, hallmark ID and tag. Exchanges are handled as a return and a new order." /><Panel><Table rows={rows} id={(s) => s.id} href={(s) => 'suborder_' + s.id} empty="No returns." cols={[{ h: 'Order', v: (s) => s.id }, { h: 'Item', v: (s) => s.lines[0].name }, { h: 'Shop', v: (s) => vendorOf(s.vendorId).shop }, { h: 'Reason', v: (s) => <span className="wrap">{s.reason}{s.disputed && <small>Shop disputes it: {s.disputed}</small>}</span> }, { h: 'Value', v: (s) => inr(s.money.customerPays), n: true }, { h: 'Decision', v: (s) => s.status === 'return_requested' ? <span className="actions"><Ask label="Accept" tone="main" title="Accept this return?" body="Confirm the shop has weighed the piece, matched the hallmark ID and any diamond certificate, and checked the tag. The refund joins the queue." run={() => act('Accepted return', s.id, () => post(`/admin/suborders/${s.id}/return`, { accept: true, reason: 'Checked with the shop' }), () => { s.status = 'returned'; s.refund = 'Pending'; s.settled = 'Not due'; log(s, 'Return accepted. Refund queued.'); })} /><Ask label="Decline" title="Decline this return?" field={{ label: 'Reason shown to customer' }} run={(r) => act('Declined return', s.id, () => post(`/admin/suborders/${s.id}/return`, { accept: false, reason: r }), () => { s.status = 'completed'; s.refund = 'Declined'; log(s, `Return declined: ${r}`); }, { reason: r })} /></span> : <Pill>{s.refund === 'Declined' ? 'Declined' : 'Returned'}</Pill> }]} /></Panel></>;
}
export function Refunds() {
  const db = useDb(); const rows = allSubs().filter((s) => s.refund === 'Pending' || s.refund === 'Refunded').sort((a, b) => (a.refund === 'Pending' ? 0 : 1) - (b.refund === 'Pending' ? 0 : 1));
  const due = rows.filter((r) => r.refund === 'Pending');
  return <><Head title="Refunds" note={due.length ? `${due.length} to send, ${inr(due.reduce((a, s) => a + s.money.customerPays, 0))} in total.` : 'Every refund has been sent.'} /><Panel><Table csv="refunds" rows={rows} id={(s) => s.id} href={(s) => 'suborder_' + s.id} filters={[{ label: 'Status', of: (s) => s.refund! }]} cols={[{ h: 'Order', v: (s) => s.id, s: (s) => s.id }, { h: 'Why', v: (s) => statusLabel[s.status], s: (s) => statusLabel[s.status] }, { h: 'Back to', v: (s) => db.orders.find((o) => o.id === s.orderId)!.method }, { h: 'Amount', v: (s) => inr(s.money.customerPays), s: (s) => s.money.customerPays / 100, n: true }, { h: 'Refund', v: (s) => s.refund === 'Refunded' ? <Pill>Refunded</Pill> : <Ask label="Send refund" tone="main" title={`Refund ${inr(s.money.customerPays)}?`} body="It goes to the original payment method. The commission on this order is reversed. This cannot be undone." run={() => act('Sent refund', s.id, () => post(`/admin/refunds/${s.refundId}/send`), () => { s.refund = 'Refunded'; log(s, `Refund of ${inr(s.money.customerPays)} sent`); }, { done: 'Refund sent' })} /> }]} /></Panel></>;
}
export function Tickets() {
  const db = useDb();
  return <><Head title="Support tickets" /><Panel><Table rows={db.tickets} id={(t) => t.id} href={(t) => 'ticket_' + t.id} find={(t) => `${t.subject} ${t.from}`} filters={[{ label: 'Status', of: (t) => t.status }, { label: 'From', of: (t) => t.who }]} cols={[{ h: 'Subject', v: (t) => t.subject, s: (t) => t.subject }, { h: 'From', v: (t) => `${t.from} (${t.who.toLowerCase()})`, s: (t) => t.from }, { h: 'Priority', v: (t) => <Pill>{t.priority}</Pill>, s: (t) => t.priority }, { h: 'Owner', v: (t) => t.owner }, { h: 'Opened', v: (t) => ago(t.at), s: (t) => t.at }, { h: 'Status', v: (t) => <Pill>{t.status}</Pill>, s: (t) => t.status }]} /></Panel></>;
}
export function TicketPage({ id }: { id: string }) {
  const db = useDb(); const t = db.tickets.find((x) => x.id === id); const [text, setText] = useState(''); if (!t) return <Empty>This ticket does not exist.</Empty>;
  const send = (e: FormEvent) => { e.preventDefault(); if (!text.trim()) return; void act('Replied to ticket', t.id, () => post(`/admin/tickets/${t.id}/reply`, { text: text.trim() }), () => { t.thread.push({ by: me, at: NOW, text: text.trim() }); t.status = 'Waiting on customer'; if (t.owner === 'Unassigned') t.owner = me; }, { done: 'Reply sent' }).then((ok) => { if (ok) setText(''); }); };
  const to = t.ref.startsWith('SM') ? 'order_' : t.ref.startsWith('P') ? 'product_' : t.ref.startsWith('V') ? 'vendor_' : 'batch_';
  return <><Head back={['tickets', 'Tickets']} title={t.subject} note={<><Pill>{t.status}</Pill> {t.from}{t.ref && <>, about <a href={`#${to}${t.ref}`}>{t.ref}</a></>}</>}>{t.status !== 'Closed' ? <><Ask label="Escalate" title="Escalate this ticket?" field={{ label: 'Reason' }} run={(r) => act('Escalated ticket', t.id, () => patch(`/admin/tickets/${t.id}`, { status: 'Escalated', priority: 'High', reason: r }), () => { t.status = 'Escalated'; t.priority = 'High'; }, { reason: r })} /><button className="btn main" onClick={() => act('Closed ticket', t.id, () => patch(`/admin/tickets/${t.id}`, { status: 'Closed' }), () => { t.status = 'Closed'; })}>Close ticket</button></> : <button className="btn" onClick={() => act('Reopened ticket', t.id, () => patch(`/admin/tickets/${t.id}`, { status: 'Open' }), () => { t.status = 'Open'; })}>Reopen</button>}</Head>
    <Panel><ol className="thread">{t.thread.map((m, i) => <li key={i} className={m.by === t.from ? '' : 'us'}><b>{m.by}</b><p>{m.text}</p><time>{time(m.at)}</time></li>)}</ol>{t.status !== 'Closed' && <form className="reply" onSubmit={send}><label>Reply<textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} /></label><button className="btn main" disabled={!text.trim()}>Send reply</button></form>}</Panel></>;
}

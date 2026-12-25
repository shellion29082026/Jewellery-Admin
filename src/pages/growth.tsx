import { useState } from 'react';
import { enc, file, live, put } from '../api';
import { DAY, NOW } from '../data';
import { say } from '../store';
import { save } from '../files';
import { act, useDb } from '../store';
import { allSubs, customerOf, finance, vendorOf } from '../select';
import { Ask, Columns, date, exportCsv, Figures, Head, inr, Panel, Pill, Switch, Table } from '../ui';
import { parentStatus, statusLabel } from '../rules';

export function TryOnRules() {
  const db = useDb(); const t = db.tryOn;
  const set = (label: string, k: 'daily' | 'retries' | 'keepDays' | 'minWidth', min: number, max: number, unit: string) => <Ask key={k} label="Change" title={label} field={{ label: `${label}, ${unit}`, type: 'number', value: String(t[k]), check: (x) => !(Number.isInteger(+x) && +x >= min && +x <= max) && `Enter a whole number from ${min} to ${max}` }} confirm="Save" run={(x) => act(`${label}: ${x}`, 'Try-on', () => put('/admin/try-on', { ...t, [k]: +x }), () => { t[k] = +x; })} />;
  return <><Head title="Try-on rules" note="Limits protect your bill. Every preview costs money, even when it is not good enough to use."><button className={'btn ' + (t.on ? 'danger' : 'main')} onClick={() => act(t.on ? 'Paused try-on' : 'Resumed try-on', 'All products', () => put('/admin/try-on', { ...t, on: !t.on }), () => { t.on = !t.on; })}>{t.on ? 'Pause try-on everywhere' : 'Resume try-on'}</button></Head>
    {!t.on && <p className="notice">Try-on is paused. The button is hidden in the customer app.</p>}
    <Panel title="Limits"><Table rows={[['Previews per customer each day', t.daily, 'daily', 1, 50, 'previews'], ['Free retries after a failure', t.retries, 'retries', 0, 5, 'retries'], ['Delete photos after', `${t.keepDays} days`, 'keepDays', 1, 30, 'days'], ['Smallest photo accepted', `${t.minWidth} px wide`, 'minWidth', 400, 2000, 'pixels']] as [string, string | number, 'daily', number, number, string][]} id={(r) => r[0]} cols={[{ h: 'Rule', v: (r) => r[0] }, { h: 'Now', v: (r) => r[1] }, { h: '', v: (r) => set(r[0], r[2], r[3], r[4], r[5]) }]} /></Panel>
    <Panel title="Where it is available"><Table rows={db.categories} id={(c) => c.name} cols={[{ h: 'Category', v: (c) => c.name }, { h: 'Photo needed', v: (c) => c.photo }, { h: 'Products ready', v: (c) => { const p = db.products.filter((x) => x.category === c.name); return `${c.tryOn ? p.filter((x) => x.tryOn).length : 0} of ${p.length}`; }, n: true }, { h: 'Try-on', v: (c) => <Switch on={c.tryOn} label={`Try-on for ${c.name}`} flip={() => act(c.tryOn ? 'Turned off try-on' : 'Turned on try-on', c.name, () => put(`/admin/categories/${enc(c.name)}`, { tryOn: !c.tryOn }), () => { c.tryOn = !c.tryOn; })} /> }]} /></Panel></>;
}
export function TryOnUsage() {
  const db = useDb(); const d = db.tryOnDays, req = d.reduce((a, x) => a + x.req, 0), bad = d.reduce((a, x) => a + x.failed, 0);
  const bad_ = (x: { failed: number; req: number }) => x.req ? x.failed / x.req : 0, worst = d.reduce((a, x) => bad_(x) > bad_(a) ? x : a), tried = d.filter((x) => x.req); const orders = db.orders.filter((o) => o.pay === 'Paid').length;
  if (!req) return <><Head title="Try-on usage" /><Panel><p>Nobody has used try-on in the last 30 days.</p></Panel></>;
  return <><Head title="Try-on usage" note={live ? bad_(worst) > 0.15 ? `On ${date(worst.at)}, ${Math.round(bad_(worst) * 100)}% of previews failed.` : 'Last 30 days.' : `On ${date(worst.at)}, ${Math.round(worst.failed / worst.req * 100)}% of previews failed because the provider was slow. It has recovered since.`} />
    <Panel><Figures rows={[['Previews asked for', req.toLocaleString('en-IN')], ['Worked', `${((1 - bad / req) * 100).toFixed(1)}%`], ['Usual wait', `${(tried.reduce((a, x) => a + x.ms, 0) / tried.length / 1000).toFixed(1)} s`], ['Estimated cost', inr(req * db.tryOn.costPaise), `Sample price, ${inr(db.tryOn.costPaise, true)} each`], ['Cost per paid order', inr(Math.round(req * db.tryOn.costPaise / Math.max(1, orders)), true)]]} /></Panel>
    <div className="split"><Panel><Columns label="Previews" fmt={(n) => String(n)} rows={d.map((x) => ({ label: date(x.at), value: x.req }))} /></Panel><Panel><Columns label="Failed" fmt={(n) => String(n)} rows={d.map((x) => ({ label: date(x.at), value: x.failed, warn: x === worst }))} /></Panel></div></>;
}
export function Coupons() {
  const db = useDb();
  return <><Head title="Coupons" note="On a marketplace coupon, the shop is still paid in full and you cover the difference."><Ask label="Add coupon" tone="main" title="Add a coupon" body="It starts switched off, as ₹100 off orders above ₹999." field={{ label: 'Code', check: (v) => !/^[A-Z0-9]{4,12}$/.test(v) ? 'Use 4 to 12 capital letters or numbers' : db.coupons.some((c) => c.code === v) && 'That code is already used' }} confirm="Add" run={(code) => act('Added coupon', code, () => put(`/admin/coupons/${code}`, { label: '₹100 off', amountOff: 10000, minGoods: 99900, fundedBy: 'Marketplace', useLimit: 100, endsAt: new Date(Date.now() + 30 * DAY).toISOString(), active: false }), () => { db.coupons.push({ code, kind: '₹100 off', min: 99900, funded: 'Marketplace', used: 0, limit: 100, ends: '2027-01-31', on: false }); })} /></Head>
    <Panel><Table rows={db.coupons} id={(c) => c.code} cols={[{ h: 'Code', v: (c) => c.code }, { h: 'Offer', v: (c) => c.kind }, { h: 'Minimum', v: (c) => inr(c.min), n: true }, { h: 'Paid for by', v: (c) => c.funded }, { h: 'Used', v: (c) => `${c.used} of ${c.limit}`, n: true }, { h: 'Ends', v: (c) => date(Date.parse(c.ends)) }, { h: 'On', v: (c) => <Switch on={c.on} label={c.code} flip={() => act(c.on ? 'Turned off coupon' : 'Turned on coupon', c.code, () => put(`/admin/coupons/${c.code}`, { ...c.raw, active: !c.on }), () => { c.on = !c.on; })} /> }]} /></Panel></>;
}
export function Messages() {
  const db = useDb();
  return <><Head title="Message templates" note="Words in curly brackets are filled in for each order. Keep them exactly as they are." /><Panel><Table rows={db.messages} id={(m) => m.name} filters={[{ label: 'To', of: (m) => m.to }]} cols={[{ h: 'Message', v: (m) => m.name }, { h: 'To', v: (m) => m.to }, { h: 'Sent by', v: (m) => m.via }, { h: 'Text', v: (m) => <span className="wrap">{m.body}</span> }, { h: '', v: (m) => <Ask label="Edit" title={m.name} field={{ label: 'Text', value: m.body, check: (v) => { const lost = (m.body.match(/\{\w+\}/g) ?? []).filter((k) => !v.includes(k)); return !!lost.length && `Put back ${lost.join(', ')}`; } }} confirm="Save text" run={(v) => act('Edited message', m.name, () => put(`/admin/message-templates/${enc(m.name)}`, { audience: m.to, via: m.via, body: v }), () => { m.body = v; })} /> }]} /></Panel></>;
}
export function Policies() {
  const db = useDb(); const drafts = db.policies.filter((p) => p.state === 'Draft').length;
  return <><Head title="Policies" note={drafts ? `${drafts} still need a lawyer's draft before launch.` : 'All policies are published.'} /><div className="policies">{db.policies.map((p) => <Panel key={p.name} title={p.name} side={<Pill>{p.state}</Pill>}><p>{p.body}</p><Ask label="Edit" title={p.name} field={{ label: 'Text', value: p.body }} confirm="Publish" run={(v) => act('Published policy', p.name, () => put(`/admin/policies/${enc(p.name)}`, { body: v, state: 'Published' }), () => { p.body = v; p.state = 'Published'; })} /></Panel>)}</div></>;
}
/** Reports the server builds from every order, not only those loaded here. */
const serverReport: Record<string, string> = { Sales: 'sales', 'Payouts and tax': 'payouts', Refunds: 'refunds', 'Try-on': 'try-on' };
export function Reports() {
  const db = useDb(); const [days, setDays] = useState(30); const from = NOW - days * DAY; const subs = allSubs().filter((s) => s.placed >= from), orders = db.orders.filter((o) => o.placed >= from); const r = (p: number) => p / 100;
  const list: [string, string, string[], () => (string | number)[][]][] = [
    ['Sales', 'Items, coupons, delivery and total for each vendor order', ['Order', 'Date', 'Shop', 'Metal', 'Net weight, g', 'Hallmark ID', 'Diamond certificate', 'Making charge', 'Items', 'Coupon', 'Delivery', 'Customer paid', 'Status'], () => subs.map((s) => [s.id, date(s.placed), vendorOf(s.vendorId).shop, s.lines[0].metal, s.lines[0].weightMg / 1000, s.lines[0].huid ?? '', s.lines[0].cert ?? '', r(s.lines[0].parts.making), r(s.goods), r(s.discount), r(s.delivery), r(s.money.customerPays), statusLabel[s.status]])],
    ['Orders', 'Every checkout with payment and status', ['Order', 'Date', 'Customer', 'Payment', 'Total', 'Status'], () => orders.map((o) => [o.id, date(o.placed), customerOf(o.customerId).name, o.method, r(o.total), o.pay === 'Failed' ? 'Payment failed' : parentStatus(o.subs.map((s) => s.status))])],
    ['Payouts and tax', 'Commission, fees, TDS, TCS and what each vendor receives', ['Order', 'Shop', 'Commission', 'GST on commission', 'Gateway fee', 'TDS', 'TCS', 'Vendor receives', 'Payout'], () => finance(from).subs.map((s) => [s.id, vendorOf(s.vendorId).shop, r(s.money.commission), r(s.money.commissionGst), r(s.money.gatewayFee), r(s.money.tds), r(s.money.tcs), r(s.money.vendorNet), s.settled])],
    ['Refunds', 'Amounts sent back or waiting', ['Order', 'Shop', 'Reason', 'Amount', 'Refund'], () => subs.filter((s) => s.refund).map((s) => [s.id, vendorOf(s.vendorId).shop, s.reason ?? '', r(s.money.customerPays), s.refund!])],
    ['Try-on', 'Previews, failures and wait time by day', ['Date', 'Previews', 'Failed', 'Average wait, ms'], () => db.tryOnDays.filter((d) => d.at >= from).map((d) => [date(d.at), d.req, d.failed, d.ms])],
  ];
  return <><Head title="Reports" note="Each file opens in Excel. Customer, vendor, stock and activity lists export from their own pages."><select aria-label="Period" value={days} onChange={(e) => setDays(+e.target.value)}><option value={7}>Last 7 days</option><option value={14}>Last 14 days</option><option value={30}>Last 30 days</option></select></Head>
    <Panel><Table rows={list} id={(l) => l[0]} cols={[{ h: 'Report', v: (l) => l[0] }, { h: 'Contains', v: (l) => l[1] }, { h: 'Rows', v: (l) => l[3]().length, n: true }, { h: '', v: (l) => <button className="btn quiet" onClick={() => live && serverReport[l[0]] ? void file(`/admin/reports/${serverReport[l[0]]}?format=csv&days=${days}`).then((b) => save(b, `${serverReport[l[0]]}.csv`)).catch((e: Error) => say(e.message, true)) : exportCsv(l[0].toLowerCase().replace(/ /g, '-'), l[2], l[3]())}>Export CSV</button> }]} /></Panel></>;
}

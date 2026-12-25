/** Fetches what each page needs and shapes it like the sample data, so pages work the same way with either. */
import { all, can, enc, get, onSession, session } from './api';
import { clearStubs, clockNow, DAY, db, dropStubs, stubCustomer, stubVendor, type Db, type Line, type Order, type Product, type SubOrder, type Vendor } from './data';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type J = any;
const ms = (t: string | null) => t ? new Date(t).getTime() : 0;

function toSub(s: J): SubOrder {
  stubVendor(s.vendorId, s.shop);
  return {
    id: s.id, orderId: s.orderId, vendorId: s.vendorId, status: s.status, mode: s.mode, goods: s.goods, discount: s.platformDiscount + s.vendorDiscount, delivery: s.delivery, placed: ms(s.placedAt), respondBy: ms(s.respondBy), reason: s.reason ?? s.return?.reason ?? undefined, making: s.making,
    lines: s.lines.map((l: J): Line => ({ productId: l.productId, name: l.name, sku: l.sku, color: l.label, hex: l.gem, kind: l.kind, metal: l.metal, weightMg: l.weightMg, rate: l.rate, parts: l.price, qty: l.qty, price: l.unitTotal, huid: l.huids.join(', ') || undefined, cert: l.certificates.join(', ') || undefined })),
    money: { customerPays: s.customerPays, commissionBase: s.commissionBase, commission: s.commission, commissionGst: s.commissionGst, gatewayFee: s.gatewayFee, tds: s.tds, tcs: s.tcs, vendorNet: s.vendorNet, platformNet: s.platformNet },
    events: (s.events ?? []).map((e: J) => ({ at: ms(e.at), text: e.text })), settled: s.payout, batchId: s.batchId ?? undefined, refundId: s.refund?.id, disputed: s.return?.status === 'Disputed' ? s.return.note : undefined,
    refund: s.refund ? (s.refund.status === 'Refunded' ? 'Refunded' : 'Pending') : s.return?.status === 'Declined' ? 'Declined' : undefined,
  };
}
const toOrder = (o: J): Order => { stubCustomer(o.customerId, o.customer); return { id: o.id, customerId: o.customerId, placed: ms(o.placedAt), subs: o.subs.map(toSub), pay: 'Paid', method: o.method, gatewayRef: o.gatewayPaymentId ?? '', coupon: o.coupon ?? undefined, total: o.total, reconciled: !!o.matchedAt, pan: o.panOnFile ? 'Checked' : 'Not needed', payId: o.paymentId }; };
const toProduct = (p: J): Product => { stubVendor(p.vendorId, p.shop); return { id: p.id, name: p.name, brand: p.brand ?? p.shop, category: p.category, sub: p.subcategory ?? 'No style', kind: p.kind, vendorId: p.vendorId, metal: p.metal, weightMg: p.weightMg, makingPct: p.makingPct, stones: p.stones, fixedPrice: p.fixedPrice, diamond: p.diamond ?? undefined, status: p.status, tryOn: p.tryOn, featured: p.featured, flag: p.flag ?? undefined, note: p.note ?? undefined,
  variants: p.variants.length ? p.variants.map((v: J) => ({ sku: v.sku, color: v.label, hex: v.gem, stock: v.onHand, low: v.lowAt, huids: v.pieces.map((x: J) => x.huid), certs: Object.fromEntries(v.pieces.filter((x: J) => x.certificate).map((x: J) => [x.huid, x.certificate])) })) : [{ sku: `${p.id}-none`, color: 'No stones added yet', hex: '#cfe4f2', stock: 0, low: 0, huids: [], certs: {} }] }; };
const docNames = ['GST certificate', 'Owner PAN', 'BIS registration', 'Shop licence', 'Cancelled cheque'];
const toVendor = (v: J): Vendor => ({ id: v.id, shop: v.shop || 'New shop', owner: v.owner || 'Not given yet', area: v.area || 'Not given yet', phone: v.phone, status: v.status, joined: ms(v.joinedAt), rating: v.rating ?? 0, responseMin: v.responseMin ?? 0, commission: v.commissionPct, gateway: v.payoutLinked ? 'Linked' : 'Not linked', pickup: v.pickup, delivery: v.delivery, hours: v.hours, note: v.note ?? undefined, sells: v.sells.join(', '),
  docs: docNames.filter((n) => n !== 'BIS registration' || v.sells.some((s: string) => s !== 'Imitation')).map((name) => { const d = v.documents.find((x: J) => x.name === name); return { name, ref: d?.fileId ? 'Open file' : d ? 'Sample, no file' : 'Not sent', state: d?.state ?? 'Waiting', fileId: d?.fileId ?? undefined, sent: !!d }; }) });

/** What each long list left out, by name, so the note shows only on pages with that list. */
const notes: Record<string, string | undefined> = {};
const capped = (what: string, r: { items: J[]; total: number }) => { notes[what] = r.total > r.items.length ? `Showing the latest ${r.items.length.toLocaleString('en-IN')} of ${r.total.toLocaleString('en-IN')} ${what}. Totals on this page cover only these.` : undefined; return r.items; };
const listName: Partial<Record<string, string>> = { orders: 'orders', products: 'products', customers: 'customers', payments: 'payments', tickets: 'tickets', reviews: 'reviews', moves: 'stock changes', expenses: 'expenses', audit: 'entries', logins: 'sign-ins' };
type Out = Partial<Db>;
/** [role area needed, how to fetch] */
const sources = {
  orders: ['Orders', async (q = '') => ({ orders: capped('orders', await all(`/admin/orders?full=true${q}`)).map(toOrder) })],
  products: ['Catalogue', async (q = '') => ({ products: capped('products', await all(`/admin/products?full=true${q}`)).map(toProduct) })],
  vendors: ['Vendors', async () => ({ vendors: (await all('/admin/vendors')).items.map(toVendor) })],
  customers: ['Orders', async (q = '') => ({ customers: capped('customers', await all(`/admin/customers${q}`)).map((c: J) => ({ id: c.id, name: c.name || 'No name yet', phone: c.phone ?? 'None', email: c.email ?? 'None', joined: ms(c.joinedAt), area: c.area || 'Not given', status: c.status, tryOns: c.tryOns, orderCount: c.orders })) })],
  /** The payments pages list payments, not orders, so failed ones show too. */
  payments: ['Finance', async () => ({ orders: capped('payments', await all('/admin/payments')).map((p: J): Order => ({ id: p.orderId ?? `Payment ${p.id}`, customerId: '', placed: ms(p.createdAt), subs: [], pay: p.status === 'Pending' || p.status === 'Failed' ? p.status : 'Paid', method: p.method, gatewayRef: p.gatewayPaymentId ?? p.gatewayOrderId, total: p.amount, reconciled: !!p.matchedAt, pan: 'Not needed', payId: p.id })) })],
  payouts: ['Payouts', async () => { const p = await get('/admin/payouts'); return { ready: p.ready.map((r: J) => ({ vendorId: r.id, shop: r.shop, orders: r.orders, amount: r.amount, linked: r.payoutLinked })), batches: p.batches.map((b: J) => ({ id: b.id, date: ms(b.createdAt), status: b.status, ref: b.bankRef ?? undefined, subIds: [], count: b.orders, amount: b.amount, mine: String(b.createdBy) === String(session?.account.id) })) }; }],
  batch: ['Payouts', async (_q = '', id = '') => { const b = await get(`/admin/payouts/${enc(id)}`); return { batches: [{ id: b.id, date: ms(b.createdAt), status: b.status, ref: b.bankRef ?? undefined, subIds: [], count: b.orders.length, amount: b.orders.reduce((a: number, o: J) => a + o.vendorNet, 0), mine: String(b.createdBy) === String(session?.account.id), rows: b.orders.map((o: J) => ({ id: o.id, shop: o.shop, goods: o.goods, net: o.vendorNet })) }] }; }],
  tickets: ['Support', async () => ({ tickets: capped('tickets', await all('/admin/tickets')).map((t: J) => toTicket(t, [])) })],
  ticket: ['Support', async (_q = '', id = '') => { const t = await get(`/admin/tickets/${enc(id)}`), list = (await all(`/admin/tickets?q=${enc(id)}`)).items.find((x: J) => x.id === id); return { tickets: [toTicket({ ...t, fromName: list?.fromName ?? 'Customer' }, t.messages)] }; }],
  reviews: ['Catalogue', async () => ({ reviews: capped('reviews', await all('/admin/reviews')).map((r: J) => { stubCustomer(r.customerId, r.customer); return { id: String(r.id), productId: r.productId, customerId: r.customerId, stars: r.stars, text: r.text || 'No comment', at: ms(r.at), status: r.status, why: r.why ?? undefined }; }) })],
  moves: ['Catalogue', async (q = '') => ({ moves: capped('stock changes', await all(`/admin/stock/moves${q}`)).map((m: J) => { stubVendor(m.shop, m.shop); return { id: String(m.id), at: ms(m.at), sku: m.sku, product: `${m.name}, ${m.label}`, vendorId: m.shop, kind: m.kind, qty: m.change, by: m.byWhom, reason: m.reason, check: m.review }; }) })],
  rates: ['Catalogue', async () => { const r = await get('/admin/metal-rates'); const cur = r.current as J[]; return { rates: Object.fromEntries(['22K gold', '18K gold', '925 silver'].map((m) => [m, cur.find((x) => x.metal === m)?.paisePerGram ?? 0])) as Db['rates'], ratesSet: Math.min(...cur.map((x) => ms(x.setAt))), rateHistory: (r.history as J[]).filter((h) => h.metal === '22K gold').slice(0, 14).map((h) => ({ at: ms(h.setAt), gold22: h.paisePerGram })) }; }],
  /** Prices need rates even for roles that cannot change them. */
  shopRates: ['', async () => { const h = await get('/home'); return { rates: { '22K gold': h.rates['22K gold'] ?? 0, '18K gold': h.rates['18K gold'] ?? 0, '925 silver': h.rates['925 silver'] ?? 0 } }; }],
  categories: ['Catalogue', async () => ({ categories: (await get('/admin/categories')).map((c: J) => ({ name: c.name, tryOn: c.tryOn, photo: c.photoTip || 'Not decided', rate: c.commissionPct, on: c.active })) })],
  subs: ['Catalogue', async () => ({ subs: (await get('/admin/subcategories')).map((s: J) => ({ name: s.name, parent: s.category, on: s.active })) })],
  brands: ['Catalogue', async () => ({ brands: (await get('/admin/brands')).map((b: J) => ({ name: b.name, on: b.active })) })],
  attributes: ['Catalogue', async () => ({ attributes: (await get('/admin/attributes')).map((a: J) => ({ name: a.name, values: a.accepts, required: a.required })) })],
  banners: ['Catalogue', async () => ({ banners: (await get('/admin/banners')).map((b: J) => ({ id: b.id, title: b.title, place: b.place, on: b.active })) })],
  messages: ['Catalogue', async () => ({ messages: (await get('/admin/message-templates')).map((m: J) => ({ name: m.name, via: m.via, to: m.audience, body: m.body })) })],
  policies: ['Catalogue', async () => ({ policies: (await get('/admin/policies')).map((p: J) => ({ name: p.name, body: p.body, state: p.state })) })],
  coupons: ['Catalogue', async () => ({ coupons: (await get('/admin/coupons')).map((c: J) => ({ code: c.code, kind: c.label, min: c.minGoods, funded: c.fundedBy, used: c.used, limit: c.useLimit, ends: c.endsAt, on: c.active, raw: { label: c.label, amountOff: c.amountOff, makingPctOff: c.makingPctOff, minGoods: c.minGoods, fundedBy: c.fundedBy, vendorId: c.vendorId, useLimit: c.useLimit, perCustomer: c.perCustomer, endsAt: c.endsAt } })) })],
  tryOn: ['Try-on', async () => { const t = await get('/admin/try-on?days=30'), by = new Map((t.days as J[]).map((d) => [d.day, d])); return { tryOn: t.rules, tryOnDays: Array.from({ length: 30 }, (_, i) => { const at = Date.now() - (29 - i) * DAY, d = by.get(new Date(at).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })); return { at, req: d?.previews ?? 0, failed: d?.failed ?? 0, ms: d?.averageMs ?? 0 }; }) }; }],
  money: ['Finance', async () => ({ money: await get('/admin/money-rules') })],
  finance: ['Finance', async () => ({ finance: await get('/admin/finance?days=30') })],
  expenses: ['Finance', async () => ({ expenses: capped('expenses', await all('/admin/expenses')).map((e: J) => ({ id: String(e.id), date: ms(`${e.spentOn}T12:00:00+05:30`), category: e.category, note: e.note, amount: e.amount, by: e.byWhom })) })],
  overview: ['', async () => ({ overview: await get('/admin/overview') })],
  staff: ['Staff access', async () => { const s = await get('/admin/staff'); return { staff: s.staff.map((x: J) => ({ id: x.id, name: x.name, email: x.email, role: x.role, last: ms(x.lastLoginAt), on: x.active })), roles: Object.fromEntries((s.roles as J[]).sort((a, b) => b.areas.length - a.areas.length).map((r) => [r.name, r.areas])) }; }],
  audit: ['Staff access', async () => ({ audit: capped('entries', await all('/admin/audit')).map((a: J) => ({ at: ms(a.at), who: a.who, action: a.action, target: a.target, reason: a.reason ?? undefined })) })],
  logins: ['Staff access', async () => ({ logins: capped('sign-ins', await all('/admin/sign-ins')).map((l: J) => ({ who: l.who, at: ms(l.at), where: `${/(Edg|Chrome|Firefox|Safari)/.exec(l.agent ?? '')?.[1].replace('Edg', 'Edge') ?? 'Unknown browser'}, ${l.ip}`, result: l.result })) })],
  platform: ['Staff access', async () => { const s = await get('/admin/settings'); return { platform: { ...db.platform, city: s.platform.city }, timers: s.timers }; }],
} satisfies Record<string, [string, (q?: string, id?: string) => Promise<Out>]>;
type Source = keyof typeof sources;

/** Role area that opens a page (any one of them), and the data it needs. '' means every role. */
export const pages: Record<string, [string, Source[]]> = {
  'my-profile': ['', ['staff', 'audit']], overview: ['', ['overview', 'finance', 'orders']], analytics: ['Orders', ['orders', 'products', 'finance']],
  customers: ['Orders', ['customers']], customer: ['Orders', ['customers', 'orders']], vendors: ['Vendors', ['vendors', 'money']], 'vendor-queue': ['Vendors', ['vendors']], 'vendor-review': ['Vendors', ['vendors']], vendor: ['Vendors', ['vendors', 'orders', 'products', 'money']], 'vendor-performance': ['Vendors', ['vendors', 'orders']], 'vendor-rates': ['Finance', ['vendors', 'money']],
  categories: ['Catalogue', ['categories', 'products', 'money']], subcategories: ['Catalogue', ['subs', 'categories', 'products']], brands: ['Catalogue', ['brands', 'products']], attributes: ['Catalogue', ['attributes']], products: ['Catalogue', ['products', 'shopRates']], product: ['Catalogue', ['products', 'categories', 'shopRates']], featured: ['Catalogue', ['products']], homepage: ['Catalogue', ['banners']],
  orders: ['Orders', ['orders']], order: ['Orders', ['orders']], suborder: ['Orders', ['orders', 'money']], exceptions: ['Orders', ['orders', 'vendors']], cancellations: ['Orders', ['orders']], returns: ['Orders', ['orders']], refunds: ['Refunds', ['orders']], tickets: ['Support', ['tickets']], ticket: ['Support', ['ticket']],
  commission: ['Finance', ['money']], ledger: ['Finance', ['orders']], payments: ['Finance', ['payments']], reconciliation: ['Finance', ['payments']], payables: ['Payouts', ['payouts']], batch: ['Payouts', ['batch']], expenses: ['Finance', ['expenses']], pnl: ['Finance', ['finance']],
  stock: ['Catalogue', ['products']], 'stock-item': ['Catalogue', ['products', 'moves', 'shopRates']], 'stock-changes': ['Catalogue', ['moves']], 'metal-rates': ['Catalogue', ['rates', 'products']], 'tryon-rules': ['Try-on', ['tryOn', 'categories', 'products']], 'tryon-usage': ['Try-on', ['tryOn', 'orders']],
  coupons: ['Catalogue', ['coupons']], messages: ['Catalogue', ['messages']], reports: ['Finance', ['orders', 'tryOn', 'finance']], staff: ['Staff access', ['staff']], activity: ['Staff access', ['audit']], platform: ['Staff access', ['platform']], policies: ['Catalogue', ['policies']], 'sign-ins': ['Staff access', ['logins']], reviews: ['Catalogue', ['reviews', 'products']],
};
const narrow: Partial<Record<string, Partial<Record<Source, (id: string) => string>>>> = {
  order: { orders: (id) => `&id=${enc(id)}` }, suborder: { orders: (id) => `&id=${enc(id.replace(/-[A-Z]$/, ''))}` }, customer: { orders: (id) => `&customerId=${enc(id)}`, customers: (id) => `?q=${enc(id)}` }, vendor: { orders: (id) => `&vendorId=${enc(id)}`, products: (id) => `&vendorId=${enc(id)}` }, product: { products: (id) => `&id=${enc(id)}` }, 'stock-item': { moves: (id) => `?sku=${enc(id)}` },
};
const empty: Out = { orders: [], products: [], vendors: [], customers: [], tickets: [], reviews: [], moves: [], batches: [], ready: [], expenses: [], coupons: [], audit: [], logins: [], banners: [], messages: [], policies: [], categories: [], subs: [], brands: [], attributes: [], staff: [], finance: undefined, overview: undefined };

/** What was fetched before, so a page seen once opens at once and is refreshed behind the scenes. */
const cache = new Map<string, { at: number; out: Out }>();
let era = 0;
/** After any change, and at sign-in and sign-out, nothing old may be shown. */
export const forget = () => { cache.clear(); era++; };
onSession.push(forget, clearStubs);
const FRESH = 30_000;

const plan = (page: string, id: string) => (pages[page]?.[1] ?? []).filter((s) => !sources[s][0] || can(sources[s][0])).map((s) => { const q = narrow[page]?.[s]?.(id) ?? '', own = s === 'ticket' || s === 'batch' ? id : ''; return { s, q, id: own, key: `${s}|${q}|${own}` }; });
type Need = ReturnType<typeof plan>[number];
async function fetchOne(n: Need): Promise<Out> {
  const mine = era, out = await (sources[n.s][1] as (q?: string, id?: string) => Promise<Out>)(n.q, n.id);
  if (mine === era) cache.set(n.key, { at: Date.now(), out });
  return out;
}
const show = (needs: Need[], got: Out[]) => () => {
  clockNow(); dropStubs(); Object.assign(db, empty, ...got); db.notice = needs.map((n) => notes[listName[n.s] ?? '']).find(Boolean);
  if (!db.staff.length && session) db.staff = [{ id: session.account.id, name: session.account.name, email: '', role: session.account.role, last: Date.now(), on: true }];
};
/** The page from memory, if everything it needs is there. One order can come from the full list. */
export function remembered(page: string, id: string) {
  const needs = plan(page, id), got = needs.map((n) => cache.get(n.key) ?? cache.get(`${n.s}||${n.id}`));
  if (got.some((g) => !g)) return null;
  const whole = needs.every((n) => cache.has(n.key));
  return { show: show(needs, got.map((g) => g!.out)), fresh: whole && got.every((g) => Date.now() - g!.at < FRESH) };
}
export async function loadPage(page: string, id: string) {
  const needs = plan(page, id);
  return show(needs, await Promise.all(needs.map(fetchOne)));
}
/** Fetches the lists most pages share while the person reads the first page. One at a time, so it never slows a click. */
const common: Source[] = ['orders', 'products', 'vendors', 'customers', 'finance', 'money', 'shopRates', 'categories', 'tickets', 'payouts', 'payments', 'tryOn'];
let ahead = false;
export async function loadAhead() {
  if (ahead) return; ahead = true;
  try { for (const s of common) if ((!sources[s][0] || can(sources[s][0])) && !cache.has(`${s}||`)) await fetchOne({ s, q: '', id: '', key: `${s}||` }); } catch { /* the page itself will say so if the server is down */ } finally { ahead = false; }
}

const toTicket = (t: J, messages: J[]) => ({ id: t.id, subject: t.subject, from: t.fromName ?? 'Customer', who: t.fromKind === 'customer' ? 'Customer' as const : 'Vendor' as const, type: t.topic, priority: t.priority, status: t.status, at: ms(t.at), ref: t.about, owner: t.owner ?? 'Unassigned', thread: messages.map((m) => ({ by: m.byKind === 'staff' ? m.byName : t.fromName ?? m.byName, at: ms(m.at), text: m.text })) });

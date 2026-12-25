import { live } from './api';
import { db, NOW, DAY, stubs, type Product } from './data';
import { pricePiece } from './rules';

export const vendorOf = (id: string) => (db.vendors.find((v) => v.id === id) ?? stubs.vendors.get(id))!;
export const customerOf = (id: string) => (db.customers.find((c) => c.id === id) ?? stubs.customers.get(id))!;
export const productOf = (id: string) => db.products.find((p) => p.id === id)!;
export const priceOf = (p: Product) => pricePiece(p, db.rates);
export const allSubs = () => db.orders.flatMap((o) => o.subs);
export const findSub = (id: string) => allSubs().find((s) => s.id === id);

/** Income and cost for completed vendor orders since `from`. Vendor money is never counted as revenue. */
export function finance(from: number) {
  const subs = allSubs().filter((s) => s.status === 'completed' && s.placed >= from);
  const sum = (f: (s: typeof subs[0]) => number) => subs.reduce((a, s) => a + f(s), 0);
  if (live) {
    const f = db.finance; // the server counts every order, not only those loaded here
    return { count: f?.orders ?? 0, gmv: f?.gmv ?? 0, customerPaid: f?.customersPaid ?? 0, commission: f?.commission ?? 0, coupons: f?.coupons ?? 0, gateway: f?.gatewayFees ?? 0, gatewayAbsorbed: f?.gatewayAbsorbed ?? 0, taxes: f?.taxSetAside ?? 0, vendorNet: f?.vendorNet ?? 0, expenses: f?.expensesTotal ?? 0, costs: (f?.expenses ?? []).map((e) => [e.category, e.amount] as [string, number]), net: f?.net ?? 0, subs };
  }
  const expenses = db.expenses.filter((e) => e.date >= from).reduce((a, e) => a + e.amount, 0);
  const commission = sum((s) => s.money.commission), coupons = sum((s) => s.discount), gateway = sum((s) => s.money.gatewayFee);
  const gatewayAbsorbed = db.money.gatewayPaidBy === 'platform' ? gateway : 0;
  return {
    count: subs.length, gmv: sum((s) => s.goods), customerPaid: sum((s) => s.money.customerPays), commission, coupons, gateway, gatewayAbsorbed,
    taxes: sum((s) => s.money.commissionGst + s.money.tds + s.money.tcs), vendorNet: sum((s) => s.money.vendorNet), expenses,
    net: commission - coupons - gatewayAbsorbed - expenses, subs,
    costs: [...new Set(db.expenses.map((e) => e.category))].map((c) => [c, db.expenses.filter((e) => e.category === c).reduce((a, e) => a + e.amount, 0)] as [string, number]),
  };
}
/** Monthly goods value at which commission covers this month's costs. */
export function breakEvenGmv() {
  if (live) return db.finance?.breakEvenGmv ?? Infinity;
  const f = finance(NOW - 30 * DAY); const perRupee = (f.commission - f.coupons - f.gatewayAbsorbed) / f.gmv;
  return perRupee > 0 ? Math.round(f.expenses / perRupee) : Infinity;
}

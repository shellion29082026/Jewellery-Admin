/** Sample data. Replace this module with API calls; pages only read the shapes below. */
import type { Kind } from './jewels';
import { defaultMoney, jewelleryGstPct, panAbove, pricePiece, settle, rateOf, splitDiscount, type Diamond, type Metal, type PriceParts, type Rates, type Settlement, type SubStatus } from './rules';

/** The moment pages measure from. Fixed for sample data, the real time when connected. */
export let NOW = new Date('2026-12-25T10:20:00+05:30').getTime();
export const clockNow = () => { NOW = Date.now(); };
export const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;

let seed = 20261225;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const pick = <T,>(a: readonly T[]) => a[int(0, a.length - 1)];

export type VendorStatus = 'Active' | 'Pending review' | 'Changes requested' | 'Suspended' | 'Rejected';
export interface Doc { name: string; ref: string; state: 'Waiting' | 'Verified' | 'Rejected'; fileId?: string; sent?: boolean }
export interface Vendor {
  id: string; shop: string; owner: string; area: string; phone: string; status: VendorStatus; joined: number;
  rating: number; responseMin: number; commission: number | null; gateway: string; docs: Doc[]; note?: string; sells: string;
  pickup: boolean; delivery: boolean; hours: string;
}
/** One choice of stone and size. `huids` holds the hallmark ID of each gold piece in stock.
 * `certs` gives the diamond certificate number for a hallmark ID. */
export interface Variant { sku: string; color: string; hex: string; stock: number; low: number; huids: string[]; certs: Record<string, string> }
export interface Product {
  id: string; name: string; brand: string; category: string; sub: string; kind: Kind; vendorId: string;
  metal: Metal; weightMg: number; makingPct: number; stones: number; fixedPrice: number; diamond?: Diamond; status: 'Active' | 'Pending approval' | 'Changes requested' | 'Rejected' | 'Paused';
  tryOn: boolean; featured: boolean; variants: Variant[]; flag?: string; note?: string;
}
export interface Customer { id: string; name: string; phone: string; email: string; joined: number; area: string; status: 'Active' | 'Suspended' | 'Blocked' | 'Deleted'; tryOns: number; orderCount?: number }
export interface Line { productId: string; name: string; sku: string; color: string; hex: string; kind: Kind; metal: Metal; weightMg: number; rate: number; parts: PriceParts; qty: number; price: number; huid?: string; cert?: string }
export interface Ev { at: number; text: string }
export interface SubOrder {
  id: string; orderId: string; vendorId: string; status: SubStatus; mode: 'Pickup' | 'Delivery'; lines: Line[];
  money: Settlement; goods: number; discount: number; delivery: number; placed: number; events: Ev[]; reason?: string;
  settled: 'Not due' | 'On hold' | 'Payable' | 'Paid'; refund?: 'Pending' | 'Refunded' | 'Declined'; batchId?: string; refundId?: number; respondBy?: number; disputed?: string; making?: number;
}
export interface Order {
  id: string; customerId: string; placed: number; subs: SubOrder[]; pay: 'Paid' | 'Failed' | 'Pending'; method: string;
  gatewayRef: string; coupon?: string; total: number; reconciled: boolean; pan: 'Not needed' | 'Checked'; payId?: number;
}
export interface Ticket { id: string; subject: string; from: string; who: 'Customer' | 'Vendor'; type: string; priority: 'High' | 'Normal' | 'Low'; status: 'Open' | 'Waiting on customer' | 'Escalated' | 'Closed'; at: number; ref: string; owner: string; thread: { by: string; at: number; text: string }[] }
export interface Expense { id: string; date: number; category: string; note: string; amount: number; by: string }
export interface Coupon { code: string; kind: string; min: number; funded: 'Marketplace' | 'Vendor'; used: number; limit: number; ends: string; on: boolean; raw?: Record<string, unknown> }
export interface Review { id: string; productId: string; customerId: string; stars: number; text: string; at: number; status: 'Published' | 'Held' | 'Removed'; why?: string }
export interface StockMove { id: string; at: number; sku: string; product: string; vendorId: string; kind: 'Sale' | 'Addition' | 'Correction' | 'Damaged' | 'Return'; qty: number; by: string; reason: string; check: 'OK' | 'Needs review' | 'Reviewed' }
export interface Batch { id: string; date: number; status: 'Draft' | 'Approved' | 'Paid'; ref?: string; subIds: string[]; count?: number; amount?: number; mine?: boolean; rows?: { id: string; shop: string; goods: number; net: number }[] }
export interface Audit { at: number; who: string; action: string; target: string; reason?: string }
export interface Staff { id?: number; name: string; email: string; role: string; last: number; on: boolean }

const shops: [string, string, string, VendorStatus][] = [
  ['Laxmi Road Jewellers', 'Meera Kulkarni', 'Laxmi Road', 'Active'], ['Noor Jewels', 'Imran Shaikh', 'Camp', 'Active'],
  ['Peshwai Dagine', 'Prakash Jadhav', 'Sadashiv Peth', 'Active'], ['Studio Tara', 'Ananya Rao', 'Baner', 'Active'],
  ['Mehta Gold House', 'Rohan Mehta', 'Viman Nagar', 'Active'], ['Aundh Suvarna', 'Sunita Deshmukh', 'Aundh', 'Active'],
  ['Hadapsar Silver Works', 'Farhan Qureshi', 'Hadapsar', 'Suspended'], ['Bhosale Saraf', 'Vikram Bhosale', 'Wakad', 'Pending review'],
  ['Leena Fine Jewels', 'Leena Fernandes', 'Kalyani Nagar', 'Pending review'], ['Swaroop Alankar', 'Swaroop Patil', 'Nigdi', 'Changes requested'],
];
const docNames = ['GST certificate', 'Owner PAN', 'BIS registration', 'Shop licence', 'Cancelled cheque'];

/** Sample rates. The live app needs a rate feed or a person to set these each morning. */
const rates: Rates = { '22K gold': 12_000_00, '18K gold': 9_820_00, '925 silver': 180_00 };
const stonesList: [string, string][] = [['Ruby red', '#b3123f'], ['Emerald green', '#0f7a53'], ['Pearl', '#efe6da'], ['Sapphire blue', '#2246a8'], ['Clear stone', '#cfe4f2'], ['Garnet', '#6e1026'], ['Turquoise', '#24a3a8']];
// name, drawing, category, subcategory, metal, weight mg, making %, stones paise
const pieces: [string, Kind, string, string, Metal, number, number, number][] = [
  ['Chandra Jhumka', 'jhumka', 'Earrings', 'Jhumka', '22K gold', 8200, 14, 450000], ['Moti Haar', 'necklace', 'Necklaces', 'Short', '22K gold', 21500, 16, 1800000],
  ['Tara Studs', 'studs', 'Earrings', 'Studs', '18K gold', 2600, 12, 620000], ['Paithani Nath', 'nosepin', 'Nose pins', 'Nath', '22K gold', 2100, 18, 240000],
  ['Surya Pendant', 'pendant', 'Pendants', 'With chain', '22K gold', 6400, 12, 380000], ['Rani Ring', 'ring', 'Rings', 'Cocktail', '18K gold', 4300, 13, 950000],
  ['Kamal Maang Tikka', 'tikka', 'Maang tikka', 'Single drop', '22K gold', 5200, 17, 300000], ['Lahar Bangle', 'bangle', 'Bangles', 'Kada', '22K gold', 14800, 11, 260000],
  ['Rupa Jhumka', 'jhumka', 'Earrings', 'Jhumka', '925 silver', 14500, 22, 90000], ['Bindu Pendant', 'pendant', 'Pendants', 'With chain', '925 silver', 9800, 20, 60000],
  ['Mogra Studs', 'studs', 'Earrings', 'Studs', '925 silver', 4200, 24, 45000], ['Sakhi Ring', 'ring', 'Rings', 'Daily wear', '18K gold', 2900, 12, 180000],
  ['Gauri Haar', 'necklace', 'Necklaces', 'Short', '925 silver', 38000, 21, 220000], ['Meher Bangle', 'bangle', 'Bangles', 'Kada', '925 silver', 26000, 18, 80000],
  ['Ekta Pendant', 'pendant', 'Pendants', 'With chain', '18K gold', 3700, 13, 540000], ['Nila Jhumka', 'jhumka', 'Earrings', 'Jhumka', '18K gold', 6100, 15, 410000],
  ['Vasant Haar', 'necklace', 'Necklaces', 'Short', '22K gold', 24800, 15, 950000], ['Chandrika Jhumka', 'jhumka', 'Earrings', 'Jhumka', '22K gold', 8300, 14, 450000],
  ['Sona Nose Pin', 'nosepin', 'Nose pins', 'Pin', '22K gold', 900, 20, 80000], ['Deepa Tikka', 'tikka', 'Maang tikka', 'Single drop', '925 silver', 7600, 20, 70000],
  ['Rangoli Jhumka', 'jhumka', 'Earrings', 'Jhumka', 'Imitation', 0, 0, 0], ['Utsav Haar', 'necklace', 'Necklaces', 'Short', 'Imitation', 0, 0, 0],
  ['Anaya Pendant', 'pendant', 'Pendants', 'With chain', '18K gold', 2100, 15, 2600000], ['Veda Solitaire Ring', 'ring', 'Rings', 'Solitaire', '18K gold', 3200, 14, 14500000],
  ['Heera Studs', 'studs', 'Earrings', 'Studs', '18K gold', 2400, 14, 4800000], ['Mini Nath', 'nosepin', 'Nose pins', 'Nath', 'Imitation', 0, 0, 0],
];
const fixedPrices: Record<string, number> = { 'Rangoli Jhumka': 89900, 'Utsav Haar': 189900, 'Mini Nath': 34900 };
const diamonds: Record<string, Diamond> = {
  'Anaya Pendant': { carat: 0.75, colour: 'F', clarity: 'VS1', cut: 'Excellent', lab: 'IGI', origin: 'Lab-grown' },
  'Veda Solitaire Ring': { carat: 0.7, colour: 'G', clarity: 'VS2', cut: 'Excellent', lab: 'GIA', origin: 'Natural' },
  'Heera Studs': { carat: 0.5, colour: 'G', clarity: 'SI1', cut: 'Very good', lab: 'IGI', origin: 'Natural' },
};
/** HUIDs are six letters and numbers. These are made up. */
const huid = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789'[int(0, 33)]).join('');
const people = ['Aarav Joshi', 'Diya Nair', 'Kabir Khan', 'Isha Patil', 'Rohit Shinde', 'Sneha Iyer', 'Aditya Verma', 'Pooja Gaikwad', 'Zoya Ansari', 'Nikhil More', 'Tanvi Shah', 'Omkar Pawar', 'Ritika Sen', 'Yash Chavan', 'Neha Kale', 'Arjun Menon', 'Simran Kaur', 'Varun Desai', 'Aisha Syed', 'Manish Gupta', 'Kavya Reddy', 'Sahil Mulla', 'Gauri Apte', 'Dev Malhotra'];

let certNo = 1001;
/** One hallmark ID per gold piece, and one certificate per diamond piece. All made up. */
function ids(metal: Metal, count: number, diamond?: Diamond) {
  const huids = metal === '22K gold' || metal === '18K gold' ? Array.from({ length: count }, huid) : [];
  return { huids, certs: diamond ? Object.fromEntries(huids.map((h) => [h, `SAMPLE-${certNo++}`])) : {} };
}

function build() {
  const vendors: Vendor[] = shops.map(([shop, owner, area, status], i) => ({
    id: `V${101 + i}`, shop, owner, area, status, phone: `90000 001${String(i + 10)}`, joined: NOW - (status === 'Active' ? int(60, 300) : int(1, 6)) * DAY,
    rating: status === 'Active' ? 3.9 + int(0, 9) / 10 : 0, responseMin: status === 'Active' ? int(3, 13) : 0, commission: i === 3 ? 3 : null,
    gateway: status === 'Active' ? 'Linked' : 'Not linked', pickup: true, delivery: i % 3 !== 2, hours: '10:30 am to 8:30 pm',
    sells: i === 8 ? 'Imitation' : 'Gold, silver, diamonds and imitation',
    docs: docNames.filter((n) => i !== 8 || n !== 'BIS registration').map((name, d) => ({ name, ref: `Sample file ${i + 1}-${d + 1}.pdf`, state: status === 'Active' || status === 'Suspended' ? 'Verified' : i === 9 && d === 2 ? 'Rejected' : 'Waiting' })),
    note: i === 9 ? 'BIS registration has expired. Upload the renewed certificate.' : i === 6 ? 'Three late dispatches and two unanswered disputes in one week.' : undefined,
  }));
  const products: Product[] = pieces.map(([name, kind, category, sub, metal, weightMg, makingPct, stones], i) => {
    const diamond = diamonds[name], shop = vendors[i === 21 ? 0 : i % 6]; // V101 sells every type
    const pending = i >= 16 && i < 20, sized = kind === 'ring' || kind === 'bangle', n = diamond && !sized ? 1 : int(2, 3), off = int(0, 6);
    return {
      id: `P${201 + i}`, name, brand: shop.shop, category, sub, kind, vendorId: shop.id, metal, weightMg, makingPct, stones, fixedPrice: fixedPrices[name] ?? 0, diamond,
      status: pending ? (i === 19 ? 'Changes requested' : 'Pending approval') : i === 13 ? 'Paused' : 'Active', tryOn: !pending && !sized, featured: i < 5,
      flag: i === 17 ? 'Looks like a duplicate of Chandra Jhumka' : undefined, note: i === 19 ? 'Add a front-on photo on a plain background, and the net weight certificate.' : undefined,
      variants: Array.from({ length: n }, (_, k) => {
        const [stone, hex] = diamond ? ['Diamond', '#dff0fb'] : stonesList[(off + (sized ? 0 : k)) % 7]; const size = kind === 'ring' ? `size ${12 + k * 2}` : kind === 'bangle' ? `size 2.${4 + k * 2}` : ''; const stock = pick([0, 1, 1, 2, 3, 4, 6]);
        return { sku: `${name.slice(0, 2).toUpperCase()}${201 + i}-${stone.slice(0, 3).toUpperCase()}${size ? 12 + k * 2 : ''}`, color: size ? `${stone}, ${size}` : stone, hex, stock, low: 1, ...ids(metal, stock, diamond) };
      }),
    };
  });
  const customers: Customer[] = people.map((name, i) => ({
    id: `C${301 + i}`, name, phone: `90000 002${String(i + 10)}`, email: `${name.split(' ')[0].toLowerCase()}@example.com`, joined: NOW - int(5, 200) * DAY,
    area: pick(['Kothrud', 'Baner', 'Aundh', 'Camp', 'Hadapsar', 'Wakad']), status: i === 21 ? 'Suspended' : 'Active', tryOns: int(0, 26),
  }));
  const live = products.filter((p) => p.status === 'Active');
  const orders: Order[] = [];
  const COUNT = 150;
  for (let i = 0; i < COUNT; i++) {
    const age = i < 9 ? [3, 9, 19, 34, 52, 80, 125, 190, 260][i] * MIN : Math.pow((i - 8) / (COUNT - 9), 1.15) * 29 * DAY + 5 * HOUR;
    const placed = NOW - age;
    const id = `SM${2150 - i}`;
    const customer = pick(customers);
    const vs = [...new Set([...(i < 4 ? ['V101'] : []), ...Array.from({ length: pick([1, 1, 1, 2, 2, 3]) }, () => pick(live).vendorId)])];
    const linesBy = vs.map((v) => { const p = pick(live.filter((x) => x.vendorId === v)); const w = pick(p.variants); const parts = pricePiece(p, rates); return [{ productId: p.id, name: p.name, sku: w.sku, color: w.color, hex: w.hex, kind: p.kind, metal: p.metal, weightMg: p.weightMg, rate: rateOf(p.metal, rates), parts, qty: 1, price: parts.total, huid: p.metal.endsWith('gold') ? huid() : undefined, cert: p.diamond ? `SAMPLE-${certNo++}` : undefined }]; });
    const goods = linesBy.map((l) => l.reduce((a, x) => a + x.price * x.qty, 0));
    const coupon = rnd() < 0.14 ? 'FIRSTLOOK' : undefined;
    const disc = splitDiscount(coupon ? 50000 : 0, goods);
    const failed = i > 9 && rnd() < 0.04;
    const subs: SubOrder[] = vs.map((vendorId, k) => {
      const vendor = vendors.find((v) => v.id === vendorId)!;
      const mode = vendor.delivery && rnd() < 0.55 ? 'Delivery' as const : 'Pickup' as const;
      const delivery = mode === 'Delivery' ? 19900 : 0;
      const money = settle({ goods: goods[k], making: linesBy[k].reduce((a, l) => a + l.parts.making * l.qty, 0), vendorDiscount: 0, platformDiscount: disc[k], delivery, productGstPct: jewelleryGstPct }, defaultMoney, vendor.commission ?? 2);
      const h = age / HOUR, r = rnd();
      let status: SubStatus;
      if (h < 0.4) status = 'awaiting';
      else if (h < 1.5) status = 'accepted';
      else if (h < 5) status = 'preparing';
      else if (h < 30) status = mode === 'Pickup' ? 'ready_pickup' : pick(['ready_dispatch', 'dispatched'] as const);
      else status = r < 0.86 ? 'completed' : r < 0.89 ? 'rejected' : r < 0.905 ? 'expired' : r < 0.93 ? 'cancelled' : r < 0.955 ? (mode === 'Pickup' ? 'no_show' : 'delivery_failed') : r < 0.98 ? 'return_requested' : 'returned';
      const settledState = status !== 'completed' ? 'Not due' : age < 7 * DAY ? 'On hold' : age < 16 * DAY ? 'Payable' : 'Paid';
      const ev: Ev[] = [{ at: placed, text: 'Payment confirmed by gateway. Stock deducted.' }];
      const add = (m: number, text: string) => ev.push({ at: Math.min(placed + m * MIN, NOW), text });
      const reject = status === 'rejected', expired = status === 'expired';
      if (reject) add(8, 'Vendor rejected. Refund started and stock restored.');
      else if (expired) add(15, 'No vendor response in 15 minutes. Refund started and stock restored.');
      else if (status === 'cancelled') add(20, 'Cancelled by customer before preparation.');
      else if (status !== 'awaiting') {
        add(int(2, 13), 'Vendor accepted');
        if (status !== 'accepted') { add(65, 'Preparing'); if (status !== 'preparing') { add(280, mode === 'Pickup' ? 'Ready for pickup. Code sent to customer.' : 'Ready for dispatch');
          if (status === 'dispatched') add(300, 'Handed to insured courier in a sealed box');
          if (status === 'completed' || status === 'returned' || status === 'return_requested') add(1500, mode === 'Pickup' ? 'Collected. Code verified, hallmark shown.' : 'Delivered. Code verified, seal intact.');
          if (status === 'no_show') add(280 + 48 * 60, 'Not collected within 48 hours');
          if (status === 'delivery_failed') add(1500, 'Delivery failed: customer not reachable');
          if (status === 'return_requested' || status === 'returned') add(1740, 'Customer asked to return: heavier than expected'); if (status === 'returned') add(1790, 'Weight, hallmark ID and tag checked. Restocked. Refund sent.'); } }
      }
      const refund = ['rejected', 'expired', 'cancelled'].includes(status) ? (age < 6 * DAY ? 'Pending' as const : 'Refunded' as const) : status === 'returned' ? 'Refunded' as const : undefined;
      return { id: `${id}-${'ABC'[k]}`, orderId: id, vendorId, status, mode, lines: linesBy[k], money, goods: goods[k], discount: disc[k], delivery, placed, events: ev, settled: settledState, refund,
        reason: reject ? pick(['Sold in the shop', 'Stone loose at final check']) : status === 'return_requested' || status === 'returned' ? 'Heavier than expected' : status === 'cancelled' ? 'Changed my mind' : undefined };
    });
    if (failed) subs.length = 0;
    const total = failed ? goods.reduce((a, b) => a + b, 0) : subs.reduce((a, s) => a + s.money.customerPays, 0);
    orders.push({ id, customerId: customer.id, placed, subs, pay: failed ? 'Failed' : 'Paid', method: total > 100_000_00 ? pick(['Net banking', 'Card']) : pick(['UPI', 'UPI', 'UPI', 'Card', 'Net banking']), gatewayRef: `pay_sample${7300 - i}`, coupon, total, reconciled: age > 3 * DAY && i % 37 !== 0, pan: total > panAbove ? 'Checked' : 'Not needed' });
  }
  const allSubs = orders.flatMap((o) => o.subs);
  const batches: Batch[] = [{ id: 'B12', date: NOW - 9 * DAY, status: 'Paid', ref: 'NEFT-SAMPLE-0012', subIds: allSubs.filter((s) => s.settled === 'Paid').map((s) => s.id) }];
  allSubs.forEach((s) => { if (s.settled === 'Paid') s.batchId = 'B12'; });
  const who = (n: number) => customers[n].name;
  const tickets: Ticket[] = [
    ['A stone came loose after two days', who(3), 'Customer', 'Return', 'High', 'Open', 2, 'SM2121'], ['Refund not in my bank yet', who(8), 'Customer', 'Refund', 'High', 'Escalated', 27, 'SM2109'],
    ['December payout shows one order less', 'Peshwai Dagine', 'Vendor', 'Settlement', 'Normal', 'Open', 6, 'B12'], ['Shop was closed when I reached', who(11), 'Customer', 'Pickup', 'Normal', 'Waiting on customer', 31, 'SM2117'],
    ['Try-on keeps saying photo is dark', who(15), 'Customer', 'Product', 'Low', 'Open', 11, 'P204'], ['How do I change my bank account?', 'Mehta Gold House', 'Vendor', 'Account', 'Normal', 'Closed', 70, 'V105'],
  ].map(([subject, from, w, type, priority, status, h, ref], i) => ({ id: `T${501 + i}`, subject, from, who: w, type, priority, status, at: NOW - (h as number) * HOUR, ref, owner: i % 2 ? 'Sana Mirza' : 'Unassigned',
    thread: [{ by: from as string, at: NOW - (h as number) * HOUR, text: `${subject}. Please help me sort this out.` }] })) as Ticket[];
  const expenses: Expense[] = [['Salaries', 'Support and operations, December', 6200000, 2], ['Software', 'Hosting, SMS and email', 940000, 4], ['Try-on provider', 'Try-on images, December to date', 368000, 1], ['Marketing', 'Laxmi Road and Baner launch', 1800000, 12], ['Transit insurance', 'Courier insurance, December', 540000, 9]]
    .map(([category, note, amount, d], i) => ({ id: `E${i + 1}`, category, note, amount, date: NOW - (d as number) * DAY, by: 'Nitin Wagh' })) as Expense[];
  const coupons: Coupon[] = [
    { code: 'FIRSTLOOK', kind: '₹500 off', min: 99900, funded: 'Marketplace', used: orders.filter((o) => o.coupon).length, limit: 500, ends: '2027-01-31', on: true },
    { code: 'MAKING10', kind: '10% off making charges', min: 149900, funded: 'Vendor', used: 0, limit: 200, ends: '2027-03-31', on: false },
  ];
  const reviews: Review[] = [[0, 2, 5, 'The length sits exactly as the try-on showed.', 'Published'], [3, 5, 2, 'Nice work but call me on my number for bulk orders.', 'Held', 'Contains contact request'], [1, 9, 4, 'The shop weighed it in front of me at pickup.', 'Published'], [6, 14, 1, 'Never received it. Total fraud shop.', 'Held', 'Reviewer has no completed order']]
    .map(([p, c, stars, text, status, why], i) => ({ id: `R${i + 1}`, productId: products[p as number].id, customerId: customers[c as number].id, stars, text, status, why, at: NOW - (i * 19 + 4) * HOUR })) as Review[];
  const moves: StockMove[] = Array.from({ length: 26 }, (_, i) => {
    const p = pick(products), v = pick(p.variants), kind = pick(['Sale', 'Sale', 'Sale', 'Addition', 'Correction', 'Damaged', 'Return'] as const);
    const qty = kind === 'Sale' ? -1 : kind === 'Addition' ? int(2, 6) : kind === 'Return' ? 1 : -int(1, 3);
    return { id: `M${900 - i}`, at: NOW - i * 5.3 * HOUR - 20 * MIN, sku: v.sku, product: `${p.name}, ${v.color}`, vendorId: p.vendorId, kind, qty, by: kind === 'Sale' ? 'System' : vendors.find((x) => x.id === p.vendorId)!.owner, reason: { Sale: 'Order paid', Addition: 'New stock received', Correction: 'Tray count differs', Damaged: 'Clasp broken at shop', Return: 'Weight and hallmark checked' }[kind], check: kind === 'Correction' && qty <= -2 ? 'Needs review' : 'OK' };
  });
  const audit: Audit[] = [
    { at: NOW - 40 * MIN, who: 'Nitin Wagh', action: 'Recorded expense', target: 'Try-on provider' }, { at: NOW - 3 * HOUR, who: 'Sana Mirza', action: 'Replied to ticket', target: 'T506' },
    { at: NOW - 26 * HOUR, who: 'Aditi Rane', action: 'Suspended vendor', target: 'Hadapsar Silver Works', reason: 'Late dispatches and unanswered disputes' }, { at: NOW - 9 * DAY, who: 'Nitin Wagh', action: 'Marked batch as paid', target: 'B12', reason: 'NEFT-SAMPLE-0012' },
    { at: NOW - 20 * DAY, who: 'Aditi Rane', action: 'Set vendor commission to 3%', target: 'Studio Tara', reason: 'Premium placement agreement' },
  ];
  const staff: Staff[] = [['Aditi Rane', 'Super admin', 0.1], ['Nitin Wagh', 'Finance', 0.7], ['Sana Mirza', 'Support', 3], ['Kiran Bapat', 'Catalogue', 28]].map(([name, role, h]) => ({ name, role, last: NOW - (h as number) * HOUR, email: `${(name as string).split(' ')[0].toLowerCase()}@example.com`, on: true })) as Staff[];
  const tryOnDays = Array.from({ length: 30 }, (_, i) => { const req = int(70, 130) + i * 2; const failed = Math.round(req * (i === 21 ? 0.31 : 0.04 + rnd() * 0.04)); return { at: NOW - (29 - i) * DAY, req, failed, ms: i === 21 ? 14200 : int(5200, 7400) }; });
  return {
    notice: undefined as string | undefined, overview: undefined as Overview | undefined, finance: undefined as ServerFinance | undefined, ready: [] as { vendorId: string; shop: string; orders: number; amount: number; linked: boolean }[],
    timers: { checkoutMin: 10, respondMin: 15, pickupHoldHours: 48, returnDays: 7, rateMaxHours: 24 },
    vendors, products, customers, orders, batches, tickets, expenses, coupons, reviews, moves, audit, staff, tryOnDays,
    money: { ...defaultMoney }, rates: { ...rates }, ratesSet: NOW - 80 * MIN,
    rateHistory: Array.from({ length: 14 }, (_, i) => ({ at: NOW - i * DAY - 80 * MIN, gold22: i ? 12_000_00 - i * 900 + int(-14, 14) * 500 : 12_000_00 })),
    categories: [['Earrings', true, 'Face, hair back'], ['Necklaces', true, 'Face and neck'], ['Pendants', true, 'Face and neck'], ['Nose pins', true, 'Face'], ['Maang tikka', true, 'Face, hair parted'], ['Rings', false, 'Back of hand'], ['Bangles', false, 'Wrist']].map(([name, tryOn, photo]) => ({ name, tryOn, photo, rate: null, on: true })) as { name: string; tryOn: boolean; photo: string; rate: number | null; on: boolean }[],
    subs: [['Jhumka', 'Earrings'], ['Studs', 'Earrings'], ['Short', 'Necklaces'], ['Long', 'Necklaces'], ['With chain', 'Pendants'], ['Nath', 'Nose pins'], ['Pin', 'Nose pins'], ['Single drop', 'Maang tikka'], ['Daily wear', 'Rings'], ['Cocktail', 'Rings'], ['Solitaire', 'Rings'], ['Kada', 'Bangles']].map(([name, parent]) => ({ name, parent, on: true })),
    brands: shops.slice(0, 6).map((x) => x[0]).map((name) => ({ name, on: true })),
    attributes: [['Type', 'Gold and silver, Certified diamond, Imitation', true], ['Metal and purity', '22K gold, 18K gold, 925 silver', true], ['Net metal weight', 'Grams, to 3 decimals', true], ['Gross weight', 'Grams, to 3 decimals', true], ['Making charge', '% of metal value', true], ['Hallmark ID (HUID)', '6 letters and numbers, one per gold piece', true], ['Diamond', 'Carat, colour, clarity, cut, lab, natural or lab-grown', false], ['Diamond certificate', 'One number per piece', false], ['Imitation price', 'Fixed, before GST', false], ['Other stones', 'Type and count', false], ['Height and width', 'Millimetres, sets the try-on scale', true], ['Size', 'Ring or bangle size', false]].map(([name, values, required]) => ({ name, values, required })) as { name: string; values: string; required: boolean }[],
    tryOn: { on: true, daily: 10, retries: 2, keepDays: 7, costPaise: 120, minWidth: 800 },
    banners: ([{ title: 'Hallmarked gold from shops you know', place: 'Home, top', on: true }, { title: 'Try the jhumka on before you visit', place: 'Home, middle', on: true }, { title: 'Akshaya Tritiya preview', place: 'Home, top', on: false }] as { id?: number; title: string; place: string; on: boolean }[]),
    messages: [['Order accepted', 'Push, SMS', 'Customer', '{shop} accepted your order {order}. We will tell you when it is ready.'], ['Pickup code', 'Push, SMS', 'Customer', 'Your order {order} is ready at {shop}. Show code {code} to collect it.'], ['New order', 'Push, SMS', 'Vendor', 'New order {order}. Accept within {minutes} minutes or it will be refunded.'], ['Refund sent', 'Push, Email', 'Customer', 'We sent {amount} back to your {method}. Banks usually take 5 to 7 working days.'], ['Payout sent', 'Push, Email', 'Vendor', '{amount} is on its way to your bank. Reference {ref}.']].map(([name, via, to, body]) => ({ name, via, to, body })),
    policies: [['Cancellation', 'Customers can cancel free of charge until the shop starts preparing the order.'], ['Returns', 'Unworn pieces can be returned within 7 days with the tag, box, bill and certificate. The shop checks the weight and hallmark ID first. Resized, engraved or made-to-order pieces cannot be returned unless faulty. Diamonds must come back with their certificate.'], ['Refunds', 'Refunds go back to the original payment method at the price you paid, even if the gold rate has changed, after the shop checks the piece.'], ['Pickup', 'Bring your pickup code and a photo ID. Shops hold ready orders for 48 hours. After that the order is cancelled and refunded.'], ['Price lock', 'Prices follow the metal rate set that morning. The price at checkout is held for 10 minutes while you pay.'], ['Try-on photos', 'Photos are used only to create your preview and are deleted after 7 days, or sooner if you delete them.'], ['Privacy', 'Draft needed. Must name the try-on provider and explain how to delete an account.'], ['Terms of use', 'Draft needed.']].map(([name, body]) => ({ name, body, state: body.startsWith('Draft needed') ? 'Draft' : 'Published' })),
    roles: { 'Super admin': ['Orders', 'Refunds', 'Vendors', 'Catalogue', 'Finance', 'Payouts', 'Support', 'Try-on', 'Staff access'], Finance: ['Orders', 'Refunds', 'Finance', 'Payouts'], Support: ['Orders', 'Support'], Catalogue: ['Catalogue', 'Try-on'], Operations: ['Orders', 'Vendors', 'Support'] } as Record<string, string[]>,
    logins: [['Aditi Rane', 0.1, 'Chrome, Pune', 'Signed in'], ['Nitin Wagh', 0.7, 'Edge, Pune', 'Signed in'], ['Sana Mirza', 3, 'Chrome, Pune', 'Signed in'], ['Kiran Bapat', 14, 'Unknown browser, Jaipur', 'Blocked: 5 wrong passwords'], ['Kiran Bapat', 28, 'Firefox, Pune', 'Signed in']].map(([who, h, where, result]) => ({ who, at: NOW - (h as number) * HOUR, where, result })) as { who: string; at: number; where: string; result: string }[],
    platform: { city: 'Pune', currency: 'INR', gateway: 'Not connected', maps: 'Not connected', sms: 'Not connected', email: 'Not connected', tryOnProvider: 'Not connected', rates: 'Not connected', pan: 'Not connected', courier: 'Not connected' } as Record<string, string>,
  };
}
export interface Overview { queue: Record<'awaitingVendor' | 'refunds' | 'returns' | 'vendors' | 'products' | 'tickets', number>; totals: Record<'customers' | 'activeVendors' | 'vendors' | 'liveProducts' | 'orders' | 'failedPayments', number>; byDay: { day: string; value: number }[] }
export interface ServerFinance { orders: number; gmv: number; customersPaid: number; commission: number; coupons: number; gatewayFees: number; gatewayAbsorbed: number; taxSetAside: number; vendorNet: number; expenses: { category: string; amount: number }[]; expensesTotal: number; net: number; breakEvenGmv: number | null }

/** Names that arrive with orders and reviews, for roles that cannot open the full vendor or customer list. */
export const stubs = { vendors: new Map<string, Vendor>(), customers: new Map<string, Customer>() };
let fresh = { v: new Map<string, string>(), c: new Map<string, string>() };
export const stubVendor = (id: string, shop: string) => { fresh.v.set(id, shop); };
export const stubCustomer = (id: string, name: string) => { fresh.c.set(id, name || 'No name yet'); };
export function dropStubs() {
  stubs.vendors = new Map([...fresh.v].map(([id, shop]) => [id, { id, shop, owner: '', area: '', phone: '', status: 'Active', joined: 0, rating: 0, responseMin: 0, commission: null, gateway: '', docs: [], pickup: true, delivery: true, hours: '', sells: '' }]));
  stubs.customers = new Map([...fresh.c].map(([id, name]) => [id, { id, name, phone: '', email: '', joined: 0, area: '', status: 'Active', tryOns: 0 }]));
}
export const clearStubs = () => { fresh = { v: new Map(), c: new Map() }; };
export type Db = ReturnType<typeof build>;
export const db: Db = build();

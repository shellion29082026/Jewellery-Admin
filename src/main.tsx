import { brandName } from './brand';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/familjen-grotesk/600.css';
import '@fontsource/hanken-grotesk/400.css';
import '@fontsource/hanken-grotesk/600.css';
import './styles.css';
import { can, live, post, session, setSession } from './api';
import { db } from './data';
import { pages } from './load';
import { load, me, open, toast, useDb, useRoute } from './store';
import { Empty, Jewel } from './ui';
import * as A from './pages/access';
import * as V from './pages/overview';
import * as P from './pages/people';
import * as C from './pages/catalogue';
import * as O from './pages/orders';
import * as M from './pages/money';
import * as G from './pages/growth';

/** route: [screen IDs from the approved list, page]. docs/SCREENS.md is generated from this. */
export const routes: Record<string, [string, (id: string) => ReactNode]> = {
  'my-profile': ['ADM-003', () => <A.MyProfile />], overview: ['ADM-004', () => <V.Overview />], analytics: ['ADM-005', () => <V.Analytics />],
  customers: ['ADM-006', () => <P.Customers />], customer: ['ADM-007', (id) => <P.Customer id={id} />], vendors: ['ADM-008', () => <P.Vendors />], 'vendor-queue': ['ADM-009', () => <P.VendorQueue />], 'vendor-review': ['ADM-010', (id) => <P.VendorReview id={id} />], vendor: ['ADM-011', (id) => <P.VendorPage id={id} />], 'vendor-performance': ['ADM-012', () => <P.Performance />], 'vendor-rates': ['ADM-013', () => <P.VendorRates />],
  categories: ['ADM-014', () => <C.Categories />], subcategories: ['ADM-015', () => <C.Subcategories />], brands: ['ADM-016', () => <C.Brands />], attributes: ['ADM-017', () => <C.Attributes />], products: ['ADM-018', () => <C.Products />], product: ['ADM-019', (id) => <C.Product id={id} />], featured: ['ADM-020', () => <C.Collections />], homepage: ['ADM-021', () => <C.HomePage />],
  orders: ['ADM-022', () => <O.Orders />], order: ['ADM-023', (id) => <O.OrderPage id={id} />], suborder: ['ADM-024', (id) => <O.SubOrderPage id={id} />], exceptions: ['ADM-025', () => <O.Exceptions />], cancellations: ['ADM-026', () => <O.Cancellations />], returns: ['ADM-027', () => <O.Returns />], refunds: ['ADM-028', () => <O.Refunds />], tickets: ['ADM-029', () => <O.Tickets />], ticket: ['ADM-029', (id) => <O.TicketPage key={id} id={id} />],
  commission: ['ADM-030', () => <M.Commission />], ledger: ['ADM-031', () => <M.Ledger />], payments: ['ADM-032', () => <M.Payments />], reconciliation: ['ADM-033', () => <M.Reconciliation />], payables: ['ADM-034', () => <M.Payables />], batch: ['ADM-035', (id) => <M.BatchPage id={id} />], expenses: ['ADM-036', () => <M.Expenses />], pnl: ['ADM-037', () => <M.Pnl />],
  stock: ['ADM-038', () => <C.Stock />], 'stock-item': ['ADM-039', (id) => <C.StockItem id={id} />], 'stock-changes': ['ADM-040', () => <C.StockMoves />], 'tryon-rules': ['ADM-041', () => <G.TryOnRules />], 'tryon-usage': ['ADM-042', () => <G.TryOnUsage />],
  coupons: ['ADM-043', () => <G.Coupons />], messages: ['ADM-044', () => <G.Messages />], reports: ['ADM-045', () => <G.Reports />], staff: ['ADM-046', () => <A.Roles />], activity: ['ADM-047', () => <A.AuditLog />], platform: ['ADM-048', () => <A.Platform />], policies: ['ADM-049', () => <G.Policies />],
  'metal-rates': ['Added: daily metal rate', () => <C.MetalRates />], 'sign-ins': ['Added: BRD 9.10', () => <A.Logins />], reviews: ['Added: review moderation', () => <C.Reviews />],
};
const nav: [string, [string, string][]][] = [
  ['Today', [['overview', 'Overview'], ['analytics', 'Analytics']]],
  ['Orders', [['orders', 'All orders'], ['exceptions', 'Late and stuck'], ['cancellations', 'Cancellations'], ['returns', 'Returns'], ['refunds', 'Refunds'], ['tickets', 'Support tickets']]],
  ['People', [['vendors', 'Vendors'], ['vendor-queue', 'New vendors'], ['vendor-performance', 'Vendor performance'], ['customers', 'Customers'], ['reviews', 'Reviews']]],
  ['Catalogue', [['products', 'Products'], ['metal-rates', 'Metal rates'], ['categories', 'Categories'], ['subcategories', 'Subcategories'], ['brands', 'Brands'], ['attributes', 'Product details'], ['stock', 'Stock'], ['stock-changes', 'Stock changes']]],
  ['Try-on', [['tryon-rules', 'Rules'], ['tryon-usage', 'Usage']]],
  ['Money', [['commission', 'Commission'], ['ledger', 'Commission by order'], ['payments', 'Payments'], ['reconciliation', 'Match with gateway'], ['payables', 'Vendor payouts'], ['expenses', 'Expenses'], ['pnl', 'Profit and loss']]],
  ['Storefront', [['featured', 'Featured products'], ['homepage', 'Home page banners'], ['coupons', 'Coupons'], ['messages', 'Message templates'], ['policies', 'Policies']]],
  ['System', [['reports', 'Reports'], ['staff', 'Staff and roles'], ['activity', 'Activity log'], ['sign-ins', 'Sign-in history'], ['platform', 'Platform']]],
];
const parent: Record<string, string> = { customer: 'customers', vendor: 'vendors', 'vendor-review': 'vendor-queue', 'vendor-rates': 'commission', product: 'products', order: 'orders', suborder: 'orders', ticket: 'tickets', batch: 'payables', 'stock-item': 'stock' };

function App() {
  useDb(); const { page, id } = useRoute(); const [menu, setMenu] = useState(false); const main = useRef<HTMLElement>(null); const first = useRef(true);
  useEffect(() => { setMenu(false); window.scrollTo(0, 0); if (first.current) first.current = false; else main.current?.focus({ preventScroll: true }); }, [page, id]);
  useEffect(() => { if (live && !['login', 'recover', 'password'].includes(page.split('?')[0])) { if (!session) location.hash = 'login'; else void open(page, id); } }, [page, id]);
  if (page.startsWith('password')) return <A.SetPassword token={new URLSearchParams(page.split('?')[1] ?? '').get('token') ?? ''} />;
  if (page === 'login' || page === 'recover') return <A.Login key={page} recover={page === 'recover'} />;
  if (live && !session) return null;
  const here = parent[page] ?? page, allowed = !pages[page]?.[0] || can(pages[page][0]), ready = !live || (load.key === `${page}_${id}` && load.state === 'ready'), failed = live && load.key === `${page}_${id}` && load.state === 'failed';
  const menuNow = nav.map(([g, items]) => [g, items.filter(([to]) => !pages[to]?.[0] || can(pages[to][0]))] as typeof nav[0]).filter(([, items]) => items.length);
  return <div className="app"><aside className={menu ? 'open' : ''}><div className="top"><a className="brand" href="#overview"><Jewel kind="jhumka" metal="22K gold" gem="#f3b9d0" size={38} /><span>{brandName}<small>Marketplace admin</small></span></a><button className="btn menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? 'Close' : 'Menu'}</button></div>
    <nav aria-label="Main">{menuNow.map(([g, items]) => <details key={g} open={g === 'Today' || items.some((i) => i[0] === here) || undefined}><summary>{g}</summary>{items.map(([to, label]) => <a key={to} href={'#' + to} aria-current={here === to ? 'page' : undefined}>{label}</a>)}</details>)}<p><a href="#my-profile">{me}</a><a href="#login" onClick={() => { if (live) { void post('/auth/logout', {}).catch(() => {}); setSession(null); } }}>Sign out</a></p></nav></aside>
    <main ref={main} tabIndex={-1}>{db.notice && ready && <p className="notice">{db.notice}</p>}{!allowed ? <Empty>Your role does not include this page.</Empty> : failed ? <Empty>{load.error} <button className="btn" onClick={() => void open(page, id)}>Try again</button></Empty> : !ready && routes[page] ? <p className="empty" role="status">Loading</p> : routes[page]?.[1](id) ?? <Empty>This page does not exist. <a href="#overview">Go to overview</a></Empty>}</main><div className="toast" role="status">{toast && <span key={toast.id} className={toast.bad ? 'bad' : ''}>{toast.text}</span>}</div></div>;
}
createRoot(document.getElementById('root')!).render(<App />);

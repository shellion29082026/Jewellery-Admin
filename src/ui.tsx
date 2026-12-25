import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { DAY, NOW } from './data';
import { jewels, type Kind } from './jewels';
import type { Metal } from './rules';
import { say } from './store';

export const inr = (paise: number, exact = false) => !Number.isFinite(paise) ? 'Not reachable' :
  (paise < 0 ? '−' : '') + '₹' + (Math.abs(paise) / 100).toLocaleString('en-IN', exact ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 });
const zone = { timeZone: 'Asia/Kolkata' } as const;
export const date = (t: number) => new Date(t).toLocaleDateString('en-IN', { ...zone, day: 'numeric', month: 'short' });
export const time = (t: number) => `${date(t)}, ${new Date(t).toLocaleTimeString('en-IN', { ...zone, hour: 'numeric', minute: '2-digit' })}`;
export const ago = (t: number) => { const m = Math.round((NOW - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
export const dayKey = (t: number) => Math.floor((t + 5.5 * 3600_000) / DAY);

const good = /^(Active|Paid|Completed|Published|Verified|Refunded|OK|Reviewed|Signed in|Matched|Linked|On|Approved|Closed)$/;
const bad = /(Reject|Suspend|Block|Failed|failed|Escalated|Removed|timed out|Not collected|High|Unmatched|Overdue|Out of stock|Declined)/;
const wait = /(Pending|Awaiting|Waiting|Changes|requested|Held|Needs|Draft|Open|Payable|Low|On hold)/;
export const Pill = ({ children }: { children: string }) => <span className={'pill ' + (good.test(children) ? 'good' : bad.test(children) ? 'bad' : wait.test(children) ? 'wait' : '')}>{children}</span>;

const metals: Record<Metal, string> = { '22K gold': '#d99a1c', '18K gold': '#d8a765', '925 silver': '#a3a8b5', Imitation: '#b99a55' };
export function Jewel({ kind, metal, gem, size = 56 }: { kind: Kind; metal: Metal; gem: string; size?: number }) {
  const ink = { m: metals[metal], g: gem, w: '#ffffffb0' };
  return <svg className="jewel" viewBox="0 0 120 120" width={size} height={size} aria-hidden="true">{jewels[kind].map((p, i) => {
    if (p[0] === 'c') return <circle key={i} cx={p[1]} cy={p[2]} r={p[3]} fill={ink[p[4]]} stroke={p[4] === 'g' ? '#00000026' : undefined} />;
    if (p[0] === 'd') return <path key={i} d={`M${p[1] - p[3]} ${p[2]}A${p[3]} ${p[4]} 0 0 1 ${p[1] + p[3]} ${p[2]}Z`} fill={ink[p[5]]} />;
    const [, cx, cy, rx, ry, from, sweep, w, c] = p;
    if (sweep >= 360) return <ellipse key={i} cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke={ink[c]} strokeWidth={w} />;
    if (rx < 1) return <line key={i} x1={cx} y1={cy} x2={cx} y2={cy + ry} stroke={ink[c]} strokeWidth={w} />;
    const at = (deg: number) => `${cx + rx * Math.cos(deg * Math.PI / 180)} ${cy + ry * Math.sin(deg * Math.PI / 180)}`;
    return <path key={i} d={`M${at(from)}A${rx} ${ry} 0 ${sweep > 180 ? 1 : 0} 1 ${at(from + sweep)}`} fill="none" stroke={ink[c]} strokeWidth={w} strokeLinecap="round" />;
  })}</svg>;
}
export const grams = (mg: number) => `${(mg / 1000).toFixed(3)} g`;
export const makeup = (p: { metal: Metal; weightMg: number }) => p.metal === 'Imitation' ? 'Imitation' : `${p.metal}, ${grams(p.weightMg)}`;

export const Head = ({ title, note, back, children }: { title: ReactNode; note?: ReactNode; back?: [string, string]; children?: ReactNode }) => (
  <header className="head"><div>{back && <a className="back" href={'#' + back[0]}>‹ {back[1]}</a>}<h1>{title}</h1>{note && <p>{note}</p>}</div>{children && <div className="actions">{children}</div>}</header>
);
export const Panel = ({ title, children, side }: { title?: string; children: ReactNode; side?: ReactNode }) => <section className="panel">{title && <div className="ptitle"><h2>{title}</h2>{side}</div>}{children}</section>;
export const Facts = ({ rows }: { rows: [string, ReactNode][] }) => <dl className="facts">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
export const Figures = ({ rows }: { rows: [string, ReactNode, ReactNode?][] }) => <dl className="figures">{rows.map(([k, v, n]) => <div key={k}><dt>{k}</dt><dd>{v}</dd>{n && <small>{n}</small>}</div>)}</dl>;
export const Timeline = ({ items }: { items: { at: number; text: string }[] }) => <ol className="timeline">{items.map((e, i) => <li key={i}><span>{e.text}</span><time>{time(e.at)}</time></li>)}</ol>;
export const Empty = ({ children }: { children: ReactNode }) => <p className="empty">{children}</p>;

export interface Col<T> { h: string; v: (r: T) => ReactNode; s?: (r: T) => string | number; n?: boolean }
export function Table<T>({ rows, cols, id, find, filters, href, csv, empty = 'Nothing here yet.', size = 12 }: {
  rows: T[]; cols: Col<T>[]; id: (r: T) => string; find?: (r: T) => string; filters?: { label: string; of: (r: T) => string }[]; href?: (r: T) => string; csv?: string; empty?: string; size?: number;
}) {
  const [q, setQ] = useState(''); const [f, setF] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<[number, 1 | -1] | null>(null); const [page, setPage] = useState(0);
  const shown = useMemo(() => {
    let r = rows.filter((x) => (!q || find!(x).toLowerCase().includes(q.toLowerCase())) && (filters ?? []).every((k) => !f[k.label] || k.of(x) === f[k.label]));
    if (sort) { const k = cols[sort[0]].s!; r = [...r].sort((a, b) => { const x = k(a), y = k(b); return (x < y ? -1 : x > y ? 1 : 0) * sort[1]; }); }
    return r;
  }, [rows, rows.length, q, f, sort, cols]);
  const pages = Math.max(1, Math.ceil(shown.length / size)), at = Math.min(page, pages - 1);
  return <div className="table">
    {(find || filters || csv) && <div className="tools">
      {find && <input type="search" aria-label="Search this list" placeholder="Search" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />}
      {filters?.map((k) => <select key={k.label} aria-label={k.label} value={f[k.label] ?? ''} onChange={(e) => { setF({ ...f, [k.label]: e.target.value }); setPage(0); }}><option value="">{k.label}: all</option>{[...new Set(rows.map(k.of))].sort().map((o) => <option key={o}>{o}</option>)}</select>)}
      {csv && <button className="btn quiet" onClick={() => exportCsv(csv, cols.filter((c) => c.s).map((c) => c.h), shown.map((r) => cols.filter((c) => c.s).map((c) => c.s!(r))))}>Export CSV</button>}
    </div>}
    {shown.length ? <table><thead><tr>{cols.map((c, i) => <th key={c.h} className={c.n ? 'n' : ''} aria-sort={sort?.[0] === i ? (sort[1] === 1 ? 'ascending' : 'descending') : undefined}>{c.s ? <button onClick={() => setSort(sort?.[0] === i && sort[1] === 1 ? [i, -1] : [i, 1])}>{c.h}{sort?.[0] === i ? (sort[1] === 1 ? ' ↑' : ' ↓') : ''}</button> : c.h}</th>)}</tr></thead>
      <tbody>{shown.slice(at * size, (at + 1) * size).map((r) => <tr key={id(r)} className={href ? 'link' : ''} onClick={(e) => { if (href && !(e.target as HTMLElement).closest('a,button,input,select')) location.hash = href(r); }}>
        {cols.map((c, i) => <td key={c.h} data-l={c.h} className={c.n ? 'n' : ''}>{i === 0 && href ? <a href={'#' + href(r)}>{c.v(r)}</a> : c.v(r)}</td>)}</tr>)}</tbody></table>
      : <Empty>{rows.length ? 'No matches. Clear the search or filters to see everything.' : empty}</Empty>}
    {pages > 1 && <nav className="pager" aria-label="Pages"><button className="btn quiet" disabled={!at} onClick={() => setPage(at - 1)}>Previous</button><span>{at * size + 1} to {Math.min(shown.length, (at + 1) * size)} of {shown.length}</span><button className="btn quiet" disabled={at === pages - 1} onClick={() => setPage(at + 1)}>Next</button></nav>}
  </div>;
}

export async function exportCsv(name: string, head: string[], rows: (string | number)[][]) {
  // A leading apostrophe stops a spreadsheet from running text that starts like a formula.
  const cell = (v: string | number) => typeof v === 'number' ? String(v) : `"${(/^[=+\-@]/.test(v) ? "'" + v : v).replace(/"/g, '""')}"`;
  const text = [head.map(cell), ...rows.map((r) => r.map(cell))].map((r) => r.join(',')).join('\n');
  if (window.self !== window.top) {
    // Embedded previews block downloads, so copy instead.
    try { await navigator.clipboard.writeText(text); say(`Copied ${rows.length} rows as CSV`); } catch { say('This preview blocks export. It works in the installed app.'); }
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv' })); a.download = `${name}.csv`; a.click(); URL.revokeObjectURL(a.href);
  say(`Exported ${rows.length} rows`);
}

/** A button that opens a dialog and will not act without the reason or value it needs. */
export function Ask({ label, title, body, field, confirm, tone = '', run, disabled }: {
  label: string; title: string; body?: ReactNode; field?: { label: string; value?: string; type?: string; options?: string[]; check?: (v: string) => string | false }; confirm?: string; tone?: string; run: (v: string) => void; disabled?: boolean;
}) {
  const [open, setOpen] = useState(false); const [v, setV] = useState(''); const [err, setErr] = useState('');
  const submit = (e: FormEvent) => { e.preventDefault(); if (field) { const m = !v.trim() ? `Enter ${field.label.toLowerCase()}` : field.check?.(v); if (m) { setErr(m); return; } } setOpen(false); run(v.trim()); };
  return <><button className={'btn ' + tone} disabled={disabled} onClick={() => { setV(field?.value ?? field?.options?.[0] ?? ''); setErr(''); setOpen(true); }}>{label}</button>
    {open && <dialog className="ask" ref={(d) => { if (d && !d.open) d.showModal(); }} onClose={() => setOpen(false)}><form onSubmit={submit}><h2>{title}</h2>{body && <div>{body}</div>}
      {field && <label>{field.label}{field.options ? <select value={v} onChange={(e) => setV(e.target.value)}>{field.options.map((o) => <option key={o}>{o}</option>)}</select> : <input autoFocus type={field.type ?? 'text'} step="any" value={v} aria-invalid={!!err} onChange={(e) => { setV(e.target.value); setErr(''); }} />}{err && <em role="alert">{err}</em>}</label>}
      <div className="actions"><button type="button" className="btn quiet" onClick={() => setOpen(false)}>Keep as is</button><button className={'btn ' + (tone === 'danger' ? 'danger' : 'main')}>{confirm ?? label}</button></div></form></dialog>}</>;
}
export const Switch = ({ on, label, flip }: { on: boolean; label: string; flip: () => void }) => <button role="switch" aria-checked={on} aria-label={label} className="switch" onClick={flip}><i /></button>;

export function Bars({ rows, fmt }: { rows: { label: string; value: number; warn?: boolean }[]; fmt: (n: number) => string }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return <div className="bars">{rows.map((r) => <div key={r.label}><span>{r.label}</span><i><b className={r.warn ? 'warn' : ''} style={{ width: `${Math.max(0.5, r.value / max * 100)}%` }} /></i><strong>{fmt(r.value)}</strong></div>)}</div>;
}
export function Columns({ rows, fmt, label }: { rows: { label: string; value: number; warn?: boolean }[]; fmt: (n: number) => string; label: string }) {
  const [hot, setHot] = useState<number | null>(null); const max = Math.max(...rows.map((r) => r.value), 1); const cur = rows[hot ?? rows.length - 1];
  return <figure className="columns"><figcaption>{label}<strong>{cur?.label}: {cur && fmt(cur.value)}</strong></figcaption><div onMouseLeave={() => setHot(null)}>{rows.map((r, i) => <button key={i} aria-label={`${r.label}: ${fmt(r.value)}`} className={(r.warn ? 'warn ' : '') + ((hot ?? rows.length - 1) === i ? 'hot' : '')} onMouseEnter={() => setHot(i)} onFocus={() => setHot(i)} onClick={() => setHot(i)}><i style={{ height: `${Math.max(1, r.value / max * 100)}%` }} /></button>)}</div><p><span>{rows[0]?.label}</span><span>{rows[rows.length - 1]?.label}</span></p></figure>;
}

import { brandName } from '../brand';
import { useState } from 'react';
import { live, patch, post, put, enc, setSession, type Session } from '../api';
import { act, go, me, say, setMe, useDb } from '../store';
import { Ask, Facts, Figures, Head, Panel, Pill, Switch, Table, time } from '../ui';

/** ADM-001 and ADM-002. Sign-in is a visual placeholder until the API exists; nothing typed here is kept. */
export function Login({ recover = false }: { recover?: boolean }) {
  const [sent, setSent] = useState(false); const [error, setError] = useState(''); const [wait, setWait] = useState(false);
  const submit = async (f: HTMLFormElement) => {
    const d = new FormData(f), email = String(d.get('email') ?? '');
    if (!live) { if (recover) setSent(true); else go('overview'); return; }
    setWait(true); setError('');
    try { if (recover) { await post('/auth/staff/forgot', { email }); setSent(true); } else { const s = await post('/auth/staff/login', { email, password: String(d.get('password') ?? '') }) as Session; setSession(s); setMe(s.account.name); go('overview'); } }
    catch (e) { setError((e as Error).message); } finally { setWait(false); }
  };
  return <main className="login"><section><b className="owner">{brandName}</b><h1>Jewellery marketplace admin</h1><p>Vendors, orders, payouts and try-on for the Pune launch.</p></section>
    <form onSubmit={(e) => { e.preventDefault(); void submit(e.currentTarget); }}>
      <h2>{recover ? 'Reset your password' : 'Sign in'}</h2>
      {sent ? <p>If that address belongs to a staff account, a reset link is on its way. It works for 30 minutes.</p> : <>
        <label>Work email<input name="email" type="email" required autoComplete="username" /></label>
        {!recover && <label>Password<input name="password" type="password" required={live} autoComplete="current-password" /></label>}
        {error && <em role="alert">{error}</em>}<button className="btn main" disabled={wait}>{recover ? 'Send reset link' : 'Sign in'}</button></>}
      <a href={recover ? '#login' : '#recover'}>{recover ? 'Back to sign in' : 'Forgot password?'}</a>
      {!recover && !live && <small>Sample build: any email opens the panel. Leave the password empty.</small>}
    </form></main>;
}

/** Opened from an invite or reset email. */
export function SetPassword({ token }: { token: string }) {
  const [error, setError] = useState(''); const [saved, setSaved] = useState(false);
  return <main className="login"><section><b className="owner">{brandName}</b><h1>Jewellery marketplace admin</h1></section><form onSubmit={async (e) => { e.preventDefault(); const p = String(new FormData(e.currentTarget).get('password') ?? ''); try { await post('/auth/staff/password', { token, password: p }); setSaved(true); } catch (x) { setError((x as Error).message); } }}>
    <h2>Choose a password</h2>{saved ? <p>Password saved. You can sign in now.</p> : <><label>New password<input name="password" type="password" minLength={10} required autoComplete="new-password" /></label><small>At least 10 characters.</small>{error && <em role="alert">{error}</em>}<button className="btn main">Save password</button></>}<a href="#login">Go to sign in</a></form></main>;
}

export function MyProfile() {
  const db = useDb(); const s = db.staff.find((x) => x.name === me) ?? db.staff[0];
  return <><Head title={me} note="Your staff account" /><Panel><Facts rows={[['Email', s.email], ['Role', s.role], ['Last signed in', time(s.last)], ['Two-step sign-in', 'Not built yet']]} /></Panel>
    <Panel title="Your recent actions"><Table rows={db.audit.filter((a) => a.who === me)} id={(a) => a.at + a.action + a.target} cols={[{ h: 'Action', v: (a) => a.action }, { h: 'On', v: (a) => a.target }, { h: 'When', v: (a) => time(a.at) }]} /></Panel></>;
}

export function Roles() {
  const db = useDb(); const all = db.roles['Super admin'];
  return <><Head title="Staff and roles" note="People only see the areas their role allows. Vendor data is never shared between vendors."><Ask label="Invite staff" tone="main" title="Invite a staff member" field={{ label: 'Work email', type: 'email', check: (v) => !/^\S+@\S+\.\S+$/.test(v) && 'Enter a full email address' }} confirm="Send invite"
    run={(email) => act('Invited staff', email, () => post('/admin/staff', { name: email.split('@')[0], email, role: 'Support' }), () => { db.staff.push({ name: email.split('@')[0], email, role: 'Support', last: 0, on: true }); }, { done: `Invited ${email} as Support` })} /></Head>
    <Panel title="People"><Table rows={db.staff} id={(s) => s.email} cols={[
      { h: 'Name', v: (s) => s.name }, { h: 'Email', v: (s) => s.email },
      { h: 'Role', v: (s) => <select aria-label={`Role for ${s.name}`} disabled={s.name === me} value={s.role} onChange={(e) => { const role = e.target.value; act(`Changed role to ${role}`, s.name, () => patch(`/admin/staff/${s.id}`, { role }), () => { s.role = role; }); }}>{Object.keys(db.roles).map((r) => <option key={r}>{r}</option>)}</select> },
      { h: 'Last signed in', v: (s) => s.last ? time(s.last) : 'Invite sent' }, { h: 'Access', v: (s) => s.name === me ? 'You' : <Switch on={s.on} label={`Access for ${s.name}`} flip={() => act(s.on ? 'Removed access' : 'Restored access', s.name, () => patch(`/admin/staff/${s.id}`, { active: !s.on }), () => { s.on = !s.on; })} /> }]} /></Panel>
    <Panel title="What each role can open"><div className="scroll"><table className="matrix"><thead><tr><th>Area</th>{Object.keys(db.roles).map((r) => <th key={r}>{r}</th>)}</tr></thead><tbody>{all.map((area) => <tr key={area}><td>{area}</td>{Object.entries(db.roles).map(([r, can]) => <td key={r}><input type="checkbox" aria-label={`${r} can open ${area}`} disabled={r === 'Super admin'} checked={can.includes(area)} onChange={() => act(can.includes(area) ? `Removed ${area}` : `Allowed ${area}`, r, () => put(`/admin/roles/${enc(r)}`, { areas: can.includes(area) ? can.filter((x) => x !== area) : [...can, area] }), () => { db.roles[r] = can.includes(area) ? can.filter((x) => x !== area) : [...can, area]; })} /></td>)}</tr>)}</tbody></table></div></Panel></>;
}

export function AuditLog() {
  const db = useDb();
  return <><Head title="Activity log" note="Every change to money, stock, orders and access. Entries cannot be edited or deleted." /><Panel><Table csv="activity-log" rows={db.audit} id={(a) => a.at + a.action + a.target + a.reason} find={(a) => `${a.action} ${a.target} ${a.reason ?? ''}`} filters={[{ label: 'Person', of: (a) => a.who }]} cols={[
    { h: 'When', v: (a) => time(a.at), s: (a) => a.at }, { h: 'Person', v: (a) => a.who, s: (a) => a.who }, { h: 'Action', v: (a) => a.action, s: (a) => a.action }, { h: 'On', v: (a) => a.target, s: (a) => a.target }, { h: 'Reason', v: (a) => a.reason ?? 'None given', s: (a) => a.reason ?? '' }]} /></Panel></>;
}
export function Logins() {
  const db = useDb();
  return <><Head title="Sign-in history" note="Repeated wrong passwords and new places are flagged here." /><Panel><Table rows={db.logins} id={(l) => l.who + l.at} filters={[{ label: 'Person', of: (l) => l.who }]} cols={[{ h: 'When', v: (l) => time(l.at), s: (l) => l.at }, { h: 'Person', v: (l) => l.who }, { h: 'Device and place', v: (l) => l.where }, { h: 'Result', v: (l) => <Pill>{l.result}</Pill> }]} /></Panel></>;
}

export function Platform() {
  const db = useDb(); const p = db.platform;
  const rows: [string, string, string][] = [['gateway', 'Payment gateway', 'Collects payments, sends refunds and pays vendors'], ['rates', 'Metal rate feed', 'Updates gold and silver rates each day'], ['pan', 'PAN check', 'Confirms PAN on orders above ₹2 lakh'], ['courier', 'Insured courier', 'Collects sealed boxes from shops'], ['maps', 'Maps', 'Shop pins, nearby shops and directions'], ['sms', 'SMS and OTP', 'Sign-in codes and pickup codes'], ['email', 'Email', 'Receipts and payout statements'], ['tryOnProvider', 'Try-on provider', 'Creates the preview images']];
  return <><Head title="Platform" note="Launch city and outside services. Keys are stored on the server and never shown here." />
    <Panel title="Launch"><Figures rows={[['City', p.city], ['Currency', p.currency], ['Vendor response time', `${db.timers.respondMin} min`, 'Then the order is refunded'], ['Stock held at checkout', `${db.timers.checkoutMin} min`, 'Then it is released'], ['Pickup hold', `${db.timers.pickupHoldHours} h`, 'Then cancelled and refunded'], ['Return window', `${db.timers.returnDays} days`, 'Then the shop can be paid']]} /></Panel>
    <Panel title="Services"><Table rows={rows} id={(r) => r[0]} cols={[{ h: 'Service', v: (r) => r[1] }, { h: 'Used for', v: (r) => r[2] }, { h: 'State', v: (r) => <Pill>{p[r[0]]}</Pill> }, { h: '', v: () => <button className="btn quiet" onClick={() => say('A developer adds this in apps/api/src/providers.ts')}>Set up</button> }]} /></Panel></>;
}

import { useSyncExternalStore } from 'react';
import { live, session } from './api';
import { db, NOW } from './data';
import { forget, loadAhead, loadPage, remembered } from './load';

let version = 0;
const listeners = new Set<() => void>();
const emit = () => { version++; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** Re-renders the caller whenever anything in the sample database changes. */
export function useDb() { useSyncExternalStore(subscribe, () => version); return db; }

export let toast: { text: string; id: number; bad?: boolean } | null = null;
let timer = 0;
export function say(text: string, bad = false) {
  toast = { text, id: Date.now(), bad }; emit();
  clearTimeout(timer); timer = window.setTimeout(() => { toast = null; emit(); }, bad ? 7000 : 3600);
}

/** The signed-in person's name. */
export let me = session?.account.name ?? 'Aditi Rane';
export const setMe = (name: string) => { me = name; };

/** Loading state of the page on screen. */
export let load: { key: string; state: 'loading' | 'ready' | 'failed'; error?: string } = { key: '', state: live ? 'loading' : 'ready' };
let ticket = 0;
export async function open(page: string, id: string, quiet = false) {
  if (!live) return;
  const mine = ++ticket, key = `${page}_${id}`, before = quiet ? null : remembered(page, id);
  if (before) { before.show(); load = { key, state: 'ready' }; emit(); if (before.fresh) return; quiet = true; }
  if (!quiet) { load = { key, state: 'loading' }; emit(); }
  try { const show = await loadPage(page, id); if (mine !== ticket) return; show(); load = { key, state: 'ready' }; void loadAhead(); }
  catch (e) { if (mine !== ticket) return; if (quiet) { say((e as Error).message, true); return; } load = { key, state: 'failed', error: (e as Error).message }; }
  emit();
}
let busy = false;

/** Every change to orders, money, stock or access goes through here so it is always audited. */
/** `call` runs when connected to the API; `change` edits the sample data otherwise. Resolves to true when it worked. */
export async function act(action: string, target: string, call: () => Promise<unknown>, change: () => void, opts: { reason?: string; done?: string } = {}): Promise<boolean> {
  if (live) {
    if (busy) { say('Still saving your last change', true); return false; }
    busy = true;
    try { await call(); forget(); say(opts.done ?? action); const h = hash(), i = h.indexOf('_'); await open(i < 0 ? h : h.slice(0, i), i < 0 ? '' : h.slice(i + 1), true); return true; }
    catch (e) { say((e as Error).message, true); return false; }
    finally { busy = false; }
  }
  change();
  db.audit.unshift({ at: NOW, who: me, action, target, reason: opts.reason });
  say(opts.done ?? action);
  return true;
}

const hash = () => decodeURIComponent(location.hash.slice(1)) || 'overview';
export function useRoute() {
  const h = useSyncExternalStore((l) => { addEventListener('hashchange', l); return () => removeEventListener('hashchange', l); }, hash);
  const i = h.indexOf('_');
  return { page: i < 0 ? h : h.slice(0, i), id: i < 0 ? '' : h.slice(i + 1) };
}
export const go = (to: string) => { location.hash = to; };

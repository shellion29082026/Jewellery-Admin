import { file } from './api';
import { say } from './store';

export function save(b: Blob, name: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
/** Private files need the sign-in token, so they cannot be plain links. */
export async function openFile(id: string) {
  const w = window.open('', '_blank'); // opened now, because browsers block it after a wait
  try { const url = URL.createObjectURL(await file(`/files/${id}`)); if (w) w.location.href = url; else location.href = url; setTimeout(() => URL.revokeObjectURL(url), 60_000); } catch (e) { w?.close(); say((e as Error).message, true); }
}

import { buffersOf, unpack, type Model } from './unpack';

/** A second thread that fetches the character and unpacks it, so the page does not stand still for it. */
const page = self as unknown as { postMessage(m: Model | { failed: string }, give?: Transferable[]): void; close(): void; onmessage: ((e: MessageEvent<string>) => void) | null };
page.onmessage = async ({ data: url }) => {
  try {
    const res = await fetch(url); if (!res.ok) throw new Error(`avatar ${res.status}`);
    const m = await unpack(await res.arrayBuffer()); page.postMessage(m, buffersOf(m));
  } catch (e) { page.postMessage({ failed: String(e) }); }
  page.close();
};

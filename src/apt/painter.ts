import { Scene } from 'three';
import { MONO, SIGN, TEXT, workerFont } from '../data/font';
import { counted, CPU, helpOut, made, paintLater, paintNow, setDetail } from '../game/paint';
import { buildAptActs } from './acts';
import { furnish } from './furnish';
import { ROOMS, type RoomId } from './layout';
import type { FromPainter, ToPainter } from './pictures';
import { buildOrder, nameAndLine } from './rooms-order';
import { buildShell } from './shell';

/**
 * The painter: a second thread for everything that is drawn in code (wood, walls, signs, screens, covers). It runs the
 * same builders as the page, so it makes the same pictures in the same order, but only paints them. The page gets
 * finished bytes, which it can hand to the graphics card about ten times faster than painting them itself.
 * There can be several painters. Each builds everything, so the numbers agree, and paints its own share.
 */
interface Page { postMessage(m: FromPainter, give: Transferable[]): void; close(): void; onmessage: ((e: MessageEvent<ToPainter>) => void) | null }
const page = self as unknown as Page, font = workerFont();
const say = (m: FromPainter, give: Transferable[] = []) => page.postMessage(m, give);
const { port1, port2 } = new MessageChannel(); let go = () => {};
port1.onmessage = () => go();
/** Lets waiting messages in. */
const breathe = () => new Promise<void>((done) => { go = done; port2.postMessage(0); });
/** The graphics card counts rows from the bottom. */
function flip(d: Uint8ClampedArray, w: number, h: number) {
  const row = w * 4, keep = new Uint8ClampedArray(row);
  for (let a = 0, b = (h - 1) * row; a < b; a += row, b -= row) { keep.set(d.subarray(a, a + row)); d.copyWithin(a, b, b + row); d.set(keep, b); }
}

// The first letter in one of the computer's own fonts can take half a second: write it now, while there is nothing to paint yet.
void font.then(() => {
  const g = new OffscreenCanvas(64, 32).getContext('2d', CPU) as unknown as CanvasRenderingContext2D;
  for (const f of [`800 20px ${TEXT}`, `800 20px ${SIGN}`, `italic 800 20px ${SIGN}`, '800 20px Georgia, serif', 'italic 20px Georgia, serif', `800 20px ${MONO}`, '700 20px "Segoe Print", "Comic Sans MS", cursive']) { g.font = f; g.fillText('Vishesh · “1” — →', 0, 20); }
  g.getImageData(0, 0, 1, 1);
});

let flying = 0, wanted: RoomId | null = null, need: number[] = [], woken = () => {};   // bytes the page has not used yet; the room it needs next; the pictures it is waiting for
page.onmessage = ({ data: m }) => {
  if (m.do === 'start') void work(m).catch((e) => say({ failed: String(e) }));
  else if (m.do === 'used') { flying -= m.bytes; woken(); }
  else if (m.do === 'need') { need = [...m.list, ...need]; woken(); }
  else { wanted = m.id; woken(); }
};

async function work({ content, detail, room: most, part, of }: Extract<ToPainter, { do: 'start' }>) {
  await font; helpOut(); paintLater(); setDetail(detail); const acts = buildAptActs(content), order = buildOrder(acts);
  const todo = new Map<RoomId, number[]>(ROOMS.map((r) => [r.id, []])); let sorted = 0;
  /** What was made since the last call belongs to this room, unless it says otherwise. */
  const sort = (id: RoomId) => { for (; sorted < made.length; sorted++) { if (sorted % of !== part) { made[sorted] = null; continue; } const n = made[sorted]?.name as RoomId; todo.get(todo.has(n) ? n : id)!.push(sorted); } };
  const F = counted(() => furnish(buildShell(new Scene(), nameAndLine(content.profile)), content, acts)); sort('hall');
  let next = 0; const build = () => { const id = order[next++]; counted(() => { for (const b = F.rooms[id](); !b.next().done;); }); sort(id); };
  for (;;) {
    while (next < order.length && ((wanted && order.indexOf(wanted) >= next) || need.some((n) => n >= made.length))) build();
    while (need.length && !made[need[0]]) need.shift();   // painted already
    const id = wanted && todo.get(wanted)!.length ? wanted : order.slice(0, next).find((r) => todo.get(r)!.length);
    if (!need.length && !id) { if (next >= order.length) break; build(); await breathe(); continue; }
    const n = need.shift() ?? todo.get(id!)!.shift()!, t = made[n]; if (!t) continue;   // painted already, or on the page
    paintNow(t); made[n] = null;
    const c = t.image as unknown as OffscreenCanvas, w = c.width, h = c.height, px = (c.getContext('2d') as OffscreenCanvasRenderingContext2D).getImageData(0, 0, w, h).data;
    flip(px, w, h); c.width = c.height = 1; flying += px.byteLength;
    say({ n, w, h, data: px.buffer as ArrayBuffer }, [px.buffer]);
    await breathe();
    while (flying > most && !need.length && (!wanted || !todo.get(wanted)!.length)) await new Promise<void>((done) => { woken = done; });
  }
  say({ done: true }); page.close();
}

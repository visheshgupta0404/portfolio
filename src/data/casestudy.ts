/**
 * Project case studies are plain text in the `details` field, so they can be edited in the editor:
 *   ## Heading            starts a section (the first four become the steps at a project stop)
 *   1. Name: what it does a flow diagram step
 *   - 101 | tests         a big number with a label
 *   - text                a bullet
 *   ![alt](/projects/x.webp)  a same-site picture
 * Anything else is a paragraph. Parsed to data only, never to HTML.
 */
export type Block =
  | { t: 'p'; text: string }
  | { t: 'ul'; items: string[] }
  | { t: 'stats'; items: { value: string; label: string }[] }
  | { t: 'flow'; items: { name: string; text: string }[] }
  | { t: 'img'; src: string; alt: string };
export interface Section { title: string; blocks: Block[] }

export function parseDetails(src: string | undefined): Section[] {
  const out: Section[] = [];
  let cur: Section | null = null, para: string[] = [];
  const sec = () => (cur ??= (out.push({ title: '', blocks: [] }), out[out.length - 1]));
  const flush = () => { if (para.length) { sec().blocks.push({ t: 'p', text: para.join(' ') }); para = []; } };
  /** The list the next item belongs to: the last block if it is the same kind, else a new one. */
  const list = <K extends 'ul' | 'stats' | 'flow'>(t: K) => {
    flush();
    const b = sec().blocks, last = b[b.length - 1];
    if (last?.t === t) return last as Extract<Block, { t: K }>;
    const made = { t, items: [] } as unknown as Extract<Block, { t: K }>;
    b.push(made); return made;
  };
  for (const raw of (src ?? '').replace(/\r\n/g, '\n').split('\n')) {
    const l = raw.trim();
    let m: RegExpMatchArray | null;
    if (!l) flush();
    else if (l.startsWith('## ')) { flush(); cur = { title: l.slice(3).trim(), blocks: [] }; out.push(cur); }
    else if ((m = l.match(/^!\[([^\]]*)\]\((\/[^\s/)][^\s)]*)\)$/))) { flush(); sec().blocks.push({ t: 'img', alt: m[1], src: m[2] }); }
    else if ((m = l.match(/^\d+\.\s+([^:]{1,40}):\s+(.+)$/))) list('flow').items.push({ name: m[1], text: m[2] });
    else if ((m = l.match(/^- ([^|]{1,24}) \| (.+)$/))) list('stats').items.push({ value: m[1].trim(), label: m[2] });
    else if (l.startsWith('- ')) list('ul').items.push(l.slice(2));
    else para.push(l);
  }
  flush();
  return out.filter((s) => s.title || s.blocks.length);
}

/** Words in a set of blocks, used to decide how long the self-playing tour waits. */
export const wordCount = (blocks: Block[]): number => blocks.map((b) =>
  b.t === 'p' ? b.text : b.t === 'ul' ? b.items.join(' ') : b.t === 'stats' ? b.items.map((i) => `${i.value} ${i.label}`).join(' ')
    : b.t === 'flow' ? b.items.map((i) => `${i.name} ${i.text}`).join(' ') : '').join(' ').split(/\s+/).filter(Boolean).length;

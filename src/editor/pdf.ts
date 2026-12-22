import * as pdfjs from 'pdfjs-dist';
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { findPhone } from './phone';

/** Reads a résumé on this device: its first page as a picture for the wall, and any phone number it shows. Loaded only when a PDF is chosen. */
export async function readResume(file: File): Promise<{ page: Blob | null; phone: string | null; pages: number }> {
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), useSystemFonts: true });
  const doc = await task.promise;
  let text = '';
  for (let i = 1; i <= Math.min(doc.numPages, 4); i++) text += (await (await doc.getPage(i)).getTextContent()).items.map((x) => ('str' in x ? x.str : '')).join(' ') + '\n';
  const p = await doc.getPage(1), size = p.getViewport({ scale: 1 }), viewport = p.getViewport({ scale: 1240 / size.width });
  const canvas = document.createElement('canvas'); canvas.width = Math.round(viewport.width); canvas.height = Math.round(viewport.height);
  await p.render({ canvas, viewport, background: '#ffffff' }).promise;
  const page = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.86));
  const pages = doc.numPages;
  void task.destroy();
  return { page: page?.type === 'image/webp' ? page : null, phone: findPhone(text), pages };
}

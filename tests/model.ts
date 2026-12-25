import { readFileSync } from 'node:fs';
import { unpack, type Model } from '../src/apt/unpack';

/** The host's file, read the way the page reads it. */
export async function hostModel(): Promise<Model> { const f = readFileSync('src/apt/models/me.bin'); return unpack(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) as ArrayBuffer); }

import { describe, expect, it } from 'vitest';
import { MeshBasicMaterial, Mesh, PlaneGeometry, CanvasTexture, Texture, Group, ShaderChunk } from 'three';
import { fitDetail, freeRows, rowsClip, TILE } from '../src/apt/linkwall';
import { keepCrisp } from '../src/apt/crisp';

const rows: [number, number][] = [[0, 100], [100, 200], [200, 300]], edges = { left: 100, right: 500, top: 0, bottom: 300 };
describe('writing on the contact wall', () => {
  it('uses one size at which the longest address fits', () => {
    const width = (s: string, size: number) => s.length * size * 0.55, all = ['a@b.co', 'x'.repeat(40)], size = fitDetail(all, width);
    expect(size).toBeLessThan(TILE.detail); expect(width(all[1], size)).toBeLessThanOrEqual(TILE.room);
    expect(fitDetail(['short'], width)).toBe(TILE.detail);
  });
  it('stops at the host only in the rows he covers', () => {
    expect(freeRows(rows, 300, edges, [{ left: 400, y: 250, r: 20 }])).toEqual([1, 1, 0.75]);
    expect(freeRows(rows, 300, edges, [{ left: 700, y: 150, r: 20 }])).toEqual([1, 1, 1]);
    expect(freeRows(rows, 300, edges, [{ left: 20, y: 150, r: 5 }])).toEqual([1, 0, 1]);
  });
  it('makes no outline when nothing is covered', () => {
    expect(rowsClip(rows, 300, [1, 1, 1])).toBe('');
    expect(rowsClip(rows, 300, [1, 1, 0.75])).toContain('75.00% 66.67%, 75.00% 100.00%');
  });
});

describe('crisp boards', () => {
  it('changes painted pictures only, and the shader pieces it relies on exist', () => {
    const painted = new MeshBasicMaterial({ map: new CanvasTexture({ width: 1, height: 1 } as HTMLCanvasElement) }), photo = new MeshBasicMaterial({ map: new Texture() }), pattern = new MeshBasicMaterial({ map: new CanvasTexture({ width: 1, height: 1 } as HTMLCanvasElement) });
    pattern.map!.repeat.set(4, 4);
    const g = new Group(); for (const m of [painted, painted, photo, pattern]) g.add(new Mesh(new PlaneGeometry(), m));
    expect(keepCrisp(g)).toBe(1);
    const s = { fragmentShader: '#include <common>\n#include <map_fragment>' } as Parameters<typeof painted.onBeforeCompile>[0];
    painted.onBeforeCompile(s, null as never);
    expect(s.fragmentShader).toMatch(/crisp\( map,/); expect(s.fragmentShader).toContain('vec4 crisp(');
    expect(ShaderChunk.emissivemap_fragment).toMatch(/texture2D\(\s*emissiveMap,/);
  });
});

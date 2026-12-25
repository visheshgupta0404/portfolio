import { BoxGeometry, Mesh, MeshBasicMaterial, PerspectiveCamera, type WebGLRenderer } from 'three';
import { describe, expect, it } from 'vitest';
import { drawNearFirst } from '../src/apt/programs';

describe('drawing order on a computer', () => {
  const box = (name: string, size: number, x: number, z: number) => { const m = new Mesh(new BoxGeometry(size, size, size).translate(x, 0, z), new MeshBasicMaterial()); m.name = name; m.updateMatrixWorld(); return m; };
  const camera = new PerspectiveCamera(); let sort!: (a: unknown, b: unknown) => number;
  const gl = { info: { render: { frame: 1 } }, setOpaqueSort: (f: typeof sort) => { sort = f; } } as unknown as WebGLRenderer;
  const list = [box('far cup', 0.2, 0, -8), box('wall', 9, 0, -3), box('near cup', 0.2, 0, -1), box('chair', 1, 0, -4), box('far wall', 9, 0, -20)].map((object, id) => ({ object, material: object.material, id, z: 0, groupOrder: 0, renderOrder: 0 }));
  const names = () => [...list].sort(sort).map((q) => q.object.name);
  it('near things first, walls last, whatever point the shapes are measured from', () => { drawNearFirst(gl, camera); expect(names()).toEqual(['near cup', 'chair', 'far cup', 'wall', 'far wall']); });
  it('follows the camera from frame to frame', () => { camera.position.set(0, 0, -9); gl.info.render.frame = 2; expect(names()).toEqual(['far cup', 'chair', 'near cup', 'wall', 'far wall']); });
  it('an order set by hand comes first', () => { list[4].renderOrder = -1; expect(names()[0]).toBe('far wall'); list[4].renderOrder = 0; });
});

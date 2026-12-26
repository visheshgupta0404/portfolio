import { describe, expect, it } from 'vitest';
import { slugOf } from '../src/editor/slug';
import { validate } from '../worker/validate';

describe('the short name made from a title', () => {
  it('is always one the server takes', () => {
    for (const name of ['smart-attendance-management-system-using-face-recognition', 'FixOnce', '--Hello, World!--', 'a'.repeat(39) + ' b', 'My  App 2.0']) {
      const slug = slugOf(name, 'project'); expect(slug).toMatch(/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/); expect(validate('projects', { title: 'x', slug }, true)).toHaveProperty('data');
    }
  });
  it('falls back when nothing is left', () => { expect(slugOf('नमस्ते', 'project')).toBe('project'); });
});

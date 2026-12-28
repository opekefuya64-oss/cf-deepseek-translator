import { it, expect } from 'vitest';
import { db } from '../fixtures/gm.mjs';
import { mapPixels } from '../../src/themes/liquid-glass/displacement';
import { dimensions } from '../../src/themes/liquid-glass/imageProcessor';
import { defaults, profile } from '../../src/themes/liquid-glass/config';
it('neutral core, inward normals, symmetry and full alpha', () => {
  const data = new Uint8ClampedArray(40 * 32 * 4);
  mapPixels(40, 32, 12, data);
  function at(x, y) {
    const i = 4 * (40 * y + x);
    return Array.from(data.slice(i, i + 4));
  }
  expect(at(20, 16)).toEqual([128, 128, 0, 255]);
  expect(at(0, 16)[0]).toBeGreaterThan(128);
  expect(at(0, 16)[0] + at(39, 16)[0]).toBe(256);
  expect(at(20, 0)[1] + at(20, 31)[1]).toBe(256);
  expect(at(0, 0)[0]).toBe(at(0, 0)[1]);
});
it('validates separate old photo records without rewriting them', () => {
  const raw = {
    paper: 'local',
    photo: 'javascript:void(0)',
    zoom: 210,
    blur: -5,
    light: NaN,
    pos: 'invalid',
    solid: '#ffeedd',
    guard: false,
  };
  db.set('cfds.glass.light.v1', raw);
  expect(profile(false)).toMatchObject({
    paper: 'Mist',
    photo: '',
    zoom: 200,
    blur: 0,
    light: 100,
    pos: '50% 50%',
    solid: '#ffeedd',
    guard: false,
  });
  expect(profile(true).paper).toBe('Midnight');
  expect(db.get('cfds.glass.light.v1')).toEqual(raw);
});
it('checks dimensions before allocating a bitmap', () => {
  const data = new Uint8Array(30);
  data.set([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 16, 0, 0, 0, 2, 0]);
  expect(dimensions(data, 'image/png')).toEqual([4096, 512]);
  expect(dimensions(data, 'image/webp')).toEqual([0, 0]);
});
it('presets preserve accessibility options', () => {
  expect(defaults(true, 'lite')).toMatchObject({ lens: false, shine: false, still: true, blur: 0 });
  expect(defaults(false, 'focus').lens).toBe(false);
});

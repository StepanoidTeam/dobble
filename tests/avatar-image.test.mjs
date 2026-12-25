import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AVATAR_IMAGE_MAX_LENGTH,
  MAX_ZOOM,
  clampCrop,
  getCropRect,
  isAvatarImage,
  zoomCrop,
} from '../helpers/avatar-image.js';

const SIZES = [
  { width: 100, height: 100 },
  { width: 4000, height: 3000 },
  { width: 30, height: 900 },
];
const EPS = 1e-9;

test('the picture always covers the whole window', () => {
  for (const size of SIZES) {
    for (const zoom of [0.1, 1, 2.5, 99]) {
      for (const x of [-50, 0, 50]) {
        for (const y of [-50, 0, 50]) {
          const rect = getCropRect(size, clampCrop(size, { zoom, x, y }));
          assert.ok(rect.left <= EPS && rect.top <= EPS);
          assert.ok(rect.left + rect.width >= 1 - EPS);
          assert.ok(rect.top + rect.height >= 1 - EPS);
        }
      }
    }
  }
});

test('zoom keeps the point under the finger and stays within limits', () => {
  const size = SIZES[1];
  const crop = { zoom: 2, x: 0.1, y: -0.1 };
  const point = { x: 0.6, y: 0.4 };
  const share = (rect) => [(point.x - rect.left) / rect.width, (point.y - rect.top) / rect.height];
  const before = share(getCropRect(size, crop));
  const after = share(getCropRect(size, zoomCrop(size, crop, 3, point)));
  before.forEach((value, i) => assert.ok(Math.abs(value - after[i]) < EPS));
  assert.equal(zoomCrop(size, crop, 100).zoom, MAX_ZOOM);
  assert.equal(zoomCrop(size, crop, 0).zoom, 1);
});

test('only small JPEG data URLs get into the page', () => {
  assert.ok(isAvatarImage('data:image/jpeg;base64,/9j/4AAQ+z=='));
  for (const bad of [
    null,
    undefined,
    {},
    '😎',
    'https://example.com/a.jpg',
    'data:image/svg+xml;base64,PHN2Zz4=',
    'data:image/jpeg;base64,AAAA" onerror="alert(1)',
    `data:image/jpeg;base64,${'A'.repeat(AVATAR_IMAGE_MAX_LENGTH)}`,
  ]) {
    assert.equal(isAvatarImage(bad), false);
  }
});

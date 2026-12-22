import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { avatar, parts, examples } from '../avatar-emoji.js';

test('avatar preset and individual layers reference existing game art', () => {
  const states = examples.map(([, state]) => state);
  for (const [key, [, options]] of Object.entries(parts)) {
    states.push(...options.map((_, value) => ({ ...examples[0][1], [key]: value })));
  }
  const ids = new Set();
  for (const state of states) {
    const svg = avatar(state);
    assert.match(svg, /viewBox="0 0 200 200"/);
    assert.match(svg, /width="512" height="512"/);
    assert.doesNotMatch(svg, /undefined|null|NaN/);
    const localIds = new Set(Array.from(svg.matchAll(/id="([^"]+)"/g), ([, id]) => id));
    for (const id of localIds) {
      assert.ok(!ids.has(id), 'gradient IDs cannot collide between thumbnails');
      ids.add(id);
    }
    for (const [, url] of svg.matchAll(/href="([^"]+)"/g)) {
      assert.ok(existsSync(new URL(decodeURIComponent(url), new URL('../', import.meta.url))), url);
    }
    for (const [, id] of svg.matchAll(/url\(#([^)]*)\)/g)) {
      assert.ok(localIds.has(id), 'missing paint server: ' + id);
    }
  }
});

test('transparent background remains available for PNG export', () => {
  const svg = avatar({ ...examples[0][1], bg: 7 });
  assert.doesNotMatch(svg, /id="[^"]*-bg"/);
  assert.doesNotMatch(svg, /cx="100" cy="100" r="100"/);
});

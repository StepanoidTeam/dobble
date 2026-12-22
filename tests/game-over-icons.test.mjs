import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const result = html.split('id="$screenGameOver"')[1].split('<!-- Multiplayer Results Screen -->')[0];

test('all four game-over statistics use existing decorative PNG icons', () => {
  const images = [...result.matchAll(/<img class="stat-icon" src="([^\"]+)" alt="" aria-hidden="true"/g)];
  assert.equal(images.length, 4);
  assert.deepEqual(images.map(m => m[1].split('/').at(-1).split('?')[0]), ['⭐.png', '⏱️.png', '🏆.png', '🔥.png']);
  for (const [, path] of images) {
    const bytes = readFileSync(new URL('../' + path, import.meta.url));
    assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  }
});

import { getEmojiImageUrl } from '../emojis/emoji-images.js';

test('redrawn trophy and flame use the same versioned assets on cards and stats', () => {
  for (const symbol of ['🏆', '🔥']) {
    const path = getEmojiImageUrl(symbol, 'classicSet');
    assert.equal(path, getEmojiImageUrl(symbol, 'claudeSet'));
    assert.equal(decodeURIComponent(path), `./images/emojis/classic/${symbol}.png?v=stats3`);
    assert.ok(result.includes(`src="${decodeURIComponent(path)}"`));
  }
});

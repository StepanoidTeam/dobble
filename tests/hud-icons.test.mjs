import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getSupportedLangs } from '../helpers/i18n.js';
import { getEmojiImageUrl } from '../emojis/emoji-images.js';
import { renderEmojiHtml } from '../helpers/ui-utils.js';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const lab = readFileSync(new URL('../debuffs-test.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../abilities.css', import.meta.url), 'utf8');

function isPng(path) {
  const url = new URL('../' + decodeURIComponent(path), import.meta.url);
  assert.equal(readFileSync(url).subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
}

test('game and tutorial HUD use eight decorative PNGs', () => {
  const icons = [...html.matchAll(/<img class="hud-icon[^\"]*" src="([^\"]+)" alt="" aria-hidden="true"/g)];
  assert.equal(icons.length, 8);
  assert.ok(icons.some(m => m[1].includes('🃏.png')));
  for (const [, path] of icons) isPng(path);
  assert.doesNotMatch(html, /<span class="hud-icon"/);
});

test('shield, mirror and tornado resolve to PNGs in ability renderers', () => {
  for (const symbol of ['🌪️', '🛡️', '🪞']) {
    const path = getEmojiImageUrl(symbol, 'classicSet');
    assert.match(path, /\?v=hud3$/);
    isPng(path);
    assert.ok(renderEmojiHtml(symbol, 'classicSet').includes(`src="${path}"`));
    if (symbol !== '🌪️') {
      assert.ok(lab.includes(`data-icon="${symbol}"`));
      assert.ok(css.includes(decodeURIComponent(path)));
    }
  }
});

test('language options use self-recognizable short labels without flags', () => {
  assert.deepEqual(getSupportedLangs().map(x => [x.key, x.label, x.name]), [
    ['uk', 'УКР', 'Українська'], ['ru', 'РУС', 'Русский'], ['en', 'ENG', 'English'],
  ]);
});


test('tutorial points with the mascot PNG, and the classic hand uses matching art', () => {
  const guide = html.match(/<img id="\$tutorialHand" class="tutorial-hand" src="([^"]+)" alt="" aria-hidden="true" draggable="false"/);
  assert.ok(guide, 'the guide is a decorative PNG, not a system emoji');
  isPng(guide[1]);
  assert.doesNotMatch(html, /👆/);
  const palm = getEmojiImageUrl('✋', 'classicSet');
  assert.match(palm, /\?v=mascot1$/);
  isPng(palm);
  const tutorialCss = readFileSync(new URL('../tutorial.css', import.meta.url), 'utf8');
  assert.match(tutorialCss, /\.tutorial-guide\s*\{[^}]*pointer-events:\s*none/);
  assert.match(tutorialCss, /\.tutorial-hand\s*\{[^}]*translate:\s*-62% -5%/);
});

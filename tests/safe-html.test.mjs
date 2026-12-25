import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml, toSafeNumber } from '../helpers/safe-html.js';
import { renderAvatarHtml } from '../helpers/ui-utils.js';

const ATTACK = `"><img src=x onerror='alert(1)'>`;

test('text of other players cannot become markup', () => {
  assert.equal(escapeHtml(`<b title="a" id='b'>&`), '&lt;b title=&quot;a&quot; id=&#39;b&#39;&gt;&amp;');
  assert.equal(escapeHtml('Вова 😎'), 'Вова 😎');
  assert.equal(escapeHtml(null), '');
  assert.equal(escapeHtml({ toString: () => '<i>' }), '&lt;i&gt;');
});

test('a score is always a number', () => {
  assert.equal(toSafeNumber(12), 12);
  for (const bad of [ATTACK, undefined, null, NaN, Infinity, {}]) assert.equal(toSafeNumber(bad), 0);
});

test('an avatar cannot carry code', () => {
  for (const useImages of [true, false]) {
    const html = renderAvatarHtml(ATTACK, useImages, ATTACK);
    assert.equal(html.match(/</g).length, useImages ? 1 : 2, html);
    assert.doesNotMatch(html, /onerror='/);
  }
  assert.match(renderAvatarHtml('😎', true), /<img class="avatar-img" src="\.\/images/);
});

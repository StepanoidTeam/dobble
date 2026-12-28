import test from 'node:test';
import assert from 'node:assert/strict';
import { listenTaps } from '../helpers/taps.js';

function setup() {
  const on = {};
  const listen = (type, callback) => (on[type] = callback);
  globalThis.window = { addEventListener: listen };
  listenTaps({ addEventListener: listen });
  const $symbol = { isConnected: true, clicks: 0, click() { this.clicks++; } };
  const target = { closest: () => $symbol };
  const down = (pointerId, x) => on.pointerdown({ pointerId, clientX: x, clientY: 0, button: 0, target });
  const up = (pointerId, x) => on.pointerup({ pointerId, clientX: x, clientY: 0 });
  return { on, $symbol, target, down, up };
}

test('a tap counts when the finger slides a little, a swipe does not', () => {
  const { $symbol, down, up } = setup();
  down(1, 0);
  up(1, 20);
  assert.equal($symbol.clicks, 1);
  down(1, 0);
  up(1, 80);
  assert.equal($symbol.clicks, 1);
});

test('two fingers at once are two taps', () => {
  const { $symbol, down, up } = setup();
  down(1, 0);
  down(2, 100);
  up(2, 100);
  up(1, 0);
  assert.equal($symbol.clicks, 2);
});

test('a symbol of a card that has gone is not tapped', () => {
  const { $symbol, down, up } = setup();
  down(1, 0);
  $symbol.isConnected = false;
  up(1, 0);
  assert.equal($symbol.clicks, 0);
});

test('the click of the browser is not the second tap, the keyboard still works', () => {
  const { on, target } = setup();
  let stopped = 0;
  const click = (event) => on.click({ target, stopPropagation: () => stopped++, ...event });
  click({ isTrusted: true, detail: 1 });
  assert.equal(stopped, 1);
  click({ isTrusted: true, detail: 0 });
  click({ isTrusted: false, detail: 0 });
  assert.equal(stopped, 1);
});

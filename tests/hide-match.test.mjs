import test from 'node:test';
import assert from 'node:assert/strict';
import { trackMatch } from '../abilities/effect-utils.js';

const createCard = (symbols) => ({
  symbols,
  querySelectorAll() {
    return this.symbols.map((symbol) => ({ dataset: { symbol } }));
  },
});

test('a debuff follows the match when the top card changes', () => {
  const $circle = createCard(['a', 'b', 'c']);
  const $top = { $circle: createCard(['x', 'b']), contains: () => false };
  const $mine = { contains: ($el) => $el === $circle };
  $circle.closest = () => ({ querySelectorAll: () => [$top, $mine] });

  const calls = [];
  const cancelled = [];
  const state = { elapsed: 1000 };
  const stop = trackMatch($circle, state, (matchIndex) => {
    const animation = { matchIndex, cancel: () => cancelled.push(matchIndex) };
    calls.push(animation);
    return [animation];
  });
  assert.equal(calls[0].matchIndex, 1);

  $top.$circle = createCard(['c', 'y']);
  state.retarget();
  assert.deepEqual(cancelled, [1]);
  assert.equal(calls[1].matchIndex, 2);
  assert.ok(calls[1].currentTime >= 1000, 'goes on from the same moment');

  stop();
  assert.deepEqual(cancelled, [1, 2]);
  assert.equal(state.retarget, null);
});

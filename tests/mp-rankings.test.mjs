import test from 'node:test';
import assert from 'node:assert/strict';
import { rankPlayers } from '../helpers/mp-rankings.js';

test('tied players share medals and subsequent places skip occupied ranks', () => {
  const results = rankPlayers({
    third: { cardsWon: 5 }, first: { cardsWon: 8 },
    second: { cardsWon: 8 }, fourth: { cardsWon: 5 }, last: { cardsWon: 2 },
  });
  assert.deepEqual(results.map(x => x.place), [1, 1, 3, 3, 5]);
  assert.deepEqual(new Set(results.filter(x => x.place === 1).map(x => x.uid)), new Set(['first','second']));
  assert.deepEqual(rankPlayers({ a: { cardsWon: 0 }, b: {} }).map(x => x.place), [1,1]);
  assert.deepEqual(rankPlayers({}), []);
});

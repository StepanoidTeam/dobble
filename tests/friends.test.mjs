import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { getMatchResults } from '../helpers/match-results.js';
import { timeAgo } from '../helpers/time-ago.js';

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');

test('match results count wins and losses against every rival', () => {
  const players = { a: { cardsWon: 5 }, b: { cardsWon: 7 }, c: { cardsWon: 2 } };
  assert.deepEqual(getMatchResults(players, 'a'), {
    isWinner: false,
    rivals: [
      { uid: 'b', isBeaten: false, isAhead: true },
      { uid: 'c', isBeaten: true, isAhead: false },
    ],
  });
  assert.equal(getMatchResults(players, 'b').isWinner, true);
});

test('a tie is nobody\'s win', () => {
  const { isWinner, rivals } = getMatchResults({ a: { cardsWon: 5 }, b: { cardsWon: 5 } }, 'a');
  assert.equal(isWinner, false);
  assert.deepEqual(rivals, [{ uid: 'b', isBeaten: false, isAhead: false }]);
});

test('the last visit is told in the language of the game', () => {
  const now = 10 * 24 * 60 * 60_000;
  assert.equal(timeAgo(now - 5 * 60_000, 'ru', now), '5 минут назад');
  assert.equal(timeAgo(now - 2 * 60 * 60_000, 'en', now), '2 hours ago');
  assert.equal(timeAgo(now - 3 * 24 * 60 * 60_000, 'uk', now), '3 дні тому');
  assert.equal(timeAgo(now + 5000, 'en', now), '1 minute ago', 'the clock of the phone is behind');
});

test('texts of the friends exist in every language', () => {
  const used = new Set(
    [...(read('../friends-ui.js') + read('../index.html')).matchAll(/['"]((?:friends|btn)\.[\w.]+)['"]/g)]
      .map(([, key]) => key),
  );
  for (const lang of ['ru', 'uk', 'en']) {
    const texts = JSON.parse(read(`../i18n/${lang}.json`));
    for (const key of used) assert.ok(texts[key], `${lang}: ${key}`);
  }
});

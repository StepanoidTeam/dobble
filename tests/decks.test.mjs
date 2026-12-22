import test from 'node:test';
import assert from 'node:assert/strict';
import { EMOJI_SETS } from '../settings.js';
import { getEmojiImageUrl } from '../emojis/emoji-images.js';
import { buildDeck } from '../helpers/deck.js';
import { getValidOrders } from '../helpers/dobble-math.js';

for (const { key, symbols } of EMOJI_SETS) {
  test(key + ' has exactly one match per pair at each supported size', () => {
    assert.equal(new Set(symbols).size, symbols.length);
    for (const { symbolsPerCard: size, totalCards } of getValidOrders(symbols.length)) {
      const { deck, stats } = buildDeck(symbols, size);
      assert.equal(deck.length, totalCards);
      assert.equal(stats.totalSymbolsUsed, new Set(deck.flat()).size);
      assert.equal(stats.unusedSymbols, symbols.length - stats.totalSymbolsUsed);
      for (const [i, card] of deck.entries()) {
        assert.equal(card.length, size);
        assert.equal(new Set(card).size, size);
        assert.ok(card.every((symbol) => symbols.includes(symbol)));
        for (const other of deck.slice(i + 1)) {
          assert.equal(card.filter((symbol) => other.includes(symbol)).length, 1,
            key + ' at ' + size + ' symbols per card');
        }
      }
    }
  });
}

test('themed decks use system emoji while Classic keeps its PNGs', () => {
  for (const key of ['animalsSet', 'plantsSet', 'transportSet']) {
    const { symbols } = EMOJI_SETS.find((set) => set.key === key);
    assert.equal(symbols.length, 57);
    assert.ok(symbols.every((symbol) => getEmojiImageUrl(symbol, key) === null));
    assert.equal(buildDeck(symbols).deck.length, 57);
  }
  assert.match(getEmojiImageUrl('🍏', 'classicSet'), /\/classic\//);
});

import test from 'node:test';
import { existsSync, readdirSync } from 'node:fs';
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

test('themed decks map every symbol to a custom PNG and retain native fallback', () => {
  for (const key of ['animalsSet', 'plantsSet', 'transportSet']) {
    const { symbols } = EMOJI_SETS.find((set) => set.key === key);
    assert.equal(symbols.length, 57);
    const available = symbols.map(symbol => getEmojiImageUrl(symbol, key)).filter(Boolean);
    assert.equal(available.length, symbols.length);
    const folder = key.replace(/Set$/, '');
    const directory = new URL('../images/emojis/' + folder, import.meta.url);
    if (existsSync(directory)) for (const file of readdirSync(directory).filter(x => x.endsWith('.png'))) {
      const symbol = file.slice(0, -4);
      assert.ok(symbols.includes(symbol), file + ' belongs to ' + key);
      assert.equal(getEmojiImageUrl(symbol, key), './images/emojis/' + folder + '/' + encodeURIComponent(symbol) + '.png');
    }
    for (const url of available) {
      assert.match(url, new RegExp('/' + folder + '/'));
      assert.ok(existsSync(new URL('.' + decodeURIComponent(url), import.meta.url)), url);
    }
    assert.equal(buildDeck(symbols).deck.length, 57);
  }
  assert.match(getEmojiImageUrl('🍏', 'classicSet'), /\/classic\//);
  assert.match(getEmojiImageUrl('🌻', 'plantsSet'), /\/plants\//);
  const plants = EMOJI_SETS.find(set => set.key === 'plantsSet');
  assert.ok(plants.symbols.every(symbol => getEmojiImageUrl(symbol, 'plantsSet')?.includes('/plants/')));
  assert.equal(getEmojiImageUrl('not an emoji', 'animalsSet'), null);
});

test('classic and Claude each have 57 existing custom PNGs', () => {
  for (const key of ['classicSet', 'claudeSet']) {
    const { symbols } = EMOJI_SETS.find(set => set.key === key);
    assert.equal(symbols.length, 57);
    const urls = symbols.map(symbol => getEmojiImageUrl(symbol, key));
    assert.equal(new Set(urls).size, 57);
    for (const url of urls) {
      assert.ok(url, key + ' has a PNG URL for every symbol');
      assert.ok(existsSync(new URL('.' + decodeURIComponent(url), import.meta.url)), url);
    }
  }
  assert.match(getEmojiImageUrl('🌻', 'claudeSet'), /\/plants\//);
  assert.match(getEmojiImageUrl('🦋', 'claudeSet'), /\/insects\//);
  assert.match(getEmojiImageUrl('🦊', 'claudeSet'), /\/animals\//);
  assert.match(getEmojiImageUrl('🐙', 'claudeSet'), /\/classic\//);
});

test('the classic smiley and igloo keep their own drawings', () => {
  const name = (emoji, key) => decodeURIComponent(getEmojiImageUrl(emoji, key));
  assert.match(name('😎', 'classicSet'), /🕶️\.png/);
  assert.match(name('😎', 'claudeSet'), /😎\.png/);
  assert.match(name('🛖', 'classicSet'), /🏠\.png/);
  // Old avatars
  assert.match(name('🕶️', 'classicSet'), /🕶️\.png/);
  assert.match(name('🏠', 'classicSet'), /🏠\.png/);
});

test('insects deck contains 21 distinct custom images and supports five symbols per card', () => {
  const { symbols } = EMOJI_SETS.find(set => set.key === 'insectsSet');
  assert.equal(symbols.length, 21);
  assert.equal(new Set(symbols).size, 21);
  for (const symbol of symbols) {
    const url = getEmojiImageUrl(symbol, 'insectsSet');
    assert.match(url, /\/insects\//);
    assert.ok(existsSync(new URL('.' + decodeURIComponent(url), import.meta.url)), url);
  }
  const { deck, stats } = buildDeck(symbols, 5);
  assert.equal(deck.length, 21);
  assert.equal(stats.totalSymbolsUsed, 21);
  assert.equal(stats.unusedSymbols, 0);
  assert.equal(stats.symbolsPerCard, 5);
});

test('every deck has six symbols for the help card', () => {
  for (const { key, symbols, helpSymbols } of EMOJI_SETS) {
    assert.equal(new Set(helpSymbols).size, 6, key);
    assert.ok(helpSymbols.every((symbol) => symbols.includes(symbol)), key);
  }
});

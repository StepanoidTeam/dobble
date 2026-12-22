import test from 'node:test';
import assert from 'node:assert/strict';

const pending = [];
globalThis.Image = class {
  set src(url) {
    this.url = url;
    pending.push(this);
  }
};
const element = () => ({ hidden: true, textContent: '', style: { setProperty() {} } });
globalThis.$deckLoading = element();
globalThis.$deckLoadingText = element();
const { preloadDeck } = await import('../helpers/deck-preloader.js');
const { EMOJI_SETS } = await import('../settings.js');

const getSet = (key) => EMOJI_SETS.find((set) => set.key === key);
const flush = () => new Promise((resolve) => setImmediate(resolve));
async function loadAll(event = 'onload') {
  const urls = [];
  while (pending.length) {
    const $img = pending.shift();
    urls.push($img.url);
    $img[event]();
    await flush();
  }
  return urls;
}

test('a new deck replaces the one that is still loading', async () => {
  preloadDeck(getSet('animalsSet'));
  const started = pending.length;
  assert.ok(started > 0 && started < 57);
  const done = preloadDeck(getSet('plantsSet'));
  const urls = await loadAll();
  await done;
  assert.equal(urls.filter((url) => url.includes('/animals/')).length, started);
  assert.equal(urls.filter((url) => url.includes('/plants/')).length, 57);
  assert.equal($deckLoading.hidden, true);
});

test('only the missing pictures are requested, failed ones are tried again', async () => {
  const first = preloadDeck(getSet('transportSet'));
  await loadAll('onerror');
  await first;
  const second = preloadDeck(getSet('transportSet'));
  assert.equal((await loadAll()).length, 57);
  await second;
  preloadDeck(getSet('plantsSet'));
  assert.equal(pending.length, 0);
});

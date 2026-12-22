// ===== Deck Preloader =====
// Loads the pictures of a deck in the background, so that they are ready
// before the match. Never blocks anything: a card shows the native emoji
// until its picture has come, see positionEmojis.

import { getEmojiImageUrl } from '../emojis/emoji-images.js';
import { t } from './i18n.js';

const PARALLEL = 8;
const SHOW_DELAY_MS = 400; // a cached deck loads at once, no need to blink

const loaded = new Set();
let current = null;

function loadImage(url) {
  return new Promise((resolve) => {
    const $img = new Image();
    // The pictures of the cards on the screen go first
    $img.fetchPriority = 'low';
    $img.onload = () => {
      loaded.add(url);
      resolve($img);
    };
    // Will be requested again with the next deck or card
    $img.onerror = () => resolve(null);
    $img.src = url;
  });
}

function showProgress({ done, total, startedAt }) {
  $deckLoading.hidden = done === total || Date.now() - startedAt < SHOW_DELAY_MS;
  $deckLoading.style.setProperty('--progress', `${(done * 100) / total}%`);
  $deckLoadingText.textContent = `${t('deck.loading')} ${Math.floor((done * 100) / total)}%`;
}

// extra: more picture urls to load after the deck
export async function preloadDeck({ key, symbols }, extra = []) {
  const id = [key, ...extra].join();
  if (current?.id === id) return;

  const urls = [...symbols.map((symbol) => getEmojiImageUrl(symbol, key)), ...extra]
    .filter((url) => url && !loaded.has(url));
  // The previous deck stops here: the new one is needed sooner
  const task = { id, done: 0, total: urls.length, startedAt: Date.now(), images: [] };
  current = task;
  if (!urls.length) {
    $deckLoading.hidden = true;
    return;
  }

  showProgress(task);
  const showTimer = setTimeout(() => {
    if (current === task) showProgress(task);
  }, SHOW_DELAY_MS);

  const queue = [...urls];
  const work = async () => {
    while (queue.length && current === task) {
      // The task keeps the images, so the browser does not drop them
      task.images.push(await loadImage(queue.shift()));
      task.done++;
      if (current === task) showProgress(task);
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, work));
  clearTimeout(showTimer);
  // Something has failed: let the next call try again
  if (current === task && task.images.includes(null)) task.id = null;
}

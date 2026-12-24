// ===== Emoji Test Page =====
// All the pictures of a deck together. A tap shows one of them close up.

import { EMOJI_SETS } from './settings.js';
import { initI18n, t } from './helpers/i18n.js';
import { getEmojiImageUrl } from './emojis/emoji-images.js';

let currentSet = EMOJI_SETS[0];
let currentIndex = 0;

function populateSets() {
  EMOJI_SETS.forEach((set) => {
    const $option = document.createElement('option');
    $option.value = set.key;
    $option.textContent = `${set.symbols[0]} ${t(`emojiSet.${set.key}`)}`;
    $setSelect.append($option);
  });
}

function renderDeck() {
  $count.textContent = currentSet.symbols.length;
  $grid.replaceChildren(
    ...currentSet.symbols.map((emoji, index) => {
      const $item = document.createElement('button');
      $item.className = 'emoji-tile';

      const $img = document.createElement('img');
      $img.src = getEmojiImageUrl(emoji, currentSet.key);
      $img.alt = emoji;
      $img.draggable = false;
      $img.addEventListener('error', () => $item.classList.add('no-image'));

      const $native = document.createElement('span');
      $native.className = 'emoji-native';
      $native.setAttribute('aria-hidden', 'true');
      $native.textContent = emoji;

      $item.append($img, $native);
      $item.addEventListener('click', () => showEmoji(index));
      return $item;
    }),
  );
}

function showEmoji(index) {
  const { symbols, key } = currentSet;
  currentIndex = (index + symbols.length) % symbols.length;
  const emoji = symbols[currentIndex];
  $viewerImage.src = getEmojiImageUrl(emoji, key);
  $viewerImage.alt = emoji;
  $viewerNative.textContent = emoji;
  $viewer.hidden = false;
}

function closeViewer() {
  $viewer.hidden = true;
}

function bindEvents() {
  $setSelect.addEventListener('change', () => {
    currentSet = EMOJI_SETS.find(({ key }) => key === $setSelect.value);
    renderDeck();
  });
  $btnPrev.addEventListener('click', () => showEmoji(currentIndex - 1));
  $btnNext.addEventListener('click', () => showEmoji(currentIndex + 1));
  $btnClose.addEventListener('click', closeViewer);
  $viewer.addEventListener('click', (e) => {
    if (e.target === $viewer) closeViewer();
  });
  document.addEventListener('keydown', (e) => {
    if ($viewer.hidden) return;
    if (e.key === 'ArrowLeft') showEmoji(currentIndex - 1);
    if (e.key === 'ArrowRight') showEmoji(currentIndex + 1);
    if (e.key === 'Escape') closeViewer();
  });
}

await initI18n();
populateSets();
renderDeck();
bindEvents();

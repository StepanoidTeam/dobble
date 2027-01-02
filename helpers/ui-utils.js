import { layoutCard } from './card-layout.js';
import { SeededRandom, cardToSeed } from './seeded-random.js';
import { DEFAULT_ICON_ROTATION_DEGREES } from '../settings.js';
import { getEmojiImageUrl } from '../emojis/emoji-images.js';
import { isAvatarImage } from './avatar-image.js';
import { escapeHtml } from './safe-html.js';

// ===== Avatar Rendering =====
// Local campaign portraits are transparent PNGs. Player uploads stay JPEG-only.
const BOSS_PORTRAIT = /^\.\/images\/campaign\/bosses\/[a-z-]+\.png\?v=[a-z0-9]+$/;

export function renderAvatarHtml(emoji, useCustomImages = false, image = null) {
  if (typeof image === 'string' && BOSS_PORTRAIT.test(image)) {
    return `<img class="avatar-img" src="${escapeHtml(image)}" alt="" draggable="false">`;
  }
  if (isAvatarImage(image)) {
    return `<img class="avatar-img avatar-img--photo" src="${image}" alt="" draggable="false">`;
  }
  if (useCustomImages && emoji) {
    const url = getEmojiImageUrl(emoji, 'classicSet');
    if (url) return `<img class="avatar-img" src="${escapeHtml(url)}" alt="${escapeHtml(emoji)}">`;
  }
  return `<span class="avatar-emoji">${escapeHtml(emoji || '👤')}</span>`;
}

// ===== Generic Emoji → HTML =====
// Returns an <img> with PNG fallback to native text.
// Parent element should set font-size; img uses 1em × 1em.
const FALLBACK_DELAY_MS = 250;

export function renderEmojiHtml(emoji, setKey, className = '') {
  const cls = className ? ` class="${className}"` : '';
  const url = getEmojiImageUrl(emoji, setKey);
  if (!url) return `<span${cls}>${emoji}</span>`;
  return `<span${cls}><img src="${url}" alt="${emoji}" draggable="false" onerror="this.parentElement.textContent='${emoji}'"></span>`;
}

export function roundUiNumber(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function setCardRingSegments(cardRingEl, config = {}) {
  if (!cardRingEl) return;

  const { strokeWidth, firstLength, firstStart, secondLength, secondStart } =
    config;

  if (typeof strokeWidth === 'number') {
    cardRingEl.style.setProperty(
      '--ring-stroke-width',
      `${roundUiNumber(strokeWidth)}`,
    );
  }
  if (typeof firstLength === 'number') {
    cardRingEl.style.setProperty(
      '--ring-segment-a-length',
      `${roundUiNumber(firstLength)}`,
    );
  }
  if (typeof firstStart === 'number') {
    cardRingEl.style.setProperty(
      '--ring-segment-a-start',
      `${roundUiNumber(firstStart)}`,
    );
  }
  if (typeof secondLength === 'number') {
    cardRingEl.style.setProperty(
      '--ring-segment-b-length',
      `${roundUiNumber(secondLength)}`,
    );
  }
  if (typeof secondStart === 'number') {
    cardRingEl.style.setProperty(
      '--ring-segment-b-start',
      `${roundUiNumber(secondStart)}`,
    );
  }
}

export function updateRingProgress(ringElements, remaining) {
  const clampedRemaining = Math.max(0, Math.min(1, remaining));
  const segmentLength = clampedRemaining * 50;
  const config = {
    firstStart: 0,
    secondStart: 50,
    firstLength: segmentLength,
    secondLength: segmentLength,
  };

  // todo(vmyshko): this is performance heavy for chrome devtools
  return; //debug
  if (Array.isArray(ringElements)) {
    ringElements.forEach((ringEl) => setCardRingSegments(ringEl, config));
  } else if (ringElements) {
    setCardRingSegments(ringElements, config);
  }
}

// ===== Position emojis in a circle layout =====

const CARD_TURN_SEED = 0x5bd1e995;
const SIZE_SEED = 0x2f6e2b1;

// A slow picture must not leave a hole on the card
function showFallbackWhileLoading($el, $img, symbol) {
  const $fallback = document.createElement('span');
  const timer = setTimeout(() => {
    $fallback.textContent = symbol;
    $img.style.display = 'none';
    $el.prepend($fallback);
  }, FALLBACK_DELAY_MS);
  $img.addEventListener('load', () => {
    clearTimeout(timer);
    $fallback.remove();
    $img.style.display = '';
  });
  $img.addEventListener('error', () => clearTimeout(timer));
}

export function positionEmojis(
  card,
  containerEl,
  isClickable,
  onSymbolClick,
  layoutOptions = {},
) {
  containerEl.innerHTML = '';

  const seed = layoutOptions.seed ?? cardToSeed(card);
  const rng = new SeededRandom(seed);

  const shuffledCard = rng.shuffle(card);
  const count = shuffledCard.length;
  const rotationRangeDegrees =
    typeof layoutOptions.rotationRangeDegrees === 'number'
      ? layoutOptions.rotationRangeDegrees
      : DEFAULT_ICON_ROTATION_DEGREES;
  const rotateByPosition = layoutOptions.rotateByPosition === true;
  const useCustomEmojiImages = layoutOptions.useCustomEmojiImages !== false;
  const emojiSetKey = layoutOptions.emojiSetKey;

  // Separate randoms, so that one option does not change the others
  const turnRandom = new SeededRandom(seed ^ CARD_TURN_SEED).random();
  const turn = layoutOptions.rotateCard ? turnRandom - 0.5 : 0;
  const sizes = new SeededRandom(seed ^ SIZE_SEED);
  const places = layoutCard(count, () => sizes.random(), turn);

  shuffledCard.forEach((symbol, i) => {
    const $el = document.createElement('div');
    $el.classList.add('emoji-item');
    $el.dataset.symbol = symbol;

    const imageUrl = useCustomEmojiImages
      ? getEmojiImageUrl(symbol, emojiSetKey)
      : null;
    if (imageUrl) {
      const $img = document.createElement('img');
      $img.src = imageUrl;
      $img.alt = symbol;
      $img.draggable = false;
      $img.onerror = () => {
        $el.textContent = symbol;
      };
      $el.appendChild($img);
      if (!$img.complete) showFallbackWhileLoading($el, $img, symbol);
    } else {
      $el.textContent = symbol;
    }

    const { x, y, angleDeg, scale } = places[i];
    $el.style.left = `${roundUiNumber(x)}%`;
    $el.style.top = `${roundUiNumber(y)}%`;

    const jitter = (rng.random() - 0.5) * rotationRangeDegrees;
    const rotation = (rotateByPosition ? angleDeg : 0) + jitter;
    $el.style.scale = `${roundUiNumber(scale)}`;
    $el.style.setProperty('--scale', roundUiNumber(scale)); // for the animations
    $el.style.rotate = `${roundUiNumber(rotation)}deg`;

    if (isClickable && onSymbolClick) {
      $el.addEventListener('click', (e) => {
        e.preventDefault();
        onSymbolClick(symbol, $el);
      });
    }

    containerEl.appendChild($el);
  });
}

// ===== Chest Burst =====
// Small things that jump out of the chest and fall down: many at once when it
// opens, then one by one until it is stopped.

import { Random } from '../helpers/seeded-random.js';
import { renderEmojiHtml } from '../helpers/ui-utils.js';

const COUNT = 44;
const STREAM_GAP_MS = 95;
const SAMPLES = 16; // points of the path
const SIZE_MIN_PX = 14;
const SIZE_MAX_PX = 26;
const TREASURE = ['🪙', '🪙', '🪙', '💎', '🟣'];

// The sheet of helpers/confetti.js
const SPRITE_COLS = 7;
const SPRITE_ROWS = 4;

function createConfetti() {
  const $piece = document.createElement('span');
  const col = Random.fromRange(0, SPRITE_COLS - 1);
  const row = Random.fromRange(0, SPRITE_ROWS - 1);
  $piece.style.background = `url(./images/confetti.png) ${(col / (SPRITE_COLS - 1)) * 100}% ${(row / (SPRITE_ROWS - 1)) * 100}% / ${SPRITE_COLS * 100}% ${SPRITE_ROWS * 100}%`;
  return $piece;
}

function createSymbol(icon) {
  const $piece = document.createElement('span');
  $piece.innerHTML = renderEmojiHtml(icon, 'classicSet');
  return $piece;
}

export const CHEST_BURSTS = {
  none: null,
  confetti: createConfetti,
  symbols: (rewards) => createSymbol(Random.sample(rewards).icon),
  treasure: () => createSymbol(Random.sample(TREASURE)),
};

// from: the middle of the mouth of the chest, in pixels of the screen
// Returns a function that stops the stream, the last pieces still fall down.
export function playChestBurst(kind, { $screen, rewards, from, chestWidth, height }) {
  const create = CHEST_BURSTS[kind];
  if (!create) return () => {};

  const $layer = document.createElement('div');
  $layer.className = 'chest-burst';
  $layer.setAttribute('aria-hidden', 'true');
  $screen.append($layer);

  const floor = $screen.offsetHeight - from.y + SIZE_MAX_PX * 2;
  const gravity = $screen.offsetHeight * 1.7; // px/s²
  const spread = Math.min($screen.offsetWidth, 560) * 0.42; // px/s

  // side: from -1 (left) to 1 (right), lift: share of the way to the symbol
  function launch({ side, lift, delay = 0 }) {
    const $piece = create(rewards);
    const size = SIZE_MIN_PX + Random.random() * (SIZE_MAX_PX - SIZE_MIN_PX);
    $piece.classList.add('chest-piece');
    $piece.style.cssText += `left:${from.x - size / 2}px;top:${from.y - size / 2}px;--size:${size}px`;
    $layer.append($piece);

    const startX = side * chestWidth * 0.28;
    const speedX = (side * 0.7 + (Random.random() - 0.5) * 0.9) * spread;
    const speedY = Math.sqrt(2 * gravity * height * lift);
    const seconds = (speedY + Math.sqrt(speedY ** 2 + 2 * gravity * floor)) / gravity;
    const spin = (Random.random() - 0.5) * 900;

    const path = Array.from({ length: SAMPLES + 1 }, (_, i) => {
      const time = (i / SAMPLES) * seconds;
      const x = startX + speedX * time;
      const y = (gravity * time ** 2) / 2 - speedY * time;
      return {
        transform: `translate(${x}px, ${y}px) rotate(${spin * time}deg) scale(${i ? 1 : 0.2})`,
      };
    });
    $piece
      .animate(path, { duration: seconds * 1000, delay, fill: 'both' })
      .finished.then(() => $piece.remove(), () => {});
  }

  for (let i = 0; i < COUNT; i++) {
    launch({
      side: Random.random() * 2 - 1,
      lift: 0.35 + Random.random() * 0.85,
      delay: Random.random() * 180,
    });
  }

  // The stream goes to the sides and lower, so the changing symbol stays clear
  let direction = 1;
  const timer = setInterval(() => {
    direction = -direction;
    launch({
      side: direction * (0.45 + Random.random() * 0.55),
      lift: 0.15 + Random.random() * 0.45,
    });
  }, STREAM_GAP_MS);
  return () => clearInterval(timer);
}

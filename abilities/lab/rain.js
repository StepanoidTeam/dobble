// ===== Rain: big drops land on the symbols, puddles wash the paint off =====

import { Random } from '../../helpers/seeded-random.js';
import {
  animateInOut,
  createImage,
  createLayer,
  getEmojis,
  getSymbolElement,
  placeAt,
  randomBetween,
  syncAnimations,
} from './effect-utils.js';

export const DURATION_MS = 8000;
export const ICON = '💧';
export const KEY = 'rain';

const EXTRA_DROPS = 3; // fall past the symbols
const DROP_INTERVAL_MS = 280;
const FALL_MS = 420;
const SPLASH_MS = 160;
const SPREAD_MS = 1100;
const DRY_MS = 900;

function createBlobRadius() {
  const side = () => Math.round(randomBetween(40, 60));
  const [a, b, c, d] = [side(), side(), side(), side()];
  return `${a}% ${100 - a}% ${b}% ${100 - b}% / ${c}% ${d}% ${100 - d}% ${100 - c}%`;
}

function createDrops($circle) {
  const targets = getEmojis($circle).map(($el, emojiIndex) => ({
    emojiIndex,
    x: parseFloat($el.style.left),
    y: parseFloat($el.style.top),
  }));
  for (let i = 0; i < EXTRA_DROPS; i++) {
    const angle = Math.random() * Math.PI * 2;
    targets.push({
      x: 50 + Math.cos(angle) * randomBetween(12, 40),
      y: 50 + Math.sin(angle) * randomBetween(12, 40),
    });
  }
  return Random.shuffle(targets).map((target, i) => ({
    ...target,
    start: i * DROP_INTERVAL_MS,
    size: randomBetween(24, 32),
    puddleSize: randomBetween(26, 33),
    radius: createBlobRadius(),
  }));
}

function addDrop($layer, { x, y, size, start }) {
  const $drop = createImage(ICON);
  $drop.style.left = `${x}%`;
  $drop.style.width = `${size}%`;
  $layer.append($drop);
  const at = (time) => time / DURATION_MS;
  const hit = start + FALL_MS;
  const above = { top: `${y - 95}%`, opacity: 0, transform: 'scale(0.8, 1.1)' };
  $drop.animate(
    [
      { ...above, offset: 0 },
      { ...above, offset: at(start), easing: 'ease-in' },
      { opacity: 1, offset: at(start + FALL_MS * 0.3) },
      { top: `${y}%`, opacity: 1, transform: 'scale(0.85, 1.15)', offset: at(hit) },
      {
        top: `${y}%`,
        opacity: 0,
        transform: 'scale(1.7, 0.15)',
        offset: at(hit + SPLASH_MS),
      },
      { top: `${y}%`, opacity: 0, transform: 'scale(1.7, 0.15)', offset: 1 },
    ],
    { duration: DURATION_MS },
  );
}

export function animate($circle, state) {
  state.drops ??= createDrops($circle);
  const $$emojis = getEmojis($circle);
  const $stains = createLayer($circle, 'fx-stains', { prepend: true });
  const $puddles = createLayer($circle, 'fx-puddles');
  // Drops start above the card, so they live outside its circle
  const $drops = createLayer($circle.parentElement, 'fx-drops');

  for (const drop of state.drops) {
    addDrop($drops, drop);
    const timing = {
      duration: DURATION_MS,
      start: drop.start + FALL_MS,
      enter: SPREAD_MS,
      exit: DRY_MS,
      easing: 'ease-out',
    };

    const $puddle = document.createElement('i');
    placeAt($puddle, drop);
    $puddle.style.width = `${drop.puddleSize}%`;
    $puddle.style.borderRadius = drop.radius;
    $puddles.append($puddle);
    animateInOut(
      $puddle,
      { transform: 'scale(0.1)', opacity: 0 },
      { transform: 'scale(1)', opacity: 1 },
      timing,
    );

    const $item = $$emojis[drop.emojiIndex];
    if (!$item) continue;
    // The paint dissolves in the puddle
    const $stain = $item.cloneNode(true);
    $stain.className = 'fx-stain';
    $stains.append($stain);
    animateInOut(
      $stain,
      { transform: 'scale(1)', opacity: 0, filter: 'blur(0.03em)' },
      { transform: 'scale(1.75)', opacity: 0.55, filter: 'blur(0.17em)' },
      timing,
    );
    animateInOut(
      getSymbolElement($item),
      { filter: 'blur(0em) saturate(1)', opacity: 1 },
      { filter: 'blur(0.055em) saturate(0.8)', opacity: 0.8 },
      timing,
    );
  }
  syncAnimations($drops, state.elapsed);

  return () => {
    $stains.remove();
    $puddles.remove();
    $drops.remove();
  };
}

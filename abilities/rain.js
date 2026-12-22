// ===== Rain: big drops soak into the card and dissolve the symbols, swipes dry it =====

import { t } from '../helpers/i18n.js';
import { Random } from '../helpers/seeded-random.js';
import {
  animateInOut,
  createImage,
  createLabel,
  createLayer,
  getEmojis,
  getSymbolElement,
  listenSwipes,
  placeAt,
  randomBetween,
  syncAnimations,
} from './effect-utils.js';

export const DURATION_MS = 8000;
export const COOLDOWN_MS = 9000;
export const ICON = '💧';
export const KEY = 'rain';

const EXTRA_DROPS = 3; // fall past the symbols
const DROP_INTERVAL_MS = 280;
const FALL_MS = 420;
const SPLASH_MS = 160;
const SOAK_MS = 650;
const DISSOLVE_MS = 900;
const DRY_MS = 900;
const WIPE_MS = 260;
const DRY = 'blur(0em) saturate(1)';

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
      {
        top: `${y}%`,
        opacity: 1,
        transform: 'scale(0.85, 1.15)',
        offset: at(hit),
      },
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

// The puddle soaks into the paper at once
function addSplash($layer, { x, y, puddleSize, radius, start }) {
  const $splash = document.createElement('i');
  placeAt($splash, { x, y });
  $splash.style.width = `${puddleSize}%`;
  $splash.style.borderRadius = radius;
  $layer.append($splash);
  const hit = start + FALL_MS;
  const at = (time) => time / DURATION_MS;
  $splash.animate(
    [
      { transform: 'scale(0.15)', opacity: 0, offset: 0 },
      {
        transform: 'scale(0.15)',
        opacity: 0,
        offset: at(hit),
        easing: 'ease-out',
      },
      { transform: 'scale(0.8)', opacity: 1, offset: at(hit + SOAK_MS * 0.35) },
      { transform: 'scale(1)', opacity: 0, offset: at(hit + SOAK_MS) },
      { transform: 'scale(1)', opacity: 0, offset: 1 },
    ],
    { duration: DURATION_MS },
  );
}

export function animate($circle, state, onBreak) {
  const $card = $circle.parentElement;
  state.drops ??= createDrops($circle);
  state.wiped ??= new Set();
  const $$emojis = getEmojis($circle);
  const $stains = createLayer($circle, 'fx-stains', { prepend: true });
  const $puddles = createLayer($circle, 'fx-puddles');
  // Drops start above the card, so they live outside its circle
  const $drops = createLayer($card, 'fx-drops');
  const $tip = createLayer($card, 'fx-tip');
  if (!state.wiped.size) createLabel($tip, t('ability.wipeRain'));
  const wetSpots = [];
  const wipeAnimations = [];

  for (const drop of state.drops) {
    addDrop($drops, drop);
    addSplash($puddles, drop);

    const $item = $$emojis[drop.emojiIndex];
    if (!$item || state.wiped.has(drop.emojiIndex)) continue;
    const timing = {
      duration: DURATION_MS,
      start: drop.start + FALL_MS,
      enter: DISSOLVE_MS,
      exit: DRY_MS,
      easing: 'ease-out',
    };
    const $symbol = getSymbolElement($item);
    // The paint spreads over the wet paper
    const $stain = $item.cloneNode(true);
    $stain.className = 'fx-stain';
    $stains.append($stain);
    animateInOut(
      $stain,
      { transform: 'scale(1)', opacity: 0, filter: 'blur(0.03em)' },
      { transform: 'scale(1.75)', opacity: 0.7, filter: 'blur(0.17em)' },
      timing,
    );
    animateInOut(
      $symbol,
      { filter: DRY, opacity: 1 },
      { filter: 'blur(0.08em) saturate(0.65)', opacity: 0.6 },
      timing,
    );
    wetSpots.push({ ...drop, $symbol, $stain });
  }
  syncAnimations($drops, state.elapsed);

  function wipe({ $symbol, $stain }) {
    const timing = { duration: WIPE_MS, easing: 'ease-out', fill: 'forwards' };
    const { filter, opacity } = getComputedStyle($symbol);
    wipeAnimations.push(
      $symbol.animate(
        [
          { filter, opacity },
          { filter: DRY, opacity: 1 },
        ],
        timing,
      ),
      $stain.animate(
        [{ opacity: getComputedStyle($stain).opacity }, { opacity: 0 }],
        timing,
      ),
    );
  }

  let finishTimer;
  const startedAt = performance.now() - state.elapsed;
  // Any swipe dries one symbol: the nearest wet one to its start
  const stopListening = listenSwipes($card, (dx, dy, [x, y]) => {
    if (!state.active()) return;
    const time = performance.now() - startedAt;
    const getDistance = (spot) => Math.hypot(spot.x - x, spot.y - y);
    const [spot] = wetSpots
      .filter(
        ({ emojiIndex, start }) =>
          !state.wiped.has(emojiIndex) && time > start + FALL_MS,
      )
      .sort((a, b) => getDistance(a) - getDistance(b));
    if (!spot) return;

    state.wiped.add(spot.emojiIndex);
    wipe(spot);
    $tip.remove();
    if (state.wiped.size < $$emojis.length) return;
    stopListening();
    finishTimer = setTimeout(onBreak, WIPE_MS);
  });

  return () => {
    clearTimeout(finishTimer);
    stopListening();
    wipeAnimations.forEach((animation) => animation.cancel());
    for (const $layer of [$stains, $puddles, $drops, $tip]) $layer.remove();
  };
}

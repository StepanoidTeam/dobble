// ===== Rain: big drops soak into the card and dissolve the symbols, a finger rubs them dry =====

import { t } from '../helpers/i18n.js';
import { Random } from '../helpers/seeded-random.js';
import {
  animateInOut,
  createImage,
  createLabel,
  createLayer,
  getEmojis,
  getMatchIndex,
  getSegmentDistance,
  getSymbolElement,
  listenRubs,
  placeAt,
  randomBetween,
  syncAnimations,
  trackMatch,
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
const EARLY_MS = 700; // the wrong symbols dry so much earlier
const WIPE_MS = 260;
const WIPE_RADIUS = 13; // % of the card, about half a symbol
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
  // The match gets wet first
  const matchIndex = getMatchIndex($circle);
  const order = Random.shuffle(targets).sort(
    (a, b) => (b.emojiIndex === matchIndex) - (a.emojiIndex === matchIndex),
  );
  return order.map((target, i) => ({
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
  const animation = $splash.animate(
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
  return { $splash, animation };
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

  for (const drop of state.drops) {
    addDrop($drops, drop);
    const { $splash, animation: splashing } = addSplash($puddles, drop);

    const $item = $$emojis[drop.emojiIndex];
    if (!$item || state.wiped.has(drop.emojiIndex)) continue;
    const $symbol = getSymbolElement($item);
    // The paint spreads over the wet paper
    const $stain = $item.cloneNode(true);
    $stain.className = 'fx-stain';
    $stains.append($stain);
    wetSpots.push({ ...drop, $symbol, $stain, $splash, splashing, smears: [] });
  }
  // The match dissolves most of all and dries last
  const stopTracking = trackMatch($circle, state, (matchIndex) =>
    wetSpots.flatMap((spot) => {
      if (state.wiped.has(spot.emojiIndex)) return [];
      const isMatch = spot.emojiIndex === matchIndex;
      const timing = {
        duration: DURATION_MS,
        start: spot.start + FALL_MS,
        end: DURATION_MS - (isMatch ? 0 : EARLY_MS),
        enter: DISSOLVE_MS,
        exit: DRY_MS,
        easing: 'ease-out',
      };
      const spreading = animateInOut(
        spot.$stain,
        { transform: 'scale(1)', opacity: 0, filter: 'blur(0.03em)' },
        { transform: 'scale(1.75)', opacity: 0.7, filter: 'blur(0.17em)' },
        timing,
      );
      const fading = animateInOut(
        spot.$symbol,
        { filter: DRY, opacity: 1 },
        isMatch
          ? { filter: 'blur(0.13em) saturate(0.5)', opacity: 0.35 }
          : { filter: 'blur(0.08em) saturate(0.65)', opacity: 0.6 },
        timing,
      );
      spot.smears = [spreading, fading, spot.splashing];
      return [spreading, fading];
    }),
  );
  syncAnimations($drops, state.elapsed);

  // The smearing is cancelled, not just covered by a newer animation:
  // otherwise the symbol can get smeared again as soon as it is dry
  function wipe({ $symbol, $stain, $splash, smears }) {
    const timing = { duration: WIPE_MS, easing: 'ease-out', fill: 'forwards' };
    const { filter, opacity } = getComputedStyle($symbol);
    const traces = [$stain, $splash].map(($el) => {
      const style = getComputedStyle($el);
      return [$el, { opacity: style.opacity, transform: style.transform }];
    });
    const stainFilter = getComputedStyle($stain).filter;
    smears.forEach((animation) => animation.cancel());

    $symbol.animate([{ filter, opacity }, { filter: DRY, opacity: 1 }], {
      ...timing,
      fill: 'none',
    });
    $stain.style.filter = stainFilter;
    for (const [$el, { opacity, transform }] of traces) {
      $el.style.transform = transform;
      $el.animate([{ opacity }, { opacity: 0 }], timing).onfinish = () =>
        $el.remove();
    }
  }

  let finishTimer;
  const startedAt = performance.now() - state.elapsed;
  // The finger dries every wet symbol it passes over
  const stopListening = listenRubs($card, (from, to) => {
    if (!state.active()) return;
    const time = performance.now() - startedAt;
    for (const spot of wetSpots) {
      if (state.wiped.has(spot.emojiIndex)) continue;
      if (time < spot.start + FALL_MS) continue;
      if (getSegmentDistance([spot.x, spot.y], from, to) > WIPE_RADIUS) continue;
      state.wiped.add(spot.emojiIndex);
      wipe(spot);
      $tip.remove();
    }
    if (state.wiped.size < $$emojis.length) return;
    stopListening();
    finishTimer = setTimeout(onBreak, WIPE_MS);
  });

  return () => {
    clearTimeout(finishTimer);
    stopListening();
    stopTracking();
    for (const $layer of [$stains, $puddles, $drops, $tip]) $layer.remove();
  };
}

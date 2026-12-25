// ===== Fire: the card burns black together with the symbols, a finger rubs the soot off =====

import { t } from '../helpers/i18n.js';
import {
  animateInOut,
  createImage,
  createLabel,
  createLayer,
  getEmojis,
  getSegmentDistance,
  getSymbolElement,
  listenRubs,
  randomBetween,
  trackMatch,
} from './effect-utils.js';

export const DURATION_MS = 7000;
export const COOLDOWN_MS = 8000;
export const ICON = '🔥';
export const KEY = 'fire';

const BURN_MS = 1700;
const RESTORE_MS = 700;
const CLEAN_MS = 300;
// All sizes are in % of the card circle
const RUB_RADIUS = 15;
const SYMBOL_RUB_DISTANCE = 13;
const MATCH_RUB_DISTANCE = 6; // the soot sticks to it
const CLEAN_SHARE = 0.75; // the rest of the soot goes away by itself
const SOOT_CANVAS_SIZE = 360;
const FLAME_COUNT = 13;
const EMBER_COUNT = 16;
const EARLY_MS = 600; // the wrong symbols recover so much earlier
const PLAIN = 'grayscale(0) brightness(1) drop-shadow(0 0 0 #ff6a0000)';
const BURNT = 'grayscale(0.85) brightness(0.27) drop-shadow(0 0 2px #ff6a00aa)';
const BURNT_MATCH = 'grayscale(1) brightness(0.1) drop-shadow(0 0 0 #ff6a0000)';

function paintSoot(ctx) {
  const size = SOOT_CANVAS_SIZE;
  const fillRadial = (x, y, radius, stops) => {
    const gradient = ctx.createRadialGradient(x * size, y * size, 0, x * size, y * size, radius * size);
    for (const [offset, color] of stops) gradient.addColorStop(offset, color);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  };
  ctx.fillStyle = '#16100e';
  ctx.fillRect(0, 0, size, size);
  fillRadial(0.7, 0.6, 0.34, [[0, '#37291f'], [1, '#37291f00']]);
  fillRadial(0.3, 0.35, 0.32, [[0, '#3d302b'], [1, '#3d302b00']]);
}

// A soft brush, so that several strokes leave smudges like on real soot
function rubSoot(ctx, from, to) {
  const toPx = (percent) => (percent * SOOT_CANVAS_SIZE) / 100;
  const radius = toPx(RUB_RADIUS);
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const steps = Math.max(1, Math.ceil(length / (RUB_RADIUS / 4)));
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i <= steps; i++) {
    const x = toPx(from[0] + ((to[0] - from[0]) * i) / steps);
    const y = toPx(from[1] + ((to[1] - from[1]) * i) / steps);
    const brush = ctx.createRadialGradient(x, y, radius * 0.45, x, y, radius);
    brush.addColorStop(0, '#000');
    brush.addColorStop(1, '#0000');
    ctx.fillStyle = brush;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
}

// Points all over the card: the share of the rubbed ones is the progress
function createSootPoints() {
  const points = [];
  for (let x = 5; x < 100; x += 6) {
    for (let y = 5; y < 100; y += 6) {
      if (Math.hypot(x - 50, y - 50) < 46) points.push([x, y]);
    }
  }
  return points;
}

export function animate($circle, state, onBreak) {
  const $card = $circle.parentElement;
  state.strokes ??= [];
  state.cleaned ??= new Set();
  // The glowing edge runs slightly ahead of the char
  const $$layers = ['fx-glow', 'fx-char'].map((className, i) => {
    const $layer = createLayer($circle, className);
    $circle.prepend($layer);
    animateInOut(
      $layer,
      { clipPath: 'circle(0% at 50% 104%)' },
      { clipPath: 'circle(112% at 50% 104%)' },
      {
        duration: DURATION_MS,
        start: i * 130,
        enter: BURN_MS,
        exit: 1,
        easing: 'linear',
      },
    );
    animateInOut(
      $layer,
      { opacity: 0 },
      { opacity: 1 },
      { duration: DURATION_MS, enter: 1, exit: RESTORE_MS },
    );
    return $layer;
  });
  $circle.prepend(...$$layers);

  const [$glow, $char] = $$layers;
  // Under the soot there must be the clean card, not the glow
  const coveredAt = (BURN_MS + 130) / DURATION_MS;
  $glow.animate(
    [
      { opacity: 1 },
      { opacity: 1, offset: coveredAt },
      { opacity: 0, offset: coveredAt },
      { opacity: 0 },
    ],
    { duration: DURATION_MS },
  );
  const $soot = document.createElement('canvas');
  $soot.width = $soot.height = SOOT_CANVAS_SIZE;
  const ctx = $soot.getContext('2d');
  paintSoot(ctx);
  $char.append($soot);

  const $tip = createLayer($card, 'fx-tip');
  createLabel($tip, t('ability.wipeFire'));
  $tip.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: 200,
    delay: Math.max(0, BURN_MS - state.elapsed),
    fill: 'both',
  });

  const burntSymbols = getEmojis($circle).map(($el, index) => ({
    index,
    $symbol: getSymbolElement($el),
    burning: null,
    isMatch: false,
    position: [parseFloat($el.style.left), parseFloat($el.style.top)],
  }));
  // The match burns blacker than the others and recovers last
  const stopTracking = trackMatch($circle, state, (matchIndex) =>
    burntSymbols.flatMap((symbol) => {
      symbol.isMatch = symbol.index === matchIndex;
      if (state.cleaned.has(symbol.index)) return [];
      // Lower symbols catch fire first
      const height = (100 - symbol.position[1]) / 100;
      symbol.burning = animateInOut(
        symbol.$symbol,
        { filter: PLAIN },
        { filter: symbol.isMatch ? BURNT_MATCH : BURNT },
        {
          duration: DURATION_MS,
          start: height * BURN_MS * 0.8,
          end: DURATION_MS - (symbol.isMatch ? 0 : EARLY_MS),
          enter: 450,
          exit: RESTORE_MS,
        },
      );
      return [symbol.burning];
    }),
  );

  function cleanSymbol(symbol) {
    if (state.cleaned.has(symbol.index)) return;
    state.cleaned.add(symbol.index);
    const { filter } = getComputedStyle(symbol.$symbol);
    // Cancelled, not covered: otherwise it could turn black again
    symbol.burning.cancel();
    symbol.$symbol.animate([{ filter }, { filter: PLAIN }], {
      duration: CLEAN_MS,
      easing: 'ease-out',
    });
  }

  let dirtyPoints = createSootPoints();
  const pointCount = dirtyPoints.length;
  function rub(from, to) {
    rubSoot(ctx, from, to);
    dirtyPoints = dirtyPoints.filter(
      (point) => getSegmentDistance(point, from, to) > RUB_RADIUS * 0.8,
    );
    for (const symbol of burntSymbols) {
      const reach = symbol.isMatch ? MATCH_RUB_DISTANCE : SYMBOL_RUB_DISTANCE;
      if (getSegmentDistance(symbol.position, from, to) < reach) {
        cleanSymbol(symbol);
      }
    }
  }
  // The card is shown again in the middle of the debuff
  for (const stroke of state.strokes) rub(...stroke);

  let finishTimer;
  const startedAt = performance.now() - state.elapsed;
  const stopListening = listenRubs($card, (from, to) => {
    if (!state.active() || performance.now() - startedAt < BURN_MS + 150) return;
    state.strokes.push([from, to]);
    rub(from, to);
    $tip.remove();
    if (dirtyPoints.length > pointCount * (1 - CLEAN_SHARE)) return;
    stopListening();
    burntSymbols.forEach(cleanSymbol);
    for (const $el of [$soot, $flames]) {
      $el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: CLEAN_MS, fill: 'forwards' });
    }
    finishTimer = setTimeout(onBreak, CLEAN_MS);
  });

  const $flames = createLayer($circle, 'fx-flames');
  for (let i = 0; i < FLAME_COUNT; i++) {
    const $flame = createImage(ICON, 'fx-flame');
    const x = (i / (FLAME_COUNT - 1)) * 90 + 5;
    $flame.style.left = `${x}%`;
    $flame.style.width = `${randomBetween(17, 28)}%`;
    $flames.append($flame);
    const lean = randomBetween(-10, 10);
    const sag = Math.abs(x - 50) * 0.35; // the front is an arc
    const keyframes = Array.from({ length: 9 }, (_, j) => {
      const f = j / 8;
      return {
        top: `${106 - f * 104 + sag * f}%`,
        opacity: f === 1 ? 0 : 1,
        transform: `rotate(${j % 2 ? lean : -lean}deg) scale(${1 - f * 0.25}, ${j % 2 ? 1.2 : 0.95})`,
      };
    });
    $flame.animate(keyframes, {
      duration: BURN_MS + randomBetween(0, 250),
      fill: 'forwards',
    });
  }
  for (let i = 0; i < EMBER_COUNT; i++) {
    const $ember = document.createElement('i');
    $ember.className = 'fx-ember';
    $ember.style.left = `${randomBetween(10, 90)}%`;
    $flames.append($ember);
    const duration = randomBetween(1200, 2400);
    $ember.animate(
      [
        { top: '100%', opacity: 1, transform: 'translateX(0)' },
        {
          top: `${randomBetween(5, 45)}%`,
          opacity: 0,
          transform: `translateX(${randomBetween(-24, 24)}px)`,
        },
      ],
      {
        duration,
        delay: randomBetween(200, 1600),
        iterations: Math.floor((DURATION_MS - 1600) / duration),
        fill: 'both',
      },
    );
  }
  return () => {
    clearTimeout(finishTimer);
    stopListening();
    stopTracking();
    for (const $layer of [...$$layers, $flames, $tip]) $layer.remove();
  };
}

// ===== Cookie: the card is baked, the symbols turn into chocolate chips =====

import {
  animateInOut,
  createLayer,
  getEmojis,
  getSymbolElement,
  randomBetween,
  syncAnimations,
  trackMatch,
} from './effect-utils.js';

export const DURATION_MS = 7000;
export const COOLDOWN_MS = 6000;
export const ICON = '🍪';
export const KEY = 'cookie';

const SVG_NS = 'http://www.w3.org/2000/svg';
const CRUMB_COUNT = 34;
const STEAM_COUNT = 7;
const STEAM_MS = 2300;
const EARLY_MS = 700; // the wrong symbols come out so much earlier
const PLAIN =
  'grayscale(0) brightness(1) sepia(0) saturate(1) hue-rotate(0deg) drop-shadow(0 0 0 #ffe9bd00)';
// The light lower edge presses chips into the dough
const CHOCOLATE =
  'grayscale(1) brightness(0.42) sepia(1) saturate(2.6) hue-rotate(-18deg) drop-shadow(0 1.5px 0.5px #ffe9bdb0)';

function createCrumbs() {
  return Array.from({ length: CRUMB_COUNT }, () => {
    const angle = Math.random() * Math.PI * 2;
    const distance = Math.sqrt(Math.random()) * 47;
    return {
      x: 50 + Math.cos(angle) * distance,
      y: 50 + Math.sin(angle) * distance,
      size: randomBetween(1.2, 4),
    };
  });
}

// Wavy wisps rise over the card and dissolve above it
function addSteam($layer) {
  for (let i = 0; i < STEAM_COUNT; i++) {
    const $steam = document.createElementNS(SVG_NS, 'svg');
    $steam.setAttribute('viewBox', '0 0 20 60');
    const $wisp = document.createElementNS(SVG_NS, 'path');
    $wisp.setAttribute('d', 'M10 58C-2 48 22 40 10 30S-2 14 10 3');
    $steam.append($wisp);
    $steam.style.left = `${14 + (i / (STEAM_COUNT - 1)) * 72}%`;
    $steam.style.top = `${randomBetween(4, 34)}%`;
    $layer.append($steam);

    const side = i % 2 ? 1 : -1;
    const duration = STEAM_MS * randomBetween(0.85, 1.2);
    $steam.animate(
      [
        { transform: `translateY(35%) scale(${side * 0.7}, 0.6)`, opacity: 0 },
        {
          transform: `translateY(0) scale(${side}, 0.9)`,
          opacity: 0.95,
          offset: 0.3,
        },
        {
          transform: `translateY(-50%) scale(${side * 1.3}, 1.1)`,
          opacity: 0.7,
          offset: 0.7,
        },
        { transform: `translateY(-90%) scale(${side * 1.8}, 1.2)`, opacity: 0 },
      ],
      {
        duration,
        iterationStart: Math.random(),
        iterations: DURATION_MS / duration,
      },
    );
  }
}

export function animate($circle, state) {
  state.crumbs ??= createCrumbs();
  const $dough = createLayer($circle, 'fx-dough', { prepend: true });
  for (const { x, y, size } of state.crumbs) {
    const $crumb = document.createElement('i');
    $crumb.style.left = `${x}%`;
    $crumb.style.top = `${y}%`;
    $crumb.style.width = `${size}%`;
    $dough.append($crumb);
  }
  // Light and shade over the chips make the whole card look convex
  const $dome = createLayer($circle, 'fx-dome');
  // Steam rises above the edge of the card
  const $steam = createLayer($circle.parentElement, 'fx-steam');
  addSteam($steam);

  const timing = { duration: DURATION_MS, enter: 900, exit: 600 };
  for (const $layer of [$dough, $dome, $steam]) {
    animateInOut($layer, { opacity: 0 }, { opacity: 1 }, timing);
  }
  // The match sinks into the dough deeper and comes out last
  const stopTracking = trackMatch($circle, state, (matchIndex) =>
    getEmojis($circle).map(($el, i) => {
      const isMatch = i === matchIndex;
      return animateInOut(
        getSymbolElement($el),
        { filter: PLAIN, opacity: 1 },
        { filter: CHOCOLATE, opacity: isMatch ? 0.4 : 1 },
        { ...timing, end: DURATION_MS - (isMatch ? 0 : EARLY_MS) },
      );
    }),
  );
  // The dough rises
  animateInOut(
    $circle,
    { transform: 'scale(1)' },
    { transform: 'scale(1.05)' },
    { ...timing, enter: 1500 },
  );
  syncAnimations($steam, state.elapsed);

  return () => {
    stopTracking();
    $dough.remove();
    $dome.remove();
    $steam.remove();
  };
}

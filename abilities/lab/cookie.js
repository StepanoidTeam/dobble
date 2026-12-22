// ===== Cookie: the card turns into dough, the symbols into chocolate chips =====

import {
  animateInOut,
  createLayer,
  getEmojis,
  randomBetween,
} from './effect-utils.js';

export const DURATION_MS = 7000;
export const ICON = '🍪';
export const KEY = 'cookie';

const CRUMB_COUNT = 34;
const PLAIN =
  'grayscale(0) brightness(1) sepia(0) saturate(1) hue-rotate(0deg) drop-shadow(0 0 0 #3a1a0800)';
const CHOCOLATE =
  'grayscale(1) brightness(0.42) sepia(1) saturate(2.6) hue-rotate(-18deg) drop-shadow(0 2px 1px #7a431380)';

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

  const timing = { duration: DURATION_MS, enter: 700, exit: 600 };
  animateInOut($dough, { opacity: 0 }, { opacity: 1 }, timing);
  for (const $el of getEmojis($circle)) {
    animateInOut($el, { filter: PLAIN }, { filter: CHOCOLATE }, timing);
  }
  return () => $dough.remove();
}

// ===== Kiss: lipstick prints cover the card =====

import { Random } from '../../helpers/seeded-random.js';
import {
  animateInOut,
  createImage,
  createLayer,
  placeAt,
  randomBetween,
} from './effect-utils.js';

export const DURATION_MS = 7000;
export const ICON = '💋';
export const KEY = 'kiss';

const KISS_COUNT = 5;
const KISS_INTERVAL_MS = 330;

// Evenly around the center, so big prints cover the whole card
function createLayout() {
  const turn = Math.random() * Math.PI * 2;
  return Random.shuffle(
    Array.from({ length: KISS_COUNT }, (_, i) => {
      const angle = turn + (i / KISS_COUNT) * Math.PI * 2;
      const distance = randomBetween(22, 28);
      return {
        x: 50 + Math.cos(angle) * distance,
        y: 50 + Math.sin(angle) * distance,
        rotate: randomBetween(-40, 40),
        size: randomBetween(44, 54),
        hue: randomBetween(-25, 12),
      };
    }),
  );
}

export function animate($circle, state) {
  state.layout ??= createLayout();
  const $layer = createLayer($circle, 'fx-kiss');

  state.layout.forEach(({ size, hue, ...position }, i) => {
    const $kiss = createImage(ICON);
    placeAt($kiss, position);
    $kiss.style.width = `${size}%`;
    $kiss.style.filter = `hue-rotate(${hue}deg)`;
    $layer.append($kiss);
    animateInOut(
      $kiss,
      { opacity: 0, transform: 'scale(1.9)' },
      { opacity: 0.93, transform: 'scale(1)' },
      {
        duration: DURATION_MS,
        start: i * KISS_INTERVAL_MS,
        enter: 160,
        exit: 600,
        easing: 'cubic-bezier(0.3, 0, 0.2, 1.4)',
      },
    );
  });
  return () => $layer.remove();
}

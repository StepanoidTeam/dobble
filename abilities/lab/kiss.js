// ===== Kiss: lipstick prints cover the card =====

import {
  animateInOut,
  createImage,
  createLayer,
  getEmojis,
  placeAt,
  randomBetween,
} from './effect-utils.js';

export const DURATION_MS = 7000;
export const ICON = '💋';
export const KEY = 'kiss';

const KISS_COUNT = 11;
const KISS_INTERVAL_MS = 170;

function createLayout($circle) {
  const $$emojis = getEmojis($circle);
  return Array.from({ length: KISS_COUNT }, (_, i) => {
    // Most of the kisses land on symbols, the rest anywhere on the card
    const $target = $$emojis[i];
    const angle = Math.random() * Math.PI * 2;
    const x = $target ? parseFloat($target.style.left) : 50 + Math.cos(angle) * 30;
    const y = $target ? parseFloat($target.style.top) : 50 + Math.sin(angle) * 30;
    return {
      x: x + randomBetween(-7, 7),
      y: y + randomBetween(-7, 7),
      rotate: randomBetween(-45, 45),
      size: randomBetween(24, 34),
      hue: randomBetween(-25, 12),
    };
  });
}

export function animate($circle, state) {
  state.layout ??= createLayout($circle);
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

// ===== Fire: the card burns black together with the symbols =====

import {
  animateInOut,
  createImage,
  createLayer,
  getEmojis,
  getSymbolElement,
  randomBetween,
} from './effect-utils.js';

export const DURATION_MS = 7000;
export const COOLDOWN_MS = 8000;
export const ICON = '🔥';
export const KEY = 'fire';

const BURN_MS = 1700;
const RESTORE_MS = 700;
const FLAME_COUNT = 13;
const EMBER_COUNT = 16;
const PLAIN = 'grayscale(0) brightness(1) drop-shadow(0 0 0 #ff6a0000)';
const BURNT = 'grayscale(0.85) brightness(0.27) drop-shadow(0 0 2px #ff6a00aa)';

export function animate($circle) {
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

  for (const $el of getEmojis($circle)) {
    // Lower symbols catch fire first
    const height = (100 - parseFloat($el.style.top)) / 100;
    animateInOut(
      getSymbolElement($el),
      { filter: PLAIN },
      { filter: BURNT },
      {
        duration: DURATION_MS,
        start: height * BURN_MS * 0.8,
        enter: 450,
        exit: RESTORE_MS,
      },
    );
  }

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
    $$layers.forEach(($layer) => $layer.remove());
    $flames.remove();
  };
}

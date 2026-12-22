// ===== Rain: water washes the colours off the symbols =====

import {
  animateInOut,
  createLayer,
  getEmojis,
  randomBetween,
} from './effect-utils.js';

export const DURATION_MS = 7000;
export const ICON = '💧';
export const KEY = 'rain';

const DROP_COUNT = 26;
const SPLASH_COUNT = 9;
const WASH_MS = 2200;
const DRY_MS = 900;

function loop($el, keyframes, duration, easing) {
  $el.animate(keyframes, {
    duration,
    easing,
    // a random phase that survives syncing by currentTime
    iterationStart: Math.random(),
    iterations: DURATION_MS / duration,
  });
}

function addWater($layer) {
  for (let i = 0; i < DROP_COUNT; i++) {
    const $drop = document.createElement('i');
    $drop.className = 'fx-drop';
    $drop.style.left = `${randomBetween(4, 96)}%`;
    $layer.append($drop);
    loop(
      $drop,
      [{ top: '-12%' }, { top: '112%' }],
      randomBetween(480, 800),
      'linear',
    );
  }
  for (let i = 0; i < SPLASH_COUNT; i++) {
    const $splash = document.createElement('i');
    $splash.className = 'fx-splash';
    $splash.style.left = `${randomBetween(15, 85)}%`;
    $splash.style.top = `${randomBetween(20, 88)}%`;
    $layer.append($splash);
    loop(
      $splash,
      [
        { transform: 'scale(0)', opacity: 0.9 },
        { transform: 'scale(1)', opacity: 0, offset: 0.6 },
        { transform: 'scale(1)', opacity: 0 },
      ],
      randomBetween(800, 1500),
      'ease-out',
    );
  }
}

export function animate($circle) {
  const $smears = createLayer($circle, 'fx-smears', { prepend: true });

  for (const $el of getEmojis($circle)) {
    const timing = {
      duration: DURATION_MS,
      start: randomBetween(200, 900),
      enter: WASH_MS,
      exit: DRY_MS,
    };
    // Paint runs down: a blurred stretched copy under the symbol
    const $smear = $el.cloneNode(true);
    $smear.className = 'fx-smear';
    $smear.style.rotate = '0deg';
    $smears.append($smear);
    animateInOut(
      $smear,
      { transform: 'scaleY(1)', opacity: 0, filter: 'blur(0.03em) saturate(1.3)' },
      {
        transform: `scaleY(${randomBetween(1.7, 2.3)})`,
        opacity: 0.55,
        filter: 'blur(0.09em) saturate(1.3)',
      },
      timing,
    );
    animateInOut(
      $el,
      { filter: 'blur(0em) saturate(1)', opacity: 1, transform: 'none' },
      {
        filter: 'blur(0.06em) saturate(0.6)',
        opacity: 0.6,
        transform: 'translateY(8%) scaleY(1.15)',
      },
      timing,
    );
  }

  const $water = createLayer($circle, 'fx-water');
  addWater($water);
  animateInOut(
    $water,
    { opacity: 0 },
    { opacity: 1 },
    { duration: DURATION_MS, enter: 400, exit: DRY_MS },
  );
  return () => {
    $smears.remove();
    $water.remove();
  };
}

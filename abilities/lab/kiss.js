// ===== Kiss: lipstick prints cover the card, every swipe wipes one off =====

import { t } from '../../helpers/i18n.js';
import { Random } from '../../helpers/seeded-random.js';
import {
  animateInOut,
  createImage,
  createLabel,
  createLayer,
  placeAt,
  randomBetween,
} from './effect-utils.js';

export const DURATION_MS = 7000;
export const ICON = '💋';
export const KEY = 'kiss';

const KISS_COUNT = 5;
const KISS_INTERVAL_MS = 330;
const SWIPE_DISTANCE = 0.15; // share of the card width
const WIPE_MS = 320;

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

// Calls onSwipe once per gesture. Short taps still reach the symbols.
function listenSwipes($card, onSwipe) {
  const listeners = new AbortController();
  const { signal } = listeners;
  let start = null;
  let isSwiped = false;

  $card.addEventListener(
    'pointerdown',
    (event) => {
      start = { x: event.clientX, y: event.clientY };
      isSwiped = false;
    },
    { signal },
  );
  window.addEventListener(
    'pointermove',
    (event) => {
      if (!start || isSwiped) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (Math.hypot(dx, dy) < $card.offsetWidth * SWIPE_DISTANCE) return;
      isSwiped = true;
      onSwipe(dx, dy);
    },
    { signal },
  );
  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(type, () => (start = null), { signal });
  }
  // A swipe that ends on the same symbol is not a tap
  $card.addEventListener(
    'click',
    (event) => {
      if (isSwiped) event.stopPropagation();
      isSwiped = false;
    },
    { signal, capture: true },
  );
  $card.style.touchAction = 'none';

  return () => {
    listeners.abort();
    $card.style.touchAction = '';
  };
}

export function animate($circle, state, onBreak) {
  const $card = $circle.parentElement;
  state.layout ??= createLayout();
  state.wiped ??= 0;
  const $layer = createLayer($circle, 'fx-kiss');
  const $tip = createLayer($card, 'fx-tip');
  if (!state.wiped) createLabel($tip, t('ability.wipeKiss'));

  const $$kisses = state.layout.map(({ size, hue, ...position }, i) => {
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
    return $kiss;
  });
  // After a card change: the wiped ones do not come back
  $$kisses.splice(0, state.wiped).forEach(($kiss) => $kiss.remove());

  const stopListening = listenSwipes($card, (dx, dy) => {
    // Only the prints that have already landed
    const landed =
      Math.floor((performance.now() - state.startedAt) / KISS_INTERVAL_MS) + 1;
    if (!state.active() || state.wiped >= Math.min(landed, KISS_COUNT)) return;
    state.wiped++;
    $tip.remove();

    const $kiss = $$kisses.shift();
    const length = Math.hypot(dx, dy);
    // Outer transform: the print itself is rotated
    $kiss
      .animate(
        [
          { opacity: 0.93, marginLeft: '0', marginTop: '0' },
          {
            opacity: 0,
            marginLeft: `${(dx / length) * 45}%`,
            marginTop: `${(dy / length) * 45}%`,
            filter: 'blur(8px)',
          },
        ],
        { duration: WIPE_MS, easing: 'ease-out', fill: 'forwards' },
      )
      .finished.then(() => {
        $kiss.remove();
        if (state.wiped === KISS_COUNT && state.active()) onBreak();
      });
  });
  state.startedAt ??= performance.now() - state.elapsed;

  return () => {
    stopListening();
    $layer.remove();
    $tip.remove();
  };
}

// ===== Tornado Ability =====

import { getEmojis, randomBetween, trackMatch } from './effect-utils.js';

export const DURATION_MS = 5000;
export const COOLDOWN_MS = 5000;
export const ICON = '🌪️';
export const KEY = 'tornado';

const SETTLE_MS = 150; // still symbols right before the end

const MATCH_SPIN = { turns: 8, delay: 0, end: DURATION_MS - SETTLE_MS };

export function animate($circle, state) {
  // Card spins — smooth deceleration
  $circle.animate(
    [
      { transform: `rotate(${0}deg) scale(1)` },
      { transform: `rotate(${360 * 7}deg) scale(1)` },
    ],
    {
      duration: DURATION_MS - SETTLE_MS,
      easing: 'cubic-bezier(0, 0.55, 0.1, 1)',
    },
  );

  // Blur + brightness
  $circle.animate(
    [
      { filter: 'blur(0px) brightness(1)' },
      { filter: 'blur(3px) brightness(1.2)', offset: 0.3 },
      { filter: 'blur(1px) brightness(0.9)', offset: 0.7 },
      { filter: 'blur(0px) brightness(1)' },
    ],
    { duration: DURATION_MS / 2 },
  );

  // Each emoji spins individually, makes whole turns and slows down to its own
  // angle. The match spins faster and settles last.
  const spins = getEmojis($circle).map(($el) => ({
    $el,
    baseRotate: parseFloat($el.style.rotate) || 0,
    turns: Math.random() < 0.5 ? 2 : 3,
    delay: Math.random() * DURATION_MS * 0.2,
    end: DURATION_MS * randomBetween(0.7, 0.86),
  }));
  return trackMatch($circle, state, (matchIndex) =>
    spins.map(({ $el, baseRotate, ...spin }, i) => {
      const { turns, delay, end } = i === matchIndex ? MATCH_SPIN : spin;
      return $el.animate(
        [
          { rotate: `${baseRotate - 360 * turns}deg` },
          { rotate: `${baseRotate}deg` },
        ],
        {
          duration: end - delay,
          delay,
          easing: 'cubic-bezier(0.3, 0.1, 0.2, 1)',
        },
      );
    }),
  );
}

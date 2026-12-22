// ===== Question: every symbol flips into a question mark =====

import {
  animateInOut,
  createImage,
  createLayer,
  getEmojis,
  placeAt,
} from './effect-utils.js';

export const DURATION_MS = 4500;
export const ICON = '❓';
export const KEY = 'question';

const FLIP_MS = 160;
const FLIP_INTERVAL_MS = 60;

export function animate($circle) {
  const $layer = createLayer($circle, 'fx-question');

  getEmojis($circle).forEach(($el, i) => {
    const start = i * FLIP_INTERVAL_MS;
    const $question = createImage(ICON);
    placeAt($question, {
      x: parseFloat($el.style.left),
      y: parseFloat($el.style.top),
      scale: $el.style.scale,
    });
    $layer.append($question);

    // The symbol stays under the mark and still can be tapped at random
    animateInOut(
      $el,
      { transform: 'scaleX(1)', opacity: 1 },
      { transform: 'scaleX(0.05)', opacity: 0 },
      { duration: DURATION_MS, start, enter: FLIP_MS, exit: FLIP_MS },
    );
    // Restore the tap area once the symbol is invisible
    $el.animate(
      [
        { transform: 'scaleX(1)', offset: 0 },
        { transform: 'scaleX(1)', offset: 1 },
      ],
      {
        delay: start + FLIP_MS,
        duration: DURATION_MS - start - FLIP_MS * 2,
      },
    );
    animateInOut(
      $question,
      { transform: 'scaleX(0)' },
      { transform: 'scaleX(1)' },
      {
        duration: DURATION_MS,
        start: start + FLIP_MS,
        enter: FLIP_MS,
        exit: FLIP_MS * 2,
      },
    );
  });
  return () => $layer.remove();
}

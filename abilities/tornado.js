// ===== Tornado Ability =====

export const DURATION_MS = 5000;
export const COOLDOWN_MS = 5000;
export const ICON = '🌪️';
export const KEY = 'tornado';

const SETTLE_MS = 150; // still symbols right before the end

export function animate($circle) {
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

  // Each emoji spins individually. Whatever the delay, it makes whole turns
  // and slows down to its own angle before the effect ends.
  const $$emojis = $circle.querySelectorAll('.emoji-item');
  $$emojis.forEach(($el) => {
    const baseRotate = parseFloat($el.style.rotate) || 0;
    const spinDeg = 360 * (Math.random() < 0.5 ? 2 : 3);
    const delay = Math.random() * DURATION_MS * 0.3;

    $el.animate(
      [
        { rotate: `${baseRotate - spinDeg}deg` },
        { rotate: `${baseRotate}deg` },
      ],
      {
        duration: DURATION_MS - delay - SETTLE_MS,
        delay,
        easing: 'cubic-bezier(0.3, 0.1, 0.2, 1)',
      },
    );
  });
}

// ===== Chest Lock =====
// Chains and a padlock over the chest, the same as in the lock debuff, but the
// only key fits at once.

import { createImage } from '../abilities/effect-utils.js';
import { drawChain, unwindChain } from '../abilities/lock.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const CHAINS = [
  { angle: 27, side: -1, count: 15 },
  { angle: -27, side: 1, count: 15 },
];
const KEY_FLY_MS = 480;
const KEY_TURN_MS = 320;
const FALL_MS = 750;

export const KEY_ICON = '🔑';
// Shares of the pictures
const KEYHOLE = { x: 0.5, y: 0.63 };
const KEY_TIP = { x: 0.17, y: 0.88 };
const KEY_SIZE = 0.95; // of the padlock

// angle: how steep the chains are, for things of another shape
export function createChestLock({ angle = CHAINS[0].angle } = {}) {
  const $lock = document.createElement('span');
  $lock.className = 'chest-lock';
  const $svg = document.createElementNS(SVG_NS, 'svg');
  $svg.setAttribute('viewBox', '0 0 100 100');
  $svg.append(
    ...CHAINS.map((chain) => drawChain({ ...chain, angle: angle * Math.sign(chain.angle) })),
  );
  $lock.append($svg, createImage('🔒', 'chest-padlock'));
  return $lock;
}

// The key flies from the button to the keyhole and turns
export async function unlockChest({ $lock, $buttonKey, $screen, pause }) {
  const $padlock = $lock.querySelector('.chest-padlock');
  const from = $buttonKey.getBoundingClientRect();
  const to = $padlock.getBoundingClientRect();
  const size = to.width * KEY_SIZE;
  const hole = {
    x: to.left + to.width * KEYHOLE.x,
    y: to.top + to.height * KEYHOLE.y,
  };

  const $key = createImage(KEY_ICON, 'chest-key');
  $key.style.cssText = `width:${size}px;left:${hole.x - size * KEY_TIP.x}px;top:${hole.y - size * KEY_TIP.y}px;transform-origin:${KEY_TIP.x * 100}% ${KEY_TIP.y * 100}%`;
  $screen.append($key);
  $buttonKey.style.visibility = 'hidden';

  // Everything is scaled around the tip, so find where the tip is on the button
  const startScale = from.width / size;
  const startX = from.left + from.width * KEY_TIP.x - hole.x;
  const startY = from.top + from.height * KEY_TIP.y - hole.y;
  $key.animate(
    [
      { transform: `translate(${startX}px, ${startY}px) scale(${startScale})` },
      {
        transform: `translate(${startX * 0.35 + size * 0.5}px, ${startY * 0.35}px) rotate(-30deg) scale(1.25)`,
        offset: 0.6,
      },
      { transform: 'scale(0.85)' },
    ],
    { duration: KEY_FLY_MS, easing: 'ease-in-out', fill: 'forwards' },
  );
  await pause(KEY_FLY_MS);

  const turn = { duration: KEY_TURN_MS, easing: 'ease-in-out', fill: 'forwards' };
  $key.animate(
    [{ transform: 'scale(0.85)' }, { transform: 'rotate(80deg) scale(0.85)' }],
    turn,
  );
  $padlock.animate(
    [
      { transform: 'none' },
      { transform: 'rotate(5deg)', offset: 0.6 },
      { transform: 'translateY(-8%) scale(1.2)' },
    ],
    turn,
  );
  await pause(KEY_TURN_MS);

  const fall = { duration: FALL_MS, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)', fill: 'forwards' };
  const animations = [
    ...[...$lock.querySelectorAll('svg > g')].flatMap(($chain, i) =>
      unwindChain($chain, CHAINS[i], i),
    ),
    $padlock.animate(
      [
        { transform: 'translateY(-8%) scale(1.2)', opacity: 1 },
        { opacity: 1, offset: 0.6 },
        { transform: 'translateY(330%) rotate(28deg)', opacity: 0 },
      ],
      fall,
    ),
    $key.animate(
      [
        { transform: 'rotate(80deg) scale(0.85)', opacity: 1 },
        { opacity: 1, offset: 0.5 },
        { transform: 'translateY(260%) rotate(170deg) scale(0.7)', opacity: 0 },
      ],
      fall,
    ),
  ];
  Promise.allSettled(animations.map(({ finished }) => finished)).then(() => {
    $lock.remove();
    $key.remove();
  });
}

// ===== Lock: chains cover the card, one of three keys opens them =====

import { t } from '../../helpers/i18n.js';
import {
  createImage,
  createLabel,
  createLayer,
  createShade,
  dropAndRemove,
  syncAnimations,
} from './effect-utils.js';

export const DURATION_MS = 10000;
export const ICON = '🔒';
export const KEY = 'lock';
export const LOCKS_INPUT = true;

const SVG_NS = 'http://www.w3.org/2000/svg';
const KEY_ICON = '🔑';
const KEY_COUNT = 3;
const KEY_FLY_MS = 280;
const OPEN_MS = 260;
const CHAINS = [
  [0, 14, 100, 62],
  [0, 62, 100, 14],
  [2, 38, 98, 38],
];
const LINK_LENGTH = 7;

function drawChain($svg, [x1, y1, x2, y2]) {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const count = Math.round(length / LINK_LENGTH);
  const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  for (let i = 0; i <= count; i++) {
    const f = i / count;
    const $link = document.createElementNS(SVG_NS, 'rect');
    // Links alternate: one faces the viewer, the next one is seen edge-on
    const height = i % 2 ? 1.6 : 5;
    const width = LINK_LENGTH + 2.4;
    $link.setAttribute('width', width);
    $link.setAttribute('height', height);
    $link.setAttribute('x', -width / 2);
    $link.setAttribute('y', -height / 2);
    $link.setAttribute('rx', height / 2);
    $link.setAttribute(
      'transform',
      `translate(${x1 + (x2 - x1) * f} ${y1 + (y2 - y1) * f}) rotate(${angle})`,
    );
    if (i % 2) $link.setAttribute('class', 'fx-link-edge');
    $svg.append($link);
    $link.animate([{ opacity: 0 }, { opacity: 1 }], {
      delay: f * 350,
      duration: 80,
      fill: 'backwards',
    });
  }
}

export function animate($circle, state, onBreak) {
  state.goodKey ??= Math.floor(Math.random() * KEY_COUNT);
  state.brokenKeys ??= new Set();
  const timers = [];
  let isBusy = false;

  const $layer = createLayer($circle.parentElement, 'fx-lock');
  createShade($layer);
  $layer.removeAttribute('aria-hidden');
  const $svg = document.createElementNS(SVG_NS, 'svg');
  $svg.setAttribute('viewBox', '0 0 100 100');
  $svg.setAttribute('aria-hidden', 'true');
  CHAINS.forEach((chain) => drawChain($svg, chain));

  const $lock = createImage(ICON, 'fx-padlock');
  $lock.animate(
    [
      { transform: 'scale(2.2)', opacity: 0 },
      { transform: 'scale(0.9)', opacity: 1, offset: 0.7 },
      { transform: 'scale(1)' },
    ],
    { delay: 300, duration: 260, fill: 'backwards' },
  );
  $layer.append($svg, $lock);
  const $label = createLabel($layer, t('ability.pickKey'));

  const $keys = document.createElement('div');
  $keys.className = 'fx-keys';
  $layer.append($keys);
  for (let i = 0; i < KEY_COUNT; i++) {
    const $key = document.createElement('button');
    $key.type = 'button';
    $key.setAttribute('aria-label', `${t('ability.key')} ${i + 1}`);
    // Two halves, so a wrong key can snap
    $key.append(createImage(KEY_ICON), createImage(KEY_ICON));
    $key.style.visibility = state.brokenKeys.has(i) ? 'hidden' : '';
    $key.addEventListener('click', (event) => {
      event.stopPropagation();
      useKey($key, i);
    });
    $keys.append($key);
  }
  syncAnimations($layer, state.elapsed);

  function useKey($key, index) {
    if (isBusy || state.brokenKeys.has(index) || !state.active()) return;
    isBusy = true;
    $label.hidden = true;
    const keyRect = $key.getBoundingClientRect();
    const lockRect = $lock.getBoundingClientRect();
    const x = lockRect.left + lockRect.width / 2 - keyRect.left - keyRect.width / 2;
    const y = lockRect.top + lockRect.height * 0.7 - keyRect.top - keyRect.height / 2;
    $key.animate(
      [{ transform: 'none' }, { transform: `translate(${x}px, ${y}px) scale(0.8)` }],
      { duration: KEY_FLY_MS, easing: 'ease-out', fill: 'forwards' },
    );
    timers.push(
      setTimeout(() => {
        if (index === state.goodKey) openLock($key);
        else breakKey($key, index);
      }, KEY_FLY_MS),
    );
  }

  function breakKey($key, index) {
    state.brokenKeys.add(index);
    isBusy = false;
    $lock.animate(
      [0, -9, 9, -6, 6, 0].map((angle) => ({ rotate: `${angle}deg` })),
      320,
    );
    [...$key.children].forEach(($half, i) => {
      const side = i ? 1 : -1;
      $half.animate(
        [
          { transform: 'none', opacity: 1 },
          {
            transform: `translate(${side * 70}%, 220%) rotate(${side * 140}deg)`,
            opacity: 0,
          },
        ],
        { duration: 550, easing: 'ease-in', fill: 'forwards' },
      );
    });
  }

  function openLock($key) {
    const turn = { duration: OPEN_MS, easing: 'ease-in-out', fill: 'forwards' };
    [...$key.children].forEach(($half) =>
      $half.animate([{ rotate: '0deg' }, { rotate: '90deg' }], turn),
    );
    $lock.animate(
      [{ transform: 'none' }, { transform: 'translateY(-6%) scale(1.25)' }],
      turn,
    );
    timers.push(
      setTimeout(() => {
        state.isBroken = true;
        onBreak();
      }, OPEN_MS),
    );
  }

  return () => {
    timers.forEach(clearTimeout);
    if (state.isBroken) dropAndRemove($layer);
    else $layer.remove();
  };
}

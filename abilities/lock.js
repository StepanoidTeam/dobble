// ===== Lock: chains cover the card, one of three keys opens them =====

import { t } from '../helpers/i18n.js';
import {
  createImage,
  createLabel,
  createLayer,
  createShade,
  getEmojis,
  getMatchIndex,
  syncAnimations,
} from './effect-utils.js';

export const DURATION_MS = 10000;
export const COOLDOWN_MS = 12000;
export const ICON = '🔒';
export const KEY = 'lock';
export const LOCKS_INPUT = true;

const SVG_NS = 'http://www.w3.org/2000/svg';
const KEY_ICON = '🔑';
const KEY_COUNT = 3;
const KEY_FLY_MS = 280;
const OPEN_MS = 260;
const LINK_COUNT = 23;
const LINK_LENGTH = 9.4; // % of the card, in the middle
const CARD_RADIUS = 51.5;
const CHAIN_DROP_MS = 420;
const CHAIN_INTERVAL_MS = 190;
const LOCK_DELAY_MS = 620;
const KEYS_DELAY_MS = 900;
const KEY_INTERVAL_MS = 120;
const UNWIND_MS = 750;
const UNWIND_INTERVAL_MS = 90;
const UNWIND_STEPS = 12;
const TURN_MS = 300;
// Each chain falls from its own side, all of them cross in the center.
// side: the end of the chain it is pulled off by when the lock opens
const CHAINS = [
  { angle: 45, from: [-95, -95], side: -1 },
  { angle: -45, from: [95, -95], side: 1 },
  { angle: 0, from: [0, -130], side: -1 },
];

// All chains turn a little, so that one of them always lies on the match.
// The match in the center is under the padlock anyway.
function getChainsTurn($circle) {
  const $match = getEmojis($circle)[getMatchIndex($circle)];
  if (!$match) return 0;
  const x = parseFloat($match.style.left) - 50;
  const y = parseFloat($match.style.top) - 50;
  if (Math.hypot(x, y) < 5) return 0;
  const angle = (Math.atan2(y, x) * 180) / Math.PI;
  // A chain is a line: the same after a half turn
  const turns = CHAINS.map((chain) => {
    const turn = (angle - chain.angle + 720) % 180;
    return turn > 90 ? turn - 180 : turn;
  });
  return turns.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a));
}

// Links get shorter and darker towards the rim, as if the chain goes
// around the card and closes behind it. Fewer links are bigger links.
export function drawChain({ angle, count = LINK_COUNT }) {
  const size = LINK_COUNT / count;
  const length = LINK_LENGTH * size;
  const $chain = document.createElementNS(SVG_NS, 'g');
  const $links = document.createElementNS(SVG_NS, 'g');
  $links.setAttribute('transform', `translate(50 50) rotate(${angle})`);
  for (let i = 0; i < count; i++) {
    const turn = (i / (count - 1) - 0.5) * Math.PI;
    const squeeze = Math.max(0.12, Math.cos(turn));
    // Links alternate: one faces the viewer, the next one is seen edge-on
    const isEdge = i % 2 === 1;
    const height = (isEdge ? 1.7 : 5.4) * size;
    const $link = document.createElementNS(SVG_NS, 'rect');
    $link.setAttribute('width', length);
    $link.setAttribute('height', height);
    $link.setAttribute('x', -length / 2);
    $link.setAttribute('y', -height / 2);
    $link.setAttribute('rx', height / 2);
    $link.setAttribute(
      'transform',
      `translate(${Math.sin(turn) * CARD_RADIUS} 0) scale(${squeeze} 1)`,
    );
    if (isEdge) $link.setAttribute('class', 'fx-link-edge');
    $link.style.filter = `brightness(${0.45 + squeeze * 0.6})`;
    $links.append($link);
  }
  $chain.append($links);
  return $chain;
}

function dropChain($chain, { from: [x, y] }, index) {
  $chain.animate(
    [
      {
        transform: `translate(${x}px, ${y}px) scale(1.5)`,
        opacity: 0,
        easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)',
      },
      { opacity: 1, offset: 0.3 },
      { transform: 'none', offset: 0.68 },
      { transform: `translate(${x * 0.03}px, ${y * 0.03}px)`, offset: 0.84 },
      { transform: 'none' },
    ],
    {
      delay: index * CHAIN_INTERVAL_MS,
      duration: CHAIN_DROP_MS,
      fill: 'backwards',
    },
  );
}

// The chain is pulled by one end: links slide over the card, straighten up
// behind its edge and fly away
export function unwindChain($chain, { side }, index) {
  const $$links = [...$chain.firstChild.children];
  return $$links.map(($link, i) => {
    const turn = (i / ($$links.length - 1) - 0.5) * Math.PI * side;
    const keyframes = Array.from({ length: UNWIND_STEPS + 1 }, (_, step) => {
      const position = turn + (step / UNWIND_STEPS) * Math.PI * 1.5;
      const beyond = Math.max(0, position - Math.PI / 2);
      const x = beyond ? 1 + beyond : Math.sin(position);
      const squeeze = beyond
        ? Math.min(1, 0.12 + beyond * 2)
        : Math.max(0.12, Math.cos(position));
      return {
        transform: `translate(${x * CARD_RADIUS * side}px, 0px) scale(${squeeze}, 1)`,
        opacity: Math.max(0, 1 - beyond / 1.1),
      };
    });
    return $link.animate(keyframes, {
      delay: index * UNWIND_INTERVAL_MS,
      duration: UNWIND_MS,
      easing: 'cubic-bezier(0.5, 0, 0.8, 0.8)',
      fill: 'both',
    });
  });
}

// Plays after the ability has ended, the card is already free
function removeOpenedLock($layer) {
  $layer.style.pointerEvents = 'none';
  const find = (selector) => $layer.querySelector(selector);
  const timing = { duration: UNWIND_MS, fill: 'forwards' };
  const animations = [
    ...[...find('svg').children].flatMap(($chain, i) =>
      unwindChain($chain, CHAINS[i], i),
    ),
    find('.fx-padlock').animate(
      [
        { transform: 'translateY(-6%) scale(1.25)', opacity: 1 },
        { opacity: 1, offset: 0.6 },
        { transform: 'translateY(330%) rotate(28deg) scale(1)', opacity: 0 },
      ],
      { ...timing, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
    ),
    find('.fx-shade').animate([{ opacity: 1 }, { opacity: 0 }], timing),
    find('.fx-keys').animate([{ opacity: 1 }, { opacity: 0 }], {
      ...timing,
      duration: UNWIND_MS / 3,
    }),
  ];
  Promise.allSettled(animations.map((animation) => animation.finished)).then(
    () => $layer.remove(),
  );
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
  $svg.style.rotate = `${getChainsTurn($circle)}deg`;
  state.retarget = () => {
    $svg.style.transition = `rotate ${TURN_MS}ms ease-out`;
    $svg.style.rotate = `${getChainsTurn($circle)}deg`;
  };
  CHAINS.forEach((chain, i) => {
    const $chain = drawChain(chain);
    $svg.append($chain);
    dropChain($chain, chain, i);
  });

  const $lock = createImage(ICON, 'fx-padlock');
  $lock.animate(
    [
      { transform: 'translateY(-330%)', opacity: 0, easing: 'ease-in' },
      { opacity: 1, offset: 0.2 },
      { transform: 'none', offset: 0.6 },
      { transform: 'translateY(-12%)', offset: 0.78, easing: 'ease-in' },
      { transform: 'none' },
    ],
    { delay: LOCK_DELAY_MS, duration: 480, fill: 'backwards' },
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
    $key.style.animationDelay = `${i * -600}ms`;
    $keys.append($key);
    // Keys float up from below
    $key.animate(
      [
        { transform: 'translateY(190%) scale(0.5)', opacity: 0 },
        { transform: 'translateY(-14%) scale(1.06)', opacity: 1, offset: 0.7 },
        { transform: 'none', opacity: 1 },
      ],
      {
        delay: KEYS_DELAY_MS + i * KEY_INTERVAL_MS,
        duration: 650,
        easing: 'ease-out',
        fill: 'backwards',
      },
    );
  }
  syncAnimations($layer, state.elapsed);

  function useKey($key, index) {
    if (isBusy || state.brokenKeys.has(index) || !state.active()) return;
    isBusy = true;
    $label.hidden = true;
    const keyRect = $key.getBoundingClientRect();
    const lockRect = $lock.getBoundingClientRect();
    const x =
      lockRect.left + lockRect.width / 2 - keyRect.left - keyRect.width / 2;
    const y =
      lockRect.top + lockRect.height * 0.7 - keyRect.top - keyRect.height / 2;
    $key.animate(
      [
        { transform: 'none' },
        { transform: `translate(${x}px, ${y}px) scale(0.8)` },
      ],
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
    if (state.isBroken) removeOpenedLock($layer);
    else $layer.remove();
  };
}

// ===== Kiss: lipstick prints cover the card, every swipe wipes one off =====

import { t } from '../helpers/i18n.js';
import { Random } from '../helpers/seeded-random.js';
import {
  animateInOut,
  createImage,
  createLabel,
  createLayer,
  getEmojis,
  getMatchIndex,
  listenSwipes,
  placeAt,
  randomBetween,
} from './effect-utils.js';

export const DURATION_MS = 7000;
export const COOLDOWN_MS = 8000;
export const ICON = '💋';
export const KEY = 'kiss';

const KISS_COUNT = 5;
const KISS_INTERVAL_MS = 330;
const WIPE_MS = 320;
const MOVE_MS = 300;
const CENTER_RADIUS = 12; // % of the card

// The last print to be wiped lies on the match, the others go evenly around the
// center. Big prints cover the whole card.
function createLayout(target) {
  const fromCenter = target && Math.hypot(target.x - 50, target.y - 50);
  const isCentral = target && fromCenter < CENTER_RADIUS;
  const turn =
    target && !isCentral
      ? Math.atan2(target.y - 50, target.x - 50)
      : Math.random() * Math.PI * 2;
  const others = Array.from({ length: KISS_COUNT - 1 }, (_, i) => {
    const step = isCentral ? i / (KISS_COUNT - 1) : (i + 1) / KISS_COUNT;
    return createKiss(turn + step * Math.PI * 2);
  });
  return [...Random.shuffle(others), { ...createKiss(turn), ...target }];
}

function createKiss(angle) {
  const distance = randomBetween(22, 28);
  return {
    x: 50 + Math.cos(angle) * distance,
    y: 50 + Math.sin(angle) * distance,
    rotate: randomBetween(-40, 40),
    size: randomBetween(44, 54),
    hue: randomBetween(-25, 12),
  };
}

function getMatchPosition($circle) {
  const $match = getEmojis($circle)[getMatchIndex($circle)];
  if (!$match) return null;
  return { x: parseFloat($match.style.left), y: parseFloat($match.style.top) };
}

export function animate($circle, state, onBreak) {
  const $card = $circle.parentElement;
  state.layout ??= createLayout(getMatchPosition($circle));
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
        start: ((i + 1) % KISS_COUNT) * KISS_INTERVAL_MS, // the last one lands first
        enter: 160,
        exit: 600,
        easing: 'cubic-bezier(0.3, 0, 0.2, 1.4)',
      },
    );
    return $kiss;
  });
  // After a card change: the wiped ones do not come back
  $$kisses.splice(0, state.wiped).forEach(($kiss) => $kiss.remove());

  // The print slides over to the new match
  state.retarget = () => {
    const position = getMatchPosition($circle);
    const $last = $$kisses.at(-1);
    if (!position || !$last) return;
    Object.assign(state.layout.at(-1), position);
    $last.style.transition = `left ${MOVE_MS}ms, top ${MOVE_MS}ms`;
    placeAt($last, position);
  };

  const stopListening = listenSwipes($card, (dx, dy) => {
    // Only the prints that have already landed
    const landed =
      Math.floor((performance.now() - state.startedAt) / KISS_INTERVAL_MS) + 1;
    const needed = Math.min(state.wiped + 2, KISS_COUNT);
    if (!state.active() || state.wiped >= KISS_COUNT || landed < needed) return;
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

// ===== Knight: a chess horse jumps from symbol to symbol =====

import { Random } from '../helpers/seeded-random.js';
import {
  createImage,
  createLayer,
  getEmojis,
  getMatchIndex,
} from './effect-utils.js';

export const DURATION_MS = 8000;
export const COOLDOWN_MS = 7000;
export const ICON = '♟️';
export const KEY = 'knight';
export const TRACKS_MATCH = true;

const JUMP_MS = 340;
const REST_MS = 330;
const SQUASH_MS = 200;
const TURN_MS = 90;
const LEAVE_MS = 350;
const JUMP_COUNT = Math.floor((DURATION_MS - LEAVE_MS) / (JUMP_MS + REST_MS));

// Visits every symbol before it comes back to one, the last jump is on the match
function createRoute(count, matchIndex) {
  if (!count) return []; // the waiting card has no symbols
  const route = [];
  const length = matchIndex < 0 ? JUMP_COUNT : JUMP_COUNT - 1;
  while (route.length < length) {
    const lap = Random.shuffle([...Array(count).keys()]);
    if (lap[0] === route.at(-1)) lap.push(lap.shift());
    route.push(...lap);
  }
  route.length = length;
  if (matchIndex < 0) return route;
  // never two jumps on the same symbol in a row
  if (route.at(-1) === matchIndex) {
    [route[length - 1], route[length - 3]] = [
      route[length - 3],
      route[length - 1],
    ];
  }
  return [...route, matchIndex];
}

export function animate($circle, state) {
  const $$emojis = getEmojis($circle);
  const matchIndex = getMatchIndex($circle);
  // The cards change after a win, then the horse needs a new target
  if (!state.route || state.matchIndex !== matchIndex) {
    state.matchIndex = matchIndex;
    state.route = createRoute($$emojis.length, matchIndex);
  }
  const $layer = createLayer($circle.parentElement, 'fx-knight');
  const $knight = document.createElement('div');
  const $figure = createImage(ICON);
  $knight.append($figure);
  $layer.append($knight);

  const off = (time) => Math.min(1, time / DURATION_MS);
  const path = [{ left: '-20%', top: '20%', offset: 0 }];
  // It looks the other way only when it jumps on the match
  const looks = [{ scale: '1 1', offset: 0 }];
  const hops = [{ transform: 'none', offset: 0 }];
  const landings = $$emojis.map(() => []);

  const addHop = (start) => {
    hops.push(
      { transform: 'none', offset: off(start), easing: 'ease-out' },
      {
        transform: 'translateY(-75%) rotate(-10deg) scale(1.15)',
        offset: off(start + JUMP_MS / 2),
        easing: 'ease-in',
      },
      { transform: 'scale(1.25, 0.72)', offset: off(start + JUMP_MS) },
      { transform: 'none', offset: off(start + JUMP_MS + 130) },
    );
  };

  state.route.forEach((index, i) => {
    const start = i * (JUMP_MS + REST_MS);
    const { left, top } = $$emojis[index].style;
    const { left: fromLeft, top: fromTop } = path.at(-1);
    path.push(
      { left: fromLeft, top: fromTop, offset: off(start) },
      { left, top, offset: off(start + JUMP_MS) },
    );
    const look = index === matchIndex ? '-1 1' : '1 1';
    looks.push(
      { scale: looks.at(-1).scale, offset: off(start) },
      { scale: look, offset: off(start + TURN_MS) },
    );
    addHop(start);
    landings[index].push(start + JUMP_MS);
  });

  // It stays on the last symbol and dissolves
  path.push({ ...path.at(-1), offset: 1 });
  looks.push({ ...looks.at(-1), offset: 1 });
  hops.push({ transform: 'none', offset: 1 });

  const animations = [
    $knight.animate(path, { duration: DURATION_MS, fill: 'forwards' }),
    $knight.animate(looks, { duration: DURATION_MS, fill: 'forwards' }),
    $figure.animate(hops, DURATION_MS),
    $layer.animate(
      [
        { opacity: 1 },
        { opacity: 1, offset: off(DURATION_MS - LEAVE_MS) },
        { opacity: 0 },
      ],
      { duration: DURATION_MS, fill: 'forwards' },
    ),
  ];
  for (const animation of animations) animation.currentTime = state.elapsed;

  // The symbol gets flattened under the hooves and springs back
  $$emojis.forEach(($el, i) => {
    if (!landings[i].length) return;
    const keyframes = landings[i].flatMap((time) => [
      { transform: 'none', offset: off(time - 30) },
      { transform: 'scale(1.35, 0.35)', offset: off(time) },
      { transform: 'scale(1.35, 0.35)', offset: off(time + REST_MS) },
      {
        transform: 'scale(0.9, 1.2)',
        offset: off(time + REST_MS + SQUASH_MS / 2),
      },
      { transform: 'none', offset: off(time + REST_MS + SQUASH_MS) },
    ]);
    $el.animate(
      [
        { transform: 'none', offset: 0 },
        ...keyframes,
        { transform: 'none', offset: 1 },
      ],
      DURATION_MS,
    );
  });
  return () => $layer.remove();
}

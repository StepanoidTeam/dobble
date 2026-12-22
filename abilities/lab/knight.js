// ===== Knight: a chess horse jumps from symbol to symbol =====

import { Random } from '../../helpers/seeded-random.js';
import { createImage, createLayer, getEmojis } from './effect-utils.js';

export const DURATION_MS = 8000;
export const ICON = '♟️';
export const KEY = 'knight';

const JUMP_MS = 340;
const REST_MS = 330;
const SQUASH_MS = 200;
const JUMP_COUNT = Math.floor(DURATION_MS / (JUMP_MS + REST_MS)) - 1;

// Visits every symbol before it comes back to one
function createRoute(count) {
  const route = [];
  while (route.length < JUMP_COUNT) {
    const lap = Random.shuffle([...Array(count).keys()]);
    if (lap[0] === route.at(-1)) lap.push(lap.shift());
    route.push(...lap);
  }
  return route.slice(0, JUMP_COUNT);
}

export function animate($circle, state) {
  const $$emojis = getEmojis($circle);
  state.route ??= createRoute($$emojis.length);
  const $layer = createLayer($circle.parentElement, 'fx-knight');
  const $knight = document.createElement('div');
  const $figure = createImage(ICON);
  $knight.append($figure);
  $layer.append($knight);

  const off = (time) => Math.min(1, time / DURATION_MS);
  const path = [{ left: '-20%', top: '20%', offset: 0 }];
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
    addHop(start);
    landings[index].push(start + JUMP_MS);
  });

  const exit = state.route.length * (JUMP_MS + REST_MS);
  path.push({ ...path.at(-1), offset: off(exit) });
  path.push({ left: '120%', top: '10%', offset: off(exit + JUMP_MS) });
  path.push({ left: '120%', top: '10%', offset: 1 });
  addHop(exit);
  hops.push({ transform: 'none', offset: 1 });

  const animations = [
    $knight.animate(path, { duration: DURATION_MS, fill: 'forwards' }),
    $figure.animate(hops, DURATION_MS),
  ];
  for (const animation of animations) animation.currentTime = state.elapsed;

  // The symbol gets flattened under the hooves and springs back
  $$emojis.forEach(($el, i) => {
    if (!landings[i].length) return;
    const keyframes = landings[i].flatMap((time) => [
      { transform: 'none', offset: off(time - 30) },
      { transform: 'scale(1.35, 0.35)', offset: off(time) },
      { transform: 'scale(1.35, 0.35)', offset: off(time + REST_MS) },
      { transform: 'scale(0.9, 1.2)', offset: off(time + REST_MS + SQUASH_MS / 2) },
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

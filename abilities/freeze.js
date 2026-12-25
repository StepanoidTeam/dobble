import { t } from '../helpers/i18n.js';
import { getEmojiImageUrl } from '../emojis/emoji-images.js';
import {
  animateInOut,
  getEmojis,
  getSymbolElement,
  trackMatch,
} from './effect-utils.js';

export const DURATION_MS = 5000;
export const COOLDOWN_MS = 10000;
export const ICON = '❄️';
export const KEY = 'freeze';
export const LOCKS_INPUT = true;
export const HITS = 5;

const FLAKE_COUNT = 16;
const GLINT_COUNT = 6;
const FLAKES_FADE_MS = 400;

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

// Snow falls over the card and around it for the whole effect
function createSnow($card, elapsed) {
  const $snow = document.createElement('div');
  $snow.className = 'ice-snow';
  $snow.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < FLAKE_COUNT; i++) {
    const $flake = document.createElement('img');
    $flake.src = getEmojiImageUrl(ICON, 'classicSet');
    $flake.alt = '';
    $flake.style.left = ((i + Math.random()) / FLAKE_COUNT) * 100 + '%';
    $flake.style.width = randomBetween(6, 13) + '%';
    $snow.append($flake);

    const fall = randomBetween(1700, 3000);
    const sway = randomBetween(30, 90) * (i % 2 ? 1 : -1);
    const turn = randomBetween(90, 260) * (i % 2 ? 1 : -1);
    const frames = [0, 0.25, 0.5, 0.75, 1].map((f) => ({
      top: -12 + f * 124 + '%',
      transform:
        'translateX(' + Math.sin(f * Math.PI * 2) * sway + '%) rotate(' + turn * f + 'deg)',
      opacity: f === 0 || f === 1 ? 0 : 1,
    }));
    $flake.animate(frames, {
      duration: fall,
      delay: randomBetween(0, 1500),
      iterations: Infinity,
      fill: 'backwards',
    }).currentTime = elapsed;
  }
  $card.append($snow);
  return $snow;
}

// Sunlight twinkles at random points of the ice
function addGlints($ice) {
  for (let i = 0; i < GLINT_COUNT; i++) {
    const $glint = document.createElement('b');
    const [x, y] = point(50, 50, (i / GLINT_COUNT) * Math.PI * 2 + Math.random(), randomBetween(16, 40));
    $glint.style.left = x + '%';
    $glint.style.top = y + '%';
    $glint.style.width = randomBetween(9, 17) + '%';
    $glint.style.animationDelay = -randomBetween(0, 1900) + 'ms';
    $ice.append($glint);
  }
}

function point(x, y, angle, radius) {
  return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
}

// A small star fracture at the actual impact point. Later hits reach farther.
function fracture(x, y, hit) {
  let path = '';
  for (let i = 0; i < 6; i++) {
    const angle = (i + Math.random() * 0.65) * Math.PI / 3;
    const length = (12 + hit * 7) * (0.6 + Math.random() * 0.6);
    const a = point(x, y, angle + 0.18, length * 0.33);
    const b = point(x, y, angle - 0.1, length * 0.52);
    const c = point(x, y, angle, length * 0.73);
    path += 'M' + [x, y] + 'L' + [a, b, c, point(x, y, angle - 0.09, length)].join(' ');
    if (i % 2) path += 'M' + b + 'L' + point(...b, angle - 0.9, length * 0.25);
  }
  return path;
}

// Eight interlocking rim pieces and a central piece. Give each a separate
// rotation and parabolic flight, leaving the card underneath intact.
function shatter($card) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const $burst = document.createElement('div');
  $burst.className = 'ice-burst';
  $card.append($burst);
  const angles = [0, 0.63, 1.5, 2.4, 3.05, 3.89, 4.66, 5.6, Math.PI * 2];
  const inner = angles.slice(0, -1).map((a) => point(50, 50, a + 0.18, 9 + Math.random() * 14));
  const pieces = inner.map((p, i) => [
    p, point(50, 50, angles[i], 64), point(50, 50, angles[i + 1], 64), inner[(i + 1) % 8],
  ]);
  pieces.push(inner);
  const flights = pieces.map((polygon, i) => {
    const $piece = document.createElement('div');
    $piece.className = 'ice-shard';
    $piece.style.clipPath = 'polygon(' + polygon.map(([x, y]) => x + '% ' + y + '%').join(',') + ')';
    $burst.append($piece);
    const angle = angles[i] + 0.35;
    const [cx, cy] = i === 8 ? [50, 50] : point(50, 50, angle, 32);
    $piece.style.transformOrigin = cx + '% ' + cy + '%';
    const [dx, dy] = point(0, -25, angle, 35 + Math.random() * 32);
    const spin = Math.random() * 200 - 100;
    const frames = Array.from({ length: 13 }, (_, j) => {
      const f = j / 12;
      const y = dy * f + 82 * f * f;
      return {
        transform: 'translate(' + dx * f + '%, ' + y + '%) rotate(' + spin * f + 'deg) rotateX(' + 110 * f + 'deg)',
        opacity: Math.min(1, (1 - f) * 2.2),
      };
    });
    return $piece.animate(frames, { duration: 550 + Math.random() * 170, fill: 'forwards' }).finished;
  });
  Promise.allSettled(flights).then(() => $burst.remove());
}

export function animate($circle, state, onBreak) {
  const $card = $circle.parentElement;
  const $ice = document.createElement('button');
  $ice.type = 'button';
  $ice.className = 'ice-shell';
  $ice.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"></svg>';
  const $cracks = $ice.querySelector('svg');
  // Outside the ice, so it does not cover the symbols
  const $label = document.createElement('span');
  $label.className = 'card-label';
  state.hits ??= 0;
  const refresh = () => {
    $label.textContent = t('ability.breakIce') + ' · ' + state.hits + '/' + HITS;
  };
  refresh();
  const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!isCalm) addGlints($ice);
  $card.append($ice, $label);
  const $snow = isCalm ? null : createSnow($card, state.elapsed);
  const melt = $ice.animate(
    [{ opacity: 0 }, { opacity: 1, offset: 0.05 }, { opacity: 1, offset: 0.82 }, { opacity: 0 }],
    { duration: DURATION_MS, fill: 'forwards' },
  );
  melt.currentTime = state.elapsed;
  // The symbols fade under the ice. AbilityPlayback syncs and cancels this one.
  const clear = { filter: 'saturate(1) blur(0px)' };
  const frozen = { filter: 'saturate(0.35) blur(1.5px)' };
  $circle.animate(
    [clear, { ...frozen, offset: 0.05 }, { ...frozen, offset: 0.82 }, clear],
    { duration: DURATION_MS },
  );
  // The ice is the thickest over the match
  const stopTracking = trackMatch($circle, state, (matchIndex) =>
    getEmojis($circle).map(($el, i) => {
      const isMatch = i === matchIndex;
      return animateInOut(
        getSymbolElement($el),
        { opacity: 1, filter: 'blur(0em) brightness(1)' },
        isMatch
          ? { opacity: 0.3, filter: 'blur(0.07em) brightness(1.5)' }
          : { opacity: 0.85, filter: 'blur(0em) brightness(1.1)' },
        {
          duration: DURATION_MS,
          end: DURATION_MS - (isMatch ? 0 : 400),
          enter: 250,
          exit: 700,
        },
      );
    }),
  );
  $ice.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!state.active() || melt.currentTime >= DURATION_MS) return;
    const rect = $ice.getBoundingClientRect();
    const x = event.detail ? (event.clientX - rect.left) * 100 / rect.width : 50;
    const y = event.detail ? (event.clientY - rect.top) * 100 / rect.height : 50;
    state.hits++;
    refresh();
    const $path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    $path.setAttribute('d', fracture(x, y, state.hits));
    $cracks.append($path);
    const $spark = document.createElement('i');
    $spark.style.left = x + '%';
    $spark.style.top = y + '%';
    $ice.append($spark);
    $spark.animate([{ scale: 0.2 }, { scale: 1.6, opacity: 0 }], 260)
      .finished.then(() => $spark.remove());
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      $card.animate(
        [{ scale: 1 }, { scale: 0.956, rotate: '-1deg' }, { scale: 1.012, rotate: '0.6deg' }, { scale: 1 }],
        { duration: 170, easing: 'ease-out' },
      );
    }
    if (state.hits === HITS) {
      shatter($card);
      onBreak();
    }
  });
  return () => {
    stopTracking();
    $ice.remove();
    $label.remove();
    // the last flakes melt in the air
    $snow
      ?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FLAKES_FADE_MS, fill: 'forwards' })
      .finished.then(() => $snow.remove());
  };
}

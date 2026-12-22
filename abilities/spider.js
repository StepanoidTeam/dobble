// ===== Spider: a web covers the card, swipe to cut it =====

import { t } from '../helpers/i18n.js';
import {
  createImage,
  createLabel,
  createLayer,
  createShade,
  dropAndRemove,
  getEmojis,
  getMatchIndex,
  getSegmentDistance,
  randomBetween,
  syncAnimations,
} from './effect-utils.js';

export const DURATION_MS = 10000;
export const COOLDOWN_MS = 12000;
export const ICON = '🕷️';
export const KEY = 'spider';
export const LOCKS_INPUT = true;
export const TRACKS_MATCH = true;

const SVG_NS = 'http://www.w3.org/2000/svg';
const SPOKES = 12;
const RINGS = 6;
const WEAVE_MS = 700;
const CRAWL_MS = 450;
const BLADE_RADIUS = 6; // % of the card
const CUT_SHARE_TO_BREAK = 0.6;

// ===== Web geometry, in % of the card =====

function createThreads() {
  const angles = Array.from(
    { length: SPOKES },
    (_, i) => ((i + randomBetween(-0.22, 0.22)) / SPOKES) * Math.PI * 2,
  );
  const node = (spoke, ring) => {
    const radius = (ring / RINGS) * 51;
    const angle = angles[spoke % SPOKES];
    return [50 + Math.cos(angle) * radius, 50 + Math.sin(angle) * radius];
  };
  const threads = [];
  for (let spoke = 0; spoke < SPOKES; spoke++) {
    for (let ring = 1; ring <= RINGS; ring++) {
      const inner = node(spoke, ring - 1);
      const outer = node(spoke, ring);
      const next = node(spoke + 1, ring);
      threads.push(createThread(inner, outer, 0, ring));
      threads.push(createThread(outer, next, 0.16, ring));
    }
  }
  return threads;
}

// sag pulls the thread to the center of the web
function createThread(from, to, sag, ring) {
  const middle = [0, 1].map((axis) => {
    const value = (from[axis] + to[axis]) / 2;
    return value + (50 - value) * sag;
  });
  return {
    path: `M${from}Q${middle} ${to}`,
    points: [from, middle, to],
    ring,
    isCut: false,
  };
}

// ===== Effect =====

function cutThread($thread) {
  $thread
    .animate(
      [
        { transform: 'none', opacity: 1 },
        {
          transform: `translate(${randomBetween(-6, 6)}px, 22px) rotate(${randomBetween(-30, 30)}deg)`,
          opacity: 0,
        },
      ],
      { duration: 350, easing: 'ease-in', fill: 'forwards' },
    )
    .finished.then(() => $thread.remove());
}

export function animate($circle, state, onBreak) {
  state.threads ??= createThreads();
  const $layer = createLayer($circle.parentElement, 'fx-spider');
  createShade($layer);

  const $svg = document.createElementNS(SVG_NS, 'svg');
  $svg.setAttribute('viewBox', '0 0 100 100');
  const $$threads = state.threads.map(({ path, ring, isCut }) => {
    if (isCut) return null;
    const $thread = document.createElementNS(SVG_NS, 'path');
    $thread.setAttribute('d', path);
    $svg.append($thread);
    $thread.animate([{ opacity: 0 }, { opacity: 1 }], {
      delay: (ring / RINGS) * WEAVE_MS,
      duration: 150,
      fill: 'backwards',
    });
    return $thread;
  });
  $layer.append($svg);

  // The spider weaves from the center to the edge, then stops on the match
  const $spider = createImage(ICON, 'fx-spider-body');
  $layer.append($spider);
  const spiral = Array.from({ length: 13 }, (_, i) => {
    const f = i / 12;
    const angle = f * Math.PI * 3 - Math.PI * 0.25;
    return {
      left: `${50 + Math.cos(angle) * 40 * f}%`,
      top: `${50 + Math.sin(angle) * 40 * f}%`,
      rotate: `${(angle * 180) / Math.PI + 180}deg`,
      offset: (f * WEAVE_MS) / (WEAVE_MS + CRAWL_MS),
    };
  });
  const $match = getEmojis($circle)[getMatchIndex($circle)];
  const { left, top } = $match?.style ?? spiral.at(-1);
  $spider.animate([...spiral, { left, top, rotate: '720deg' }], {
    duration: WEAVE_MS + CRAWL_MS,
    fill: 'forwards',
  });
  const $label = createLabel($layer, t('ability.cutWeb'));
  syncAnimations($layer, state.elapsed);

  let last = null;
  const getPoint = (event) => {
    const rect = $svg.getBoundingClientRect();
    return [
      ((event.clientX - rect.left) * 100) / rect.width,
      ((event.clientY - rect.top) * 100) / rect.height,
    ];
  };

  function addBladeTrail(from, to) {
    const $trail = document.createElementNS(SVG_NS, 'path');
    $trail.setAttribute('class', 'fx-blade');
    $trail.setAttribute('d', `M${from}L${to}`);
    $svg.append($trail);
    $trail
      .animate([{ opacity: 1 }, { opacity: 0 }], 260)
      .finished.then(() => $trail.remove());
  }

  function handleMove(event) {
    if (!last || !state.active()) return;
    const point = getPoint(event);
    addBladeTrail(last, point);
    state.threads.forEach((thread, i) => {
      if (thread.isCut) return;
      const isTouched = thread.points.some(
        (threadPoint) =>
          getSegmentDistance(threadPoint, last, point) < BLADE_RADIUS,
      );
      if (!isTouched) return;
      thread.isCut = true;
      $label.hidden = true;
      cutThread($$threads[i]);
    });
    last = point;

    const cutCount = state.threads.filter((thread) => thread.isCut).length;
    if (cutCount / state.threads.length >= CUT_SHARE_TO_BREAK) {
      last = null;
      state.isBroken = true;
      onBreak();
    }
  }

  $layer.addEventListener('pointerdown', (event) => {
    $layer.setPointerCapture(event.pointerId);
    last = getPoint(event);
  });
  $layer.addEventListener('pointermove', handleMove);
  for (const type of ['pointerup', 'pointercancel']) {
    $layer.addEventListener(type, () => (last = null));
  }

  return () => {
    if (state.isBroken) dropAndRemove($layer);
    else $layer.remove();
  };
}

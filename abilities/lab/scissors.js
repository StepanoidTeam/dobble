// ===== Scissors: the card is cut into pieces that drift apart =====

import {
  animateInOut,
  createImage,
  createLayer,
  getEmojis,
  randomBetween,
  syncAnimations,
} from './effect-utils.js';

export const DURATION_MS = 8000;
export const ICON = '✂️';
export const KEY = 'scissors';

const SVG_NS = 'http://www.w3.org/2000/svg';
const BLADES_ANGLE_DEG = -123; // where the blades look in the picture
const CUT_MS = 420;
const DRIFT_MS = 600;
const JOIN_MS = 450;
const DRIFT_DISTANCE = 9; // % of the card
const MAX_TURN_DEG = 9;

// ===== Geometry, in % of the card =====

function createCuts() {
  const base = Math.random() * Math.PI;
  return [0, 1, 2].map((i) => {
    const angle = base + (i * Math.PI) / 3 + randomBetween(-0.2, 0.2);
    // Shifted from the center, so three lines leave a piece in the middle
    const shift = randomBetween(7, 12);
    return {
      x: 50 - Math.sin(angle) * shift,
      y: 50 + Math.cos(angle) * shift,
      dx: Math.cos(angle),
      dy: Math.sin(angle),
    };
  });
}

function getSide(cut, [x, y]) {
  return (x - cut.x) * cut.dy - (y - cut.y) * cut.dx;
}

// The part of the polygon on one side of the cut
function clip(polygon, cut, sign) {
  const result = [];
  polygon.forEach((point, i) => {
    const next = polygon[(i + 1) % polygon.length];
    const a = getSide(cut, point) * sign;
    const b = getSide(cut, next) * sign;
    if (a >= 0) result.push(point);
    if (a * b < 0) {
      const f = a / (a - b);
      result.push([
        point[0] + (next[0] - point[0]) * f,
        point[1] + (next[1] - point[1]) * f,
      ]);
    }
  });
  return result;
}

function createPieces(cuts) {
  // A 24-gon instead of a square keeps the centers of the pieces honest
  const card = Array.from({ length: 24 }, (_, i) => {
    const angle = (i / 24) * Math.PI * 2;
    return [50 + Math.cos(angle) * 51, 50 + Math.sin(angle) * 51];
  });
  let polygons = [card];
  for (const cut of cuts) {
    polygons = polygons
      .flatMap((polygon) => [clip(polygon, cut, 1), clip(polygon, cut, -1)])
      .filter((polygon) => polygon.length > 2);
  }
  return polygons.map((polygon) => {
    const x = polygon.reduce((sum, p) => sum + p[0], 0) / polygon.length - 50;
    const y = polygon.reduce((sum, p) => sum + p[1], 0) / polygon.length - 50;
    const length = Math.hypot(x, y) || 1;
    const distance = Math.min(1, length / 18) * DRIFT_DISTANCE;
    return {
      polygon,
      dx: (x / length) * distance,
      dy: (y / length) * distance,
      turn: randomBetween(-MAX_TURN_DEG, MAX_TURN_DEG),
    };
  });
}

// ===== Effect =====

// Pieces are copies: pass the tap to the real symbol and mirror its reaction
function forwardTap(event, $circle) {
  const $copy = event.target.closest('.emoji-item');
  if (!$copy) return;
  const $original = getEmojis($circle).find(
    ($el) => $el.dataset.symbol === $copy.dataset.symbol,
  );
  $original?.click();
  for (const name of ['correct', 'wrong']) {
    if (!$original?.classList.contains(name)) continue;
    $copy.classList.add(name);
    $copy.addEventListener(
      'animationend',
      () => $copy.classList.remove(name),
      { once: true },
    );
  }
}

// Steps instead of a fade: pieces replace the card in one frame
function showBetween($el, start, end) {
  $el.animate(
    [
      { opacity: start ? 0 : 1, offset: 0 },
      { opacity: start ? 0 : 1, offset: (start || end) / DURATION_MS },
      { opacity: start ? 1 : 0, offset: (start || end) / DURATION_MS },
      { opacity: start ? 1 : 0, offset: 1 },
    ],
    { duration: DURATION_MS },
  );
}

export function animate($circle, state) {
  state.cuts ??= createCuts();
  state.pieces ??= createPieces(state.cuts);
  const cutEnd = state.cuts.length * CUT_MS;

  // Outside the circle, otherwise its edge would hide the drifting pieces
  const $layer = createLayer($circle.parentElement, 'fx-scissors');

  for (const { polygon, dx, dy, turn } of state.pieces) {
    const $piece = document.createElement('div');
    $piece.className = 'fx-piece';
    const $copy = $circle.cloneNode(true);
    $copy.style.clipPath = `polygon(${polygon.map(([x, y]) => `${x}% ${y}%`).join(',')})`;
    $piece.append($copy);
    $layer.append($piece);
    showBetween($piece, cutEnd, DURATION_MS);
    animateInOut(
      $piece,
      { transform: 'none' },
      { transform: `translate(${dx}%, ${dy}%) rotate(${turn}deg)` },
      { duration: DURATION_MS, start: cutEnd, enter: DRIFT_MS, exit: JOIN_MS },
    );
  }

  const $cuts = document.createElementNS(SVG_NS, 'svg');
  $cuts.setAttribute('class', 'fx-cuts');
  $cuts.setAttribute('viewBox', '0 0 100 100');
  $layer.append($cuts);
  showBetween($cuts, 0, cutEnd);
  // The whole card stays visible until the last cut
  showBetween($circle, 0, cutEnd);

  state.cuts.forEach(({ x, y, dx, dy }, i) => {
    const $line = document.createElementNS(SVG_NS, 'path');
    $line.setAttribute('d', `M${x - dx * 55} ${y - dy * 55}L${x + dx * 55} ${y + dy * 55}`);
    $line.setAttribute('pathLength', 1);
    $line.setAttribute('stroke-dasharray', '1 1');
    $cuts.append($line);
    $line.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
      delay: i * CUT_MS + CUT_MS * 0.1,
      duration: CUT_MS * 0.8,
      fill: 'both',
    });

    const $scissors = createImage(ICON, 'fx-scissors-tool');
    $scissors.style.rotate = `${(Math.atan2(dy, dx) * 180) / Math.PI - BLADES_ANGLE_DEG}deg`;
    $layer.append($scissors);
    const at = (distance) => ({
      left: `${x + dx * distance}%`,
      top: `${y + dy * distance}%`,
    });
    const start = (i * CUT_MS) / DURATION_MS;
    const end = ((i + 1) * CUT_MS) / DURATION_MS;
    $scissors.animate(
      [
        { ...at(-65), opacity: 0, offset: 0 },
        { ...at(-65), opacity: 0, offset: start },
        { ...at(-55), opacity: 1, offset: start + (end - start) * 0.1 },
        { ...at(55), opacity: 1, offset: end - (end - start) * 0.1 },
        { ...at(65), opacity: 0, offset: end },
        { ...at(65), opacity: 0, offset: 1 },
      ],
      { duration: DURATION_MS },
    );
  });

  syncAnimations($layer, state.elapsed);
  $layer.addEventListener('click', (event) => forwardTap(event, $circle));
  return () => $layer.remove();
}

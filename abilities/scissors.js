// ===== Scissors: the card is cut into pieces that drift apart =====

import {
  animateInOut,
  createImage,
  createLayer,
  getEmojis,
  randomBetween,
  syncAnimations,
  trackMatch,
} from './effect-utils.js';

export const DURATION_MS = 8000;
export const COOLDOWN_MS = 8000;
export const ICON = '✂️';
export const KEY = 'scissors';

const SVG_NS = 'http://www.w3.org/2000/svg';
const BLADES_ANGLE_DEG = -123; // where the blades look in the picture
const CUT_MS = 420;
const DRIFT_MS = 600;
const JOIN_MS = 450;
const DRIFT_DISTANCE = 9; // % of the card
const MAX_TURN_DEG = 9;
// The piece with the match goes farther and comes back last
const MATCH_DRIFT = 1.45;
const MATCH_TURN_DEG = 14;
const EARLY_MS = 500;
const CUT_ATTEMPTS = 4000;
const MAX_CUT_SHIFT = 26;

// ===== Geometry, in % of the card =====

// Radius of a symbol with scale 1: --emoji-size is 16.25% of the container
// and the circle takes 85% of it
const SYMBOL_RADIUS = 16.25 / 0.85 / 2;

function getSymbolDiscs($circle) {
  return getEmojis($circle).map(($el) => ({
    x: parseFloat($el.style.left),
    y: parseFloat($el.style.top),
    radius: SYMBOL_RADIUS * (parseFloat($el.style.scale) || 1),
  }));
}

function createCut(angle, shift) {
  return {
    x: 50 - Math.sin(angle) * shift,
    y: 50 + Math.cos(angle) * shift,
    dx: Math.cos(angle),
    dy: Math.sin(angle),
  };
}

// Negative when the cut touches a symbol
function getClearance(cut, discs) {
  return Math.min(
    ...discs.map(({ x, y, radius }) => Math.abs(getSide(cut, [x, y])) - radius),
  );
}

// Tries many random sets of three cuts. The best one goes between the symbols
// and leaves something on every piece.
function createCuts(discs) {
  let best = null;
  for (let i = 0; i < CUT_ATTEMPTS; i++) {
    const base = Math.random() * Math.PI;
    const cuts = [0, 1, 2].map((j) =>
      createCut(
        base + (j * Math.PI) / 3 + randomBetween(-0.35, 0.35),
        randomBetween(-MAX_CUT_SHIFT, MAX_CUT_SHIFT),
      ),
    );
    const clearance = cuts
      .map((cut) => Math.min(1, getClearance(cut, discs)))
      .reduce((sum, value) => sum + value, 0);
    const sides = new Set(
      discs.map(({ x, y }) =>
        cuts.map((cut) => getSide(cut, [x, y]) > 0).join(),
      ),
    );
    const score = clearance * 2 + sides.size;
    if (!best || score > best.score) best = { cuts, score };
  }
  return best.cuts;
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
    $copy.addEventListener('animationend', () => $copy.classList.remove(name), {
      once: true,
    });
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

function isOnPiece($el, { polygon }, cuts) {
  const symbol = [parseFloat($el.style.left), parseFloat($el.style.top)];
  const center = [0, 1].map(
    (axis) => polygon.reduce((sum, p) => sum + p[axis], 0) / polygon.length,
  );
  return cuts.every(
    (cut) => getSide(cut, symbol) > 0 === getSide(cut, center) > 0,
  );
}

function driftApart($part, { dx, dy, turn }, cutEnd, isMatch) {
  const far = isMatch ? MATCH_DRIFT : 1;
  const angle = isMatch ? Math.sign(turn) * MATCH_TURN_DEG : turn;
  return animateInOut(
    $part,
    { transform: 'none' },
    { transform: `translate(${dx * far}%, ${dy * far}%) rotate(${angle}deg)` },
    {
      duration: DURATION_MS,
      start: cutEnd,
      end: DURATION_MS - (isMatch ? 0 : EARLY_MS),
      enter: DRIFT_MS,
      exit: JOIN_MS,
    },
  );
}

export function animate($circle, state) {
  state.cuts ??= createCuts(getSymbolDiscs($circle));
  state.pieces ??= createPieces(state.cuts);
  const cutEnd = state.cuts.length * CUT_MS;

  // Outside the circle, otherwise its edge would hide the drifting pieces
  const $layer = createLayer($circle.parentElement, 'fx-scissors');

  // Paper goes first and is clipped. Symbols lie above all the paper and are
  // never clipped: each one stays whole on the piece that holds its center.
  const $paper = $circle.cloneNode(true);
  const $$symbols = getEmojis($paper);
  $$symbols.forEach(($el) => $el.remove());
  const papers = [];
  const holders = [];
  for (const piece of state.pieces) {
    const $piece = document.createElement('div');
    $piece.className = 'fx-piece';
    const $copy = $paper.cloneNode(true);
    $piece.append($copy);
    $copy.style.clipPath = `polygon(${piece.polygon.map(([x, y]) => `${x}% ${y}%`).join(',')})`;
    papers.push($piece);

    const $holder = document.createElement('div');
    $holder.className = 'fx-piece-symbols';
    $holder.append(
      ...$$symbols.filter(($el) => isOnPiece($el, piece, state.cuts)),
    );
    holders.push($holder);
    for (const $part of [$piece, $holder]) {
      showBetween($part, cutEnd, DURATION_MS);
    }
  }
  $layer.append(...papers, ...holders);
  const $$emojis = getEmojis($circle);
  const stopTracking = trackMatch($circle, state, (matchIndex) => {
    const $match = $$emojis[matchIndex];
    return state.pieces.flatMap((piece, i) => {
      const isMatch = !!$match && isOnPiece($match, piece, state.cuts);
      return [papers[i], holders[i]].map(($part) =>
        driftApart($part, piece, cutEnd, isMatch),
      );
    });
  });

  const $cuts = document.createElementNS(SVG_NS, 'svg');
  $cuts.setAttribute('class', 'fx-cuts');
  $cuts.setAttribute('viewBox', '0 0 100 100');
  $layer.append($cuts);
  showBetween($cuts, 0, cutEnd);
  // The whole card stays visible until the last cut
  showBetween($circle, 0, cutEnd);

  state.cuts.forEach(({ x, y, dx, dy }, i) => {
    const $line = document.createElementNS(SVG_NS, 'path');
    $line.setAttribute(
      'd',
      `M${x - dx * 55} ${y - dy * 55}L${x + dx * 55} ${y + dy * 55}`,
    );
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
  return () => {
    stopTracking();
    $layer.remove();
  };
}

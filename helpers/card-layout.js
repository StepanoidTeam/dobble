// ===== Card Layout =====
// Where the symbols stand on a round card and how big they are. Every symbol
// has a round collider. Colliders grow together until they touch each other or
// the rim, so few symbols become large and nothing overlaps.
// All the numbers are in % of the diameter of the white circle.

const CARD_RADIUS = 50;
// --emoji-size is 16.25% of the card container, the circle takes 85% of it
export const SYMBOL_RADIUS = 16.25 / 0.85 / 2;
// Corners of a turned picture stick out of its inner circle
export const COLLIDER_SHARE = 1.1;
const GAP = 1.6; // between colliders and from the rim
const SMALLEST_SHARE = 0.72; // the smallest symbol of a card against the largest one
// Full cards get some air, otherwise the symbols are pressed together
const FILL = { 3: 0.94, 4: 0.94, 5: 0.94, 6: 0.93, 7: 0.92, 8: 0.92 };
const SEARCH_STEPS = 22;

// Angles which neighbours on the rim need, or null if there is no room
function placeRing(radii) {
  const distances = radii.map((radius) => CARD_RADIUS - GAP - radius);
  if (Math.min(...distances) <= 0) return null;
  const angles = radii.map((radius, i) => {
    const next = (i + 1) % radii.length;
    const [a, b] = [distances[i], distances[next]];
    const apart = radius + radii[next] + GAP;
    return Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - apart * apart) / (2 * a * b))));
  });
  const free = 2 * Math.PI - angles.reduce((sum, angle) => sum + angle, 0);
  if (free < 0) return null;
  // Three circles around the centre: the check above looks only at neighbours
  return { distances, angles: angles.map((angle) => angle + free / radii.length) };
}

function tryLayout(shares, size, hasCenter) {
  const radii = shares.map((share) => share * size);
  const ringRadii = hasCenter ? radii.slice(0, -1) : radii;
  const ring = placeRing(ringRadii);
  if (!ring) return null;
  if (hasCenter) {
    const room = Math.min(...ring.distances.map((distance, i) => distance - ringRadii[i]));
    if (radii.at(-1) + GAP > room) return null;
  }
  return { radii, ...ring };
}

function findLargest(shares, hasCenter) {
  let low = 0;
  let high = CARD_RADIUS;
  for (let i = 0; i < SEARCH_STEPS; i++) {
    const middle = (low + high) / 2;
    if (tryLayout(shares, middle, hasCenter)) low = middle;
    else high = middle;
  }
  return { size: low, hasCenter };
}

// random() gives a number from 0 to 1 for every symbol.
// turn: from -0.5 to 0.5 of the step between neighbours on the rim. Only the
// places turn around the centre, the symbols themselves stay upright.
// Returns [{ x, y, angleDeg, scale }], the one in the centre is the last.
export function layoutCard(count, random, turn = 0) {
  const shares = Array.from(
    { length: count },
    () => SMALLEST_SHARE + random() * (1 - SMALLEST_SHARE),
  );
  // A few symbols fit better around an empty centre
  const best = [false, true]
    .filter((hasCenter) => !hasCenter || count > 3)
    .map((hasCenter) => findLargest(shares, hasCenter))
    .reduce((a, b) => (b.size > a.size ? b : a));
  const { radii, distances, angles } = tryLayout(shares, best.size, best.hasCenter);
  const fill = FILL[count] ?? 0.9;

  const step = (2 * Math.PI) / distances.length;
  let angle = -Math.PI / 2 + turn * step;
  const places = distances.map((distance, i) => {
    const place = {
      x: 50 + distance * Math.cos(angle),
      y: 50 + distance * Math.sin(angle),
      // Heads to the centre
      angleDeg: (angle * 180) / Math.PI - 90,
    };
    angle += angles[i];
    return place;
  });
  if (best.hasCenter) places.push({ x: 50, y: 50, angleDeg: 0 });
  return places.map((place, i) => ({
    ...place,
    scale: (radii[i] * fill) / COLLIDER_SHARE / SYMBOL_RADIUS,
  }));
}

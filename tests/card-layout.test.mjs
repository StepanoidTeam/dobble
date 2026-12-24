import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutCard, SYMBOL_RADIUS, COLLIDER_SHARE } from '../helpers/card-layout.js';
import { SeededRandom } from '../helpers/seeded-random.js';

const average = (numbers) => numbers.reduce((sum, n) => sum + n, 0) / numbers.length;

function makeCards(count) {
  return Array.from({ length: 400 }, (_, seed) => {
    const rng = new SeededRandom(seed * 7919 + count);
    return layoutCard(count, () => rng.random(), rng.random() - 0.5).map((place) => ({
      ...place,
      radius: place.scale * SYMBOL_RADIUS * COLLIDER_SHARE,
    }));
  });
}

for (let count = 3; count <= 8; count++) {
  test(`${count} symbols never overlap and stay on the card`, () => {
    for (const card of makeCards(count)) {
      assert.equal(card.length, count);
      card.forEach((a, i) => {
        assert.ok(Math.hypot(a.x - 50, a.y - 50) + a.radius < 49.5, 'on the card');
        for (const b of card.slice(i + 1)) {
          assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.radius + b.radius, 'no overlap');
        }
      });
    }
  });
}

test('the fewer symbols, the larger they are', () => {
  const sizes = [3, 4, 5, 6, 7, 8].map((count) =>
    average(makeCards(count).flat().map(({ scale }) => scale)),
  );
  console.log(sizes.map((size) => size.toFixed(2)).join(' '));
  sizes.slice(1).forEach((size, i) => assert.ok(size < sizes[i]));
});

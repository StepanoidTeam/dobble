import test from 'node:test';
import assert from 'node:assert/strict';
import { WheelPointer, TOUCH_START_DEG, TOUCH_END_DEG, getPegLean, pickStop } from '../helpers/wheel-pointer.js';

// One slow turn past a single peg out of eight
function turn(fps) {
  const pointer = new WheelPointer(8, 22.5);
  const leans = [];
  const ms = 1000 / fps;
  for (let time = 0; time < 1500; time += ms) {
    const at = (t) => Math.min(t, 1000) * 0.045;
    pointer.update(at(time), at(time + ms), ms);
    leans.push(pointer.lean);
  }
  return { pointer, leans };
}

test('a peg pushes the pointer along the wheel, then it swings back and stops', () => {
  const { pointer, leans } = turn(60);
  assert.ok(Math.max(...leans) > 30);
  assert.ok(Math.min(...leans) < -5, 'swings past the middle');
  assert.ok(pointer.isStill);
});

test('the motion does not depend on the refresh rate', () => {
  assert.ok(Math.abs(Math.max(...turn(60).leans) - Math.max(...turn(120).leans)) < 6);
});

test('the pointer never leaves its limits at full speed', () => {
  const pointer = new WheelPointer(8, 22.5);
  for (let deg = 0; deg < 3000; deg += 24) {
    pointer.update(deg, deg + 24, 16);
    assert.ok(Math.abs(pointer.lean) <= 58);
  }
});

test('pegs hold the pointer only near the top', () => {
  assert.ok(TOUCH_START_DEG < 0 && TOUCH_START_DEG > -6, `${TOUCH_START_DEG}`);
  assert.ok(TOUCH_END_DEG > 5 && TOUCH_END_DEG < 14, `${TOUCH_END_DEG}`);
});

test('the wheel stops with a free pointer inside the won sector', () => {
  for (const withRollback of [false, true]) {
    for (let i = 0; i < 2000; i++) {
      const { offset, overshoot } = pickStop(45, withRollback);
      const lastPeg = 22.5 - offset;
      const nextPeg = -22.5 - offset;
      assert.ok(Math.abs(offset) < 22.5);
      assert.equal(getPegLean(lastPeg), null);
      assert.equal(getPegLean(nextPeg), null);
      if (!withRollback) {
        assert.equal(overshoot, 0);
        continue;
      }
      // The next peg bends the pointer, but does not slip under it
      const peak = nextPeg + overshoot;
      assert.ok(getPegLean(peak) > 25 && peak < TOUCH_END_DEG);
    }
  }
});

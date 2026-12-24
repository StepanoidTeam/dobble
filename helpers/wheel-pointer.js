// ===== Wheel Pointer =====
// The pegs on the rim push the pointer aside, it slips off and springs back.
// Units: the wheel is drawn in a 240 × 240 box, see spin-wheel.html.
// Angles of pegs are clockwise from the top, the pointer leans by a positive
// angle when its tip goes along with the wheel, to the right.

const PEG_ORBIT = 104; // from the centre of the wheel to a peg
const PIVOT_ORBIT = 117; // from the centre of the wheel to the pointer's axis
const POINTER_LENGTH = 24;
const TOUCH_GAP = 5; // radius of a peg + half the width of the pointer
const MAX_LEAN = 58;

const SPRING = 55; // rad/s, how fast the pointer comes back
const DAMPING = 0.3; // 1 — no swinging at all
const STEP_MS = 1;

const toDeg = (rad) => (rad * 180) / Math.PI;
const toRad = (deg) => (deg * Math.PI) / 180;

// How far a peg holds the pointer, or null when they do not touch
export function getPegLean(pegDeg) {
  const x = PEG_ORBIT * Math.sin(toRad(pegDeg));
  const y = PIVOT_ORBIT - PEG_ORBIT * Math.cos(toRad(pegDeg));
  const distance = Math.hypot(x, y);
  if (distance > POINTER_LENGTH) return null;
  const lean = toDeg(Math.atan2(x, y) + Math.asin(TOUCH_GAP / distance));
  return lean > 0 ? Math.min(lean, MAX_LEAN) : null;
}

// Between these angles a peg touches the pointer. The wheel must not stop
// there: it would be unclear which sector has won.
export const TOUCH_START_DEG = findEdge(-15);
export const TOUCH_END_DEG = findEdge(15);

function findEdge(from) {
  const step = -Math.sign(from) * 0.05;
  let deg = from;
  while (getPegLean(deg) === null) deg += step;
  return deg;
}

// ===== Where the wheel stops =====
const GAP_DEG = 1; // between a peg and the pointer that hangs straight
// How far past the top the last peg gets before it is thrown back. It would
// slip under the pointer after TOUCH_END_DEG.
const ROLLBACK_PEG_MIN_DEG = 4;
const ROLLBACK_PEG_MAX_DEG = 8;

// offset: from the centre of the won sector to the pointer
// overshoot: how far the wheel goes too far and then rolls back
export function pickStop(sectorDeg, withRollback, random = Math.random) {
  const max = sectorDeg / 2 - TOUCH_END_DEG - GAP_DEG;
  const min = -sectorDeg / 2 - TOUCH_START_DEG + GAP_DEG;

  if (withRollback) {
    const offset = min + random() * 2;
    const pegAtRest = -sectorDeg / 2 - offset;
    const pegAtPeak =
      ROLLBACK_PEG_MIN_DEG +
      random() * (ROLLBACK_PEG_MAX_DEG - ROLLBACK_PEG_MIN_DEG);
    return { offset, overshoot: pegAtPeak - pegAtRest };
  }

  // ** 0.5 — soft bias toward edges (current)
  // ** 0.3 — stronger bias toward edges
  // ** 1   — uniform (no bias)
  const t = random() ** 0.5;
  const sign = random() < 0.5 ? -1 : 1;
  return {
    offset: (max + min) / 2 + (sign * t * (max - min)) / 2,
    overshoot: 0,
  };
}

export class WheelPointer {
  lean = 0; // degrees
  speed = 0; // degrees per second

  // pegOffset: angle of the first peg on the wheel
  constructor(pegCount, pegOffset) {
    this.pegStep = 360 / pegCount;
    this.pegOffset = pegOffset;
  }

  getWheelLean(wheelDeg) {
    const { pegStep, pegOffset } = this;
    const turn = (((wheelDeg + pegOffset) % pegStep) + pegStep) % pegStep;
    // The nearest peg: a bit after the top or a bit before it
    return getPegLean(turn > pegStep / 2 ? turn - pegStep : turn);
  }

  // Small steps, so that no peg is missed and any screen gives the same motion
  update(fromDeg, toDeg, ms) {
    const steps = Math.max(1, Math.ceil(ms / STEP_MS));
    const dt = ms / steps / 1000;
    for (let i = 1; i <= steps; i++) {
      const pull = SPRING * SPRING * this.lean + 2 * DAMPING * SPRING * this.speed;
      this.speed -= pull * dt;
      let lean = this.lean + this.speed * dt;

      const held = this.getWheelLean(fromDeg + ((toDeg - fromDeg) * i) / steps);
      if (held !== null && lean < held) {
        this.speed = Math.max(0, (held - this.lean) / dt);
        lean = held;
      }
      if (Math.abs(lean) > MAX_LEAN) {
        lean = Math.sign(lean) * MAX_LEAN;
        this.speed = 0;
      }
      this.lean = lean;
    }
  }

  get isStill() {
    return Math.abs(this.lean) < 0.3 && Math.abs(this.speed) < 10;
  }

  reset() {
    this.lean = 0;
    this.speed = 0;
  }
}

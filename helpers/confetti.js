// ===== Confetti Effect =====
// Every launch picks a random preset unless one is passed.
// Physics runs in seconds, so the speed is the same on 60 Hz and 120 Hz screens.
// Test page: confetti-test.html

import { Random } from './seeded-random.js';

export const CONFETTI_PRESETS = {
  // two cannons in the bottom corners
  cannons: { count: 90, power: 1, fall: 0.3, sway: 1, size: 1 },
  // one burst in all directions
  burst: { count: 80, power: 1, fall: 0.3, sway: 1, size: 1 },
  // calm fall from above
  rain: { count: 80, power: 1, fall: 0.3, sway: 1.4, size: 1 },
};

const DRAG = 2.2; // 1/s, how fast the air stops a particle
const MAX_FRAME_SECONDS = 1 / 30; // no jumps after a background tab
const SIZE_MIN_PX = 18;
const SIZE_MAX_PX = 34;
const FADE_FROM = 0.85; // share of the screen height

// ===== Spritesheet =====
const SPRITE_COLS = 7;
const SPRITE_ROWS = 4;
const SPRITE_CELL = 50;
const SPRITE_TOTAL = SPRITE_COLS * SPRITE_ROWS;
const SPRITE_URL = './images/confetti.png';
// Paper squares flip in the air, stars and notes only swing
const PAPER_SPRITES = new Set([0, 1, 2, 7, 9, 11, 12, 13, 14, 17, 18, 24, 25]);

let $canvas = null;
let ctx = null;
let particles = [];
let animationId = null;
let lastFrameTime = 0;
let timeScale = 1;
let spriteSheet = null;

function ensureSpriteSheet() {
  if (spriteSheet) return;
  spriteSheet = new Image();
  spriteSheet.src = SPRITE_URL;
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

// ===== Emitters =====
// Return the start position (px), velocity (px/s) and delay (s)

const EMITTERS = {
  cannons(index, w, h, power) {
    const side = index % 2 ? 1 : -1;
    return {
      x: side < 0 ? 0 : w,
      y: h,
      vx: -side * randomBetween(0.15, 1.7) * w * power,
      vy: -randomBetween(1.2, 2.7) * h * power,
      delay: randomBetween(0, 0.25),
    };
  },

  burst(index, w, h, power) {
    const angle = Math.random() * Math.PI * 2;
    // sqrt spreads particles evenly over the disc, not in its center
    const speed = Math.sqrt(Math.random()) * 1.7 * power;
    return {
      x: w / 2,
      y: h * 0.42,
      vx: Math.cos(angle) * speed * Math.min(w, h),
      vy: (Math.sin(angle) * speed - 0.5 * power) * Math.min(w, h),
      delay: 0,
    };
  },

  rain(index, w, h) {
    return {
      x: Math.random() * w,
      y: -SIZE_MAX_PX,
      vx: 0,
      vy: h * 0.4,
      delay: randomBetween(0, 2),
    };
  },
};

function createParticle(preset, index, options) {
  const { innerWidth: w, innerHeight: h } = window;
  const spriteIndex = Math.floor(Math.random() * SPRITE_TOTAL);
  const isPaper = PAPER_SPRITES.has(spriteIndex);

  return {
    ...EMITTERS[preset](index, w, h, options.power),
    // every piece falls at its own pace, so the crowd spreads out
    fallSpeed: options.fall * randomBetween(0.7, 1.35) * h,
    size: options.size * randomBetween(SIZE_MIN_PX, SIZE_MAX_PX),
    spriteIndex,
    age: 0,
    swayWidth: options.sway * randomBetween(8, 26),
    swaySpeed: randomBetween(2, 4.5),
    swayPhase: Math.random() * Math.PI * 2,
    rotation: Math.random() * Math.PI * 2,
    rotationSpeed: randomBetween(-1, 1) * (isPaper ? 3 : 1.5),
    flipSpeed: isPaper ? randomBetween(4, 9) : 0,
  };
}

function ensureCanvas() {
  if ($canvas) return;
  $canvas = document.createElement('canvas');
  $canvas.id = '$confettiCanvas';
  $canvas.style.cssText =
    'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:3;';
  document.body.appendChild($canvas);
  ctx = $canvas.getContext('2d');
}

function resize() {
  if (!$canvas) return;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  $canvas.width = window.innerWidth * ratio;
  $canvas.height = window.innerHeight * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function moveParticle(p, seconds) {
  if (p.delay > 0) {
    p.delay -= seconds;
    return;
  }
  // Air drag: the shot slows down quickly, then the piece flutters down evenly
  const slowdown = Math.exp(-DRAG * seconds);
  p.vx *= slowdown;
  p.vy = p.fallSpeed + (p.vy - p.fallSpeed) * slowdown;
  p.x += p.vx * seconds;
  p.y += p.vy * seconds;
  p.rotation += p.rotationSpeed * seconds;
  p.age += seconds;
}

function drawParticle(p, h) {
  if (p.delay > 0 || !spriteSheet.complete || !spriteSheet.naturalWidth) return;

  const swayIn = Math.min(1, p.age); // no sideways jump at the start
  const swing = Math.sin(p.swayPhase + p.age * p.swaySpeed);
  const fade = p.vy > 0 ? (p.y / h - FADE_FROM) / (1 - FADE_FROM) : 0;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, 1 - fade));
  ctx.translate(p.x + swing * p.swayWidth * swayIn, p.y);
  ctx.rotate(p.rotation + swing * 0.3);
  ctx.scale(1, Math.cos(p.age * p.flipSpeed));
  ctx.drawImage(
    spriteSheet,
    (p.spriteIndex % SPRITE_COLS) * SPRITE_CELL,
    Math.floor(p.spriteIndex / SPRITE_COLS) * SPRITE_CELL,
    SPRITE_CELL,
    SPRITE_CELL,
    -p.size / 2,
    -p.size / 2,
    p.size,
    p.size,
  );
  ctx.restore();
}

function tick(now) {
  const seconds =
    Math.max(0, Math.min(MAX_FRAME_SECONDS, (now - lastFrameTime) / 1000)) *
    timeScale;
  lastFrameTime = now;

  const { innerWidth: w, innerHeight: h } = window;
  ctx.clearRect(0, 0, w, h);

  for (const p of particles) {
    moveParticle(p, seconds);
    drawParticle(p, h);
  }
  particles = particles.filter((p) => p.vy < 0 || p.y < h);

  if (particles.length === 0) {
    stopConfetti();
    return;
  }
  animationId = requestAnimationFrame(tick);
}

export function launchConfetti({
  preset = Random.sample(Object.keys(CONFETTI_PRESETS)),
  speed = 1,
  ...overrides
} = {}) {
  stopConfetti();
  ensureCanvas();
  ensureSpriteSheet();
  resize();

  const options = { ...CONFETTI_PRESETS[preset], ...overrides };
  timeScale = speed;
  particles = Array.from({ length: options.count }, (_, index) =>
    createParticle(preset, index, options),
  );

  window.addEventListener('resize', resize);
  lastFrameTime = performance.now();
  animationId = requestAnimationFrame(tick);
}

export function stopConfetti() {
  cancelAnimationFrame(animationId);
  animationId = null;
  particles = [];
  ctx?.clearRect(0, 0, window.innerWidth, window.innerHeight);
  window.removeEventListener('resize', resize);
}

// todo(vmyshko): for debug
window.launchConfetti = launchConfetti;

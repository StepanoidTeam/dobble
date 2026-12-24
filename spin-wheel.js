// ===== Spin Wheel Module =====
import { initI18n } from './helpers/i18n.js';
import { renderEmojiHtml } from './helpers/ui-utils.js';
import { launchConfetti } from './helpers/confetti.js';
import {
  WheelPointer,
  pickStop,
} from './helpers/wheel-pointer.js';

const EMOJI_SET_KEY = 'classicSet';

// ===== Sector Config =====
// The colour must differ from the picture on it and from both neighbours
const SECTORS = [
  { color: '#ff5fa2', emoji: '💎', value: 500, label: '+500' },
  { color: '#a45cf5', emoji: '🪙', value: 200, label: '+200' },
  { color: '#ffd02e', emoji: '🟣', value: 150, label: '+150' },
  { color: '#4fd06b', emoji: '🎁', value: 50, label: '+50' },
  { color: '#3fa9ff', emoji: '🗝️', value: 1, label: '+1' },
  { color: '#ff5c5c', emoji: '⚡️', value: 50, label: '+50' },
  { color: '#3fdcc8', emoji: '💩', value: 100, label: '+100' },
  { color: '#ff9a2e', emoji: '🐱', value: 1, label: '+1' },
];

// ===== State =====
let currentRotationDeg = 0;
let spinning = false;

// ===== Animation Config =====
const SPIN_DURATION = 5000; // ms
const ROLLBACK_DURATION = 700; // ms
// How often the last peg stops the wheel and throws it back. This changes only
// the show: the prize is picked before that.
const ROLLBACK_CHANCE = 0.3;

// easeOutQuart: fast start, long gentle deceleration
function easeOut(t) {
  return 1 - (1 - t) ** 4;
}

function easeInOut(t) {
  return (1 - Math.cos(Math.PI * t)) / 2;
}

// ===== Pointer =====
const SECTOR_DEG = 360 / SECTORS.length;
const pointer = new WheelPointer(SECTORS.length, SECTOR_DEG / 2);

function drawPointer() {
  $wheelPointer.style.rotate = `${-pointer.lean}deg`;
}

// ===== Motion blur =====
const MAX_BLUR_PX = 2.5;
const BLUR_IN_MS = 200;

// The blur follows the speed of the wheel, the slope of easeOut()
function playBlur() {
  const getBlur = (progress) => `blur(${MAX_BLUR_PX * (1 - progress) ** 3}px)`;
  const blurIn = BLUR_IN_MS / SPIN_DURATION;
  const keyframes = [0.1, 0.2, 0.3, 0.4, 0.5, 0.65, 0.8, 1].map((offset) => ({
    offset,
    filter: getBlur(offset),
  }));
  $wheelRotor.animate(
    [
      { offset: 0, filter: 'blur(0px)' },
      { offset: blurIn, filter: getBlur(blurIn) },
      ...keyframes,
    ],
    { duration: SPIN_DURATION },
  );
}

// ===== Spin Animation (rAF) =====
function animateSpin(startDeg, totalDelta, overshoot, onComplete) {
  const duration = SPIN_DURATION + (overshoot ? ROLLBACK_DURATION : 0);
  let startTime = null;
  let lastTime = 0;
  let lastDeg = startDeg;

  function frame(now) {
    startTime ??= now;
    const dt = Math.min(now - (lastTime || now), 100); // cap for tab-switch
    lastTime = now;
    const elapsed = now - startTime;
    const spinProgress = Math.min(elapsed / SPIN_DURATION, 1);
    const rollProgress = Math.min(
      Math.max(0, elapsed - SPIN_DURATION) / ROLLBACK_DURATION,
      1,
    );

    const deg =
      startDeg +
      (totalDelta + overshoot) * easeOut(spinProgress) -
      overshoot * easeInOut(rollProgress);
    $wheelRotor.style.rotate = `${deg}deg`;
    $wheelHub.style.rotate = `${deg}deg`;
    pointer.update(lastDeg, deg, dt);
    drawPointer();
    lastDeg = deg;

    // The wheel has stopped, but the pointer may still be swinging
    if (elapsed < duration || !pointer.isStill) {
      requestAnimationFrame(frame);
      return;
    }
    pointer.reset();
    drawPointer();
    onComplete();
  }

  requestAnimationFrame(frame);
  playBlur();
}

// ===== Hub =====
// The spiral unwinds clockwise, like the wheel turns, so it seems to pull
// everything into the centre.
function buildHub() {
  const TURNS = 2.6;
  const PITCH = 26; // between two turns, the hub is 100 wide
  const STEPS = 90;
  const points = Array.from({ length: STEPS + 1 }, (_, i) => {
    const turn = (i / STEPS) * TURNS;
    const angle = turn * 2 * Math.PI;
    const x = 50 + PITCH * turn * Math.cos(angle);
    const y = 50 + PITCH * turn * Math.sin(angle);
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  $wheelHub.innerHTML = `<svg viewBox="0 0 100 100"><path d="M${points.join('L')}" /></svg>`;
}

// ===== Build Wheel =====
function buildWheel(sectors) {
  const count = sectors.length;
  const sectorDeg = 360 / count;

  const pegs = sectors
    .map((_, i) => {
      const rotation = (i + 0.5) * sectorDeg;
      return `<circle cx="120" cy="16" r="3" transform="rotate(${rotation} 120 120)" />`;
    })
    .join('');
  $wheelRotor.innerHTML = `<svg class="spin-wheel-pegs" viewBox="0 0 240 240" aria-hidden="true">${pegs}</svg>`;

  // SVG wedge path: a sector from center-bottom of the slice element
  // The slice element is 50% width of the rotor, 50% height, anchored at bottom-center.
  // We draw a wedge inside a viewBox that spans the sector angle.
  // viewBox: the slice is a tall strip from center to edge.
  // Wedge half-angle = sectorDeg/2
  const halfAngle = sectorDeg / 2;
  const halfRad = (halfAngle * Math.PI) / 180;
  // In a unit circle, the wedge from -halfAngle to +halfAngle:
  // left point: (sin(-half), -cos(-half)) = (-sin(half), -cos(half))
  // right point: (sin(half), -cos(half))
  // tip at origin (0, 0), arc at radius 1
  const sx = Math.sin(halfRad);
  const cy = Math.cos(halfRad);
  // Scale to viewBox 100x100 where origin is at (50, 100) — bottom center
  const R = 100; // radius in viewBox units
  const ox = 50; // origin x
  const oy = 100; // origin y (bottom)
  const x1 = ox - sx * R;
  const y1 = oy - cy * R;
  const x2 = ox + sx * R;
  const y2 = oy - cy * R;
  const largeArc = sectorDeg > 180 ? 1 : 0;

  const wedgePath = `M ${ox} ${oy} L ${x1} ${y1} A ${R} ${R} 0 ${largeArc} 1 ${x2} ${y2} Z`;

  sectors.forEach((sector, i) => {
    const $slice = document.createElement('div');
    $slice.className = 'spin-wheel-sector';
    $slice.style.rotate = `${i * sectorDeg}deg`;

    $slice.innerHTML = `
      <svg class="spin-wheel-sector-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d="${wedgePath}" fill="${sector.color}" />
      </svg>
      <div class="spin-wheel-sector-label">
        ${renderEmojiHtml(sector.emoji, EMOJI_SET_KEY, 'spin-wheel-label-emoji')}
        <span class="spin-wheel-label-value">${sector.label}</span>
      </div>
    `;

    $wheelRotor.appendChild($slice);
  });

  console.log(`🎰 wheel built: ${count} sectors`);
}

// ===== Spin Logic =====
function spin() {
  if (spinning) return;
  spinning = true;
  $btnSpin.disabled = true;
  $spinResult.hidden = true;

  const winnerIndex = Math.floor(Math.random() * SECTORS.length);
  const sector = SECTORS[winnerIndex];

  // CSS rotate(D) spins clockwise. The pointer is at the top (0°).
  // Sector i is centered at i * SECTOR_DEG, so to land on it:
  // D % 360 = 360 - (i * SECTOR_DEG + offset).
  const withRollback = Math.random() < ROLLBACK_CHANCE;
  const { offset, overshoot } = pickStop(SECTOR_DEG, withRollback);
  const targetMod = (360 - (winnerIndex * SECTOR_DEG + offset) + 360) % 360;

  // add 3-5 full spins
  const fullSpins = 360 * (3 + Math.floor(Math.random() * 3));
  const currentMod = currentRotationDeg % 360;
  const delta = fullSpins + ((targetMod - currentMod + 360) % 360);

  currentRotationDeg += delta;

  animateSpin(currentRotationDeg - delta, delta, overshoot, () => {
    spinning = false;
    $btnSpin.disabled = false;
    showResult(sector);
    console.log(`🎰 result: ${sector.emoji} ${sector.label}`);
  });
}

// ===== Show Result =====
const RESULT_MS = 3500;
let resultTimer = null;

function showResult(sector) {
  $spinResultEmoji.innerHTML = renderEmojiHtml(
    sector.emoji,
    EMOJI_SET_KEY,
    'spin-wheel-label-emoji',
  );
  $spinResultText.textContent = sector.label;
  $spinResult.classList.remove('is-leaving');
  $spinResult.hidden = false;
  launchConfetti({ preset: 'cannons' });

  clearTimeout(resultTimer);
  resultTimer = setTimeout(hideResult, RESULT_MS);
}

function hideResult() {
  clearTimeout(resultTimer);
  if ($spinResult.hidden) return;
  $spinResult.classList.add('is-leaving');
}

// ===== Init =====
function init() {
  initI18n();
  buildWheel(SECTORS);
  buildHub();
  bindEvents();
  console.log('🎰 spin wheel ready');
}

function bindEvents() {
  $btnSpin.addEventListener('click', spin);
  $spinResult.addEventListener('click', hideResult);
  $spinResult.addEventListener('animationend', (e) => {
    if (e.animationName === 'result-out') $spinResult.hidden = true;
  });
}

init();

// ===== Shared Helpers for Lab Abilities =====

import { getEmojiImageUrl } from '../emojis/emoji-images.js';

export function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

export function getEmojis($circle) {
  return [...$circle.querySelectorAll('.emoji-item')];
}

// Filters go to the picture, not to the whole item: otherwise they would hide
// the green or red glow of a tap. Native emoji are bare text and get a wrapper.
export function getSymbolElement($item) {
  if ($item.firstElementChild) return $item.firstElementChild;
  const $text = document.createElement('span');
  $text.className = 'fx-native-symbol';
  $text.append(...$item.childNodes);
  $item.append($text);
  return $text;
}

// Index of the symbol that is also on the other card, -1 if there is none
export function getMatchIndex($circle) {
  // There is no second card in the menu
  const $$cards =
    $circle
      .closest('.game-area')
      ?.querySelectorAll('.card-deck, .card-player') ?? [];
  const $other = [...$$cards].find(($card) => !$card.contains($circle));
  if (!$other) return -1;
  const symbols = new Set(
    getEmojis($other.$circle).map(($el) => $el.dataset.symbol),
  );
  return getEmojis($circle).findIndex(($el) => symbols.has($el.dataset.symbol));
}

// Every debuff hides the match a little better than the other symbols.
// play(matchIndex) starts the animations that depend on it and returns them.
// When the match becomes another one, they continue with it from the same moment.
export function trackMatch($circle, state, play) {
  const startedAt = performance.now() - state.elapsed;
  let animations = play(getMatchIndex($circle));
  state.retarget = () => {
    for (const animation of animations) animation.cancel();
    animations = play(getMatchIndex($circle));
    for (const animation of animations) {
      animation.currentTime = performance.now() - startedAt;
    }
  };
  return () => {
    state.retarget = null;
    for (const animation of animations) animation.cancel();
  };
}

export function createImage(emoji, className = '') {
  const $img = document.createElement('img');
  $img.src = getEmojiImageUrl(emoji, 'classicSet');
  $img.alt = '';
  $img.draggable = false;
  $img.className = className;
  return $img;
}

// Covers the parent. Pass prepend to put it under the emojis of a card circle.
export function createLayer($parent, className, { prepend = false } = {}) {
  const $layer = document.createElement('div');
  $layer.className = `fx-layer ${className}`;
  $layer.setAttribute('aria-hidden', 'true');
  if (prepend) $parent.prepend($layer);
  else $parent.append($layer);
  return $layer;
}

export function createLabel($layer, text) {
  const $label = document.createElement('span');
  $label.className = 'card-label';
  $label.textContent = text;
  $layer.append($label);
  return $label;
}

export function placeAt($el, { x, y, rotate, scale }) {
  $el.style.left = `${x}%`;
  $el.style.top = `${y}%`;
  if (rotate !== undefined) $el.style.rotate = `${rotate}deg`;
  if (scale !== undefined) $el.style.scale = scale;
}

// from → to, hold, then back to from, which is reached at end. All times are in ms.
export function animateInOut(
  $el,
  from,
  to,
  {
    duration,
    start = 0,
    end = duration,
    enter = 500,
    exit = 500,
    easing = 'ease-in-out',
  },
) {
  return $el.animate(
    [
      { ...from, offset: 0 },
      { ...from, offset: start / duration, easing },
      { ...to, offset: (start + enter) / duration },
      { ...to, offset: (end - exit) / duration, easing },
      { ...from, offset: end / duration },
      { ...from, offset: 1 },
    ],
    { duration },
  );
}

// Layers outside the card circle are not synced by AbilityPlayback
export function syncAnimations($layer, elapsed) {
  for (const animation of $layer.getAnimations({ subtree: true })) {
    animation.currentTime = elapsed;
  }
}

// Dark backing of an obstacle
export function createShade($layer) {
  const $shade = document.createElement('div');
  $shade.className = 'fx-shade';
  $layer.append($shade);
}

// A broken obstacle falls down after the ability has ended, its shade dissolves
export function dropAndRemove($layer, duration = 550) {
  $layer.style.pointerEvents = 'none';
  const animations = [...$layer.children].map(($el) =>
    $el.animate(
      $el.classList.contains('fx-shade')
        ? [{ opacity: 1 }, { opacity: 0 }]
        : [
            { transform: 'none', opacity: 1 },
            { opacity: 1, offset: 0.4 },
            { transform: 'translateY(240px)', opacity: 0 },
          ],
      { duration, easing: 'ease-in', fill: 'forwards' },
    ),
  );
  Promise.allSettled(animations.map((animation) => animation.finished)).then(
    () => $layer.remove(),
  );
}

// ===== Swipes and rubs =====

// Shares of the card width
const SWIPE_DISTANCE = 0.15;
const RUB_DISTANCE = 0.06;

// onMove(from, to, start) is called for every move after the finger has gone
// minDistance away from its start. Points are in px. Short taps still reach
// the symbols.
function listenDrags($card, minDistance, onMove) {
  const listeners = new AbortController();
  const { signal } = listeners;
  let pointerId = null;
  let start = null;
  let last = null;
  let isDragged = false;

  $card.addEventListener(
    'pointerdown',
    (event) => {
      pointerId = event.pointerId;
      start = last = [event.clientX, event.clientY];
      isDragged = false;
    },
    { signal },
  );
  window.addEventListener(
    'pointermove',
    (event) => {
      if (!start || event.pointerId !== pointerId) return;
      const point = [event.clientX, event.clientY];
      const distance = Math.hypot(point[0] - start[0], point[1] - start[1]);
      isDragged ||= distance >= $card.offsetWidth * minDistance;
      if (!isDragged) return;
      const from = last;
      last = point;
      onMove(from, point, start);
    },
    { signal },
  );
  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(
      type,
      (event) => {
        if (event.pointerId === pointerId) start = null;
      },
      { signal },
    );
  }
  // A drag that ends on the same symbol is not a tap
  $card.addEventListener(
    'click',
    (event) => {
      if (isDragged) event.stopPropagation();
      isDragged = false;
    },
    { signal, capture: true },
  );
  $card.style.touchAction = 'none';

  return () => {
    listeners.abort();
    $card.style.touchAction = '';
  };
}

// onSwipe(dx, dy) is called once per gesture
export function listenSwipes($card, onSwipe) {
  let swipedFrom = null;
  return listenDrags($card, SWIPE_DISTANCE, (from, to, start) => {
    if (swipedFrom === start) return;
    swipedFrom = start;
    onSwipe(to[0] - start[0], to[1] - start[1]);
  });
}

// onRub(from, to) is called all the time while the finger moves over the card,
// the points are in % of the card circle
export function listenRubs($card, onRub) {
  return listenDrags($card, RUB_DISTANCE, (from, to) => {
    const rect = $card.$circle.getBoundingClientRect();
    const toPercent = ([x, y]) => [
      ((x - rect.left) * 100) / rect.width,
      ((y - rect.top) * 100) / rect.height,
    ];
    onRub(toPercent(from), toPercent(to));
  });
}

// Distance from a point to the segment a-b
export function getSegmentDistance([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const f = Math.max(
    0,
    Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)),
  );
  return Math.hypot(px - ax - dx * f, py - ay - dy * f);
}

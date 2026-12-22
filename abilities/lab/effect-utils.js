// ===== Shared Helpers for Lab Abilities =====

import { getEmojiImageUrl } from '../../emojis/emoji-images.js';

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

// from → to, hold, then back to from. All times are in ms.
export function animateInOut(
  $el,
  from,
  to,
  { duration, start = 0, enter = 500, exit = 500, easing = 'ease-in-out' },
) {
  return $el.animate(
    [
      { ...from, offset: 0 },
      { ...from, offset: start / duration, easing },
      { ...to, offset: (start + enter) / duration },
      { ...to, offset: (duration - exit) / duration, easing },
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

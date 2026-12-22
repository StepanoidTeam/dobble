// ===== Shared Helpers for Lab Abilities =====

import { getEmojiImageUrl } from '../../emojis/emoji-images.js';

export function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

export function getEmojis($circle) {
  return [...$circle.querySelectorAll('.emoji-item')];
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

// Let a broken obstacle fall apart after the ability has already ended
export function dropAndRemove($layer, duration = 500) {
  $layer.style.pointerEvents = 'none';
  $layer
    .animate(
      [
        { transform: 'none', opacity: 1 },
        { transform: 'translateY(45%) scale(0.96)', opacity: 0 },
      ],
      { duration, easing: 'ease-in', fill: 'forwards' },
    )
    .finished.then(() => $layer.remove());
}

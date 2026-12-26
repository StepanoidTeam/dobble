// ===== Logo Icon Animations (Web Animations API) =====

import { Random } from './seeded-random.js';
import { ABILITIES } from '../abilities/index.js';
import { AbilityPlayback } from '../abilities/playback.js';

// The preview card gets the same effects as cards in the game
const previewPlayback = new AbilityPlayback(
  () => document.querySelector('#\\$cardPreview').$circle,
  () => {},
);

export function isPreviewDebuffed() {
  return !!previewPlayback.current;
}

export function stopPreviewDebuff() {
  previewPlayback.reset();
}

const EFFECTS = {
  sepia: {
    keyframes: [
      { filter: 'sepia(0)' },
      { filter: 'sepia(1)' },
      { filter: 'sepia(0)' },
    ],
    options: { duration: 5000, easing: 'ease-in-out' },
  },
  blur: {
    keyframes: [
      { filter: 'blur(0px)' },
      { filter: 'blur(0px)' },
      { filter: 'blur(3px)' },
      { filter: 'blur(0px)' },
      { filter: 'blur(0px)' },
    ],
    options: { duration: 5000, easing: 'ease-in-out' },
  },
  invert: {
    keyframes: [
      { filter: 'invert(0)' },
      { filter: 'invert(0)' },
      { filter: 'invert(1)' },
      { filter: 'invert(1)' },
      { filter: 'invert(0)' },
      { filter: 'invert(0)' },
    ],
    options: { duration: 5000, easing: 'ease-in-out' },
  },
  opacity: {
    keyframes: [
      { filter: 'opacity(1)' },
      { filter: 'opacity(0.1)' },
      { filter: 'opacity(1)' },
    ],
    options: { duration: 5000, easing: 'ease-in-out' },
  },
  saturate: {
    keyframes: [
      { filter: 'saturate(1)' },
      { filter: 'saturate(1)' },
      { filter: 'saturate(5)' },
      { filter: 'saturate(1)' },
      { filter: 'saturate(1)' },
    ],
    options: { duration: 5000, easing: 'ease-in-out' },
  },
  bright: {
    keyframes: [
      { filter: 'brightness(0.5)' },
      { filter: 'brightness(0.9)', offset: 0.2 },
      { filter: 'brightness(1.1)', offset: 0.9 },
      { filter: 'brightness(3)' },
      { filter: 'brightness(1)' },
    ],
    options: { duration: 5000, easing: 'ease-in-out' },
  },

  bubble: {
    keyframes: [{ scale: 1.1 }, { scale: 0.9 }],
    options: { duration: 3000, easing: 'ease-in-out', direction: 'alternate' },
  },
};

// Debuffs play on the preview card
for (const key of Object.keys(ABILITIES)) EFFECTS[key] = { ability: key };
EFFECTS.acid.applyToLogo = ($el) => ABILITIES.acid.animate($el);

// todo(vmyshko): debug
window.EFFECTS = EFFECTS;

const effectNames = Object.keys(EFFECTS);
let currentEffect = null;
let currentAnimation = null;
let autoPlayTimer = null;

// ===== Easter Egg =====
const EASTER_EGG_CLICKS = 10;
const EASTER_EGG_WINDOW_MS = 3000;
const ORIGINAL_SRC = './images/favicon.png';
const EASTER_SRC = './images/logo-easter-ff.png';
let clickTimestamps = [];
let easterEggActive = false;

// The mascot is the same in the menu and in the tutorial
function setMascotSrc(src) {
  for (const $icon of document.querySelectorAll('.logo-icon')) $icon.src = src;
}

function checkEasterEgg() {
  const now = Date.now();
  clickTimestamps.push(now);
  clickTimestamps = clickTimestamps.filter(
    (t) => now - t < EASTER_EGG_WINDOW_MS,
  );

  if (clickTimestamps.length >= EASTER_EGG_CLICKS && !easterEggActive) {
    easterEggActive = true;
    setMascotSrc(EASTER_SRC);
    document.dispatchEvent(new Event('mascot-easter-egg'));
  }
}

export function resetEasterEgg() {
  if (easterEggActive) {
    easterEggActive = false;
    setMascotSrc(ORIGINAL_SRC);
    clickTimestamps = [];
  }
}

const AUTO_PLAY_MIN_MS = 8000;
const AUTO_PLAY_MAX_MS = 15000;

function scheduleAutoPlay($logoIcon, $logoContainer) {
  clearTimeout(autoPlayTimer);
  const delay =
    AUTO_PLAY_MIN_MS + Math.random() * (AUTO_PLAY_MAX_MS - AUTO_PLAY_MIN_MS);
  autoPlayTimer = setTimeout(() => {
    playLogoEffect($logoIcon);
    // playLogoPress($logoContainer);
    scheduleAutoPlay($logoIcon, $logoContainer);
  }, delay);
}

export function startAutoPlay($logoIcon, $logoContainer) {
  scheduleAutoPlay($logoIcon, $logoContainer);
}

export function stopAutoPlay() {
  clearTimeout(autoPlayTimer);
  autoPlayTimer = null;
}

export function playLogoEffect($logoIcon, { fromClick = false } = {}) {
  // Check easter egg on manual clicks
  if (fromClick) checkEasterEgg();

  // After easter egg, ignore manual clicks
  if (fromClick && easterEggActive) return;

  // Cancel previous animation
  if (currentAnimation) {
    currentAnimation.cancel();
    currentAnimation = null;
  }
  cancelPreviewAnimations();
  previewPlayback.reset();

  // Reset inline filter so it doesn't stick
  $logoIcon.style.filter = '';

  // Pick a new random effect (different from current)
  // By itself the menu shows only debuffs, a tap on the logo can give anything
  const names = fromClick ? effectNames : Object.keys(ABILITIES);
  currentEffect = Random.sample(names.filter((e) => e !== currentEffect));

  const effect = EFFECTS[currentEffect];

  // Ability effects apply directly to the preview card
  if (effect.ability) {
    previewPlayback.enqueue(effect.ability);

    if (effect.applyToLogo) effect.applyToLogo($logoIcon);

    console.log('🖐️ logo effect:', currentEffect);
    return;
  }

  // Apply special styling (bubble)
  if (effect.applyToLogo) effect.applyToLogo($logoIcon);

  currentAnimation = $logoIcon.animate(effect.keyframes, {
    ...effect.options,
    fill: 'forwards',
  });

  // Apply the same effect to preview card emoji items
  if (fromClick) animatePreviewEmojis(effect);

  console.log('🖐️ logo effect:', currentEffect);
}

// A tap on the mascot outside the menu: only its own look changes
let pokeAnimation = null;

export function pokeMascot($icon, $container) {
  checkEasterEgg();
  playLogoPress($container);
  if (easterEggActive) return;
  const { keyframes, options } = Random.sample(
    Object.values(EFFECTS).filter((effect) => effect.keyframes),
  );
  pokeAnimation?.cancel();
  pokeAnimation = $icon.animate(keyframes, options);
}

// ===== Preview Card Emoji Animations =====
let previewEmojiAnimations = [];

function cancelPreviewAnimations() {
  for (const anim of previewEmojiAnimations) anim.cancel();
  previewEmojiAnimations = [];
}

function animatePreviewEmojis(effect) {
  const $$items = document.querySelectorAll('#\\$cardPreview .emoji-item');
  for (const $item of $$items) {
    const delay = Math.random() * 600;
    const anim = $item.animate(effect.keyframes, {
      ...effect.options,
      delay,
      fill: 'forwards',
    });
    previewEmojiAnimations.push(anim);
  }
}

export function playLogoPress($logoContainer) {
  $logoContainer.animate(
    [{ scale: 1 }, { scale: 0.8, offset: 0.4 }, { scale: 1 }],
    { duration: 1000, easing: 'ease-out' },
  );
}

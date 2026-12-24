import { EMOJIS_CLAUDE } from './emojis/emojis-claude.js';
import { EMOJIS_CLASSIC } from './emojis/emojis-classic.js';
import { EMOJIS_INSECTS } from './emojis/emojis-insects.js';
import { EMOJIS_ANIMALS } from './emojis/emojis-animals.js';
import { EMOJIS_PLANTS } from './emojis/emojis-plants.js';
import { EMOJIS_TRANSPORT } from './emojis/emojis-transport.js';

// ===== Storage Keys =====
export const EMOJI_SET_STORAGE_KEY = 'dobble_emoji_set';
export const TIME_PER_CARD_STORAGE_KEY = 'dobble_time_per_card_ms';
export const ICON_ROTATION_STORAGE_KEY = 'dobble_icon_rotation_deg';
export const CARD_ROTATION_STORAGE_KEY = 'dobble_card_rotation_percent';
export const ROTATE_BY_POSITION_STORAGE_KEY = 'dobble_rotate_by_position';
export const CUSTOM_EMOJI_RENDER_STORAGE_KEY = 'dobble_custom_emoji_render';
export const SYMBOLS_PER_CARD_STORAGE_KEY = 'dobble_symbols_per_card_n';

// ===== Timer =====
export const TIME_PER_CARD_MIN_SECONDS = 5;
export const TIME_PER_CARD_MAX_SECONDS = 100;
export const TIME_PER_CARD_STEP_SECONDS = 5;
export const DEFAULT_TIME_PER_CARD_MS = 10000;

// ===== Icon Rotation =====
export const ICON_ROTATION_MIN_DEGREES = 0;
export const ICON_ROTATION_MAX_DEGREES = 360;
export const ICON_ROTATION_STEP_DEGREES = 5;
export const DEFAULT_ICON_ROTATION_DEGREES = 40;

// ===== Card Rotation =====
// Share of the step between neighbour symbols: after a full step (120° for 3
// symbols) the places on the card repeat, so there is no point in turning more
export const CARD_ROTATION_MIN_PERCENT = 0;
export const CARD_ROTATION_MAX_PERCENT = 100;
export const CARD_ROTATION_STEP_PERCENT = 10;
export const DEFAULT_CARD_ROTATION_PERCENT = 0;

// ===== Symbols Per Card =====
export const SYMBOLS_PER_CARD_MIN = 3; // n=2
export const SYMBOLS_PER_CARD_MAX_FALLBACK = 8; // n=7, for 57 symbols

// ===== Emoji Sets =====
// helpSymbols: six symbols whose head is easy to tell. The first one stands in
// the centre of the help card, the third one at the top, upside down.
export const EMOJI_SETS = [
  {
    key: 'classicSet',
    imageFolder: 'classic',
    symbols: EMOJIS_CLASSIC,
    helpSymbols: ['⛄', '🦖', '🐱', '🌵', '👻', '🐶'],
  },
  {
    key: 'claudeSet',
    imageFolder: 'classic',
    symbols: EMOJIS_CLAUDE,
    helpSymbols: ['🦉', '🤖', '🐧', '🌵', '👻', '🐸'],
  },
  {
    key: 'insectsSet',
    imageFolder: 'insects',
    symbols: EMOJIS_INSECTS,
    helpSymbols: ['🍯', '🐌', '🍄', '🌼', '🐞', '🐝'],
  },
  // Sets without an image folder use the device's emoji font.
  {
    key: 'animalsSet',
    symbols: EMOJIS_ANIMALS,
    helpSymbols: ['🐼', '🐶', '🐵', '🐱', '🐰', '🦊'],
  },
  {
    key: 'plantsSet',
    symbols: EMOJIS_PLANTS,
    helpSymbols: ['🌵', '🌷', '🌴', '🍄', '🍍', '🌲'],
  },
  {
    key: 'transportSet',
    symbols: EMOJIS_TRANSPORT,
    helpSymbols: ['🚀', '🚁', '🚗', '⛵', '🚜', '🚂'],
  },
];

// ===== Snap Helpers =====
function snapToStep(value, min, max, step) {
  const clamped = Math.max(min, Math.min(max, value));
  const steps = Math.round((clamped - min) / step);
  return min + steps * step;
}

export function snapTimerSeconds(seconds) {
  return snapToStep(
    seconds,
    TIME_PER_CARD_MIN_SECONDS,
    TIME_PER_CARD_MAX_SECONDS,
    TIME_PER_CARD_STEP_SECONDS,
  );
}

export function snapCardRotationPercent(percent) {
  return snapToStep(
    percent,
    CARD_ROTATION_MIN_PERCENT,
    CARD_ROTATION_MAX_PERCENT,
    CARD_ROTATION_STEP_PERCENT,
  );
}

export function snapIconRotationDegrees(degrees) {
  return snapToStep(
    degrees,
    ICON_ROTATION_MIN_DEGREES,
    ICON_ROTATION_MAX_DEGREES,
    ICON_ROTATION_STEP_DEGREES,
  );
}

import { customEmojiRenderOption } from './custom-emoji-render-option.js';
import { rotateByPositionOption } from './rotate-by-position-option.js';
import { iconRotationOption } from './icon-rotation-option.js';
import { cardRotationOption } from './card-rotation-option.js';
import { collidersOption } from './colliders-option.js';
import { playerPicturesOption } from './player-pictures-option.js';
import { symbolsPerCardOption } from './symbols-per-card-option.js';

const OPTIONS = [
  customEmojiRenderOption,
  rotateByPositionOption,
  iconRotationOption,
  cardRotationOption,
  collidersOption,
  playerPicturesOption,
  symbolsPerCardOption,
];

export const SettingsOptionsManager = {
  init(game) {
    OPTIONS.forEach((option) => option.init?.(game));
  },

  syncControls(game) {
    OPTIONS.forEach((option) => option.syncControl?.(game));
  },

  bindEvents(game) {
    OPTIONS.forEach((option) => option.bindEvents?.(game));
  },
};

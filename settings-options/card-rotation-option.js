import { CARD_ROTATION_STORAGE_KEY } from '../settings.js';

const $control = $toggleCardRotation;

export const cardRotationOption = {
  init(game) {
    const saved = localStorage.getItem(CARD_ROTATION_STORAGE_KEY);
    game.rotateCard = saved === 'true';
  },

  syncControl(game) {
    $control.checked = game.rotateCard;
  },

  bindEvents(game) {
    $control.addEventListener('change', (e) => {
      game.rotateCard = e.target.checked;
      localStorage.setItem(CARD_ROTATION_STORAGE_KEY, `${game.rotateCard}`);
      game.renderPreviewCard();
    });
  },
};

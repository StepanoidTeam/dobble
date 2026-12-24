import {
  CARD_ROTATION_STORAGE_KEY,
  CARD_ROTATION_MIN_PERCENT,
  CARD_ROTATION_MAX_PERCENT,
  CARD_ROTATION_STEP_PERCENT,
  snapCardRotationPercent,
} from '../settings.js';
import { t } from '../helpers/i18n.js';

const $control = $cardRotationRange;

function updateDisplay(value) {
  $cardRotationValue.textContent = t('cardRotation.percent', { value });
}

export const cardRotationOption = {
  init(game) {
    const parsedValue = parseInt(
      localStorage.getItem(CARD_ROTATION_STORAGE_KEY),
      10,
    );
    if (Number.isNaN(parsedValue)) return;
    game.cardRotationPercent = snapCardRotationPercent(parsedValue);
  },

  syncControl(game) {
    $control.min = `${CARD_ROTATION_MIN_PERCENT}`;
    $control.max = `${CARD_ROTATION_MAX_PERCENT}`;
    $control.step = `${CARD_ROTATION_STEP_PERCENT}`;
    $control.value = `${game.cardRotationPercent}`;
    updateDisplay(game.cardRotationPercent);
  },

  bindEvents(game) {
    $control.addEventListener('input', (e) => {
      const nextValue = parseInt(e.target.value, 10);
      if (Number.isNaN(nextValue)) return;
      game.cardRotationPercent = snapCardRotationPercent(nextValue);
      updateDisplay(game.cardRotationPercent);
      game.renderPreviewCard();
      localStorage.setItem(
        CARD_ROTATION_STORAGE_KEY,
        `${game.cardRotationPercent}`,
      );
    });
  },
};

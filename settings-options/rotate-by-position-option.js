import { ROTATE_BY_POSITION_STORAGE_KEY } from '../settings.js';

const $control = $toggleRotateByPosition;

// Symbols whose head is easy to tell
const HELP_SYMBOLS = ['⛄', '🤖', '🐧', '🌵', '👻', '🐶'];
// With this seed all the symbols are large, the penguin is at the top
const HELP_SEED = 656;

function showHelp() {
  [
    [$helpCardOff, false],
    [$helpCardOn, true],
  ].forEach(([$card, rotateByPosition]) =>
    $card.setEmojis(HELP_SYMBOLS, false, null, {
      seed: HELP_SEED,
      emojiSetKey: 'classicSet',
      rotationRangeDegrees: 0,
      rotateByPosition,
    }),
  );
  $screenRotateByPositionHelp.hidden = false;
}

export const rotateByPositionOption = {
  init(game) {
    const saved = localStorage.getItem(ROTATE_BY_POSITION_STORAGE_KEY);
    game.rotateByPosition = saved === 'true';
  },

  syncControl(game) {
    if (!$control) return;
    $control.checked = game.rotateByPosition;
  },

  bindEvents(game) {
    if (!$control) return;

    $btnRotateByPositionHelp.addEventListener('click', showHelp);
    $screenRotateByPositionHelp.addEventListener('click', (e) => {
      const isOutside = e.target === $screenRotateByPositionHelp;
      if (!isOutside && e.target !== $btnCloseRotateByPositionHelp) return;
      $screenRotateByPositionHelp.hidden = true;
    });

    $control.addEventListener('change', (e) => {
      game.rotateByPosition = e.target.checked;
      localStorage.setItem(
        ROTATE_BY_POSITION_STORAGE_KEY,
        `${game.rotateByPosition}`,
      );
      game.renderPreviewCard();
    });
  },
};

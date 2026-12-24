import { EMOJI_SETS, ROTATE_BY_POSITION_STORAGE_KEY } from '../settings.js';

const $control = $toggleRotateByPosition;

// With this seed all six symbols are large
const HELP_SEED = 656;

// The player sees the symbols of the chosen deck
function showHelp(game) {
  const { helpSymbols } = EMOJI_SETS.find(
    ({ key }) => key === game.selectedEmojiSetKey,
  );
  [
    [$helpCardOff, false],
    [$helpCardOn, true],
  ].forEach(([$card, rotateByPosition]) =>
    $card.setEmojis(helpSymbols, false, null, {
      ...game.getLayoutOptions(),
      seed: HELP_SEED,
      cardRotationPercent: 0,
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

    $btnRotateByPositionHelp.addEventListener('click', () => showHelp(game));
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

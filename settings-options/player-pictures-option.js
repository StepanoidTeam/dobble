import { arePicturesShown, setPicturesShown } from '../helpers/player-pictures.js';

const $control = $togglePlayerPictures;

export const playerPicturesOption = {
  syncControl() {
    $control.checked = arePicturesShown();
  },

  bindEvents(game) {
    $control.addEventListener('change', () => {
      setPicturesShown($control.checked);
      game.mpRefreshPlayers();
    });
  },
};

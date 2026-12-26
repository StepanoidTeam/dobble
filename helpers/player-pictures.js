// ===== Pictures Of Other Players =====
// Nobody checks the pictures players upload, so everyone may turn them off for
// themselves and see an emoji instead. My own picture always stays.

import { PLAYER_PICTURES_STORAGE_KEY } from '../settings.js';

export function arePicturesShown() {
  return localStorage.getItem(PLAYER_PICTURES_STORAGE_KEY) !== 'false';
}

export function setPicturesShown(isShown) {
  localStorage.setItem(PLAYER_PICTURES_STORAGE_KEY, `${isShown}`);
}

// Changes and returns the room
export function applyPicturesOption(room, myUid) {
  if (arePicturesShown()) return room;
  for (const [uid, player] of Object.entries(room?.players || {})) {
    if (player && uid !== myUid) player.avatarImage = null;
  }
  return room;
}

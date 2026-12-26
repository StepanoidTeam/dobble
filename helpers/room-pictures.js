// ===== Pictures In A Room =====
// Nobody checks the pictures players upload. Strangers get into open rooms, so
// everyone there has only an emoji. A closed room can be entered only by its code.

export function arePicturesAllowed(room) {
  return !room?.autoMatchmaking;
}

// Changes and returns the room. Old and modified clients may still send a picture
export function removeForbiddenPictures(room) {
  if (arePicturesAllowed(room)) return room;
  for (const player of Object.values(room.players || {})) {
    if (player) player.avatarImage = null;
  }
  return room;
}

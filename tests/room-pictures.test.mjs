import test from 'node:test';
import assert from 'node:assert/strict';
import { arePicturesAllowed, removeForbiddenPictures } from '../helpers/room-pictures.js';

const createRoom = (autoMatchmaking) => ({
  autoMatchmaking,
  players: {
    a: { avatar: '🐙', avatarImage: 'picture' },
    b: { avatar: '😎' },
  },
});

test('strangers in an open room see only emojis', () => {
  const room = removeForbiddenPictures(createRoom(true));
  assert.equal(arePicturesAllowed(room), false);
  assert.equal(room.players.a.avatarImage, null);
  assert.equal(room.players.a.avatar, '🐙');
  assert.doesNotThrow(() => removeForbiddenPictures({ autoMatchmaking: true }));
});

test('friends in a closed room see pictures', () => {
  const room = removeForbiddenPictures(createRoom(false));
  assert.equal(arePicturesAllowed(room), true);
  assert.equal(room.players.a.avatarImage, 'picture');
});

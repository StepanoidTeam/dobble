import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
  getItem: (key) => store.get(key) ?? null,
  setItem: (key, value) => store.set(key, value),
};
const { applyPicturesOption, arePicturesShown, setPicturesShown } = await import(
  '../helpers/player-pictures.js'
);

const createRoom = () => ({
  players: {
    me: { avatar: '🐙', avatarImage: 'mine' },
    rival: { avatar: '😎', avatarImage: 'theirs' },
  },
});

test('pictures of other players are shown by default', () => {
  assert.equal(arePicturesShown(), true);
  assert.deepEqual(applyPicturesOption(createRoom(), 'me'), createRoom());
});

test('the option hides everyone else, but not me', () => {
  setPicturesShown(false);
  const { me, rival } = applyPicturesOption(createRoom(), 'me').players;
  assert.equal(me.avatarImage, 'mine');
  assert.equal(rival.avatarImage, null);
  assert.equal(rival.avatar, '😎');
  assert.equal(applyPicturesOption(null, 'me'), null);

  setPicturesShown(true);
  assert.equal(applyPicturesOption(createRoom(), 'me').players.rival.avatarImage, 'theirs');
});

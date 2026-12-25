import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
  getItem: (key) => store.get(key) ?? null,
  setItem: (key, value) => store.set(key, value),
};
const { loadMyAvatar, saveMyAvatar } = await import('../helpers/my-avatar.js');

test('the campaign gets the avatar of the profile', () => {
  assert.deepEqual(loadMyAvatar(), { avatar: '😎', avatarImage: null });
  const mine = { avatar: '🐙', avatarImage: 'data:image/jpeg;base64,/9j/4AA=' };
  saveMyAvatar(mine);
  assert.deepEqual(loadMyAvatar(), mine);
  saveMyAvatar({ avatar: '🐙', avatarImage: null });
  assert.deepEqual(loadMyAvatar(), { avatar: '🐙', avatarImage: null });
});

test('a broken copy falls back to the default avatar', () => {
  for (const broken of ['{', 'null', '{"avatar":5,"avatarImage":"x"}']) {
    store.set([...store.keys()][0], broken);
    const warn = console.warn;
    console.warn = () => {};
    assert.deepEqual(loadMyAvatar(), { avatar: '😎', avatarImage: null });
    console.warn = warn;
  }
});

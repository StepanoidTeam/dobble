// ===== My Avatar =====
// A copy of the avatar from the profile, so that the campaign, which works
// without the database, can show it at once.

import { isAvatarImage } from './avatar-image.js';

const STORAGE_KEY = 'dobble_my_avatar';
const DEFAULT_AVATAR = '😎';

export function saveMyAvatar({ avatar, avatarImage }) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ avatar, avatarImage }));
  } catch (err) {
    console.warn('👤 avatar copy failed', err);
  }
}

export function loadMyAvatar() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch (err) {
    console.warn('👤 avatar copy is broken', err);
  }
  return {
    avatar: typeof saved?.avatar === 'string' && saved.avatar ? saved.avatar : DEFAULT_AVATAR,
    avatarImage: isAvatarImage(saved?.avatarImage) ? saved.avatarImage : null,
  };
}

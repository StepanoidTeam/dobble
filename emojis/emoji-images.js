// ===== Custom Emoji Images =====
// Images are stored in images/emojis/{imageFolder}/ and named after their emoji character.
// Emojis without a matching file fall back to native OS rendering.

import { EMOJI_SETS } from '../settings.js';

export function getEmojiImageUrl(emoji, setKey) {
  const folder = EMOJI_SETS.find((set) => set.key === setKey)?.imageFolder;
  if (!folder) return null;
  return `./images/emojis/${folder}/${encodeURIComponent(emoji)}.png`;
}

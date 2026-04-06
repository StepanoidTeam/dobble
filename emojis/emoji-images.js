// ===== Custom Emoji Images =====
// Images are stored in images/emojis/{imageFolder}/ and named after their emoji character.
// Emojis without a matching file fall back to native OS rendering.

import { EMOJI_SETS } from '../settings.js';

export function getEmojiImageUrl(emoji, setKey) {
  if (!setKey) return null;
  const folder =
    EMOJI_SETS.find((s) => s.key === setKey)?.imageFolder ?? setKey;
  return `./images/emojis/${folder}/${encodeURIComponent(emoji)}.png`;
}

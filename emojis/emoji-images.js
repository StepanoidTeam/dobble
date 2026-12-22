// ===== Custom Emoji Images =====
// Images are stored in images/emojis/{imageFolder}/ and named after their emoji character.
// Themed decks are populated gradually; unknown symbols use the native OS emoji
// immediately, rather than requesting missing PNGs during a round.
import { EMOJI_SETS } from '../settings.js';

const THEMED_IMAGES = {
  plantsSet: {
    folder: 'plants',
    symbols: new Set(["☘️", "🌰", "🌱", "🌲", "🌳", "🌴", "🌵", "🌶️", "🌷", "🌸", "🌹", "🌺", "🌻", "🌼", "🌽", "🌾", "🌿", "🍁", "🍄", "🍅", "🍆", "🍇", "🍈", "🍉", "🍊", "🍋", "🍌", "🍍", "🍏", "🍐", "🍑", "🍒", "🍓", "🎋", "💐", "🥑", "🥒", "🥔", "🥕", "🥜", "🥝", "🥥", "🥦", "🥬", "🥭", "🧄", "🧅", "🪴", "🪷", "🪻", "🪾", "🫐", "🫑", "🫒", "🫘", "🫚", "🫛"]),
    classic: new Set(),
  },
  animalsSet: {
    folder: 'animals',
    symbols: new Set(["🐀", "🐁", "🐄", "🐆", "🐇", "🐈", "🐎", "🐏", "🐐", "🐑", "🐒", "🐕", "🐕‍🦺", "🐖", "🐗", "🐘", "🐨", "🐩", "🐪", "🐫", "🐭", "🐮", "🐯", "🐰", "🐱", "🐴", "🐵", "🐶", "🐷", "🐹", "🐺", "🐻", "🐻‍❄️", "🐼", "🐿️", "🦁", "🦇", "🦊", "🦌", "🦍", "🦏", "🦒", "🦓", "🦔", "🦘", "🦙", "🦛", "🦝", "🦡", "🦣", "🦥", "🦦", "🦧", "🦨", "🦫", "🫎", "🫏"]),
    classic: new Set(),
  },
  transportSet: {
    folder: 'transport',
    symbols: new Set(["⚓", "⛵", "⛸️", "⛽", "✈️", "🅿️", "🎫", "🏁", "🏍️", "🏎️", "🏗️", "🔑", "🔧", "🗺️", "🚀", "🚁", "🚂", "🚃", "🚌", "🚎", "🚐", "🚑", "🚒", "🚓", "🚕", "🚗", "🚙", "🚛", "🚜", "🚢", "🚤", "🚦", "🚧", "🚨", "🚲", "🚸", "🛑", "🛒", "🛞", "🛟", "🛢️", "🛤️", "🛰️", "🛴", "🛵", "🛶", "🛷", "🛸", "🛹", "🛺", "🛻", "🛼", "🦺", "🦽", "🧭", "🧳", "🪂"]),
    classic: new Set(),
  },
};

export function getEmojiImageUrl(emoji, setKey) {
  const themed = THEMED_IMAGES[setKey];
  if (themed) {
    if (themed.symbols.has(emoji)) {
      return `./images/emojis/${themed.folder}/${encodeURIComponent(emoji)}.png`;
    }
    if (themed.classic.has(emoji)) {
      return `./images/emojis/classic/${encodeURIComponent(emoji)}.png`;
    }
    return null;
  }
  const folder = EMOJI_SETS.find((set) => set.key === setKey)?.imageFolder;
  if (!folder) return null;
  // Refresh new and redrawn UI artwork without invalidating all deck art.
  const version = folder === 'classic'
    ? ['🌪️', '🛡️', '🪞'].includes(emoji) ? '?v=hud2'
      : ['🏆', '🔥'].includes(emoji) ? '?v=stats3' : ''
    : '';
  return `./images/emojis/${folder}/${encodeURIComponent(emoji)}.png${version}`;
}

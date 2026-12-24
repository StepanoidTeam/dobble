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

// Claude shares ready-made art with the themed decks rather than duplicating PNGs.
const CLAUDE_SHARED_IMAGES = {
  animals: new Set(['🦊', '🦁']),
  insects: new Set(['🦋', '🐝']),
  plants: new Set(['🌸', '🌻', '🍄', '🌺', '🍇', '🍓', '🌴', '🍋', '🌽', '🍒', '🌾', '🍑']),
};

// The classic deck has its own drawings for these symbols. The files keep the
// old names: players may have the old symbols as their avatars.
const CLASSIC_FILE_NAMES = {
  '🛖': '🏠',
  '😎': '🕶️',
};

// Old classic art refreshed in place, including the filenames used by aliases.
const REFRESHED_CLASSIC_FILES = new Set(["🦠", "🦖", "🐢", "🥕", "🌳", "🌵", "🍀", "🍏", "🐉", "🐦", "🕸️", "👁️", "🕯️", "🔨", "🎼", "🍼", "⚓️", "⏰", "🐬", "⛄", "✏️", "🏠", "💧", "🎯", "🤡", "❤️", "🍁", "💋", "🐞", "☀️", "⚡️", "💡", "🌙", "⚠️", "🧀", "🌼", "🦓", "🔒", "☯️", "🕷️", "☠️", "♟️", "🕶️", "💣", "🍕", "🍉", "🚀", "💎"]);

export function getEmojiImageUrl(emoji, setKey) {
  if (setKey === 'claudeSet') {
    for (const [folder, symbols] of Object.entries(CLAUDE_SHARED_IMAGES)) {
      if (symbols.has(emoji)) return `./images/emojis/${folder}/${encodeURIComponent(emoji)}.png${folder === 'insects' ? '?v=insects3' : ''}`;
    }
  }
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
  const name = (setKey === 'classicSet' && CLASSIC_FILE_NAMES[emoji]) || emoji;
  // Refresh new and redrawn UI artwork without invalidating all deck art.
  const version = folder === 'classic'
    ? REFRESHED_CLASSIC_FILES.has(name) ? '?v=classic-refresh2'
      : emoji === '✋' ? '?v=mascot1'
      : ['🌪️', '🛡️', '🪞'].includes(emoji) ? '?v=hud3'
      : ['🏆', '🔥'].includes(emoji) ? '?v=stats3'
      : ['🚕', '🍪', '🔑', '🧊', '👻', '❄️', '🛑', '🐶'].includes(emoji) ? '?v=classic-refresh1' : ''
    : folder === 'insects' ? '?v=insects3' : '';
  return `./images/emojis/${folder}/${encodeURIComponent(name)}.png${version}`;
}

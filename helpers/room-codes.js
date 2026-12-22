// Short words are easier to say aloud. Use the host's current language;
// a guest enters the exact displayed word, regardless of their own locale.
const ROOM_WORDS = {
  en: [
    'APPLE', 'BIRD', 'CLOUD', 'DANCE', 'EAGLE', 'FISH', 'FLOWER', 'FROG',
    'GREEN', 'HONEY', 'HOUSE', 'LEMON', 'LIGHT', 'LION', 'MAPLE', 'MUSIC',
    'OCEAN', 'PANDA', 'PEACH', 'PIANO', 'PIZZA', 'PLANT', 'RABBIT', 'RAIN',
    'RIVER', 'ROBOT', 'ROCKET', 'SNAKE', 'STAR', 'STONE', 'TIGER', 'TRAIN',
  ],
  ru: [
    'АИСТ', 'БАНАН', 'БАРС', 'БЕЛКА', 'ВОЛК', 'ВОЛНА', 'ГРУША', 'ДОМ',
    'ДУБ', 'ЗЕБРА', 'ЗОНТ', 'КИНО', 'КИТ', 'КОТ', 'ЛАМПА', 'ЛИМОН',
    'ЛИСА', 'ЛУНА', 'МАК', 'МОРЕ', 'МОСТ', 'МЯЧ', 'ОЗЕРО', 'ПАНДА',
    'ПИЦЦА', 'РОБОТ', 'РОЗА', 'САД', 'СЛОН', 'СОВА', 'ТИГР', 'ФРУКТ',
  ],
  uk: [
    'БАНАН', 'БІЛКА', 'ВЕСНА', 'ВОВК', 'ГРУША', 'ГУСКА', 'ДЕРЕВО', 'ДУБ',
    'ЖАБА', 'ЗЕБРА', 'КАЗКА', 'КЛЕН', 'КОЗА', 'КОЛО', 'КОМЕТА', 'КРИЛО',
    'ЛАМПА', 'ЛИМОН', 'ЛИС', 'ЛІС', 'МАК', 'МЕД', 'МОРЕ', 'МРІЯ',
    'НЕБО', 'ОЗЕРО', 'ПАНДА', 'ПІЦА', 'РОБОТ', 'САД', 'СЛОН', 'ХМАРА',
  ],
};

const LEGACY_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalizeRoomCode(value) {
  const code = String(value ?? '').trim().normalize('NFC').toUpperCase();
  // Validate before constructing a database path. Both Latin legacy codes
  // and Cyrillic words are legal Firebase RTDB keys.
  return /^[A-Z0-9А-ЯЁІЇЄҐ]{3,12}$/u.test(code) ? code : null;
}

export function* roomCodeCandidates(lang, random = Math.random) {
  const words = [...(ROOM_WORDS[lang] ?? ROOM_WORDS.en)];
  while (words.length) {
    yield words.splice(Math.floor(random() * words.length), 1)[0];
  }
  // Older/inactive rooms may linger until server cleanup. Do not overwrite
  // them or get stuck when the small word pool is temporarily exhausted.
  for (let i = 0; i < 8; i++) {
    yield Array.from({ length: 5 }, () =>
      LEGACY_CODE_CHARS[Math.floor(random() * LEGACY_CODE_CHARS.length)],
    ).join('');
  }
}

// reserve returns true only when an atomic create succeeds. Never reuse an
// occupied key (including rooms owned by this host).
export async function claimRoomCode(lang, reserve, random = Math.random) {
  for (const code of roomCodeCandidates(lang, random)) {
    if (await reserve(code)) return code;
  }
  throw new Error('ROOM_CODE_UNAVAILABLE');
}

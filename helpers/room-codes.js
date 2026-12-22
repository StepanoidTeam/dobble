// Short words are easier to say aloud. Use the host's current language;
// a guest enters the exact displayed word, regardless of their own locale.
// Russian and Ukrainian share a pool of familiar words with identical spelling.
const CYRILLIC_ROOM_WORDS = [
  'БАНАН', 'БУК', 'ГРУША', 'ДУБ', 'ЖУК', 'ЗЕБРА', 'ЗУБ', 'КИТ',
  'КОД', 'КОЗА', 'КРАН', 'КУБ', 'ЛАК', 'ЛАМПА', 'ЛИМОН', 'МАК',
  'МОРЕ', 'ОЗЕРО', 'ПАНДА', 'ПАРК', 'ПЛАН', 'РАК', 'РИС', 'РОБОТ',
  'САД', 'СЛОН', 'СОВА', 'СОМ', 'СОН', 'СУП', 'ТИГР', 'ШУМ',
];

const ROOM_WORDS = {
  en: [
    'APPLE', 'BIRD', 'CLOUD', 'DANCE', 'EAGLE', 'FISH', 'FLOWER', 'FROG',
    'GREEN', 'HONEY', 'HOUSE', 'LEMON', 'LIGHT', 'LION', 'MAPLE', 'MUSIC',
    'OCEAN', 'PANDA', 'PEACH', 'PIANO', 'PIZZA', 'PLANT', 'RABBIT', 'RAIN',
    'RIVER', 'ROBOT', 'ROCKET', 'SNAKE', 'STAR', 'STONE', 'TIGER', 'TRAIN',
  ],
  ru: CYRILLIC_ROOM_WORDS,
  uk: CYRILLIC_ROOM_WORDS,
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

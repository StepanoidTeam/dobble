// ===== Journey =====
// One seamless map from the bottom to the top, one boss for every debuff of
// the game. Every biome has the same three rows:
//   1. a fork of two fights: an ordinary rival or a strong one who has a key
//   2. a fork of camps without a fight: rest, chest, shop or a surprise
//   3. the boss
// So the roads of a fork are always of the same kind: a risk against a bigger
// risk, or one reward against another.
//
// Pictures: image is a file from images/campaign, icon is an emoji. In the duel
// the rival always has the face of the emoji.

const BIOME_ROWS = 3.3;
const BOSS_ROW = 3.15; // of the first biome, counted from the start
const BIOME_START = 0.6; // after the previous boss

const rest = 'rest';
const chest = 'chest';
const shop = 'shop';
const event = 'event';

// attack is the debuff of the boss, the same keys as in abilities/index.js.
// scenery: files from campaign/art or emojis of the classic deck
const JOURNEY = [
  {
    id: 'park',
    sky: '#6a63e8',
    falling: '🌼',
    scenery: ['tree-park', 'pawn', 'tree-park', 'pawn'],
    // The first rival is alone and has a key: the first chest can be opened
    duel: ['ladybug', '🐞'],
    camps: [rest, chest, shop],
    boss: { id: 'knight', icon: '♟️', image: 'knight', attack: 'knight' },
  },
  {
    id: 'autumn',
    sky: '#b3518f',
    falling: '🍁',
    scenery: ['tree-autumn', '🍁', 'tree-autumn', 'tree-autumn'],
    duel: ['owl', '🦉'],
    elite: ['parrot', '🦜'],
    camps: [rest, chest, shop],
    boss: { id: 'maple', icon: '🍁', image: 'maple', attack: 'tornado' },
  },
  {
    id: 'sweets',
    sky: '#d062c4',
    falling: '🍭',
    scenery: ['🍭', '🍦', '🧀', '🍩'],
    duel: ['donut', '🍩'],
    elite: ['unicorn', '🦄'],
    camps: [chest, rest, event],
    boss: { id: 'cookie', icon: '🍪', image: 'cookie-king', attack: 'cookie' },
  },
  {
    id: 'pond',
    sky: '#4a6fe0',
    falling: '💧',
    scenery: ['tree-park', '🌈', '🐠', 'tree-park'],
    duel: ['frog', '🐸'],
    elite: ['turtle', '🐢'],
    camps: [shop, chest, rest],
    boss: { id: 'rain', icon: '💧', image: 'rain-lord', attack: 'rain' },
  },
  {
    id: 'dark',
    sky: '#3a2a86',
    falling: '🕸️',
    scenery: ['tree-dark', '🕯️', 'tree-dark', 'tree-dark'],
    duel: ['cat', '🐱'],
    elite: ['ghost', '👻'],
    camps: [rest, event, chest],
    boss: { id: 'spider', icon: '🕷️', image: 'spider-queen', attack: 'spider' },
  },
  {
    id: 'hearts',
    sky: '#c2418f',
    falling: '❤️',
    scenery: ['🎈', 'tree-park', '💎', '🎈'],
    duel: ['flamingo', '🦩'],
    elite: ['peacock', '🦚'],
    camps: [chest, shop, rest],
    boss: { id: 'heart', icon: '❤️', image: 'heart-queen', attack: 'kiss' },
  },
  {
    id: 'winter',
    sky: '#6f8ff0',
    falling: '❄️',
    scenery: ['fir', '🏠', 'fir', 'fir'],
    duel: ['penguin', '🐧'],
    elite: ['whale', '🐳'],
    camps: [rest, chest, event],
    boss: { id: 'snowman', icon: '⛄', image: 'snowman', attack: 'freeze' },
  },
  {
    id: 'circus',
    sky: '#9c3fd6',
    falling: '🎈',
    scenery: ['🎲', '🎭', '🎯', '🎺'],
    duel: ['dog', '🐶'],
    elite: ['octopus', '🐙'],
    camps: [shop, rest, chest],
    boss: { id: 'jester', icon: '🤡', image: 'jester', attack: 'question' },
  },
  {
    id: 'atelier',
    sky: '#7d4be0',
    falling: '✂️',
    scenery: ['🎨', '✏️', '🎻', '🎨'],
    duel: ['bird', '🐦'],
    elite: ['robot', '🤖'],
    camps: [rest, chest, shop],
    boss: { id: 'tailor', icon: '✂️', image: 'tailor', attack: 'scissors' },
  },
  {
    id: 'swamp',
    sky: '#4d6a9e',
    falling: '🫟',
    scenery: ['tree-dark', '🍀', '🦠', 'tree-dark'],
    duel: ['crab', '🦀'],
    elite: ['puffer', '🐡'],
    camps: [chest, event, rest],
    boss: { id: 'blob', icon: '🦠', image: 'acid-blob', attack: 'acid' },
  },
  {
    id: 'dungeon',
    sky: '#4b4480',
    falling: '🗝️',
    scenery: ['🕯️', '💣', '🗝️', '🕯️'],
    duel: ['candle', '🕯️'],
    elite: ['skull', '☠️'],
    camps: [shop, chest, rest],
    boss: { id: 'jailer', icon: '🔒', image: 'jailer', attack: 'lock' },
  },
  {
    id: 'volcano',
    sky: '#7a1f5c',
    falling: null, // sparks fly up
    scenery: ['rock', 'rock', 'rock', 'rock'],
    duel: ['dinosaur', '🦖'],
    elite: ['dragon', '🐉'],
    camps: [rest, chest, shop],
    boss: { id: 'flame', icon: '🔥', image: 'flame-lord', attack: 'fire' },
  },
];

const FIGHTS_X = [27, 73];
const CAMPS_X = [18, 50, 82];
const SCENERY_PLACES = [
  { row: 0.3, x: 88 },
  { row: 1.15, x: 50 },
  { row: 2.3, x: 12 },
  { row: 2.75, x: 90 },
];
const CAMP_PICTURES = {
  rest: { image: 'nodes/rest' },
  chest: { image: 'nodes/treasure' },
  event: { image: 'nodes/event' },
  shop: { icon: '🎪' },
};

const getBossRow = (index) => BOSS_ROW + index * BIOME_ROWS;
const getBiomeRow = (index) => (index ? getBossRow(index - 1) + BIOME_START : -0.6);

export const BIOMES = JOURNEY.map(({ id, sky, falling, scenery }, index) => ({
  id,
  sky,
  falling,
  row: getBiomeRow(index),
  scenery: scenery.map((picture, i) => ({
    picture,
    row: getBossRow(index) - BIOME_ROWS + 0.4 + SCENERY_PLACES[i].row,
    x: SCENERY_PLACES[i].x,
  })),
}));

export const LEVELS = [
  { id: 'start', biome: 'park', type: 'start', image: 'nodes/start', row: 0, x: 50, next: ['ladybug'] },
  ...JOURNEY.flatMap(({ id: biome, duel, elite, camps, boss }, index) => {
    const bossRow = getBossRow(index);
    const campIds = camps.map((type) => `${biome}-${type}`);
    const following = JOURNEY[index + 1];
    const fights = elite
      ? [
          // Two camps for each road, the middle one is for both
          { type: 'duel', rival: duel, x: FIGHTS_X[0], next: campIds.slice(0, 2) },
          { type: 'elite', rival: elite, x: FIGHTS_X[1], next: campIds.slice(1) },
        ]
      : [{ type: 'duel', rival: duel, x: 50, next: campIds, hasKey: true }];
    return [
      ...fights.map(({ rival: [id, icon], ...fight }) => ({
        id, biome, icon, row: bossRow - 2.15, ...fight,
      })),
      ...camps.map((type, i) => ({
        id: campIds[i], biome, type, row: bossRow - 1.15, x: CAMPS_X[i], next: [boss.id], ...CAMP_PICTURES[type],
      })),
      {
        ...boss,
        image: `bosses/${boss.image}`,
        biome,
        type: 'boss',
        row: bossRow,
        x: 50,
        next: following ? [following.duel[0], following.elite[0]] : [],
      },
    ];
  }),
];

export const BOSSES = LEVELS.filter(({ type }) => type === 'boss');

// ===== Rivals =====
// Times are in ms, see duel/duel-bot.js. The skill grows from the first biome
// to the last one. Rivals do not attack until the player has met the
// first boss, then they throw what he already knows.

const FIRST = { findMs: [3700, 8400], mistakeChance: 0.18, attackMs: [15000, 21000], guardMs: [34000, 50000] };
const LAST = { findMs: [1700, 3900], mistakeChance: 0.1, attackMs: [9000, 14000], guardMs: [22000, 34000] };
const FIRST_GUARD_BIOME = 3;
const GROWTH = 0.65; // below 1: the skill grows faster at the beginning
const ELITE_SPEED = 0.85; // share of the usual search time
const BOSS_ATTACK_MS = [7000, 11000];
// Every pair found is a blow
const HEALTH = { duel: 5, elite: 6, event: 5, boss: 7 };
export const MY_HEALTH = 7;

const mix = (from, to, share) => from + (to - from) * share;

// Everything the duel needs to know about the rival of the level
export function getRival({ id, type, biome, icon, image, attack }) {
  const index = JOURNEY.findIndex((item) => item.id === biome);
  const share = (index / (JOURNEY.length - 1)) ** GROWTH;
  const mixTimes = (key) => FIRST[key].map((ms, i) => mix(ms, LAST[key][i], share));
  const level = {
    findMs: mixTimes('findMs'),
    mistakeChance: mix(FIRST.mistakeChance, LAST.mistakeChance, share),
    attackMs: index ? mixTimes('attackMs') : null,
    guardMs: index >= FIRST_GUARD_BIOME ? mixTimes('guardMs') : null,
  };
  const isBoss = type === 'boss';
  if (isBoss) level.attackMs = BOSS_ATTACK_MS;
  if (type === 'elite') level.findMs = level.findMs.map((ms) => ms * ELITE_SPEED);
  return {
    // Bosses use only their own debuff
    bot: {
      id,
      isBoss,
      avatar: icon,
      portrait: isBoss ? `./images/campaign/${image}.png` : null,
      favourite: attack ?? null,
      favouriteChance: 1,
      debuffs: isBoss ? [attack] : JOURNEY.slice(0, index).map(({ boss }) => boss.attack),
    },
    level,
    cardsToWin: HEALTH[type],
  };
}

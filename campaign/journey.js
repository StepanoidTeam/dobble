// ===== Journey =====
// One seamless map from the bottom to the top, one boss for every debuff of
// the game. Every biome has the same three rows:
//   1. a fork of two fights: an ordinary rival or a strong one who has a key
//   2. a fork of camps without a fight: rest, chest, shop or a surprise
//   3. the boss
// So the roads of a fork are always of the same kind: a risk against a bigger
// risk, or one reward against another.
//
// Bosses share a portrait across the map, dialogs and duel. Other rivals use an emoji.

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
    boss: { id: 'knight', icon: '♟️', image: 'knight', attack: 'knight', weak: ['spider', 'freeze'] },
  },
  {
    id: 'autumn',
    sky: '#b3518f',
    falling: '🍁',
    scenery: ['tree-autumn', '🍁', 'tree-autumn', 'tree-autumn'],
    duel: ['owl', '🦉'],
    elite: ['parrot', '🦜'],
    camps: [rest, chest, shop],
    boss: { id: 'maple', icon: '🍁', image: 'maple', attack: 'tornado', weak: ['knight', 'fire'], lovesOwn: true },
  },
  {
    id: 'sweets',
    sky: '#d062c4',
    falling: '🍭',
    scenery: ['🍭', '🍦', '🧀', '🍩'],
    duel: ['donut', '🍩'],
    elite: ['unicorn', '🦄'],
    camps: [chest, rest, event],
    boss: { id: 'cookie', icon: '🍪', image: 'cookie-king', attack: 'cookie', weak: ['tornado', 'rain'] },
  },
  {
    id: 'pond',
    sky: '#4a6fe0',
    falling: '💧',
    scenery: ['tree-park', '🌈', '🐠', 'tree-park'],
    duel: ['frog', '🐸'],
    elite: ['turtle', '🐢'],
    camps: [shop, chest, rest],
    boss: { id: 'rain', icon: '💧', image: 'rain-lord', attack: 'rain', weak: ['cookie', 'freeze'], lovesOwn: true },
  },
  {
    id: 'dark',
    sky: '#3a2a86',
    falling: '🕸️',
    scenery: ['tree-dark', '🕯️', 'tree-dark', 'tree-dark'],
    duel: ['cat', '🐱'],
    elite: ['ghost', '👻'],
    camps: [rest, event, chest],
    boss: { id: 'spider', icon: '🕷️', image: 'spider-queen', attack: 'spider', weak: ['rain', 'fire'] },
  },
  {
    id: 'hearts',
    sky: '#c2418f',
    falling: '❤️',
    scenery: ['🎈', 'tree-park', '💎', '🎈'],
    duel: ['flamingo', '🦩'],
    elite: ['peacock', '🦚'],
    camps: [chest, shop, rest],
    boss: { id: 'heart', icon: '❤️', image: 'heart-queen', attack: 'kiss', weak: ['spider', 'scissors'], lovesOwn: true },
  },
  {
    id: 'winter',
    sky: '#6f8ff0',
    falling: '❄️',
    scenery: ['fir', '🏠', 'fir', 'fir'],
    duel: ['penguin', '🐧'],
    elite: ['whale', '🐳'],
    camps: [rest, chest, event],
    boss: { id: 'snowman', icon: '⛄', image: 'snowman', attack: 'freeze', weak: ['tornado', 'fire'], lovesOwn: true },
  },
  {
    id: 'circus',
    sky: '#9c3fd6',
    falling: '🎈',
    scenery: ['🎲', '🎭', '🎯', '🎺'],
    duel: ['dog', '🐶'],
    elite: ['octopus', '🐙'],
    camps: [shop, rest, chest],
    boss: { id: 'jester', icon: '🤡', image: 'jester', attack: 'question', weak: ['kiss', 'lock'] },
  },
  {
    id: 'atelier',
    sky: '#7d4be0',
    falling: '✂️',
    scenery: ['🎨', '✏️', '🎻', '🎨'],
    duel: ['bird', '🐦'],
    elite: ['robot', '🤖'],
    camps: [rest, chest, shop],
    boss: { id: 'tailor', icon: '✂️', image: 'tailor', attack: 'scissors', weak: ['rain', 'acid'] },
  },
  {
    id: 'swamp',
    sky: '#4d6a9e',
    falling: '🫟',
    scenery: ['tree-dark', '🍀', '🦠', 'tree-dark'],
    duel: ['crab', '🦀'],
    elite: ['puffer', '🐡'],
    camps: [chest, event, rest],
    boss: { id: 'blob', icon: '🦠', image: 'acid-blob', attack: 'acid', weak: ['freeze', 'cookie'], lovesOwn: true },
  },
  {
    id: 'dungeon',
    sky: '#4b4480',
    falling: '🗝️',
    scenery: ['🕯️', '💣', '🗝️', '🕯️'],
    duel: ['candle', '🕯️'],
    elite: ['skull', '☠️'],
    camps: [shop, chest, rest],
    boss: { id: 'jailer', icon: '🔒', image: 'jailer', attack: 'lock', weak: ['acid', 'question'] },
  },
  {
    id: 'volcano',
    sky: '#7a1f5c',
    falling: null, // sparks fly up
    scenery: ['rock', 'rock', 'rock', 'rock'],
    duel: ['dinosaur', '🦖'],
    elite: ['dragon', '🐉'],
    camps: [rest, chest, shop],
    boss: { id: 'flame', icon: '🔥', image: 'flame-lord', attack: 'fire', weak: ['rain', 'freeze'], lovesOwn: true },
  },
];

// What ordinary rivals throw and what works on them. Everybody has a theme and
// few debuffs: those the player has met and the one of the boss of the biome.
// weak: takes a heart and works longer. immune: does not work at all. boost: the
// other way round, gives him a heart and makes him faster for a while. At least one
// weakness is a trophy the player could already have got in this run. Bosses
// throw only their own debuff, it does not work on them or even helps (lovesOwn).
const RIVALS = {
  ladybug: { debuffs: [], weak: ['rain', 'spider'], immune: [], boost: [] },
  owl: { debuffs: ['knight'], weak: ['knight', 'kiss'], immune: ['question'], boost: [] },
  parrot: { debuffs: ['knight', 'tornado'], weak: ['knight', 'lock'], immune: ['tornado'], boost: [] },
  donut: { debuffs: ['tornado', 'cookie'], weak: ['knight', 'rain'], immune: ['cookie'], boost: [] },
  unicorn: { debuffs: ['knight', 'tornado', 'cookie'], weak: ['tornado', 'spider'], immune: ['knight'], boost: [] },
  frog: { debuffs: ['rain', 'tornado'], weak: ['cookie', 'freeze'], immune: [], boost: ['rain'] },
  turtle: { debuffs: ['rain', 'knight', 'cookie'], weak: ['tornado', 'acid'], immune: ['knight'], boost: [] },
  cat: { debuffs: ['spider', 'knight'], weak: ['rain', 'question'], immune: ['spider'], boost: [] },
  ghost: { debuffs: ['spider', 'rain', 'tornado'], weak: ['cookie', 'fire'], immune: ['knight'], boost: [] },
  flamingo: { debuffs: ['kiss', 'rain'], weak: ['spider', 'freeze'], immune: ['rain'], boost: [] },
  peacock: { debuffs: ['kiss', 'tornado', 'cookie'], weak: ['rain', 'scissors'], immune: [], boost: ['kiss'] },
  penguin: { debuffs: ['freeze', 'rain'], weak: ['cookie', 'fire'], immune: [], boost: ['freeze'] },
  whale: { debuffs: ['freeze', 'rain', 'tornado'], weak: ['spider', 'acid'], immune: [], boost: ['rain'] },
  dog: { debuffs: ['question', 'kiss'], weak: ['kiss', 'knight'], immune: ['question'], boost: [] },
  octopus: { debuffs: ['question', 'rain', 'kiss', 'spider'], weak: ['cookie', 'lock'], immune: [], boost: ['rain'] },
  bird: { debuffs: ['scissors', 'tornado'], weak: ['tornado', 'spider'], immune: ['knight'], boost: [] },
  robot: { debuffs: ['scissors', 'freeze', 'question'], weak: ['rain', 'acid'], immune: ['kiss'], boost: [] },
  crab: { debuffs: ['scissors', 'acid'], weak: ['cookie', 'tornado'], immune: ['scissors'], boost: [] },
  puffer: { debuffs: ['acid', 'rain', 'question'], weak: ['scissors', 'cookie'], immune: [], boost: ['acid'] },
  candle: { debuffs: ['lock', 'cookie'], weak: ['rain', 'tornado'], immune: ['cookie'], boost: ['fire'] },
  skull: { debuffs: ['lock', 'spider', 'acid', 'question'], weak: ['acid', 'knight'], immune: ['spider'], boost: [] },
  dinosaur: { debuffs: ['fire', 'knight', 'tornado'], weak: ['freeze', 'spider'], immune: ['scissors'], boost: [] },
  dragon: { debuffs: ['fire', 'tornado', 'cookie', 'acid'], weak: ['freeze', 'rain'], immune: [], boost: ['fire'] },
};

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
        portrait: `./images/campaign/bosses/${boss.image}.png?v=portraits2`,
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
// to the last one. Nobody but the bosses attacks before the first boss is beaten.

const FIRST = { findMs: [3700, 8400], mistakeChance: 0.18, attackMs: [15000, 21000], guardMs: [34000, 50000] };
const LAST = { findMs: [1700, 3900], mistakeChance: 0.1, attackMs: [9000, 14000], guardMs: [22000, 34000] };
const FIRST_GUARD_BIOME = 3;
const GROWTH = 0.65; // below 1: the skill grows faster at the beginning
const ELITE_SPEED = 0.85; // share of the usual search time
const BOSS_ATTACK_MS = [7000, 11000];
const FIRST_ATTACK_MS = [5500, 8000]; // the skills are seen in every fight
// Every pair found is a blow
// Long enough for both sides to use their debuffs: an ordinary fight takes
// about half a minute, a boss about a minute.
// From the first biome to the last one.
const HEALTH = { duel: [8, 11], elite: [10, 13], event: [8, 11], boss: [14, 18] };
export const MY_HEALTH = 10;

const mix = (from, to, share) => from + (to - from) * share;

// Everything the duel needs to know about the rival of the level
// rival: who jumps out of an ambush instead of the level itself
export function getRival({ id, rival = id, type, biome, icon, portrait, attack, weak, lovesOwn }) {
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
  if (level.attackMs) level.firstAttackMs = FIRST_ATTACK_MS;
  if (type === 'elite') level.findMs = level.findMs.map((ms) => ms * ELITE_SPEED);
  return {
    // Bosses use only their own debuff
    bot: {
      id,
      isBoss,
      avatar: icon,
      portrait: isBoss ? portrait : null,
      favourite: attack ?? null,
      favouriteChance: 1,
      ...(isBoss
        ? { debuffs: [attack], weak, immune: lovesOwn ? [] : [attack], boost: lovesOwn ? [attack] : [] }
        : RIVALS[rival]),
    },
    level,
    cardsToWin: Math.round(mix(...HEALTH[type], index / (JOURNEY.length - 1))),
  };
}

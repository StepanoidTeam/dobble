// ===== Journey =====
// One seamless map from the bottom to the top, one boss for every biome.
// row counts from the start, x is a percentage of the map width.
// image is a file from images/campaign, icon is an emoji: the only picture of
// the level if there is no image, and the face of the rival in the duel.
// attack is the debuff of the boss, the same keys as in abilities/index.js

export const BIOMES = [
  {
    id: 'park',
    row: -0.6, // the biome begins here
    sky: '#4f8fe8',
    falling: '🌼',
    scenery: [
      { image: 'tree', row: 0.45, x: 14 },
      { image: 'tree', row: 0.85, x: 88 },
      { image: 'pawn', row: 1.55, x: 90 },
      { image: 'tree', row: 2.75, x: 12 },
      { image: 'pawn', row: 3.05, x: 91 },
    ],
  },
  {
    id: 'autumn',
    row: 3.75,
    sky: '#c9683c',
    falling: '🍁',
    scenery: [
      { image: 'tree', row: 3.85, x: 88 },
      { image: 'tree', row: 4.75, x: 49 },
      { image: 'tree', row: 5.95, x: 13 },
      { image: 'tree', row: 6.3, x: 90 },
    ],
  },
  {
    id: 'dark',
    row: 7.05,
    sky: '#2c2a5e',
    falling: '🕸️',
    scenery: [
      { image: 'tree', row: 7.1, x: 12 },
      { image: 'tree', row: 7.75, x: 88 },
      { image: 'tree', row: 9.2, x: 11 },
      { image: 'tree', row: 9.65, x: 90 },
    ],
  },
  {
    id: 'winter',
    row: 10.35,
    sky: '#6ba8d9',
    falling: '❄️',
    scenery: [
      { image: 'fir', row: 10.4, x: 13 },
      { image: 'fir', row: 11.4, x: 50 },
      { image: 'fir', row: 12.5, x: 89 },
      { image: 'fir', row: 13, x: 11 },
    ],
  },
  {
    id: 'volcano',
    row: 13.65,
    sky: '#7a2244',
    falling: null, // sparks fly up
    scenery: [
      { image: 'rock', row: 13.65, x: 88 },
      { image: 'rock', row: 14.7, x: 50 },
      { image: 'rock', row: 15.9, x: 11 },
      { image: 'rock', row: 16.3, x: 91 },
    ],
  },
];

export const LEVELS = [
  { id: 'start', biome: 'park', type: 'start', image: 'nodes/start', row: 0, x: 50, next: ['ladybug'] },
  { id: 'ladybug', biome: 'park', type: 'duel', icon: '🐞', row: 1, x: 50, next: ['parkChest', 'frog'] },
  { id: 'parkChest', biome: 'park', type: 'chest', image: 'nodes/treasure', row: 2, x: 25, next: ['knight'] },
  { id: 'frog', biome: 'park', type: 'duel', icon: '🐸', row: 2, x: 75, next: ['knight'] },
  { id: 'knight', biome: 'park', type: 'boss', icon: '♟️', image: 'bosses/knight', attack: 'knight', row: 3.15, x: 50, next: ['owl', 'autumnEvent'] },

  { id: 'owl', biome: 'autumn', type: 'duel', icon: '🦉', row: 4.3, x: 24, next: ['parrot', 'autumnRest'] },
  { id: 'autumnEvent', biome: 'autumn', type: 'event', image: 'nodes/event', row: 4.3, x: 74, next: ['autumnRest', 'turtle'] },
  { id: 'parrot', biome: 'autumn', type: 'elite', icon: '🦜', row: 5.3, x: 18, next: ['maple'] },
  { id: 'autumnRest', biome: 'autumn', type: 'rest', image: 'nodes/rest', row: 5.3, x: 50, next: ['maple'] },
  { id: 'turtle', biome: 'autumn', type: 'duel', icon: '🐢', row: 5.3, x: 82, next: ['maple'] },
  { id: 'maple', biome: 'autumn', type: 'boss', icon: '🍁', image: 'bosses/maple', attack: 'tornado', row: 6.45, x: 50, next: ['cat'] },

  { id: 'cat', biome: 'dark', type: 'duel', icon: '🐱', row: 7.6, x: 50, next: ['ghost', 'darkEvent', 'darkChest'] },
  { id: 'ghost', biome: 'dark', type: 'elite', icon: '👻', row: 8.6, x: 18, next: ['spider'] },
  { id: 'darkEvent', biome: 'dark', type: 'event', image: 'nodes/event', row: 8.6, x: 50, next: ['spider'] },
  { id: 'darkChest', biome: 'dark', type: 'chest', image: 'nodes/treasure', row: 8.6, x: 82, next: ['spider'] },
  { id: 'spider', biome: 'dark', type: 'boss', icon: '🕷️', image: 'bosses/spider-queen', attack: 'spider', row: 9.75, x: 50, next: ['penguin', 'winterChest'] },

  { id: 'penguin', biome: 'winter', type: 'duel', icon: '🐧', row: 10.9, x: 26, next: ['whale', 'winterRest'] },
  { id: 'winterChest', biome: 'winter', type: 'chest', image: 'nodes/treasure', row: 10.9, x: 74, next: ['winterRest'] },
  { id: 'whale', biome: 'winter', type: 'elite', icon: '🐳', row: 11.9, x: 24, next: ['snowman'] },
  { id: 'winterRest', biome: 'winter', type: 'rest', image: 'nodes/rest', row: 11.9, x: 76, next: ['snowman'] },
  { id: 'snowman', biome: 'winter', type: 'boss', icon: '⛄', image: 'bosses/snowman', attack: 'freeze', row: 13.05, x: 50, next: ['dinosaur', 'volcanoEvent'] },

  { id: 'dinosaur', biome: 'volcano', type: 'duel', icon: '🦖', row: 14.2, x: 25, next: ['dragon', 'volcanoChest'] },
  { id: 'volcanoEvent', biome: 'volcano', type: 'event', image: 'nodes/event', row: 14.2, x: 75, next: ['volcanoChest', 'volcanoRest'] },
  { id: 'dragon', biome: 'volcano', type: 'elite', icon: '🐉', row: 15.2, x: 18, next: ['flame'] },
  { id: 'volcanoChest', biome: 'volcano', type: 'chest', image: 'nodes/treasure', row: 15.2, x: 50, next: ['flame'] },
  { id: 'volcanoRest', biome: 'volcano', type: 'rest', image: 'nodes/rest', row: 15.2, x: 82, next: ['flame'] },
  { id: 'flame', biome: 'volcano', type: 'boss', icon: '🔥', image: 'bosses/flame-lord', attack: 'fire', row: 16.35, x: 50, next: [] },
];

// ===== Rivals =====
// Times are in ms, see duel/duel-bot.js. Rivals of a biome do not attack until
// the player has met the first boss, then they throw what he already knows.

const RIVALS = {
  park: { findMs: [3700, 8400], mistakeChance: 0.18, attackMs: null, guardMs: null },
  autumn: { findMs: [3000, 7000], mistakeChance: 0.15, attackMs: [14000, 20000], guardMs: null },
  dark: { findMs: [2400, 5600], mistakeChance: 0.13, attackMs: [12000, 18000], guardMs: [30000, 45000] },
  winter: { findMs: [2000, 4600], mistakeChance: 0.11, attackMs: [11000, 16000], guardMs: [26000, 40000] },
  volcano: { findMs: [1700, 3900], mistakeChance: 0.1, attackMs: [9000, 14000], guardMs: [22000, 34000] },
};
const ELITE_SPEED = 0.85; // share of the usual search time
const BOSS_ATTACK_MS = [7000, 11000];
const CARDS_TO_WIN = { duel: 5, elite: 5, event: 5, boss: 7 };

// Everything the duel needs to know about the rival of the level
export function getRival({ id, type, biome, icon, attack }) {
  const level = { ...RIVALS[biome] };
  const known = [];
  for (const other of LEVELS) {
    if (other.biome === biome) break;
    if (other.attack) known.push(other.attack);
  }
  const isBoss = type === 'boss';
  if (isBoss) level.attackMs = BOSS_ATTACK_MS;
  if (type === 'elite') level.findMs = level.findMs.map((ms) => ms * ELITE_SPEED);
  return {
    // Bosses use only their own debuff
    bot: {
      id,
      isBoss,
      avatar: icon,
      favourite: attack ?? null,
      favouriteChance: 1,
      debuffs: isBoss ? [attack] : known,
    },
    level,
    cardsToWin: CARDS_TO_WIN[type],
  };
}

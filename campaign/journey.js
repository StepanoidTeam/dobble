// ===== Journey =====
// One seamless map from the bottom to the top, one boss for every biome.
// row counts from the start, x is a percentage of the map width.
// image is a file from images/campaign, icon is an emoji until there is a picture.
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
    id: 'winter',
    row: 7.05,
    sky: '#6ba8d9',
    falling: '❄️',
    scenery: [
      { image: 'fir', row: 7.1, x: 13 },
      { image: 'fir', row: 8.1, x: 50 },
      { image: 'fir', row: 9.2, x: 89 },
      { image: 'fir', row: 9.7, x: 11 },
    ],
  },
  {
    id: 'volcano',
    row: 10.35,
    sky: '#7a2244',
    falling: null, // sparks fly up
    scenery: [
      { image: 'rock', row: 10.35, x: 88 },
      { image: 'rock', row: 11.4, x: 50 },
      { image: 'rock', row: 12.6, x: 11 },
      { image: 'rock', row: 13, x: 91 },
    ],
  },
];

export const LEVELS = [
  { id: 'start', biome: 'park', type: 'start', image: 'nodes/start', row: 0, x: 50, next: ['ladybug'] },
  { id: 'ladybug', biome: 'park', type: 'duel', icon: '🐞', row: 1, x: 50, next: ['parkChest', 'frog'] },
  { id: 'parkChest', biome: 'park', type: 'chest', image: 'nodes/treasure', row: 2, x: 25, next: ['knight'] },
  { id: 'frog', biome: 'park', type: 'duel', icon: '🐸', row: 2, x: 75, next: ['knight'] },
  { id: 'knight', biome: 'park', type: 'boss', icon: '♟️', attack: 'knight', row: 3.15, x: 50, next: ['owl', 'autumnEvent'] },

  { id: 'owl', biome: 'autumn', type: 'duel', icon: '🦉', row: 4.3, x: 24, next: ['parrot', 'autumnRest'] },
  { id: 'autumnEvent', biome: 'autumn', type: 'event', image: 'nodes/event', row: 4.3, x: 74, next: ['autumnRest', 'turtle'] },
  { id: 'parrot', biome: 'autumn', type: 'elite', icon: '🦜', row: 5.3, x: 18, next: ['maple'] },
  { id: 'autumnRest', biome: 'autumn', type: 'rest', image: 'nodes/rest', row: 5.3, x: 50, next: ['maple'] },
  { id: 'turtle', biome: 'autumn', type: 'duel', icon: '🐢', row: 5.3, x: 82, next: ['maple'] },
  { id: 'maple', biome: 'autumn', type: 'boss', icon: '🍁', attack: 'tornado', row: 6.45, x: 50, next: ['penguin', 'winterChest'] },

  { id: 'penguin', biome: 'winter', type: 'duel', icon: '🐧', row: 7.6, x: 26, next: ['whale', 'winterRest'] },
  { id: 'winterChest', biome: 'winter', type: 'chest', image: 'nodes/treasure', row: 7.6, x: 74, next: ['winterRest'] },
  { id: 'whale', biome: 'winter', type: 'elite', icon: '🐳', row: 8.6, x: 24, next: ['snowman'] },
  { id: 'winterRest', biome: 'winter', type: 'rest', image: 'nodes/rest', row: 8.6, x: 76, next: ['snowman'] },
  { id: 'snowman', biome: 'winter', type: 'boss', icon: '⛄', attack: 'freeze', row: 9.75, x: 50, next: ['dinosaur', 'volcanoEvent'] },

  { id: 'dinosaur', biome: 'volcano', type: 'duel', icon: '🦖', row: 10.9, x: 25, next: ['dragon', 'volcanoChest'] },
  { id: 'volcanoEvent', biome: 'volcano', type: 'event', image: 'nodes/event', row: 10.9, x: 75, next: ['volcanoChest', 'volcanoRest'] },
  { id: 'dragon', biome: 'volcano', type: 'elite', icon: '🐉', row: 11.9, x: 18, next: ['flame'] },
  { id: 'volcanoChest', biome: 'volcano', type: 'chest', image: 'nodes/treasure', row: 11.9, x: 50, next: ['flame'] },
  { id: 'volcanoRest', biome: 'volcano', type: 'rest', image: 'nodes/rest', row: 11.9, x: 82, next: ['flame'] },
  { id: 'flame', biome: 'volcano', type: 'boss', image: 'bosses/flame-lord', attack: 'fire', row: 13.05, x: 50, next: [] },
];

// ===== Duel Bots =====
// Who the player fights with. Times are in ms.

export const LEVELS = {
  easy: { findMs: [3600, 8800], mistakeChance: 0.2, attackMs: [15000, 22000], guardMs: [40000, 60000] },
  medium: { findMs: [2500, 6200], mistakeChance: 0.12, attackMs: [11000, 17000], guardMs: [28000, 45000] },
  hard: { findMs: [1800, 4300], mistakeChance: 0.06, attackMs: [8000, 13000], guardMs: [20000, 32000] },
};

export const BOTS = {
  // Loves whirlwinds: every second attack is a tornado
  maple: {
    avatar: '🍁',
    favourite: 'tornado',
    favouriteChance: 0.5,
    debuffs: ['tornado', 'scissors', 'cookie', 'rain', 'acid'],
  },
};

// ===== Progress =====
// What stays with the player between the runs: opened debuffs and coins.

import { ABILITIES } from '../abilities/index.js';

const PROGRESS_KEY = 'dobble_campaign_progress';
const RUN_KEY = 'dobble_campaign';

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? {};
  } catch {
    return {};
  }
}

export class Progress {
  constructor() {
    const { unlocked, coins } = read(PROGRESS_KEY);
    // Trophies of the prototype, when there was no collection
    const known = unlocked ?? read(RUN_KEY).hand ?? [];
    this.unlocked = known.filter((key) => Object.hasOwn(ABILITIES, key));
    this.coins = Number.isInteger(coins) ? coins : 0;
  }

  save() {
    const { unlocked, coins } = this;
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ unlocked, coins }));
  }

  has(key) {
    return this.unlocked.includes(key);
  }

  unlock(key) {
    if (!this.has(key)) this.unlocked.push(key);
    this.save();
  }

  addCoins(count) {
    this.coins = Math.max(0, this.coins + count);
    this.save();
  }
}

// ===== Duel Bot =====
// Pure logic without DOM and timers: the owner calls tick(ms). While the page
// is hidden nobody calls it, so the bot does not win behind the player's back.

import { ABILITIES } from '../abilities/index.js';
import { IMMUNITY_MS } from '../abilities/playback.js';
import { Random } from '../helpers/seeded-random.js';

export const WINDUP_MS = 1200; // the player sees the attack coming
export const AIM_MS = 750; // the rival dives at the symbol before it takes it
const MISTAKE_MS = 2000; // same penalty as for the player
const RETHINK_SHARE = 0.4; // after a mistake a part of the search starts over

// How much a debuff slows the search down. Obstacles stop it completely, but
// the bot breaks them sooner than they melt. Others last as on a real card.
const DEBUFF_EFFECTS = {
  freeze: { speed: 0, ms: 3500 },
  spider: { speed: 0, ms: 4000 },
  lock: { speed: 0, ms: 4500 },
  question: { speed: 0.3 },
  fire: { speed: 0.4 },
  tornado: { speed: 0.4 },
  rain: { speed: 0.45 },
  kiss: { speed: 0.45 },
  scissors: { speed: 0.55 },
  knight: { speed: 0.6 },
  acid: { speed: 0.65 },
  cookie: { speed: 0.65 },
};

// The weak spot of the rival
const WEAK_SPEED = 0.5;
const WEAK_TIME = 1.5;
// A debuff he likes
const BOOST_SPEED = 1.4;
const BOOST_MS = 5000;

const ANGRY_PAUSE = 0.65; // the boss with little health throws more often

// null means never
function randomBetween(range) {
  if (!range) return Infinity;
  const [min, max] = range;
  // the middle comes up more often than the edges
  return min + ((Math.random() + Math.random()) / 2) * (max - min);
}

export class DuelBot {
  // on: { aim(isMistake), find(ms), mistake(), canAttack(), windup(type), attack(type), guard(),
  // debuff(), weak(type), immune(type), boost(type) }
  // bot.weak, bot.immune and bot.boost: keys of debuffs
  constructor(bot, level, on) {
    this.bot = bot;
    this.level = level;
    this.on = on;
    this.queue = [];
    this.debuff = null;
    this.immuneLeft = 0;
    this.boostLeft = 0;
    this.penaltyLeft = 0;
    this.windup = null;
    this.isAngry = false;
    this.attackLeft = randomBetween(level.firstAttackMs ?? level.attackMs);
    this.guardLeft = randomBetween(level.guardMs);
    this.startRound();
  }

  // New cards on the table: the search starts from the beginning
  startRound() {
    this.searchLeft = randomBetween(this.level.findMs);
    this.searchTime = 0;
    this.aim = null;
  }

  get speed() {
    if (this.penaltyLeft > 0) return 0;
    return (this.debuff?.speed ?? 1) * (this.boostLeft > 0 ? BOOST_SPEED : 1);
  }

  // 0 — has just chosen a symbol, 1 — touches it
  get aimShare() {
    return this.aim ? Math.min(1, 1 - this.searchLeft / AIM_MS) : 0;
  }

  tick(ms) {
    this.boostLeft = Math.max(0, this.boostLeft - ms);
    this.tickDebuff(ms);
    this.tickGuard(ms);
    this.tickAttack(ms);
    this.tickSearch(ms);
  }

  tickSearch(ms) {
    this.searchTime += ms;
    const { speed } = this;
    this.penaltyLeft = Math.max(0, this.penaltyLeft - ms);
    this.searchLeft -= ms * speed;
    if (this.searchLeft <= AIM_MS && !this.aim) {
      this.aim = { isMistake: Math.random() < this.level.mistakeChance };
      this.on.aim(this.aim.isMistake);
    }
    if (this.searchLeft > 0) return;

    const { isMistake } = this.aim;
    this.aim = null;
    if (isMistake) {
      this.penaltyLeft = MISTAKE_MS;
      this.searchLeft = Math.max(AIM_MS, randomBetween(this.level.findMs) * RETHINK_SHARE);
      this.on.mistake();
      return;
    }
    this.searchLeft = Infinity; // until the next round
    this.on.find(this.searchTime);
  }

  // ===== Attacks and guards =====

  tickAttack(ms) {
    if (this.debuff?.speed === 0) return; // frozen hands do not throw
    if (this.windup) {
      this.windup.left -= ms;
      if (this.windup.left > 0) return;
      const { type } = this.windup;
      this.windup = null;
      this.attackLeft = randomBetween(this.level.attackMs);
      this.on.attack(type);
      return;
    }
    // The pause starts when the player's card is clean again, attacks do not pile up
    if (!this.on.canAttack()) return;
    this.attackLeft -= this.isAngry ? ms / ANGRY_PAUSE : ms;
    if (this.attackLeft > 0) return;
    const { favourite, favouriteChance, debuffs } = this.bot;
    const others = debuffs.filter((key) => key !== favourite);
    const type =
      favourite && (!others.length || Math.random() < favouriteChance)
        ? favourite
        : Random.sample(others);
    this.windup = { type, left: WINDUP_MS };
    this.on.windup(type);
  }

  tickGuard(ms) {
    this.guardLeft -= ms;
    if (this.guardLeft > 0) return;
    this.guardLeft = randomBetween(this.level.guardMs);
    this.on.guard();
  }

  // ===== Debuffs on the bot: the same rules as for the player =====

  // His own debuff that has come back from the mirror always works
  takeDebuff(type, { isReflected = false } = {}) {
    if (!isReflected && this.bot.immune?.includes(type)) {
      this.on.immune(type);
      return;
    }
    if (!isReflected && this.bot.boost?.includes(type)) {
      this.boostLeft = BOOST_MS;
      this.on.boost(type);
      return;
    }
    if (this.immuneLeft > 0) return;
    this.queue.push(type);
    if (!this.debuff) this.nextDebuff();
    else this.on.debuff();
  }

  nextDebuff() {
    const type = this.queue.shift();
    if (type) {
      const isWeak = !!this.bot.weak?.includes(type);
      const { speed, ms = ABILITIES[type].DURATION_MS } = DEBUFF_EFFECTS[type];
      const time = ms * (isWeak ? WEAK_TIME : 1);
      this.debuff = { type, speed: speed * (isWeak ? WEAK_SPEED : 1), ms: time, left: time };
      if (isWeak) this.on.weak(type);
    }
    this.on.debuff();
  }

  // A debuff belongs to the card it was thrown at
  endDebuff() {
    if (!this.debuff) return;
    this.debuff = null;
    this.immuneLeft = IMMUNITY_MS;
    this.on.debuff();
  }

  tickDebuff(ms) {
    if (this.immuneLeft > 0) {
      this.immuneLeft -= ms;
      if (this.immuneLeft <= 0) this.nextDebuff();
      return;
    }
    if (!this.debuff) return;
    this.debuff.left -= ms;
    if (this.debuff.left <= 0) this.endDebuff();
  }
}

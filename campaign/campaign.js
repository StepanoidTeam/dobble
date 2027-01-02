// ===== Campaign =====
// The run: levels of the map, duels, lives, trophies, bonuses, coins and keys.

import { ABILITIES } from '../abilities/index.js';
import { SUPPORT } from '../abilities/support.js';
import { AudioManager } from '../audio-manager.js';
import { Duel } from '../duel/duel.js';
import { loadMyAvatar } from '../helpers/my-avatar.js';
import { launchConfetti, stopConfetti } from '../helpers/confetti.js';
import { t } from '../helpers/i18n.js';
import { Random } from '../helpers/seeded-random.js';
import { renderEmojiHtml } from '../helpers/ui-utils.js';
import {
  BONUSES,
  BONUS_NUMBERS,
  KEY_PRICE,
  MAX_LIVES,
  getAvailableBonuses,
  getCoinReward,
  getDuelBonuses,
  getHandSize,
  slowDown,
} from './bonuses.js';
import { CampaignMap } from './campaign-map.js';
import { openChest } from './chest.js';
import { showDialog } from './dialog.js';
import { showItems } from './items.js';
import { BIOMES, LEVELS, MY_HEALTH, getRival } from './journey.js';
import { Progress } from './progress.js';
import { showShop } from './shop.js';
import { showUnlock } from './unlock.js';

const SAVE_KEY = 'dobble_campaign';
const START_LIVES = 3;
const CHEST_CHOICES = 3;
const SHOP_GOODS = 3;
const COINS = { duel: 10, elite: 20, event: 15, boss: 30 };
const FULL_LIVES_COINS = 15; // instead of a life
const CHEST_COINS = 40; // may be the prize of the boss's chest
const LOST_COINS = 0.5; // share of the coins that is lost with the last life
const EVENTS = ['gift', 'life', 'key', 'coins', 'ambush', 'ambush'];

const levelById = new Map(LEVELS.map((level) => [level.id, level]));

export class Campaign {
  constructor({ $map, $duel, $bar }) {
    this.$duel = $duel;
    this.$bar = $bar;
    this.progress = new Progress();
    this.duel = new Duel($duel, { onQuit: () => this.askToSurrender() });
    this.map = new CampaignMap($map, {
      biomes: BIOMES,
      levels: LEVELS,
      hero: loadMyAvatar(),
      canEnter: (level) => this.canEnter(level),
      onArrive: (level) => this.playLevel(level),
      onRoute: (route) => {
        this.run.route = [...route];
        this.save();
      },
    });
    this.renderBar();
  }

  // Goes on with the saved run or starts a new one
  begin() {
    const saved = this.load();
    if (!saved) {
      this.newGame();
      return;
    }
    this.run = saved;
    this.map.setRoute(saved.route);
    this.renderRun();
  }

  // trophy: a debuff from the collection
  newGame(trophy = null) {
    stopConfetti();
    const hand = trophy ? [trophy] : [];
    this.run = {
      route: ['start'],
      lives: START_LIVES,
      keys: 0,
      bonuses: {},
      trophies: [...hand], // all the debuffs of this run
      hand, // those which go to the duel
    };
    this.save();
    this.renderRun();
    this.map.playIntro();
  }

  // ===== Save =====

  save() {
    localStorage.setItem(SAVE_KEY, JSON.stringify(this.run));
  }

  load() {
    try {
      const run = JSON.parse(localStorage.getItem(SAVE_KEY));
      const isRoad = run.route.every(
        (id, i) => (i ? levelById.get(run.route[i - 1]).next.includes(id) : id === 'start'),
      );
      const isKnown =
        run.trophies.every((key) => Object.hasOwn(ABILITIES, key)) &&
        run.hand.every((key) => run.trophies.includes(key)) &&
        Number.isInteger(run.keys) &&
        Object.keys(run.bonuses).every((key) => Object.hasOwn(BONUSES, key));
      // Nothing has happened yet: better to show the flight again
      const isFresh =
        run.route.length === 1 && !run.hand.length && run.lives === START_LIVES;
      return isRoad && isKnown && run.lives > 0 && !isFresh ? run : null;
    } catch {
      return null; // no save or the map has changed since then
    }
  }

  // ===== Bottom bar =====

  renderBar() {
    this.$bar.innerHTML = `
      <a class="campaign-home" href="./index.html">
        <svg viewBox="0 0 24 24" fill="currentColor" width="26" height="26" aria-hidden="true">
          <path d="M12 3 2.5 11.2l1.3 1.5L5 11.7V20h5v-5h4v5h5v-8.3l1.2 1 1.3-1.5z" />
        </svg>
      </a>
      <button class="campaign-items"></button>
      <span class="campaign-things"></span>`;
    this.$bar.querySelector('.campaign-home').setAttribute('aria-label', t('btn.exit'));
    const $items = this.$bar.querySelector('.campaign-items');
    $items.textContent = t('items.title');
    $items.addEventListener('click', () => this.openItems());
  }

  renderRun() {
    const { lives, keys } = this.run;
    this.map.$map.classList.toggle('map--no-keys', !keys);
    const things = [
      { icon: '🪙', count: this.progress.coins, label: t('run.coins') },
      { icon: '🔑', count: keys, label: t('run.keys') },
      { icon: '❤️', count: lives, label: t('run.bonus.life') },
    ];
    this.$bar.querySelector('.campaign-things').innerHTML = things
      .map(
        ({ icon, count, label }) => `
          <span class="campaign-thing" role="img" aria-label="${label}: ${count}">
            ${renderEmojiHtml(icon, 'classicSet')}<b>${count}</b>
          </span>`,
      )
      .join('');
  }

  async openItems() {
    if (this.map.isBusy) return;
    const { progress, run } = this;
    const answer = await showItems({ progress, run, onHandChange: () => this.save() });
    if (answer === 'restart') this.askToRestart();
  }

  // One debuff of the collection may go to the next run
  async askToRestart() {
    const { unlocked } = this.progress;
    if (!unlocked.length && this.run.route.length === 1) {
      this.newGame();
      return;
    }
    const answer = await showDialog({
      title: t('run.restartTitle'),
      text: t(unlocked.length ? 'run.restartTrophy' : 'run.restartText'),
      isGrid: unlocked.length > 1,
      options: [
        ...unlocked.map((key) => ({
          value: key,
          icon: ABILITIES[key].ICON,
          label: t(`ability.${key}`),
        })),
        ...(unlocked.length ? [] : [{ value: 'none', label: t('map.newGame') }]),
        { value: 'cancel', label: t('btn.cancel'), isMain: true },
      ],
    });
    if (answer === 'cancel') return;
    this.newGame(answer === 'none' ? null : answer);
  }

  // ===== Coins and keys =====

  // Returns the reward for the dialog
  earn(coins, keys = 0) {
    const count = getCoinReward(coins, this.run.bonuses);
    this.progress.addCoins(count);
    this.run.keys += keys;
    this.renderRun();
    return [
      { icon: '🪙', text: `+${count}` },
      ...(keys ? [{ icon: '🔑', text: `+${keys}` }] : []),
    ];
  }

  // A chest without a key stays closed, the other camp is always free
  canEnter(level) {
    if (level.type !== 'chest' || this.run.keys > 0) return true;
    showDialog({
      picture: level,
      title: t('run.noKeyTitle'),
      text: t('run.noKeyText'),
      options: [{ value: true, label: t('btn.continue'), isMain: true }],
    });
    return false;
  }

  // ===== Levels =====

  // Returns true if the hero may go on
  async playLevel(level) {
    if (level.type === 'chest') {
      this.run.keys--;
      this.renderRun();
      await this.openBonusChest(CHEST_CHOICES);
      return true;
    }
    if (level.type === 'rest') {
      await this.giveLife(level, t('map.rest'));
      return true;
    }
    if (level.type === 'shop') {
      await this.trade(level);
      return true;
    }
    if (level.type === 'event') return this.playEvent(level);
    return this.fight(level);
  }

  async playEvent(level) {
    const event = Random.sample(EVENTS);
    if (event === 'gift') {
      await this.openBonusChest(CHEST_CHOICES);
      return true;
    }
    if (event === 'life') {
      await this.giveLife(level, t('run.eventLife'));
      return true;
    }
    if (event !== 'ambush') {
      await showDialog({
        picture: level,
        title: t('run.eventGift'),
        rewards: event === 'key' ? this.earn(0, 1).slice(1) : this.earn(COINS.boss),
        options: [{ value: true, label: t('btn.continue'), isMain: true }],
      });
      return true;
    }
    // Somebody from the same biome jumps out
    const rival = Random.sample(
      LEVELS.filter(({ biome, type }) => biome === level.biome && type === 'duel'),
    );
    return this.fight({ ...level, icon: rival.icon, image: null, rival: rival.id });
  }

  // With all the hearts full the player gets coins
  async giveLife(picture, title) {
    const isFull = this.run.lives >= MAX_LIVES;
    const rewards = isFull ? this.earn(FULL_LIVES_COINS) : [{ icon: '❤️', text: '+1' }];
    if (!isFull) this.run.lives++;
    this.renderRun();
    await showDialog({
      picture,
      title,
      text: isFull ? t('run.lifeFull') : t('run.lifeText', { count: this.run.lives }),
      rewards,
      options: [{ value: true, label: t('btn.continue'), isMain: true }],
    });
  }

  takeBonus(key) {
    if (key === 'life') this.run.lives++;
    else this.run.bonuses[key] = (this.run.bonuses[key] ?? 0) + 1;
    this.renderRun();
  }

  // choices: how many bonuses the player sees to take one of them. Without it
  // the chest gives something itself.
  async openBonusChest(choices) {
    const coins = {
      key: 'coins',
      icon: '🪙',
      label: `+${getCoinReward(CHEST_COINS, this.run.bonuses)}`,
      text: t('run.coins'),
    };
    const bonuses = Random.shuffle(getAvailableBonuses(this.run)).map((key) => ({
      key,
      icon: BONUSES[key].icon,
      label: t(`run.bonus.${key}`),
      text: t(`run.bonusText.${key}`, BONUS_NUMBERS[key]),
    }));
    const rewards = choices ? [...bonuses, coins].slice(0, choices) : [...bonuses, coins];
    const { key } = await openChest({
      rewards,
      prize: choices ? null : Random.sample(rewards),
      burst: 'treasure',
    });
    if (key === 'coins') this.earn(CHEST_COINS);
    else this.takeBonus(key);
  }

  // The player may buy several things
  async trade(level) {
    const goods = [
      { key: 'key', icon: '🔑', price: KEY_PRICE, label: t('run.key'), text: t('run.keyText') },
      ...Random.shuffle(getAvailableBonuses(this.run))
        .slice(0, SHOP_GOODS)
        .map((key) => ({
          key,
          icon: BONUSES[key].icon,
          price: BONUSES[key].price,
          label: t(`run.bonus.${key}`),
          text: t(`run.bonusText.${key}`, BONUS_NUMBERS[key]),
        })),
    ];
    await showShop({
      picture: level,
      goods,
      getCoins: () => this.progress.coins,
      buy: ({ key, price }) => {
        this.progress.addCoins(-price);
        if (key === 'key') this.run.keys++;
        else this.takeBonus(key);
        this.renderRun();
        this.save();
      },
    });
  }

  // ===== Fights =====

  async fight(level) {
    const { bot, level: skill, cardsToWin } = getRival(level);
    bot.name = t(bot.isBoss ? `map.boss.${level.id}` : `run.rival.${level.rival ?? level.id}`);
    const duelBonuses = getDuelBonuses(this.run.bonuses);
    // The rule is told once, before the first fight
    const text =
      level.type === 'event'
        ? t('run.eventAmbush')
        : this.run.route.length === 1
          ? t('run.rules')
          : '';
    const showRival = () => showDialog({
      picture: level,
      title: bot.name,
      text,
      skills: this.getSkills(bot, skill),
      health: {
        left: Math.max(1, cardsToWin - duelBonuses.headStart),
        total: cardsToWin,
        danger: level.type === 'event' ? 'duel' : level.type,
        reason: duelBonuses.headStart
          ? {
              icon: BONUSES.headStart.icon,
              text: `${t('run.bonus.headStart')}: −${Math.min(duelBonuses.headStart, cardsToWin - 1)}`,
            }
          : null,
      },
      options: [
        { value: 'fight', label: t('run.fight'), isMain: true },
        ...(this.run.trophies.length > 1 ? [{ value: 'hand', label: t('run.changeHand') }] : []),
      ],
    });
    while ((await showRival()) === 'hand') {
      await showItems({
        progress: this.progress,
        run: this.run,
        onHandChange: () => this.save(),
        canRestart: false,
      });
    }

    this.$duel.hidden = false;
    this.isFighting = true;
    const { isWin, isSurrender } = await Promise.race([
      this.duel.start({
        bot,
        level: slowDown(skill, this.run.bonuses),
        cardsToWin,
        myHealth: MY_HEALTH,
        abilities: this.run.hand,
        ...duelBonuses,
      }),
      new Promise((resolve) => {
        this.surrender = () => resolve({ isWin: false, isSurrender: true });
      }),
    ]);
    this.isFighting = false;
    if (isSurrender) this.duel.stop();
    this.$duel.hidden = true;
    if (isWin) {
      await this.celebrate(level);
      return true;
    }
    await this.loseLife(level);
    return false;
  }

  // Everything the rival can throw or put on, and what works on him
  getSkills({ name, debuffs, weak, immune, boost }, { attackMs, guardMs }) {
    const { hand } = this.run;
    const toRow = (title, keys, getText, isMine = () => false) => ({
      title: t(title),
      items: keys.map((key) => ({
        icon: (ABILITIES[key] ?? SUPPORT[key]).ICON,
        label: t(`ability.${key}`),
        text: getText(key),
        isMine: isMine(key),
      })),
    });
    const isMine = (key) => hand.includes(key);
    return [
      toRow(
        'run.skills',
        [...(attackMs ? debuffs : []), ...(guardMs ? ['shield', 'mirror'] : [])],
        (key) => t(`run.tip.${key}`),
      ),
      toRow('run.weak', weak, (key) => t('run.weakText', { name, debuff: t(`ability.${key}`) }), isMine),
      toRow('run.immune', immune, (key) => t('run.immuneText', { name, debuff: t(`ability.${key}`) }), isMine),
      {
        ...toRow('run.boost', boost, (key) => t('run.boostText', { name, debuff: t(`ability.${key}`) }), isMine),
        isDanger: true,
      },
    ].filter(({ items }) => items.length);
  }

  async askToSurrender() {
    const { isPaused, isPlaying, isOver } = this.duel;
    if (!this.isFighting || isPaused || !isPlaying || isOver) return;
    this.duel.isPaused = true;
    const isSure = await showDialog({
      title: t('run.surrenderTitle'),
      text: t('run.surrenderText'),
      options: [
        { value: false, label: t('run.keepFighting'), isMain: true },
        { value: true, label: t('run.surrender'), tag: { icon: '❤️', text: '−1' } },
      ],
    });
    this.duel.isPaused = false;
    if (isSure) this.surrender();
  }

  async celebrate(level) {
    const isBoss = level.type === 'boss';
    const rewards = this.earn(COINS[level.type], level.type === 'elite' || level.hasKey ? 1 : 0);
    if (!isBoss) {
      await showDialog({
        picture: level,
        title: t('duel.win'),
        rewards,
        isWin: true,
        options: [{ value: true, label: t('btn.continue'), isMain: true }],
      });
      return;
    }
    await this.takeTrophy(level, rewards);
    if (level.next.length) {
      await this.openBonusChest();
      return;
    }
    launchConfetti();
    await showDialog({
      picture: { image: 'nodes/treasure' },
      title: t('run.finalTitle'),
      text: t('run.finalText'),
      options: [{ value: true, label: t('btn.continue'), isMain: true }],
    });
  }

  // The boss gives away the debuff he has been throwing
  async takeTrophy({ attack }, rewards) {
    const { hand, trophies } = this.run;
    this.progress.unlock(attack);
    await showUnlock(attack, rewards);
    stopConfetti();
    // It could have come from the collection at the start of the run
    if (trophies.includes(attack)) return;
    trophies.push(attack);
    if (hand.length < getHandSize(this.run.bonuses)) {
      hand.push(attack);
      return;
    }
    const out = await showDialog({
      title: t('run.trophyFullTitle'),
      text: t('run.trophyFull'),
      isGrid: true,
      options: [...hand, attack].map((value) => ({
        value,
        icon: ABILITIES[value].ICON,
        label: t(`ability.${value}`),
      })),
    });
    this.run.hand = [...hand, attack].filter((key) => key !== out);
  }

  async loseLife(level) {
    this.run.lives--;
    this.renderRun();
    if (this.run.lives > 0) {
      this.save();
      await showDialog({
        picture: level,
        title: t('duel.lose'),
        text: t('run.livesLeft', { count: this.run.lives }),
        rewards: [{ icon: '❤️', text: '−1' }],
        options: [{ value: true, label: t('btn.continue'), isMain: true }],
      });
      return;
    }

    // The run is over: back to the last boss, the trophies stay, the bonuses burn
    const { route } = this.run;
    const lastBoss = route.findLastIndex((id) => levelById.get(id).type === 'boss');
    this.run.route = route.slice(0, Math.max(0, lastBoss) + 1);
    this.run.lives = START_LIVES;
    const lost = Object.entries(this.run.bonuses).map(([key, count]) => ({
      icon: BONUSES[key].icon,
      text: `−${count}`,
    }));
    this.run.bonuses = {};
    // Without the bonus slot the hand is smaller
    this.run.hand = this.run.hand.slice(0, getHandSize({}));
    const lostCoins = Math.ceil(this.progress.coins * LOST_COINS);
    this.progress.addCoins(-lostCoins);
    this.save();
    await showDialog({
      picture: level,
      title: t('run.overTitle'),
      text: t(lastBoss > 0 ? 'run.overText' : 'run.overStart'),
      rewards: [
        { icon: '❤️', text: '−1' },
        ...(lostCoins ? [{ icon: '🪙', text: `−${lostCoins}` }] : []),
        ...lost,
      ],
      options: [{ value: true, label: t('run.again'), isMain: true }],
    });
    this.renderRun();
    this.map.returnTo(this.run.route);
  }
}

// ===== Campaign =====
// The run: levels of the map, duels, lives, trophies and bonuses.

import { ABILITIES } from '../abilities/index.js';
import { AudioManager } from '../audio-manager.js';
import { Duel, MY_AVATAR } from '../duel/duel.js';
import { launchConfetti, stopConfetti } from '../helpers/confetti.js';
import { t } from '../helpers/i18n.js';
import { Random } from '../helpers/seeded-random.js';
import { renderEmojiHtml } from '../helpers/ui-utils.js';
import { BONUSES, MAX_LIVES, getAvailableBonuses, getDuelBonuses } from './bonuses.js';
import { CampaignMap } from './campaign-map.js';
import { showDialog } from './dialog.js';
import { BIOMES, LEVELS, getRival } from './journey.js';

const SAVE_KEY = 'dobble_campaign';
const START_LIVES = 3;
const HAND_SIZE = 3; // debuffs the player takes to the duel
const CHOICES = { duel: 2, chest: 2, event: 2, elite: 3, boss: 3 };
const EVENTS = ['gift', 'life', 'ambush'];

const levelById = new Map(LEVELS.map((level) => [level.id, level]));

export class Campaign {
  constructor({ $map, $duel, $bar }) {
    this.$duel = $duel;
    this.$bar = $bar;
    this.duel = new Duel($duel, { onQuit: () => this.askToSurrender() });
    this.map = new CampaignMap($map, {
      biomes: BIOMES,
      levels: LEVELS,
      hero: MY_AVATAR,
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

  // trophy: the debuff taken from the previous run
  newGame(trophy = null) {
    stopConfetti();
    this.run = { route: ['start'], lives: START_LIVES, bonuses: {}, hand: trophy ? [trophy] : [] };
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
        run.hand.every((key) => Object.hasOwn(ABILITIES, key)) &&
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
      <button class="campaign-restart"></button>
      <span class="campaign-things"></span>
      <span class="campaign-lives" role="img"></span>`;
    const $restart = this.$bar.querySelector('.campaign-restart');
    $restart.textContent = t('map.newGame');
    $restart.addEventListener('click', () => this.askToRestart());
  }

  renderRun() {
    const { lives, bonuses, hand } = this.run;
    const icons = [
      ...hand.map((key) => ({ icon: ABILITIES[key].ICON, label: t(`ability.${key}`) })),
      ...Object.entries(bonuses).map(([key, count]) => ({
        icon: BONUSES[key].icon,
        label: t(`run.bonus.${key}`),
        count,
      })),
    ];
    this.$bar.querySelector('.campaign-things').innerHTML = icons
      .map(
        ({ icon, label, count }) => `
          <span class="campaign-thing" role="img" aria-label="${label}">
            ${renderEmojiHtml(icon, 'classicSet')}${count > 1 ? `<b>${count}</b>` : ''}
          </span>`,
      )
      .join('');
    const $lives = this.$bar.querySelector('.campaign-lives');
    $lives.setAttribute('aria-label', t('run.lives', { count: lives }));
    $lives.innerHTML = `${renderEmojiHtml('❤️', 'classicSet')}<b>${lives}</b>`;
  }

  // One trophy may go to the next run
  async askToRestart() {
    if (this.map.isBusy) return;
    const { hand, route } = this.run;
    if (!hand.length && route.length === 1) {
      this.newGame();
      return;
    }
    const answer = await showDialog({
      title: t('run.restartTitle'),
      text: t(hand.length ? 'run.restartTrophy' : 'run.restartText'),
      options: [
        ...hand.map((key) => ({
          value: key,
          icon: ABILITIES[key].ICON,
          label: t(`ability.${key}`),
        })),
        ...(hand.length ? [] : [{ value: 'none', label: t('map.newGame') }]),
        { value: 'cancel', label: t('btn.cancel'), isMain: true },
      ],
    });
    if (answer === 'cancel') return;
    this.newGame(answer === 'none' ? null : answer);
  }

  // ===== Levels =====

  // Returns true if the hero may go on
  async playLevel(level) {
    if (level.type === 'chest') {
      await this.giveBonus({ picture: level, title: t('map.chest'), type: 'chest' });
      return true;
    }
    if (level.type === 'rest') {
      await this.giveLife(level, t('map.rest'));
      return true;
    }
    if (level.type === 'event') return this.playEvent(level);
    return this.fight(level);
  }

  async playEvent(level) {
    const event = Random.sample(EVENTS);
    if (event === 'gift') {
      await this.giveBonus({ picture: level, title: t('run.eventGift'), type: 'event' });
      return true;
    }
    if (event === 'life') {
      await this.giveLife(level, t('run.eventLife'));
      return true;
    }
    // Somebody from the same biome jumps out
    const rival = Random.sample(
      LEVELS.filter(({ biome, type }) => biome === level.biome && type === 'duel'),
    );
    return this.fight({ ...level, icon: rival.icon, image: null, name: rival.id });
  }

  async giveLife(picture, title) {
    this.run.lives = Math.min(MAX_LIVES, this.run.lives + 1);
    this.renderRun();
    await showDialog({
      picture,
      title,
      text: t('run.lifeText', { count: this.run.lives }),
      options: [{ value: true, label: t('btn.continue'), isMain: true }],
    });
  }

  async giveBonus({ picture, title, type }) {
    const keys = Random.shuffle(getAvailableBonuses(this.run)).slice(0, CHOICES[type]);
    if (!keys.length) return;
    const key = await showDialog({
      picture,
      title,
      text: t('run.choose'),
      options: keys.map((value) => ({
        value,
        icon: BONUSES[value].icon,
        label: t(`run.bonus.${value}`),
        text: t(`run.bonusText.${value}`),
      })),
    });
    if (key === 'life') this.run.lives++;
    else this.run.bonuses[key] = (this.run.bonuses[key] ?? 0) + 1;
    this.renderRun();
  }

  // ===== Fights =====

  async fight(level) {
    const { bot, level: skill, cardsToWin } = getRival(level);
    bot.name = t(bot.isBoss ? `map.boss.${level.id}` : `run.rival.${level.name ?? level.id}`);
    const rules = [t('run.rules', { count: cardsToWin })];
    if (bot.isBoss) rules.push(t(`run.tip.${level.attack}`));
    else if (level.type === 'event') rules.unshift(t('run.eventAmbush'));
    await showDialog({
      picture: level,
      title: bot.name,
      text: rules.join(' '),
      options: [{ value: true, label: t('run.fight'), isMain: true }],
    });

    this.$duel.hidden = false;
    this.isFighting = true;
    const { isWin, isSurrender } = await Promise.race([
      this.duel.start({
        bot,
        level: skill,
        cardsToWin,
        abilities: this.run.hand,
        ...getDuelBonuses(this.run.bonuses),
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

  async askToSurrender() {
    if (!this.isFighting || this.duel.isPaused || !this.duel.isPlaying) return;
    this.duel.isPaused = true;
    const isSure = await showDialog({
      title: t('run.surrenderTitle'),
      text: t('run.surrenderText'),
      options: [
        { value: false, label: t('run.keepFighting'), isMain: true },
        { value: true, label: t('run.surrender') },
      ],
    });
    this.duel.isPaused = false;
    if (isSure) this.surrender();
  }

  async celebrate(level) {
    if (level.type === 'boss') {
      launchConfetti();
      await this.takeTrophy(level);
    }
    if (!level.next.length) {
      await showDialog({
        picture: { image: 'nodes/treasure' },
        title: t('run.finalTitle'),
        text: t('run.finalText'),
        options: [{ value: true, label: t('btn.continue'), isMain: true }],
      });
      return;
    }
    await this.giveBonus({ picture: level, title: t('duel.win'), type: level.type });
  }

  // The boss gives away the debuff he has been throwing
  async takeTrophy(level) {
    const { hand } = this.run;
    const { attack } = level;
    const { ICON } = ABILITIES[attack];
    const title = t('run.trophyTitle');
    const isLast = !level.next.length;
    if (hand.includes(attack)) {
      // It came from the previous run, so the boss gives a life instead
      if (this.run.lives < MAX_LIVES) await this.giveLife(level, t('run.trophyOwned'));
      return;
    }
    if (hand.length < HAND_SIZE || isLast) {
      hand.push(attack); // after the final boss there is nobody to fight, all fit
      this.renderRun();
      await showDialog({
        picture: { icon: ICON },
        title,
        text: t(isLast ? 'run.trophyLast' : 'run.trophyText', { name: t(`ability.${attack}`) }),
        options: [{ value: true, label: t('btn.continue'), isMain: true }],
      });
      return;
    }
    const out = await showDialog({
      picture: level,
      title,
      text: t('run.trophyFull'),
      options: [...hand, attack].map((value) => ({
        value,
        icon: ABILITIES[value].ICON,
        label: t(`ability.${value}`),
      })),
    });
    this.run.hand = [...hand, attack].filter((key) => key !== out);
    this.renderRun();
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
        options: [{ value: true, label: t('btn.continue'), isMain: true }],
      });
      return;
    }

    // The run is over: back to the last boss, the trophies stay, the bonuses burn
    const { route } = this.run;
    const lastBoss = route.findLastIndex((id) => levelById.get(id).type === 'boss');
    this.run.route = route.slice(0, Math.max(0, lastBoss) + 1);
    this.run.lives = START_LIVES;
    this.run.bonuses = {};
    this.save();
    await showDialog({
      picture: level,
      title: t('run.overTitle'),
      text: t(lastBoss > 0 ? 'run.overText' : 'run.overStart'),
      options: [{ value: true, label: t('run.again'), isMain: true }],
    });
    this.renderRun();
    this.map.returnTo(this.run.route);
  }
}

import { AudioManager } from './audio-manager.js';
import { BOTS, LEVELS } from './duel/bots.js';
import { Duel } from './duel/duel.js';
import { launchConfetti, stopConfetti } from './helpers/confetti.js';
import { initI18n, t } from './helpers/i18n.js';

const CARDS_TO_WIN = 7;
const LEVEL_KEY = 'dobble_duel_level';

const DuelTest = {
  levelKey: 'medium',

  async init() {
    await initI18n();
    AudioManager.init();
    const saved = localStorage.getItem(LEVEL_KEY);
    if (Object.hasOwn(LEVELS, saved ?? '')) this.levelKey = saved;
    this.duel = new Duel($screenGame, {
      onQuit: () => {
        this.duel.stop();
        this.showStart();
      },
    });
    this.bindEvents();
    this.duel.prepare(this.getOptions());
    this.showStart();
  },

  bindEvents() {
    $btnStart.addEventListener('click', () => this.start());
    $levels.addEventListener('click', (event) => {
      const { level } = event.target.closest('[data-level]')?.dataset ?? {};
      if (!level) return;
      this.levelKey = level;
      localStorage.setItem(LEVEL_KEY, level);
      this.renderLevels();
    });
  },

  getOptions() {
    return {
      bot: { ...BOTS.maple, name: t('map.boss.maple') },
      level: LEVELS[this.levelKey],
      cardsToWin: CARDS_TO_WIN,
      supports: ['mirror', 'shield'],
    };
  },

  async start() {
    stopConfetti();
    $dialog.hidden = true;
    this.showResult(await this.duel.start(this.getOptions()));
  },

  renderLevels() {
    for (const $btn of $levels.children) {
      $btn.setAttribute('aria-pressed', String($btn.dataset.level === this.levelKey));
    }
  },

  showStart() {
    $dialogTitle.textContent = t('map.boss.maple');
    $dialogText.textContent = t('duel.rules', { count: CARDS_TO_WIN });
    $dialogScore.hidden = true;
    this.renderLevels();
    $dialog.hidden = false;
  },

  showResult({ isWin, myScore, botScore, myTimes, botTimes }) {
    const average = (times) =>
      (times.reduce((sum, ms) => sum + ms, 0) / times.length / 1000).toFixed(1);
    $dialogTitle.textContent = t(isWin ? 'duel.win' : 'duel.lose');
    $dialogScore.textContent = `${myScore} : ${botScore}`;
    $dialogScore.hidden = false;
    // Nothing to compare after a clean win or loss
    $dialogText.textContent =
      myTimes.length && botTimes.length
        ? t('duel.times', { me: average(myTimes), bot: average(botTimes) })
        : '';
    $dialog.hidden = false;
    if (isWin) launchConfetti();
  },
};

DuelTest.init();

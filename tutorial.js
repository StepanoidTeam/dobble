// ===== Interactive Tutorial =====
// Short guided match: every round adds symbols and reveals one more part of the HUD.
// One short phrase per round, i18n keys live under tutorial.*

import { AudioManager } from './audio-manager.js';
import { EMOJIS_CLASSIC } from './emojis/emojis-classic.js';
import { DEFAULT_TIME_PER_CARD_MS } from './settings.js';
import {
  assignCardRoles,
  flyCardDown,
  revealBufferOverDeck,
  shakeCard,
} from './helpers/card-animations.js';
import { launchConfetti, stopConfetti } from './helpers/confetti.js';
import { findCommonSymbol } from './helpers/deck.js';
import {
  FEEDBACK_CORRECT,
  FEEDBACK_WRONG,
  flashOverlay,
  hudBump,
  showFeedbackIcon,
  showScorePopup,
} from './helpers/feedback.js';
import { t } from './helpers/i18n.js';
import { pokeMascot } from './helpers/logo-animations.js';
import { Random } from './helpers/seeded-random.js';

const FIRST_CARD_SIZE = 3;
const STREAK_FOR_BONUS = 3;
const IDLE_HINT_DELAY_MS = 6000;
const GUIDE_DELAY_MS = 350; // wait for the card-enter animation to settle
const POINT_MS = 550; // the pointer flies from the mascot to the symbol
const FINISH_DELAY_MS = 700;
const TIMER_WARNING_RATIO = 0.7;
const READING_TIME_MS = 2000; // the timer waits until the caption is read

// size: symbols on the card that is dealt for the round
const ROUNDS = [
  { size: 3, captionKey: 'tutorial.match', guided: true },
  { size: 4, captionKey: 'tutorial.score', reveals: ['score'] },
  { size: 6, captionKey: 'tutorial.streak', reveals: ['streak'] },
  { size: 8, captionKey: 'tutorial.timer', reveals: ['timer'], timed: true },
  { size: 8, captionKey: 'tutorial.final', timed: true },
];

// Each card shares exactly one symbol with the previous one,
// and never the symbol the player has just tapped.
function buildTutorialCards(symbols) {
  const pool = Random.shuffle(symbols);
  const cards = [pool.splice(0, FIRST_CARD_SIZE)];
  let match = null;

  for (const { size } of ROUNDS) {
    const candidates = cards.at(-1).filter((symbol) => symbol !== match);
    [match] = Random.shuffle(candidates);
    cards.push([match, ...pool.splice(0, size - 1)]);
  }
  return cards;
}

export const Tutorial = {
  session: 0,
  cards: [],
  round: 0,
  score: 0,
  streak: 0,
  isInputLocked: true,
  layoutOptions: {},
  $flashOverlay: null,
  $deck: null,
  $buffer: null,
  $player: null,
  guideTimer: null,
  finishTimer: null,
  warningTimer: null,
  timerAnimation: null,

  init({ $flashOverlay, onExit, onMenu, onPlay }) {
    this.$flashOverlay = $flashOverlay;
    this.bindEvents(onExit, onMenu, onPlay);
  },

  bindEvents(onExit, onMenu, onPlay) {
    $btnTutorialExit.addEventListener('click', () => onExit());
    $btnTutorialMenu.addEventListener('click', () => onMenu());
    $btnTutorialPlay.addEventListener('click', () => onPlay());
    $tutorialMascot.addEventListener('click', () => {
      pokeMascot($tutorialMascotIcon, $tutorialMascotBody);
    });
    window.addEventListener('resize', () => {
      if (!$tutorialGuide.hidden) this.placeGuide();
    });
  },

  start(layoutOptions) {
    this.stop();
    AudioManager.resume();
    console.log('🎓tutorial started');

    this.layoutOptions = { ...layoutOptions, emojiSetKey: 'classicSet' };
    this.cards = buildTutorialCards(EMOJIS_CLASSIC);
    this.round = 0;
    this.score = 0;
    this.streak = 0;

    this.moveMascot(0);
    $tutorialFinish.hidden = true;
    $tutorialScoreItem.hidden = true;
    $tutorialStreakItem.hidden = true;
    $tutorialTimerBar.hidden = true;
    this.updateHud();

    this.$deck = $tutorialCardA;
    this.$buffer = $tutorialCardB;
    this.$player = $tutorialCardC;
    assignCardRoles(this);

    this.renderCard(this.$player, 0);
    this.renderCard(this.$deck, 1);
    this.renderCard(this.$buffer, 2);
    this.$deck.playAnimation('card-enter');
    this.$player.playAnimation('card-enter');

    this.startRound();
  },

  stop() {
    this.session++;
    this.isInputLocked = true;
    clearTimeout(this.finishTimer);
    this.hideGuide();
    this.stopTimer();
    stopConfetti();
  },

  renderCard($card, index) {
    $card.setEmojis(
      this.cards[index],
      true,
      (symbol, $el) => this.handleSymbolClick(symbol, $el),
      this.layoutOptions,
    );
  },

  // ===== Rounds =====

  getMatch() {
    return findCommonSymbol(this.cards[this.round], this.cards[this.round + 1]);
  },

  startRound() {
    const { captionKey, reveals = [], guided, timed } =
      ROUNDS[this.round];

    this.setCaption(t(captionKey));
    for (const part of reveals) this.revealHud(part);

    if (timed) this.startTimer();
    this.scheduleGuide(guided ? GUIDE_DELAY_MS : IDLE_HINT_DELAY_MS, timed);
    this.isInputLocked = false;
  },

  scheduleGuide(delay, timed) {
    clearTimeout(this.guideTimer);
    // Timed rounds show the guide when the time is up
    if (timed) return;
    this.guideTimer = setTimeout(() => this.showGuide(), delay);
  },

  handleSymbolClick(symbol, $el) {
    if (this.isInputLocked) return;

    if (symbol === this.getMatch()) {
      this.handleCorrect($el);
    } else {
      this.handleWrong($el);
    }
  },

  handleCorrect($el) {
    this.isInputLocked = true;
    const isFast = this.stopTimer() < 0.5;
    this.hideGuide();
    this.setCaption(null);

    this.streak++;
    let stars = 1;
    if (this.streak >= STREAK_FOR_BONUS) stars++;
    if (ROUNDS[this.round].timed && isFast) stars += 2;
    this.score += stars;

    $el.classList.add(FEEDBACK_CORRECT);
    this.giveFeedback(FEEDBACK_CORRECT, stars);

    this.round++;
    this.updateHud();
    hudBump($tutorialProgress);

    if (this.round < ROUNDS.length) {
      this.moveMascot(this.round);
      this.dealNextCard();
    } else {
      this.finishTimer = setTimeout(() => this.finish(), FINISH_DELAY_MS);
    }
  },

  handleWrong($el) {
    const penalty = Math.min(1, this.score);
    this.score -= penalty;
    this.streak = 0;

    $el.classList.add(FEEDBACK_WRONG);
    $el.addEventListener(
      'animationend',
      () => $el.classList.remove(FEEDBACK_WRONG),
      { once: true },
    );
    shakeCard($el);
    this.giveFeedback(FEEDBACK_WRONG, -1);
    this.updateHud();

    // Same as in the game: a mistake reveals the match
    clearTimeout(this.guideTimer);
    this.guideTimer = setTimeout(() => this.showGuide(), GUIDE_DELAY_MS * 2);
  },

  giveFeedback(feedbackType, stars) {
    flashOverlay(this.$flashOverlay, feedbackType);
    showFeedbackIcon($tutorialFeedback, feedbackType);
    showScorePopup($tutorialArea, stars);
    AudioManager.play(feedbackType);
    hudBump($tutorialScore);
    hudBump($tutorialStreak);
  },

  async dealNextCard() {
    const session = this.session;
    revealBufferOverDeck(this.$buffer, this.$deck);
    const animation = flyCardDown(this.$deck, this.$player);
    await animation.finished;

    if (session === this.session) {
      [this.$player, this.$deck, this.$buffer] = [
        this.$deck,
        this.$buffer,
        this.$player,
      ];
      assignCardRoles(this);
      if (this.round + 2 < this.cards.length) {
        this.renderCard(this.$buffer, this.round + 2);
      }
      this.startRound();
    }
    animation.cancel();
  },

  finish() {
    console.log('🎓tutorial finished');
    $tutorialFinish.hidden = false;
    AudioManager.play('gameover');
    launchConfetti();
  },

  // ===== Mascot =====

  // It flies to the other side for every round, see tutorial.css
  moveMascot(round) {
    $tutorialArea.classList.toggle('mascot-right', round % 2 === 1);
  },

  // ===== HUD =====

  setCaption(text) {
    $tutorialCaption.hidden = !text;
    $tutorialCaption.textContent = text ?? '';
  },

  revealHud(part) {
    const $el = {
      score: $tutorialScoreItem,
      streak: $tutorialStreakItem,
      timer: $tutorialTimerBar,
    }[part];
    $el.hidden = false;
  },

  updateHud() {
    $tutorialProgress.textContent = `${this.round} / ${ROUNDS.length}`;
    $tutorialScore.textContent = this.score;
    $tutorialStreak.textContent = this.streak;
  },

  // ===== Timer =====

  startTimer() {
    const session = this.session;
    const animation = $tutorialTimerFill.animate(
      [{ width: '100%' }, { width: '0%' }],
      {
        delay: READING_TIME_MS,
        duration: DEFAULT_TIME_PER_CARD_MS,
        fill: 'both',
      },
    );
    this.timerAnimation = animation;

    this.warningTimer = setTimeout(
      () => $tutorialTimerFill.classList.add('warning'),
      READING_TIME_MS + DEFAULT_TIME_PER_CARD_MS * TIMER_WARNING_RATIO,
    );
    // In the game this ends the match, here the player gets the hint
    animation.onfinish = () => {
      if (session !== this.session) return;
      this.setCaption(t('tutorial.timeout'));
      this.showGuide();
    };
  },

  // Returns the elapsed part of the round, 0..1
  stopTimer() {
    clearTimeout(this.warningTimer);
    $tutorialTimerFill.classList.remove('warning');
    const elapsed =
      ((this.timerAnimation?.currentTime ?? 0) - READING_TIME_MS) /
      DEFAULT_TIME_PER_CARD_MS;
    this.timerAnimation?.cancel();
    this.timerAnimation = null;
    return Math.max(0, elapsed);
  },

  // ===== Guide: hand and highlighted pair =====

  showGuide() {
    $tutorialArea.classList.add('guided');
    for (const $el of this.getMatchElements()) $el.classList.add('pair');
    $tutorialGuide.hidden = false;
    this.placeGuide();
    this.sendPointer();
  },

  // The mascot itself flies to the symbol: the palm turns into a pointing hand
  sendPointer() {
    const from = $tutorialMascotBody.getBoundingClientRect();
    const to = $tutorialHand.getBoundingClientRect();
    const x = from.left + from.width / 2 - (to.left + to.width / 2);
    const y = from.top + from.height / 2 - (to.top + to.height / 2);
    const area = $tutorialArea.getBoundingClientRect();
    $tutorialGuide.style.transformOrigin = `${to.left + to.width / 2 - area.left}px ${to.top + to.height / 2 - area.top}px`;
    $tutorialMascot.hidden = true;
    $tutorialGuide.animate(
      [
        { transform: `translate(${x}px, ${y}px) scale(${from.width / to.width})` },
        { transform: 'none' },
      ],
      { duration: POINT_MS, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' },
    );
  },

  hideGuide() {
    clearTimeout(this.guideTimer);
    $tutorialArea.classList.remove('guided');
    $tutorialArea
      .querySelectorAll('.pair')
      .forEach(($el) => $el.classList.remove('pair'));
    if (!$tutorialGuide.hidden) this.returnMascot();
    $tutorialGuide.hidden = true;
  },

  // Back from the symbol to its place, which may already be on the other side
  returnMascot() {
    const from = $tutorialHand.getBoundingClientRect();
    $tutorialMascot.hidden = false;
    const to = $tutorialMascot.getBoundingClientRect();
    if (!from.width || !to.width) return;
    const x = from.left + from.width / 2 - (to.left + to.width / 2);
    const y = from.top + from.height / 2 - (to.top + to.height / 2);
    $tutorialMascot.animate(
      [
        { transform: `translate(${x}px, ${y}px) scale(${from.width / to.width})` },
        { transform: 'none' },
      ],
      { duration: POINT_MS, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' },
    );
  },

  getMatchElements() {
    const match = this.getMatch();
    return [this.$deck, this.$player].map(($card) =>
      [...$card.$circle.children].find(($el) => $el.dataset.symbol === match),
    );
  },

  placeGuide() {
    const areaRect = $tutorialArea.getBoundingClientRect();
    const [, $target] = this.getMatchElements();
    const rect = $target.getBoundingClientRect();
    $tutorialHand.style.left = `${rect.left + rect.width / 2 - areaRect.left}px`;
    $tutorialHand.style.top = `${rect.top + rect.height / 2 - areaRect.top}px`;
  },
};

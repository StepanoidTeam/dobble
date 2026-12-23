import './components/card.js';
import './components/player.js';
import './components/button-ability.js';
import { ABILITIES } from './abilities/index.js';
import { AbilityPlayback, renderAbilityNotice } from './abilities/playback.js';
import { Guard, SUPPORT, showGuardPop } from './abilities/support.js';
import { AudioManager } from './audio-manager.js';
import { BOTS, LEVELS } from './duel/bots.js';
import { DuelBot } from './duel/duel-bot.js';
import { EMOJIS_CLASSIC } from './emojis/emojis-classic.js';
import {
  assignCardRoles,
  flyCardDown,
  flyCardOffScreen,
  revealBufferOverDeck,
  shakeCard,
} from './helpers/card-animations.js';
import { launchConfetti, stopConfetti } from './helpers/confetti.js';
import { buildDeck, findCommonSymbol } from './helpers/deck.js';
import {
  FEEDBACK_CORRECT,
  FEEDBACK_WRONG,
  hudBump,
  showFeedbackIcon,
} from './helpers/feedback.js';
import { initI18n, t } from './helpers/i18n.js';
import { Random } from './helpers/seeded-random.js';
import { renderEmojiHtml } from './helpers/ui-utils.js';

const CARDS_TO_WIN = 7;
const SYMBOLS_PER_CARD = 8;
const PENALTY_MS = 2000;
const NOTICE_MS = 2200;
const THROW_MS = 380;
const MAX_TICK_MS = 100; // a pause of the page is not time for the bot
const LEVEL_KEY = 'dobble_duel_level';
const CARD_OPTIONS = { emojiSetKey: 'classicSet' };
const MY_AVATAR = '😎';

const Duel = {
  bot: BOTS.maple,
  levelKey: 'medium',
  session: 0, // stops flights and throws of the previous duel
  isPlaying: false,
  isTurnOver: false,

  async init() {
    await initI18n();
    AudioManager.init();
    const saved = localStorage.getItem(LEVEL_KEY);
    if (Object.hasOwn(LEVELS, saved ?? '')) this.levelKey = saved;

    this.effects = new AbilityPlayback(
      () => this.$player.$circle,
      (current, immune) => renderAbilityNotice($abilityNotice, current, immune),
      (type, sender) => this.tryMyGuard(type, sender.reflected),
    );
    this.myGuard = new Guard(
      (key) => {
        if (key) $me.dataset.guard = SUPPORT[key].ICON;
        else delete $me.dataset.guard;
        for (const $btn of $supportPanel.children) {
          $btn.setAttribute('aria-disabled', String(!!key));
        }
      },
      () => this.$player,
    );
    // The player does not see it, as in a match
    this.botGuard = new Guard(() => {});

    this.bindEvents();
    this.dealCards();
    this.renderScores();
    this.showStart();
  },

  bindEvents() {
    $btnStart.addEventListener('click', () => this.start());
    $btnQuit.addEventListener('click', () => {
      this.stop();
      this.showStart();
    });
    $levels.addEventListener('click', (event) => {
      const { level } = event.target.closest('[data-level]')?.dataset ?? {};
      if (!level) return;
      this.levelKey = level;
      localStorage.setItem(LEVEL_KEY, level);
      this.renderLevels();
    });
    $supportPanel.addEventListener('click', (event) => {
      this.useGuard(event.target.closest('button-ability'));
    });
    $abilitiesPanel.addEventListener('click', (event) => {
      this.throwAtBot(event.target.closest('button-ability'));
    });
  },

  // ===== Start and result =====

  renderLevels() {
    for (const $btn of $levels.children) {
      $btn.setAttribute('aria-pressed', String($btn.dataset.level === this.levelKey));
    }
  },

  showStart() {
    $dialogTitle.textContent = t('duel.maple');
    $dialogText.textContent = t('duel.rules', { count: CARDS_TO_WIN });
    $dialogScore.hidden = true;
    this.renderLevels();
    $dialog.hidden = false;
  },

  showResult(isWin) {
    const average = (times) =>
      (times.reduce((sum, ms) => sum + ms, 0) / times.length / 1000).toFixed(1);
    $dialogTitle.textContent = t(isWin ? 'duel.win' : 'duel.lose');
    $dialogScore.textContent = `${this.myScore} : ${this.botScore}`;
    $dialogScore.hidden = false;
    // Nothing to compare after a clean win or loss
    $dialogText.textContent = this.myTimes.length && this.botTimes.length
      ? t('duel.times', { me: average(this.myTimes), bot: average(this.botTimes) })
      : '';
    $dialog.hidden = false;
    AudioManager.play('gameover');
    if (isWin) launchConfetti();
  },

  start() {
    this.stop();
    AudioManager.resume();
    console.log('🤖 duel started', this.levelKey);
    $dialog.hidden = true;
    this.myScore = 0;
    this.botScore = 0;
    this.myTimes = [];
    this.botTimes = [];
    this.renderScores();
    this.dealAbilities();
    this.dealCards();

    this.brain = new DuelBot(this.bot, LEVELS[this.levelKey], {
      find: (ms) => {
        this.botTimes.push(ms);
        this.winRound(false);
      },
      mistake: () => this.showBotMistake(),
      canAttack: () => !this.effects.current && !this.effects.queue.length,
      windup: (type) => this.showWindup(type),
      attack: (type) => this.botAttack(type),
      guard: () => this.botGuard.put(Random.sample(['shield', 'mirror'])),
      debuff: () => this.renderBotDebuff(),
    });
    this.isPlaying = true;
    this.isTurnOver = false;
    this.roundTime = 0;
    this.lastTick = performance.now();
    this.frame = requestAnimationFrame((now) => this.tick(now));
  },

  stop() {
    this.session++;
    this.isPlaying = false;
    cancelAnimationFrame(this.frame);
    clearTimeout(this.noticeTimer);
    this.clearPenalty();
    this.hideWindup();
    this.effects.reset();
    this.myGuard.set(null);
    this.botGuard.set(null);
    $bot.showDebuff(null);
    $supportNotice.hidden = true;
    for (const $btn of [...$supportPanel.children, ...$abilitiesPanel.children]) {
      $btn.reset();
    }
    stopConfetti();
  },

  tick(now) {
    const ms = Math.max(0, Math.min(MAX_TICK_MS, now - this.lastTick));
    this.lastTick = now;
    // Nobody searches while the cards fly
    if (!this.isTurnOver) {
      this.roundTime += ms;
      this.brain.tick(ms);
    }
    if (this.isPlaying) this.frame = requestAnimationFrame((next) => this.tick(next));
  },

  renderScores() {
    $bot.update({
      avatar: this.bot.avatar,
      name: t('duel.maple'),
      score: this.botScore,
      useCustomImages: true,
    });
    $me.update({
      avatar: MY_AVATAR,
      name: t('test.me'),
      score: this.myScore,
      useCustomImages: true,
    });
  },

  // ===== Cards =====

  dealCards() {
    this.cards = Random.shuffle(buildDeck(EMOJIS_CLASSIC, SYMBOLS_PER_CARD).deck);
    this.$deck = $cardA;
    this.$buffer = $cardB;
    this.$player = $cardC;
    assignCardRoles(this);
    this.myCard = this.cards.pop();
    this.centralCard = this.cards.pop();
    this.renderCard(this.$player, this.myCard);
    this.renderCard(this.$deck, this.centralCard);
    this.renderCard(this.$buffer, this.cards.at(-1));
    this.$deck.playAnimation('card-enter');
    this.$player.playAnimation('card-enter');
  },

  renderCard($card, card) {
    $card.setEmojis(card, true, (symbol, $el) => this.tapSymbol(symbol, $el), CARD_OPTIONS);
  },

  tapSymbol(symbol, $el) {
    if (
      !this.isPlaying ||
      this.isTurnOver ||
      this.penalty ||
      this.effects.locksInput
    ) {
      return;
    }
    const isCorrect = symbol === findCommonSymbol(this.centralCard, this.myCard);
    const feedback = isCorrect ? FEEDBACK_CORRECT : FEEDBACK_WRONG;
    $el.classList.add(feedback);
    $el.addEventListener('animationend', () => $el.classList.remove(feedback), {
      once: true,
    });
    showFeedbackIcon($feedbackIcon, feedback);
    AudioManager.play(feedback);
    if (isCorrect) {
      this.myTimes.push(this.roundTime);
      this.winRound(true);
      return;
    }
    shakeCard($el);
    const { $circle } = this.$player;
    $circle.classList.add('card-penalty');
    this.penalty = {
      $circle,
      timer: setTimeout(() => this.clearPenalty(), PENALTY_MS),
    };
  },

  clearPenalty() {
    if (!this.penalty) return;
    clearTimeout(this.penalty.timer);
    this.penalty.$circle.classList.remove('card-penalty');
    this.penalty = null;
  },

  // The central card goes to the winner. His card changes, so his debuff ends.
  async winRound(isMine) {
    const { session } = this;
    this.isTurnOver = true;
    if (isMine) this.myScore++;
    else this.botScore++;
    this.renderScores();
    hudBump(isMine ? $me : $bot);

    revealBufferOverDeck(this.$buffer, this.$deck);
    if (isMine) this.effects.endCurrent();
    else this.brain.endDebuff();
    const flight = isMine
      ? flyCardDown(this.$deck, this.$player)
      : flyCardOffScreen(this.$deck);
    await flight.finished;
    if (session !== this.session) {
      flight.cancel();
      return;
    }

    if (isMine) {
      this.clearPenalty();
      this.myCard = this.centralCard;
      [this.$player, this.$deck, this.$buffer] = [this.$deck, this.$buffer, this.$player];
    } else {
      [this.$deck, this.$buffer] = [this.$buffer, this.$deck];
    }
    this.centralCard = this.cards.pop();
    this.renderCard(this.$buffer, this.cards.at(-1));
    assignCardRoles(this);
    this.myGuard.attachRing();
    flight.cancel();

    if (Math.max(this.myScore, this.botScore) >= CARDS_TO_WIN) {
      this.stop();
      this.showResult(isMine);
      return;
    }
    if (!isMine) this.effects.retarget();
    this.roundTime = 0;
    this.brain.startRound();
    this.isTurnOver = false;
  },

  // ===== My abilities =====

  dealAbilities() {
    const $$slots = [...$abilitiesPanel.children];
    for (const $slot of $$slots) delete $slot.dataset.ability;
    for (const $slot of $$slots) this.dealAbility($slot);
  },

  // Not the used one and not from the other slots
  dealAbility($slot) {
    const taken = [...$abilitiesPanel.children].map(($btn) => $btn.key);
    const key = Random.sample(
      Object.keys(ABILITIES).filter((name) => !taken.includes(name)),
    );
    $slot.setAbility({ key, icon: ABILITIES[key].ICON, label: t(`ability.${key}`) });
  },

  useGuard($btn) {
    if (!$btn || !this.isPlaying || $btn.onCooldown) return;
    if (!this.myGuard.put($btn.key)) return;
    $btn.startCooldown(SUPPORT[$btn.key].COOLDOWN_MS);
  },

  // There is only one rival, so no need to choose the target
  async throwAtBot($btn) {
    if (!$btn || !this.isPlaying || $btn.onCooldown) return;
    const { key } = $btn;
    $btn.startCooldown(ABILITIES[key].COOLDOWN_MS, () => this.dealAbility($btn));
    if (!(await this.throwIcon(key, $btn, $bot))) return;

    const guard = this.botGuard.intercept();
    if (!guard) {
      this.brain.takeDebuff(key);
      return;
    }
    this.showGuardWork(guard, key, $bot);
    if (guard === 'mirror') this.receiveAttack(key, true);
  },

  // ===== Bot attacks =====

  showWindup(type) {
    this.hideWindup();
    this.$windup = document.createElement('span');
    this.$windup.className = 'duel-windup';
    this.$windup.setAttribute('role', 'img');
    this.$windup.setAttribute('aria-label', t(`ability.${type}`));
    this.$windup.innerHTML = renderEmojiHtml(ABILITIES[type].ICON, 'classicSet');
    $bot.append(this.$windup);
  },

  hideWindup() {
    this.$windup?.remove();
    this.$windup = null;
  },

  async botAttack(type) {
    const $from = this.$windup ?? $bot;
    const flight = this.throwIcon(type, $from, this.$player);
    this.hideWindup();
    if (await flight) this.receiveAttack(type, false);
  },

  receiveAttack(type, reflected) {
    if (this.effects.immune || this.tryMyGuard(type, reflected)) return;
    this.effects.enqueue(type, {
      name: (reflected ? '↩ ' : '') + t('duel.maple'),
      avatar: this.bot.avatar,
      reflected,
    });
  },

  // Returns true if my guard has stopped the attack
  tryMyGuard(type, reflected) {
    const guard = this.myGuard.intercept(reflected);
    if (!guard) return false;
    this.showGuardWork(guard, type, this.$player);
    // A returned attack still meets the guard of the bot, but does not bounce again
    if (guard === 'mirror') {
      const botGuard = this.botGuard.intercept(true);
      if (botGuard) this.showGuardWork(botGuard, type, $bot);
      else this.brain.takeDebuff(type);
    }
    return true;
  },

  showGuardWork(guard, type, $owner) {
    showGuardPop($owner, guard);
    renderAbilityNotice($supportNotice, {
      ability: ABILITIES[type],
      guard: SUPPORT[guard],
      sender: { name: t('duel.maple'), avatar: this.bot.avatar },
    });
    clearTimeout(this.noticeTimer);
    this.noticeTimer = setTimeout(() => ($supportNotice.hidden = true), NOTICE_MS);
  },

  // ===== Bot row =====

  showBotMistake() {
    const $popup = document.createElement('div');
    $popup.classList.add('score-popup', 'score-negative');
    $popup.textContent = `${t('duel.maple')} ❌`;
    $area.append($popup);
    $popup
      .animate(
        [
          { opacity: 1, translate: '-50% -50%', scale: 0.6 },
          { opacity: 1, scale: 1.15, offset: 0.2 },
          { opacity: 0, translate: '-50% -180%', scale: 1 },
        ],
        { duration: 900, easing: 'ease-out', fill: 'forwards' },
      )
      .finished.then(() => $popup.remove());
  },

  renderBotDebuff() {
    const { debuff, queue } = this.brain;
    if (debuff) debuff.id ??= performance.now();
    $bot.showDebuff(
      debuff && {
        id: debuff.id,
        icon: ABILITIES[debuff.type].ICON,
        label: t(`ability.${debuff.type}`),
        durationMs: debuff.ms,
        queue: queue.length,
      },
    );
  },

  // Returns false if the duel has ended during the flight
  async throwIcon(type, $from, $to) {
    const { session } = this;
    const [from, to] = [$from, $to].map(($el) => {
      const rect = $el.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    });
    const $icon = document.createElement('span');
    $icon.className = 'duel-throw';
    $icon.innerHTML = renderEmojiHtml(ABILITIES[type].ICON, 'classicSet');
    document.body.append($icon);
    const side = from.x < to.x ? -1 : 1;
    await $icon.animate(
      [
        { left: `${from.x}px`, top: `${from.y}px`, transform: 'rotate(0) scale(0.8)' },
        {
          left: `${(from.x + to.x) / 2 + side * 50}px`,
          top: `${(from.y + to.y) / 2}px`,
          transform: 'rotate(200deg) scale(1.5)',
        },
        { left: `${to.x}px`, top: `${to.y}px`, transform: 'rotate(360deg) scale(1.1)' },
      ],
      { duration: THROW_MS, easing: 'ease-in' },
    ).finished;
    $icon.remove();
    return session === this.session && this.isPlaying;
  },
};

Duel.init();

// ===== Duel =====
// The match screen for a duel with a bot. It knows nothing about the page around:
// const { isWin } = await duel.start({ bot, level, cardsToWin, ... })

import '../components/card.js';
import '../components/player.js';
import '../components/button-ability.js';
import { ABILITIES } from '../abilities/index.js';
import { AbilityPlayback, renderAbilityNotice } from '../abilities/playback.js';
import { Guard, SUPPORT, showGuardPop, showHint } from '../abilities/support.js';
import { AudioManager } from '../audio-manager.js';
import { EMOJIS_CLASSIC } from '../emojis/emojis-classic.js';
import {
  assignCardRoles,
  flyCardDown,
  flyCardOffScreen,
  revealBufferOverDeck,
  shakeCard,
} from '../helpers/card-animations.js';
import { buildDeck, findCommonSymbol } from '../helpers/deck.js';
import {
  FEEDBACK_CORRECT,
  FEEDBACK_WRONG,
  flashOverlay,
  showFeedbackIcon,
} from '../helpers/feedback.js';
import { loadMyAvatar } from '../helpers/my-avatar.js';
import { t } from '../helpers/i18n.js';
import { Random } from '../helpers/seeded-random.js';
import { initTaps } from '../helpers/taps.js';
import { renderEmojiHtml } from '../helpers/ui-utils.js';
import { DuelBot } from './duel-bot.js';
import { DuelRival } from './duel-rival.js';

const SYMBOLS_PER_CARD = 8;
const PENALTY_MS = 2000;
const NOTICE_MS = 2200;
const HINT_MS = 2200;
const THROW_MS = 380;
const MAX_TICK_MS = 100; // a pause of the page is not time for the bot
const RAGE_HEALTH = 0.5; // the boss gets angry when half of its health is left
const RANDOM_SLOTS = 3;
const CARD_OPTIONS = { emojiSetKey: 'classicSet' };

// Same layout as the match screen in index.html
const SCREEN_HTML = `
  <header class="flex-row items-center justify-between w-full">
    <button class="icon-btn" data-part="quit">
      <svg viewBox="0 0 24 24" fill="white" width="28" height="28" aria-hidden="true">
        <path d="M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z" />
      </svg>
    </button>
    <div class="duel-health" data-part="health" role="img"></div>
    <div class="mp-players-panel">
      <div class="mp-players-list">
        <dobble-player class="mp-player-row" data-part="bot"></dobble-player>
      </div>
    </div>
  </header>
  <div class="game-area" data-part="area">
    <dobble-card class="card-deck"></dobble-card>
    <dobble-card class="card-buffer"></dobble-card>
    <div class="feedback-icon" data-part="feedbackIcon" hidden>
      <img class="icon-correct" src="./images/check.png" alt="✅" hidden />
      <img class="icon-wrong" src="./images/cross.png" alt="❌" hidden />
    </div>
    <dobble-card class="card-player"></dobble-card>
  </div>
  <dobble-player class="mp-current-player" data-part="me"></dobble-player>
  <div class="duel-health duel-health--mine" data-part="myHealth" role="img"></div>
  <div class="flash-overlay" data-part="flash"></div>
  <div class="ability-messages" role="status">
    <div class="ability-notice support-notice" data-part="supportNotice" hidden></div>
    <div class="ability-notice" data-part="abilityNotice" hidden></div>
  </div>
  <div class="abilities-panel support-panel" data-part="supportPanel"></div>
  <div class="abilities-panel" data-part="abilitiesPanel"></div>`;

export class Duel {
  // onQuit() is called by the cross button, the duel goes on until stop()
  constructor($screen, { onQuit }) {
    $screen.innerHTML = SCREEN_HTML;
    this.$screen = $screen;
    for (const $part of $screen.querySelectorAll('[data-part]')) {
      this[`$${$part.dataset.part}`] = $part;
    }
    this.$$cards = [...$screen.querySelectorAll('dobble-card')];
    [this.$deck, this.$buffer, this.$player] = this.$$cards;
    this.onQuit = onQuit;
    this.session = 0; // stops flights and throws of the previous duel
    this.isPlaying = false;
    this.isPaused = false;
    this.isTurnOver = false;

    this.effects = new AbilityPlayback(
      () => this.$player.$circle,
      (current, immune) => renderAbilityNotice(this.$abilityNotice, current, immune),
      (type, sender) => this.tryMyGuard(type, sender.reflected),
    );
    this.myGuard = new Guard(
      (key) => {
        if (key) this.$me.dataset.guard = SUPPORT[key].ICON;
        else delete this.$me.dataset.guard;
        for (const $btn of this.$supportPanel.children) {
          if (SUPPORT[$btn.key].guard) $btn.setAttribute('aria-disabled', String(!!key));
        }
      },
      () => this.$player,
    );
    // The player does not see it, as in a match
    this.botGuard = new Guard(() => {});
    this.rival = new DuelRival(this.$area, () => this.$deck);
    this.bindEvents();
  }

  bindEvents() {
    initTaps();
    this.$quit.setAttribute('aria-label', t('btn.exit'));
    this.$quit.addEventListener('click', () => this.onQuit());
    this.$supportPanel.addEventListener('click', (event) => {
      this.useSupport(event.target.closest('button-ability'));
    });
    this.$abilitiesPanel.addEventListener('click', (event) => {
      this.throwAtBot(event.target.closest('button-ability'));
    });
  }

  // ===== Start and end =====

  // abilities: keys of the debuffs in hand, they stay in their slots.
  // Without them the slots are random, as in a match.
  // supports: keys of mirror, shield and hint. headStart: blows at the start.
  // Every pair is a blow. cardsToWin: health of the rival, myHealth: mine.
  prepare({
    bot,
    level,
    cardsToWin,
    abilities = null,
    supports = [],
    cooldownFactor = 1,
    headStart = 0,
    myHealth = cardsToWin,
  }) {
    this.stop();
    Object.assign(this, { bot, level, cardsToWin, myHealth, cooldownFactor });
    this.botFace = { avatar: bot.avatar, avatarImage: bot.portrait };
    this.hasRandomAbilities = !abilities;
    this.myScore = Math.min(headStart, cardsToWin - 1);
    this.botScore = 0;
    this.myTimes = [];
    this.botTimes = [];
    this.renderPanels(abilities, supports);
    this.renderScores();
    this.dealCards();
    this.rival.reset(bot);
  }

  // Resolves with { isWin, myScore, botScore, myTimes, botTimes }.
  // Never resolves after stop().
  start(options) {
    this.prepare(options);
    AudioManager.resume();
    console.log('🤖 duel started', this.bot.name);
    this.brain = new DuelBot(this.bot, this.level, {
      aim: (isMistake) => this.rival.aimAt(this.pickRivalSymbol(isMistake)),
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
      weak: () => this.hitWeakSpot(),
      immune: () => this.rival.say(t('duel.immune'), 'immune'),
      boost: () => this.healRival(),
    });
    this.isPlaying = true;
    this.isPaused = false;
    this.isTurnOver = false;
    this.roundTime = 0;
    this.lastTick = performance.now();
    this.frame = requestAnimationFrame((now) => this.tick(now));
    return new Promise((resolve) => {
      this.resolve = resolve;
    });
  }

  stop() {
    this.session++;
    this.isPlaying = false;
    this.setOver(false);
    this.resolve = null;
    this.defeat = null;
    cancelAnimationFrame(this.frame);
    clearTimeout(this.noticeTimer);
    this.clearPenalty();
    this.clearHint();
    this.hideWindup();
    this.effects.reset();
    this.myGuard.set(null);
    this.botGuard.set(null);
    this.$bot.showDebuff(null);
    this.$supportNotice.hidden = true;
    for (const $btn of this.$screen.querySelectorAll('button-ability')) $btn.reset();
  }

  // The rival has got the last blow and is dissolving, nothing works any more
  setOver(isOver) {
    this.isOver = isOver;
    this.$screen.classList.toggle('duel-over', isOver);
  }

  tick(now) {
    const ms = Math.max(0, Math.min(MAX_TICK_MS, now - this.lastTick));
    this.lastTick = now;
    // Nobody searches while the cards fly
    if (!this.isTurnOver && !this.isPaused) {
      this.roundTime += ms;
      this.brain.tick(ms);
    }
    if (this.isPlaying && !this.isPaused) {
      const { speed, aimShare, penaltyLeft, debuff } = this.brain;
      this.rival.tick(ms, {
        speed,
        aimShare,
        isStunned: penaltyLeft > 0,
        debuffLeft: debuff?.left ?? 0,
        isBoosted: this.brain.boostLeft > 0,
      });
    }
    if (this.isPlaying) this.frame = requestAnimationFrame((next) => this.tick(next));
  }

  renderScores() {
    this.$bot.update({
      ...this.botFace,
      name: this.bot.name,
      score: '',
      useCustomImages: true,
    });
    this.$me.update({
      ...loadMyAvatar(),
      name: t('test.me'),
      score: '',
      useCustomImages: true,
    });
    this.renderHealth();
  }

  renderHealth() {
    const bars = [
      [this.$health, this.cardsToWin, this.cardsToWin - this.myScore],
      [this.$myHealth, this.myHealth, this.myHealth - this.botScore],
    ];
    for (const [$bar, total, left] of bars) {
      $bar.setAttribute('aria-label', `${left} / ${total}`);
      $bar.style.setProperty('--gap', total > 10 ? '2px' : '3px');
      $bar.innerHTML = Array.from(
        { length: total },
        (_, i) => `<span class="${i < left ? 'full' : ''}"></span>`,
      ).join('');
    }
  }

  // We race on the same two cards: the rival dives at the pair that I am
  // looking for, or at any other symbol when he is wrong
  pickRivalSymbol(isMistake) {
    const pair = findCommonSymbol(this.centralCard, this.myCard);
    const $$symbols = [...this.$deck.querySelectorAll('.emoji-item')];
    return Random.sample($$symbols.filter(($el) => ($el.dataset.symbol !== pair) === isMistake));
  }

  // A number flies off the one who has got the blow
  showDamage($bar) {
    const $damage = document.createElement('span');
    $damage.className = 'duel-damage';
    $damage.textContent = '−1';
    $bar.append($damage);
    $damage
      .animate(
        [
          { opacity: 0, transform: 'scale(0.4)' },
          { opacity: 1, transform: 'scale(1.3)', offset: 0.25 },
          // To the middle of the screen, not beyond its edge
          { opacity: 0, transform: `translateY(${$bar === this.$health ? 26 : -34}px) scale(1)` },
        ],
        { duration: 900, easing: 'ease-out' },
      )
      .finished.then(() => $damage.remove());
    $bar.animate(
      [{ translate: 0 }, { translate: '-6px' }, { translate: '6px' }, { translate: 0 }],
      { duration: 110, iterations: 3 },
    );
  }

  // ===== Cards =====

  dealCards() {
    this.cards = Random.shuffle(buildDeck(EMOJIS_CLASSIC, SYMBOLS_PER_CARD).deck);
    [this.$deck, this.$buffer, this.$player] = this.$$cards;
    assignCardRoles(this);
    this.myCard = this.cards.pop();
    this.centralCard = this.cards.pop();
    this.renderCard(this.$player, this.myCard);
    this.renderCard(this.$deck, this.centralCard);
    this.renderCard(this.$buffer, this.cards.at(-1));
    this.$deck.playAnimation('card-enter');
    this.$player.playAnimation('card-enter');
  }

  renderCard($card, card) {
    $card.setEmojis(card, true, (symbol, $el) => this.tapSymbol(symbol, $el), CARD_OPTIONS);
  }

  tapSymbol(symbol, $el) {
    if (
      !this.isPlaying ||
      this.isPaused ||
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
    showFeedbackIcon(this.$feedbackIcon, feedback);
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
  }

  clearPenalty() {
    if (!this.penalty) return;
    clearTimeout(this.penalty.timer);
    this.penalty.$circle.classList.remove('card-penalty');
    this.penalty = null;
  }

  // His pair is a blow at me
  hurtMe() {
    this.$player.animate(
      [0, -7, 7, -4, 0].map((x) => ({ translate: `${x}px 0` })),
      { duration: 320 },
    );
    flashOverlay(this.$flash, FEEDBACK_WRONG);
  }

  get isRivalBeaten() {
    return this.myScore >= this.cardsToWin;
  }

  // The boss with little health throws more often
  updateRage() {
    if (!this.bot.isBoss) return;
    this.brain.isAngry = this.myScore >= this.cardsToWin * (1 - RAGE_HEALTH);
  }

  // Nothing works any more, the rival dissolves
  beatRival() {
    this.setOver(true);
    this.effects.reset();
    this.defeat = this.rival.defeat();
  }

  async finish() {
    const { session } = this;
    await this.defeat;
    if (session !== this.session) return;
    const { resolve, myScore, botScore, myTimes, botTimes, isRivalBeaten: isWin } = this;
    this.stop();
    AudioManager.play(isWin ? 'gameover' : 'defeat');
    resolve({ isWin, myScore, botScore, myTimes, botTimes });
  }

  // A debuff he is weak to is a blow too, without any pair
  hitWeakSpot() {
    if (this.isOver || this.botScore >= this.myHealth) return;
    this.rival.say(`${t('duel.weak')} −1`, 'weak');
    this.myScore++;
    this.renderHealth();
    this.showDamage(this.$health);
    AudioManager.play('hit');
    this.updateRage();
    if (!this.isRivalBeaten) {
      this.rival.hurt();
      return;
    }
    this.rival.release();
    this.beatRival();
    if (this.isTurnOver) return; // winRound() is going to finish the duel itself
    this.isTurnOver = true;
    this.finish();
  }

  // He likes this debuff: it gives him a heart back
  healRival() {
    if (this.isOver) return;
    const isHurt = this.myScore > 0;
    this.rival.say(`${t('duel.boost')}${isHurt ? ' +1' : ''}`, 'boost');
    if (isHurt) this.myScore--;
    this.renderHealth();
    AudioManager.play('boost');
    this.updateRage();
  }

  // The central card goes to the winner. His card changes, so his debuff ends.
  async winRound(isMine) {
    const { session } = this;
    this.isTurnOver = true;
    if (isMine) this.myScore++;
    else this.botScore++;
    this.renderScores();
    AudioManager.play(isMine ? 'hit' : 'hurt');
    this.showDamage(isMine ? this.$health : this.$myHealth);
    const isLastBlow = this.isRivalBeaten;
    if (isLastBlow) this.beatRival();
    else if (isMine) this.rival.hurt();
    else this.hurtMe();
    this.rival.release();

    if (this.bot.isBoss && isMine) {
      this.$bot.animate(
        [{ translate: 0 }, { translate: '-7px' }, { translate: '7px' }, { translate: 0 }],
        { duration: 120, iterations: 3 },
      );
      this.updateRage();
    }
    this.clearHint();
    revealBufferOverDeck(this.$buffer, this.$deck);
    if (isMine && !isLastBlow) this.effects.endCurrent();
    else if (!isMine) this.brain.endDebuff();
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

    // The rival could also have been beaten by a debuff while the card was flying
    if (this.isRivalBeaten || this.botScore >= this.myHealth) {
      await this.finish();
      return;
    }
    if (!isMine) this.effects.retarget();
    this.roundTime = 0;
    this.brain.startRound();
    this.isTurnOver = false;
  }

  // ===== My abilities =====

  renderPanels(abilities, supports) {
    const makeButton = (key, icon) => {
      const $btn = document.createElement('button-ability');
      if (key) {
        $btn.dataset.ability = key;
        $btn.dataset.icon = icon;
        $btn.setAttribute('aria-label', t(`ability.${key}`));
      }
      return $btn;
    };
    this.$supportPanel.replaceChildren(
      ...supports.map((key) => makeButton(key, SUPPORT[key].ICON)),
    );
    const keys = abilities ?? Array(RANDOM_SLOTS).fill(null);
    this.$abilitiesPanel.replaceChildren(
      ...keys.map((key) => makeButton(key, key && ABILITIES[key].ICON)),
    );
    if (!abilities) {
      for (const $slot of this.$abilitiesPanel.children) this.dealAbility($slot);
    }
  }

  // Not the used one and not from the other slots
  dealAbility($slot) {
    const taken = [...this.$abilitiesPanel.children].map(($btn) => $btn.key);
    const key = Random.sample(
      Object.keys(ABILITIES).filter((name) => !taken.includes(name)),
    );
    $slot.setAbility({ key, icon: ABILITIES[key].ICON, label: t(`ability.${key}`) });
  }

  useSupport($btn) {
    if (!$btn || !this.isPlaying || this.isPaused || this.isOver || $btn.onCooldown) return;
    const { key } = $btn;
    if (key === 'hint') {
      if (this.isTurnOver) return;
      this.clearHint();
      this.removeHint = showHint(this.$deck, this.$player);
      this.hintTimer = setTimeout(() => this.clearHint(), HINT_MS);
    } else if (!this.myGuard.put(key)) {
      return;
    }
    $btn.startCooldown(SUPPORT[key].COOLDOWN_MS * this.cooldownFactor);
  }

  clearHint() {
    clearTimeout(this.hintTimer);
    this.removeHint?.();
    this.removeHint = null;
  }

  // There is only one rival, so no need to choose the target
  async throwAtBot($btn) {
    if (!$btn || !this.isPlaying || this.isPaused || this.isOver || $btn.onCooldown) return;
    const { key } = $btn;
    $btn.startCooldown(ABILITIES[key].COOLDOWN_MS * this.cooldownFactor, () => {
      if (this.hasRandomAbilities) this.dealAbility($btn);
    });
    if (!(await this.throwIcon(key, $btn, this.$bot))) return;

    const guard = this.botGuard.intercept();
    if (!guard) {
      this.brain.takeDebuff(key);
      return;
    }
    this.showGuardWork(guard, key, this.$bot);
    if (guard === 'mirror') this.receiveAttack(key, true);
  }

  // ===== Bot attacks =====

  showWindup(type) {
    this.hideWindup();
    this.$windup = document.createElement('span');
    this.$windup.className = 'duel-windup';
    this.$windup.setAttribute('role', 'img');
    this.$windup.setAttribute('aria-label', t(`ability.${type}`));
    this.$windup.innerHTML = renderEmojiHtml(ABILITIES[type].ICON, 'classicSet');
    this.$bot.append(this.$windup);
  }

  hideWindup() {
    this.$windup?.remove();
    this.$windup = null;
  }

  async botAttack(type) {
    const $from = this.$windup ?? this.$bot;
    const flight = this.throwIcon(type, $from, this.$player);
    this.hideWindup();
    if (await flight) this.receiveAttack(type, false);
  }

  receiveAttack(type, reflected) {
    if (this.effects.immune || this.tryMyGuard(type, reflected)) return;
    this.effects.enqueue(type, {
      name: (reflected ? '↩ ' : '') + this.bot.name,
      ...this.botFace,
      reflected,
    });
  }

  // Returns true if my guard has stopped the attack
  tryMyGuard(type, reflected) {
    const guard = this.myGuard.intercept(reflected);
    if (!guard) return false;
    this.showGuardWork(guard, type, this.$player);
    // A returned attack still meets the guard of the bot, but does not bounce again
    if (guard === 'mirror') {
      const botGuard = this.botGuard.intercept(true);
      if (botGuard) this.showGuardWork(botGuard, type, this.$bot);
      else this.brain.takeDebuff(type, { isReflected: true });
    }
    return true;
  }

  showGuardWork(guard, type, $owner) {
    showGuardPop($owner, guard);
    renderAbilityNotice(this.$supportNotice, {
      ability: ABILITIES[type],
      guard: SUPPORT[guard],
      sender: { name: this.bot.name, ...this.botFace },
    });
    clearTimeout(this.noticeTimer);
    this.noticeTimer = setTimeout(() => (this.$supportNotice.hidden = true), NOTICE_MS);
  }

  // ===== Bot row =====

  showBotMistake() {
    const { $target } = this.rival;
    this.rival.release();
    if ($target) shakeCard($target);
    const $popup = document.createElement('div');
    $popup.classList.add('score-popup', 'score-negative');
    $popup.textContent = `${this.bot.name} ❌`;
    this.$area.append($popup);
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
  }

  renderBotDebuff() {
    const { debuff, queue } = this.brain;
    this.rival.showDebuff(debuff?.type, debuff && ABILITIES[debuff.type].ICON);
    if (debuff) debuff.id ??= performance.now();
    this.$bot.showDebuff(
      debuff && {
        id: debuff.id,
        icon: ABILITIES[debuff.type].ICON,
        label: t(`ability.${debuff.type}`),
        durationMs: debuff.ms,
        queue: queue.length,
      },
    );
  }

  // Returns false if the duel has ended during the flight
  async throwIcon(type, $from, $to) {
    const { session } = this;
    AudioManager.play('throw');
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
    return session === this.session && this.isPlaying && !this.isOver;
  }
}

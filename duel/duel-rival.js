// ===== Duel Rival =====
// The rival flies around the central card while he is thinking, then dives at
// the symbol he has chosen. He keeps off the card, so nothing is covered.

import { renderEmojiHtml } from '../helpers/ui-utils.js';

const TURN_SPEED = 0.75; // radians per second around the card
const TURN_BACK_MS = [1800, 4200]; // how often he changes the direction
// Only over the upper side of the card: my buttons are below
const ARC = [-Math.PI * 1.06, Math.PI * 0.06];
const FOLLOW = 7; // per second, how fast he comes to his place
const EDGE = 0.3; // share of the body that may leave the screen
const BACK_SWING = 0.28; // share of the dive
// The last blow: he falls to the middle of the card, trembles and dissolves
const FALL_MS = 800;
const TREMBLE_MS = 1000;
const TREMBLES = 18;
const DISSOLVE_MS = 1250;
const PUFFS = 14;

// How many icons of the debuff are around him, one without a number
const EFFECT_ICONS = { kiss: 5, rain: 5, fire: 3, freeze: 3, acid: 3, question: 1 };

const randomBetween = ([min, max]) => min + Math.random() * (max - min);

export class DuelRival {
  // getCard() returns the central <dobble-card>
  constructor($area, getCard) {
    this.$area = $area;
    this.getCard = getCard;
    this.$el = document.createElement('div');
    this.$el.className = 'duel-rival';
    this.$body = document.createElement('div');
    this.$body.className = 'duel-rival-body';
    // The debuff is seen on him, his card is not
    this.$effect = document.createElement('div');
    this.$effect.className = 'duel-rival-effect';
    this.$time = document.createElement('b');
    this.$time.className = 'duel-rival-time';
    this.$el.append(this.$body, this.$effect, this.$time);
    $area.append(this.$el);
  }

  reset({ avatar, portrait, isBoss }) {
    this.$body.innerHTML = portrait
      ? `<img src="${portrait}" alt="" draggable="false">`
      : renderEmojiHtml(avatar, 'classicSet');
    this.$el.classList.toggle('is-boss', !!isBoss);
    this.angle = -Math.PI / 4;
    this.direction = 1;
    this.turnLeft = randomBetween(TURN_BACK_MS);
    this.position = null;
    this.isDefeated = false;
    this.showDebuff(null);
    for (const animation of this.$el.getAnimations({ subtree: true })) {
      if (!(animation instanceof CSSAnimation)) animation.cancel();
    }
    this.release();
  }

  // The symbol he is going to take
  aimAt($symbol) {
    this.$target = $symbol;
    this.aimFrom = this.position && { ...this.position };
  }

  release() {
    this.$target = null;
  }

  // speed: 0 — frozen, 1 — as usual. aimShare: from 0 to 1, how close the dive is
  tick(ms, { speed, aimShare, isStunned, debuffLeft = 0, isBoosted = false }) {
    if (this.isDefeated) return;
    const time = debuffLeft > 0 ? `−${Math.ceil(debuffLeft / 1000)}` : '';
    if (this.$time.textContent !== time) this.$time.textContent = time;
    this.$el.classList.toggle('is-still', speed === 0 && !isStunned);
    this.$el.classList.toggle('is-stunned', isStunned);
    this.$el.classList.toggle('is-boosted', isBoosted);
    const area = this.$area.getBoundingClientRect();
    const size = this.$el.offsetWidth;
    const place = this.$target ? this.getDivePlace(area, size, aimShare) : this.getOrbitPlace(area, size, ms * speed);
    if (!place) return;

    if (!this.position || this.$target) this.position ??= place;
    const share = this.$target ? 1 : 1 - Math.exp((-FOLLOW * ms) / 1000);
    const next = {
      x: this.position.x + (place.x - this.position.x) * share,
      y: this.position.y + (place.y - this.position.y) * share,
    };
    const dx = next.x - this.position.x;
    if (Math.abs(dx) > 0.3) this.$body.style.setProperty('--lean', `${Math.max(-16, Math.min(16, dx * 5))}deg`);
    this.position = next;
    this.$el.style.transform = `translate(${next.x}px, ${next.y}px)`;
  }

  getOrbitPlace(area, size, ms) {
    const card = this.getCard().getBoundingClientRect();
    this.turnLeft -= ms;
    if (this.turnLeft <= 0) {
      this.turnLeft = randomBetween(TURN_BACK_MS);
      this.direction *= -1;
    }
    if (this.angle < ARC[0]) this.direction = 1;
    if (this.angle > ARC[1]) this.direction = -1;
    this.angle += (this.direction * TURN_SPEED * ms) / 1000;
    const radius = card.width / 2 + size * 0.28;
    const clamp = (value, max) => Math.min(max - size * (0.5 - EDGE), Math.max(size * (0.5 - EDGE), value));
    return {
      x: clamp(card.left + card.width / 2 - area.left + radius * Math.cos(this.angle), area.width),
      y: Math.max(size * 0.4, card.top + card.height / 2 - area.top + radius * Math.sin(this.angle)),
    };
  }

  // First a bit back, then right at the symbol
  getDivePlace(area, size, share) {
    const rect = this.$target.getBoundingClientRect();
    const from = this.aimFrom;
    if (!rect.width || !from) return null;
    const to = {
      x: rect.left + rect.width / 2 - area.left,
      y: rect.top + rect.height / 2 - area.top,
    };
    const way =
      share < BACK_SWING
        ? -0.14 * Math.sin((share / BACK_SWING) * (Math.PI / 2))
        : -0.14 + 1.14 * ((share - BACK_SWING) / (1 - BACK_SWING)) ** 2;
    return { x: from.x + (to.x - from.x) * way, y: from.y + (to.y - from.y) * way };
  }

  // ===== Debuffs on him =====

  // Every debuff has its own look, see duel-effects.css
  showDebuff(type, icon) {
    if (this.debuff === type) return;
    this.debuff = type;
    if (!type) {
      delete this.$el.dataset.debuff;
      this.$effect.replaceChildren();
      this.$time.textContent = '';
      return;
    }
    this.$el.dataset.debuff = type;
    const count = EFFECT_ICONS[type] ?? 1;
    this.$effect.innerHTML = Array.from(
      { length: count },
      (_, i) => `<span style="--i: ${i}">${renderEmojiHtml(icon, 'classicSet')}</span>`,
    ).join('');
    // Cut in two: the second half is a copy of him
    if (type === 'scissors') {
      const $half = document.createElement('div');
      $half.className = 'duel-rival-half';
      $half.innerHTML = this.$body.innerHTML;
      this.$effect.append($half);
    }
  }

  // kind: weak, immune or boost
  say(text, kind) {
    const $text = document.createElement('span');
    $text.className = `duel-say duel-say--${kind}`;
    $text.textContent = text;
    const { x, y } = this.position ?? { x: this.$area.clientWidth / 2, y: 60 };
    const margin = 92; // the words must not leave the screen
    $text.style.left = `${Math.min(this.$area.clientWidth - margin, Math.max(margin, x))}px`;
    $text.style.top = `${Math.max(24, y)}px`;
    this.$area.append($text);
    $text
      .animate(
        [
          { opacity: 0, transform: 'translate(-50%, -50%) scale(0.5)' },
          { opacity: 1, transform: 'translate(-50%, -70%) scale(1.15)', offset: 0.15 },
          { opacity: 1, transform: 'translate(-50%, -80%) scale(1)', offset: 0.75 },
          { opacity: 0, transform: 'translate(-50%, -150%) scale(1)' },
        ],
        { duration: 1500, easing: 'ease-out' },
      )
      .finished.then(() => $text.remove());
    if (kind === 'weak') return;
    this.$body.animate([{ scale: 1 }, { scale: 1.18, offset: 0.3 }, { scale: 1 }], {
      duration: 350,
      easing: 'ease-out',
    });
  }

  // My pair is a blow at him
  hurt() {
    this.$body.animate(
      [
        { transform: 'none', filter: 'brightness(1)' },
        { transform: 'translate(-9px, -6px) rotate(-18deg)', filter: 'brightness(2) saturate(0.4)' },
        { transform: 'translate(9px, 4px) rotate(16deg)', filter: 'brightness(1)' },
        { transform: 'translate(-5px, 0) rotate(-8deg)' },
        { transform: 'none' },
      ],
      { duration: 460, easing: 'ease-out' },
    );
  }

  // Resolves when there is nothing left of him
  async defeat() {
    this.isDefeated = true;
    this.showDebuff(null);
    this.$el.classList.remove('is-still', 'is-stunned', 'is-boosted');
    this.$body.style.setProperty('--lean', '0deg');
    const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const play = (keyframes, duration, easing) =>
      this.$body.animate(keyframes, { duration, easing, fill: 'forwards' }).finished;

    const area = this.$area.getBoundingClientRect();
    const card = this.getCard().getBoundingClientRect();
    const x = card.left + card.width / 2 - area.left;
    const y = card.top + card.height / 2 - area.top;
    const from = this.position ?? { x, y };
    this.position = { x, y };
    this.$el.animate(
      [from, { x: (from.x + x) / 2, y: Math.min(from.y, y) - 40 }, { x, y }].map((point) => ({
        transform: `translate(${point.x}px, ${point.y}px)`,
      })),
      { duration: isCalm ? 1 : FALL_MS, easing: 'ease-in', fill: 'forwards' },
    );

    try {
      if (!isCalm) {
        await play(
          [
            { transform: 'none', filter: 'brightness(1)' },
            { transform: 'rotate(-30deg) scale(1.1)', filter: 'brightness(2.2)', offset: 0.25 },
            { transform: 'rotate(14deg) scale(1.55)', filter: 'brightness(1)' },
          ],
          FALL_MS,
          'ease-out',
        );
        await play(
          Array.from({ length: TREMBLES + 1 }, (_, i) => ({
            transform: `translateX(${i % 2 ? 6 : -6}px) rotate(${i % 2 ? 10 : -4}deg) scale(1.55)`,
            filter: `grayscale(${i / TREMBLES}) brightness(${1 + (i / TREMBLES) * 0.8})`,
          })),
          TREMBLE_MS,
          'linear',
        );
        this.puff(x, y);
      }
      await play(
        [
          { opacity: 1, transform: 'scale(1.55)', filter: 'grayscale(1) brightness(1.8) blur(0)' },
          {
            opacity: 0,
            transform: `scale(${isCalm ? 1.55 : 2.1}) translateY(-14%)`,
            filter: 'grayscale(1) brightness(2.4) blur(9px)',
          },
        ],
        DISSOLVE_MS,
        'ease-out',
      );
    } catch {
      // The duel has been stopped, the animations are cancelled
    }
  }

  puff(x, y) {
    const size = this.$el.offsetWidth;
    for (let i = 0; i < PUFFS; i++) {
      const $puff = document.createElement('span');
      $puff.className = 'duel-puff';
      $puff.style.left = `${x}px`;
      $puff.style.top = `${y}px`;
      const angle = (i / PUFFS) * Math.PI * 2;
      const way = size * randomBetween([0.9, 1.7]);
      this.$area.append($puff);
      $puff
        .animate(
          [
            { transform: 'translate(0, 0) scale(0.4)', opacity: 1 },
            {
              transform: `translate(${Math.cos(angle) * way}px, ${Math.sin(angle) * way}px) scale(${randomBetween([0.7, 1.5])})`,
              opacity: 0,
            },
          ],
          { duration: DISSOLVE_MS * randomBetween([0.8, 1.2]), easing: 'cubic-bezier(0.1, 0.7, 0.4, 1)' },
        )
        .finished.then(() => $puff.remove());
    }
  }
}

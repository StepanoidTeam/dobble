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
    this.$el.append(this.$body);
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
  tick(ms, { speed, aimShare, isStunned }) {
    this.$el.classList.toggle('is-frozen', speed === 0 && !isStunned);
    this.$el.classList.toggle('is-stunned', isStunned);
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
}

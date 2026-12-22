import { renderEmojiHtml } from '../helpers/ui-utils.js';

export const SUPPORT = {
  mirror: { ICON: '🪞', COOLDOWN_MS: 20000, guard: true },
  shield: { ICON: '🛡️', COOLDOWN_MS: 15000, guard: true },
  hint: { ICON: '💡', COOLDOWN_MS: 12000 },
};

const GUARD_POP_MS = 1500;
export const GUARD_MS = 20000;
const RING_TURN_MS = 2800;

export function showHint($deck, $hand) {
  const $$hand = [...$hand.querySelectorAll('.emoji-item')];
  const symbols = new Set($$hand.map(($el) => $el.dataset.symbol));
  const $match = [...$deck.querySelectorAll('.emoji-item')].find(
    ($el) => symbols.has($el.dataset.symbol),
  );
  if (!$match) return () => {};
  const $other = $$hand.find(($el) => $el.dataset.symbol === $match.dataset.symbol);
  for (const $el of [$match, $other]) $el.classList.add('friend-hint');
  return () => {
    for (const $el of [$match, $other]) $el.classList.remove('friend-hint');
  };
}

// The guard icon appears over its owner (a card or a player button) and
// dissolves in the air
export function showGuardPop($owner, key) {
  const $icon = document.createElement('span');
  $icon.className = 'guard-pop';
  $icon.setAttribute('aria-hidden', 'true');
  $icon.innerHTML = renderEmojiHtml(SUPPORT[key].ICON, 'classicSet');
  $owner.append($icon);
  const glow = 'drop-shadow(0 0 14px #70ffd2)';
  $icon
    .animate(
      [
        { opacity: 0, transform: 'scale(0.3)', filter: `blur(0) ${glow}` },
        { opacity: 1, transform: 'scale(1.2)', offset: 0.14 },
        { opacity: 1, transform: 'scale(1)', offset: 0.24 },
        {
          opacity: 1,
          transform: 'scale(1)',
          filter: `blur(0) ${glow}`,
          offset: 0.5,
        },
        {
          opacity: 0,
          transform: 'translateY(-55%) scale(1.5)',
          filter: `blur(10px) ${glow}`,
        },
      ],
      { duration: GUARD_POP_MS, easing: 'ease-out' },
    )
    .finished.then(() => $icon.remove());
}

// The arc around the card shows how much time the guard has left.
// Returns a function that removes it.
function showGuardRing($card, elapsed) {
  const $arc = $card.querySelector('.card-ring-guard');
  const animations = [
    $arc.animate(
      [{ strokeDasharray: '100 0' }, { strokeDasharray: '0 100' }],
      { duration: GUARD_MS, fill: 'forwards' },
    ),
  ];
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    animations.push(
      $arc.animate(
        [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
        {
          duration: RING_TURN_MS,
          easing: 'cubic-bezier(0.65, 0, 0.35, 1)',
          iterations: Infinity,
        },
      ),
    );
  }
  for (const animation of animations) animation.currentTime = elapsed;
  return () => animations.forEach((animation) => animation.cancel());
}

// One charge per recipient, it goes out by itself after GUARD_MS.
// There is no place for another guard until then.
export class Guard {
  key = null;

  constructor(onChange, getCard) {
    this.onChange = onChange;
    this.getCard = getCard;
  }

  // Returns false if there is a guard already
  put(key) {
    this.expire();
    if (this.key) return false;
    this.set(key);
    return true;
  }

  set(key) {
    clearTimeout(this.timer);
    this.key = key;
    if (key) {
      this.startedAt = Date.now();
      this.timer = setTimeout(() => this.set(null), GUARD_MS);
    }
    this.attachRing();
    this.onChange(key);
  }

  // Can be called again when another card becomes mine: the time goes on
  attachRing() {
    this.removeRing?.();
    this.removeRing = null;
    const $card = this.key && this.getCard?.();
    if ($card) this.removeRing = showGuardRing($card, Date.now() - this.startedAt);
  }

  // Timers stand still while the phone sleeps
  expire() {
    if (this.key && Date.now() - this.startedAt >= GUARD_MS) this.set(null);
  }

  intercept(reflected = false) {
    this.expire();
    if (!this.key) return null;
    const key = this.key;
    this.set(null);
    // A returned attack can be blocked, but never bounced back again.
    return reflected ? 'shield' : key;
  }
}

import { renderEmojiHtml } from '../helpers/ui-utils.js';

export const SUPPORT = {
  mirror: { ICON: '🪞', COOLDOWN_MS: 20000, guard: true },
  shield: { ICON: '🛡️', COOLDOWN_MS: 15000, guard: true },
  hint: { ICON: '💡', COOLDOWN_MS: 12000 },
};

const GUARD_POP_MS = 1500;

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

// One charge per recipient. There is no place for another guard until it works.
export class Guard {
  key = null;

  constructor(onChange) {
    this.onChange = onChange;
  }

  // Returns false if there is a guard already
  put(key) {
    if (this.key) return false;
    this.set(key);
    return true;
  }

  set(key) {
    this.key = key;
    this.onChange(key);
  }

  intercept(reflected = false) {
    if (!this.key) return null;
    const key = this.key;
    this.set(null);
    // A returned attack can be blocked, but never bounced back again.
    return reflected ? 'shield' : key;
  }
}

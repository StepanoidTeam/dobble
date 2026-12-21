export const SUPPORT = {
  mirror: { ICON: '🪞', COOLDOWN_MS: 20000, guard: true },
  shield: { ICON: '🛡️', COOLDOWN_MS: 15000, guard: true },
  hint: { ICON: '💡', COOLDOWN_MS: 12000 },
};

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

// One charge per recipient. A later guard replaces the previous one.
export class Guard {
  key = null;

  constructor(onChange) {
    this.onChange = onChange;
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

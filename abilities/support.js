export const SUPPORT = {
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

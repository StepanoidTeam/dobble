// The seven-symbol variant uses 26 six-symbol cards plus one distinct
// extra per card. Other sizes use a full projective plane.
const SEVEN_CARD_COUNT = 26;

export function totalCardsForOrder(n) {
  return n === 6 ? SEVEN_CARD_COUNT : n * n + n + 1;
}

export function totalSymbolsForOrder(n) {
  return n === 6 ? totalCardsForOrder(5) + SEVEN_CARD_COUNT : totalCardsForOrder(n);
}

export function symbolsPerCardForOrder(n) {
  return n + 1;
}

export function getValidOrders(totalSymbols) {
  const orders = [];
  for (let n = 2; n <= 7; n++) {
    const needed = totalSymbolsForOrder(n);
    if (needed <= totalSymbols) {
      orders.push({
        n,
        symbolsPerCard: symbolsPerCardForOrder(n),
        totalCards: totalCardsForOrder(n),
        totalSymbols: needed,
      });
    }
  }
  return orders;
}

export function getDeckStatsBySymbolsCount(symbolsCount) {
  if (!Number.isFinite(symbolsCount)) return null;
  const order = getValidOrders(symbolsCount).at(-1);
  if (!order) return null;
  const { n, symbolsPerCard, totalCards, totalSymbols } = order;
  return {
    totalCards,
    symbolsPerCard,
    totalSymbolsUsed: totalSymbols,
    unusedSymbols: symbolsCount - totalSymbols,
    n,
    perfect: totalSymbols === symbolsCount,
  };
}

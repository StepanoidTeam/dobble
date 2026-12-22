import { Random } from './seeded-random.js';
import {
  getDeckStatsBySymbolsCount,
  totalCardsForOrder,
  totalSymbolsForOrder,
  symbolsPerCardForOrder,
} from './dobble-math.js';

// ===== Dobble Card Generation =====

function generateDobbleCards(n) {
  if (n === 4) {
    // Each nonzero difference modulo 21 occurs once in this pattern.
    // Any two distinct cyclic shifts therefore intersect exactly once.
    const pattern = [0, 1, 4, 14, 16];
    return Array.from({ length: 21 }, (_, offset) =>
      pattern.map((index) => (index + offset) % 21),
    );
  }
  if (n === 6) {
    // No plane of order six. A unique seventh symbol preserves each
    // existing pair's match. Shuffle so extras vary between games.
    const core = generateDobbleCards(5);
    const indices = Random.shuffle(Array.from({ length: totalSymbolsForOrder(n) }, (_, i) => i));
    return Random.shuffle(core).slice(0, totalCardsForOrder(n)).map((card, i) =>
      [...card, core.length + i].map((index) => indices[index]),
    );
  }

  // The remaining supported orders (2, 3, 5 and 7) are prime.
  const cards = [];

  // Card 0: symbols 0..n
  const card0 = [];
  for (let i = 0; i <= n; i++) card0.push(i);
  cards.push(card0);

  // Cards 1..n: for each i in [0, n-1]
  for (let i = 0; i < n; i++) {
    const card = [0]; // always include symbol 0
    for (let j = 0; j < n; j++) {
      card.push(n + 1 + i * n + j);
    }
    cards.push(card);
  }

  // Cards n+1 .. n^2+n: for each i in [0, n-1], j in [0, n-1]
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const card = [i + 1]; // one of the symbols from card 0
      for (let k = 0; k < n; k++) {
        card.push(n + 1 + k * n + ((i * k + j) % n));
      }
      cards.push(card);
    }
  }

  return cards;
}

// Build deck with actual emoji symbols
// If symbolsPerCard is provided, use that instead of the maximum
export function buildDeck(symbols, symbolsPerCard) {
  const sourceSymbols = Array.isArray(symbols) ? symbols : [];
  const stats = getDeckStatsBySymbolsCount(sourceSymbols.length);

  if (!stats) {
    return {
      deck: [],
      stats: null,
    };
  }

  // Convert symbolsPerCard to projective plane order n
  const n =
    Number.isInteger(symbolsPerCard) && symbolsPerCard >= 3 && symbolsPerCard - 1 <= stats.n
      ? symbolsPerCard - 1
      : stats.n;
  const totalCards = totalCardsForOrder(n);

  const cards = generateDobbleCards(n);
  const totalSymbolsUsed = totalSymbolsForOrder(n);

  // Map indices to emojis
  const actualStats = {
    totalCards,
    symbolsPerCard: symbolsPerCardForOrder(n),
    totalSymbolsUsed,
    unusedSymbols: sourceSymbols.length - totalSymbolsUsed,
    n,
    perfect: n !== 6 && totalSymbolsUsed === sourceSymbols.length,
  };

  return {
    deck: cards.map((card) => card.map((idx) => sourceSymbols[idx])),
    stats: actualStats,
  };
}

// Find the common symbol between two cards
export function findCommonSymbol(card1, card2) {
  for (const sym of card1) {
    if (card2.includes(sym)) return sym;
  }
  return null;
}

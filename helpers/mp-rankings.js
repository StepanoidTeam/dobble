// Competition ranking: tied scores share a place, and the next place skips
// the occupied positions (1, 1, 3). All first-place players are winners.
export function rankPlayers(players = {}) {
  const sorted = Object.entries(players || {}).sort(
    ([, a], [, b]) => (b.cardsWon || 0) - (a.cardsWon || 0),
  );
  let previousScore, place;
  return sorted.map(([uid, data], index) => {
    const score = data.cardsWon || 0;
    if (index === 0 || score !== previousScore) place = index + 1;
    previousScore = score;
    return { uid, data, place };
  });
}

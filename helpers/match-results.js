import { rankPlayers } from './mp-rankings.js';

// Who has won against whom. A tie is nobody's win.
export function getMatchResults(players, myUid) {
  const rankings = rankPlayers(players);
  const myPlace = rankings.find(({ uid }) => uid === myUid)?.place;
  const winners = rankings.filter(({ place }) => place === 1);
  return {
    isWinner: winners.length === 1 && myPlace === 1,
    rivals: rankings
      .filter(({ uid }) => uid !== myUid)
      .map(({ uid, place }) => ({
        uid,
        isBeaten: myPlace < place,
        isAhead: myPlace > place,
      })),
  };
}

// ===== Leaderboard Manager =====

import {
  db,
  auth,
  collection,
  query,
  orderBy,
  limit,
  where,
  getCountFromServer,
  getDocs,
  doc,
  setDoc,
  getDoc,
  serverTimestamp,
} from './firebase/firebase.js';
import { t } from './helpers/i18n.js';
import { escapeHtml, toSafeNumber } from './helpers/safe-html.js';
import { Profile } from './profile.js';

const LEADERBOARD_COLLECTION = 'leaderboard';
const LEADERBOARD_LIMIT = 50;
const SUBMIT_WAIT_MS = 3000; // offline the submit never ends
const PLACE_WAIT_MS = 5000;
const MEDALS = ['🥇', '🥈', '🥉'];
const SPARKS_COUNT = 10;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms, null));
const toEntry = (docSnap) => ({ ...docSnap.data(), id: docSnap.id });

export const Leaderboard = {
  submitting: null,

  // ===== Submit Score =====
  // Resolves with true if it is a new record
  submitScore(result) {
    this.submitting = this.sendScore(result);
    return this.submitting;
  },

  async sendScore({
    score,
    timeMs,
    bestStreak,
    timePerCardMs,
    cardsPlayed,
    symbolsPerCard,
    emojiSet,
  }) {
    const user = auth.currentUser;
    if (!user) {
      console.log('🏆 no user, skip leaderboard submit');
      return false;
    }

    try {
      const docRef = doc(db, LEADERBOARD_COLLECTION, user.uid);

      // Only overwrite if new score is higher
      const existing = await getDoc(docRef);
      if (existing.exists() && existing.data().score >= score) {
        console.log('🏆 existing score is higher, skip');
        return false;
      }

      const entry = {
        uid: user.uid,
        displayName: Profile.displayName || 'Anonymous',
        score,
        timeMs,
        bestStreak,
        timePerCardMs,
        cardsPlayed,
        symbolsPerCard: symbolsPerCard || null,
        emojiSet: emojiSet || null,
        updatedAt: serverTimestamp(),
      };

      await setDoc(docRef, entry);
      console.log('🏆 score submitted', entry);
      return score > 0;
    } catch (err) {
      console.error('🏆 submit failed', err);
      return false;
    }
  },

  // ===== Fetch Top Scores =====
  async fetchTopScores() {
    try {
      const q = query(
        collection(db, LEADERBOARD_COLLECTION),
        orderBy('score', 'desc'),
        limit(LEADERBOARD_LIMIT),
      );
      const snapshot = await getDocs(q);
      return snapshot.docs.map(toEntry);
    } catch (err) {
      console.error('🏆 fetch failed', err);
      return [];
    }
  },

  // ===== My Place =====
  // { rank, entry } by my best score, or null if I have none
  async fetchMyPlace() {
    const uid = auth.currentUser?.uid;
    if (!uid) return null;
    try {
      const docSnap = await getDoc(doc(db, LEADERBOARD_COLLECTION, uid));
      if (!docSnap.exists()) return null;
      const entry = toEntry(docSnap);
      const better = await getCountFromServer(
        query(
          collection(db, LEADERBOARD_COLLECTION),
          where('score', '>', entry.score),
        ),
      );
      return { rank: better.data().count + 1, entry };
    } catch (err) {
      console.error('🏆 my place failed', err);
      return null;
    }
  },

  // My row between the closest rivals: [{ rank, entry }], best first
  async fetchMyNeighbours() {
    const me = await this.fetchMyPlace();
    if (!me) return [];
    const { rank, entry } = me;
    const fetchClosest = async (...conditions) => {
      const snapshot = await getDocs(
        query(collection(db, LEADERBOARD_COLLECTION), ...conditions),
      );
      return snapshot.docs.map(toEntry).find(({ id }) => id !== entry.id);
    };
    try {
      const [above, below] = await Promise.all([
        fetchClosest(
          where('score', '>', entry.score),
          orderBy('score', 'asc'),
          limit(1),
        ),
        // Two, because one of them may be me
        fetchClosest(
          where('score', '<=', entry.score),
          orderBy('score', 'desc'),
          limit(2),
        ),
      ]);
      return [
        above && { rank: rank - 1, entry: above },
        me,
        below && { rank: rank + 1, entry: below },
      ].filter(Boolean);
    } catch (err) {
      console.error('🏆 neighbours failed', err);
      return [me];
    }
  },

  // ===== Render =====
  waitForSubmit() {
    return Promise.race([this.submitting, wait(SUBMIT_WAIT_MS)]);
  },

  createRow({ rank, entry }) {
    const $row = document.createElement('div');
    $row.classList.add('lb-row');
    $row.dataset.place = rank;
    $row.classList.toggle('lb-row--me', entry.id === auth.currentUser?.uid);
    const timePerCard = Math.round(toSafeNumber(entry.timePerCardMs) / 1000);
    $row.innerHTML = `
      <span class="lb-rank">${MEDALS[rank - 1] || rank}</span>
      <span class="lb-name">${escapeHtml(entry.displayName)}</span>
      <span class="lb-score">${toSafeNumber(entry.score)}</span>
      <span class="lb-meta"><img class="menu-icon" src="./images/emojis/stats/⏱️.png" alt="" aria-hidden="true" draggable="false" />${t('timer.seconds', { value: timePerCard })} <img class="menu-icon" src="./images/emojis/classic/🔥.png" alt="" aria-hidden="true" draggable="false" />${toSafeNumber(entry.bestStreak)} <img class="menu-icon" src="./images/emojis/stats/🃏.png" alt="" aria-hidden="true" draggable="false" />${toSafeNumber(entry.cardsPlayed)}</span>
    `;
    return $row;
  },

  // Three rows for the end of the game. Returns null if there is nothing to show
  async renderMyPlace($list) {
    const isRecord = !!(await this.waitForSubmit());
    const places = await Promise.race([
      this.fetchMyNeighbours(),
      wait(PLACE_WAIT_MS),
    ]);
    if (!places?.length) return null;
    $list.replaceChildren(...places.map((place) => this.createRow(place)));
    if (isRecord) this.addSparks($list.querySelector('.lb-row--me'));
    return { isRecord };
  },

  // Little stars twinkle along the edges of the row
  addSparks($row) {
    for (let i = 0; i < SPARKS_COUNT; i++) {
      const $spark = document.createElement('i');
      $spark.className = 'lb-spark';
      const x = ((i + Math.random()) / SPARKS_COUNT) * 100;
      $spark.style.left = `${x}%`;
      $spark.style.top = `${i % 2 ? 100 : 0}%`;
      $spark.style.setProperty('--size', `${10 + Math.random() * 10}px`);
      $spark.style.animationDelay = `${-Math.random() * 1600}ms`;
      $row.append($spark);
    }
  },

  async render() {
    if (!$leaderboardList) return;

    $leaderboardLoading.hidden = false;
    $leaderboardEmpty.hidden = true;
    $leaderboardList.innerHTML = '';

    // The score of the game that has just ended must be in the list
    await this.waitForSubmit();
    const entries = await this.fetchTopScores();

    $leaderboardLoading.hidden = true;

    if (entries.length === 0) {
      $leaderboardEmpty.hidden = false;
      return;
    }

    const places = entries.map((entry, i) => ({ rank: i + 1, entry }));
    $leaderboardList.replaceChildren(
      ...places.map((place) => this.createRow(place)),
    );

    // Below the top my row goes last, with my real place
    if (entries.some(({ id }) => id === auth.currentUser?.uid)) return;
    const $lastRow = $leaderboardList.lastElementChild;
    const me = await this.fetchMyPlace();
    // The list may have been opened again meanwhile
    if (!me || !$lastRow.isConnected) return;
    const $gap = document.createElement('div');
    $gap.className = 'lb-gap';
    $gap.textContent = '•••';
    const rank = Math.max(me.rank, entries.length + 1);
    $leaderboardList.append($gap, this.createRow({ ...me, rank }));
  },
};

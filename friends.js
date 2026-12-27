// ===== Friends =====
// Who my friends are, who asks for it, who is online and who invites me.
// Everything lives in Realtime Database, the rules are in database.rules.json:
//   friendRequests/{to}/{from}   when it was sent
//   friends/{uid}/{friendUid}    since when, always written for both players
//   presence/{uid}               open tabs and the last visit, only for friends
//   invites/{to}/{from}          room to join, removed with the lobby
//   versus/{uid}/{rivalUid}      my own results against every rival

import {
  auth,
  db,
  doc,
  getDoc,
  setDoc,
  onAuthStateChanged,
  increment as firestoreIncrement,
} from './firebase/firebase.js';
import {
  rtdb,
  ref,
  set,
  get,
  update,
  remove,
  push,
  rtdbOnValueRaw,
  rtdbOnDisconnect,
  serverTimestamp,
  increment,
} from './firebase/firebase-rtdb.js';
import { arePicturesShown } from './helpers/player-pictures.js';
import { getMatchResults } from './helpers/match-results.js';
import { toSafeNumber } from './helpers/safe-html.js';

const COUNTED_MATCH_KEY = 'dobble_counted_match';
const RECENT_LIMIT = 10;

export const RELATION = {
  NONE: 'none',
  SENT: 'sent',
  INCOMING: 'incoming',
  FRIEND: 'friend',
};

const PRESENCE = { ONLINE: 'online', PLAYING: 'playing' };

export const Friends = {
  uid: null,
  isAvailable: false, // false until the database lets us read the list
  onChange: () => {},

  friends: new Set(),
  requests: new Set(), // uids of those who want to be my friends
  invites: new Map(), // uid → { roomCode, at }
  presence: new Map(), // uid → { isOnline, isPlaying, lastSeen }
  versus: {}, // uid → { games, wins, losses, lastAt }
  profiles: new Map(), // uid → { displayName, avatar, … }

  sentRequests: new Set(),
  sentInvites: new Map(), // uid → onDisconnect of the invite
  unsubscribers: [],
  presenceUnsubscribers: new Map(),
  connectionRef: null, // this tab in my presence
  isBusy: false,

  // ===== Init =====
  init(onChange) {
    this.onChange = onChange;
    onAuthStateChanged(auth, (user) => {
      if (!user || user.uid === this.uid) return;
      this.stop();
      this.uid = user.uid;
      this.start();
    });
    document.addEventListener('visibilitychange', () => this.reportPresence());
  },

  start() {
    this.listen(`friends/${this.uid}`, (value) => {
      this.isAvailable = true;
      this.friends = new Set(Object.keys(value || {}));
      for (const uid of this.friends) this.sentRequests.delete(uid);
      this.watchPresence();
    });
    this.listen(`friendRequests/${this.uid}`, (value) => {
      this.requests = new Set(Object.keys(value || {}));
    });
    this.listen(`invites/${this.uid}`, (value) => {
      this.invites = new Map(Object.entries(value || {}));
    });
    this.listen('.info/connected', (isConnected) => {
      this.connectPresence(isConnected);
    });
  },

  stop() {
    this.unsubscribers.forEach((unsubscribe) => unsubscribe());
    this.presenceUnsubscribers.forEach((unsubscribe) => unsubscribe());
    this.unsubscribers = [];
    this.presenceUnsubscribers.clear();
    this.isAvailable = false;
    this.versus = {};
    [this.friends, this.requests, this.invites, this.presence,
      this.sentRequests, this.sentInvites].forEach((list) => list.clear());
  },

  listen(path, callback) {
    const unsubscribe = rtdbOnValueRaw(
      ref(rtdb, path),
      (snapshot) => {
        callback(snapshot.val());
        this.onChange();
      },
      (err) => console.warn('🤝 no access:', path, err.code),
    );
    this.unsubscribers.push(unsubscribe);
  },

  // ===== Friends List =====
  getRelation(uid) {
    if (this.friends.has(uid)) return RELATION.FRIEND;
    if (this.requests.has(uid)) return RELATION.INCOMING;
    if (this.sentRequests.has(uid)) return RELATION.SENT;
    return RELATION.NONE;
  },

  async add(uid) {
    // We have asked each other, no need to wait for an answer
    if (this.requests.has(uid)) return this.accept(uid);
    await set(ref(rtdb, `friendRequests/${uid}/${this.uid}`), serverTimestamp());
    this.sentRequests.add(uid);
    this.onChange();
    console.log('🤝 request sent', uid);
  },

  async accept(uid) {
    await update(ref(rtdb), {
      [`friends/${this.uid}/${uid}`]: serverTimestamp(),
      [`friends/${uid}/${this.uid}`]: serverTimestamp(),
      [`friendRequests/${this.uid}/${uid}`]: null,
      [`friendRequests/${uid}/${this.uid}`]: null,
    });
    console.log('🤝 new friend', uid);
  },

  async decline(uid) {
    await remove(ref(rtdb, `friendRequests/${this.uid}/${uid}`));
  },

  async removeFriend(uid) {
    await update(ref(rtdb), {
      [`friends/${this.uid}/${uid}`]: null,
      [`friends/${uid}/${this.uid}`]: null,
    });
    console.log('🤝 friend removed', uid);
  },

  // Finds the requests I sent before the page was reloaded
  async loadSentRequests(uids) {
    await Promise.all(
      uids
        .filter((uid) => this.getRelation(uid) === RELATION.NONE)
        .map(async (uid) => {
          const path = `friendRequests/${uid}/${this.uid}`;
          if ((await get(ref(rtdb, path))).exists()) this.sentRequests.add(uid);
        }),
    );
  },

  // ===== Presence =====
  connectPresence(isConnected) {
    this.connectionRef = null;
    if (!isConnected) return;

    const lastSeenRef = ref(rtdb, `presence/${this.uid}/lastSeen`);
    this.connectionRef = push(ref(rtdb, `presence/${this.uid}/connections`));
    rtdbOnDisconnect(this.connectionRef).remove().catch(console.warn);
    rtdbOnDisconnect(lastSeenRef).set(serverTimestamp()).catch(console.warn);
    this.reportPresence();
  },

  setBusy(isBusy) {
    if (isBusy === this.isBusy) return;
    this.isBusy = isBusy;
    this.reportPresence();
  },

  // A phone keeps the connection of a hidden page for a while, but the player
  // is not here and will not see an invite
  async reportPresence() {
    if (!this.connectionRef) return;
    try {
      if (document.hidden) {
        await Promise.all([
          remove(this.connectionRef),
          set(ref(rtdb, `presence/${this.uid}/lastSeen`), serverTimestamp()),
        ]);
      } else {
        const state = this.isBusy ? PRESENCE.PLAYING : PRESENCE.ONLINE;
        await set(this.connectionRef, state);
      }
    } catch (err) {
      console.warn('🤝 presence failed', err.code);
    }
  },

  watchPresence() {
    for (const [uid, unsubscribe] of this.presenceUnsubscribers) {
      if (this.friends.has(uid)) continue;
      unsubscribe();
      this.presenceUnsubscribers.delete(uid);
      this.presence.delete(uid);
    }
    for (const uid of this.friends) {
      if (this.presenceUnsubscribers.has(uid)) continue;
      const unsubscribe = rtdbOnValueRaw(
        ref(rtdb, `presence/${uid}`),
        (snapshot) => {
          const { connections, lastSeen } = snapshot.val() || {};
          const states = Object.values(connections || {});
          this.presence.set(uid, {
            isOnline: states.length > 0,
            isPlaying: states.includes(PRESENCE.PLAYING),
            lastSeen: toSafeNumber(lastSeen),
          });
          this.onChange();
        },
        // The friend has just removed me
        () => this.presence.delete(uid),
      );
      this.presenceUnsubscribers.set(uid, unsubscribe);
    }
  },

  getPresence(uid) {
    return (
      this.presence.get(uid) || { isOnline: false, isPlaying: false, lastSeen: 0 }
    );
  },

  // Those who can play now go first
  getSortedFriends() {
    const weight = (uid) => {
      const { isOnline, isPlaying } = this.getPresence(uid);
      return isOnline ? (isPlaying ? 1 : 2) : 0;
    };
    return [...this.friends].sort(
      (a, b) =>
        weight(b) - weight(a) ||
        this.getPresence(b).lastSeen - this.getPresence(a).lastSeen,
    );
  },

  // ===== Invites =====
  async invite(uid, roomCode) {
    const inviteRef = ref(rtdb, `invites/${uid}/${this.uid}`);
    const onDisconnect = rtdbOnDisconnect(inviteRef);
    await onDisconnect.remove();
    await set(inviteRef, { roomCode, at: serverTimestamp() });
    this.sentInvites.set(uid, onDisconnect);
    console.log('🤝 invited', uid, roomCode);
  },

  // The match has started or I have left the lobby
  cancelInvites() {
    for (const [uid, onDisconnect] of this.sentInvites) {
      onDisconnect.cancel().catch(console.warn);
      remove(ref(rtdb, `invites/${uid}/${this.uid}`)).catch(console.warn);
    }
    this.sentInvites.clear();
  },

  async dismissInvite(uid) {
    this.invites.delete(uid);
    this.onChange();
    try {
      await remove(ref(rtdb, `invites/${this.uid}/${uid}`));
    } catch (err) {
      console.warn('🤝 dismiss failed', err.code);
    }
  },

  // ===== Stats =====
  // Every player counts the match for themselves, once, even if the results
  // are opened again after a reload
  async recordMatch(room) {
    const uid = auth.currentUser?.uid;
    const matchId = `${room?.game?.startedAt || ''}`;
    if (!uid || !matchId || !room.players?.[uid]) return;
    if (localStorage.getItem(COUNTED_MATCH_KEY) === matchId) return;
    localStorage.setItem(COUNTED_MATCH_KEY, matchId);

    const { isWinner, rivals } = getMatchResults(room.players, uid);
    if (!rivals.length) return;
    const changes = {};
    for (const rival of rivals) {
      changes[`${rival.uid}/games`] = increment(1);
      changes[`${rival.uid}/wins`] = increment(rival.isBeaten ? 1 : 0);
      changes[`${rival.uid}/losses`] = increment(rival.isAhead ? 1 : 0);
      changes[`${rival.uid}/lastAt`] = serverTimestamp();
    }
    const results = await Promise.allSettled([
      update(ref(rtdb, `versus/${uid}`), changes),
      setDoc(
        doc(db, 'profiles', uid),
        {
          mpGames: firestoreIncrement(1),
          mpWins: firestoreIncrement(isWinner ? 1 : 0),
        },
        { merge: true },
      ),
    ]);
    results
      .filter(({ status }) => status === 'rejected')
      .forEach(({ reason }) => console.warn('🤝 match is not counted', reason));
  },

  async loadVersus() {
    this.versus = (await get(ref(rtdb, `versus/${this.uid}`))).val() || {};
  },

  // Rivals of the last matches who are not my friends yet
  getRecentRivals() {
    return Object.entries(this.versus)
      .filter(([uid]) => !this.friends.has(uid) && !this.requests.has(uid))
      .sort(([, a], [, b]) => (b.lastAt || 0) - (a.lastAt || 0))
      .slice(0, RECENT_LIMIT)
      .map(([uid]) => uid);
  },

  // ===== Profiles =====
  getProfile(uid) {
    const profile = this.profiles.get(uid) || {};
    return arePicturesShown() ? profile : { ...profile, avatarImage: null };
  },

  async loadProfiles(uids, { isFresh = false } = {}) {
    const missing = uids.filter((uid) => isFresh || !this.profiles.has(uid));
    await Promise.all(
      missing.map(async (uid) => {
        try {
          const [profile, record] = await Promise.all([
            getDoc(doc(db, 'profiles', uid)),
            getDoc(doc(db, 'leaderboard', uid)),
          ]);
          this.profiles.set(uid, {
            ...(profile.exists() ? profile.data() : {}),
            record: record.exists() ? record.data().score : 0,
          });
        } catch (err) {
          console.warn('🤝 profile failed', uid, err.code);
        }
      }),
    );
  },
};

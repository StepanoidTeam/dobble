// ===== Multiplayer Module =====
// Manages room creation, joining, lobby, and real-time game sync via Firebase Realtime Database.

import { auth } from './firebase/firebase.js';
import {
  rtdb,
  ref,
  set,
  get,
  update,
  rtdbOnValue,
  rtdbOnDisconnect,
  remove,
  push,
  runTransaction,
  query,
  orderByChild,
  equalTo,
} from './firebase/firebase-rtdb.js';
import { buildDeck, findCommonSymbol } from './helpers/deck.js';
import { Random } from './helpers/seeded-random.js';
import { Profile } from './profile.js';
import { claimRoomCode, normalizeRoomCode } from './helpers/room-codes.js';
import { applyPicturesOption } from './helpers/player-pictures.js';

// ===== Constants =====
const DISCONNECT_TIMEOUT_MS = 30_000;
const MAX_PLAYERS_DEFAULT = 2;
const CARDS_PER_PLAYER = 10;
const HEARTBEAT_INTERVAL_MS = 30_000;
const INACTIVE_THRESHOLD_MS = 90_000;

// ===== Multiplayer Manager =====
export const Multiplayer = {
  roomCode: null,
  roomRef: null,
  isHost: false,
  listeners: [],
  disconnectRefs: [],
  onRoomUpdate: null, // callback(roomData)
  onGameUpdate: null, // callback(gameData)
  onRoundResult: null, // callback(roundData)
  onPlayerLeft: null, // callback(uid)
  disconnectTimers: {},
  heartbeatInterval: null,

  // ===== Create Room =====
  async createRoom(settings = {}) {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Not authenticated');

    const displayName = Profile.displayName;
    const avatar = Profile.avatar;

    const roomData = {
      hostUid: uid,
      status: 'waiting',
      maxPlayers: settings.maxPlayers || MAX_PLAYERS_DEFAULT,
      autoMatchmaking: settings.autoMatchmaking || false,
      createdAt: Date.now(),
      lastActive: Date.now(),
      settings: {
        emojiSet: settings.emojiSet || 'base',
        abilitiesEnabled: settings.abilitiesEnabled !== false,
      },
      players: {
        [uid]: {
          displayName,
          avatar: avatar || null,
          avatarImage: Profile.avatarImage,
          score: 0,
          cardsWon: 0,
          connected: true,
          joinedAt: Date.now(),
        },
      },
    };

    const roomCode = await claimRoomCode(settings.lang, async (code) => {
      const candidateRef = ref(rtdb, `rooms/${code}`);
      if ((await get(candidateRef)).exists()) return false;

      try {
        const result = await runTransaction(candidateRef, (current) =>
          current === null ? roomData : undefined,
          { applyLocally: false },
        );
        return result.committed;
      } catch (err) {
        // Another host may have won the race after the initial read. RTDB
        // rules can reject that write; only retry if the key is now occupied.
        const reason = String(err.code || err.message || '').toLowerCase();
        if (!/permission[_-]denied/.test(reason)) throw err;
        if ((await get(candidateRef)).exists()) return false;
        throw err;
      }
    });
    const roomRef = ref(rtdb, `rooms/${roomCode}`);

    this.roomCode = roomCode;
    this.roomRef = roomRef;
    this.isHost = true;

    this.setupDisconnectHandlers(uid);
    this.listenToRoom();
    this.startHeartbeat();

    console.log('🎮 Room created:', roomCode);
    return roomCode;
  },

  // ===== Join Room =====
  async joinRoom(roomCode) {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Not authenticated');

    roomCode = normalizeRoomCode(roomCode);
    if (!roomCode) throw new Error('ROOM_NOT_FOUND');
    const roomRef = ref(rtdb, `rooms/${roomCode}`);
    const snapshot = await get(roomRef);

    if (!snapshot.exists()) {
      throw new Error('ROOM_NOT_FOUND');
    }

    const roomData = snapshot.val();

    if (roomData.status !== 'waiting') {
      throw new Error('GAME_ALREADY_STARTED');
    }

    const playerCount = roomData.players
      ? Object.keys(roomData.players).length
      : 0;
    if (playerCount >= roomData.maxPlayers) {
      throw new Error('ROOM_FULL');
    }

    // Already in room?
    if (roomData.players?.[uid]) {
      this.roomCode = roomCode;
      this.roomRef = roomRef;
      this.isHost = roomData.hostUid === uid;
      this.setupDisconnectHandlers(uid);
      this.listenToRoom();
      return roomCode;
    }

    const displayName = Profile.displayName;
    const avatar = Profile.avatar;

    const playerRef = ref(rtdb, `rooms/${roomCode}/players/${uid}`);
    await set(playerRef, {
      displayName,
      avatar: avatar || null,
      avatarImage: Profile.avatarImage,
      score: 0,
      cardsWon: 0,
      connected: true,
      joinedAt: Date.now(),
    });

    this.roomCode = roomCode;
    this.roomRef = roomRef;
    this.isHost = false;

    this.setupDisconnectHandlers(uid);
    this.listenToRoom();
    this.startHeartbeat();

    console.log('🎮 Joined room:', roomCode);
    return roomCode;
  },

  // ===== Find Room =====
  async findRoom() {
    const roomsRef = ref(rtdb, 'rooms');
    const q = query(roomsRef, orderByChild('status'), equalTo('waiting'));
    const snapshot = await get(q);

    if (!snapshot.exists()) return null;

    const rooms = snapshot.val();
    const now = Date.now();
    for (const [code, data] of Object.entries(rooms)) {
      // Skip inactive rooms;
      if (!data.lastActive || now - data.lastActive > INACTIVE_THRESHOLD_MS) {
        continue;
      }

      //skip closed
      if (!data.autoMatchmaking) continue;

      const playerCount = data.players ? Object.keys(data.players).length : 0;
      if (playerCount < data.maxPlayers) {
        try {
          return await this.joinRoom(code);
        } catch {
          continue;
        }
      }
    }

    return null;
  },

  // ===== Room Stats =====
  async getRoomStats() {
    const roomsRef = ref(rtdb, 'rooms');
    const q = query(roomsRef, orderByChild('status'), equalTo('waiting'));
    const snapshot = await get(q);

    if (!snapshot.exists()) return { total: 0, available: 0 };

    const rooms = snapshot.val();
    let total = 0;
    let available = 0;
    const now = Date.now();

    for (const data of Object.values(rooms)) {
      if (data.lastActive && now - data.lastActive > INACTIVE_THRESHOLD_MS)
        continue;
      total++;
      if (!data.autoMatchmaking) continue;
      const playerCount = data.players ? Object.keys(data.players).length : 0;
      if (playerCount < data.maxPlayers) available++;
    }

    return { total, available };
  },

  // ===== Heartbeat =====
  startHeartbeat() {
    this.stopHeartbeat();
    const ping = () => {
      if (!this.roomCode) return;
      const lastActiveRef = ref(rtdb, `rooms/${this.roomCode}/lastActive`);
      set(lastActiveRef, Date.now());
    };
    ping();
    this.heartbeatInterval = setInterval(ping, HEARTBEAT_INTERVAL_MS);
  },

  stopHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  },

  // ===== Return to the same lobby after a match (Host Only) =====
  async returnToLobby() {
    const uid = auth.currentUser?.uid;
    if (!uid || !this.isHost || !this.roomRef) return false;

    const result = await runTransaction(this.roomRef, (room) => {
      if (!room || room.hostUid !== uid || room.status !== 'finished') return;
      const players = Object.fromEntries(
        Object.entries(room.players || {})
          .filter(([id, player]) => id === uid || player.connected)
          .map(([id, player]) => [
            id,
            { ...player, score: 0, cardsWon: 0, wantsRematch: null },
          ]),
      );
      return {
        ...room,
        status: 'waiting',
        rematch: true,
        players,
        settings: {
          ...room.settings,
          symbolsPerCard: room.settings?.symbolsPerCard || room.game?.centralCard?.length || 8,
        },
        game: null,
        rounds: null,
        wrongTaps: null,
        abilities: null,
        lastActive: Date.now(),
      };
    }, { applyLocally: false });
    return result.committed;
  },

  // ===== Ask the host for one more match =====
  async requestRematch() {
    const uid = auth.currentUser?.uid;
    if (!uid || !this.roomCode) return;
    await set(
      ref(rtdb, `rooms/${this.roomCode}/players/${uid}/wantsRematch`),
      true,
    );
  },

  // ===== Start Game (Host Only) =====
  async startGame(symbols, symbolsPerCard, emojiSet, abilitiesEnabled) {
    const uid = auth.currentUser?.uid;
    if (!uid || !this.isHost || !this.roomRef) return false;

    // Shuffle once so transaction retries do not change the selected deck.
    const { deck } = buildDeck(symbols, symbolsPerCard);
    const shuffledDeck = Random.shuffle(deck);
    const startedAt = Date.now();

    const result = await runTransaction(this.roomRef, (room) => {
      if (!room || room.hostUid !== uid || room.status !== 'waiting') return;
      const playerUids = Object.keys(room.players || {}).filter(id => room.players[id].connected);
      if (!playerUids.includes(uid) || playerUids.length < 2 ||
          (!room.rematch && playerUids.length < room.maxPlayers) ||
          shuffledDeck.length < playerUids.length + 1) return;

      const cardsToUse = shuffledDeck.slice(0, 1 + CARDS_PER_PLAYER * playerUids.length);
      const centralCard = cardsToUse[0];
      const drawPile = cardsToUse.slice(1);
      const playerCards = {}, playerCardIndices = {}, players = {};
      playerUids.forEach((id, i) => {
        playerCards[id] = drawPile[i];
        playerCardIndices[id] = i;
        players[id] = {
          ...room.players[id],
          score: 0,
          cardsWon: 0,
          wantsRematch: null,
        };
      });

      return {
        ...room,
        status: 'playing',
        players,
        game: {
          centralCard, drawPile, nextDrawIndex: playerUids.length,
          playerCards, playerCardIndices, totalRounds: drawPile.length,
          currentRound: 0, startedAt,
          ...(room.rematch ? { roundKeyPrefix: `m${startedAt}_` } : {}),
        },
        settings: {
          ...room.settings, emojiSet, symbolsPerCard,
          abilitiesEnabled: typeof abilitiesEnabled === 'boolean'
            ? abilitiesEnabled : room.settings?.abilitiesEnabled !== false,
        },
        rounds: null,
        abilities: null,
        wrongTaps: null,
        lastActive: startedAt,
      };
    }, { applyLocally: false });

    if (result.committed) console.log('🎮 Game started!');
    return result.committed;
  },

  // ===== Claim Round (Player taps correct symbol) =====
  async claimRound(symbol) {
    const uid = auth.currentUser?.uid;
    if (!uid || !this.roomCode) return false;

    const roomRef = this.roomRef;
    const roomCode = this.roomCode;
    const roomSnapshot = await get(roomRef);
    const roomData = roomSnapshot.val();

    if (roomData?.status !== 'playing' || roomRef !== this.roomRef) return false;

    const game = roomData.game;
    const currentRound = game.currentRound;

    // Check if this round already claimed
    const roundKey = (game.roundKeyPrefix || '') + currentRound;
    const roundRef = ref(rtdb, `rooms/${roomCode}/rounds/${roundKey}`);
    const roundSnapshot = await get(roundRef);
    if (roundSnapshot.exists()) {
      console.log('🎮 Round already claimed');
      return false;
    }

    // Verify the symbol is actually common between player's card and central card
    const centralCard = game.centralCard;
    const playerCard = game.playerCards?.[uid];

    if (!playerCard) return false;

    const commonSymbol = findCommonSymbol(centralCard, playerCard);

    if (commonSymbol !== symbol) {
      console.log('🎮 Wrong symbol!', symbol, 'expected', commonSymbol);
      return false;
    }

    // Try to claim — first write wins via DB rules
    try {
      await set(roundRef, {
        winnerId: uid,
        symbol,
        timestamp: Date.now(),
      });
    } catch {
      // Someone else claimed first
      console.log('🎮 Claim rejected — someone was faster');
      return false;
    }

    // A delayed write from an old match must not mutate the new match.
    const latest = (await get(roomRef)).val();
    if (roomRef !== this.roomRef || latest?.status !== 'playing' ||
        latest.game?.startedAt !== game.startedAt ||
        latest.game?.roundKeyPrefix !== game.roundKeyPrefix ||
        latest.game?.currentRound !== currentRound) return false;

    // Winner takes the central card (score), gets it as their new card
    // A new card from the draw pile becomes the new central card
    const nextDrawIndex = game.nextDrawIndex || 0;
    const nextCentralCard = game.drawPile?.[nextDrawIndex] ?? null;

    const updates = {
      [`game/playerCards/${uid}`]: centralCard,
      ['game/currentRound']: currentRound + 1,
      [`players/${uid}/score`]: (roomData.players[uid]?.score || 0) + 1,
      [`players/${uid}/cardsWon`]: (roomData.players[uid]?.cardsWon || 0) + 1,
    };

    if (nextCentralCard) {
      updates['game/centralCard'] = nextCentralCard;
      updates['game/nextDrawIndex'] = nextDrawIndex + 1;
    }

    // Game ends when draw pile is empty (no new central card)
    if (!nextCentralCard) {
      updates['status'] = 'finished';
    }

    await update(roomRef, updates);

    console.log('🎮 Round claimed by', uid, 'symbol:', symbol);
    return true;
  },

  // ===== Get Current Cards =====
  getCurrentCards(roomData) {
    const uid = auth.currentUser?.uid;
    if (!roomData?.game || !uid) return null;

    const game = roomData.game;
    const centralCard = game.centralCard;
    const playerCard = game.playerCards?.[uid] ?? null;

    if (!centralCard) return null;

    return {
      centralCard,
      playerCard,
      isPlayerDone: playerCard === null,
      currentRound: game.currentRound,
      totalRounds: game.totalRounds,
    };
  },

  // ===== Deck chosen for the next match (Host Only) =====
  async setDeck(emojiSet) {
    if (!this.roomCode || !this.isHost) return;
    await set(ref(rtdb, `rooms/${this.roomCode}/settings/emojiSet`), emojiSet);
  },

  // ===== Tell everyone which debuff I have now (null — none) =====
  async reportDebuff(debuff) {
    const uid = auth.currentUser?.uid;
    if (!uid || !this.roomCode) return;
    await set(ref(rtdb, `rooms/${this.roomCode}/players/${uid}/debuff`), debuff);
  },

  // ===== Report Wrong Tap =====
  async reportWrongTap() {
    const uid = auth.currentUser?.uid;
    if (!uid || !this.roomCode) return;

    const wrongRef = ref(rtdb, `rooms/${this.roomCode}/wrongTaps/${uid}`);
    await set(wrongRef, Date.now());
  },

  // ===== Listen to Room =====
  listenToRoom() {
    if (!this.roomRef) return;

    const unsub = rtdbOnValue(this.roomRef, (snapshot) => {
      const data = snapshot.val();
      if (!data) {
        // Room deleted
        this.cleanup();
        return;
      }

      // Update host status when hostUid changes
      const uid = auth.currentUser?.uid;
      if (uid) {
        this.isHost = data.hostUid === uid;
      }

      // Check for disconnected players
      this.checkDisconnectedPlayers(data);

      if (this.onRoomUpdate) this.onRoomUpdate(applyPicturesOption(data, uid));
    });

    this.listeners.push(unsub);
  },

  // ===== Disconnect Handling =====
  setupDisconnectHandlers(uid) {
    if (!this.roomCode) return;

    const connectedRef = ref(
      rtdb,
      `rooms/${this.roomCode}/players/${uid}/connected`,
    );
    const onDisc = rtdbOnDisconnect(connectedRef);
    onDisc.set(false);
    this.disconnectRefs.push(onDisc);

    // Listen to Firebase connection state — re-set connected:true on reconnect
    const infoConnectedRef = ref(rtdb, '.info/connected');
    const unsub = rtdbOnValue(infoConnectedRef, (snapshot) => {
      if (snapshot.val() === true && this.roomCode) {
        // Re-establish onDisconnect handler and mark as connected
        const freshOnDisc = rtdbOnDisconnect(connectedRef);
        freshOnDisc.set(false);
        set(connectedRef, true);
      }
    });
    this.listeners.push(unsub);
  },

  checkDisconnectedPlayers(roomData) {
    if (!roomData.players) return;

    const uid = auth.currentUser?.uid;

    Object.entries(roomData.players).forEach(([playerUid, playerData]) => {
      if (playerUid === uid) return; // Don't check self

      if (!playerData.connected && !this.disconnectTimers[playerUid]) {
        console.log('🎮 Player disconnected:', playerUid);
        this.disconnectTimers[playerUid] = setTimeout(() => {
          console.log('🎮 Player timed out:', playerUid);
          if (this.onPlayerLeft) this.onPlayerLeft(playerUid);
          delete this.disconnectTimers[playerUid];
        }, DISCONNECT_TIMEOUT_MS);
      } else if (playerData.connected && this.disconnectTimers[playerUid]) {
        // Player reconnected
        console.log('🎮 Player reconnected:', playerUid);
        clearTimeout(this.disconnectTimers[playerUid]);
        delete this.disconnectTimers[playerUid];
      }
    });
  },

  // ===== Leave Room =====
  async leaveRoom() {
    const uid = auth.currentUser?.uid;
    if (!uid || !this.roomCode) return;

    try {
      const snapshot = await get(this.roomRef);
      const data = snapshot.val();
      const isPlaying = data?.status === 'playing';

      if (this.isHost) {
        // Transfer host to next player or delete room if alone
        const remainingUids = Object.keys(data?.players || {}).filter(
          (id) => id !== uid,
        );

        if (remainingUids.length > 0) {
          // Pick next player by joinedAt, those who are here go first
          const sorted = remainingUids.sort(
            (a, b) =>
              !!data.players[b].connected - !!data.players[a].connected ||
              (data.players[a].joinedAt || 0) - (data.players[b].joinedAt || 0),
          );
          const newHostUid = sorted[0];
          console.log('🎮 Transferring host to:', newHostUid);

          await update(this.roomRef, { hostUid: newHostUid });

          if (isPlaying) {
            // During game — keep player data but mark disconnected
            const connectedRef = ref(
              rtdb,
              `rooms/${this.roomCode}/players/${uid}/connected`,
            );
            await set(connectedRef, false);
          } else {
            const playerRef = ref(
              rtdb,
              `rooms/${this.roomCode}/players/${uid}`,
            );
            await remove(playerRef);
          }

          // Auto-finish if only one player remains during an active game
          await this.autoFinishIfAlone();
        } else {
          // No one left — delete the room
          await remove(this.roomRef);
        }
      } else {
        if (isPlaying) {
          // During game — keep player data but mark disconnected
          const connectedRef = ref(
            rtdb,
            `rooms/${this.roomCode}/players/${uid}/connected`,
          );
          await set(connectedRef, false);
        } else {
          const playerRef = ref(rtdb, `rooms/${this.roomCode}/players/${uid}`);
          await remove(playerRef);
        }

        // Auto-finish if only one player remains during an active game
        await this.autoFinishIfAlone();
      }
    } catch (err) {
      console.log('🎮 Error leaving room:', err);
    }

    this.cleanup();
  },

  // Auto-finish game when only one player is left
  async autoFinishIfAlone() {
    if (!this.roomRef) return;
    try {
      const snapshot = await get(this.roomRef);
      const data = snapshot.val();
      if (!data || data.status !== 'playing') return;

      const connectedPlayers = Object.entries(data.players || {}).filter(
        ([, p]) => p.connected,
      );
      if (connectedPlayers.length <= 1) {
        console.log('🎮 Only one connected player left — auto-finishing game');
        await update(this.roomRef, { status: 'finished' });
      }
    } catch {
      /* room may already be deleted */
    }
  },

  // ===== Cleanup =====
  cleanup() {
    this.listeners.forEach((unsub) => unsub());
    this.listeners = [];

    this.disconnectRefs.forEach((ref) => {
      try {
        ref.cancel();
      } catch {
        /* ignore */
      }
    });
    this.disconnectRefs = [];

    Object.values(this.disconnectTimers).forEach(clearTimeout);
    this.disconnectTimers = {};

    this.stopHeartbeat();

    this.roomCode = null;
    this.roomRef = null;
    this.isHost = false;
    this.onRoomUpdate = null;
    this.onGameUpdate = null;
    this.onRoundResult = null;
    this.onPlayerLeft = null;
  },

  // ===== Get Room Status =====
  async getRoomData() {
    if (!this.roomRef) return null;
    const snapshot = await get(this.roomRef);
    return applyPicturesOption(snapshot.val(), auth.currentUser?.uid);
  },

  // ===== Rejoin Room After Page Reload =====
  async rejoinRoom(roomCode) {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Not authenticated');

    roomCode = normalizeRoomCode(roomCode);
    if (!roomCode) throw new Error('ROOM_NOT_FOUND');
    const roomRef = ref(rtdb, `rooms/${roomCode}`);
    const snapshot = await get(roomRef);

    if (!snapshot.exists()) throw new Error('ROOM_NOT_FOUND');

    const roomData = snapshot.val();

    // Only rejoin if game is still active and player is in the room
    if (!roomData.players?.[uid]) throw new Error('NOT_IN_ROOM');
    if (!['playing', 'waiting', 'finished'].includes(roomData.status)) {
      throw new Error('GAME_NOT_ACTIVE');
    }

    this.roomCode = roomCode;
    this.roomRef = roomRef;
    this.isHost = roomData.hostUid === uid;

    // Re-mark as connected
    const connectedRef = ref(
      rtdb,
      `rooms/${roomCode}/players/${uid}/connected`,
    );
    await set(connectedRef, true);

    this.setupDisconnectHandlers(uid);
    this.listenToRoom();
    this.startHeartbeat();

    console.log('🎮 Rejoined room:', roomCode, 'status:', roomData.status);
    return applyPicturesOption(roomData, uid);
  },
};

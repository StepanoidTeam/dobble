import test from 'node:test';
import assert from 'node:assert/strict';
import { claimRoomCode, normalizeRoomCode, roomCodeCandidates } from '../helpers/room-codes.js';

test('each locale offers 32 unique words before the bounded legacy fallback', () => {
  for (const lang of ['en', 'ru', 'uk']) {
    const candidates = [...roomCodeCandidates(lang, () => 0)];
    const words = candidates.slice(0, 32);
    assert.equal(candidates.length, 40);
    assert.equal(new Set(words).size, 32);
    assert.ok(words.every(word => normalizeRoomCode(word) === word));
    assert.ok(words.every(word => lang === 'en' ? /^[A-Z]+$/.test(word) : /^[А-ЯЁІЇЄҐ]+$/u.test(word)));
    assert.ok(candidates.slice(32).every(code => /^[A-Z2-9]{5}$/.test(code)));
  }
  assert.equal([...roomCodeCandidates('unsupported', () => 0)][0], 'APPLE');
});

test('Russian and Ukrainian use the same short word pool', () => {
  const ru = [...roomCodeCandidates('ru', () => 0)].slice(0, 32);
  const uk = [...roomCodeCandidates('uk', () => 0)].slice(0, 32);
  assert.deepEqual(ru, uk);
  assert.ok(ru.every(word => /^[А-Я]{3,5}$/u.test(word)));
  assert.ok(ru.includes('МАК') && ru.includes('СОН'));
});

test('join normalization is locale independent and preserves old codes', () => {
  for (const [input, expected] of [
    ['  bird ', 'BIRD'],
    [' лис ', 'ЛИС'],
    ['лІс', 'ЛІС'],
    ['свіи\u0306', 'СВІЙ'],
    ['a2b3c', 'A2B3C'],
  ]) assert.equal(normalizeRoomCode(input), expected);
  for (const input of ['', null, 'A', 'a.b', 'a/b', 'ab#cd', 'ab$cd', 'ab[cd]', 'too long to be a room code']) {
    assert.equal(normalizeRoomCode(input), null);
  }
});

test('concurrent claims never allocate the same active room and do not overwrite others', async () => {
  const rooms = new Map([['APPLE', 'existing']]);
  const reserve = host => async code => {
    await Promise.resolve();
    if (rooms.has(code)) return false;
    rooms.set(code, host);
    return true;
  };
  const codes = await Promise.all([
    claimRoomCode('en', reserve('first'), () => 0),
    claimRoomCode('en', reserve('second'), () => 0),
  ]);
  assert.deepEqual(codes.sort(), ['BIRD', 'CLOUD']);
  assert.equal(rooms.get('APPLE'), 'existing');
});

test('Russian and Ukrainian hosts safely claim from the same pool', async () => {
  const rooms = new Set();
  const reserve = async code => {
    await Promise.resolve();
    if (rooms.has(code)) return false;
    rooms.add(code);
    return true;
  };
  const [ru, uk] = await Promise.all([
    claimRoomCode('ru', reserve, () => 0),
    claimRoomCode('uk', reserve, () => 0),
  ]);
  assert.notEqual(ru, uk);
  assert.equal(rooms.size, 2);
});

test('fully occupied word pool does not cause recursion or steal a key', async () => {
  assert.equal(await claimRoomCode('en', async code => code === 'AAAAA', () => 0), 'AAAAA');
  let attempts = 0;
  await assert.rejects(claimRoomCode('en', async () => { attempts++; return false; }, () => 0),
    /ROOM_CODE_UNAVAILABLE/);
  assert.equal(attempts, 40);
});

// Exercise the multiplayer entry points against an in-memory RTDB double.
// No live Firebase calls; the double models the create-only atomic claim.
test('create, join and rejoin use the exact normalized code, including a collision', async (t) => {
  const { registerHooks } = await import('node:module');
  const rooms = { 'БАНАН': { hostUid: 'other', status: 'waiting' } };
  const dbMock = {
    rooms,
    auth: { currentUser: { uid: 'host' } },
    // Make the key initially look free before a competitor claims it.
    injectRace: true,
  };
  globalThis.__roomTest = dbMock;
  const mock = {
    './firebase/firebase.js': 'export const auth = globalThis.__roomTest.auth;',
    './profile.js': 'export const Profile = {displayName:"Player", avatar:null};',
    './firebase/firebase-rtdb.js': `
      const mock = globalThis.__roomTest;
      export const rtdb = {};
      export const ref = (_, path) => path;
      const value = path => path.split('/').reduce((obj, key) => obj?.[key], mock);
      export async function get(path) {
        if (path === 'rooms/БУК' && mock.injectRace) {
          mock.injectRace = false;
          mock.rooms['БУК'] = { hostUid:'racer', status:'waiting' };
          return {exists: () => false, val: () => null};
        }
        const obj = value(path);
        return {exists: () => obj != null, val: () => obj};
      }
      export async function runTransaction(path, fn) {
        if (path === 'rooms/БУК') {
          throw new Error('permission_denied');
        }
        const current = value(path) ?? null;
        const next = fn(current);
        if (next === undefined) return {committed:false};
        await set(path, next);
        return {committed:true};
      }
      export async function set(path, obj) {
        const keys = path.split('/');
        const parent = keys.slice(0,-1).reduce((o,k) => o[k] ??= {}, mock);
        parent[keys.at(-1)] = obj;
      }
      export async function update(path, changes) {
        for (const [key, val] of Object.entries(changes)) await set(path + '/' + key, val);
      }
      export const rtdbOnValue = () => {};
      export const rtdbOnDisconnect = () => {};
      export async function remove(path) {
        const keys = path.split('/');
        const parent = keys.slice(0,-1).reduce((o,k) => o?.[k], mock);
        if (parent) delete parent[keys.at(-1)];
      }
      export const push = () => {};
      export const query = () => {};
      export const orderByChild = () => {};
      export const equalTo = () => {};
    `,
  };
  const hooks = registerHooks({
    resolve(specifier, context, next) {
      if (context.parentURL?.endsWith('/multiplayer.js') && specifier in mock) {
        return { url: 'data:text/javascript,' + encodeURIComponent(mock[specifier]), shortCircuit: true };
      }
      return next(specifier, context);
    },
  });
  const oldRandom = Math.random;
  try {
    Math.random = () => 0;
    const { Multiplayer } = await import('../multiplayer.js');
    Multiplayer.setupDisconnectHandlers = () => {};
    Multiplayer.listenToRoom = () => {};
    Multiplayer.startHeartbeat = () => {};
    const code = await Multiplayer.createRoom({ lang:'uk', maxPlayers:3, abilitiesEnabled:false });
    assert.equal(code, 'ГРУША');
    assert.equal(rooms['БАНАН'].hostUid, 'other');
    assert.equal(rooms['БУК'].hostUid, 'racer');
    assert.equal(rooms[code].hostUid, 'host');
    assert.equal(rooms[code].settings.abilitiesEnabled,false);
    // A picture gets only into a closed room
    const { Profile } = await import('data:text/javascript,' + encodeURIComponent(mock['./profile.js']));
    Profile.avatarImage = 'picture';
    const openCode = await Multiplayer.createRoom({ lang:'uk', maxPlayers:3, autoMatchmaking:true });
    assert.equal(rooms[openCode].players.host.avatarImage, null);
    dbMock.auth.currentUser.uid = 'guest';
    await Multiplayer.joinRoom(openCode);
    assert.equal(rooms[openCode].players.guest.avatarImage, null);
    assert.equal(await Multiplayer.joinRoom(' груша '), code);
    assert.equal(rooms[code].players.guest.avatarImage, 'picture');
    assert.equal(Multiplayer.roomCode, code);
    assert.equal(rooms[code].players.guest.displayName, 'Player');
    await Multiplayer.rejoinRoom('груша');
    assert.equal(Multiplayer.roomCode, code);
    await assert.rejects(Multiplayer.joinRoom('bad/path'), /ROOM_NOT_FOUND/);

    await t.test('finish, reset, change deck and play a second match in the same room', async () => {
      const { findCommonSymbol } = await import('../helpers/deck.js');
      const firstSymbols = Array.from({length: 57}, (_, i) => 'first-' + i);
      const nextSymbols = Array.from({length: 57}, (_, i) => 'next-' + i);
      const room = () => rooms[code];
      const selectUser = async uid => {
        dbMock.auth.currentUser.uid = uid;
        await Multiplayer.rejoinRoom(code);
      };
      await selectUser('host');
      assert.equal(await Multiplayer.startGame(firstSymbols, 3, 'classicSet'), false, 'original room waits until full');
      room().maxPlayers = 2;
      assert.equal(await Multiplayer.startGame(firstSymbols, 3, 'classicSet'), true);
      assert.equal(room().settings.abilitiesEnabled,false);
      assert.equal(await Multiplayer.returnToLobby(), false, 'cannot reset a running match');

      // Complete first match using the existing claimRound entry point.
      function matchSymbol(uid) {
        return findCommonSymbol(room().game.centralCard, room().game.playerCards[uid]);
      }
      let rounds = 0;
      while (room().status === 'playing' && rounds < 20) {
        const uid = rounds % 2 === 0 ? 'host' : 'guest';
        await selectUser(uid);
        assert.equal(await Multiplayer.claimRound(matchSymbol(uid)), true);
        rounds++;
      }
      assert.equal(room().status, 'finished');
      assert.ok(rounds > 0);
      assert.equal(room().players.host.cardsWon + room().players.guest.cardsWon, rounds);
      const finished = room();
      finished.wrongTaps = { guest: 123 };
      finished.abilities = { host: { old: { type: 'tornado' } } };
      finished.players.offline = { ...finished.players.guest, connected: false };

      await selectUser('guest');
      assert.equal(await Multiplayer.returnToLobby(), false, 'only host can request rematch');
      assert.equal(room().status, 'finished');
      await selectUser('host');
      assert.equal(await Multiplayer.returnToLobby(), true);
      assert.equal(Multiplayer.roomCode, code);
      assert.equal(room().status, 'waiting');
      assert.equal(room().rematch, true);
      assert.equal(room().players.offline, undefined);
      assert.equal(room().players.host.cardsWon, 0);
      assert.equal(room().players.guest.score, 0);
      assert.equal(room().game, null);
      assert.equal(room().rounds, null);
      assert.equal(room().wrongTaps, null);
      assert.equal(room().abilities, null);
      assert.equal(room().settings.symbolsPerCard, 3);
      assert.equal(room().settings.abilitiesEnabled,false);

      await selectUser('guest');
      assert.equal(await Multiplayer.startGame(nextSymbols, 5, 'plantsSet'), false);
      await selectUser('host');
      room().maxPlayers = 4;
      assert.equal(await Multiplayer.startGame(nextSymbols, 5, 'plantsSet', true), true, 'rematch can start with two connected players');
      assert.equal(room().settings.emojiSet, 'plantsSet');
      assert.equal(room().settings.abilitiesEnabled,true);
      assert.equal(room().settings.symbolsPerCard, 5);
      assert.equal(room().game.currentRound, 0);
      for (const card of [room().game.centralCard, ...Object.values(room().game.playerCards)]) {
        assert.equal(card.length, 5);
        assert.ok(card.every(symbol => symbol.startsWith('next-')));
      }
      await selectUser('guest');
      assert.equal(await Multiplayer.claimRound(matchSymbol('guest')), true, 'round 0 can be claimed again');
      assert.equal(room().players.guest.cardsWon, 1);
      assert.equal(room().players.host.cardsWon, 0);
      assert.equal(Multiplayer.roomCode, code);
    });

    rooms['ВЕСНА'] = { hostUid:'old', status:'waiting', maxPlayers:3, players:{} };
    assert.equal(await Multiplayer.joinRoom('весна'), 'ВЕСНА');

    rooms.A2B3C = { hostUid:'legacy', status:'waiting', maxPlayers:3, players:{} };
    assert.equal(await Multiplayer.joinRoom('a2b3c'), 'A2B3C');
  } finally {
    Math.random = oldRandom;
    hooks.deregister();
    delete globalThis.__roomTest;
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { rankPlayers } from '../helpers/mp-rankings.js';
import { escapeHtml, toSafeNumber } from '../helpers/safe-html.js';
import { getValidOrders } from '../helpers/dobble-math.js';

// Exercise the actual Game methods against tiny DOM and room doubles;
// no real Firebase data or browser session is touched.
const source = fs.readFileSync(new URL('../game.js', import.meta.url), 'utf8')
  .replace(/^import[\s\S]*?;\s*$/gm, '')
  .replace('const Game = {', 'globalThis.Game = {');

function element() {
  return {
    hidden: true, disabled: false, textContent: '', value: '', children: [],
    classList: {
      added: [],
      add(...x) { this.added.push(...x); },
      toggle(name, on) { this.added = this.added.filter(x => x !== name); if (on) this.added.push(name); },
    },
    appendChild(x) { this.children.push(x); },
    replaceChildren(...x) { this.children = x; },
    set innerHTML(s) { this.html = s; if (!s) this.children = []; },
    get innerHTML() { return this.html || ''; },
  };
}
function client(uid, multiplayer, dispatch) {
  const ctx = {
    console, setTimeout, clearTimeout, rankPlayers, getValidOrders,
    t: x => x, renderAvatarHtml: ()=>'', escapeHtml, toSafeNumber,
    DEFAULT_TIME_PER_CARD_MS: 10000, DEFAULT_ICON_ROTATION_DEGREES: 10,
    EMOJI_SETS: ['classicSet','plantsSet'].map(key => ({ key, symbols: Array.from({length:57},(_,i)=>key+i) })),
    Random: { shuffle: x => x },
    Guard: class {}, AbilityPlayback: class {},
    auth: { currentUser: { uid } }, Multiplayer: multiplayer,
    localStorage: { setItem() {} },
    Friends: { recordMatch() {} },
    FriendsUI: { setLobby() {}, showOnResults() {} },
    document: { createElement: element, addEventListener() {}, querySelector: () => null },
  };
  for (const key of [
    '$screenLobby','$screenMpResults','$screenGame','$rematchSettings','$rematchDeck','$rematchSymbols','$rematchSymbolsValue','$rematchAbilities','$lobbyAbilityMode',
    '$timerBar','$mpPlayersPanel','$mpCurrentPlayer','$supportPanel','$abilitiesPanel',
    '$lobbyLetsPlay','$lobbyRoomCode','$inputRoomCode','$lobbyStatus','$btnRematchStart',
    '$countdownOverlay','$btnMpReplay','$mpReplayWaiting','$mpResultsTitle','$mpResultsList',
  ]) ctx[key]=element();
  vm.createContext(ctx);
  vm.runInContext(source, ctx);
  const game=ctx.Game;
  game.showScreen=screen=>{
    for(const key of ['$screenLobby','$screenMpResults','$screenGame'])ctx[key].hidden=ctx[key]!==screen;
  };
  game.mpStopGameEffects=()=>{game.mpSession++;};
  game._mpBuildLobbyList=()=>{};
  game.preloaded=[];
  game.preloadDeck=key=>{game.preloaded.push(key);};
  game.mpStartPlaying=data=>{game.started=data;game.showScreen(ctx.$screenGame);};
  return {ctx,game};
}

test('host and guest see tied results, return to same lobby, choose deck and start', async () => {
  const players={host:{displayName:'Host',cardsWon:5,connected:true},guest:{displayName:'Guest',cardsWon:5,connected:true}};
  const finished={status:'finished',hostUid:'host',players,maxPlayers:2,settings:{emojiSet:'classicSet',symbolsPerCard:8}};
  const hostMp={isHost:true,roomCode:'МАК'}, guestMp={isHost:false,roomCode:'МАК'};
  let host,guest;
  function dispatch(data){hostMp.onRoomUpdate(data);guestMp.onRoomUpdate(data);}
  hostMp.returnToLobby=async()=>{dispatch({...finished,status:'waiting',rematch:true});return true;};
  hostMp.startGame=async(symbols,count,key,abilitiesEnabled)=>{dispatch({...finished,status:'playing',rematch:true,settings:{emojiSet:key,symbolsPerCard:count,abilitiesEnabled}});return true;};
  host=client('host',hostMp);guest=client('guest',guestMp);
  host.game.mpOpenSavedResults(finished);guest.game.mpOpenSavedResults(finished);
  for (const a of [host,guest]) {
    assert.equal(a.ctx.$screenMpResults.hidden,false);
    assert.equal(a.ctx.$mpResultsList.children.length,2);
    assert.ok(a.ctx.$mpResultsList.children.every(row=>row.classList.added.includes('mp-result-row--winner') && row.innerHTML.includes('data-place="1">1</span>')));
  }
  assert.equal(host.ctx.$btnMpReplay.hidden,false);
  assert.equal(guest.ctx.$btnMpReplay.hidden,false,'everyone can ask for one more match');
  guestMp.requestRematch=async()=>dispatch({...finished,players:{...players,guest:{...players.guest,wantsRematch:true}}});
  await guest.game.mpPlayAgain();
  assert.equal(guest.ctx.$btnMpReplay.hidden,true);
  assert.equal(guest.ctx.$mpReplayWaiting.textContent,'mp.waitingHost');
  assert.equal(host.ctx.$mpReplayWaiting.textContent,'mp.wantRematch Guest');
  assert.ok(host.ctx.$mpResultsList.children[1].classList.added.includes('mp-result-row--ready'));
  await host.game.mpPlayAgain();
  assert.equal(host.ctx.$screenLobby.hidden,false);
  assert.equal(guest.ctx.$screenLobby.hidden,false);
  assert.equal(host.ctx.$lobbyRoomCode.textContent,'МАК');
  assert.equal(guest.ctx.$lobbyRoomCode.textContent,'МАК');
  assert.equal(host.ctx.$rematchSettings.hidden,false);
  assert.equal(guest.ctx.$rematchSettings.hidden,true);
  assert.equal(host.ctx.$btnRematchStart.disabled,false);
  host.game._mpRematchDraft.emojiSet='plantsSet';
  host.game._mpRematchDraft.symbolsPerCard=5;
  host.game._mpRematchDraft.abilitiesEnabled=false;
  host.game.mpPopulateRematchSettings();
  assert.equal(host.ctx.$rematchAbilities.checked,false);
  assert.equal(host.ctx.$rematchSymbolsValue.textContent,5);
  await host.game.mpStartGame(host.game._mpRematchDraft);
  assert.equal(host.game.started.settings.emojiSet,'plantsSet');
  assert.equal(guest.game.started.settings.symbolsPerCard,5);
  assert.equal(host.game.started.settings.abilitiesEnabled,false);
  assert.equal(guest.game.started.settings.abilitiesEnabled,false);
  assert.equal(guest.ctx.$screenGame.hidden,false);
});

test('disabled abilities hide both panels and reject selection, send, receive and listen', async () => {
  const {ctx,game}=client('host',{isHost:true,roomCode:'МАК'});
  game.isPlaying=true;
  game.mpSetRoomAbilityMode({settings:{abilitiesEnabled:false}});
  game.mpToggleHud(true);
  assert.equal(ctx.$supportPanel.hidden,true);
  assert.equal(ctx.$abilitiesPanel.hidden,true);
  assert.equal(ctx.$mpPlayersPanel.hidden,false);
  assert.equal(game.mpCanUseAbilities(),false);
  game.getAbilityBtn=()=>{ throw Error('selection must not access ability buttons'); };
  game.abilityToggleSelect('tornado');
  game.abilitySelected='shield';
  await game.abilityUseOnPlayer('host');
  // No network or effects stubs are installed; any accidental access fails.
  await game.mpSendAbility('guest','tornado');
  game.mpListenAbilities();
  for (const type of ['shield','mirror','hint','tornado','acid']) {
    await game.mpReceiveAbility({from:'guest',type});
  }
  game.mpSetRoomAbilityMode({settings:{}});
  game.mpToggleHud(true);
  assert.equal(game.mpCanUseAbilities(),true);
  assert.equal(ctx.$supportPanel.hidden,false);
  assert.equal(ctx.$abilitiesPanel.hidden,false);
  game.mpToggleHud(false);
  assert.equal(ctx.$supportPanel.hidden,true);
  assert.equal(ctx.$abilitiesPanel.hidden,true);
});

test('guests are told when the host has left', async () => {
  const players={host:{displayName:'Host',cardsWon:5,connected:true},guest:{displayName:'Guest',cardsWon:3,connected:true}};
  const finished={status:'finished',hostUid:'host',players,maxPlayers:2,settings:{}};
  const mp={isHost:false,roomCode:'МАК'};
  const {ctx,game}=client('guest',mp);
  game.mpOpenSavedResults(finished);
  assert.equal(ctx.$btnMpReplay.hidden,false);
  mp.onRoomUpdate({...finished,players:{...players,host:{...players.host,connected:false}}});
  assert.equal(ctx.$btnMpReplay.hidden,true);
  assert.equal(ctx.$mpReplayWaiting.textContent,'mp.hostGone');
  // The host has gone to the menu and the room is mine now
  mp.isHost=true;
  mp.onRoomUpdate({...finished,hostUid:'guest',players:{guest:players.guest}});
  assert.equal(ctx.$btnMpReplay.hidden,false);
  assert.equal(ctx.$mpReplayWaiting.hidden,true);
});

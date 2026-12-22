import './components/card.js';
import './components/button-ability.js';
import { AbilityPlayback, IMMUNITY_MS, renderAbilityNotice } from './abilities/playback.js';
import { ABILITIES } from './abilities/index.js';
import { Guard, SUPPORT, showGuardPop, showHint } from './abilities/support.js';
import { initI18n, t } from './helpers/i18n.js';
import { flyCardDown } from './helpers/card-animations.js';
import { buildDeck, findCommonSymbol } from './helpers/deck.js';
import { Random } from './helpers/seeded-random.js';
import { EMOJIS_CLASSIC } from './emojis/emojis-classic.js';

const LEFT_EFFECTS_COUNT = 4; // below the buffs, the rest go to the right

const CARD_OPTIONS = { emojiSetKey: 'classicSet' };

const { deck } = buildDeck(EMOJIS_CLASSIC, 8);
const guard = new Guard((key) => {
  for (const $btn of $labSupport.children) setSelected($btn, $btn.key === key);
  if (key) $hand.dataset.guard = SUPPORT[key].ICON;
  else delete $hand.dataset.guard;
});
const NEXT_ROUND_DELAY_MS = 350; // the tapped symbol shows its reaction

let match;
let topCard;
let bottomCard;
let session = 0; // stops a card flight when the cards are dealt again
let isTurnOver = false;
let frame;
// Use the top card as the attacker in the local reflection preview.
const reflected = new AbilityPlayback(() => $deck.$circle, (current, immune) => {
  $deck.classList.toggle('reflected', !!current);
  $reset.hidden = !(current || immune || effects.current || effects.immune);
});
const effects = new AbilityPlayback(() => $hand.$circle, showEffect);

// The same highlight as for a chosen ability in a match
function setSelected($btn, isSelected) {
  if (isSelected) $btn.select();
  else $btn.deselect();
  $btn.setAttribute('aria-pressed', String(isSelected));
}

function showQueue() {
  const count = effects.queue.length;
  $queued.hidden = count === 0;
  $queued.textContent = '+' + count;
  $queued.setAttribute('aria-label', t('test.queued') + ' ' + count);
}

function showEffect(current, immune) {
  cancelAnimationFrame(frame);
  $title.hidden = !!current || !!immune;
  $reset.hidden = !current && !immune && !reflected.current && !reflected.immune;
  $time.textContent = '';
  renderAbilityNotice($notice, current, immune);
  showQueue();
  for (const $btn of [...$effectsLeft.children, ...$effectsRight.children]) {
    $btn.setAttribute('aria-disabled', String(!!immune));
    setSelected($btn, $btn.key === current?.ability.KEY);
  }
  if (!current && !immune) return;

  const end = performance.now() + (immune ? IMMUNITY_MS : current.ability.DURATION_MS);
  function tick() {
    const remaining = Math.max(0, end - performance.now());
    $time.textContent = t('timer.seconds', { value: (remaining / 1000).toFixed(1) });
    if (remaining) frame = requestAnimationFrame(tick);
  }
  tick();
}

function checkSymbol(symbol, $el) {
  if (effects.locksInput || isTurnOver) return;
  $el.classList.remove('correct', 'wrong');
  $el.classList.add(match === symbol ? 'correct' : 'wrong');
  $el.addEventListener('animationend', () => {
    $el.classList.remove('correct', 'wrong');
  }, { once: true });
  if (match === symbol) nextRound();
}

// As in a match: the top card flies to the hand and the debuff stays behind
async function nextRound() {
  isTurnOver = true;
  const current = session;
  await new Promise((resolve) => setTimeout(resolve, NEXT_ROUND_DELAY_MS));
  if (current !== session) return;

  effects.endCurrent();
  reflected.endCurrent();
  removeHint?.();
  const flight = flyCardDown($deck, $hand);
  await flight.finished;
  if (current === session) {
    // Move the symbols themselves, so nothing blinks
    $hand.$circle.replaceChildren(...$deck.$circle.childNodes);
    bottomCard = topCard;
    topCard = Random.sample(deck.filter((card) => card !== bottomCard));
    match = findCommonSymbol(topCard, bottomCard);
    $deck.setEmojis(topCard, true, checkSymbol, CARD_OPTIONS);
    $deck.playAnimation('card-enter');
    isTurnOver = false;
  }
  $deck.classList.remove('card-flying');
  flight.cancel();
}

let removeHint;
let hintTimer;
function reset() {
  effects.reset();
  reflected.reset();
  guard.set(null);
  clearTimeout(hintTimer);
  removeHint?.();
}

function deal() {
  reset();
  session++;
  isTurnOver = false;
  [topCard, bottomCard] = Random.shuffle(deck);
  match = findCommonSymbol(topCard, bottomCard);
  $deck.setEmojis(topCard, true, checkSymbol, CARD_OPTIONS);
  $hand.setEmojis(bottomCard, true, checkSymbol, CARD_OPTIONS);
  $deck.playAnimation('card-enter');
  $hand.playAnimation('card-enter');
}

function renderEffectButtons() {
  Object.entries(ABILITIES).forEach(([key, { ICON }], i) => {
    const label = t(`ability.${key}`);
    const $btn = document.createElement('button-ability');
    $btn.setAbility({ key, icon: ICON, label });
    $btn.title = label;
    (i < LEFT_EFFECTS_COUNT ? $effectsLeft : $effectsRight).append($btn);
  });
}

await initI18n();
renderEffectButtons();
$lab.addEventListener('click', (event) => {
  const key = event.target.closest('button-ability')?.key;
  if (!ABILITIES[key] || effects.immune) return;
  const defense = guard.intercept();
  if (defense) showGuardPop($hand, defense);
  // The attacker sees the guard too
  if (defense) showGuardPop($deck, defense);
  if (defense === 'mirror') {
    reflected.enqueue(key, { name: t('test.me'), avatar: '🪞' });
    return;
  }
  if (defense) return;
  effects.enqueue(key, { name: t('test.me'), avatar: '🐼' });
  showQueue();
});
$labSupport.addEventListener('click', (event) => {
  const key = event.target.closest('button-ability')?.key;
  if (SUPPORT[key]?.guard) {
    guard.set(guard.key === key ? null : key);
  }
  if (key === 'hint') {
    clearTimeout(hintTimer);
    removeHint?.();
    removeHint = showHint($deck, $hand);
    hintTimer = setTimeout(removeHint, 2200);
  }
});
$reset.addEventListener('click', reset);
$deal.addEventListener('click', deal);
deal();

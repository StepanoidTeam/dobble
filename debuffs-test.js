import './components/card.js';
import { AbilityPlayback, IMMUNITY_MS, renderAbilityNotice } from './abilities/playback.js';
import { LAB_ABILITIES } from './abilities/lab/index.js';
import { Guard, SUPPORT, showGuardPop, showHint } from './abilities/support.js';
import { initI18n, t } from './helpers/i18n.js';
import { buildDeck, findCommonSymbol } from './helpers/deck.js';
import { renderEmojiHtml } from './helpers/ui-utils.js';
import { Random } from './helpers/seeded-random.js';
import { EMOJIS_CLASSIC } from './emojis/emojis-classic.js';

const LEFT_EFFECTS_COUNT = 4; // below the buffs, the rest go to the right

const { deck } = buildDeck(EMOJIS_CLASSIC, 8);
const guard = new Guard((key) => {
  for (const $btn of $labSupport.children) {
    $btn.setAttribute('aria-pressed', String($btn.dataset.support === key));
  }
  if (key) $hand.dataset.guard = SUPPORT[key].ICON;
  else delete $hand.dataset.guard;
});
let match;
let frame;
// Use the top card as the attacker in the local reflection preview.
const reflected = new AbilityPlayback(() => $deck.$circle, (current, immune) => {
  $deck.classList.toggle('reflected', !!current);
  $reset.hidden = !(current || immune || effects.current || effects.immune);
}, LAB_ABILITIES);
const effects = new AbilityPlayback(() => $hand.$circle, showEffect, LAB_ABILITIES);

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
  for (const $btn of $lab.querySelectorAll('[data-effect]')) {
    $btn.disabled = !!immune;
    $btn.classList.toggle('active', $btn.dataset.effect === current?.ability.KEY);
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
  if (effects.locksInput) return;
  $el.classList.remove('correct', 'wrong');
  $el.classList.add(match === symbol ? 'correct' : 'wrong');
  $el.addEventListener('animationend', () => {
    $el.classList.remove('correct', 'wrong');
  }, { once: true });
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
  const [top, bottom] = Random.shuffle(deck);
  match = findCommonSymbol(top, bottom);
  const options = { emojiSetKey: 'classicSet' };
  $deck.setEmojis(top, true, checkSymbol, options);
  $hand.setEmojis(bottom, true, checkSymbol, options);
  $deck.playAnimation('card-enter');
  $hand.playAnimation('card-enter');
}

function renderEffectButtons() {
  Object.entries(LAB_ABILITIES).forEach(([key, { ICON }], i) => {
    const $btn = document.createElement('button');
    $btn.dataset.effect = key;
    $btn.setAttribute('aria-label', t(`ability.${key}`));
    $btn.title = t(`ability.${key}`);
    $btn.innerHTML = renderEmojiHtml(ICON, 'classicSet');
    (i < LEFT_EFFECTS_COUNT ? $effectsLeft : $effectsRight).append($btn);
  });
}

await initI18n();
renderEffectButtons();
$lab.addEventListener('click', (event) => {
  const $btn = event.target.closest('[data-effect]');
  if (!$btn) return;
  const defense = guard.intercept();
  if (defense) showGuardPop($hand, defense);
  if (defense === 'mirror') {
    // The attacker sees the mirror too
    showGuardPop($deck, defense);
    reflected.enqueue($btn.dataset.effect, { name: t('test.me'), avatar: '🪞' });
    return;
  }
  if (defense) return;
  effects.enqueue($btn.dataset.effect, { name: t('test.me'), avatar: '🐼' });
  showQueue();
});
$labSupport.addEventListener('click', (event) => {
  const key = event.target.closest('[data-support]')?.dataset.support;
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

// ===== Items =====
// The page with everything the player has: coins, keys, debuffs of the
// collection and bonuses of this run.

import { ABILITIES } from '../abilities/index.js';
import { AudioManager } from '../audio-manager.js';
import { t } from '../helpers/i18n.js';
import { renderEmojiHtml } from '../helpers/ui-utils.js';
import { BONUSES, BONUS_NUMBERS, getHandSize } from './bonuses.js';
import { BOSSES } from './journey.js';

const icon = (emoji) => renderEmojiHtml(emoji, 'classicSet', 'items-icon');

// run.trophies: debuffs won in this run, run.hand: those taken to the duel.
// Resolves with 'restart' if the player wants a new game, canRestart: false
// takes this button away.
export function showItems({ progress, run, onHandChange, canRestart = true }) {
  const $page = document.createElement('div');
  $page.className = 'items-page';
  $page.setAttribute('role', 'dialog');
  $page.setAttribute('aria-modal', 'true');
  $page.setAttribute('aria-label', t('items.title'));
  document.body.append($page);
  let about = null; // the debuff that was tapped last
  let isRefused = false; // no place for it

  const getLimit = () => getHandSize(run.bonuses);

  // A tap takes the debuff to the duel or leaves it in the bag
  function renderDebuff({ attack }) {
    const isTaken = run.hand.includes(attack);
    return `
      <button class="items-slot" data-key="${attack}" aria-pressed="${isTaken}">
        ${icon(ABILITIES[attack].ICON)}
        <b>${t(`ability.${attack}`)}</b>
      </button>`;
  }

  function renderAbout() {
    if (!run.trophies.length) return `<p>${t('items.noDebuffs')}</p>`;
    if (isRefused) return `<p class="items-refused"><b>${t('items.full', { count: getLimit() })}</b></p>`;
    if (!about) return `<p>${t('items.hint', { count: getLimit() })}</p>`;
    return `<p><b>${t(`ability.${about}`)}.</b> ${t(`items.about.${about}`)}</p>`;
  }

  function toggle(key) {
    const index = run.hand.indexOf(key);
    about = key;
    isRefused = index < 0 && run.hand.length >= getLimit();
    if (isRefused) {
      AudioManager.play('wrong');
    } else {
      if (index < 0) run.hand.push(key);
      else run.hand.splice(index, 1);
      onHandChange();
    }
    render();
    if (!isRefused) return;
    for (const $el of [$page.querySelector(`[data-key="${key}"]`), $page.querySelector('.items-count')]) {
      $el.animate(
        [0, -7, 7, -5, 5, 0].map((x) => ({ translate: `${x}px 0` })),
        { duration: 350, easing: 'ease-out' },
      );
    }
  }

  function render() {
    const bonuses = Object.entries(run.bonuses).filter(([, count]) => count);
    const scroll = $page.scrollTop;
    const isFull = run.hand.length >= getLimit();
    const trophies = BOSSES.filter(({ attack }) => run.trophies.includes(attack));
    $page.innerHTML = `
      <h2>${t('items.title')}</h2>
      <div class="campaign-rewards">
        <span>${renderEmojiHtml('🪙', 'classicSet')}${progress.coins}</span>
        <span>${renderEmojiHtml('🔑', 'classicSet')}${run.keys}</span>
        <span>${renderEmojiHtml('❤️', 'classicSet')}${run.lives}</span>
      </div>
      <h3>${t('items.debuffs')} <span class="items-count ${isFull ? 'is-full' : ''}">${run.hand.length} / ${getLimit()}</span></h3>
      <div class="items-grid ${isFull ? 'is-full' : ''}">${trophies.map(renderDebuff).join('')}</div>
      <div class="items-about" aria-live="polite">${renderAbout()}</div>
      <h3>${t('items.bonuses')}</h3>
      <div class="items-bonuses">${
        bonuses
          .map(
            ([key, count]) => `
              <div>${icon(BONUSES[key].icon)}<span><b>${t(`run.bonus.${key}`)}${count > 1 ? ` ×${count}` : ''}</b>${t(`run.bonusText.${key}`, BONUS_NUMBERS[key])}</span></div>`,
          )
          .join('') || `<p>${t('items.noBonuses')}</p>`
      }</div>
      <div class="items-actions">
        ${canRestart ? `<button class="btn-secondary" data-action="restart">${t('map.newGame')}</button>` : ''}
        <button class="btn-primary" data-action="close">${t('btn.done')}</button>
      </div>`;
    $page.scrollTop = scroll;
  }
  render();

  return new Promise((resolve) => {
    $page.addEventListener('click', (event) => {
      const $slot = event.target.closest('[data-key]');
      const action = event.target.closest('[data-action]')?.dataset.action;
      if ($slot) {
        toggle($slot.dataset.key);
      } else if (action) {
        $page.remove();
        resolve(action);
      }
    });
  });
}

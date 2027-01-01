// ===== Items =====
// The page with everything the player has: coins, keys, debuffs of the
// collection and bonuses of this run.

import { ABILITIES } from '../abilities/index.js';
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
  let selected = null;

  function getState(key) {
    if (run.hand.includes(key)) return 'hand';
    if (run.trophies.includes(key)) return 'bag';
    return progress.has(key) ? 'open' : 'locked';
  }

  function renderDebuff({ id, attack }) {
    const state = getState(attack);
    const label = state === 'locked' ? '???' : t(`ability.${attack}`);
    return `
      <button class="items-slot" data-key="${attack}" data-boss="${id}" data-state="${state}"
        aria-pressed="${selected === attack}" aria-label="${label}">
        ${icon(ABILITIES[attack].ICON)}
        ${state === 'locked' ? `<span class="items-lock">${icon('🔒')}</span>` : ''}
        <b>${label}</b>
      </button>`;
  }

  function renderAbout() {
    if (!selected) return `<p>${t('items.hint', { count: getHandSize(run.bonuses) })}</p>`;
    const state = getState(selected);
    if (state === 'locked') {
      const { id } = BOSSES.find(({ attack }) => attack === selected);
      return `<p>${t('items.locked', { name: t(`map.boss.${id}`) })}</p>`;
    }
    const isFull = run.hand.length >= getHandSize(run.bonuses);
    const action = {
      hand: `<button class="campaign-btn" data-action="remove">${t('items.remove')}</button>`,
      bag: `<button class="campaign-btn campaign-btn--main" data-action="take" ${isFull ? 'disabled' : ''}>${t(isFull ? 'items.full' : 'items.take')}</button>`,
      open: `<small>${t('items.notInRun')}</small>`,
    }[state];
    return `<p><b>${t(`ability.${selected}`)}</b> ${t(`items.about.${selected}`)}</p>${action}`;
  }

  function render() {
    const bonuses = Object.entries(run.bonuses).filter(([, count]) => count);
    const scroll = $page.scrollTop;
    $page.innerHTML = `
      <h2>${t('items.title')}</h2>
      <div class="campaign-rewards">
        <span>${renderEmojiHtml('🪙', 'classicSet')}${progress.coins}</span>
        <span>${renderEmojiHtml('🔑', 'classicSet')}${run.keys}</span>
        <span>${renderEmojiHtml('❤️', 'classicSet')}${run.lives}</span>
      </div>
      <h3>${t('items.debuffs')} <span>${progress.unlocked.length} / ${BOSSES.length}</span></h3>
      <div class="items-grid">${BOSSES.map(renderDebuff).join('')}</div>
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
      if ($slot) selected = $slot.dataset.key;
      else if (action === 'take') run.hand.push(selected);
      else if (action === 'remove') run.hand.splice(run.hand.indexOf(selected), 1);
      else if (action) {
        $page.remove();
        resolve(action);
        return;
      } else return;
      if (!$slot) onHandChange();
      render();
    });
  });
}

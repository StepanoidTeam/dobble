// ===== Unlock =====
// A popup about a new debuff in the collection.

import { createImage } from '../abilities/effect-utils.js';
import { ABILITIES } from '../abilities/index.js';
import { AudioManager } from '../audio-manager.js';
import { launchConfetti } from '../helpers/confetti.js';
import { t } from '../helpers/i18n.js';
import { renderRewards } from './dialog.js';

// Same light as around the prize of the chest, see chest.css
export function showUnlock(key, rewards) {
  const $screen = document.createElement('div');
  $screen.className = 'chest-screen unlock-screen';
  $screen.setAttribute('role', 'dialog');
  $screen.setAttribute('aria-modal', 'true');
  $screen.innerHTML = `
    <div class="chest-glow"></div>
    <div class="chest-rays"></div>
    <div class="unlock-item"></div>
    <div class="chest-info">
      <p class="unlock-label"></p>
      <h2 class="chest-title"></h2>
      <p class="chest-text"></p>
    </div>
    <button class="btn-primary btn-hero"></button>`;
  const find = (selector) => $screen.querySelector(selector);
  find('.unlock-item').append(createImage(ABILITIES[key].ICON));
  find('.unlock-label').textContent = t('run.trophyTitle');
  find('.chest-title').textContent = t(`ability.${key}`);
  find('.chest-text').textContent = t(`items.about.${key}`);
  find('.chest-info').append(renderRewards(rewards));
  const $btn = find('button');
  $btn.textContent = t('chest.take');
  document.body.append($screen);

  requestAnimationFrame(() => $screen.classList.add('is-revealed'));
  AudioManager.play('gameover');
  launchConfetti({ preset: 'cannons' });
  return new Promise((resolve) => {
    $btn.addEventListener('click', () => {
      $screen.remove();
      resolve();
    });
  });
}

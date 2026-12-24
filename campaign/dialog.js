// ===== Campaign Dialog =====
// One window for everything the campaign says or asks.

import { t } from '../helpers/i18n.js';
import { renderEmojiHtml } from '../helpers/ui-utils.js';

// The same light as in chest.css
const RAYS_HTML = '<span class="chest-glow"></span><span class="chest-rays"></span>';

export function renderPicture({ image, icon }) {
  if (!image) return renderEmojiHtml(icon, 'classicSet');
  return `<img src="./images/campaign/${image}.png" alt="" draggable="false">`;
}

// Coins, keys and lives: [{ icon, text }]
export function renderRewards(rewards) {
  const $rewards = document.createElement('div');
  $rewards.className = 'campaign-rewards';
  $rewards.innerHTML = rewards
    .map(({ icon, text }) => `<span>${renderEmojiHtml(icon, 'classicSet')}${text}</span>`)
    .join('');
  return $rewards;
}

// options: [{ value, label, text, icon, image, isMain, isDisabled, tag }]
// tag: what the option costs, { icon, text }
// skills: icons of what the rival can do
// rewards: what the player has got or lost, with isWin the picture shines like
// the prize of a chest. isGrid: many short options
// Resolves with the value of the chosen option.
export function showDialog({ picture, title, text, rewards, skills, options, isGrid = false, isWin = false }) {
  const $dialog = document.createElement('div');
  $dialog.className = 'campaign-dialog';
  $dialog.setAttribute('role', 'dialog');
  $dialog.setAttribute('aria-modal', 'true');
  $dialog.setAttribute('aria-label', title);

  if (picture) {
    const $picture = document.createElement('div');
    $picture.className = 'campaign-dialog-picture';
    $picture.innerHTML = `${rewards?.length && isWin ? RAYS_HTML : ''}<span>${renderPicture(picture)}</span>`;
    $dialog.append($picture);
  }
  const $title = document.createElement('h2');
  $title.textContent = title;
  $dialog.append($title);
  if (text) {
    const $text = document.createElement('p');
    $text.textContent = text;
    $dialog.append($text);
  }

  if (rewards?.length) $dialog.append(renderRewards(rewards));

  if (skills?.length) {
    const $skills = document.createElement('div');
    $skills.className = 'campaign-skills';
    $skills.innerHTML = `<b>${t('run.skills')}</b>${skills.map((icon) => renderEmojiHtml(icon, 'classicSet')).join('')}`;
    $dialog.append($skills);
  }

  const $options = document.createElement('div');
  $options.className = 'campaign-options';
  $options.classList.toggle('campaign-options--grid', isGrid);
  $dialog.append($options);

  return new Promise((resolve) => {
    for (const option of options) {
      const $btn = document.createElement('button');
      const hasPicture = option.icon || option.image;
      $btn.className = hasPicture ? 'campaign-card' : 'campaign-btn';
      $btn.classList.toggle('campaign-btn--main', !!option.isMain);
      $btn.dataset.value = String(option.value);
      $btn.disabled = !!option.isDisabled;
      if (hasPicture) {
        const $icon = document.createElement('span');
        $icon.className = 'campaign-card-icon';
        $icon.innerHTML = renderPicture(option);
        $btn.append($icon);
      }
      const $label = document.createElement('span');
      $label.className = 'campaign-label';
      $label.textContent = option.label;
      if (option.text) {
        const $hint = document.createElement('small');
        $hint.textContent = option.text;
        $label.append($hint);
      }
      $btn.append($label);
      if (option.tag) {
        const { icon, text } = option.tag;
        const $tag = document.createElement('span');
        $tag.className = 'campaign-tag';
        $tag.innerHTML = `${text}${icon ? renderEmojiHtml(icon, 'classicSet') : ''}`;
        $btn.append($tag);
      }
      $btn.addEventListener('click', () => {
        $dialog.remove();
        resolve(option.value);
      });
      $options.append($btn);
    }
    document.body.append($dialog);
    $options.querySelector('button:enabled')?.focus({ preventScroll: true });
  });
}

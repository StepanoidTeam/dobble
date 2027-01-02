// ===== Campaign Dialog =====
// One window for everything the campaign says or asks.

import { AudioManager } from '../audio-manager.js';
import { t } from '../helpers/i18n.js';
import { renderEmojiHtml } from '../helpers/ui-utils.js';

const HEARTS_IN_ROW = 10;
const LIFE_BREAK_MS = 900; // the same as in campaign.css
const CLOSE_MS = 130; // the pressed button springs back first

// The same light as in chest.css
const RAYS_HTML = '<span class="chest-glow"></span><span class="chest-rays"></span>';

export function renderPicture({ image, icon, portrait }) {
  if (portrait) return `<img src="${portrait}" alt="" draggable="false">`;
  if (!image) return renderEmojiHtml(icon, 'classicSet');
  return `<img src="./images/campaign/${image}.png" alt="" draggable="false">`;
}

// Coins, keys and lives: [{ icon, text }]
export function renderRewards(rewards) {
  const $rewards = document.createElement('div');
  $rewards.className = 'campaign-rewards';
  $rewards.innerHTML = rewards
    .map(({ icon, text }) => `<span>${renderEmojiHtml(icon, 'classicSet')}<b>${text}</b></span>`)
    .join('');
  return $rewards;
}

function renderHealth({ left, total, danger, reason }) {
  const $health = document.createElement('div');
  $health.className = 'campaign-health';
  // Many hearts go in two equal rows
  $health.style.setProperty('--hearts', total > HEARTS_IN_ROW ? Math.ceil(total / 2) : total);
  const hearts = Array.from(
    { length: total },
    (_, i) => `<span class="${i < left ? '' : 'is-empty'}">${renderEmojiHtml('❤️', 'classicSet')}</span>`,
  ).join('');
  $health.innerHTML = `
    <b class="campaign-danger">${t(`run.danger.${danger}`)}</b>
    <div class="campaign-hearts" role="img" aria-label="${t('run.health')}: ${left}">${hearts}</div>
    ${reason ? `<span class="campaign-health-reason">${renderEmojiHtml(reason.icon, 'classicSet')}${reason.text}</span>` : ''}`;
  return $health;
}

// A tap on any icon tells about it in the only line of text below
function renderSkills(rows) {
  const $skills = document.createElement('div');
  $skills.className = 'campaign-skills';
  const $text = document.createElement('p');
  $text.className = 'campaign-skill-text';
  $text.setAttribute('aria-live', 'polite');
  $text.textContent = t('run.skillsHint');
  const $$btns = [];
  for (const { title, items, isDanger } of rows) {
    const $row = document.createElement('div');
    $row.className = 'campaign-skill-row';
    $row.classList.toggle('is-danger', !!isDanger);
    const $title = document.createElement('b');
    $title.textContent = title;
    const $icons = document.createElement('div');
    $icons.className = 'campaign-skill-icons';
    $row.append($title, $icons);
    for (const { icon, label, text, isMine } of items) {
      const $btn = document.createElement('button');
      $btn.className = 'campaign-skill';
      $btn.classList.toggle('is-mine', !!isMine);
      $btn.setAttribute('aria-label', label);
      $btn.setAttribute('aria-pressed', 'false');
      $btn.innerHTML = renderEmojiHtml(icon, 'classicSet');
      $btn.addEventListener('click', () => {
        for (const $other of $$btns) $other.setAttribute('aria-pressed', String($other === $btn));
        $text.classList.add('is-about');
        $text.textContent = text;
      });
      $$btns.push($btn);
      $icons.append($btn);
    }
    $skills.append($row);
  }
  $skills.append($text);
  return $skills;
}

// All the hearts of the player, the last one breaks and stays empty
function renderLostLife(livesBefore) {
  const $lives = document.createElement('div');
  $lives.className = 'campaign-lives';
  $lives.setAttribute('role', 'img');
  $lives.setAttribute('aria-label', `${t('run.bonus.life')}: ${livesBefore - 1}`);
  const heart = renderEmojiHtml('❤️', 'classicSet');
  $lives.innerHTML = Array.from({ length: livesBefore }, (_, i) =>
    i < livesBefore - 1
      ? `<span class="campaign-life">${heart}</span>`
      : `<span class="campaign-life is-lost">
          <i class="life-empty">${heart}</i>
          <i class="life-half life-half--left">${heart}</i>
          <i class="life-half life-half--right">${heart}</i>
        </span>`,
  ).join('');
  setTimeout(() => {
    if ($lives.isConnected) AudioManager.play('break');
  }, LIFE_BREAK_MS);
  return $lives;
}

// options: [{ value, label, text, icon, image, isMain, tag }]. An option with
// onClick($btn, $dialog) does not close the window, canClose() may forbid it,
// onRender($btn) is called when the button is ready.
// tag: what the option costs, { icon, text }
// skills: rows of icons about the rival, [{ title, items: [{ icon, label, text,
// isMine }], isDanger }], isMine: the player has this debuff in his hand,
// isDanger: and should better not
// health: { left, total, danger, reason } — hearts under the picture, danger is
// how strong the rival is: duel, elite or boss. reason: { icon, text }, why some
// of the hearts are already gone
// livesBefore: how many lives there were, one of them breaks in front of the eyes
// rewards: what the player has got or lost, with isWin the picture shines like
// the prize of a chest. isGrid: many short options
// Resolves with the value of the chosen option.
export function showDialog({
  picture,
  title,
  text,
  rewards,
  skills,
  health,
  livesBefore,
  options,
  className = '',
  isGrid = false,
  isWin = false,
}) {
  const $dialog = document.createElement('div');
  $dialog.className = `campaign-dialog ${className}`.trim();
  $dialog.setAttribute('role', 'dialog');
  $dialog.setAttribute('aria-modal', 'true');
  $dialog.setAttribute('aria-label', title);

  if (picture) {
    const $picture = document.createElement('div');
    $picture.className = 'campaign-dialog-picture';
    $picture.innerHTML = `${rewards?.length && isWin ? RAYS_HTML : ''}<span>${renderPicture(picture)}</span>`;
    $dialog.append($picture);
  }
  if (health) {
    $dialog.classList.add('campaign-rival', `campaign-rival--${health.danger}`);
    $dialog.append(renderHealth(health));
  }
  const $title = document.createElement('h2');
  $title.textContent = title;
  $dialog.append($title);
  if (text) {
    const $text = document.createElement('p');
    $text.textContent = text;
    $dialog.append($text);
  }

  if (livesBefore) $dialog.append(renderLostLife(livesBefore));
  if (rewards?.length) $dialog.append(renderRewards(rewards));

  if (skills?.length) $dialog.append(renderSkills(skills));

  const $options = document.createElement('div');
  $options.className = 'campaign-options';
  $options.classList.toggle('campaign-options--grid', isGrid);
  $dialog.append($options);

  return new Promise((resolve) => {
    let isClosing = false;
    for (const option of options) {
      const $btn = document.createElement('button');
      const hasPicture = option.icon || option.image;
      $btn.className = hasPicture ? 'campaign-card' : 'campaign-btn';
      $btn.classList.toggle('campaign-btn--main', !!option.isMain);
      $btn.dataset.value = String(option.value);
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
        if (isClosing) return;
        if (option.onClick) {
          option.onClick($btn, $dialog);
          return;
        }
        if (option.canClose?.() === false) return;
        isClosing = true;
        setTimeout(() => {
          $dialog.remove();
          resolve(option.value);
        }, CLOSE_MS);
      });
      $options.append($btn);
      option.onRender?.($btn);
    }
    document.body.append($dialog);
    $options.querySelector('button:not([aria-disabled="true"])')?.focus({ preventScroll: true });
  });
}

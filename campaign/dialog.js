// ===== Campaign Dialog =====
// One window for everything the campaign says or asks.

import { renderEmojiHtml } from '../helpers/ui-utils.js';

export function renderPicture({ image, icon }) {
  if (!image) return renderEmojiHtml(icon, 'classicSet');
  return `<img src="./images/campaign/${image}.png" alt="" draggable="false">`;
}

// options: [{ value, label, text, icon, image, isMain }]
// Resolves with the value of the chosen option.
export function showDialog({ picture, title, text, options }) {
  const $dialog = document.createElement('div');
  $dialog.className = 'campaign-dialog';
  $dialog.setAttribute('role', 'dialog');
  $dialog.setAttribute('aria-modal', 'true');
  $dialog.setAttribute('aria-label', title);

  if (picture) {
    const $picture = document.createElement('div');
    $picture.className = 'campaign-dialog-picture';
    $picture.innerHTML = renderPicture(picture);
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

  const $options = document.createElement('div');
  $options.className = 'campaign-options';
  $dialog.append($options);

  return new Promise((resolve) => {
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
      $btn.addEventListener('click', () => {
        $dialog.remove();
        resolve(option.value);
      });
      $options.append($btn);
    }
    document.body.append($dialog);
    $options.querySelector('button').focus({ preventScroll: true });
  });
}

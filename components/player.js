// ===== <dobble-player> Web Component =====
// Light DOM player row with avatar, name, and score.
// Usage: <dobble-player class="mp-player-row"></dobble-player>
// Call .update({ avatar, avatarImage, name, score, useCustomImages }) to populate.
// .showDebuff({ id, icon, label, durationMs, queue }) shows the debuff the player
// has now and its time, .showDebuff(null) removes it.

import { t } from '../helpers/i18n.js';
import { renderAvatarHtml, renderEmojiHtml } from '../helpers/ui-utils.js';

class DobblePlayer extends HTMLElement {
  connectedCallback() {
    this._ensureBuilt();
  }

  _ensureBuilt() {
    if (this._built) return;
    this._built = true;

    const $topRow = document.createElement('span');
    $topRow.className = 'mp-player-top';

    this._$avatar = document.createElement('span');
    this._$avatar.className = 'mp-player-avatar';

    this._$score = document.createElement('span');
    this._$score.className = 'mp-player-score';

    this._$debuff = document.createElement('span');
    this._$debuff.className = 'mp-player-debuff';
    this._$debuff.setAttribute('role', 'img');
    this._$debuff.hidden = true;
    this._$debuff.innerHTML = `
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <circle class="debuff-track" cx="20" cy="20" r="18"></circle>
        <circle class="debuff-time" cx="20" cy="20" r="18" pathLength="100"></circle>
      </svg>
      <span class="debuff-icon"></span>
      <span class="debuff-queue"></span>`;

    const $face = document.createElement('span');
    $face.className = 'mp-player-face';
    $face.append(this._$avatar, this._$debuff);
    $topRow.append($face, this._$score);

    this._$name = document.createElement('span');
    this._$name.className = 'mp-player-name';

    this.append($topRow, this._$name);
  }

  update({ avatar, avatarImage, name, score, useCustomImages } = {}) {
    this._ensureBuilt();
    this._$avatar.innerHTML = renderAvatarHtml(
      avatar || '',
      useCustomImages,
      avatarImage,
    );
    this._$name.textContent = name || t('player.anonymous');
    this._$score.textContent = score ?? 0;
  }

  showDebuff(debuff) {
    this._ensureBuilt();
    const $debuff = this._$debuff;
    if (debuff) {
      const $queue = $debuff.querySelector('.debuff-queue');
      $queue.textContent = debuff.queue ? `+${debuff.queue}` : '';
      $queue.hidden = !debuff.queue;
    }
    // The same debuff goes on, also when its time here is already over
    if (this._debuffId === debuff?.id) return;
    this._debuffId = debuff?.id;
    this._debuffTime?.cancel();
    $debuff.hidden = !debuff;
    if (!debuff) return;

    $debuff.setAttribute('aria-label', debuff.label);
    $debuff.querySelector('.debuff-icon').innerHTML = renderEmojiHtml(
      debuff.icon,
      'classicSet',
    );
    this._debuffTime = $debuff
      .querySelector('.debuff-time')
      .animate(
        [{ strokeDasharray: '100 0' }, { strokeDasharray: '0 100' }],
        { duration: debuff.durationMs, fill: 'forwards' },
      );
    this._debuffTime.onfinish = () => {
      $debuff.hidden = true;
    };
    $debuff.animate(
      [{ scale: 0.3, opacity: 0 }, { scale: 1.25, opacity: 1, offset: 0.6 }, { scale: 1 }],
      { duration: 350, easing: 'ease-out' },
    );
  }
}

customElements.define('dobble-player', DobblePlayer);

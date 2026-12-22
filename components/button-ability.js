// ===== <button-ability> Web Component =====
// Self-contained ability button with SVG cooldown progress.
// Usage: <button-ability data-ability="tornado" data-icon="🌪️"></button-ability>
// API:  .select(), .deselect(), .startCooldown(ms, onReady), .reset()
//       .setAbility({ key, icon, label }) — the button can change its ability
//       .selected (bool), .onCooldown (bool), .key (string)

import { renderEmojiHtml } from '../helpers/ui-utils.js';

const CIRCLE_DASH = 150.8;

class ButtonAbility extends HTMLElement {
  connectedCallback() {
    this._ensureBuilt();
  }

  _ensureBuilt() {
    if (this._built) return;
    this._built = true;
    this.setAttribute('role', 'button');
    this.tabIndex = 0;
    this.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (!event.repeat && !this.onCooldown) this.click();
    });
    this._selected = false;
    this._onCooldown = false;
    this._cooldownRaf = null;

    // SVG cooldown ring
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.classList.add('ability-progress');
    svg.setAttribute('viewBox', '0 0 52 52');
    svg.setAttribute('width', '52');
    svg.setAttribute('height', '52');

    this._$progress = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'circle',
    );
    this._$progress.setAttribute('cx', '26');
    this._$progress.setAttribute('cy', '26');
    this._$progress.setAttribute('r', '24');
    this._$progress.setAttribute('stroke-dasharray', `${CIRCLE_DASH}`);
    this._$progress.style.strokeDashoffset = `${CIRCLE_DASH}`;
    svg.appendChild(this._$progress);

    // Icon
    this._$icon = document.createElement('span');
    this._$icon.className = 'ability-icon';
    this._renderIcon();

    this.append(svg, this._$icon);
  }

  _renderIcon() {
    const { icon } = this.dataset;
    this._$icon.innerHTML = icon ? renderEmojiHtml(icon, 'classicSet') : '';
  }

  setAbility({ key, icon, label }) {
    this._ensureBuilt();
    this.dataset.ability = key;
    this.dataset.icon = icon;
    this.setAttribute('aria-label', label);
    this._renderIcon();
    this._$icon.animate(
      [{ scale: 0 }, { scale: 1.3, offset: 0.6 }, { scale: 1 }],
      { duration: 350, easing: 'ease-out' },
    );
  }

  get key() {
    return this.dataset.ability || '';
  }

  get selected() {
    return this._selected;
  }

  get onCooldown() {
    return this._onCooldown;
  }

  select() {
    this._ensureBuilt();
    this._selected = true;
    this.classList.add('selected');
  }

  deselect() {
    this._ensureBuilt();
    this._selected = false;
    this.classList.remove('selected');
  }

  startCooldown(durationMs, onReady) {
    this._ensureBuilt();
    this._onCooldown = true;
    this.classList.add('cooldown');

    const startTime = Date.now();

    const tick = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / durationMs, 1);
      this._$progress.style.strokeDashoffset = CIRCLE_DASH * (1 - progress);

      if (progress < 1) {
        this._cooldownRaf = requestAnimationFrame(tick);
      } else {
        this._onCooldown = false;
        this.classList.remove('cooldown');
        this._$progress.style.strokeDashoffset = `${CIRCLE_DASH}`;
        this._cooldownRaf = null;
        onReady?.();
      }
    };

    this._cooldownRaf = requestAnimationFrame(tick);
  }

  reset() {
    this._ensureBuilt();
    this._selected = false;
    this._onCooldown = false;
    this.classList.remove('selected', 'cooldown');
    if (this._cooldownRaf) {
      cancelAnimationFrame(this._cooldownRaf);
      this._cooldownRaf = null;
    }
    this._$progress.style.strokeDashoffset = `${CIRCLE_DASH}`;
  }
}

customElements.define('button-ability', ButtonAbility);

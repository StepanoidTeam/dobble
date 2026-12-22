// ===== <input-range> Web Component =====
// Light DOM range slider with auto-updating progress track.
// Usage: <input-range id="$timer" min="5" max="100" step="5" value="10"></input-range>
// Add discrete to show visible steps for short ranges.
// Access .value / .min / .max / .step as on a native <input type="range">.

import { roundUiNumber } from '../helpers/ui-utils.js';

class DobbleRange extends HTMLElement {
  connectedCallback() {
    if (this._$input) return;
    const $input = document.createElement('input');
    $input.type = 'range';
    $input.min = this.getAttribute('min') ?? '0';
    $input.max = this.getAttribute('max') ?? '100';
    $input.step = this.getAttribute('step') ?? '1';
    $input.value = this.getAttribute('value') ?? '50';

    const labelId = this.getAttribute('data-label-id');
    if (labelId) $input.setAttribute('aria-labelledby', labelId);
    this.appendChild($input);
    this._$input = $input;
    if (this.hasAttribute('discrete')) {
      const ticks = document.createElement('span');
      ticks.className = 'range-ticks';
      ticks.setAttribute('aria-hidden', 'true');
      this.appendChild(ticks);
      this._$ticks = ticks;
    }

    this._updateProgress();

    $input.addEventListener('input', () => {
      this._updateProgress();
    });
  }

  _updateProgress() {
    const $input = this._$input;
    if (!$input) return;

    const min = parseFloat($input.min || '0');
    const max = parseFloat($input.max || '100');
    const value = parseFloat($input.value || '0');
    const span = max - min;
    const progress = span <= 0 ? 0 : ((value - min) / span) * 100;
    const normalized = Math.max(0, Math.min(100, progress));

    $input.style.setProperty(
      '--range-progress',
      `${roundUiNumber(normalized)}%`,
    );
    // The fill and the thumb of a discrete range are drawn by CSS
    this.style.setProperty('--range-fraction', `${normalized / 100}`);
    this._updateTicks(min, max, value, Number($input.step));
  }

  _updateTicks(min, max, value, step) {
    const $ticks = this._$ticks;
    if (!$ticks) return;
    const span = max - min;
    const count = Math.floor(span / step + 1e-9) + 1;
    // Dense or invalid ranges remain smooth instead of adding dozens of dots.
    if (!Number.isFinite(count) || count < 2 || count > 12 || step <= 0) {
      $ticks.replaceChildren();
      this._tickKey = null;
      return;
    }
    const key = `${min}:${max}:${step}`;
    if (this._tickKey !== key) {
      const dots = Array.from({ length: count }, (_, i) => {
        const dot = document.createElement('span');
        dot.className = 'range-tick';
        dot.style.left = `${roundUiNumber(i * step / span * 100)}%`;
        return dot;
      });
      $ticks.replaceChildren(...dots);
      this._tickKey = key;
    }
    Array.from($ticks.children).forEach((dot, i) => {
      const tickValue = min + i * step;
      const selected = Math.abs(tickValue - value) < step * 1e-6;
      dot.classList.toggle('range-tick-filled', tickValue < value && !selected);
      dot.classList.toggle('range-tick-selected', selected);
    });
  }

  // ===== Proxy properties to inner <input> =====
  get value() {
    return this._$input?.value ?? this.getAttribute('value') ?? '';
  }
  set value(v) {
    if (this._$input) {
      this._$input.value = v;
      this._updateProgress();
    } else this.setAttribute('value', v);
  }

  get min() {
    return this._$input?.min ?? this.getAttribute('min') ?? '0';
  }
  set min(v) {
    if (this._$input) {
      this._$input.min = v;
      this._updateProgress();
    } else this.setAttribute('min', v);
  }

  get max() {
    return this._$input?.max ?? this.getAttribute('max') ?? '100';
  }
  set max(v) {
    if (this._$input) {
      this._$input.max = v;
      this._updateProgress();
    } else this.setAttribute('max', v);
  }

  get step() {
    return this._$input?.step ?? this.getAttribute('step') ?? '1';
  }
  set step(v) {
    if (this._$input) {
      this._$input.step = v;
      this._updateProgress();
    } else this.setAttribute('step', v);
  }
}

customElements.define('input-range', DobbleRange);

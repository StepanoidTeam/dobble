// ===== Journal of taps =====
// Shows what happens to every touch, for the phones without a console.
// On: campaign.html?taps=1, off: campaign.html?taps=0. Works on all the pages
// until it is turned off.

import { tapReport } from './taps.js';

const STORAGE_KEY = 'dobble_tap_log';
const MAX_LINES = 400;
const SHOWN_LINES = 5;
const EVENTS = ['touchstart', 'touchend', 'touchcancel', 'pointercancel', 'click'];

const getName = ($el) =>
  $el?.dataset?.level ?? $el?.dataset?.ability ?? $el?.id ?? $el?.className ?? '';

export function initTapLog() {
  const param = new URLSearchParams(location.search).get('taps');
  if (param !== null) localStorage.setItem(STORAGE_KEY, param);
  if (localStorage.getItem(STORAGE_KEY) !== '1') return;

  const lines = [];
  const $log = document.createElement('div');
  $log.style.cssText =
    'position:fixed;inset:0 0 auto;z-index:99;padding:max(4px, env(safe-area-inset-top)) 84px 4px 6px;background:#000c;color:#8df08a;font:11px/1.35 monospace;white-space:pre-wrap;pointer-events:none';
  const $text = document.createElement('div');
  const $copy = document.createElement('div');
  $copy.textContent = 'Копировать';
  $copy.style.cssText =
    'position:absolute;right:4px;bottom:4px;cursor:pointer;padding:12px 4px;background:#8df08a;color:#000;pointer-events:auto';
  $log.append($text, $copy);
  document.body.append($log);

  const write = (text, $el) => {
    lines.push(`${(performance.now() / 1000).toFixed(2)} ${text} ${getName($el?.closest?.('button, a, button-ability') ?? $el)}`);
    if (lines.length > MAX_LINES) lines.shift();
    $text.textContent = lines.slice(-SHOWN_LINES).join('\n');
  };
  tapReport.write = (reason, $el) => write(`→ ${reason}`, $el);
  for (const type of EVENTS) {
    document.addEventListener(
      type,
      (event) => {
        if (event.target === $copy) return;
        const lag = Math.round(performance.now() - event.timeStamp);
        write(`${type}${event.isTrusted ? '' : ' (ours)'}${lag > 50 ? ` lag ${lag}` : ''}`, event.target);
      },
      { capture: true, passive: true },
    );
  }
  window.addEventListener('error', ({ message }) => write(`ERROR ${message}`));
  window.addEventListener('unhandledrejection', ({ reason }) => write(`ERROR ${reason}`));
  $copy.addEventListener('click', async () => {
    await navigator.clipboard.writeText([navigator.userAgent, ...lines].join('\n'));
    $copy.textContent = 'Готово';
    setTimeout(() => ($copy.textContent = 'Копировать'), 1500);
  });
}

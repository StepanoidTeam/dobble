// ===== Taps =====
// The browser drops a click when the finger slides a little, taps twice in a
// row, when another finger is on the screen, when the button moves or shrinks
// under the finger, and when the page is still rolling after a swipe. So on a
// touch screen taps on everything that can be pressed are counted here, by
// touch and release. Mouse and keyboard work as usual.

const TAPPABLE = 'button, button-ability, a[href], .emoji-item, .ability-targetable';
const MAX_SLIDE = 30; // px, still a tap and not a swipe
// The browser has taken the touch for a scroll, but the page has hardly moved
const MAX_SCROLL = 16; // px
const MAX_SCROLL_MS = 800;
// Faster than this the touch only stops the page, px per ms
const ROLLING_SPEED = 0.6;
const ROLLING_MS = 80;

let isReady = false;

// The journal of taps listens here, see tap-log.js
export const tapReport = { write: null };

function getParents($el) {
  const $$parents = [];
  for (let $node = $el; $node; $node = $node.parentElement) $$parents.push($node);
  return $$parents;
}

export function initTaps() {
  if (isReady) return;
  isReady = true;

  const touches = new Map(); // identifier → { x, y, time, $target, scrolls }
  const rolling = new WeakMap(); // scrolled element → { top, time, speed }

  document.addEventListener(
    'scroll',
    ({ target, timeStamp: time }) => {
      const top = target.scrollTop ?? window.scrollY;
      const last = rolling.get(target);
      const speed = last ? Math.abs(top - last.top) / Math.max(1, time - last.time) : 0;
      rolling.set(target, { top, time, speed });
    },
    { capture: true, passive: true },
  );

  const isRolling = ($$parents, now) =>
    [document, ...$$parents].some(($node) => {
      const { time, speed } = rolling.get($node) ?? {};
      return now - time < ROLLING_MS && speed > ROLLING_SPEED;
    });

  document.addEventListener(
    'touchstart',
    (event) => {
      for (const { identifier, clientX: x, clientY: y, target } of event.changedTouches) {
        const $target = target.closest?.(TAPPABLE);
        if (!$target || $target.matches(':disabled')) {
          tapReport.write?.($target ? 'disabled' : 'not a button', target);
          continue;
        }
        const $$parents = getParents($target);
        if (isRolling($$parents, event.timeStamp)) {
          tapReport.write?.('page is rolling', $target);
          continue;
        }
        const scrolls = $$parents.map(($el) => [$el, $el.scrollTop]);
        touches.set(identifier, { x, y, time: event.timeStamp, $target, scrolls });
      }
    },
    { capture: true, passive: true },
  );

  document.addEventListener(
    'touchend',
    (event) => {
      for (const { identifier, clientX, clientY } of event.changedTouches) {
        const touch = touches.get(identifier);
        touches.delete(identifier);
        if (!touch) continue;
        const { x, y, time, $target, scrolls } = touch;
        // The click of the browser would be the second one
        const isScroll = !event.cancelable;
        if (!isScroll) event.preventDefault();
        const getRefusal = () => {
          if (!$target.isConnected) return 'button has gone';
          if (Math.hypot(clientX - x, clientY - y) > MAX_SLIDE) return 'swipe';
          if (!isScroll) return null;
          if (event.timeStamp - time > MAX_SCROLL_MS) return 'long scroll';
          const isScrolled = scrolls.some(([$el, top]) => Math.abs($el.scrollTop - top) > MAX_SCROLL);
          return isScrolled ? 'scroll' : null;
        };
        const refusal = getRefusal();
        tapReport.write?.(refusal ?? 'TAP', $target);
        if (refusal) continue;

        // A usual tap also takes the focus away from the text field
        const $field = document.activeElement;
        if ($field?.matches('input, textarea') && !$target.contains($field)) $field.blur();
        // Goes the usual way, so a debuff can still stop it
        $target.dispatchEvent(
          new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            composed: true,
            view: window,
            detail: 1,
            clientX,
            clientY,
          }),
        );
      }
    },
    { capture: true, passive: false },
  );

  document.addEventListener(
    'touchcancel',
    (event) => {
      for (const { identifier } of event.changedTouches) touches.delete(identifier);
    },
    { capture: true, passive: true },
  );
}

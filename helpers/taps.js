// ===== Taps =====
// The browser drops a click when the finger slides a little, taps twice in a
// row or when another finger is on the screen. In a hurry all of it happens,
// so taps on the symbols are counted here by touch and release.

const MAX_SLIDE = 30; // px, still a tap and not a swipe

export function listenTaps($area, selector = '.emoji-item') {
  const presses = new Map(); // pointerId → { x, y, $symbol }

  $area.addEventListener('pointerdown', (event) => {
    const $symbol = event.target.closest(selector);
    if (!$symbol || event.button) return;
    presses.set(event.pointerId, { x: event.clientX, y: event.clientY, $symbol });
  });
  window.addEventListener('pointerup', (event) => {
    const press = presses.get(event.pointerId);
    presses.delete(event.pointerId);
    if (!press?.$symbol.isConnected) return;
    const slide = Math.hypot(event.clientX - press.x, event.clientY - press.y);
    // Goes the usual way, so a debuff can still stop it
    if (slide <= MAX_SLIDE) press.$symbol.click();
  });
  window.addEventListener('pointercancel', (event) => {
    presses.delete(event.pointerId);
  });
  // The click of the browser would be the second one. A click from the
  // keyboard has no detail.
  $area.addEventListener(
    'click',
    (event) => {
      if (event.isTrusted && event.detail && event.target.closest(selector)) {
        event.stopPropagation();
      }
    },
    { capture: true },
  );
}

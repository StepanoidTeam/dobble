// ===== Press Animation and Sound =====
// Every button sinks under the finger and springs back when it is released.
// :active alone is not enough: a quick tap ends before its transition starts.
// Uses the scale property, so transforms of the buttons are left alone.

import { AudioManager } from '../audio-manager.js';

const BUTTONS = 'button, button-ability, .campaign-home';
const BLOCKED = ':disabled, [aria-disabled="true"], .cooldown';
const PRESSED_SCALE = 0.9;
const BIG_PRESSED_SCALE = 0.95; // a wide button moves by the same few pixels
const BIG_WIDTH = 180;
const PRESS_MS = 70;
const RELEASE_MS = 320;

export function initPress() {
  // On the click and not on the touch: the sound means that the button has
  // worked. What is blocked has its own sound or none.
  document.addEventListener(
    'click',
    ({ target }) => {
      const $btn = target.closest?.(BUTTONS);
      if ($btn && !$btn.matches(BLOCKED)) AudioManager.play('click');
    },
    { capture: true },
  );

  const pressed = new Map(); // pointerId → { $btn, scale, animation }
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  document.addEventListener('pointerdown', (event) => {
    const $btn = event.target.closest(BUTTONS);
    if (!$btn || event.button || calm.matches || $btn.matches(BLOCKED)) return;
    const scale = $btn.offsetWidth > BIG_WIDTH ? BIG_PRESSED_SCALE : PRESSED_SCALE;
    const animation = $btn.animate([{ scale: 1 }, { scale }], {
      duration: PRESS_MS,
      easing: 'ease-out',
      fill: 'forwards',
    });
    pressed.set(event.pointerId, { $btn, scale, animation });
  });

  const release = ({ pointerId }) => {
    const press = pressed.get(pointerId);
    if (!press) return;
    pressed.delete(pointerId);
    const { $btn, scale, animation } = press;
    $btn.animate(
      [
        { scale },
        { scale: 1 + (1 - scale) * 0.6, offset: 0.4 },
        { scale: 1 - (1 - scale) * 0.2, offset: 0.7 },
        { scale: 1 },
      ],
      { duration: RELEASE_MS, easing: 'ease-out' },
    );
    animation.cancel();
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
}

import { COLLIDERS_STORAGE_KEY } from '../settings.js';

const $control = $toggleColliders;

// Only a view of the page, the game itself does not know about it
export const collidersOption = {
  init() {
    const isOn = localStorage.getItem(COLLIDERS_STORAGE_KEY) === 'true';
    document.documentElement.toggleAttribute('data-colliders', isOn);
  },

  syncControl() {
    $control.checked = document.documentElement.hasAttribute('data-colliders');
  },

  bindEvents() {
    $control.addEventListener('change', () => {
      localStorage.setItem(COLLIDERS_STORAGE_KEY, `${$control.checked}`);
      this.init();
    });
  },
};

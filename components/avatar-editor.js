// ===== Avatar Editor =====
// editAvatarImage(file) shows the picture in a round window: drag to move, pinch,
// wheel or slider to zoom. Resolves with a data URL, or null if cancelled.
// Throws if the file is not a picture the browser can read.

import { t } from '../helpers/i18n.js';
import {
  AVATAR_IMAGE_MAX_LENGTH,
  AVATAR_IMAGE_SIZE,
  MAX_ZOOM,
  clampCrop,
  getCropRect,
  zoomCrop,
} from '../helpers/avatar-image.js';

// Enough for the biggest zoom, and a photo of a phone does not slow down dragging
const SOURCE_SHORT_SIDE = AVATAR_IMAGE_SIZE * MAX_ZOOM;
const SOURCE_LONG_SIDE = 4096;
const BACKGROUND = '#8241c8'; // under transparent pictures, JPEG has no alpha
const JPEG_QUALITIES = [0.85, 0.7, 0.5, 0.3];
const WHEEL_SPEED = 0.002;
const KEY_STEP = 0.04;
const KEYS = {
  ArrowLeft: [-KEY_STEP, 0],
  ArrowRight: [KEY_STEP, 0],
  ArrowUp: [0, -KEY_STEP],
  ArrowDown: [0, KEY_STEP],
};

async function loadSource(file) {
  const url = URL.createObjectURL(file);
  try {
    const $img = new Image();
    $img.src = url;
    await $img.decode();
    const { naturalWidth, naturalHeight } = $img;
    if (!naturalWidth || !naturalHeight) throw new Error('EMPTY_IMAGE');

    const shrink = Math.min(
      1,
      SOURCE_SHORT_SIDE / Math.min(naturalWidth, naturalHeight),
      SOURCE_LONG_SIDE / Math.max(naturalWidth, naturalHeight),
    );
    const $source = document.createElement('canvas');
    $source.width = Math.max(1, Math.round(naturalWidth * shrink));
    $source.height = Math.max(1, Math.round(naturalHeight * shrink));
    const ctx = $source.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage($img, 0, 0, $source.width, $source.height);
    return $source;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function drawCrop($canvas, $source, crop) {
  const size = $canvas.width;
  const rect = getCropRect($source, crop);
  const ctx = $canvas.getContext('2d');
  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, size, size);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    $source,
    rect.left * size,
    rect.top * size,
    rect.width * size,
    rect.height * size,
  );
}

function exportCrop($source, crop) {
  const $canvas = document.createElement('canvas');
  $canvas.width = AVATAR_IMAGE_SIZE;
  $canvas.height = AVATAR_IMAGE_SIZE;
  drawCrop($canvas, $source, crop);
  for (const quality of JPEG_QUALITIES) {
    const image = $canvas.toDataURL('image/jpeg', quality);
    if (image.length <= AVATAR_IMAGE_MAX_LENGTH) return image;
  }
  throw new Error('IMAGE_TOO_BIG');
}

function createDialog() {
  const $dialog = document.createElement('dialog');
  $dialog.className = 'avatar-editor';
  $dialog.setAttribute('aria-label', t('avatar.edit'));
  $dialog.innerHTML = `
    <h2>${t('avatar.edit')}</h2>
    <div class="avatar-editor-stage" tabindex="0" role="img" aria-label="${t('avatar.hint')}">
      <canvas width="640" height="640"></canvas>
    </div>
    <p>${t('avatar.hint')}</p>
    <input type="range" min="0" max="100" step="1" value="0" aria-label="${t('avatar.zoom')}" />
    <div class="avatar-editor-buttons">
      <button type="button" class="btn-secondary" data-action="cancel">${t('btn.cancel')}</button>
      <button type="button" class="btn-primary" data-action="done">${t('btn.done')}</button>
    </div>`;
  return $dialog;
}

export async function editAvatarImage(file) {
  const $source = await loadSource(file);
  const $dialog = createDialog();
  const $stage = $dialog.querySelector('.avatar-editor-stage');
  const $canvas = $dialog.querySelector('canvas');
  const $zoom = $dialog.querySelector('input');

  let crop = { zoom: 1, x: 0, y: 0 };
  let frame = 0;
  const pointers = new Map();

  // The slider is logarithmic: every step enlarges the picture equally
  const setCrop = (next) => {
    crop = next;
    const progress = (Math.log(crop.zoom) / Math.log(MAX_ZOOM)) * 100;
    $zoom.value = progress;
    $zoom.style.setProperty('--range-progress', `${progress}%`);
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      drawCrop($canvas, $source, crop);
    });
  };

  const getPoint = ({ clientX, clientY }) => {
    const box = $stage.getBoundingClientRect();
    return { x: (clientX - box.left) / box.width, y: (clientY - box.top) / box.height };
  };

  // Middle of the fingers and the distance between them
  const getGrip = () => {
    const [a, b = a] = pointers.values();
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      spread: Math.hypot(a.x - b.x, a.y - b.y),
    };
  };

  $stage.addEventListener('pointerdown', (e) => {
    if (pointers.size === 2 || e.button !== 0) return;
    $stage.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, getPoint(e));
  });
  $stage.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    const before = getGrip();
    pointers.set(e.pointerId, getPoint(e));
    const after = getGrip();
    const ratio = before.spread && after.spread ? after.spread / before.spread : 1;
    const zoomed = zoomCrop($source, crop, crop.zoom * ratio, before);
    setCrop(
      clampCrop($source, {
        ...zoomed,
        x: zoomed.x + after.x - before.x,
        y: zoomed.y + after.y - before.y,
      }),
    );
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    $stage.addEventListener(type, (e) => pointers.delete(e.pointerId));
  }
  $stage.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const zoom = crop.zoom * Math.exp(-e.deltaY * WHEEL_SPEED);
      setCrop(zoomCrop($source, crop, zoom, getPoint(e)));
    },
    { passive: false },
  );
  $stage.addEventListener('keydown', (e) => {
    const step = KEYS[e.key];
    if (!step) return;
    e.preventDefault();
    setCrop(clampCrop($source, { ...crop, x: crop.x + step[0], y: crop.y + step[1] }));
  });
  $zoom.addEventListener('input', () => {
    setCrop(zoomCrop($source, crop, MAX_ZOOM ** ($zoom.value / 100)));
  });

  document.body.append($dialog);
  $dialog.showModal();
  setCrop(crop);

  return new Promise((resolve, reject) => {
    let result = null;
    $dialog.addEventListener('close', () => {
      cancelAnimationFrame(frame);
      $dialog.remove();
      resolve(result);
    });
    $dialog.addEventListener('click', (e) => {
      const action = e.target.closest('[data-action]')?.dataset.action;
      if (!action) return;
      try {
        if (action === 'done') result = exportCrop($source, crop);
      } catch (err) {
        reject(err);
      }
      $dialog.close();
    });
  });
}

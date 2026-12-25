// ===== Avatar Picture =====
// The picture a player has uploaded is a small JPEG kept as a data URL next to
// the avatar emoji. The emoji stays for old clients and broken pictures.

export const AVATAR_IMAGE_SIZE = 160; // px, the biggest avatar on the screen is 50 px × 3
export const AVATAR_IMAGE_MAX_LENGTH = 60_000;
export const MAX_ZOOM = 5;

const AVATAR_IMAGE_PATTERN = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;

// Other players send it and it goes into the HTML, so nothing else may pass
export function isAvatarImage(image) {
  return (
    typeof image === 'string' &&
    image.length <= AVATAR_IMAGE_MAX_LENGTH &&
    AVATAR_IMAGE_PATTERN.test(image)
  );
}

// ===== Crop =====
// The window is 1 × 1. With zoom 1 the short side of the picture fills it.
// crop: { zoom, x, y }, where x and y move the centre of the picture away from
// the centre of the window.

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function getCropRect({ width, height }, { zoom, x, y }) {
  const scale = zoom / Math.min(width, height);
  const w = width * scale;
  const h = height * scale;
  return { left: 0.5 + x - w / 2, top: 0.5 + y - h / 2, width: w, height: h };
}

// The picture must always cover the whole window
export function clampCrop(size, { zoom, x, y }) {
  const nextZoom = clamp(zoom, 1, MAX_ZOOM);
  const rect = getCropRect(size, { zoom: nextZoom, x: 0, y: 0 });
  const maxX = Math.max(0, (rect.width - 1) / 2);
  const maxY = Math.max(0, (rect.height - 1) / 2);
  return { zoom: nextZoom, x: clamp(x, -maxX, maxX), y: clamp(y, -maxY, maxY) };
}

// The point of the picture under { x, y } of the window stays where it is
export function zoomCrop(size, crop, zoom, point = { x: 0.5, y: 0.5 }) {
  const nextZoom = clamp(zoom, 1, MAX_ZOOM);
  const ratio = nextZoom / crop.zoom;
  const px = point.x - 0.5;
  const py = point.y - 0.5;
  return clampCrop(size, {
    zoom: nextZoom,
    x: px - (px - crop.x) * ratio,
    y: py - (py - crop.y) * ratio,
  });
}

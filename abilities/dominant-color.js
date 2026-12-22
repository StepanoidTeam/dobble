// ===== Dominant Colour of a Symbol =====

const SAMPLE_SIZE = 48;
const HUE_BINS = 12;
const MIN_COLOURED_SHARE = 0.25; // less than that is a black, white or grey symbol

export function rgbToHsl(r, g, b) {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  const l = (max + min) / 2;
  const range = max - min;
  if (!range) return [0, 0, l];
  const s = range / (1 - Math.abs(2 * l - 1));
  const [red, green, blue] = [r / 255, g / 255, b / 255];
  let h;
  if (max === red) h = ((green - blue) / range + 6) % 6;
  else if (max === green) h = (blue - red) / range + 2;
  else h = (red - green) / range + 4;
  return [h * 60, s, l];
}

export function hslToRgb(h, s, l) {
  const a = s * Math.min(l, 1 - l);
  return [0, 8, 4].map((n) => {
    const k = (n + h / 30) % 12;
    return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  });
}

export function createCanvas(size) {
  const $canvas = document.createElement('canvas');
  $canvas.width = size;
  $canvas.height = size;
  return $canvas;
}

// draw(ctx, size) paints the symbol. Returns [hue, saturation, lightness]
export function getDominantColor(draw) {
  const ctx = createCanvas(SAMPLE_SIZE).getContext('2d', {
    willReadFrequently: true,
  });
  draw(ctx, SAMPLE_SIZE);
  const { data } = ctx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE);

  const bins = Array.from({ length: HUE_BINS }, () => []);
  let opaque = 0;
  let coloured = 0;
  let lightness = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const color = rgbToHsl(data[i], data[i + 1], data[i + 2]);
    const [h, s, l] = color;
    opaque++;
    lightness += l;
    if (s < 0.3 || l < 0.15 || l > 0.92) continue;
    coloured++;
    // half a bin back keeps reds from both ends of the circle together
    bins[Math.floor(((h + 180 / HUE_BINS) % 360) / (360 / HUE_BINS))].push(
      color,
    );
  }
  if (!opaque) return null;
  if (coloured / opaque < MIN_COLOURED_SHARE) return [0, 0, lightness / opaque];

  const bin = bins.reduce((best, next) =>
    next.length > best.length ? next : best,
  );
  const average = (get) => bin.reduce((sum, c) => sum + get(c), 0) / bin.length;
  // red hues wrap around 360
  const hue = average(([h]) => (h > 345 ? h - 360 : h));
  return [(hue + 360) % 360, average(([, s]) => s), average(([, , l]) => l)];
}

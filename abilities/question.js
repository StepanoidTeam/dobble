// ===== Question: every symbol flips into a question mark of its own colour =====

import {
  createCanvas,
  getDominantColor,
  hslToRgb,
  rgbToHsl,
} from './dominant-color.js';
import {
  animateInOut,
  createImage,
  getEmojis,
  getSymbolElement,
  randomBetween,
  trackMatch,
} from './effect-utils.js';

export const DURATION_MS = 4500;
export const COOLDOWN_MS = 9000;
export const ICON = '❓';
export const KEY = 'question';

const FLIP_MS = 160;
const FLIP_INTERVAL_MS = 60;
const EARLY_MS = [350, 900]; // the wrong symbols open so much earlier
const ROCK_MS = 950;
const ROCK_DEG = 12;
const MARK_SIZE = 128;
const MARK_LIGHTNESS = 0.45; // average of the red picture
// White or black marks would lose their volume
const LIGHTNESS_MIN = 0.2;
const LIGHTNESS_MAX = 0.72;

const $source = createImage(ICON);

// Shift every pixel from the original red to the new colour, keep the shading
function paintMark($canvas, color) {
  const ctx = $canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage($source, 0, 0, MARK_SIZE, MARK_SIZE);
  if (!color) return;
  const [hue, saturation, targetLightness] = color;
  const shift =
    Math.max(LIGHTNESS_MIN, Math.min(LIGHTNESS_MAX, targetLightness)) -
    MARK_LIGHTNESS;

  const picture = ctx.getImageData(0, 0, MARK_SIZE, MARK_SIZE);
  const { data } = picture;
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const [, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
    const lightness = Math.max(0.04, Math.min(0.97, l + shift));
    const rgb = hslToRgb(hue, Math.min(1, s * saturation * 1.1), lightness);
    data[i] = rgb[0];
    data[i + 1] = rgb[1];
    data[i + 2] = rgb[2];
  }
  ctx.putImageData(picture, 0, 0);
}

// PNG symbols are drawn as pictures, themed decks use native emoji
async function getSymbolColor($symbol) {
  if ($symbol.tagName !== 'IMG') {
    return getDominantColor((ctx, size) => {
      ctx.font = `${size * 0.8}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText($symbol.textContent, size / 2, size / 2);
    });
  }
  await $symbol.decode();
  return getDominantColor((ctx, size) =>
    ctx.drawImage($symbol, 0, 0, size, size),
  );
}

async function colorMark($mark, $symbol) {
  try {
    const [color] = await Promise.all([
      getSymbolColor($symbol),
      $source.decode(),
    ]);
    paintMark($mark, color);
  } catch (err) {
    console.warn('❓ Question mark keeps its own colour', err);
    paintMark($mark, null);
  }
}

export function animate($circle, state) {
  // The mark lives inside the symbol: taps, hints and mistakes work as usual
  const flips = getEmojis($circle).map(($item, i) => {
    const $symbol = getSymbolElement($item);
    const $mark = createCanvas(MARK_SIZE);
    $mark.className = 'fx-question';
    $item.append($mark);
    colorMark($mark, $symbol);

    // Marks rock slowly, each at its own pace
    const angle = -parseFloat($item.style.rotate) || 0;
    const side = i % 2 ? 1 : -1;
    $mark.animate(
      [
        { rotate: `${angle - ROCK_DEG * side}deg`, scale: 0.85 },
        { rotate: `${angle + ROCK_DEG * side}deg`, scale: 1.2 },
      ],
      {
        duration: ROCK_MS * randomBetween(0.85, 1.2),
        iterationStart: Math.random() * 2,
        iterations: Infinity,
        direction: 'alternate',
        easing: 'ease-in-out',
      },
    );
    return {
      $symbol,
      $mark,
      start: (i + 1) * FLIP_INTERVAL_MS,
      end: DURATION_MS - randomBetween(...EARLY_MS),
    };
  });

  // The match turns first and opens last
  const stopTracking = trackMatch($circle, state, (matchIndex) =>
    flips.flatMap(({ $symbol, $mark, ...times }, i) => {
      const { start, end } =
        i === matchIndex ? { start: 0, end: DURATION_MS } : times;
      return [
        animateInOut(
          $symbol,
          { transform: 'scaleX(1)' },
          { transform: 'scaleX(0)' },
          { duration: DURATION_MS, start, end, enter: FLIP_MS, exit: FLIP_MS },
        ),
        animateInOut(
          $mark,
          { transform: 'scaleX(0)' },
          { transform: 'scaleX(1)' },
          {
            duration: DURATION_MS,
            start: start + FLIP_MS,
            end: end - FLIP_MS,
            enter: FLIP_MS,
            exit: FLIP_MS,
          },
        ),
      ];
    }),
  );
  return () => {
    stopTracking();
    for (const { $mark } of flips) $mark.remove();
  };
}

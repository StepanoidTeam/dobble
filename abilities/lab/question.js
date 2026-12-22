// ===== Question: every symbol flips into a question mark of its own colour =====

import {
  createCanvas,
  getDominantColor,
  hslToRgb,
  rgbToHsl,
} from './dominant-color.js';
import { animateInOut, createImage, getEmojis } from './effect-utils.js';

export const DURATION_MS = 4500;
export const ICON = '❓';
export const KEY = 'question';

const FLIP_MS = 160;
const FLIP_INTERVAL_MS = 60;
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
  return getDominantColor((ctx, size) => ctx.drawImage($symbol, 0, 0, size, size));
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

// Native emoji are bare text nodes, which cannot be animated
function getSymbolElement($item) {
  if ($item.firstElementChild) return $item.firstElementChild;
  const $text = document.createElement('span');
  $text.className = 'fx-native-symbol';
  $text.append(...$item.childNodes);
  $item.append($text);
  return $text;
}

export function animate($circle) {
  // The mark lives inside the symbol: taps, hints and mistakes work as usual
  const $$marks = getEmojis($circle).map(($item, i) => {
    const $symbol = getSymbolElement($item);
    const $mark = createCanvas(MARK_SIZE);
    $mark.className = 'fx-question';
    $mark.style.rotate = `${-parseFloat($item.style.rotate) || 0}deg`;
    $item.append($mark);
    colorMark($mark, $symbol);

    const start = i * FLIP_INTERVAL_MS;
    animateInOut(
      $symbol,
      { transform: 'scaleX(1)' },
      { transform: 'scaleX(0)' },
      { duration: DURATION_MS, start, enter: FLIP_MS, exit: FLIP_MS },
    );
    animateInOut(
      $mark,
      { transform: 'scaleX(0)' },
      { transform: 'scaleX(1)' },
      {
        duration: DURATION_MS,
        start: start + FLIP_MS,
        enter: FLIP_MS,
        exit: FLIP_MS * 2,
      },
    );
    return $mark;
  });
  return () => $$marks.forEach(($mark) => $mark.remove());
}

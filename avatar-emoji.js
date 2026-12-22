import { getEmojiImageUrl } from './emojis/emoji-images.js';

// Each silhouette has a different forehead, eye line, mouth and available width.
// Coordinates refer to a 200 × 200 badge before fitting the hat.
const bases = [
  // name, image, size, centre Y, eyes Y, mouth Y, feature scale, hat X/Y, tilt
  ['Робот', null, 0, 0, 101, 131, 1, 96, 50, -10],
  ['Дерево', '🌳', 186, 102, 81, 112, 1, 102, 46, 9],
  ['Яблоко', '🍏', 174, 99, 102, 133, 1.03, 112, 60, 12],
  ['Огонёк', '🔥', 182, 99, 112, 141, .9, 83, 73, -16],
  ['Льдинка', '🧊', 172, 100, 101, 130, 1, 95, 51, -8],
  ['Бомбочка', '💣', 177, 98, 116, 144, .91, 83, 79, -15],
  ['Печенье', '🍪', 175, 102, 93, 126, 1.04, 89, 46, -12],
  ['Капля', '💧', 177, 98, 111, 140, .9, 104, 73, 11],
  ['Сердце', '❤️', 184, 100, 87, 118, .98, 75, 54, -15],
  ['Солнце', '☀️', 187, 101, 94, 122, .86, 99, 60, -8],
  ['Кристалл', '💎', 170, 104, 87, 116, .88, 100, 58, 5],
  ['Лампочка', '💡', 184, 103, 76, 102, .78, 93, 45, -10],
];

export const parts = {
  face: ['Герой', bases.map(([label]) => label)],
  eyes: ['Глаза', ['Спокойные', 'Один глаз', 'Очки', 'Тёмные очки', 'Сердечки', 'Подмигивание', 'Хитрый взгляд', 'Без глаз']],
  mouth: ['Рот', ['Ухмылка', 'Улыбка', 'Язычок', 'Усы', 'Поцелуй', 'Удивление', 'Клыки', 'Без рта']],
  hat: ['Убор', ['Без шапки', 'Цилиндр', 'Корона', 'Кепка', 'Шляпа мага', 'Ромашка', 'Клевер', 'Огонь']],
  bg: ['Фон', ['Мята', 'Манго', 'Лаванда', 'Небо', 'Розовый', 'Лайм', 'Ночь', 'Прозрачный']],
};

export const examples = [
  ['Робот в цилиндре', { face: 0, eyes: 0, mouth: 0, hat: 1, bg: 0 }],
  ['Дерево в очках', { face: 1, eyes: 2, mouth: 1, hat: 0, bg: 1 }],
  ['Одноглазое яблоко', { face: 2, eyes: 1, mouth: 1, hat: 0, bg: 2 }],
  ['Огонёк в кепке', { face: 3, eyes: 3, mouth: 3, hat: 3, bg: 3 }],
];

const backgrounds = [
  ['#b8e1de','#579a9e','#244852'], ['#ffdeb1','#c99853','#795037'],
  ['#d9ccf3','#8779b9','#45365d'], ['#c7e2ff','#6493c6','#304c7c'],
  ['#f4d0d8','#bc8293','#633d54'], ['#d5e7a9','#83a964','#3e654e'],
  ['#8178aa','#4b436d','#201c38'],
];

function image(emoji, x, y, size) {
  const url = getEmojiImageUrl(emoji, 'classicSet');
  return `<image href="${url}" x="${x - size/2}" y="${y - size/2}" width="${size}" height="${size}"/>`;
}

function gradient(id, colors, horizontal = false) {
  const stops = colors.map((color, i) =>
    `<stop offset="${i/(colors.length-1)}" stop-color="${color}"/>`).join('');
  return `<linearGradient id="${id}" x2="${+horizontal}" y2="${+!horizontal}">${stops}</linearGradient>`;
}

function pair(item) {
  return item + `<g transform="scale(-1 1)">${item}</g>`;
}

function robot(antenna) {
  return `<g transform="translate(100 0)" stroke="#182042" stroke-width="3">
    ${antenna ? `<path d="M-4 48L-3 20H3L4 48" fill="url(#steel)"/>
      <circle cy="18" r="12" fill="url(#red)"/><ellipse cx="-4" cy="14" rx="5" ry="3" fill="white" stroke="none"/>` : ''}
    ${pair(`<rect x="58" y="72" width="28" height="60" rx="13" fill="url(#steel)"/>
      <rect x="71" y="77" width="15" height="48" rx="7" fill="url(#red)"/>
      <path d="M76 85V92" stroke="white"/>`)}
    <path d="M-65 78Q-65 40 -32 38Q0 35 32 38Q65 40 65 78L64 126Q63 160 32 162Q0 165 -32 162Q-63 160 -64 126Z" fill="url(#shell)"/>
    <path d="M-57 77Q-56 48 -31 46Q-3 43 24 46" fill="none" stroke="white" stroke-width="6"/>
    <rect x="-56" y="64" width="112" height="83" rx="29" fill="url(#visor)" stroke="#354573" stroke-width="4"/>
    <path d="M-46 88Q-43 73 -28 73H5" stroke="#fff" stroke-width="5" fill="none"/>
    <path d="M-11 53H11" stroke="#253554" stroke-width="9"/><path d="M-10 52H10" stroke="#6affde" stroke-width="4"/>
    ${pair('<path d="M-42 119H-35" stroke="#fb5a79" stroke-width="6"/>')}
  </g>`;
}

// Lower, wider eyes with a small specular highlight: the face sits on the
// glossy original emoji rather than obscuring its silhouette and rendering.
const eye = `<path d="M-38 -2Q-24 -18 -10 -2Q-12 12 -24 12Q-36 11 -38 -2Z" fill="url(#white)" stroke="#25142d" stroke-width="2.7"/>
  <ellipse cx="-22" cy="1" rx="8" ry="10.4" fill="url(#iris)" stroke="#160a22" stroke-width="1.7"/>
  <ellipse cx="-22" cy="1" rx="4.8" ry="7" fill="#130e22"/>
  <ellipse cx="-25" cy="-3.5" rx="2.8" ry="2.4" fill="white"/>
  <path d="M-39 -3Q-25 -18 -9 -3" fill="none" stroke="#25142d" stroke-width="3.7"/>`;
const wink = '<path d="M13 2Q24 -6 36 -1" stroke="#25132a" stroke-width="5" fill="none"/>';

function eyes(index) {
  switch (index) {
    case 0: return pair(eye);
    case 1: return image('👁️', 0, 0, 70);
    case 2: return `<path d="M-52 -6Q0 3 52 -6" stroke="#161326" stroke-width="4" fill="none"/>
      ${pair(`<circle cx="-26" r="20" fill="url(#visor)" stroke="#1b1127" stroke-width="4"/>
        <g transform="translate(-9 0) scale(.72)">${eye}</g>
        <path d="M-44 -10Q-40 -19 -30 -20" stroke="white" stroke-width="3" fill="none"/>`)}`;
    case 3: return `<path d="M-58 -10Q-26 -18 0 -9Q26 -18 58 -10" fill="none" stroke="#161223" stroke-width="9"/>
      ${pair(`<path d="M-52 -12Q-31 -18 -5 -10L-8 5C-13 25 -46 22 -50 5Z" stroke="#100e19" stroke-width="4" fill="url(#lens)"/>
        <path d="M-43 4L-30 -10M-34 5L-22 -8" fill="none" stroke="#fff" stroke-opacity=".56" stroke-width="4"/>`)}`;
    case 4: return pair(image('❤️', -24, 0, 34));
    case 5: return eye + wink;
    case 6: return pair(`<path d="M-40 -12L-7 1Q-10 18 -29 13Q-41 10 -40 -12" fill="url(#white)" stroke="#221331" stroke-width="3"/>
      <circle cx="-20" cy="3" r="8" fill="#21122c"/><circle cx="-22" cy="0" r="3" fill="white"/>
      <path d="M-40 -14L-7 0" stroke="#1a0c23" stroke-width="6"/>`);
    default: return '';
  }
}

function mouth(index) {
  const laugh = '<path d="M-18 -5Q0 0 18 -5Q15 17 0 16Q-15 17 -18 -5Z" fill="#410e28"/>';
  const tongue = '<path d="M-10 10Q0 2 10 10Q0 19 -10 10Z" fill="url(#red)" stroke="none"/>';
  switch (index) {
    case 0: return '<path d="M-19 -2Q0 8 19 -9Q17 9 3 10Q-10 11 -19 -2Z" fill="#3d1529" stroke-width="2.4"/><path d="M-13 1Q0 7 14 -4L11 1Q0 8 -13 1Z" fill="url(#white)" stroke="none"/>';
    case 1: return '<path d="M-16 -3Q-2 10 16 -3" fill="none" stroke-width="4.5"/>';
    case 2: return '<path d="M-4 4L-2 13C1 25 17 19 14 8L12 -1Z" fill="url(#red)"/><path d="M-17 -4Q0 10 17 -4" stroke-width="5" fill="none"/>';
    case 3: return pair('<path d="M1 2C1 -11 -12 -13 -19 -4Q-28 8 -38 -3C-33 21 -8 14 1 5" fill="url(#lens)" stroke-width="2"/>');
    case 4: return image('💋', 0, 1, 50);
    case 5: return '<ellipse cy="3" rx="9" ry="11" fill="#3e0c28"/><ellipse cy="8" rx="5" ry="3" fill="#ff6786" stroke="none"/>';
    case 6: return laugh + tongue + pair('<path d="M-16 -4L-11 7L-6 -2Z" fill="white" stroke-width="1.5"/>');
    default: return '';
  }
}

function hat(index) {
  switch (index) {
    case 1: return `<ellipse cy="-2" rx="54" ry="11" fill="url(#lens)"/>
      <path d="M-31 -3L-37 -45Q0 -54 37 -45L31 -3Q0 6 -31 -3Z" fill="url(#velvet)"/>
      <ellipse cy="-45" rx="37" ry="7" fill="url(#lens)"/>
      <path d="M-32 -18Q0 -9 32 -18L31 -5Q0 5 -31 -5Z" fill="url(#red)" stroke-width="2"/>
      <rect x="-8" y="-15" width="16" height="14" rx="3" fill="url(#gold)" stroke="#752602" stroke-width="2"/>
      <path d="M-27 -36L-26 -25" stroke="#fff" stroke-width="4" opacity=".65"/>`;
    case 2: return `<path d="M-34 1L-43 -34L-18 -20L0 -46L18 -20L43 -34L34 1Q0 -5 -34 1Z" fill="url(#gold)" stroke="#8f3e05"/>
      <path d="M-34 -7Q0 -13 34 -7" stroke="#fff295" stroke-width="4"/>
      <path d="M0 -30L8 -21L0 -12L-8 -21Z" fill="url(#red)" stroke="#6b2019" stroke-width="2"/>`;
    case 3: return `<path d="M-42 0C-41 -53 34 -53 40 -2Z" fill="url(#red)"/>
      <path d="M-15 -33Q-33 -18 -29 -3" fill="none" stroke="#ffac95"/>
      <path d="M-41 0C-1 -17 41 -9 57 3Q67 15 28 9Q-3 2 -41 0Z" fill="url(#red)"/>
      <circle cy="-37" r="5" fill="url(#gold)"/>`;
    case 4: return `<path d="M-54 2Q-48 -6 -32 -9Q-10 -62 29 -43L14 -36L34 -9Q60 -1 53 4Q4 13 -54 2Z" fill="url(#purple)"/>
      <path d="M-27 -19Q0 -12 28 -19L33 -9Q0 -1 -32 -9Z" fill="url(#gold)" stroke-width="2"/>
      <path d="M0 -34L3 -28L10 -27L5 -22L6 -16L0 -19L-6 -16L-5 -22L-10 -27L-3 -28Z" fill="#fff69d" stroke="none"/>`;
    case 5: return image('🌼', 25, -3, 60);
    case 6: return image('🍀', -22, -7, 58);
    case 7: return image('🔥', 0, -16, 71);
    default: return '';
  }
}

// SVG paint servers share the document namespace across thumbnail buttons.
let serial = 0;
export function avatar(state) {
  const [, symbol, size, y, eyeY, mouthY, scale, hx, hy, angle] = bases[state.face];
  const colors = backgrounds[state.bg];
  const id = 'badge' + serial++ + '-';
  const defs = [
    gradient('white', ['#ffffff', '#ffffff', '#d6d9ef']),
    gradient('iris', ['#140629', '#501789', '#b48bff']),
    gradient('red', ['#ff867c','#ff2148','#b30030']),
    gradient('lens', ['#777798','#38354e','#100e1f']),
    gradient('visor', ['#77c5ff','#f7ffff','#88ebff']),
    gradient('shell', ['#f9ffff','#bbdbf3','#f8ffff','#80a2c3','#345587']),
    gradient('steel', ['#364d83','#f2ffff','#7594bb','#384178'], true),
    gradient('gold', ['#fff593','#ff9f00','#fff050','#ed6803']),
    gradient('velvet', ['#242042','#6b698f','#2c2749','#100d23'], true),
    gradient('purple', ['#a67aff','#6732be','#362370']),
  ].join('');
  const base = symbol ? image(symbol, 100, y, size) : robot(!state.hat);
  const faceX = symbol === '💣' ? 94 : 100;
  const light = symbol === '💣' ? 'style="filter:drop-shadow(0 0 1.2px #d8d8e4)"' : '';
  const badge = colors ? `<radialGradient id="bg" cx=".35" cy=".22" r=".8">
    <stop stop-color="${colors[0]}"/><stop offset=".65" stop-color="${colors[1]}"/><stop offset="1" stop-color="${colors[2]}"/>
    </radialGradient><circle cx="100" cy="100" r="100" fill="url(#bg)"/>
    <circle cx="100" cy="100" r="96" fill="none" stroke="white" stroke-opacity=".22" stroke-width="1.8"/>
    <ellipse cx="100" cy="168" rx="52" ry="10" fill="#301057" opacity=".17"/>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 200 200" aria-hidden="true">
    <defs>${defs}</defs>${badge}
    <g stroke-linejoin="round" stroke-linecap="round" transform="${state.hat ? 'translate(12 22) scale(.88)' : 'translate(0 0)'}">
      ${base}
      <g ${light} transform="translate(${faceX} ${eyeY}) scale(${scale * .91})">${eyes(state.eyes)}</g>
      <g ${light} transform="translate(${faceX} ${mouthY}) scale(${scale * .91})" stroke="#250d23" stroke-width="3.6">${mouth(state.mouth)}</g>
      <g transform="translate(${hx} ${hy}) rotate(${angle}) scale(.92)" stroke="#1a0d2d" stroke-width="2.8">${hat(state.hat)}</g>
    </g>
  </svg>`;
  return svg.replaceAll('id="', 'id="' + id).replaceAll('url(#', 'url(#' + id);
}

// Each layer uses the same 160×160 coordinate system, including PNG export.
const ink = '#311a41';
const cream = '#fff2da';
const faces = [
  ['Кот', '#ffad43', 'cat', '#ff7756'],
  ['Панда', '#fff7f0', 'bear', '#443453'],
  ['Лиса', '#ff7548', 'cat', '#ae3543'],
  ['Медведь', '#bc794f', 'bear', '#774435'],
  ['Кролик', '#ffbfd6', 'rabbit', '#ff769d'],
  ['Коала', '#b2bde5', 'koala', '#ec9da9'],
  ['Тигр', '#ff9326', 'cat', '#59303a'],
  ['Котик', '#5b507f', 'cat', '#f193c8'],
];
const backgrounds = ['#52e1d4','#ffe36e','#ff8fa1','#a99cff','#72cafe','#91df76','#ffb55e','#ed9fff'];
const eyeNames = ['Искры','Подмигивание','Смех','Сонные','Сердечки','Звёзды','Удивление','Хитрый взгляд'];
const mouthNames = ['Улыбка','Язычок','Удивление','Ухмылка','Смех','Клыки','Серьёзный','Усы'];
const hats = [
  ['Без шапки',''],
  ['Корона','<path fill="#ffc637" d="M50 47 42 16 66 29 80 8 94 29 118 16 110 47Q80 40 50 47Z"/><path fill="#ff5571" d="M80 22l7 8-7 8-7-8Z"/><path d="M53 39l-3-12" stroke="#fff5a6"/>'],
  ['Бант','<g transform="translate(105 38) rotate(20)"><path fill="#ff437f" d="M0 0Q-38-33-27 5Q-24 25 0 5Q32 30 30-1Q29-29 0 0Z"/><circle r="9" fill="#ff96be"/></g>'],
  ['Волшебник','<path fill="#734dda" d="M42 50Q68 3 112 9L96 26 118 52Z"/><path d="M39 48Q77 36 121 48Q130 55 120 59Q82 51 39 59Q29 55 39 48Z" fill="#a579fc"/><path d="M74 19l4 8 9 3-9 3-4 9-4-9-9-3 9-3Z" fill="#ffe36f" stroke="none"/>'],
  ['Росток','<path d="M80 44Q78 14 107 15Q100 39 80 33M80 33Q52 34 51 13Q77 11 80 33" fill="#92f052"/>'],
  ['Кепка','<path fill="#2cacf5" d="M39 48Q54 1 95 19Q112 26 120 49Z"/><path d="M80 18Q91 24 86 44" fill="none"/><path d="M60 47Q114 34 135 52Q136 65 81 55Z" fill="#70e3ff"/>'],
  ['Цилиндр','<g transform="rotate(-8 80 46)"><path fill="#463359" d="M54 49 49 12H110L106 48Z"/><path fill="#ff6967" d="M53 35H107V46H53Z"/><rect x="39" y="44" width="82" height="9" rx="4" fill="#625079"/></g>'],
  ['Нимб','<ellipse cx="80" cy="20" rx="35" ry="9" stroke="#ffe44c" stroke-width="8" fill="none"/><ellipse cx="80" cy="19" rx="35" ry="9" stroke="#fffbda" stroke-width="2" fill="none"/>'],
];

export const parts = {
  face: ['Герой', faces.map(([name]) => name)],
  eyes: ['Глаза', eyeNames],
  mouth: ['Рот', mouthNames],
  hat: ['Убор', hats.map(([name]) => name)],
  bg: ['Фон', ['Мята','Лимон','Коралл','Лаванда','Небо','Лайм','Манго','Сирень']],
};

function pair(content) {
  return content + '<g transform="translate(160) scale(-1 1)">' + content + '</g>';
}

function ears(kind, fur, inside) {
  const outer = {
    cat: '<path d="M22 82Q15 9 33 18L71 47Z"/>',
    bear: '<circle cx="38" cy="52" r="23"/>',
    rabbit: '<ellipse cx="51" cy="41" rx="15" ry="35" transform="rotate(-15 51 41)"/>',
    koala: '<circle cx="30" cy="64" r="25"/>',
  }[kind];
  const inner = {
    cat: '<path d="M31 61 30 31 55 50Z"/>',
    bear: '<circle cx="38" cy="52" r="13"/>',
    rabbit: '<ellipse cx="51" cy="41" rx="8" ry="25" transform="rotate(-15 51 41)"/>',
    koala: '<circle cx="30" cy="64" r="15"/>',
  }[kind];
  return pair(`<g fill="${kind === 'bear' ? inside : fur}">${outer}</g><g fill="${kind === 'bear' ? fur : inside}" stroke="none">${inner}</g>`);
}

function eye(index, left) {
  const dot = '<ellipse rx="8" ry="11"/><circle cx="-2" cy="-4" r="3" fill="white"/>';
  return [
    dot,
    left ? dot : '<path d="M-8 1 6-4M-8 1 6 6" fill="none" stroke="#311a41"/>',
    '<path d="M-9 3Q0-12 9 3" stroke="#311a41" fill="none"/>',
    '<path d="M-9 0Q0 9 9 0" stroke="#311a41" fill="none"/>',
    '<path fill="#ff3269" stroke="#9b1e55" stroke-width="2" d="M0 10Q-18-3-8-9Q-4-12 0-6Q6-14 11-7Q16 0 0 10"/>',
    '<path fill="#ffd72d" stroke="#954523" stroke-width="2" d="M0-13 4-4 14-3 7 4 8 14 0 9-8 14-7 4-14-3-4-4Z"/>',
    '<circle r="12" fill="white" stroke="#311a41" stroke-width="3"/><circle r="5"/>',
    '<path d="M-10-3Q-7 13 6 4L9-3Z"/><path d="M-9-10 9-3" stroke="#311a41" />',
  ][index];
}

const mouths = [
  'M66 109Q74 117 80 108Q86 117 94 109',
  'M70 108Q71 133 83 126Q91 123 90 108Z',
  'M74 115a6 8 0 1 0 12 0a6 8 0 1 0-12 0',
  'M69 112Q85 117 94 105',
  'M64 108Q80 137 96 108Z',
  'M65 108l5 12 6-10H84l6 10 5-12Z',
  'M73 113H87',
  'M80 108Q67 99 58 115Q75 119 80 108Q85 119 102 115Q93 99 80 108Z',
];

export function avatar({ face, eyes, mouth, hat, bg }) {
  const [,fur,kind,inside] = faces[face];
  const muzzle = face === 2 ? 'M23 89Q57 89 80 106Q103 89 137 89Q134 137 80 138Q26 136 23 89' :
    'M41 115Q48 91 80 94Q112 91 119 115Q117 135 80 136Q43 135 41 115';
  const stripes = '<path d="M22 87 39 94 23 98M25 104 42 108 31 114M52 46 63 63 63 43" fill="#663744" stroke="none"/>';
  const mouthFill = ['none','#ff6588',ink,'none',ink,'white','none',ink][mouth];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="512" height="512">
    <circle cx="80" cy="80" r="80" fill="${backgrounds[bg]}"/>
    <path d="M8 64Q30 8 90 6L69 23Q37 25 8 64" fill="white" opacity=".35"/>
    <g stroke="${ink}" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round">
      <ellipse cx="80" cy="126" rx="49" ry="20" fill="${ink}" stroke="none" opacity=".23"/>
      ${ears(kind,fur,inside)}
      <path fill="${fur}" d="M20 92Q21 39 80 38Q139 39 140 92Q145 140 80 140Q15 140 20 92Z"/>
      <path d="M23 93Q31 128 80 129Q129 128 137 93Q140 137 80 137Q20 137 23 93" fill="${ink}" opacity=".16" stroke="none"/>
      <path fill="${cream}" stroke="none" d="${muzzle}"/>
      ${face===6 ? pair(stripes) : ''}
      ${face===1 ? pair('<ellipse cx="53" cy="83" rx="20" ry="23" fill="#655775" transform="rotate(22 53 83)" stroke="none"/>') : ''}
      ${pair('<ellipse cx="40" cy="103" rx="9" ry="5" fill="#ff7591" opacity=".72" stroke="none"/>')}
      <g fill="${ink}" stroke="none">
        <g transform="translate(55 83)">${eye(eyes,true)}</g>
        <g transform="translate(105 83) scale(-1 1)">${eye(eyes,false)}</g>
        ${kind==='koala' ? '<ellipse cx="80" cy="92" rx="10" ry="13"/>' : '<path d="M72 96Q80 91 88 96Q86 103 80 103Q74 103 72 96"/>'}
      </g>
      <path d="${mouths[mouth]}" fill="${mouthFill}" stroke-width="3.5"/>
      ${hats[hat][1]}
    </g>
  </svg>`;
}

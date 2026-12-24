const animals = new URLSearchParams(location.search).has('animals');
const { avatar, parts, examples } = await (animals
  ? import('./avatar-art.js')
  : import('./avatar-emoji.js?v=emoji2'));

const byId = (id) => document.getElementById(id);
const storage = animals ? 'dobble_avatar_preview_v1' : 'dobble_avatar_mix_v1';
const history = [];
let current = 'face';
let state = animals ? { face: 0, eyes: 1, mouth: 0, hat: 1, bg: 0 } : { ...examples[0][1] };
try {
  const saved = JSON.parse(localStorage.getItem(storage));
  for (const key of Object.keys(parts)) {
    if (Number.isInteger(saved?.[key]) && parts[key][1][saved[key]]) state[key] = saved[key];
  }
} catch {}

function apply(next) {
  if (Object.keys(parts).every(key => next[key] === state[key])) return;
  history.push(state);
  state = next;
  render();
}

function render() {
  byId('error').hidden = true;
  byId('portrait').setAttribute('aria-label', Object.keys(parts)
    .map(key => parts[key][1][state[key]]).join(', '));
  for (const id of ['portrait', 'mini', 'tiny']) byId(id).innerHTML = avatar(state);
  byId('undo').disabled = history.length === 0;
  for (const $tab of byId('parts').children) {
    const isActive = $tab.dataset.key === current;
    $tab.classList.toggle('active', isActive);
    $tab.setAttribute('aria-pressed', isActive);
  }
  byId('choices').replaceChildren();
  parts[current][1].forEach((label, i) => {
    const $btn = document.createElement('button');
    const next = { ...state, [current]: i };
    $btn.setAttribute('aria-label', label);
    $btn.setAttribute('aria-pressed', state[current] === i);
    $btn.innerHTML = avatar(next);
    $btn.onclick = () => { if (state[current] !== i) apply(next); };
    byId('choices').append($btn);
  });
  try { localStorage.setItem(storage, JSON.stringify(state)); } catch {}
}

// Any part goes with any other, so the numbers of options multiply
const counts = Object.values(parts).map(([, options]) => options.length);
byId('total').textContent = counts
  .reduce((total, count) => total * count, 1)
  .toLocaleString('ru-RU');
byId('formula').textContent = Object.values(parts)
  .map(([label, options]) => `${label.toLowerCase()} ${options.length}`)
  .join(' × ');

if (animals) {
  byId('switch').href = './avatar-test.html?v=game1';
  byId('switch').textContent = 'Собрать из эмоджи';
} else {
  byId('examples').hidden = false;
  for (const [label, preset] of examples) {
    const button = document.createElement('button');
    button.setAttribute('aria-label', label);
    button.innerHTML = avatar(preset);
    button.onclick = () => apply(preset);
    byId('examples').append(button);
  }
}

for (const [key, [label]] of Object.entries(parts)) {
  const $tab = document.createElement('button');
  $tab.className = 'settings-tab';
  $tab.textContent = label;
  $tab.dataset.key = key;
  $tab.onclick = () => { current = key; render(); };
  byId('parts').append($tab);
}
byId('random').onclick = () => {
  const next = {};
  for (const [key, [, options]] of Object.entries(parts)) {
    next[key] = Math.floor(Math.random() * options.length);
  }
  apply(next);
};
byId('undo').onclick = () => {
  if (history.length) state = history.pop();
  render();
};
// SVG rendered as an Image cannot load external files. Embed the card artwork
// only in the exported copy so thumbnails can share the original PNGs.
async function embedArtwork(element) {
  const response = await fetch(element.getAttribute('href'));
  if (!response.ok) throw new Error('Missing emoji');
  const blob = await response.blob();
  const data = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
  element.setAttribute('href', data);
}

byId('save').onclick = async () => {
  byId('save').disabled = true;
  byId('error').hidden = true;
  try {
    const copy = byId('portrait').firstElementChild.cloneNode(true);
    await Promise.all(Array.from(copy.querySelectorAll('image'), embedArtwork));
    const image = new Image();
    const svg = new XMLSerializer().serializeToString(copy);
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    canvas.getContext('2d').drawImage(image, 0, 0);
    const link = document.createElement('a');
    link.download = 'dobble-avatar.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  } catch {
    byId('error').hidden = false;
  } finally {
    byId('save').disabled = false;
  }
};
render();

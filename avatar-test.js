import { avatar, parts } from './avatar-art.js';

const byId = (id) => document.getElementById(id);
const storage = 'dobble_avatar_preview_v1';
const history = [];
let current = 'face';
let state = { face: 0, eyes: 1, mouth: 0, hat: 1, bg: 0 };
try {
  const saved = JSON.parse(localStorage.getItem(storage));
  for (const key of Object.keys(parts)) {
    if (Number.isInteger(saved?.[key]) && parts[key][1][saved[key]]) state[key] = saved[key];
  }
} catch {}

function apply(next) {
  history.push(state);
  state = next;
  render();
}

function render() {
  const svg = avatar(state);
  for (const id of ['portrait', 'mini', 'tiny']) byId(id).innerHTML = svg;
  byId('undo').disabled = history.length === 0;
  for (const $tab of byId('parts').children) {
    $tab.setAttribute('aria-pressed', $tab.dataset.key === current);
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

for (const [key, [label]] of Object.entries(parts)) {
  const $tab = document.createElement('button');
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
byId('save').onclick = async () => {
  const image = new Image();
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(avatar(state));
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  canvas.getContext('2d').drawImage(image, 0, 0);
  const $link = document.createElement('a');
  $link.download = 'dobble-avatar.png';
  $link.href = canvas.toDataURL('image/png');
  $link.click();
};
render();

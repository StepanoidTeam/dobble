// ===== Sounds =====
// Files by Kenney (CC0), prepared by scripts/build-sounds.sh. Every event has
// several variants, the first one is the default. Another one can be chosen on
// sounds-test.html, the game on this device uses it at once.
// Without a file (not loaded yet, or the variant is 0) AudioManager synthesizes
// the sound itself, if it can.

const STORAGE_KEY = 'dobble_sound_choice';
const VERSION = 'kenney1';

const three = (name) => [1, 2, 3].map((i) => `${name}-${i}.wav`);

// variants: one file or several, then every time a random one is played.
// volume: 1 is as loud as the file. delay: seconds.
// isVaried: the pitch is a little different every time.
export const SOUNDS = {
  click: { volume: 0.22, variants: ['click-1.wav', 'click-2.wav', 'click-3.wav'] },
  step: { volume: 0.4, isVaried: true, variants: [three('step-grass'), three('step-wood')] },
  correct: { volume: 0.45, variants: ['correct-1.wav', 'correct-2.mp3', 'correct-3.wav'] },
  wrong: { volume: 0.45, variants: ['wrong-1.wav', 'wrong-2.wav', 'wrong-3.mp3'] },
  hit: {
    volume: 0.8,
    delay: 0.07, // after the sound of the pair
    isVaried: true,
    variants: [three('punch'), three('wood'), three('plate')],
  },
  hurt: { volume: 0.8, isVaried: true, variants: [three('punch-heavy'), three('plate')] },
  throw: { volume: 0.45, isVaried: true, variants: ['throw-2.mp3', 'throw-1.mp3'] },
  gameover: { volume: 0.7, variants: ['win-1.mp3', 'win-2.mp3', 'win-3.mp3'] },
  defeat: { volume: 0.7, variants: ['lose-1.mp3', 'lose-2.mp3', 'lose-3.mp3'] },
  coin: { volume: 0.5, variants: ['coin-1.mp3', 'coin-2.mp3'] },
  unlock: { volume: 0.5, variants: ['unlock-1.wav', 'unlock-2.mp3'] },
  open: { volume: 0.5, variants: ['open-1.mp3', 'open-2.mp3'] },
  tick: { volume: 0.3, variants: ['tick-2.wav', 'tick-1.wav', 'tick-3.wav'] },
  prize: { volume: 0.6, variants: ['prize-1.mp3', 'prize-2.mp3', 'prize-3.mp3'] },
};

const buffers = new Map(); // file → AudioBuffer

function readChoice() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {};
  } catch {
    return {};
  }
}

// From 1. 0 is the old synthesized sound
export function getVariant(type) {
  const variant = readChoice()[type];
  const { variants } = SOUNDS[type];
  return Number.isInteger(variant) && variant >= 0 && variant <= variants.length ? variant : 1;
}

export function setVariant(type, variant) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readChoice(), [type]: variant }));
}

const getFiles = (type, variant) => [SOUNDS[type].variants[variant - 1] ?? []].flat();

async function loadFile(ctx, file) {
  if (buffers.has(file)) return;
  try {
    const res = await fetch(new URL(`../sounds/${file}?v=${VERSION}`, import.meta.url));
    if (!res.ok) throw new Error(res.status);
    buffers.set(file, await ctx.decodeAudioData(await res.arrayBuffer()));
  } catch (err) {
    console.warn('Sound is not loaded', file, err);
  }
}

export function loadSounds(ctx, types = Object.keys(SOUNDS)) {
  return Promise.all(
    types.flatMap((type) => getFiles(type, getVariant(type))).map((file) => loadFile(ctx, file)),
  );
}

// Returns false if there is nothing to play
export function playFile(ctx, type) {
  if (!SOUNDS[type]) return false;
  const files = getFiles(type, getVariant(type)).filter((file) => buffers.has(file));
  if (!files.length) return false;
  const { volume, delay = 0, isVaried } = SOUNDS[type];
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  source.buffer = buffers.get(files[Math.floor(Math.random() * files.length)]);
  if (isVaried) source.playbackRate.value = 0.94 + Math.random() * 0.12;
  gain.gain.value = volume;
  source.connect(gain);
  gain.connect(ctx.destination);
  source.start(ctx.currentTime + delay);
  return true;
}

import {
  CONFETTI_PRESETS,
  DEFAULT_CONFETTI_PRESET,
  launchConfetti,
} from './helpers/confetti.js';

const COPY_FEEDBACK_MS = 1600;
const $$ranges = [...$sliders.querySelectorAll('input[type="range"]')];
let preset = DEFAULT_CONFETTI_PRESET;

function getOptions() {
  return Object.fromEntries(
    $$ranges.map(($range) => [$range.name, $range.valueAsNumber]),
  );
}

function updateOutputs() {
  for (const $range of $$ranges) {
    $range.nextElementSibling.textContent = $range.value;
  }
}

function launch() {
  launchConfetti({ preset, ...getOptions(), speed: $slow.checked ? 0.25 : 1 });
}

function selectPreset(key) {
  preset = key;
  for (const $btn of $presets.children) {
    $btn.setAttribute('aria-pressed', $btn.dataset.preset === key);
  }
  for (const $range of $$ranges) {
    $range.value = CONFETTI_PRESETS[key][$range.name];
    // nothing is shot in the rain preset
    $range.disabled = key === 'rain' && $range.name === 'power';
  }
  updateOutputs();
  launch();
}

async function copyOptions() {
  const text = JSON.stringify({ preset, ...getOptions() });
  try {
    await navigator.clipboard.writeText(text);
    $copy.textContent = 'Скопировано!';
    setTimeout(() => ($copy.textContent = 'Скопировать'), COPY_FEEDBACK_MS);
  } catch {
    prompt('Настройки конфетти', text);
  }
}

function bindEvents() {
  $presets.addEventListener('click', (e) => {
    const $btn = e.target.closest('[data-preset]');
    if ($btn) selectPreset($btn.dataset.preset);
  });
  $sliders.addEventListener('input', updateOutputs);
  $sliders.addEventListener('change', launch);
  $reset.addEventListener('click', () => selectPreset(preset));
  $copy.addEventListener('click', copyOptions);
  $launch.addEventListener('click', launch);
}

bindEvents();
selectPreset(preset);

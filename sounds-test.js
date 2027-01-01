import { AudioManager } from './audio-manager.js';
import { SOUNDS, getVariant, loadSounds, setVariant } from './helpers/sounds.js';

const COPY_FEEDBACK_MS = 1600;
const NAMES = {
  click: 'Кнопка',
  step: 'Шаги по карте',
  correct: 'Верный символ',
  wrong: 'Ошибка',
  hit: 'Мой удар',
  hurt: 'Удар соперника',
  throw: 'Бросок дебафа',
  gameover: 'Победа',
  defeat: 'Поражение',
  coin: 'Монеты',
  unlock: 'Замок сундука',
  open: 'Сундук открылся',
  tick: 'Рулетка',
  prize: 'Приз',
};
const WITHOUT_OLD = ['unlock', 'open', 'prize']; // there was no sound before the files
const STEPS = 4;

function play(type) {
  AudioManager.play(type);
  // These are heard in a row in the game
  if (type !== 'tick' && type !== 'step') return;
  for (let i = 1; i < STEPS; i++) setTimeout(() => AudioManager.play(type), i * (type === 'step' ? 325 : 90 + i * 40));
}

function render() {
  $list.innerHTML = Object.entries(SOUNDS)
    .map(([type, { variants }]) => {
      const numbers = [...variants.keys()].map((i) => i + 1);
      if (!WITHOUT_OLD.includes(type)) numbers.push(0);
      return `<div class="sound"><b>${NAMES[type]}</b><nav>${numbers
        .map(
          (number) =>
            `<button data-type="${type}" data-variant="${number}" aria-pressed="${getVariant(type) === number}">${number || 'Старый'}</button>`,
        )
        .join('')}</nav></div>`;
    })
    .join('');
}

AudioManager.init();
AudioManager.enabled = true; // also when the sound of the game is off
render();

$list.addEventListener('click', async ({ target }) => {
  const $btn = target.closest('[data-type]');
  if (!$btn) return;
  const { type, variant } = $btn.dataset;
  AudioManager.resume();
  setVariant(type, Number(variant));
  render();
  await loadSounds(AudioManager.ctx, [type]);
  play(type);
});
$reset.addEventListener('click', () => {
  for (const type of Object.keys(SOUNDS)) setVariant(type, 1);
  render();
});
$copy.addEventListener('click', async () => {
  const text = Object.keys(SOUNDS)
    .map((type) => `${NAMES[type]}: ${getVariant(type) || 'старый'}`)
    .join('\n');
  try {
    await navigator.clipboard.writeText(text);
    $copy.textContent = 'Скопировано!';
    setTimeout(() => ($copy.textContent = 'Скопировать выбор'), COPY_FEEDBACK_MS);
  } catch {
    prompt('Выбор звуков', text);
  }
});

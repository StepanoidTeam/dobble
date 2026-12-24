// ===== Chest =====
// A full screen chest: a stream of possible rewards flies out of it, the last
// one stays in the rays. Test page: chest-test.html

import { t } from '../helpers/i18n.js';
import { launchConfetti } from '../helpers/confetti.js';
import { Random } from '../helpers/seeded-random.js';
import { renderEmojiHtml } from '../helpers/ui-utils.js';

const SHAKE_MS = 700;
const LID_MS = 320;
const STREAM_COUNT = 20;
// The stream is dense at first and slows down before the prize
const GAP_FIRST_MS = 70;
const GAP_LAST_MS = 330;
const FLIGHT_MS = 1000;
const PAUSE_MS = 350;
const PRIZE_MS = 900;

const CHEST_IMAGE = './images/campaign/nodes/treasure.png';

const CHEST_HTML = `
  <div class="chest-glow"></div>
  <div class="chest-rays"></div>
  <div class="chest-sky"></div>
  <button class="chest">
    <svg class="chest-inside" viewBox="0 0 256 256" aria-hidden="true">
      <g class="chest-lid-inside">
        <path fill="#ffc21a" stroke="#4a1c08" stroke-width="7" stroke-linejoin="round"
          d="M21 110C21 58 30 31 62 31H194C226 31 235 58 235 110Z" />
        <path fill="#5a1f12" stroke="#4a1c08" stroke-width="6"
          d="M45 110C45 74 52 51 74 51H182C204 51 211 74 211 110Z" />
        <path fill="none" stroke="#7d3019" stroke-width="4" d="M56 73H200M50 92H206" />
      </g>
      <path class="chest-mouth" fill="#3a1208" stroke="#4a1c08" stroke-width="7" stroke-linejoin="round"
        d="M21 93H235V122H21Z" />
      <ellipse class="chest-light" cx="128" cy="108" rx="98" ry="15" fill="#ffe566" />
    </svg>
    <img class="chest-lid" src="${CHEST_IMAGE}" alt="" draggable="false" />
    <span class="chest-stream"></span>
    <img class="chest-base" src="${CHEST_IMAGE}" alt="" draggable="false" />
  </button>
  <div class="chest-info" aria-live="polite">
    <h2 class="chest-title"></h2>
    <p class="chest-text"></p>
  </div>
  <button class="btn-primary btn-hero chest-btn"></button>
`;

function createItem({ icon }, className) {
  const $item = document.createElement('span');
  $item.className = className;
  $item.innerHTML = renderEmojiHtml(icon, 'classicSet');
  return $item;
}

// rewards: everything that may be inside, [{ icon, label, text }]
// prize: one of them, the caller has already picked it
// Resolves when the player takes the prize.
export async function openChest({ rewards, prize }) {
  const $screen = document.createElement('div');
  $screen.className = 'chest-screen';
  $screen.setAttribute('role', 'dialog');
  $screen.setAttribute('aria-modal', 'true');
  $screen.setAttribute('aria-label', t('map.chest'));
  $screen.innerHTML = CHEST_HTML;

  const find = (name) => $screen.querySelector(`.chest-${name}`);
  const $chest = $screen.querySelector('.chest');
  const $stream = find('stream');
  const $btn = find('btn');
  const $title = find('title');

  $chest.setAttribute('aria-label', t('chest.open'));
  $title.textContent = t('map.chest');
  $btn.textContent = t('chest.open');
  document.body.append($screen);

  await waitForClick($chest, $btn);
  $chest.disabled = true;
  $btn.classList.add('chest-btn--away');

  // A tap anywhere goes straight to the prize
  let isSkipped = false;
  let skip;
  const skipped = new Promise((resolve) => {
    skip = () => {
      isSkipped = true;
      resolve();
    };
  });
  $screen.addEventListener('pointerdown', skip);
  const pause = (ms) =>
    Promise.race([new Promise((resolve) => setTimeout(resolve, ms)), skipped]);

  $screen.classList.add('is-shaking');
  await pause(SHAKE_MS);
  $screen.classList.replace('is-shaking', 'is-open');
  await pause(LID_MS);

  // From the mouth of the chest to the middle of the sky
  const chestRect = $chest.getBoundingClientRect();
  const skyRect = find('sky').getBoundingClientRect();
  const height =
    chestRect.top + chestRect.height * 0.42 - (skyRect.top + skyRect.height / 2);

  let last = null;
  for (let i = 0; i < STREAM_COUNT && !isSkipped; i++) {
    // The same picture never flies twice in a row
    const reward = Random.sample(
      rewards.length > 1 ? rewards.filter((item) => item !== last) : rewards,
    );
    last = reward;
    flyAway($stream, reward, height);
    const progress = i / (STREAM_COUNT - 1);
    await pause(GAP_FIRST_MS + (GAP_LAST_MS - GAP_FIRST_MS) * progress ** 2);
  }
  await pause(PAUSE_MS);
  if (isSkipped) $stream.replaceChildren();

  const $prize = createItem(prize, 'chest-prize');
  $stream.append($prize);
  const rise = $prize.animate(
    [
      { translate: '0 0', scale: 0.2, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
      { translate: `0 ${-height * 1.08}px`, scale: 1.12, offset: 0.75, easing: 'ease-in-out' },
      { translate: `0 ${-height}px`, scale: 1 },
    ],
    { duration: PRIZE_MS, fill: 'forwards' },
  );
  await Promise.race([rise.finished, skipped]);
  rise.finish();
  $screen.removeEventListener('pointerdown', skip);

  $screen.classList.add('is-revealed');
  $title.textContent = prize.label;
  find('text').textContent = prize.text ?? '';
  $btn.textContent = t('chest.take');
  $btn.classList.remove('chest-btn--away');
  launchConfetti({ preset: 'burst' });

  await waitForClick($btn);
  $screen.remove();
}

function flyAway($stream, reward, height) {
  const $item = createItem(reward, 'chest-item');
  $stream.append($item);
  const x = (Random.random() - 0.5) * height * 0.7;
  const spin = (Random.random() - 0.5) * 50;
  $item
    .animate(
      [
        { translate: '0 0', scale: 0.2, rotate: '0deg', opacity: 1 },
        {
          translate: `${x * 0.6}px ${-height}px`,
          scale: 1,
          rotate: `${spin * 0.6}deg`,
          opacity: 1,
          offset: 0.6,
        },
        {
          translate: `${x}px ${-height * 1.6}px`,
          scale: 0.9,
          rotate: `${spin}deg`,
          opacity: 0,
        },
      ],
      { duration: FLIGHT_MS, easing: 'cubic-bezier(0.2, 0.6, 0.5, 1)' },
    )
    .finished.then(() => $item.remove(), () => {});
}

function waitForClick(...$$targets) {
  return new Promise((resolve) => {
    $$targets.forEach(($el) =>
      $el.addEventListener('click', resolve, { once: true }),
    );
  });
}

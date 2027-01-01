// ===== Chest =====
// A full screen chest: a symbol rises out of it and keeps changing, like in a
// slot machine. The last one is the prize. Test page: chest-test.html

import { AudioManager } from '../audio-manager.js';
import { t } from '../helpers/i18n.js';
import { launchConfetti } from '../helpers/confetti.js';
import { Random } from '../helpers/seeded-random.js';
import { renderEmojiHtml } from '../helpers/ui-utils.js';
import { playChestBurst } from './chest-burst.js';
import { createChestLock, unlockChest, KEY_ICON } from './chest-lock.js';
import { createImage } from '../abilities/effect-utils.js';

// The same times are in chest.css
const CHAINS_MS = 350; // the chains are still flying away when it squeezes
const SQUEEZE_MS = 750;
const POP_MS = 450;
// The symbol changes fast at first and slows down before the prize
const ROLL_COUNT = 19;
const GAP_FIRST_MS = 55;
const GAP_LAST_MS = 370;
const PAUSE_MS = 200;
const ROLL_SCALE = 0.62; // the prize grows to the full size

const CHEST_IMAGE = './images/campaign/chest.png';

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
    <span class="chest-beams"><i></i><i></i><i></i><i></i><i></i></span>
    <span class="chest-item"></span>
    <img class="chest-base" src="${CHEST_IMAGE}" alt="" draggable="false" />
  </button>
  <div class="chest-info" aria-live="polite">
    <h2 class="chest-title"></h2>
    <p class="chest-text"></p>
  </div>
  <button class="btn-primary btn-hero chest-btn"></button>
`;

// Every symbol that is shown on the way, the prize is the last one.
// The same symbol never comes twice in a row.
export function planRoll(rewards, prize, count = ROLL_COUNT) {
  const roll = [prize];
  while (roll.length < count) {
    const others = rewards.filter((reward) => reward !== roll[0]);
    roll.unshift(Random.sample(others.length ? others : rewards));
  }
  return roll;
}

function getGap(index) {
  const progress = index / (ROLL_COUNT - 2);
  return GAP_FIRST_MS + (GAP_LAST_MS - GAP_FIRST_MS) * progress ** 2.5;
}

// All the pictures are ready from the start, so they change without a flicker
function createPictures(rewards) {
  return new Map(
    rewards.map((reward) => {
      const $picture = document.createElement('span');
      $picture.className = 'chest-picture';
      $picture.hidden = true;
      $picture.innerHTML = renderEmojiHtml(reward.icon, 'classicSet');
      return [reward, $picture];
    }),
  );
}

// rewards: everything that may be inside, [{ icon, label, text }]
// prize: one of them, the caller has already picked it. Without it the player
// chooses one of the rewards himself.
// burst: what jumps out until the prize is shown, a key of CHEST_BURSTS
// Resolves with the prize when the player takes it.
export async function openChest(options) {
  const { rewards } = options;
  let { prize } = options;
  const $screen = document.createElement('div');
  $screen.className = 'chest-screen';
  $screen.setAttribute('role', 'dialog');
  $screen.setAttribute('aria-modal', 'true');
  $screen.setAttribute('aria-label', t('map.chest'));
  $screen.innerHTML = CHEST_HTML;

  const find = (name) => $screen.querySelector(`.chest-${name}`);
  const $chest = $screen.querySelector('.chest');
  const $item = find('item');
  const pictures = createPictures(rewards);
  $item.append(...pictures.values());
  const $btn = find('btn');
  const $title = find('title');

  $chest.setAttribute('aria-label', t('chest.open'));
  $title.textContent = t('map.chest');
  const $buttonKey = createImage(KEY_ICON, 'chest-button-key');
  $btn.append($buttonKey, t('chest.open'));
  const $lock = createChestLock();
  $chest.append($lock);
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

  // From the mouth of the chest to the middle of the sky. The offsets do not
  // depend on the running animations.
  const $sky = find('sky');
  const height =
    $chest.offsetTop +
    $chest.offsetHeight * 0.42 -
    ($sky.offsetTop + $sky.offsetHeight / 2);
  $screen.style.setProperty('--chest-height', `${height}px`);

  $screen.classList.add('is-unlocking');
  await unlockChest({ $lock, $buttonKey, $screen, pause });
  await pause(CHAINS_MS);

  $screen.classList.replace('is-unlocking', 'is-squeezed');
  await pause(SQUEEZE_MS);
  $screen.classList.replace('is-squeezed', 'is-open');
  AudioManager.play('open');
  const stopBurst = playChestBurst(options.burst ?? 'none', {
    $screen,
    rewards,
    from: {
      x: $chest.offsetLeft + $chest.offsetWidth / 2,
      y: $chest.offsetTop + $chest.offsetHeight * 0.4,
    },
    chestWidth: $chest.offsetWidth,
    height,
  });
  await pause(POP_MS);

  const isChoice = !prize;
  if (isChoice) prize = await choosePrize({ $sky, rewards, height });

  let $shown = null;
  const show = (reward) => {
    if ($shown) $shown.hidden = true;
    $shown = pictures.get(reward);
    $shown.hidden = false;
  };

  const roll = isChoice ? [prize] : planRoll(rewards, prize);
  const gaps = roll.slice(1).map((_, i) => getGap(i));
  const rise = $item.animate(
    [
      { translate: '0 0', scale: 0.15 },
      { scale: ROLL_SCALE * 0.8, offset: 0.25 },
      { translate: `0 ${-height}px`, scale: ROLL_SCALE },
    ],
    {
      duration: gaps.reduce((sum, gap) => sum + gap, 0) || 1,
      easing: 'cubic-bezier(0.25, 0.5, 0.5, 1)',
      fill: 'forwards',
    },
  );
  for (const [i, reward] of roll.entries()) {
    if (isSkipped) break;
    show(reward);
    if (!isChoice) AudioManager.play('tick');
    if (i < gaps.length) await pause(gaps[i]);
  }
  if (!isChoice) await pause(PAUSE_MS);
  $lock.remove();
  stopBurst();
  show(prize);
  rise.finish();
  $screen.removeEventListener('pointerdown', skip);

  $screen.classList.add('is-revealed');
  AudioManager.play('prize');
  $title.textContent = prize.label;
  find('text').textContent = prize.text ?? '';
  $btn.textContent = t('chest.take');
  $btn.classList.remove('chest-btn--away');
  launchConfetti({ preset: 'burst' });
  $item.animate([{ scale: ROLL_SCALE }, { scale: 1.25, offset: 0.55 }, { scale: 1 }], {
    duration: 500,
    easing: 'ease-out',
    fill: 'forwards',
  });

  await waitForClick($btn);
  $screen.remove();
  return prize;
}

// The rewards rise from the chest side by side, what to do is written above them
function choosePrize({ $sky, rewards, height }) {
  const $choose = document.createElement('h2');
  $choose.className = 'chest-choose';
  $choose.textContent = t('run.choose');
  $sky.append($choose);
  $sky.classList.add('chest-choices');
  return new Promise((resolve) => {
    rewards.forEach((reward, i) => {
      const $choice = document.createElement('button');
      $choice.className = 'chest-choice';
      $choice.innerHTML = renderEmojiHtml(reward.icon, 'classicSet', 'chest-choice-icon');
      const $label = document.createElement('b');
      $label.textContent = reward.label;
      const $text = document.createElement('small');
      $text.textContent = reward.text;
      $choice.append($label, $text);
      $choice.addEventListener('click', () => {
        $sky.replaceChildren();
        resolve(reward);
      });
      $sky.append($choice);
      const x = ((rewards.length - 1) / 2 - i) * $choice.offsetWidth;
      $choice.animate(
        [
          { transform: `translate(${x}px, ${height}px) scale(0.1)`, opacity: 0 },
          { opacity: 1, offset: 0.4 },
          { transform: 'none', opacity: 1 },
        ],
        {
          delay: i * 110,
          duration: 600,
          easing: 'cubic-bezier(0.2, 1.2, 0.4, 1)',
          fill: 'backwards',
        },
      );
    });
  });
}

function waitForClick(...$$targets) {
  return new Promise((resolve) => {
    $$targets.forEach(($el) =>
      $el.addEventListener('click', resolve, { once: true }),
    );
  });
}

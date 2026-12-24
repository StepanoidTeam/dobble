// ===== Chest Test Page =====
// Opens chests one after another. The rewards are the bonuses of the campaign.

import { initI18n, t } from './helpers/i18n.js';
import { stopConfetti } from './helpers/confetti.js';
import { Random } from './helpers/seeded-random.js';
import { BONUSES } from './campaign/bonuses.js';
import { openChest } from './campaign/chest.js';

await initI18n();

const rewards = Object.entries(BONUSES).map(([key, { icon }]) => ({
  icon,
  label: t(`run.bonus.${key}`),
  text: t(`run.bonusText.${key}`),
}));

// ===== What jumps out: to compare, until one is chosen =====
let burst = 'confetti';
const $$tabs = [...$bursts.children];

function selectBurst(key) {
  burst = key;
  $$tabs.forEach(($tab) => {
    const isActive = $tab.dataset.burst === key;
    $tab.classList.toggle('active', isActive);
    $tab.setAttribute('aria-pressed', isActive);
  });
}

$bursts.addEventListener('click', (e) => {
  const $tab = e.target.closest('[data-burst]');
  if ($tab) selectBurst($tab.dataset.burst);
});
selectBurst(burst);

while (true) {
  const prize = Random.sample(rewards);
  await openChest({
    rewards,
    prize,
    // Read at the moment of opening
    get burst() {
      return burst;
    },
  });
  stopConfetti();
  console.log(`🎁 taken: ${prize.icon} ${prize.label}`);
}

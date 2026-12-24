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

while (true) {
  const prize = Random.sample(rewards);
  await openChest({ rewards, prize });
  stopConfetti();
  console.log(`🎁 taken: ${prize.icon} ${prize.label}`);
}

import { CampaignMap } from './campaign/campaign-map.js';
import { BIOMES, LEVELS } from './campaign/journey.js';
import { launchConfetti, stopConfetti } from './helpers/confetti.js';
import { initI18n } from './helpers/i18n.js';

await initI18n();

// The levels have no fights yet: whoever has come has won
const map = new CampaignMap($map, {
  biomes: BIOMES,
  levels: LEVELS,
  hero: '😎',
  onArrive: (level) => {
    console.log('🗺️ arrived', level.id);
    if (!level.next.length) launchConfetti();
  },
});

$btnNewGame.addEventListener('click', () => {
  stopConfetti();
  map.playIntro();
});

map.playIntro();

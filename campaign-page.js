import { AudioManager } from './audio-manager.js';
import { Campaign } from './campaign/campaign.js';
import { initI18n } from './helpers/i18n.js';

await initI18n();
AudioManager.init();
new Campaign({ $map, $duel, $bar }).begin();

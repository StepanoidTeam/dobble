import { AudioManager } from './audio-manager.js';
import { Campaign } from './campaign/campaign.js';
import { initI18n } from './helpers/i18n.js';
import { initPress } from './helpers/press.js';
import { initTaps } from './helpers/taps.js';

await initI18n();
AudioManager.init();
initPress();
initTaps();
new Campaign({ $map, $duel, $bar }).begin();

// ===== Lab Abilities =====
// Prototypes for debuffs-test.html. The game does not know about them:
// to release one, move it to abilities/index.js.

import { ABILITIES } from '../index.js';
import * as Kiss from './kiss.js';
import * as Question from './question.js';
import * as Rain from './rain.js';
import * as Scissors from './scissors.js';
import * as Cookie from './cookie.js';
import * as Spider from './spider.js';
import * as Fire from './fire.js';
import * as Knight from './knight.js';
import * as Lock from './lock.js';

export const NEW_ABILITIES = {
  kiss: Kiss,
  question: Question,
  rain: Rain,
  scissors: Scissors,
  cookie: Cookie,
  spider: Spider,
  fire: Fire,
  knight: Knight,
  lock: Lock,
};
export const LAB_ABILITIES = { ...ABILITIES, ...NEW_ABILITIES };

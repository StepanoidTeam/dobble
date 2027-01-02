import test from 'node:test';
import assert from 'node:assert/strict';

// The abilities load some pictures at once
globalThis.document ??= { createElement: () => ({}) };
const { DuelBot } = await import('../duel/duel-bot.js');

function setup(bot) {
  const log = [];
  const level = { findMs: [60000, 60000], mistakeChance: 0, attackMs: null, guardMs: null };
  const names = ['aim', 'find', 'mistake', 'windup', 'attack', 'guard', 'debuff', 'weak', 'immune', 'boost'];
  const on = Object.fromEntries(names.map((name) => [name, (type) => log.push([name, type])]));
  const brain = new DuelBot({ debuffs: [], ...bot }, level, { ...on, canAttack: () => false });
  return { brain, log };
}

test('a weak spot works stronger and longer', () => {
  const usual = setup({}).brain;
  const weak = setup({ weak: ['rain'] });
  usual.takeDebuff('rain');
  weak.brain.takeDebuff('rain');
  assert.ok(weak.brain.speed < usual.speed);
  assert.ok(weak.brain.debuff.ms > usual.debuff.ms);
  assert.ok(weak.log.some(([name]) => name === 'weak'));
});

test('an immune rival feels his debuff only when it comes back from the mirror', () => {
  const { brain, log } = setup({ immune: ['freeze'] });
  brain.takeDebuff('freeze');
  assert.equal(brain.debuff, null);
  assert.deepEqual(log.at(-1), ['immune', 'freeze']);
  brain.takeDebuff('freeze', { isReflected: true });
  assert.equal(brain.debuff.type, 'freeze');
});

test('a debuff the rival likes makes him faster for a while', () => {
  const { brain, log } = setup({ boost: ['rain'] });
  brain.takeDebuff('rain');
  assert.equal(brain.debuff, null);
  assert.deepEqual(log.at(-1), ['boost', 'rain']);
  assert.ok(brain.speed > 1);
  brain.tick(6000);
  assert.equal(brain.speed, 1);
  brain.takeDebuff('rain', { isReflected: true });
  assert.ok(brain.speed < 1);
});

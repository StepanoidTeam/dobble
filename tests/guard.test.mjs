import test from 'node:test';
import assert from 'node:assert/strict';

const DURATION_MS = 1000;
const $stub = {
  before() {},
  remove() {},
  classList: { add() {}, remove() {} },
  getAnimations: () => [],
};

// Some debuffs create images as soon as they are imported
globalThis.document = { createElement: () => ({ ...$stub }) };
const { ABILITIES } = await import('../abilities/index.js');
const { AbilityPlayback, IMMUNITY_MS } = await import('../abilities/playback.js');
const { Guard } = await import('../abilities/support.js');

test('a guard put on during a debuff stops the attack waiting in the queue', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const key of ['first', 'second', 'third']) {
    ABILITIES[key] = { DURATION_MS, animate: () => () => {} };
    t.after(() => delete ABILITIES[key]);
  }

  const guard = new Guard(() => {});
  const stopped = [];
  const effects = new AbilityPlayback(() => $stub, () => {}, (type) => {
    if (!guard.intercept()) return false;
    stopped.push(type);
    return true;
  });

  effects.enqueue('first', {});
  effects.enqueue('second', {});
  effects.enqueue('third', {});
  guard.set('shield');
  assert.equal(effects.current.ability, ABILITIES.first);

  t.mock.timers.tick(DURATION_MS);
  t.mock.timers.tick(IMMUNITY_MS);
  // One guard stops one attack
  assert.deepEqual(stopped, ['second']);
  assert.equal(guard.key, null);
  assert.equal(effects.current.ability, ABILITIES.third);
});

test('the second guard waits until the first one has worked', () => {
  const guard = new Guard(() => {});
  assert.equal(guard.put('shield'), true);
  assert.equal(guard.put('mirror'), false);
  assert.equal(guard.intercept(), 'shield');
  assert.equal(guard.put('mirror'), true);
});

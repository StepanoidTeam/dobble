import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { BIOMES, BOSSES, LEVELS, getRival } from '../campaign/journey.js';
import { getEmojiImageUrl } from '../emojis/emoji-images.js';
import { renderAvatarHtml } from '../helpers/ui-utils.js';
import { renderPicture } from '../campaign/dialog.js';

// The abilities load some pictures at once
globalThis.document ??= { createElement: () => ({}) };
const { ABILITIES } = await import('../abilities/index.js');
const { BONUSES } = await import('../campaign/bonuses.js');

const root = new URL('../', import.meta.url);
const byId = new Map(LEVELS.map((level) => [level.id, level]));
const isFight = ({ type }) => ['duel', 'elite', 'boss'].includes(type);

test('every debuff of the game has its boss', () => {
  assert.deepEqual(BOSSES.map(({ attack }) => attack).sort(), Object.keys(ABILITIES).sort());
  assert.equal(BIOMES.length, BOSSES.length);
});

test('bosses have distinct portraits on the map, in dialogs, duels and notices', () => {
  assert.equal(new Set(BOSSES.map((boss) => boss.image)).size, BOSSES.length);
  for (const boss of BOSSES) {
    const { bot } = getRival(boss);
    assert.equal(bot.portrait.split('?')[0], `./images/campaign/${boss.image}.png`);
    const src = `src="${bot.portrait}"`;
    assert.ok(renderPicture(boss).includes(src), boss.id);
    for (const useImages of [true, false]) {
      assert.ok(renderAvatarHtml(bot.avatar, useImages, bot.portrait).includes(src), boss.id);
    }
  }
  assert.equal(getRival(byId.get('ladybug')).bot.portrait, null);
  for (const invalid of ['https://example.org/x.png', './images/campaign/bosses/../x.png?v=1']) {
    assert.doesNotMatch(renderAvatarHtml('🐞', false, invalid), /<img/);
  }
});

test('the roads of a fork are of the same kind', () => {
  assert.equal(byId.size, LEVELS.length);
  for (const { id, next } of LEVELS) {
    const roads = next.map((to) => byId.get(to));
    assert.ok(roads.every(Boolean), id);
    assert.equal(new Set(roads.map(isFight)).size, id === 'flame' ? 0 : 1, id);
    // Without a key there is always another camp
    assert.ok(!next.length || roads.some(({ type }) => type !== 'chest'), id);
  }
});

test('every road goes to the last boss through all the others', () => {
  const visit = (id, bosses) => {
    const { type, next } = byId.get(id);
    const count = bosses + (type === 'boss');
    return next.length ? next.flatMap((to) => visit(to, count)) : [count];
  };
  // Biomes are joined by their bosses, so one biome at a time is enough
  for (const { next } of BOSSES) {
    for (const id of next) {
      const ends = byId.get(id).next.flatMap((camp) => byId.get(camp).next);
      assert.equal(new Set(ends).size, 1);
    }
  }
  assert.ok(visit(BOSSES.at(-3).id, 0).every((count) => count === 3));
});

test('rivals get stronger and throw a few debuffs the player has met', () => {
  const fights = LEVELS.filter(isFight);
  for (const level of fights) {
    const { bot, level: skill } = getRival(level);
    const seen = BOSSES.slice(0, BIOMES.findIndex(({ id }) => id === level.biome));
    const known = BOSSES.slice(0, seen.length + 1).map(({ attack }) => attack);
    // A theme of a few debuffs: those already met and the one of this biome
    assert.ok(bot.debuffs.every((key) => known.includes(key)), level.id);
    assert.ok(bot.debuffs.length <= 4, level.id);
    if (skill.attackMs) assert.ok(bot.debuffs.length, level.id);
  }
  const speeds = fights.filter(({ type }) => type === 'duel').map((level) => getRival(level).level.findMs[0]);
  speeds.slice(1).forEach((ms, i) => assert.ok(ms < speeds[i]));
});

test('every rival has a weak spot, one of them can be hit with a trophy of this run', () => {
  for (const level of LEVELS.filter(isFight)) {
    const { bot } = getRival(level);
    const index = BIOMES.findIndex(({ id }) => id === level.biome);
    const trophies = BOSSES.slice(0, index).map(({ attack }) => attack);
    assert.ok(bot.weak.every((key) => Object.hasOwn(ABILITIES, key)), level.id);
    assert.ok(bot.immune.every((key) => Object.hasOwn(ABILITIES, key)), level.id);
    assert.ok(!bot.weak.some((key) => bot.immune.includes(key)), level.id);
    if (index) assert.ok(bot.weak.some((key) => trophies.includes(key)), level.id);
    // There is always something to take instead
    assert.ok(bot.immune.length <= 1 && bot.boost.length <= 1, level.id);
    const keys = [...bot.weak, ...bot.immune, ...bot.boost];
    assert.equal(new Set(keys).size, keys.length, level.id);
    assert.ok(bot.boost.every((key) => Object.hasOwn(ABILITIES, key)), level.id);
  }
});

test('all the pictures and texts are in place', () => {
  const hasFile = (path) => existsSync(new URL(path, root));
  for (const { id, image, icon } of LEVELS) {
    if (image) assert.ok(hasFile(`images/campaign/${image}.png`), id);
    if (icon) assert.ok(hasFile(decodeURIComponent(getEmojiImageUrl(icon, 'classicSet')).split('?')[0]), id);
  }
  for (const { id, scenery } of BIOMES) {
    assert.ok(hasFile(`campaign/art/island-${id}.svg`), id);
    for (const { picture } of scenery) {
      const path = /^[a-z-]+$/.test(picture)
        ? `campaign/art/${picture}.svg`
        : decodeURIComponent(getEmojiImageUrl(picture, 'classicSet')).split('?')[0];
      assert.ok(hasFile(path), path);
    }
  }
  const keys = [
    ...LEVELS.map(({ id, type }) =>
      type === 'boss' ? `map.boss.${id}` : ['duel', 'elite'].includes(type) ? `run.rival.${id}` : `map.${type}`),
    ...BOSSES.flatMap(({ attack }) => [`run.tip.${attack}`, `items.about.${attack}`, `ability.${attack}`]),
    ...BIOMES.map(({ id }) => `map.biome.${id}`),
    ...Object.keys(BONUSES).flatMap((key) => [`run.bonus.${key}`, `run.bonusText.${key}`]),
  ];
  for (const lang of ['ru', 'en', 'uk']) {
    const texts = JSON.parse(readFileSync(new URL(`i18n/${lang}.json`, root)));
    for (const key of keys) assert.ok(texts[key], `${lang}: ${key}`);
    for (const file of ['campaign', 'items', 'chest', 'unlock']) {
      const source = readFileSync(new URL(`campaign/${file}.js`, root), 'utf8');
      for (const [, key] of source.matchAll(/\bt\('([\w.]+)'/g)) assert.ok(texts[key], `${lang}: ${key}`);
    }
  }
});

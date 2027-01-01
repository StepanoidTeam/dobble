// ===== Campaign Map =====
// A tall seamless map: the player starts at the bottom, biomes follow each
// other, the final boss is at the top.

import { ABILITIES } from '../abilities/index.js';
import { AudioManager } from '../audio-manager.js';
import { t } from '../helpers/i18n.js';
import { renderAvatarHtml, renderEmojiHtml } from '../helpers/ui-utils.js';
import { renderPicture } from './dialog.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const IMAGES_WAIT_MS = 5000; // on a slow connection the flight starts anyway
const BOSS_LOOK_MS = 1100; // the boss is on the screen before the flight
const INTRO_MS = 9000;
const LANDING_START = 0.74; // share of the time when the flight begins to brake
const SPEED_UP_POWER = 2.4;
const STEP_MS = 1300;
const HOPS = 4;
const FIGHT_STOP = 0.7; // share of the road: the hero stops before the rival
const HOP_HEIGHT = 16;
const HERO_VIEW = 0.62; // where the hero stands on the screen, from the top
const SKY_SHARE = 0.45; // the sky moves slower than the islands
const CLOUDS = 25;
const FALLING_COUNT = 7; // leaves, snowflakes or sparks in every biome
const HERO_MARGINS = { top: 70, bottom: 100 }; // the hero is not seen well outside, px
const BACK_TO_HERO_MS = 700;
const BIOME_BLEND = 0.7; // rows on which one sky turns into another

// Smoothly speeds up, then lands softly. Both parts have the same speed where
// they meet: a * T^p + a * p * T^(p-1) * (1 - T) / 2 = 1
function flightEase(time) {
  const T = LANDING_START;
  const p = SPEED_UP_POWER;
  const a = 1 / (T ** p + (p * T ** (p - 1) * (1 - T)) / 2);
  if (time < T) return a * time ** p;
  const left = (1 - time) / (1 - T);
  return 1 - ((a * p * T ** (p - 1) * (1 - T)) / 2) * left ** 2;
}

// What a level gives or needs, next to its name
const LEVEL_ICONS = { duel: '🪙', elite: '🔑', chest: '🔒', rest: '❤️' };

const smooth = (time) => time * time * (3 - 2 * time);

export class CampaignMap {
  // onArrive(level) returns true if the hero has won the level. Otherwise he
  // goes back. canEnter(level) is asked before the hero sets off.
  constructor($map, { biomes, levels, hero, canEnter = () => true, onArrive, onRoute }) {
    this.canEnter = canEnter;
    this.$map = $map;
    this.biomes = biomes;
    this.levels = new Map(levels.map((level) => [level.id, level]));
    this.startId = levels[0].id;
    this.onArrive = onArrive;
    this.onRoute = onRoute;
    this.isBusy = false;
    this.wantedId = null; // tapped while the hero or the camera was on the way back
    this.render(hero);
    this.bindEvents();
    this.setRoute();
  }

  // ===== Render =====

  render(hero) {
    this.$sky = document.createElement('div');
    this.$sky.className = 'map-sky';
    this.$sky.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < CLOUDS; i++) {
      const $cloud = document.createElement('div');
      $cloud.className = 'map-cloud';
      // spread evenly without a visible pattern
      $cloud.style.left = `${((i * 61) % 100) - 18}%`;
      $cloud.style.top = `${((i + 0.5) / CLOUDS) * 100}%`;
      $cloud.style.setProperty('--size', `${130 + ((i * 47) % 110)}px`);
      $cloud.style.animationDelay = `${-i * 3.7}s`;
      this.$sky.append($cloud);
    }

    this.$scroll = document.createElement('div');
    this.$scroll.className = 'map-scroll';
    this.$world = document.createElement('div');
    this.$world.className = 'map-world';
    this.$roads = document.createElementNS(SVG_NS, 'svg');
    this.$roads.setAttribute('class', 'map-roads');
    this.$roads.setAttribute('aria-hidden', 'true');
    this.$world.append(this.$roads);

    this.roads = [];
    this.$$levels = new Map();
    for (const level of this.levels.values()) {
      for (const to of level.next) {
        const $road = document.createElementNS(SVG_NS, 'path');
        this.$roads.append($road);
        this.roads.push({ from: level.id, to, $road });
      }
    }
    this.renderBiomes();
    // From the bottom to the top, so Tab goes along the route
    for (const level of this.levels.values()) {
      const $level = document.createElement('button');
      $level.className = `map-level map-level--${level.type}`;
      $level.dataset.level = level.id;
      $level.dataset.biome = level.biome;
      $level.style.setProperty('--delay', `${-(level.row * 1.3 + level.x / 30)}s`);
      $level.innerHTML = `
        ${this.renderIsland(level)}
        <span class="map-icon">${renderPicture(level)}</span>
        <span class="map-label"></span>`;
      const $label = $level.querySelector('.map-label');
      $label.textContent = t(level.type === 'boss' ? `map.boss.${level.id}` : `map.${level.type}`);
      const icon = level.attack ? ABILITIES[level.attack].ICON : LEVEL_ICONS[level.type];
      if (icon) {
        $label.insertAdjacentHTML(
          'beforeend',
          renderEmojiHtml(icon, 'classicSet', 'map-attack'),
        );
      }
      this.$$levels.set(level.id, $level);
      this.$world.append($level);
    }

    this.$hero = document.createElement('div');
    this.$hero.className = 'map-hero';
    this.$hero.innerHTML = `<span class="map-hero-body">${renderAvatarHtml(hero.avatar, true, hero.avatarImage)}</span>`;
    this.$world.append(this.$hero);

    this.$scroll.append(this.$world);
    this.$toHero = document.createElement('button');
    this.$toHero.className = 'map-to-hero';
    this.$toHero.hidden = true;
    this.$toHero.setAttribute('aria-label', t('map.toHero'));
    this.$toHero.innerHTML = `
      <span class="map-to-hero-face">${renderAvatarHtml(hero.avatar, true, hero.avatarImage)}</span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v15M5 12l7 7 7-7" /></svg>`;

    this.$map.append(this.$sky, this.$scroll, this.$toHero);
    this.watchVisible();
  }

  // The map is very tall: everything far from the screen is not drawn
  watchVisible() {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          target.classList.toggle('map-far', !isIntersecting);
        }
      },
      { root: this.$scroll, rootMargin: '60% 0px' },
    );
    for (const $el of this.$$levels.values()) observer.observe($el);
    for (const { $el } of this.scenery) observer.observe($el);
  }

  renderIsland({ biome, type }) {
    const name = type === 'boss' && biome === 'park' ? 'park-boss' : biome;
    return `<span class="map-island" style="background-image: url('./campaign/art/island-${name}.svg')"></span>`;
  }

  renderBiomes() {
    this.scenery = [];
    for (const biome of this.biomes) {
      const $name = document.createElement('div');
      $name.className = 'map-biome-name';
      $name.textContent = t(`map.biome.${biome.id}`);
      this.scenery.push({ $el: $name, row: biome.row + 0.02, x: 50 });

      for (const { picture, row, x } of biome.scenery) {
        const $item = document.createElement('div');
        $item.className = 'map-scenery';
        const isDrawing = /^[a-z-]+$/.test(picture);
        $item.innerHTML = `${this.renderIsland({ biome: biome.id })}<span class="map-scenery-picture">${
          isDrawing
            ? `<img src="./campaign/art/${picture}.svg" alt="" draggable="false">`
            : renderEmojiHtml(picture, 'classicSet')
        }</span>`;
        $item.style.setProperty('--delay', `${-row * 1.7}s`);
        this.scenery.push({ $el: $item, row, x });
      }

      const next = this.biomes[this.biomes.indexOf(biome) + 1];
      const rows = (next?.row ?? biome.row + 3.3) - biome.row;
      for (let i = 0; i < FALLING_COUNT; i++) {
        const $bit = document.createElement('div');
        $bit.className = 'map-falling';
        $bit.dataset.biome = biome.id;
        if (biome.falling) $bit.innerHTML = renderEmojiHtml(biome.falling, 'classicSet');
        $bit.style.setProperty('--time', `${6 + ((i * 5) % 4)}s`);
        $bit.style.setProperty('--delay', `${-i * 2.3}s`);
        this.scenery.push({
          $el: $bit,
          row: biome.row + ((i + 0.8) / FALLING_COUNT) * rows,
          x: (i * 37 + 11) % 100,
        });
      }
    }
    for (const { $el } of this.scenery) {
      $el.setAttribute('aria-hidden', 'true');
      this.$world.append($el);
    }
  }

  // The colours of the sky meet the islands of their biome in the middle of the screen
  paintSky(rowToY) {
    const stops = [];
    for (const [index, { row, sky }] of this.biomes.entries()) {
      const next = this.biomes[index + 1];
      const toSky = (atRow) => {
        const scroll = rowToY(atRow) - this.viewHeight / 2;
        return Math.round(scroll * SKY_SHARE + this.viewHeight / 2);
      };
      stops.push(`${sky} ${toSky(row + BIOME_BLEND)}px`);
      if (next) stops.push(`${sky} ${toSky(next.row - BIOME_BLEND)}px`);
    }
    this.$sky.style.setProperty('--sky', `linear-gradient(${stops.reverse().join(', ')})`);
  }

  bindEvents() {
    this.$world.addEventListener('click', (event) => {
      const id = event.target.closest('.map-level')?.dataset.level;
      if (id) this.goTo(id);
    });
    // A tap skips the flight
    this.$scroll.addEventListener('pointerdown', () => {
      if (this.intro) this.intro.skipped = true;
    });
    this.$scroll.addEventListener(
      'scroll',
      () => {
        this.moveSky();
        this.updateToHero();
      },
      { passive: true },
    );
    this.$toHero.addEventListener('click', () => this.backToHero());
    new ResizeObserver(() => this.layout()).observe(this.$map);
  }

  layout(lookAtHero = false) {
    const width = this.$world.clientWidth;
    this.visibleHeight = this.$map.clientHeight;
    if (!width || !this.visibleHeight) return;
    // The address bar of the browser comes and goes while the player scrolls.
    // Then the map must stay where he has left it. The scrolled area keeps its
    // biggest height: if it changed with the bar, the end of the map would move,
    // the browser would scroll back, show the bar again, and so on in a circle.
    const isTurned = width !== this.lastWidth;
    this.lastWidth = width;
    this.viewHeight = isTurned
      ? this.visibleHeight
      : Math.max(this.viewHeight, this.visibleHeight);
    this.$scroll.style.height = `${this.viewHeight}px`;
    if (isTurned) this.baseHeight = this.viewHeight;
    const { baseHeight } = this;
    const rowGap = Math.min(420, Math.max(230, baseHeight * 0.44));
    const bottomGap = baseHeight * (1 - HERO_VIEW);
    const topGap = Math.max(210, baseHeight * 0.34);
    const topRow = Math.max(...[...this.levels.values()].map(({ row }) => row));
    const height = Math.round(topGap + topRow * rowGap + bottomGap);
    const rowToY = (row) => height - bottomGap - row * rowGap;

    this.points = new Map();
    for (const { id, row, x } of this.levels.values()) {
      const point = { x: (x / 100) * width, y: rowToY(row) };
      this.points.set(id, point);
      const $level = this.$$levels.get(id);
      $level.style.left = `${point.x}px`;
      $level.style.top = `${point.y}px`;
    }
    for (const { $el, row, x } of this.scenery) {
      $el.style.left = `${x}%`;
      $el.style.top = `${rowToY(row)}px`;
    }
    this.$world.style.height = `${height}px`;
    this.$roads.setAttribute('viewBox', `0 0 ${width} ${height}`);
    for (const { from, to, $road } of this.roads) {
      const a = this.points.get(from);
      const b = this.points.get(to);
      const bend = (a.y - b.y) * 0.5;
      $road.setAttribute(
        'd',
        `M${a.x} ${a.y}C${a.x} ${a.y - bend} ${b.x} ${b.y + bend} ${b.x} ${b.y}`,
      );
    }
    this.maxScroll = Math.max(0, height - this.viewHeight);
    this.$sky.style.height = `${Math.ceil(this.viewHeight + this.maxScroll * SKY_SHARE) + 2}px`;
    this.paintSky(rowToY);
    if (!this.isBusy) {
      this.placeHero(this.points.get(this.currentId));
      if (isTurned || lookAtHero) this.lookAt(this.points.get(this.currentId).y);
    }
    this.moveSky();
    this.updateToHero();
  }

  moveSky() {
    const y = Math.min(this.maxScroll, Math.max(0, this.$scroll.scrollTop));
    this.$sky.style.transform = `translate3d(0, ${-y * SKY_SHARE}px, 0)`;
  }

  lookAt(y) {
    this.$scroll.scrollTop = y - this.viewHeight * HERO_VIEW;
  }

  // ===== Back to the hero =====

  // The button is here only while the hero is out of sight
  updateToHero() {
    const point = this.points?.get(this.currentId);
    if (!point) return;
    const y = point.y - this.$scroll.scrollTop;
    const isAbove = y < HERO_MARGINS.top;
    const isBelow = y > this.visibleHeight - HERO_MARGINS.bottom;
    this.$toHero.hidden = this.isBusy || (!isAbove && !isBelow);
    this.$toHero.classList.toggle('map-to-hero--up', isAbove);
  }

  async backToHero() {
    if (this.isBusy) return;
    this.isBusy = true;
    this.updateToHero();
    // Also stops the map if it is still rolling after a swipe
    this.$map.classList.add('map--walking');
    // The roll ends only with the next frame, until then it overwrites scrollTop
    await this.animate(50, () => {});
    const from = this.$scroll.scrollTop;
    const { y } = this.points.get(this.currentId);
    const to = Math.min(this.maxScroll, Math.max(0, y - this.viewHeight * HERO_VIEW));
    const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    await this.animate(isCalm ? 0 : BACK_TO_HERO_MS, (share) => {
      this.$scroll.scrollTop = from + (to - from) * smooth(share);
    });
    this.$map.classList.remove('map--walking');
    this.$scroll.scrollTop = to;
    this.isBusy = false;
    this.layout();
    this.goToWanted();
  }

  placeHero({ x, y }, hop = 0) {
    this.$hero.style.transform = `translate3d(${x}px, ${y - hop}px, 0)`;
  }

  // ===== Route =====

  setRoute(route = [this.startId]) {
    this.route = [...route];
    this.renderRoute();
    this.layout(true);
  }

  get currentId() {
    return this.route.at(-1);
  }

  renderRoute() {
    const { next } = this.levels.get(this.currentId);
    // Levels which can still be reached from here
    const ahead = new Set();
    const visit = (id) => {
      if (ahead.has(id)) return;
      ahead.add(id);
      this.levels.get(id).next.forEach(visit);
    };
    visit(this.currentId);

    for (const [id, $level] of this.$$levels) {
      const state = this.route.includes(id)
        ? 'passed'
        : next.includes(id)
          ? 'open'
          : ahead.has(id)
            ? 'ahead'
            : 'missed';
      $level.dataset.state = state;
      $level.disabled = state !== 'open';
      if (id === this.currentId) $level.setAttribute('aria-current', 'step');
      else $level.removeAttribute('aria-current');
    }
    for (const { from, to, $road } of this.roads) {
      const step = this.route.indexOf(from);
      $road.dataset.state =
        step >= 0 && this.route[step + 1] === to
          ? 'passed'
          : from === this.currentId
            ? 'open'
            : ahead.has(from)
              ? 'ahead'
              : 'missed';
    }
  }

  // ===== Movement =====

  // step(share) runs every frame from 0 to 1
  animate(ms, step, isSkipped = () => false) {
    return new Promise((resolve) => {
      const startedAt = performance.now();
      const frame = (now) => {
        const share = isSkipped() || !ms ? 1 : Math.min(1, Math.max(0, (now - startedAt) / ms));
        step(share);
        if (share < 1) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
  }

  waitForImages() {
    // The flight begins at the top, the rest is loading on the way
    const images = [...this.$world.querySelectorAll('.map-level img')];
    return Promise.race([
      Promise.allSettled(images.map(($img) => $img.decode())),
      new Promise((resolve) => setTimeout(resolve, IMAGES_WAIT_MS)),
    ]);
  }

  // New game: from the final boss down to the hero
  async playIntro() {
    if (this.isBusy) return;
    this.setRoute();
    this.isBusy = true;
    this.intro = { skipped: matchMedia('(prefers-reduced-motion: reduce)').matches };
    const isSkipped = () => this.intro.skipped;
    this.$map.classList.add('map--intro');
    this.$scroll.scrollTop = 0;
    this.moveSky();

    await this.waitForImages();
    await this.animate(BOSS_LOOK_MS, () => {}, isSkipped);
    await this.animate(
      INTRO_MS,
      (share) => {
        this.$scroll.scrollTop = this.maxScroll * flightEase(share);
      },
      isSkipped,
    );
    this.intro = null;
    this.$map.classList.remove('map--intro');
    const start = this.points.get(this.startId);
    await this.animate(420, (share) => {
      this.placeHero(start, Math.sin(share * Math.PI) * HOP_HEIGHT * 2);
    });
    this.isBusy = false;
    this.wantedId = null; // this tap was for skipping the flight
    this.layout(); // the screen could have been turned during the flight
  }

  goToWanted() {
    const id = this.wantedId;
    this.wantedId = null;
    if (id) this.goTo(id);
  }

  async goTo(id) {
    if (this.isBusy) {
      this.wantedId = id;
      return;
    }
    if (!this.levels.get(this.currentId).next.includes(id)) return;
    const from = this.currentId;
    const level = this.levels.get(id);
    if (!this.canEnter(level)) return;
    this.isBusy = true;
    const isFight = ['duel', 'elite', 'boss'].includes(level.type);
    const stop = isFight ? FIGHT_STOP : 1;
    await this.walk(from, id, 0, stop);
    const isWin = await this.onArrive(level);
    this.wantedId = null; // only taps after the level count
    // The run could have ended while the level was played
    if (this.returnRoute) {
      this.setRoute(this.returnRoute);
      this.returnRoute = null;
    } else {
      if (isWin) {
        if (isFight) await this.walk(from, id, stop, 1);
        this.route.push(id);
        this.renderRoute();
      } else {
        await this.walk(from, id, stop, 0);
      }
    }
    this.isBusy = false;
    this.layout();
    this.onRoute?.(this.route);
    this.goToWanted();
  }

  // The end of the run: after the level the hero stands where this route ends
  returnTo(route) {
    this.returnRoute = route;
  }

  // The hero hops along the road, the camera follows him
  async walk(from, to, startShare, endShare) {
    const { $road } = this.roads.find((road) => road.from === from && road.to === to);
    const length = $road.getTotalLength();
    const scrollFrom = this.$scroll.scrollTop;
    const part = Math.abs(endShare - startShare);
    const hops = Math.max(1, Math.round(HOPS * part));
    let landings = 0;
    this.$map.classList.add('map--walking');
    await this.animate(STEP_MS * part, (time) => {
      if (Math.floor(time * hops) > landings) {
        landings = Math.floor(time * hops);
        AudioManager.play('step');
      }
      const share = smooth(time);
      const point = $road.getPointAtLength(length * (startShare + (endShare - startShare) * share));
      this.placeHero(point, Math.abs(Math.sin(time * Math.PI * hops)) * HOP_HEIGHT);
      const target = this.points.get(endShare === 0 ? from : to).y;
      const scrollTo = Math.max(0, target - this.viewHeight * HERO_VIEW);
      this.$scroll.scrollTop = scrollFrom + (scrollTo - scrollFrom) * share;
    });
    this.$map.classList.remove('map--walking');
  }
}

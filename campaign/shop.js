// ===== Shop =====
// The window stays open while the player buys. Something too expensive only
// shakes, a purchase flies out of the coins and shows itself.

import { AudioManager } from '../audio-manager.js';
import { t } from '../helpers/i18n.js';
import { renderEmojiHtml } from '../helpers/ui-utils.js';
import { showDialog } from './dialog.js';

const COIN = '🪙';
const MAX_FLYING_COINS = 8;
const COINS_PER_FLYING = 4;
const COIN_FLIGHT_MS = 480;
const COIN_GAP_MS = 60;
const SHOW_MS = 1500; // the purchase stays in the middle of the screen

const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const getCenter = ($el) => {
  const { left, top, width, height } = $el.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
};

function shake($el, distance = 9) {
  $el.animate(
    [0, -1, 1, -0.75, 0.75, -0.4, 0].map((share) => ({ translate: `${share * distance}px 0` })),
    { duration: isCalm() ? 0 : 400, easing: 'ease-out' },
  );
}

// ===== Coins =====

function countDown($count, from, to, ms) {
  const startedAt = performance.now();
  const frame = (now) => {
    const share = Math.min(1, Math.max(0, (now - startedAt) / ms));
    $count.textContent = Math.round(from + (to - from) * share);
    if (share < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function showSpent($wallet, price) {
  const $spent = document.createElement('span');
  $spent.className = 'shop-spent';
  $spent.textContent = `−${price}`;
  $wallet.append($spent);
  $spent
    .animate(
      [
        { opacity: 0, transform: 'translateY(8px) scale(0.6)' },
        { opacity: 1, transform: 'translateY(0) scale(1.2)', offset: 0.2 },
        { opacity: 1, transform: 'translateY(0) scale(1)', offset: 0.7 },
        { opacity: 0, transform: 'translateY(-14px) scale(1)' },
      ],
      { duration: 1400, easing: 'ease-out' },
    )
    .finished.then(() => $spent.remove());
}

// Resolves when the last coin has reached the goods
async function flyCoins($from, $to, price) {
  if (isCalm()) return;
  const from = getCenter($from);
  const to = getCenter($to);
  const count = Math.min(MAX_FLYING_COINS, Math.ceil(price / COINS_PER_FLYING));
  await Promise.all(
    Array.from({ length: count }, async (_, i) => {
      const $coin = document.createElement('span');
      $coin.className = 'shop-coin';
      $coin.innerHTML = renderEmojiHtml(COIN, 'classicSet');
      document.body.append($coin);
      const side = (i % 2 ? 1 : -1) * (20 + i * 7);
      const at = (x, y, scale, opacity) => ({
        transform: `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${scale})`,
        opacity,
      });
      await $coin.animate(
        [
          at(from.x, from.y, 0.5, 0),
          at(from.x + side, from.y + (to.y - from.y) * 0.25, 1.15, 1),
          at(to.x, to.y, 0.6, 1),
        ],
        {
          duration: COIN_FLIGHT_MS,
          delay: i * COIN_GAP_MS,
          easing: 'ease-in-out',
          fill: 'both',
        },
      ).finished;
      $coin.remove();
    }),
  );
}

// ===== Purchase =====

// Closes by itself or by a tap
async function showPurchase({ icon, label, price }) {
  const $screen = document.createElement('div');
  $screen.className = 'shop-purchase';
  $screen.setAttribute('role', 'status');
  $screen.innerHTML = `
    <div class="shop-purchase-light">
      <span class="chest-glow"></span>
      <span class="chest-rays"></span>
      <span class="shop-purchase-icon">${renderEmojiHtml(icon, 'classicSet')}</span>
    </div>
    <h2></h2>
    <p class="shop-purchase-price">−${price}${renderEmojiHtml(COIN, 'classicSet')}</p>`;
  $screen.querySelector('h2').textContent = label;
  document.body.append($screen);
  await new Promise((resolve) => {
    const timer = setTimeout(resolve, SHOW_MS);
    $screen.addEventListener('click', () => {
      clearTimeout(timer);
      resolve();
    });
  });
  await $screen.animate([{ opacity: 1 }, { opacity: 0, scale: 0.92 }], {
    duration: 180,
    easing: 'ease-in',
    fill: 'forwards',
  }).finished;
  $screen.remove();
}

// goods: [{ key, icon, price, label, text }]. getCoins(): how many are left.
// buy(item) takes the coins and gives the thing at once: nothing is lost if
// the page is closed during the animation.
export function showShop({ picture, goods, getCoins, buy }) {
  const sold = new Set();
  const cards = new Map(); // item → button
  let isBuying = false;

  const canBuy = (item) => !sold.has(item) && item.price <= getCoins();

  function renderGoods() {
    for (const [item, $card] of cards) {
      // Not disabled: a tap on it must shake
      $card.setAttribute('aria-disabled', String(!canBuy(item)));
      $card.classList.toggle('shop-sold', sold.has(item));
      if (sold.has(item)) $card.querySelector('.campaign-tag').textContent = '✓';
    }
  }

  function refuse(item, $card, $wallet) {
    shake($card);
    AudioManager.play('wrong');
    if (sold.has(item)) return;
    // What is the matter: the price is higher than what you have
    shake($wallet, 5);
    for (const $el of [$card.querySelector('.campaign-tag'), $wallet]) {
      $el.animate([{ color: '#ff6a5c' }, { color: '#ff6a5c', offset: 0.7 }, {}], {
        duration: 700,
      });
    }
  }

  async function choose(item, $card, $wallet) {
    if (isBuying) return;
    if (!canBuy(item)) {
      refuse(item, $card, $wallet);
      return;
    }
    isBuying = true;
    const before = getCoins();
    buy(item);
    sold.add(item);
    const $tag = $card.querySelector('.campaign-tag');
    AudioManager.play('coin');
    showSpent($wallet, item.price);
    countDown($wallet.querySelector('b'), before, getCoins(), COIN_FLIGHT_MS);
    await flyCoins($wallet, $tag, item.price);
    renderGoods();
    AudioManager.play('correct');
    await showPurchase(item);
    $tag.animate([{ scale: 0 }, { scale: 1.6, offset: 0.6 }, { scale: 1 }], {
      duration: isCalm() ? 0 : 320,
      easing: 'ease-out',
    });
    isBuying = false;
  }

  return showDialog({
    picture,
    title: t('map.shop'),
    rewards: [{ icon: COIN, text: getCoins() }],
    className: 'campaign-shop',
    options: [
      ...goods.map((item) => ({
        value: item.key,
        icon: item.icon,
        label: item.label,
        text: item.text,
        tag: { icon: COIN, text: item.price },
        onRender: ($card) => cards.set(item, $card),
        onClick: ($card, $dialog) =>
          choose(item, $card, $dialog.querySelector('.campaign-rewards > span')),
      })),
      {
        value: 'leave',
        label: t('run.leave'),
        isMain: true,
        onRender: renderGoods,
        canClose: () => !isBuying,
      },
    ],
  });
}

import test from 'node:test';
import assert from 'node:assert/strict';

const on = {};
globalThis.window = { scrollY: 0 };
globalThis.MouseEvent = class {
  constructor(type, init) {
    Object.assign(this, { type }, init);
  }
};
globalThis.document = {
  activeElement: null,
  addEventListener: (type, callback) => (on[type] = callback),
};
const { initTaps } = await import('../helpers/taps.js');
initTaps();

function setup({ isDisabled = false } = {}) {
  const $list = { scrollTop: 0, parentElement: null };
  const $btn = {
    isConnected: true,
    clicks: 0,
    parentElement: $list,
    scrollTop: 0,
    matches: () => isDisabled,
    dispatchEvent: () => $btn.clicks++,
  };
  const target = { closest: () => $btn };
  let prevented = 0;
  const touch = (type, id, x, { time = 1000, cancelable = true } = {}) =>
    on[type]({
      timeStamp: time,
      cancelable,
      preventDefault: () => prevented++,
      changedTouches: [{ identifier: id, clientX: x, clientY: 0, target }],
    });
  return { $btn, $list, touch, getPrevented: () => prevented };
}

test('a tap counts when the finger slides a little, a swipe does not', () => {
  const { $btn, touch } = setup();
  touch('touchstart', 1, 0);
  touch('touchend', 1, 20);
  assert.equal($btn.clicks, 1);
  touch('touchstart', 1, 0);
  touch('touchend', 1, 80);
  assert.equal($btn.clicks, 1);
});

test('two fingers at once are two taps', () => {
  const { $btn, touch } = setup();
  touch('touchstart', 1, 0);
  touch('touchstart', 2, 100);
  touch('touchend', 2, 100);
  touch('touchend', 1, 0);
  assert.equal($btn.clicks, 2);
});

test('a symbol that has gone and a disabled button are not tapped', () => {
  const { $btn, touch } = setup();
  touch('touchstart', 1, 0);
  $btn.isConnected = false;
  touch('touchend', 1, 0);
  assert.equal($btn.clicks, 0);

  const disabled = setup({ isDisabled: true });
  disabled.touch('touchstart', 1, 0);
  disabled.touch('touchend', 1, 0);
  assert.equal(disabled.$btn.clicks, 0);
});

test('the click of the browser does not come after the tap', () => {
  const { touch, getPrevented } = setup();
  touch('touchstart', 1, 0);
  touch('touchend', 1, 0);
  assert.equal(getPrevented(), 1);
});

test('a touch that has hardly scrolled the page is a tap, a scroll is not', () => {
  const { $btn, $list, touch } = setup();
  touch('touchstart', 1, 0);
  $list.scrollTop = 10;
  touch('touchend', 1, 12, { time: 1150, cancelable: false });
  assert.equal($btn.clicks, 1);
  touch('touchstart', 1, 0);
  $list.scrollTop = 60;
  touch('touchend', 1, 12, { time: 1150, cancelable: false });
  assert.equal($btn.clicks, 1);
  touch('touchstart', 1, 0);
  touch('touchend', 1, 12, { time: 2000, cancelable: false });
  assert.equal($btn.clicks, 1);
});

test('a touch stops a page that rolls fast, but taps when it rolls slowly', () => {
  const { $btn, $list, touch } = setup();
  const scroll = (top, timeStamp) => {
    $list.scrollTop = top;
    on.scroll({ target: $list, timeStamp });
  };
  scroll(0, 960);
  scroll(50, 980);
  touch('touchstart', 1, 0);
  touch('touchend', 1, 0);
  assert.equal($btn.clicks, 0);
  scroll(54, 1990);
  scroll(56, 2000);
  touch('touchstart', 1, 0, { time: 2010 });
  touch('touchend', 1, 0, { time: 2060 });
  assert.equal($btn.clicks, 1);
});

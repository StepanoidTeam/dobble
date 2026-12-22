import test from 'node:test';
import assert from 'node:assert/strict';

class Element {
  constructor() {
    this.attributes = new Map();
    this.children = [];
    this.classes = new Set();
    this.style = { setProperty: (key, value) => { this.style[key] = value; } };
    this.classList = { toggle: (name, on) => on ? this.classes.add(name) : this.classes.delete(name) };
    this.events = {};
  }
  getAttribute(key) { return this.attributes.get(key) ?? null; }
  setAttribute(key, value) { this.attributes.set(key, String(value)); }
  hasAttribute(key) { return this.attributes.has(key); }
  appendChild(child) { this.children.push(child); }
  replaceChildren(...children) { this.children = children; }
  addEventListener(name, cb) { this.events[name] = cb; }
}
let Component;
globalThis.HTMLElement = Element;
globalThis.document = { createElement: () => new Element() };
globalThis.customElements = { define: (name, component) => { Component=component; } };
await import('../components/input-range.js');

function create(attrs) {
  const slider = new Component();
  Object.entries(attrs).forEach(([key, value])=>slider.setAttribute(key,value));
  slider.connectedCallback();
  return slider;
}

test('discrete range displays a dot for every valid value and tracks the native thumb', () => {
  const slider = create({ min:2, max:6, step:1, value:4, discrete:'', 'data-label-id':'players-label' });
  const input = slider.children[0], ticks = slider.children[1];
  assert.equal(input.type,'range');
  assert.equal(input.getAttribute('aria-labelledby'),'players-label');
  assert.equal(ticks.getAttribute('aria-hidden'),'true');
  assert.deepEqual(ticks.children.map(dot=>dot.style.left),['0%','25%','50%','75%','100%']);
  assert.equal(input.style['--range-progress'],'50%');
  assert.deepEqual(ticks.children.map(dot=>dot.classes.has('range-tick-filled')),[true,true,false,false,false]);
  assert.ok(ticks.children[2].classes.has('range-tick-selected'));
  slider.value=6;
  assert.ok(ticks.children[4].classes.has('range-tick-selected'));
  assert.equal(input.style['--range-progress'],'100%');
  input.value=3;
  input.events.input();
  assert.ok(ticks.children[1].classes.has('range-tick-selected'));
  slider.connectedCallback();
  assert.equal(slider.children.length,2);
});

test('setting min/max/step redraws exact ticks and continuous sliders stay uncluttered', () => {
  const slider=create({ min:3,max:8,step:1,value:5,discrete:'' });
  assert.equal(slider.children[1].children.length,6);
  slider.min=4;
  slider.max=10;
  slider.step=2;
  assert.deepEqual(slider.children[1].children.map(dot=>dot.style.left),['0%','33.33%','66.67%','100%']);
  slider.max=100;
  assert.equal(slider.children[1].children.length,0);
  const smooth=create({min:0,max:360,step:5,value:40});
  assert.equal(smooth.children.length,1);
});

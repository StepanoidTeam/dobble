import { decks } from './deck-candidates.js';

const byId = (id) => document.getElementById(id);
const storage = 'dobble_deck_review_v1';
let saved;
try { saved = JSON.parse(localStorage.getItem(storage)); } catch {}
let active = Object.hasOwn(decks, saved?.active) ? saved.active : 'animals';
let selection = saved?.selection ?? {};
let items;
let selected;
let feedback;

function sync() {
  const count = selected.size;
  byId('count').textContent = count + ' из ' + items.length;
  byId('target').textContent = count === 57 ? 'Готово · 8 на карте' :
    count > 57 ? 'До 57 убрать ещё ' + (count - 57) : 'До 57 добавить ещё ' + (57 - count);
  byId('bar').style.width = Math.min(100, count / 57 * 100) + '%';
  for (const $el of byId('groups').querySelectorAll('[data-symbol]')) {
    $el.setAttribute('aria-pressed', selected.has($el.dataset.symbol));
  }
  for (const $btn of byId('groups').querySelectorAll('[data-group]')) {
    const group = decks[active].groups[$btn.dataset.group].split(' ');
    $btn.textContent = group.every((e) => selected.has(e)) ? 'Убрать все' : 'Выбрать все';
  }
  byId('copy').disabled = !count;
  byId('copy').textContent = 'Скопировать';
  selection[active] = items.filter((symbol) => selected.has(symbol));
  try { localStorage.setItem(storage, JSON.stringify({active, selection})); } catch {}
}

function render() {
  const { groups } = decks[active];
  items = Object.values(groups).join(' ').split(' ');
  selected = new Set((selection[active] ?? items).filter((symbol) => items.includes(symbol)));
  for (const $tab of byId('categories').children) {
    $tab.setAttribute('aria-pressed', $tab.dataset.key === active);
  }
  byId('groups').replaceChildren();
  for (const [label, symbols] of Object.entries(groups)) {
    const $section = document.createElement('section');
    $section.innerHTML = '<div class="group-header"><h2></h2><button></button></div><div class="grid"></div>';
    $section.querySelector('h2').textContent = label;
    const $group = $section.querySelector('button');
    $group.dataset.group = label;
    const group = symbols.split(' ');
    $group.onclick = () => {
      const remove = group.every((symbol) => selected.has(symbol));
      for (const symbol of group) remove ? selected.delete(symbol) : selected.add(symbol);
      sync();
    };
    for (const symbol of group) {
      const $btn = document.createElement('button');
      $btn.dataset.symbol = symbol;
      $btn.textContent = symbol;
      $btn.onclick = () => {
        if (!selected.delete(symbol)) selected.add(symbol);
        sync();
      };
      $section.lastElementChild.append($btn);
    }
    byId('groups').append($section);
  }
  sync();
}

for (const [key, { label }] of Object.entries(decks)) {
  const $btn = document.createElement('button');
  $btn.dataset.key = key;
  $btn.textContent = label;
  $btn.onclick = () => { active = key; render(); };
  byId('categories').append($btn);
}

byId('all').onclick = () => { selected = new Set(items); sync(); };
byId('none').onclick = () => { selected.clear(); sync(); };
byId('copy').onclick = async () => {
  const result = decks[active].label + ' (' + selected.size + ')\n' + selection[active].join(' ');
  try {
    await navigator.clipboard.writeText(result);
    byId('copy').textContent = 'Скопировано!';
    clearTimeout(feedback);
    feedback = setTimeout(() => { byId('copy').textContent = 'Скопировать'; }, 1600);
  } catch {
    byId('exportText').value = result;
    byId('exportDialog').showModal();
    byId('exportText').select();
  }
};
render();

const LANG_STORAGE_KEY = 'dobble_lang';
const DEFAULT_LANG = 'ru';
const SUPPORTED_LANGS = [
  { key: 'uk', label: 'УКР', name: 'Українська' },
  { key: 'ru', label: 'РУС', name: 'Русский' },
  { key: 'en', label: 'ENG', name: 'English' },
];

let currentLang = DEFAULT_LANG;
let translations = {};

async function loadTranslations(lang) {
  const res = await fetch(`./i18n/${lang}.json?v=abilitymode1`);
  return res.json();
}

function applyTranslations() {
  document.querySelectorAll('[data-i18n]').forEach(($el) => {
    const key = $el.dataset.i18n;
    if (translations[key]) {
      $el.textContent = translations[key];
      if ($el.hasAttribute('data-text')) $el.dataset.text = translations[key];
    }
  });
  for (const attr of ['placeholder', 'aria-label']) {
    document.querySelectorAll(`[data-i18n-${attr}]`).forEach(($el) => {
      const key = $el.getAttribute(`data-i18n-${attr}`);
      if (translations[key]) $el.setAttribute(attr, translations[key]);
    });
  }
  document.documentElement.lang = currentLang;
}

export function t(key, params) {
  let text = translations[key] || key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      text = text.replace(`{${k}}`, v);
    }
  }
  return text;
}

export function getLang() {
  return currentLang;
}

export function getSupportedLangs() {
  return SUPPORTED_LANGS;
}

export async function setLang(lang, onApplied) {
  if (!SUPPORTED_LANGS.find((l) => l.key === lang)) return;
  translations = await loadTranslations(lang);
  currentLang = lang;
  localStorage.setItem(LANG_STORAGE_KEY, lang);
  applyTranslations();
  if (onApplied) onApplied();
}

export async function initI18n(onApplied) {
  const saved = localStorage.getItem(LANG_STORAGE_KEY);
  const preferred = navigator.language.split('-')[0] === 'uk' ? 'uk' : DEFAULT_LANG;
  const lang = SUPPORTED_LANGS.some((l) => l.key === saved) ? saved : preferred;
  await setLang(lang, onApplied);
}

const UNITS = [
  ['year', 365 * 24 * 60 * 60_000],
  ['month', 30 * 24 * 60 * 60_000],
  ['day', 24 * 60 * 60_000],
  ['hour', 60 * 60_000],
  ['minute', 60_000],
];

// «5 минут назад» in the language of the game
export function timeAgo(timestamp, lang, now = Date.now()) {
  const passed = Math.max(0, now - timestamp);
  const [unit, size] = UNITS.find(([, ms]) => passed >= ms) || UNITS.at(-1);
  const amount = Math.max(1, Math.floor(passed / size));
  return new Intl.RelativeTimeFormat(lang).format(-amount, unit);
}

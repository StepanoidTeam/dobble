// ===== Safe HTML =====
// Names, avatars and scores come from the database, where a player can write
// anything. They must go through these before they get into innerHTML.

const ENTITIES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ENTITIES[char]);
}

export function toSafeNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

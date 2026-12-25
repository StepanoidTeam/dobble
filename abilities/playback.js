import { ABILITIES } from './index.js';
import { t } from '../helpers/i18n.js';
import { renderAvatarHtml, renderEmojiHtml } from '../helpers/ui-utils.js';

export const IMMUNITY_MS = 1500;

// Effects spin and recolour the whole circle. Its shadow must stay still,
// so for that time a separate element casts it.
function detachShadow($circle) {
  const $shadow = document.createElement('div');
  $shadow.className = 'card-shadow';
  $circle.before($shadow);
  $circle.classList.add('shadow-detached');
  return () => {
    $shadow.remove();
    $circle.classList.remove('shadow-detached');
  };
}

// Shared by multiplayer and the offline animation test page.
export class AbilityPlayback {
  queue = [];
  current = null;
  immune = false;
  animations = [];

  // tryGuard(type, sender) returns true if a guard has stopped the attack.
  // An attack from the queue meets the guard only when its turn comes: the
  // guard may have been put on after the attack arrived.
  constructor(getCircle, onChange, tryGuard = () => false) {
    this.getCircle = getCircle;
    this.onChange = onChange;
    this.tryGuard = tryGuard;
  }

  get locksInput() {
    return !!this.current?.ability.LOCKS_INPUT;
  }

  enqueue(type, sender) {
    if (this.immune || !Object.hasOwn(ABILITIES, type)) return;
    this.queue.push({ type, ability: ABILITIES[type], sender });
    if (!this.current) this.advance();
    else this.queue.at(-1).waited = true;
  }

  // A debuff belongs to the card it was thrown at: the next card is clean.
  // Attacks from the queue still wait for their turn.
  endCurrent() {
    if (this.current) this.finish();
  }

  finish() {
    clearTimeout(this.timer);
    this.cancelAnimations();
    this.current = null;
    this.immune = true;
    this.onChange(null, true);
    this.timer = setTimeout(() => this.advance(), IMMUNITY_MS);
  }

  advance() {
    this.immune = false;
    let next = this.queue.shift();
    while (next?.waited && this.tryGuard(next.type, next.sender)) {
      next = this.queue.shift();
    }
    this.current = next ?? null;
    this.onChange(this.current);
    if (!this.current) return;

    const { ability } = this.current;
    this.startedAt = performance.now();
    this.attach();
    this.timer = setTimeout(() => this.finish(), ability.DURATION_MS);
  }

  // A rival has won the round: my card stays, but the match on it is new
  retarget() {
    if (this.current?.retarget) this.current.retarget();
    else if (this.current?.ability.TRACKS_MATCH) this.attach();
  }

  // Can be called again for the current effect: it continues from the same
  // moment and does not cancel card flights.
  attach() {
    if (!this.current) return;
    this.cancelAnimations();
    const $circle = this.getCircle();
    const list = () => $circle.getAnimations({ subtree: true });
    const existing = new Set(list());
    const entry = this.current;
    entry.elapsed = performance.now() - this.startedAt;
    entry.active = () => this.current === entry && performance.now() - this.startedAt < entry.ability.DURATION_MS;
    this.attachShadow = detachShadow($circle);
    this.detach = entry.ability.animate($circle, entry, () => {
      if (!entry.active()) return;
      this.finish();
    });
    this.animations = list().filter((animation) => !existing.has(animation));
    const elapsed = performance.now() - this.startedAt;
    for (const animation of this.animations) animation.currentTime = elapsed;
  }

  cancelAnimations() {
    this.detach?.();
    this.detach = null;
    this.attachShadow?.();
    this.attachShadow = null;
    for (const animation of this.animations) animation.cancel();
    this.animations = [];
  }

  reset() {
    clearTimeout(this.timer);
    this.queue.length = 0;
    this.cancelAnimations();
    this.immune = false;
    this.current = null;
    this.onChange(null);
  }
}

export function renderAbilityNotice($notice, current, immune) {
  $notice.hidden = !current && !immune;
  $notice.classList.toggle('immune', !!immune);
  $notice.replaceChildren();
  if (immune) {
    const $label = document.createElement('span');
    $label.textContent = t('ability.immunity');
    $notice.append('✨', $label);
    return;
  }
  if (!current) return;

  const { ability, sender, guard } = current;
  const $name = document.createElement('span');
  $name.textContent = sender.name;
  const $icons = document.createElement('span');
  $icons.className = 'notice-icons';
  // Pictures, because the native ♟️ is a pawn, not a horse
  $icons.innerHTML = [ability, guard]
    .filter(Boolean)
    .map(({ ICON }) => renderEmojiHtml(ICON, 'classicSet'))
    .join('');
  const $avatar = document.createElement('span');
  $avatar.className = 'notice-avatar';
  $avatar.innerHTML = renderAvatarHtml(sender.avatar, false, sender.avatarImage);
  $notice.append($avatar, $name, '→', $icons);
}

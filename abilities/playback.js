import { ABILITIES } from './index.js';

// Shared by multiplayer and the offline animation test page.
export class AbilityPlayback {
  queue = [];
  current = null;
  animations = [];

  constructor(getCircle, onChange) {
    this.getCircle = getCircle;
    this.onChange = onChange;
  }

  get locksInput() {
    return !!this.current?.ability.LOCKS_INPUT;
  }

  enqueue(type, sender) {
    if (!Object.hasOwn(ABILITIES, type)) return;
    this.queue.push({ ability: ABILITIES[type], sender });
    if (!this.current) this.advance();
  }

  advance() {
    this.cancelAnimations();
    this.current = this.queue.shift() ?? null;
    this.onChange(this.current);
    if (!this.current) return;

    const { ability } = this.current;
    this.startedAt = performance.now();
    this.attach();
    this.timer = setTimeout(() => this.advance(), ability.DURATION_MS);
  }

  // After a win the same DOM card becomes the buffer. Move the effect
  // to the new hand without restarting its timer or cancelling card flights.
  attach() {
    if (!this.current) return;
    this.cancelAnimations();
    const $circle = this.getCircle();
    const list = () => $circle.getAnimations({ subtree: true });
    const existing = new Set(list());
    const entry = this.current;
    entry.elapsed = performance.now() - this.startedAt;
    entry.active = () => this.current === entry;
    this.detach = entry.ability.animate($circle, entry, () => {
      if (!entry.active()) return;
      clearTimeout(this.timer);
      this.advance();
    });
    this.animations = list().filter((animation) => !existing.has(animation));
    const elapsed = performance.now() - this.startedAt;
    for (const animation of this.animations) animation.currentTime = elapsed;
  }

  cancelAnimations() {
    this.detach?.();
    this.detach = null;
    for (const animation of this.animations) animation.cancel();
    this.animations = [];
  }

  reset() {
    clearTimeout(this.timer);
    this.queue.length = 0;
    this.cancelAnimations();
    this.current = null;
    this.onChange(null);
  }
}

export function renderAbilityNotice($notice, current) {
  $notice.hidden = !current;
  $notice.replaceChildren();
  if (!current) return;

  const { ability, sender } = current;
  const $name = document.createElement('span');
  $name.textContent = sender.name;
  $notice.append(sender.avatar || '👤', $name, '→', ability.ICON);
}

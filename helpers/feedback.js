// ===== Tap Feedback Effects =====
// Shared by the game and the tutorial.

export const FEEDBACK_CORRECT = 'correct';
export const FEEDBACK_WRONG = 'wrong';

const FEEDBACK_ICON_DURATION_MS = 500;
const feedbackTimers = new WeakMap();

export function hudBump($el) {
  $el.animate([{ scale: 1 }, { scale: 1.35, offset: 0.3 }, { scale: 1 }], {
    duration: 350,
    easing: 'ease-out',
  });
}

export function showScorePopup($gameArea, points) {
  const $popup = document.createElement('div');
  $popup.classList.add(
    'score-popup',
    points >= 0 ? 'score-positive' : 'score-negative',
  );
  $popup.textContent = points >= 0 ? `+${points}` : `${points}`;

  $gameArea.appendChild($popup);

  $popup
    .animate(
      [
        { opacity: 1, translate: '-50% -50%', scale: 0.6 },
        { opacity: 1, scale: 1.15, offset: 0.2 },
        { opacity: 0, translate: '-50% -180%', scale: 1 },
      ],
      { duration: 900, easing: 'ease-out', fill: 'forwards' },
    )
    .finished.then(() => $popup.remove());
}

export function flashOverlay($overlay, feedbackType) {
  const color =
    feedbackType === FEEDBACK_CORRECT
      ? 'rgba(76, 175, 80, 0.3)'
      : 'rgba(244, 67, 54, 0.3)';
  $overlay.style.background = `radial-gradient(circle, ${color}, transparent 70%)`;
  $overlay.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: 400,
    easing: 'ease-out',
  });
}

export function showFeedbackIcon($icon, feedbackType) {
  clearTimeout(feedbackTimers.get($icon));

  for (const $img of $icon.children) {
    $img.hidden = !$img.classList.contains(`icon-${feedbackType}`);
    if ($img.hidden) continue;
    $img.animate(
      [
        { opacity: 0, scale: 0.3 },
        { opacity: 1, scale: 1.2, offset: 0.4 },
        { scale: 0.95, offset: 0.7 },
        { opacity: 1, scale: 1 },
      ],
      { duration: 450, easing: 'ease-out' },
    );
  }
  $icon.hidden = false;

  feedbackTimers.set(
    $icon,
    setTimeout(() => {
      $icon.hidden = true;
    }, FEEDBACK_ICON_DURATION_MS),
  );
}

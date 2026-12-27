/**
 * Left-to-right monospace scramble text animation modeled on Vercel's hero transition.
 * Cycles through 4 phrases with ~0.8s scramble decode and ~2.5s static hold.
 * When prefers-reduced-motion is active, displays all four phrases as static text.
 */

const SCRAMBLE_CHARS = 'abcdefghijklmnopqrstuvwxyz';
const DEFAULT_PHRASES = [
  'Artificial Intelligence',
  'Machine Learning',
  'Natural Language Processing',
  'UI/UX Design',
];

function randomChar() {
  return SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
}

function formatStaticPhrases(phrases) {
  if (phrases.length <= 1) return phrases[0] || '';
  return `${phrases.slice(0, -1).join(', ')}, and ${phrases[phrases.length - 1]}`;
}

export function initScrambleText(element, options = {}) {
  const phrases = options.phrases || DEFAULT_PHRASES;
  const staticAllText = options.reducedMotionText || formatStaticPhrases(phrases);
  const scrambleDurationMs = options.scrambleDurationMs ?? 800;
  const holdDurationMs = options.holdDurationMs ?? 2500;
  const charTickMs = options.charTickMs ?? 34;

  const slotElement = element.closest('.scramble-slot');

  let reducedMotion = Boolean(options.reducedMotion);
  let tabVisible = !document.hidden;
  let destroyed = false;

  let phraseIndex = 0;
  let rafId = 0;
  let holdTimer = 0;
  let activeScramble = null;

  function clearTimers() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (holdTimer) {
      clearTimeout(holdTimer);
      holdTimer = 0;
    }
    activeScramble = null;
  }

  function scheduleNext() {
    if (destroyed || reducedMotion || !tabVisible) return;
    clearTimers();
    holdTimer = window.setTimeout(() => {
      holdTimer = 0;
      startScramble();
    }, holdDurationMs);
  }

  function startScramble() {
    if (destroyed || reducedMotion || !tabVisible) return;

    const fromText = phrases[phraseIndex];
    const nextIndex = (phraseIndex + 1) % phrases.length;
    const toText = phrases[nextIndex];

    activeScramble = {
      fromText,
      toText,
      nextIndex,
      startTime: performance.now(),
      lastTickTime: 0,
    };

    rafId = requestAnimationFrame(stepScramble);
  }

  function stepScramble(now) {
    if (destroyed || reducedMotion || !tabVisible || !activeScramble) {
      rafId = 0;
      return;
    }

    const { fromText, toText, nextIndex, startTime, lastTickTime } = activeScramble;
    const elapsed = now - startTime;
    const progress = Math.min(1, elapsed / scrambleDurationMs);

    if (progress >= 1) {
      phraseIndex = nextIndex;
      element.textContent = toText;
      activeScramble = null;
      rafId = 0;
      scheduleNext();
      return;
    }

    if (lastTickTime === 0 || now - lastTickTime >= charTickMs) {
      activeScramble.lastTickTime = now;

      const fromLen = fromText.length;
      const toLen = toText.length;
      const lenProgress = Math.min(1, progress * 1.35);
      const currentLen = Math.round(fromLen + (toLen - fromLen) * lenProgress);
      const lockedCount = Math.floor(progress * toLen);

      let out = '';
      for (let i = 0; i < currentLen; i++) {
        if (i < lockedCount) {
          out += toText[i];
        } else if (i < toLen && toText[i] === ' ' && progress > 0.22) {
          out += ' ';
        } else {
          out += randomChar();
        }
      }
      element.textContent = out;
    }

    rafId = requestAnimationFrame(stepScramble);
  }

  function syncState() {
    if (destroyed) return;

    if (reducedMotion) {
      clearTimers();
      phraseIndex = 0;
      if (slotElement) slotElement.classList.add('is-static');
      element.textContent = staticAllText;
      return;
    }

    if (slotElement) slotElement.classList.remove('is-static');
    if (element.textContent === staticAllText || !element.textContent) {
      element.textContent = phrases[phraseIndex];
    }

    if (!tabVisible) {
      if (activeScramble) {
        phraseIndex = activeScramble.nextIndex;
        element.textContent = phrases[phraseIndex];
      }
      clearTimers();
      return;
    }

    if (!rafId && !holdTimer) {
      scheduleNext();
    }
  }

  const onVisibilityChange = () => {
    tabVisible = !document.hidden;
    syncState();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  syncState();

  return {
    setReducedMotion(nextValue) {
      reducedMotion = Boolean(nextValue);
      syncState();
    },
    destroy() {
      destroyed = true;
      clearTimers();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    },
  };
}

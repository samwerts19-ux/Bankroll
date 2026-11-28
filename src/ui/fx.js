// All motion lives here. Each effect falls back to a fade when reduced motion is on.
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function shake(el) {
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
}

export function wobble(el) {
  el.classList.remove('wobble');
  void el.offsetWidth;
  el.classList.add('wobble');
}

/** A letter lifts out of the answer box, arcs, and lands in the tray with a bounce. */
export async function flyTile(fromEl, tileEl) {
  if (reduced() || !fromEl) {
    tileEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 });
    return;
  }
  const from = fromEl.getBoundingClientRect();
  const to = tileEl.getBoundingClientRect();
  const dx = from.left + 22 - to.left;
  const dy = from.top + from.height / 2 - to.top - to.height / 2;
  const lift = -Math.max(40, Math.abs(dy) * 0.35);
  tileEl.style.zIndex = 5;
  await tileEl.animate(
    [
      { transform: `translate(${dx}px, ${dy}px) scale(1.25) rotate(-8deg)`, offset: 0 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 + lift}px) scale(1.35) rotate(6deg)`, offset: 0.45 },
      { transform: 'translate(0, 0) scale(0.92) rotate(0deg)', offset: 0.85 },
      { transform: 'translate(0, 0) scale(1)', offset: 1 },
    ],
    { duration: 620, easing: 'cubic-bezier(0.25, 0.8, 0.3, 1)' },
  ).finished;
  tileEl.style.zIndex = '';
}

/** FLIP: move an element from where it was to where it is now. */
export function flip(el, firstRect, duration = 260) {
  if (reduced() || !firstRect) return;
  const last = el.getBoundingClientRect();
  const dx = firstRect.left - last.left;
  const dy = firstRect.top - last.top;
  if (!dx && !dy) return;
  el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }], {
    duration,
    easing: 'cubic-bezier(0.3, 1.3, 0.5, 1)',
  });
}

/** A cashed word stamps down into the ledger. */
export function stamp(el) {
  if (reduced()) return el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 });
  return el.animate(
    [
      { transform: 'scale(1.35) rotate(-2deg)', opacity: 0 },
      { transform: 'scale(0.96) rotate(0.5deg)', opacity: 1, offset: 0.6 },
      { transform: 'scale(1)', opacity: 1 },
    ],
    { duration: 360, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1.2)' },
  );
}

/** Count a money figure up to a value. */
export function countUp(el, to, format, duration = 900) {
  const from = Number(el.dataset.value || 0);
  el.dataset.value = to;
  if (reduced() || from === to) {
    el.textContent = format(to);
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - t) ** 3;
      el.textContent = format(Math.round(from + (to - from) * eased));
      if (t < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
}

/** The receipt prints out from the top, line by line. */
export async function printReceipt(receiptEl) {
  if (reduced()) return;
  receiptEl.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], {
    duration: 900,
    easing: 'steps(14, end)',
  });
  await receiptEl.animate([{ transform: 'translateY(-14px)' }, { transform: 'translateY(0)' }], { duration: 900, easing: 'ease-out' }).finished;
}

/** Phase change: the current screen drops away, a title card shows, then the next screen rises. */
export async function phaseCard(text, sub) {
  const card = document.createElement('div');
  card.className = 'interstitial';
  card.innerHTML = `<div><div class="big"></div><p class="muted" style="margin-top:8px;font-weight:600"></p></div>`;
  card.querySelector('.big').textContent = text;
  card.querySelector('p').textContent = sub;
  document.body.append(card);
  const app = document.getElementById('app');
  if (!reduced()) {
    app.animate([{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(60px)', opacity: 0 }], { duration: 320, easing: 'ease-in' });
    await card.animate([{ opacity: 0, transform: 'scale(0.92)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 320, easing: 'cubic-bezier(0.2, 1.4, 0.4, 1)' }).finished;
  }
  await new Promise((r) => setTimeout(r, reduced() ? 600 : 1100));
  return async () => {
    if (!reduced()) {
      app.animate([{ transform: 'translateY(40px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' });
      await card.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220 }).finished;
    }
    card.remove();
  };
}

/** The tray rises into center stage when cash-in begins. */
export function trayRise(el) {
  if (reduced()) return;
  [...el.children].forEach((t, i) => {
    t.animate([{ transform: 'translateY(30px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], {
      duration: 380,
      delay: i * 35,
      easing: 'cubic-bezier(0.3, 1.5, 0.5, 1)',
      fill: 'backwards',
    });
  });
}

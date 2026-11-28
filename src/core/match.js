export function normalize(s) {
  let t = String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .trim();
  t = t.replace(/^the\s+/, '');
  t = t.replace(/\bst\.?\s/g, 'saint ');
  return t.replace(/[^a-z0-9]/g, '');
}

export function bankLetter(canonical) {
  const stripped = String(canonical)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .replace(/^the\s+/i, '');
  const m = stripped.match(/[a-z]/i);
  return m ? m[0].toUpperCase() : '';
}

/** Optimal string alignment distance: adjacent swaps count as one edit. */
export function editDistance(a, b) {
  const m = a.length, n = b.length;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[m][n];
}

function tolerance(len) {
  if (len >= 8) return 2;
  if (len >= 4) return 1;
  return 0;
}

function forms(entry) {
  return [entry.a, ...(entry.alt ?? [])]
    .map((raw) => ({ raw, n: normalize(raw) }))
    .filter((f) => f.n);
}

export function matchAnswer(input, prompt) {
  const q = normalize(input);
  if (!q) return null;
  // The banked letter comes from the name the player used (alias or canonical).
  // A name that starts with a digit ("49ers") borrows the first name that starts with a letter.
  const startsWithLetter = (raw) => /^[a-z]/i.test(String(raw).normalize('NFD').trim().replace(/^the\s+/i, ''));
  const hit = (entry, form, corrected = false) => {
    const all = [entry.a, ...(entry.alt ?? [])];
    const raw = startsWithLetter(form.raw) ? form.raw : all.find(startsWithLetter) ?? form.raw;
    const out = { answer: entry.a, letter: bankLetter(raw) };
    // A typo match also reports the spelling it was corrected to, for the hint.
    if (corrected) Object.assign(out, { corrected: true, spelled: form.raw });
    return out;
  };
  for (const entry of prompt.answers) {
    const f = forms(entry).find((x) => x.n === q);
    if (f) return hit(entry, f);
  }
  let best = null, bestD = Infinity;
  for (const entry of prompt.answers) {
    for (const f of forms(entry)) {
      if (f.n[0] !== q[0]) continue;
      const tol = tolerance(f.n.length);
      if (!tol || Math.abs(f.n.length - q.length) > tol) continue;
      const dist = editDistance(q, f.n);
      if (dist <= tol && dist < bestD) { best = { entry, f }; bestD = dist; }
    }
  }
  return best ? hit(best.entry, best.f, true) : null;
}

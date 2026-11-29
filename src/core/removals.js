/**
 * Edits to content/removed.json, shared by the admin page and the tests.
 * Each entry is { id, text, from, back?, at }: the prompt is out of the daily
 * rotation on days from <= day < back (no back = for good). Dates are YYYY-MM-DD.
 */

/** The entry that decides a prompt's state from today on, if any. */
export function activeEntry(removed, id, today) {
  return removed.find((r) => r.id === id && (!r.back || r.back > today)) ?? null;
}

/** 'live' | 'removed' | 'leaving' (removal starts later) | 'returning' (restore starts later). */
export function removalStatus(removed, id, today) {
  const e = activeEntry(removed, id, today);
  if (!e) return { state: 'live' };
  if (e.back) return { state: 'returning', date: e.back };
  return e.from > today ? { state: 'leaving', date: e.from } : { state: 'removed', date: e.from };
}

/**
 * Apply pending changes (Map id -> 'remove' | 'restore') to a removed list and return
 * a new list. Removals start tomorrow, or today with pullToday. Restores start
 * tomorrow, so today's puzzle never changes under a player who already has it.
 */
export function applyChanges(removed, changes, { today, tomorrow, pullToday = false, texts = {}, at = '' }) {
  const out = removed.map((r) => ({ ...r }));
  for (const [id, op] of changes) {
    const e = activeEntry(out, id, today);
    if (op === 'remove') {
      if (e && !e.back) continue; // already out
      if (e && e.back) { delete e.back; continue; } // cancel a scheduled return
      out.push({ id, text: texts[id] ?? '', from: pullToday ? today : tomorrow, at });
    } else if (op === 'restore') {
      if (!e || e.back) continue; // already live or already returning
      if (e.from > today) out.splice(out.indexOf(e), 1); // never took effect
      else e.back = tomorrow;
    }
  }
  return out;
}

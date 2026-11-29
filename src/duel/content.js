/**
 * The match server's copy of the game content: the prompt library, removals and
 * dictionary, bundled into the worker from content/ at deploy time.
 */
import { PROMPTS_PER_DAY } from '../core/config.js';
import { pickPromptIds, removalCheck } from '../core/daily.js';

const pad = (n) => String(n).padStart(2, '0');
const utcKey = (ms) => {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};
const dayIndex = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
};

export function makeContent({ prompts, removed = [], words }) {
  const byId = new Map(prompts.map((p) => [p.id, p]));
  const allIds = prompts.map((p) => p.id);
  const dict = new Set(String(words).split('\n').map((w) => w.trim()).filter(Boolean));
  const gone = removalCheck(removed);
  return {
    prompt: (id) => byId.get(id) ?? null,
    isWord: (w) => dict.has(String(w).toLowerCase()),
    /**
     * 30 random live prompts. The daily puzzles for yesterday, today and tomorrow (UTC)
     * are left out, so a match never previews anyone's daily game in any time zone.
     */
    pickPrompts(now, random = Math.random) {
      const today = utcKey(now);
      const live = allIds.filter((id) => !gone(id, dayIndex(today)));
      const daily = new Set();
      for (const off of [-1, 0, 1]) for (const id of pickPromptIds(utcKey(now + off * 86400000), allIds, removed)) daily.add(id);
      const rest = live.filter((id) => !daily.has(id));
      const pool = rest.length >= PROMPTS_PER_DAY ? rest : live;
      const out = [...pool];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out.slice(0, PROMPTS_PER_DAY);
    },
  };
}

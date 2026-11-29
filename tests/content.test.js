import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalize, matchAnswer } from '../src/core/match.js';

const { prompts } = JSON.parse(readFileSync(new URL('../content/prompts.json', import.meta.url), 'utf8'));
const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);

test('library size and unique ids', () => {
  assert.ok(prompts.length >= 120, `only ${prompts.length} prompts`);
  assert.equal(new Set(prompts.map((p) => p.id)).size, prompts.length);
});

for (const p of prompts) {
  test(`prompt ${p.id} is well-formed`, () => {
    assert.ok(p.text.length <= 60, 'text too long');
    assert.ok(p.answers.length >= 6, `only ${p.answers.length} answers`);
    const seen = new Map();
    for (const e of p.answers) {
      for (const f of [e.a, ...(e.alt ?? [])]) {
        const n = normalize(f);
        assert.ok(n, `empty form in ${e.a}`);
        assert.ok(!seen.has(n) || seen.get(n) === e.a, `"${f}" collides between ${seen.get(n)} and ${e.a}`);
        seen.set(n, e.a);
      }
      const hit = matchAnswer(e.a, p);
      assert.equal(hit?.answer, e.a, `${e.a} does not match itself`);
      assert.match(hit.letter, /^[A-Z]$/, `${e.a} banks no letter`);
    }
    const letters = new Set(p.answers.map((e) => matchAnswer(e.a, p).letter));
    assert.ok(letters.size >= 3, `only ${letters.size} starting letters`);
  });
}

test('most prompts offer a vowel', () => {
  const withVowel = prompts.filter((p) =>
    p.answers.some((e) => [e.a, ...(e.alt ?? [])].some((f) => VOWELS.has(matchAnswer(f, p)?.letter))));
  assert.ok(withVowel.length / prompts.length >= 0.7, `${withVowel.length}/${prompts.length}`);
});

test('content/removed.json is well-formed and names library prompts', () => {
  const { removed } = JSON.parse(readFileSync(new URL('../content/removed.json', import.meta.url), 'utf8'));
  assert.ok(Array.isArray(removed));
  const ids = new Set(prompts.map((p) => p.id));
  const day = /^\d{4}-\d{2}-\d{2}$/;
  for (const r of removed) {
    assert.ok(ids.has(r.id), `removed.json names unknown prompt ${r.id}`);
    assert.match(r.from, day);
    if (r.back) assert.ok(day.test(r.back) && r.back > r.from, `bad back date for ${r.id}`);
  }
});

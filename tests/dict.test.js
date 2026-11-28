import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadDictionary, makeIsWord } from '../src/core/dict.js';

const fetchText = (p) => readFile(new URL(`../${p}`, import.meta.url), 'utf8');

test('dictionary loads real words and excludes proper nouns', async () => {
  const set = await loadDictionary(fetchText);
  assert.ok(set.size >= 80000, `only ${set.size} words`);
  const isWord = makeIsWord(set);
  for (const w of ['strange', 'cats', 'running', 'tee', 'quiz', 'banked']) assert.ok(isWord(w), w);
  for (const w of ['paris', 'ibm', 'zz', 'xqzv', 'mph', 'kph', 'mpg']) assert.ok(!isWord(w), w);
  assert.ok(isWord('STRANGE'), 'case-insensitive');
});

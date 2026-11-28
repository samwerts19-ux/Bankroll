import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize, bankLetter, matchAnswer, editDistance } from '../src/core/match.js';

const countries = { id: 'c', text: 'Country', answers: [
  { a: 'The Gambia', alt: ['Gambia'] }, { a: "Côte d'Ivoire", alt: ['Ivory Coast'] },
  { a: 'Niger' }, { a: 'Nigeria' }, { a: 'United States', alt: ['USA', 'US', 'America'] },
  { a: 'Saint Lucia', alt: ['St Lucia'] }, { a: 'The Bahamas', alt: ['Bahamas'] },
  { a: 'Trinidad & Tobago', alt: ['Trinidad'] },
] };
const states = { id: 's', text: 'State', answers: [{ a: 'Ohio' }, { a: 'Phoenix' }] };

test('normalize strips case, accents, punctuation, leading the', () => {
  assert.equal(normalize("  The Côte d'Ivoire! "), 'cotedivoire');
  assert.equal(normalize('Trinidad & Tobago'), 'trinidadandtobago');
});

test('bankLetter ignores a leading The', () => {
  assert.equal(bankLetter('The Bahamas'), 'B');
  assert.equal(bankLetter('Ohio'), 'O');
  assert.equal(bankLetter('Theodore'), 'T');
});

test('matches leading the, accents and aliases', () => {
  assert.deepEqual(matchAnswer('the gambia', countries), { answer: 'The Gambia', letter: 'G' });
  assert.deepEqual(matchAnswer('cote divoire', countries), { answer: "Côte d'Ivoire", letter: 'C' });
  assert.deepEqual(matchAnswer('usa', countries), { answer: 'United States', letter: 'U' });
  assert.deepEqual(matchAnswer('St. Lucia', countries), { answer: 'Saint Lucia', letter: 'S' });
  assert.deepEqual(matchAnswer('trinidad and tobago', countries), { answer: 'Trinidad & Tobago', letter: 'T' });
});

test('typo tolerance by length', () => {
  assert.equal(matchAnswer('Pheonix', states)?.answer, 'Phoenix');
  assert.equal(matchAnswer('Ohoi', states), null);
  assert.equal(matchAnswer('Ahoenix', states), null);
  assert.equal(matchAnswer('', states), null);
});

test('exactBeatsFuzzy', () => {
  assert.equal(matchAnswer('niger', countries).answer, 'Niger');
  assert.equal(matchAnswer('nigeria', countries).answer, 'Nigeria');
});

test('editDistance', () => {
  assert.equal(editDistance('kitten', 'sitting'), 3);
  assert.equal(editDistance('pheonix', 'phoenix'), 1, 'swapped letters count as one typo');
});

test('banked letter follows the name the player used', () => {
  assert.deepEqual(matchAnswer('america', countries), { answer: 'United States', letter: 'A' });
  assert.deepEqual(matchAnswer('ivory coast', countries), { answer: "Côte d'Ivoire", letter: 'I' });
  assert.deepEqual(matchAnswer('bahamas', countries), { answer: 'The Bahamas', letter: 'B' });
});

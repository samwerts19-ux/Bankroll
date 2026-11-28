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
  assert.equal(matchAnswer('Ohoi', states)?.answer, 'Ohio', '4-letter names allow one typo');
  assert.equal(matchAnswer('Oxoo', states), null);
  assert.equal(matchAnswer('Phenix', states)?.answer, 'Phoenix');
  assert.equal(matchAnswer('Ahoenix', states), null);
  assert.equal(matchAnswer('', states), null);
});

test('a typo match reports the corrected spelling', () => {
  assert.deepEqual(matchAnswer('Pheonix', states), { answer: 'Phoenix', letter: 'P', corrected: true, spelled: 'Phoenix' });
  assert.deepEqual(matchAnswer('Amercia', countries), { answer: 'United States', letter: 'A', corrected: true, spelled: 'America' });
  assert.equal(matchAnswer('Phoenix', states).corrected, undefined);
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

test('a typed name starting with a digit banks the first lettered name', () => {
  const nfl = { id: 'n', text: 'NFL', answers: [{ a: 'San Francisco 49ers', alt: ['49ers', 'Niners'] }] };
  assert.deepEqual(matchAnswer('49ers', nfl), { answer: 'San Francisco 49ers', letter: 'S' });
  assert.deepEqual(matchAnswer('niners', nfl), { answer: 'San Francisco 49ers', letter: 'N' });
  const tay = { id: 't', text: 'TS', answers: [{ a: '1989', alt: ['Nineteen Eighty-Nine'] }] };
  assert.deepEqual(matchAnswer('1989', tay), { answer: '1989', letter: 'N' });
});

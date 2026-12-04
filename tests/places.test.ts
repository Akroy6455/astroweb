// Place lookup: the ways people and AI assistants write a birth place.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolvePlace, similarPlaces } from '../src/lib/places';

const label = (q: string) => {
  const r = resolvePlace(q);
  return r.ok ? r.place.label : `(${r.reason})`;
};

test('a city with its Indian state, in any form', () => {
  for (const q of ['Purnia', 'Purnia, Bihar', 'Purnia, Bihar, India', 'purnia,bihar,IN', 'Purnia, 34, IN', 'Purnia, Bihar, IN', 'Purnea, Bihar']) {
    assert.equal(label(q), 'Purnia, Bihar, IN', q);
  }
  assert.equal(label('Patna, Bihar'), 'Patna, Bihar, IN');
  assert.equal(label('Lucknow, UP, India'), 'Lucknow, Uttar Pradesh, IN');
  assert.equal(label('Bhubaneswar, Orissa'), 'Bhubaneswar, Odisha, IN');
});

test('accents in the data are ignored', () => {
  assert.match(label('Araria, Bihar'), /^Arāria, Bihar, IN$/);
  assert.match(label('Bhagalpur'), /Bihar, IN$/);
});

test('old names map to the current ones, ahead of a namesake abroad', () => {
  assert.equal(label('Bangalore'), 'Bengaluru, Karnataka, IN');
  assert.equal(label('Calcutta'), 'Kolkata, West Bengal, IN');
  assert.equal(label('Calcutta, India'), 'Kolkata, West Bengal, IN');
  assert.equal(label('Bombay, Maharashtra, India'), 'Mumbai, Maharashtra, IN');
  assert.equal(label('Gurgaon, Haryana'), 'Gurugram, Haryana, IN');
  // a country name still wins: Calcutta in South Africa
  assert.match(label('Calcutta, South Africa'), /, ZA$/);
});

test('US states by code or name, and countries', () => {
  assert.equal(label('Springfield, IL'), 'Springfield, IL, US');
  assert.equal(label('Springfield, Illinois'), 'Springfield, IL, US');
  assert.equal(label('Austin, Texas, USA'), 'Austin, TX, US');
  assert.match(label('London, United Kingdom'), /, GB$/);
  assert.match(label('London, England'), /, GB$/);
  assert.equal(label('Nowhereville, India'), '(not_found)');
});

test('labels resolve back to the same place', () => {
  for (const q of ['Purnia', 'Kochi', 'Springfield, IL', 'Delhi', 'Gaya']) {
    const a = resolvePlace(q);
    assert.ok(a.ok);
    const b = resolvePlace(a.place.label);
    assert.ok(b.ok && b.place.lat === a.place.lat && b.place.lon === a.place.lon, q);
  }
});

test('names not found suggest close spellings', () => {
  const near = similarPlaces('Purniya, Bihar');
  assert.equal(near[0]?.label, 'Purnia, Bihar, IN');
  assert.deepEqual(similarPlaces('Zzzzqqq'), []);
});

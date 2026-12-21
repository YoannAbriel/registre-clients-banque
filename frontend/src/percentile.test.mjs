import assert from 'node:assert/strict';
import test from 'node:test';
import { ajouter, p99 } from './percentile.ts';

test('99 mesures ne suffisent pas, puis la 99e durée triée vaut 99 ms', () => {
  const valeurs = Array.from({ length: 99 }, (_, i) => 100 - i);
  assert.equal(p99(valeurs), undefined);
  const cent = ajouter(valeurs, 1);
  assert.equal(p99(cent), 99);
  // La première réponse (100 ms) sort, même après calcul du percentile.
  const suite = ajouter(cent, 0);
  assert.equal(suite.length, 100);
  assert.equal(p99(suite), 98);
});

test('les ex æquo et les fractions de milliseconde restent distincts du maximum', () => {
  const valeurs = Array(98).fill(0);
  assert.equal(p99([...valeurs, 0.125, 1500]), 0.125);
  assert.equal(p99([...valeurs, 0, 1500]), 0);
});

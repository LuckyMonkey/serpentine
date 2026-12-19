import test from 'node:test';
import assert from 'node:assert/strict';
import { focusIndexAfterStep, formatLastVisited, tierFor, updateCardTiers } from '../src/cards';

const columns = [0, 0, 0, 1, 1, 1, 2, 2];

test('tierFor keeps only the focused card large and its adjacent cards medium', () => {
  assert.equal(tierFor(2, 2, columns), 'l');
  assert.equal(tierFor(1, 2, columns), 'm');
  assert.equal(tierFor(3, 2, columns), 'm');
  assert.equal(tierFor(0, 2, columns), 's');
  assert.equal(tierFor(6, 2, columns), 's');
});

test('tierFor marks adjacency across a serpentine column turn', () => {
  assert.equal(tierFor(3, 2, columns), 'm');
  assert.equal(tierFor(2, 3, columns), 'm');
});

test('tierFor handles both ends of the list', () => {
  assert.equal(tierFor(0, 0, columns), 'l');
  assert.equal(tierFor(1, 0, columns), 'm');
  assert.equal(tierFor(7, 0, columns), 's');
  assert.equal(tierFor(7, 7, columns), 'l');
  assert.equal(tierFor(6, 7, columns), 'm');
});

test('last visited uses plain relative wording', () => {
  const now = new Date(2026, 5, 12, 21, 14);
  assert.equal(formatLastVisited(new Date(2026, 5, 12, 21, 14).toISOString(), now), 'today 9:14 pm');
  assert.equal(formatLastVisited(new Date(2026, 5, 9, 8, 0).getTime(), now), '3 days ago');
  assert.equal(formatLastVisited(new Date(2026, 5, 11, 8, 0).getTime(), now), 'yesterday');
});

test('focus follows the same slot as the track advances', () => {
  assert.equal(focusIndexAfterStep(4, 3, 4, 20), 5);
  assert.equal(focusIndexAfterStep(4, 4, 3, 20), 3);
  assert.equal(focusIndexAfterStep(0, 0, 0, 20), 0);
  assert.equal(focusIndexAfterStep(0, 0, 1, 1), 0);
});

test('tier updates do not rewrite unchanged card attributes', () => {
  const writes: string[] = [];
  const cards = Array.from({ length: 8 }, (_, index) => ({
    setAttribute(name: string, value: string) { writes.push(`${index}:${name}=${value}`); }
  }));
  const first = updateCardTiers(cards, 2, columns);
  assert.equal(writes.length, 16);
  writes.length = 0;
  const second = updateCardTiers(cards, 2, columns, first);
  assert.equal(writes.length, 0);
  updateCardTiers(cards, 3, columns, second);
  assert.equal(writes.length, 6);
});

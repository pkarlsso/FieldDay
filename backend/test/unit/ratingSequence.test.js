// Unit tests for the exact rating sequences in TC-FR4-02 and TC-FR4-03
// (FR-4). The social rating is rebuilt from every stored rating each time,
// so adding a rating must keep all the earlier ones in the result.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateSocialRating, ratingCount } from '../../src/utils/socialRating.mjs';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-12-03T12:00:00Z');
const daysAgo = (days) => new Date(NOW.getTime() - days * DAY).toISOString();
const rated = (values, age = 1) => values.map((value) => ({ value, createdAt: daysAgo(age) }));

describe('TC-FR4-02: ratings 5, 4, 4 and 3', () => {
  it('average 4.0', () => {
    const ratings = rated([5, 4, 4, 3]);
    assert.equal(calculateSocialRating(ratings, NOW), 4.0);
    assert.equal(ratingCount(ratings), 4);
  });

  it('give the same result in any order', () => {
    assert.equal(calculateSocialRating(rated([3, 4, 5, 4]), NOW), 4.0);
  });
});

describe('TC-FR4-03: adding a rating of 2', () => {
  it('makes the average 3.6 and keeps the earlier ratings', () => {
    const before = rated([5, 4, 4, 3]);
    const after = [...before, ...rated([2])];
    assert.equal(calculateSocialRating(after, NOW), 3.6);
    assert.equal(ratingCount(after), 5);
    // The first four ratings are still there, unchanged.
    assert.deepEqual(after.slice(0, 4), before);
    assert.equal(calculateSocialRating(before, NOW), 4.0);
  });

  it('counts each rating separately, even repeated values', () => {
    const ratings = rated([5, 4, 4, 3, 2]);
    assert.equal(ratings.filter((r) => r.value === 4).length, 2);
    assert.equal(calculateSocialRating(ratings, NOW), 3.6);
  });
});

describe('the weighting behind these sequences', () => {
  it('is a plain average when every rating is from the last 30 days', () => {
    for (const values of [[5, 4, 4, 3], [5, 4, 4, 3, 2], [1, 5], [2, 2, 3]]) {
      const plain = Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10;
      assert.equal(calculateSocialRating(rated(values), NOW), plain, `ratings ${values}`);
    }
  });

  it('gives an old rating less weight than a recent one', () => {
    // A 2 from 200 days ago only counts in the all-time average (20%), so the
    // result stays closer to the recent 5, 4, 4, 3 than a plain average would.
    const ratings = [...rated([5, 4, 4, 3]), ...rated([2], 200)];
    const result = calculateSocialRating(ratings, NOW);
    assert.equal(result, 3.9);
    assert.ok(result > 3.6);
  });
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { collectDiscoveryResults } from '../../src/utils/collectDiscoveryResults.js';

test('applies the result cap after matching, not before it', async () => {
  const candidates = [
    ...Array.from({ length: 500 }, (_, index) => ({ id: `unmatched-${index}`, skillMatch: false })),
    { id: 'older-match-1', skillMatch: true },
    { id: 'older-match-2', skillMatch: true },
    { id: 'beyond-cap', skillMatch: true }
  ];
  let closed = false;
  const cursor = {
    async *[Symbol.asyncIterator]() {
      yield* candidates;
    },
    async close() {
      closed = true;
    }
  };

  const results = await collectDiscoveryResults(cursor, (candidate) => candidate.skillMatch, 2);

  assert.deepEqual(results.map(({ id }) => id), ['older-match-1', 'older-match-2']);
  assert.equal(closed, true);
});

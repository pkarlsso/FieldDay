import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapSessionList } from '../src/fieldday/mapSessionList.mjs';

test('keeps same-coordinate and nearby sessions independently selectable', () => {
  const entries = mapSessionList([
    { id: 'a', latitude: 40.42, longitude: -86.9, maxParticipants: 4, participants: [1, 2], venueDetail: 'North court' },
    { id: 'b', latitude: 40.42, longitude: -86.9, maxParticipants: 3, participants: [1, 2, 3] },
    { id: 'c', latitude: 40.42001, longitude: -86.9 },
  ]);
  assert.deepEqual(entries.map((entry) => entry.id), ['a', 'b', 'c']);
  assert.equal(entries[0].venueDetail, 'North court');
  assert.equal(entries[0].spotsLabel, '2 spots open');
  assert.equal(entries[1].spotsLabel, '0 spots open');
  assert.equal(entries[2].spotsLabel, 'Capacity unavailable');
});

test('handles no sessions and a single remaining spot', () => {
  assert.deepEqual(mapSessionList([]), []);
  assert.equal(mapSessionList([{ maxParticipants: 2, participants: [1] }])[0].spotsLabel, '1 spot open');
});

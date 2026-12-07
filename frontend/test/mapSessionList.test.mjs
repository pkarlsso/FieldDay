import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialMapSessions, mapSessionList, sessionListMessage } from '../src/fieldday/mapSessionList.mjs';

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

test('distinguishes loading, errors, empty results, and populated results', () => {
  assert.equal(sessionListMessage({ loading: true, error: false, count: 0 }), 'Loading sessions…');
  assert.equal(sessionListMessage({ loading: false, error: true, count: 0 }), 'Could not load sessions. Please try again later.');
  assert.equal(sessionListMessage({ loading: false, error: false, count: 0 }), 'No sessions available.');
  assert.equal(sessionListMessage({ loading: false, error: false, count: 1 }), null);
});

test('starts live mode empty and retains sample sessions in demo mode', () => {
  const samples = [{ id: 'sample-session' }];
  assert.deepEqual(initialMapSessions(true, samples), []);
  assert.deepEqual(initialMapSessions(false, samples), samples);
});

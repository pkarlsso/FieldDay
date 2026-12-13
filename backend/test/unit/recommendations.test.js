import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { recommendSessions, explainGorseSessions, recommendationQuery, validateRecommendationOptions } from '../../src/services/recommendations.js';
import { gorseId, hasGorseJoins, recommendedSessionIds, removeJoin, toGorseItem, toGorseUser } from '../../src/services/gorse.js';

test('cancelled sessions are hidden from Gorse', () => {
  const session = { _id: 'cancelled', sport: 'Tennis', status: 'cancelled', startsAt: new Date(Date.now() + 86400000) };
  assert.equal(toGorseItem(session, 'test-secret').IsHidden, true);
  assert.equal(toGorseItem({ ...session, status: 'upcoming' }, 'test-secret').IsHidden, false);
});

test('leaving removes only that user and session join signal', async () => {
  const previous = { ...process.env };
  process.env.GORSE_BASE_URL = 'http://localhost:8088';
  process.env.GORSE_ID_SECRET = 'test-secret';
  const request = mock.method(globalThis, 'fetch', async () => ({ ok: true, status: 204 }));
  try {
    await removeJoin({ _id: 'user' }, { _id: 'session' });
    assert.equal(request.mock.calls[0].arguments[1].method, 'DELETE');
    assert.equal(request.mock.calls[0].arguments[0], `http://localhost:8088/api/feedback/join/${gorseId('user', 'user', 'test-secret')}/${gorseId('session', 'session', 'test-secret')}`);
  } finally {
    request.mock.restore();
    process.env = previous;
  }
});

test('profile fallback favors a preferred sport and matching skill', () => {
  const user = { sportSkills: [{ sport: 'Basketball', skillLevel: 3 }] };
  const startsAt = new Date(Date.now() + 86400000);
  const sessions = [
    { sport: 'Tennis', startsAt, skillLevel: 2, maxParticipants: 5, participants: [] },
    { sport: 'basketball', startsAt, skillLevel: 2, maxParticipants: 5, participants: [] },
  ];
  const ranked = recommendSessions(sessions, user, null, 2);
  assert.equal(ranked[0].session.sport, 'basketball');
  assert.ok(ranked[0].reasons.includes('Fits your skill level'));
});

test('recommendation candidates enforce visibility and exclude joined sessions', () => {
  const user = { _id: 'viewer', friends: ['friend'] };
  const query = recommendationQuery(user, null, 50);
  assert.deepEqual(query.$and[0].$or, [
    { visibility: { $in: ['PUBLIC', null] } },
    { visibility: 'FRIENDS', host: { $in: ['friend'] } },
    { visibility: 'INVITE_ONLY', invitees: 'viewer' },
  ]);
  assert.deepEqual(query.$and[2], { participants: { $ne: 'viewer' } });
  assert.throws(() => validateRecommendationOptions({ limit: 21 }), /limit/);
});

test('Gorse records use pseudonymous IDs and omit account and location data', () => {
  const user = { _id: 'user-id', email: 'private@example.test', password: 'secret', sports: ['Tennis'] };
  const session = { _id: 'session-id', sport: 'Tennis', location: 'private address', locationPoint: { coordinates: [1, 2] } };
  const gorseUser = toGorseUser(user, 'test-secret');
  const item = toGorseItem(session, 'test-secret');
  assert.equal(gorseUser.UserId, gorseId('user', user._id, 'test-secret'));
  assert.notEqual(gorseUser.UserId, user._id);
  assert.deepEqual(Object.keys(gorseUser).sort(), ['Labels', 'UserId']);
  assert.ok(!JSON.stringify(item).includes('private address'));
  assert.ok(!('locationPoint' in item));
});

test('Gorse join history reports whether a user has a join signal', async () => {
  const previousUrl = process.env.GORSE_BASE_URL;
  const previousSecret = process.env.GORSE_ID_SECRET;
  process.env.GORSE_BASE_URL = 'http://127.0.0.1:8088';
  process.env.GORSE_ID_SECRET = 'test-secret';
  let feedback = [];
  const fetchMock = mock.method(globalThis, 'fetch', async () => ({
    ok: true,
    status: 200,
    json: async () => feedback,
  }));
  try {
    assert.equal(await hasGorseJoins({ _id: 'new-user' }), false);
    feedback = [{ FeedbackType: 'join' }];
    assert.equal(await hasGorseJoins({ _id: 'new-user' }), true);
  } finally {
    fetchMock.mock.restore();
    if (previousUrl === undefined) delete process.env.GORSE_BASE_URL;
    else process.env.GORSE_BASE_URL = previousUrl;
    if (previousSecret === undefined) delete process.env.GORSE_ID_SECRET;
    else process.env.GORSE_ID_SECRET = previousSecret;
  }
});


test('Gorse selections outside the fallback top results retain their explanations', () => {
  const user = { sportSkills: [{ sport: 'Basketball', skillLevel: 2 }] };
  const sessions = Array.from({ length: 6 }, (_, i) => ({
    _id: String(i), sport: 'Basketball',
    startsAt: new Date(Date.now() + (i + 1) * 3600000), skillLevel: 2, maxParticipants: 5, participants: [],
  }));
  const scored = recommendSessions(sessions, user, null, sessions.length);
  assert.ok(!scored.slice(0, 5).some((entry) => entry.session._id === '5'));
  const [result] = explainGorseSessions([sessions[5]], scored, user, 1);
  assert.ok(result.reasons.includes('Has open spots'));
  assert.ok(result.reasons.includes('Ranked by Gorse'));
});

test('Gorse ranks candidates once and FieldDay accepts any preferred sport', async (t) => {
  const previous = { ...process.env };
  process.env.GORSE_BASE_URL = 'http://localhost:8088';
  process.env.GORSE_ID_SECRET = 'test-secret';
  t.after(() => { process.env = previous; });
  const sessions = ['Tennis', ' volleyball ', 'Basketball'].map((sport, i) => ({
    _id: String(i), sport, startsAt: new Date(Date.now() + 86400000), maxParticipants: 5,
  }));
  const ids = sessions.map(({ _id }) => gorseId('session', _id, 'test-secret'));
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url) => ({
    ok: true,
    status: 200,
    json: async () => new URL(url).searchParams.getAll('category').length > 1 ? [] : ids,
  }));
  const user = {
    _id: 'user',
    sportSkills: [{ sport: 'Basketball', skillLevel: 3 }, { sport: 'Volleyball', skillLevel: 3 }],
  };
  assert.deepEqual(await recommendedSessionIds(user, 300), ids);
  assert.equal(fetchMock.mock.callCount(), 1);
  const params = new URL(fetchMock.mock.calls[0].arguments[0]).searchParams;
  assert.deepEqual(params.getAll('category'), []);
  assert.equal(params.get('n'), '300');

  const scored = recommendSessions(sessions, user, null, sessions.length);
  const ranked = explainGorseSessions(sessions, scored, user, 2);
  assert.deepEqual(ranked.map(({ session }) => session._id), ['1', '2']);
  assert.ok(ranked.every(({ reasons }) => reasons.includes('Ranked by Gorse')));

  const oneSport = { _id: user._id, sports: ['Basketball'] };
  await recommendedSessionIds(oneSport);
  assert.deepEqual(new URL(fetchMock.mock.calls[1].arguments[0]).searchParams.getAll('category'), ['Basketball']);
  assert.deepEqual(explainGorseSessions(sessions, scored, oneSport, 3).map(({ session }) => session._id), ['2']);

  const noSports = { _id: user._id };
  await recommendedSessionIds(noSports);
  assert.deepEqual(new URL(fetchMock.mock.calls[2].arguments[0]).searchParams.getAll('category'), []);
  assert.deepEqual(explainGorseSessions(sessions, scored, noSports, 3).map(({ session }) => session._id), ['0', '1', '2']);
});

test('recommendations use weekly availability in the requested time zone and recent session opens', () => {
  const user = {
    availability: [{ day: 'MON', periods: ['EVENING'] }],
    recentOpenedSports: [' running '],
  };
  const session = { _id: 'run', sport: 'Running', startsAt: '2026-12-15T00:00:00Z', maxParticipants: 8 };
  const [east] = recommendSessions([session], user, null, 1, 'America/Indiana/Indianapolis');
  const [utc] = recommendSessions([session], user, null, 1, 'UTC');
  assert.deepEqual(east.reasons.slice(0, 2), [
    'Similar to sessions you opened', 'Fits your weekly availability',
  ]);
  assert.equal(utc.reasons.includes('Fits your weekly availability'), false);
  assert.ok(Math.abs(east.score - utc.score - 20) < 0.001);
  assert.throws(() => validateRecommendationOptions({ timeZone: 'Invalid/Zone' }), /time zone/);
});

// Unit tests for recommendations when a profile has no sports (#569,
// TC-FR3-03). Sports are optional, and a user without any is shown local
// sessions of every sport.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { recommendSessions, recommendationQuery } from '../../src/services/recommendations.js';

const ORIGIN = { latitude: 40.4237, longitude: -86.9212 };
const startsAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
// About 1, 3, 6 and 10 miles north of the origin.
const session = (sport, milesNorth) => ({
  sport,
  startsAt,
  skillLevel: 2,
  maxParticipants: 6,
  participants: [],
  locationPoint: { coordinates: [ORIGIN.longitude, ORIGIN.latitude + milesNorth / 69] },
});
const sessions = () => [
  session('Tennis', 10),
  session('Basketball', 3),
  session('Soccer', 6),
  session('Pickleball', 1),
];

describe('recommendations for a profile with no sports', () => {
  for (const [label, user] of [
    ['no sportSkills', { sportSkills: [] }],
    ['an empty legacy sports list', { sports: [] }],
    ['no sports fields at all', {}],
  ]) {
    it(`include every local sport, nearest first (${label})`, () => {
      const ranked = recommendSessions(sessions(), user, ORIGIN, 4);
      assert.deepEqual(ranked.map((r) => r.session.sport), ['Pickleball', 'Basketball', 'Soccer', 'Tennis']);
      for (const { reasons } of ranked) {
        assert.ok(reasons.includes('Any sport: you haven\'t picked sports yet'));
        assert.ok(!reasons.includes('Matches a sport you play'));
      }
    });
  }

  it('give every sport the same score at the same distance', () => {
    const sameSpot = ['Tennis', 'Golf', 'Running'].map((sport) => session(sport, 2));
    const scores = recommendSessions(sameSpot, {}, ORIGIN, 3).map((r) => r.score);
    assert.equal(new Set(scores).size, 1);
  });

  it('do not filter the candidate query by sport', () => {
    const query = recommendationQuery({ _id: 'viewer', friends: [], sportSkills: [] }, ORIGIN, 25);
    assert.equal(JSON.stringify(query).includes('"sport"'), false);
    assert.ok(query.locationPoint.$near, 'candidates are still limited to nearby sessions');
  });
});

describe('recommendations for a profile with sports', () => {
  it('still put the user\'s sport first and never say "Any sport"', () => {
    const ranked = recommendSessions(sessions(), { sportSkills: [{ sport: 'Tennis', skillLevel: 2 }] }, ORIGIN, 4);
    assert.equal(ranked[0].session.sport, 'Tennis');
    assert.ok(ranked.every(({ reasons }) => !reasons.some((r) => r.startsWith('Any sport'))));
  });
});

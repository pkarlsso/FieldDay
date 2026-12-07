/* eslint-disable no-console */
// Runs against a backend that is already running on PORT over real HTTP.
import mongoose from 'mongoose';
import { getConfig } from '../src/config.js';
import User from '../src/models/User.js';
import Session from '../src/models/Session.js';
import SessionRegistration from '../src/models/SessionRegistration.mjs';
import AuthSession from '../src/models/AuthSession.js';
import { createAuthSession } from '../src/utils/authSession.js';

const endpoint = `http://localhost:${getConfig().port}/graphql`;
const tag = `integration-${Date.now()}`;
const startsAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
startsAt.setUTCMinutes(0, 0, 0);
const startsAtIso = startsAt.toISOString();
const tokens = new Map();
let host;
let guest;
let overflowGuest;
let volumeHosts = [];
let distantDiscoveryHost;
let filteredDiscoveryHost;
const sessionIds = [];

async function graphql(query, variables, user) {
  const headers = { 'content-type': 'application/json' };
  if (user) headers.authorization = `Bearer ${tokens.get(user)}`;
  const response = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify({ query, variables }) });
  const body = await response.json();
  if (body.errors) throw new Error(body.errors.map((error) => error.message).join('; '));
  return body.data;
}

async function expectGraphqlError(query, variables, user, expectedMessage) {
  try {
    await graphql(query, variables, user);
    throw new Error(`Expected GraphQL error: ${expectedMessage}`);
  } catch (error) {
    if (!error.message.includes(expectedMessage)) throw error;
  }
}

const CREATE = 'mutation($input:CreateSessionInput!){createSession(input:$input){id startsAt location locationPoint{coordinates} skillLevel maxParticipants host{id} participants{id}}}';
const JOIN = 'mutation($sessionId:ID!){joinSession(sessionId:$sessionId){participants{id}}}';
const LEAVE = 'mutation($sessionId:ID!){leaveSession(sessionId:$sessionId){participants{id}}}';
const DISCOVER = 'query($filter:SessionDiscoveryFilterInput){getSessions(status:"upcoming",filter:$filter){id sport skillLevel location}}';
const input = (overrides = {}) => ({
  sport: 'Pickleball',
  startsAt: startsAtIso,
  location: 'Station 21 West Lafayette',
  locationPoint: { longitude: -86.9147, latitude: 40.4259 },
  skillLevel: 2,
  maxParticipants: 2,
  ...overrides
});

try {
  await mongoose.connect(getConfig().mongoUri);
  [host, guest, overflowGuest] = await User.create([
    { name: 'Integration Host', email: `${tag}-host@example.test`, socialRating: 4.5 },
    { name: 'Integration Guest', email: `${tag}-guest@example.test`, socialRating: 4.5 },
    { name: 'Integration Overflow Guest', email: `${tag}-overflow@example.test`, socialRating: 4.5 }
  ]);
  for (const user of [host, guest, overflowGuest]) tokens.set(user, await createAuthSession(user._id));
  volumeHosts = await User.create(Array.from({ length: 10 }, (_, index) => ({
    name: `Discovery Host ${index + 1}`,
    email: `${tag}-discovery-host-${index + 1}@example.test`,
    socialRating: 4.5
  })));
  for (const user of volumeHosts) tokens.set(user, await createAuthSession(user._id));
  distantDiscoveryHost = await User.create({
    name: 'Distant Discovery Host',
    email: `${tag}-distant-discovery-host@example.test`,
    socialRating: 4.5
  });
  tokens.set(distantDiscoveryHost, await createAuthSession(distantDiscoveryHost._id));
  filteredDiscoveryHost = await User.create({
    name: 'Filtered Discovery Host',
    email: `${tag}-filtered-discovery-host@example.test`,
    socialRating: 4.5
  });
  tokens.set(filteredDiscoveryHost, await createAuthSession(filteredDiscoveryHost._id));

  await expectGraphqlError(CREATE, { input: input() }, null, 'must be signed in');
  const { sport: _sport, ...withoutSport } = input();
  const { startsAt: _startsAt, ...withoutStart } = input();
  const { location: _location, ...withoutLocation } = input();
  await expectGraphqlError(CREATE, { input: withoutSport }, host, 'Field "sport" of required type "String!" was not provided');
  await expectGraphqlError(CREATE, { input: withoutStart }, host, 'Field "startsAt" of required type "String!" was not provided');
  await expectGraphqlError(CREATE, { input: withoutLocation }, host, 'Field "location" of required type "String!" was not provided');
  await expectGraphqlError(CREATE, { input: input({ sport: '   ' }) }, host, 'Sport cannot be empty');
  await expectGraphqlError(CREATE, { input: input({ location: '   ' }) }, host, 'Location cannot be empty');
  await expectGraphqlError(CREATE, { input: input({ startsAt: 'not-a-date' }) }, host, 'startsAt must be a valid ISO date');
  await expectGraphqlError(CREATE, { input: input({ endsAt: new Date(startsAt.getTime() - 60_000).toISOString() }) }, host, 'The end time must be after the start time');
  await expectGraphqlError(CREATE, { input: input({ locationPoint: { longitude: -200, latitude: 40.4259 } }) }, host, 'locationPoint coordinates are out of range');
  await expectGraphqlError(CREATE, { input: input({ maxParticipants: 1 }) }, host, 'Maximum players must be a whole number from 2 to 50');
  await expectGraphqlError(CREATE, { input: input({ maxParticipants: 51 }) }, host, 'Maximum players must be a whole number from 2 to 50');
  await expectGraphqlError(CREATE, { input: input({ maxParticipants: 2.5 }) }, host, 'Int cannot represent non-integer value: 2.5');
  await expectGraphqlError(CREATE, { input: input({ location: 'x'.repeat(256) }) }, host, 'Location must be 255 characters or fewer');
  if (await Session.countDocuments({ host: host._id }) !== 0) throw new Error('invalid session input was persisted');

  // Deliberately use every allowed character without a trailing space: location
  // labels are trimmed by the backend before storage.
  const longLocation = (`France A. Córdova Recreational Sports Center at Purdue University — ${'North court '.repeat(20)}`).slice(0, 254) + 'x';
  if (longLocation.length !== 255) throw new Error('Long-location test fixture must be exactly 255 characters');
  const created = await graphql(CREATE, { input: input({ location: longLocation }) }, host);
  const sessionId = created.createSession.id;
  sessionIds.push(sessionId);
  if (created.createSession.host.id !== String(host._id)) throw new Error('host was not taken from the token');
  if (created.createSession.participants.length !== 1) throw new Error('host was not added');
  if (created.createSession.startsAt !== startsAtIso) throw new Error('timestamp was not returned as ISO');
  if (created.createSession.locationPoint.coordinates.join(',') !== '-86.9147,40.4259') throw new Error('GeoJSON coordinates were not stored');
  if (created.createSession.location !== longLocation) throw new Error('A 255-character location label was not stored');
  if (created.createSession.skillLevel !== 2 || created.createSession.maxParticipants !== 2) throw new Error('capacity and skill level were not stored');

  // Seattle-to-India-scale discovery is allowed when the player intentionally
  // chooses a worldwide search. The cap still rejects accidental giant values.
  const worldwide = await graphql(DISCOVER, {
    filter: { origin: { longitude: 77.1025, latitude: 28.7041 }, maxDistanceMiles: 12500 }
  });
  if (!worldwide.getSessions.some((session) => session.id === sessionId)) throw new Error('Worldwide discovery did not return a distant session');
  await expectGraphqlError(DISCOVER, {
    filter: { origin: { longitude: 77.1025, latitude: 28.7041 }, maxDistanceMiles: 12501 }
  }, null, 'maxDistanceMiles must be greater than zero and no more than 12500');

  await expectGraphqlError(LEAVE, { sessionId }, host, 'host cannot leave');
  await expectGraphqlError(JOIN, { sessionId }, host, 'You are hosting this session');
  await expectGraphqlError(JOIN, { sessionId }, null, 'must be signed in');

  const joined = await graphql(JOIN, { sessionId }, guest);
  if (joined.joinSession.participants.length !== 2) throw new Error('guest was not added');
  await expectGraphqlError(JOIN, { sessionId }, overflowGuest, 'Session is full');
  await expectGraphqlError(JOIN, { sessionId }, guest, 'already joined');
  await expectGraphqlError(LEAVE, { sessionId }, overflowGuest, 'not in this session');

  const left = await graphql(LEAVE, { sessionId }, guest);
  if (left.leaveSession.participants.length !== 1) throw new Error('guest was not removed');
  const rejoined = await graphql(JOIN, { sessionId }, overflowGuest);
  if (rejoined.joinSession.participants.length !== 2) throw new Error('the freed spot could not be taken');

  const sports = ['Basketball', 'Soccer', 'Tennis', 'Volleyball', 'Pickleball'];
  const expectedDiscoveryIds = new Set();
  for (let index = 0; index < 50; index += 1) {
    const row = Math.floor(index / 10);
    const column = index % 10;
    // Five creations per host intentionally stays inside the rolling registration rule.
    const volumeHost = volumeHosts[Math.floor(index / 5)];
    const volumeSession = await graphql(CREATE, {
      input: input({
        sport: sports[index % sports.length],
        startsAt: new Date(startsAt.getTime() + (index + 1) * 60_000).toISOString(),
        location: `Discovery validation venue ${index + 1}`,
        locationPoint: {
          longitude: -86.9147 + (column - 4.5) * 0.002,
          latitude: 40.4259 + (row - 2) * 0.002
        }
      })
    }, volumeHost);
    sessionIds.push(volumeSession.createSession.id);
    expectedDiscoveryIds.add(volumeSession.createSession.id);
  }

  const distantSession = await graphql(CREATE, {
    input: input({
      sport: 'Basketball',
      startsAt: new Date(startsAt.getTime() + 60 * 60 * 1000).toISOString(),
      location: 'Outside discovery radius',
      // About 20.7 miles north of the Purdue-area discovery origin.
      locationPoint: { longitude: -86.9147, latitude: 40.7259 }
    })
  }, distantDiscoveryHost);
  sessionIds.push(distantSession.createSession.id);

  const advancedBasketballSession = await graphql(CREATE, {
    input: input({
      sport: 'Basketball',
      startsAt: new Date(startsAt.getTime() + 2 * 60 * 60 * 1000).toISOString(),
      location: 'Advanced basketball filter venue',
      locationPoint: { longitude: -86.9147, latitude: 40.4259 },
      skillLevel: 3
    })
  }, filteredDiscoveryHost);
  sessionIds.push(advancedBasketballSession.createSession.id);

  const discoveryStart = performance.now();
  const discovered = await graphql(DISCOVER, {
    filter: {
      origin: { longitude: -86.9147, latitude: 40.4259 },
      maxDistanceMiles: 10
    }
  });
  const discoveryDurationMs = performance.now() - discoveryStart;
  const discoveredIds = new Set(discovered.getSessions.map((session) => session.id));
  for (const expectedId of expectedDiscoveryIds) {
    if (!discoveredIds.has(expectedId)) throw new Error(`created session ${expectedId} was absent from discovery`);
  }
  if (discoveredIds.has(distantSession.createSession.id)) {
    throw new Error('a session outside the ten-mile discovery radius was returned');
  }

  const basketballOnly = await graphql(DISCOVER, {
    filter: { sports: ['Basketball'] }
  });
  if (!basketballOnly.getSessions.length || basketballOnly.getSessions.some((session) => session.sport !== 'Basketball')) {
    throw new Error('sport filtering returned a non-Basketball session or no Basketball sessions');
  }

  const advancedBasketballOnly = await graphql(DISCOVER, {
    filter: { sports: ['Basketball'], minSkillLevel: 4.5, maxSkillLevel: 5 }
  });
  if (!advancedBasketballOnly.getSessions.some((session) => session.id === advancedBasketballSession.createSession.id)
    || advancedBasketballOnly.getSessions.some((session) => session.sport !== 'Basketball' || session.skillLevel !== 3)) {
    throw new Error('sport and skill filtering did not return only the advanced Basketball session');
  }
  if (discoveryDurationMs > 3_000) {
    throw new Error(`50-session discovery took ${discoveryDurationMs.toFixed(1)} ms, exceeding 3 seconds`);
  }

  console.log(`Integration session test passed: create -> join -> leave and 50-session discovery in ${discoveryDurationMs.toFixed(1)} ms`);
} finally {
  if (sessionIds.length) {
    await SessionRegistration.deleteMany({ session: { $in: sessionIds } });
    await Session.deleteMany({ _id: { $in: sessionIds } });
  }
  const userIds = [host?._id, guest?._id, overflowGuest?._id, distantDiscoveryHost?._id, filteredDiscoveryHost?._id, ...volumeHosts.map((user) => user._id)].filter(Boolean);
  if (userIds.length) {
    await AuthSession.deleteMany({ user: { $in: userIds } });
    await User.deleteMany({ _id: { $in: userIds } });
  }
  await mongoose.disconnect();
}

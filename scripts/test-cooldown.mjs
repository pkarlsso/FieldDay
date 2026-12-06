// FR-8 social-rating cooldown (#210): when it starts, what it blocks, the
// rating boundary, and what happens when it expires.
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { ApolloServer } from '../backend/test/support/apollo.js';
import { getConfig } from '../backend/src/config.js';
import typeDefs from '../backend/src/graphql/typeDefs.js';
import resolvers from '../backend/src/graphql/resolvers.js';
import User from '../backend/src/models/User.js';
import Session from '../backend/src/models/Session.js';
import Rating from '../backend/src/models/Rating.js';
import SessionRegistration from '../backend/src/models/SessionRegistration.mjs';

const tag = `cooldown-test-${Date.now()}`;
const emailFor = (name) => `${tag}-${name}@example.test`;
const HOUR = 60 * 60 * 1000;
const COOLDOWN_MS = 24 * HOUR;

const server = new ApolloServer({ typeDefs, resolvers });
await server.start();

async function run(query, variables = {}, currentUser = null) {
  const { body } = await server.executeOperation({ query, variables }, { contextValue: { currentUser } });
  assert.equal(body.kind, 'single');
  return body.singleResult;
}

async function ok(query, variables, currentUser) {
  const result = await run(query, variables, currentUser);
  assert.equal(result.errors, undefined, `unexpected error: ${result.errors?.[0]?.message}`);
  return JSON.parse(JSON.stringify(result.data));
}

// Expects the cooldown error and returns its end time.
async function blocked(query, variables, currentUser) {
  const result = await run(query, variables, currentUser);
  assert.ok(result.errors, 'expected the request to be blocked by the cooldown');
  const [error] = result.errors;
  assert.equal(error.extensions.code, 'ACCOUNT_COOLDOWN', `expected ACCOUNT_COOLDOWN, got "${error.message}"`);
  assert.ok(error.message.includes('last 6 completed sessions'), 'the message says why');
  return new Date(error.extensions.cooldownUntil);
}

const CREATE = 'mutation($input:CreateSessionInput!){createSession(input:$input){id}}';
const JOIN = 'mutation($s:ID!){joinSession(sessionId:$s){id}}';
const SUBMIT = 'mutation($s:ID!,$x:[RatingInput!]!){submitRatings(sessionId:$s,ratings:$x){success}}';
const ME = 'query($id:ID!){getUser(id:$id){id socialRating cooldownUntil}}';

const idOf = (user) => String(user._id);
const input = () => ({
  sport: 'Pickleball',
  startsAt: new Date(Date.now() + 24 * HOUR).toISOString(),
  location: `Cooldown Test Court ${tag}`,
  locationPoint: { longitude: -86.9147, latitude: 40.4259 },
  maxParticipants: 6,
  skillLevel: 2
});

const createdEmails = [];
async function makeUser(name, fields = {}) {
  createdEmails.push(emailFor(name));
  return User.create({ name, email: emailFor(name), ...fields });
}

// Gives `ratee` one rating from `rater` through the real submitRatings flow:
// an ended session they both played, with both no-show answers in.
async function rate(rater, ratee, value) {
  const start = new Date(Date.now() - 3 * HOUR);
  const session = await Session.create({
    sport: 'Pickleball',
    date: start.toISOString().slice(0, 10),
    time: start.toISOString().slice(11, 16),
    startsAt: start,
    endsAt: new Date(Date.now() - HOUR),
    location: `Cooldown Test Court ${tag}`,
    locationPoint: { type: 'Point', coordinates: [-86.9147, 40.4259] },
    maxParticipants: 2,
    host: rater._id,
    participants: [rater._id, ratee._id],
    status: 'upcoming',
    noShowReports: [{ reporter: rater._id, noShows: [] }, { reporter: ratee._id, noShows: [] }]
  });
  await ok(SUBMIT, { s: String(session._id), x: [{ userId: idOf(ratee), rating: value }] }, rater);
  return User.findById(ratee._id);
}

const withinSeconds = (actual, expected, seconds = 60) => Math.abs(actual - expected) <= seconds * 1000;

try {
  await mongoose.connect(getConfig().mongoUri);
  const [rater, other, target] = await Promise.all([makeUser('rater'), makeUser('other'), makeUser('target')]);
  const openSession = (await ok(CREATE, { input: input() }, other)).createSession.id;

  // ---- fewer than six completed sessions never start a cooldown ----------
  let rated;
  for (let count = 1; count <= 5; count += 1) {
    rated = await rate(rater, target, 1);
    assert.equal(rated.cooldownUntil, null, `${count} completed sessions do not trigger a cooldown`);
  }
  // ---- six consecutive 1.0 session outcomes start a one-day cooldown ----
  rated = await rate(rater, target, 1);
  assert.equal(rated.socialRating, 1);
  assert.ok(rated.cooldownUntil, 'six 1.0 session outcomes start a cooldown');
  assert.ok(withinSeconds(rated.cooldownUntil, Date.now() + COOLDOWN_MS), 'the cooldown lasts one day');
  console.log('✓ Six consecutive 1.0 session outcomes start a 24-hour cooldown');

  // ---- create and join are blocked -------------------------------------
  // `rated` is the user as the server loads them for a signed-in request.
  // Create and join act as the signed-in user, so there is no way to name
  // someone else instead (see test-authorization).
  const until = await blocked(CREATE, { input: input() }, rated);
  assert.equal(+until, +rated.cooldownUntil, 'the error carries the end time');
  await blocked(JOIN, { s: openSession }, rated);
  assert.equal(await Session.countDocuments({ host: target._id, startsAt: { $gt: new Date() } }), 0, 'nothing was created');
  assert.ok(!(await Session.findById(openSession)).participants.some((id) => id.equals(target._id)), 'nothing was joined');
  console.log('✓ Create and join are rejected during the cooldown');

  // ---- only the user sees their own cooldown ----------------------------
  const own = (await ok(ME, { id: idOf(target) }, target)).getUser;
  assert.equal(own.cooldownUntil, rated.cooldownUntil.toISOString());
  assert.equal((await ok(ME, { id: idOf(target) }, other)).getUser.cooldownUntil, null);
  assert.equal((await ok(ME, { id: idOf(target) }, null)).getUser.cooldownUntil, null);
  console.log('✓ The cooldown end time is shown only to the suspended user');

  // ---- more low ratings during a cooldown don't extend it ---------------
  const again = await rate(rater, target, 1);
  assert.equal(+again.cooldownUntil, +rated.cooldownUntil, 'an active cooldown is not extended');
  console.log('✓ Further low ratings during a cooldown do not extend it');

  // ---- expiry -----------------------------------------------------------
  await User.updateOne({ _id: target._id }, { cooldownUntil: new Date(Date.now() - 1000) });
  const expired = await User.findById(target._id);
  assert.equal((await ok(ME, { id: idOf(target) }, expired)).getUser.cooldownUntil, null, 'an expired cooldown is not shown');
  const created = (await ok(CREATE, { input: input() }, expired)).createSession.id;
  assert.ok(created, 'can create again after the cooldown ends');
  // A low rating also limits how often someone can register (participation
  // limits, tested on their own), so clear the create before testing a join.
  await SessionRegistration.deleteMany({ user: target._id });
  await ok(JOIN, { s: openSession }, expired);
  console.log('✓ Create and join work again once the cooldown has ended');

  // A better result breaks the six-session streak and cannot restart it.
  const raised = await rate(rater, target, 2);
  assert.ok(raised.cooldownUntil < new Date(), 'a non-1.0 session result starts no new cooldown');
  console.log('✓ A better completed-session outcome breaks the restriction streak');

  console.log('Cooldown tests passed');
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  const users = await User.find({ email: { $in: createdEmails } }, '_id');
  const userIds = users.map((user) => user._id);
  const sessions = await Session.find({ $or: [{ host: { $in: userIds } }, { participants: { $in: userIds } }] }, '_id');
  const sessionIds = sessions.map((session) => session._id);
  await Promise.all([
    Rating.deleteMany({ session: { $in: sessionIds } }),
    SessionRegistration.deleteMany({ user: { $in: userIds } }),
    Session.deleteMany({ _id: { $in: sessionIds } }),
    User.deleteMany({ _id: { $in: userIds } })
  ]);
  await server.stop();
  await mongoose.disconnect();
}

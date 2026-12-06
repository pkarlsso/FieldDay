// Session timing, attendance and rating rules (#204, #279-#281, #358, #360,
// #361, #375, #376). These are pure functions of a session document and the
// current time, kept apart from the GraphQL resolvers so they can be unit
// tested without a database. The MongoDB filters at the bottom are the
// stored-data side of the same rules.

export const HOUR_MS = 60 * 60 * 1000;
export const DEFAULT_SESSION_LENGTH_MS = 2 * HOUR_MS;
// How long after a session ends players can answer "who didn't show up?".
export const NO_SHOW_WINDOW_MS = 48 * HOUR_MS;
// Sessions are frozen this long before they start (#361): the host can't edit
// or cancel them and players can't leave, so plans don't change at the last
// second. Kept short so spontaneous sessions (started on the spot) still work.
export const CHANGE_FREEZE_MS = 5 * 60 * 1000;
// The roster check happens this long before the start (#376). A full-only
// session stops taking players then. A regular session with only the host is
// called off then; one with 2+ players keeps taking players until it starts.
export const JOIN_CUTOFF_MS = 5 * 60 * 1000;
// One person is not a group (#360): a session needs at least this many players
// to go ahead.
export const MIN_PLAYERS = 2;

// Works whether a reference is a raw ObjectId or a populated document.
export function idOf(value) {
  return String(value?._id ?? value);
}

export function sameId(a, b) {
  return idOf(a) === idOf(b);
}

export function isParticipant(session, userId) {
  return session.participants.some((participant) => idOf(participant) === String(userId));
}

export function sessionEnd(session) {
  return session.endsAt
    ? new Date(session.endsAt)
    : new Date(new Date(session.startsAt).getTime() + DEFAULT_SESSION_LENGTH_MS);
}

// Sessions ended by the clock keep a stored status of "upcoming", so always
// ask this rather than reading session.status.
export function hasEnded(session, now = new Date()) {
  return session.status === 'completed' || sessionEnd(session) <= now;
}

export function isCancelled(session) {
  return session.status === 'cancelled';
}

// Last moment the host can edit or cancel, and players can leave (#361).
export function changesFreezeAt(session) {
  return new Date(new Date(session.startsAt).getTime() - CHANGE_FREEZE_MS);
}

// When it's decided whether the session goes ahead: 5 minutes before the start.
export function rosterCheckAt(session) {
  return new Date(new Date(session.startsAt).getTime() - JOIN_CUTOFF_MS);
}

// A regular session with at least 2 players keeps taking players until it
// starts. Full-only sessions, and regular ones still down to the host, stop at
// the roster check (#376).
export function joinsOpenUntilStart(session) {
  return !session.fullOnly && (session.participants || []).length >= MIN_PLAYERS;
}

// Last moment to join.
export function joinClosesAt(session) {
  return joinsOpenUntilStart(session) ? new Date(session.startsAt) : rosterCheckAt(session);
}

// Why a session isn't going ahead, or null if it is. Decided at the roster
// check: a full-only session that isn't full, or any session with fewer than 2
// players. Leaving locks at the same moment and these sessions stop taking
// new players, so the answer can't change afterwards. Cancelled sessions have their
// own status.
export function invalidReason(session, now = new Date()) {
  if (isCancelled(session) || isLegacyCompleted(session)) return null;
  if (rosterCheckAt(session) > now) return null;
  const players = (session.participants || []).length;
  if (session.fullOnly && players < session.maxParticipants) {
    return 'This session only happens if it\'s full, and it didn\'t fill up in time.';
  }
  if (players < MIN_PLAYERS) {
    return 'Nobody else joined this session, so it didn\'t go ahead.';
  }
  return null;
}

export function isInvalid(session, now = new Date()) {
  return invalidReason(session, now) !== null;
}

// Matches sessions that went (or will go) ahead, as a MongoDB filter: the
// stored-data side of isInvalid. Use with a filter that already limits the
// match to sessions whose roster is final.
export function validSessionsFilter() {
  return {
    $expr: {
      $and: [
        { $gte: [{ $size: { $ifNull: ['$participants', []] } }, MIN_PLAYERS] },
        {
          $or: [
            { $ne: [{ $ifNull: ['$fullOnly', false] }, true] },
            { $gte: [{ $size: { $ifNull: ['$participants', []] } }, '$maxParticipants'] }
          ]
        }
      ]
    }
  };
}

// A session that didn't go ahead (#360, #375) reads "invalid" (shown as "Not
// happening") until its planned end, then "cancelled", like one the host
// called off. invalidReason still says why.
export function sessionStatus(session, now = new Date()) {
  if (isCancelled(session)) return 'cancelled';
  if (isInvalid(session, now)) return hasEnded(session, now) ? 'cancelled' : 'invalid';
  if (hasEnded(session, now)) return 'completed';
  return new Date(session.startsAt) <= now ? 'in_progress' : 'upcoming';
}

// Stored as completed before end times and no-show reports existed. These
// keep the old rule that every participant may rate.
export function isLegacyCompleted(session) {
  return session.status === 'completed' && !session.endsAt;
}

export function noShowDeadline(session) {
  return new Date(sessionEnd(session).getTime() + NO_SHOW_WINDOW_MS);
}

export function noShowReportBy(session, userId) {
  return (session.noShowReports || []).find((report) => idOf(report.reporter) === String(userId));
}

// How many of the other players who answered the no-show check flagged this
// player, out of how many answered.
export function noShowTally(session, userId) {
  const others = (session.noShowReports || []).filter((report) => idOf(report.reporter) !== String(userId));
  const flagged = others.filter((report) => report.noShows.some((id) => idOf(id) === String(userId))).length;
  return { flagged, answered: others.length };
}

// A no-show needs more than half of the other answers, so one player can't
// mark someone absent on their own in a larger group. Nobody is a no-show in a
// session that didn't go ahead.
export function isNoShow(session, userId, now = new Date()) {
  if (isInvalid(session, now)) return false;
  const { flagged, answered } = noShowTally(session, userId);
  return flagged > 0 && flagged * 2 > answered;
}

// When attendance can no longer change: when the no-show check closes. Null if
// no-shows are never decided (cancelled, didn't go ahead, or completed before
// no-show reports existed).
export function noShowsFinalAt(session, now = new Date()) {
  if (isCancelled(session) || isLegacyCompleted(session) || isInvalid(session, now)) return null;
  return noShowDeadline(session);
}

export function ratingEligibility(session, userId, now = new Date()) {
  if (!userId) return { eligible: false, reason: 'Sign in to rate this session.' };
  if (isCancelled(session)) return { eligible: false, reason: 'This session was cancelled, so there is nothing to rate.' };
  const invalid = invalidReason(session, now);
  if (invalid) return { eligible: false, reason: `${invalid} There is nothing to rate.` };
  if (!isParticipant(session, userId)) {
    return { eligible: false, reason: 'Only people who played in the session can rate it.' };
  }
  if (!hasEnded(session, now)) {
    return { eligible: false, reason: 'Only completed sessions can be rated. This one hasn\'t ended yet.' };
  }
  if (session.ratedBy.some((id) => idOf(id) === String(userId))) {
    return { eligible: false, reason: 'You have already rated this session.' };
  }
  if (isLegacyCompleted(session)) return { eligible: true, reason: null };
  if (isNoShow(session, userId, now)) {
    return { eligible: false, reason: 'Other players reported that you didn\'t show up, so you can\'t rate this session.' };
  }
  if (!noShowReportBy(session, userId)) {
    return now <= noShowDeadline(session)
      ? { eligible: false, reason: 'Tell us who didn\'t show up before rating the other players.' }
      : { eligible: false, reason: 'The no-show check closed before you answered, so you can\'t rate this session.' };
  }
  return { eligible: true, reason: null };
}

export function validateRatingSubmission(session, raterId, ratings) {
  const { eligible, reason } = ratingEligibility(session, raterId);
  if (!eligible) throw new Error(reason);
  const reportedNoShows = noShowReportBy(session, raterId)?.noShows || [];

  const seen = new Set();
  for (const { userId, rating } of ratings) {
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new Error('Ratings must be whole numbers from 1 to 5');
    }
    if (String(userId) === String(raterId)) throw new Error('You cannot rate yourself');
    if (!isParticipant(session, userId)) throw new Error('You can only rate people who played in the session');
    if (reportedNoShows.some((id) => idOf(id) === String(userId))) {
      throw new Error('You can\'t rate a player you reported as a no-show');
    }
    if (seen.has(String(userId))) throw new Error('Each player can only be rated once per submission');
    seen.add(String(userId));
  }
}

// The joinClosesAt rule as a MongoDB filter: before the roster check, or
// before the start for a regular session that already has 2+ players.
export function joinOpenFilter(now = new Date()) {
  return {
    $or: [
      { startsAt: { $gt: new Date(now.getTime() + JOIN_CUTOFF_MS) } },
      {
        fullOnly: { $ne: true },
        startsAt: { $gt: now },
        $expr: { $gte: [{ $size: { $ifNull: ['$participants', []] } }, MIN_PLAYERS] }
      }
    ]
  };
}

export function joinableSessionFilter(now = new Date()) {
  return { status: 'upcoming', ...joinOpenFilter(now) };
}

// Players can leave until 5 minutes before the start (#361).
export function leavableSessionFilter(now = new Date()) {
  return { status: 'upcoming', startsAt: { $gt: new Date(now.getTime() + CHANGE_FREEZE_MS) } };
}

export function isOpen(session, now = new Date()) {
  return session.status === 'upcoming' && new Date(session.startsAt) > now;
}

// Matches sessions that have ended: by status, by stored end time, or (older
// sessions) 2 hours after they started. Cancelled sessions never count as ended.
export function endedSessionsFilter(now = new Date()) {
  return {
    status: { $ne: 'cancelled' },
    $or: [
      { status: 'completed' },
      { endsAt: { $lte: now } },
      { endsAt: { $exists: false }, startsAt: { $lte: new Date(now.getTime() - DEFAULT_SESSION_LENGTH_MS) } }
    ]
  };
}

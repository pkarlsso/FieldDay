// Unit tests for no-show reports and who may rate a session (#204, #280,
// #358, #360). Attendance comes from the "who didn't show up?" question, not
// from checking in.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  NO_SHOW_WINDOW_MS,
  isNoShow,
  noShowDeadline,
  noShowTally,
  noShowsFinalAt,
  ratingEligibility,
  validateRatingSubmission,
} from '../../src/utils/sessionRules.js';

const HOUR = 60 * 60 * 1000;
const START = new Date('2026-12-05T18:00:00Z');
const END = new Date('2026-12-05T20:00:00Z');
const AFTER = new Date(END.getTime() + HOUR);

function session(fields = {}) {
  return {
    status: 'upcoming',
    startsAt: START,
    endsAt: END,
    participants: ['host', 'a', 'b', 'c'],
    maxParticipants: 4,
    ratedBy: [],
    noShowReports: [],
    ...fields,
  };
}

const report = (reporter, noShows = []) => ({ reporter, noShows });

describe('noShowTally', () => {
  it('counts only other players\' answers', () => {
    const s = session({ noShowReports: [report('c', ['c']), report('a', ['c']), report('b')] });
    assert.deepEqual(noShowTally(s, 'c'), { flagged: 1, answered: 2 });
  });
});

describe('isNoShow', () => {
  it('needs more than half of the other answers', () => {
    assert.equal(isNoShow(session({ noShowReports: [report('a', ['c']), report('b')] }), 'c', AFTER), false);
    assert.equal(isNoShow(session({ noShowReports: [report('a', ['c']), report('b', ['c']), report('host')] }), 'c', AFTER), true);
  });

  it('accepts a single report when it is the only answer', () => {
    assert.equal(isNoShow(session({ noShowReports: [report('a', ['c'])] }), 'c', AFTER), true);
  });

  it('is false when nobody answered', () => {
    assert.equal(isNoShow(session(), 'c', AFTER), false);
  });

  it('is never true for a session that did not go ahead (#360)', () => {
    const hostOnly = session({ participants: ['host'], noShowReports: [report('a', ['host'])] });
    assert.equal(isNoShow(hostOnly, 'host', AFTER), false);
  });
});

describe('noShowDeadline and noShowsFinalAt', () => {
  it('closes the no-show question 48 hours after the end', () => {
    assert.equal(NO_SHOW_WINDOW_MS, 48 * HOUR);
    assert.equal(noShowDeadline(session()).getTime(), END.getTime() + 48 * HOUR);
    assert.deepEqual(noShowsFinalAt(session(), AFTER), noShowDeadline(session()));
  });

  it('has no final attendance for sessions that never needed it', () => {
    assert.equal(noShowsFinalAt(session({ status: 'cancelled' }), AFTER), null);
    assert.equal(noShowsFinalAt(session({ participants: ['host'] }), AFTER), null);
    assert.equal(noShowsFinalAt(session({ status: 'completed', endsAt: undefined }), AFTER), null);
  });
});

describe('ratingEligibility', () => {
  const reason = (s, userId, now = AFTER) => ratingEligibility(s, userId, now).reason;

  it('lets a player rate once they have answered the no-show question', () => {
    const s = session({ noShowReports: [report('a', [])] });
    assert.deepEqual(ratingEligibility(s, 'a', AFTER), { eligible: true, reason: null });
  });

  it('asks who did not show up before rating, instead of a check-in (#358)', () => {
    assert.match(reason(session(), 'a'), /Tell us who didn't show up/);
  });

  it('closes rating for players who missed the no-show question', () => {
    const late = new Date(END.getTime() + 48 * HOUR + 1);
    assert.match(reason(session(), 'a', late), /no-show check closed/);
  });

  it('stops players reported as no-shows from rating', () => {
    const s = session({ noShowReports: [report('a', ['c']), report('b', ['c']), report('c', [])] });
    assert.match(reason(s, 'c'), /didn't show up, so you can't rate/);
  });

  it('gives a clear reason for every other case', () => {
    assert.match(reason(session(), null), /Sign in/);
    assert.match(reason(session({ status: 'cancelled' }), 'a'), /cancelled/);
    assert.match(reason(session({ participants: ['host'] }), 'host'), /Nobody else joined.*nothing to rate/);
    assert.match(reason(session(), 'stranger'), /Only people who played/);
    assert.match(reason(session(), 'a', START), /hasn't ended yet/);
    assert.match(reason(session({ ratedBy: ['a'], noShowReports: [report('a')] }), 'a'), /already rated/);
  });

  it('keeps the old rule for sessions completed before no-show reports existed', () => {
    const legacy = session({ status: 'completed', endsAt: undefined });
    assert.deepEqual(ratingEligibility(legacy, 'a', AFTER), { eligible: true, reason: null });
  });
});

describe('validateRatingSubmission', () => {
  // validateRatingSubmission uses the real clock, so this session ended an
  // hour ago and its no-show question is still open.
  const ended = new Date(Date.now() - HOUR);
  const recent = () => session({
    startsAt: new Date(ended.getTime() - 2 * HOUR),
    endsAt: ended,
    noShowReports: [report('a', ['c'])],
  });

  it('accepts whole-number ratings of other players', () => {
    assert.doesNotThrow(() => validateRatingSubmission(recent(), 'a', [{ userId: 'host', rating: 5 }, { userId: 'b', rating: 1 }]));
  });

  it('rejects ratings outside 1-5 or not whole numbers', () => {
    for (const rating of [0, 6, 3.5, '4']) {
      assert.throws(() => validateRatingSubmission(recent(), 'a', [{ userId: 'b', rating }]), /whole numbers from 1 to 5/);
    }
  });

  it('rejects rating yourself, outsiders, reported no-shows and duplicates', () => {
    assert.throws(() => validateRatingSubmission(recent(), 'a', [{ userId: 'a', rating: 5 }]), /cannot rate yourself/);
    assert.throws(() => validateRatingSubmission(recent(), 'a', [{ userId: 'x', rating: 5 }]), /only rate people who played/);
    assert.throws(() => validateRatingSubmission(recent(), 'a', [{ userId: 'c', rating: 1 }]), /reported as a no-show/);
    assert.throws(
      () => validateRatingSubmission(recent(), 'a', [{ userId: 'b', rating: 4 }, { userId: 'b', rating: 2 }]),
      /only be rated once/,
    );
  });

  it('rejects the whole submission when the rater is not eligible', () => {
    assert.throws(() => validateRatingSubmission(recent(), 'b', [{ userId: 'a', rating: 5 }]), /Tell us who didn't show up/);
  });
});

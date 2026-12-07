// Unit tests for when a session can be joined, left and changed, and whether
// it goes ahead (#358, #360, #361, #375, #376).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHANGE_FREEZE_MS,
  DEFAULT_SESSION_LENGTH_MS,
  JOIN_CUTOFF_MS,
  MIN_PLAYERS,
  changesFreezeAt,
  hasEnded,
  invalidReason,
  isOpen,
  joinClosesAt,
  joinOpenFilter,
  leavableSessionFilter,
  rosterCheckAt,
  sessionEnd,
  sessionStatus,
} from '../../src/utils/sessionRules.js';

const MINUTE = 60 * 1000;
const START = new Date('2026-12-05T18:00:00Z');
const END = new Date('2026-12-05T20:00:00Z');
const at = (offsetMs) => new Date(START.getTime() + offsetMs);

function session(fields = {}) {
  return {
    status: 'upcoming',
    startsAt: START,
    endsAt: END,
    participants: ['host', 'a'],
    maxParticipants: 4,
    fullOnly: false,
    ...fields,
  };
}

describe('session timing constants', () => {
  it('locks changes and checks the roster 5 minutes before the start', () => {
    assert.equal(CHANGE_FREEZE_MS, 5 * MINUTE);
    assert.equal(JOIN_CUTOFF_MS, 5 * MINUTE);
    assert.equal(MIN_PLAYERS, 2);
  });
});

describe('sessionEnd and hasEnded', () => {
  it('uses the stored end time', () => {
    assert.deepEqual(sessionEnd(session()), END);
    assert.equal(hasEnded(session(), at(2 * 60 * MINUTE - 1)), false);
    assert.equal(hasEnded(session(), END), true);
  });

  it('assumes the default length for older sessions with no end time', () => {
    const older = session({ endsAt: undefined });
    assert.equal(sessionEnd(older).getTime(), START.getTime() + DEFAULT_SESSION_LENGTH_MS);
  });

  it('treats a stored completed status as ended even before the end time', () => {
    assert.equal(hasEnded(session({ status: 'completed' }), START), true);
  });
});

describe('changesFreezeAt and rosterCheckAt (#361, #376)', () => {
  it('are both 5 minutes before the start', () => {
    assert.deepEqual(changesFreezeAt(session()), at(-5 * MINUTE));
    assert.deepEqual(rosterCheckAt(session()), at(-5 * MINUTE));
  });
});

describe('joinClosesAt (#376)', () => {
  it('lets a regular session with 2+ players take players until it starts', () => {
    assert.deepEqual(joinClosesAt(session()), START);
  });

  it('closes a regular session that only has the host at the roster check', () => {
    assert.deepEqual(joinClosesAt(session({ participants: ['host'] })), at(-5 * MINUTE));
  });

  it('closes a full-only session at the roster check however many have joined', () => {
    assert.deepEqual(joinClosesAt(session({ fullOnly: true, participants: ['host', 'a', 'b'] })), at(-5 * MINUTE));
  });

  it('copes with a session that has no participants array', () => {
    assert.deepEqual(joinClosesAt(session({ participants: undefined })), at(-5 * MINUTE));
  });
});

describe('invalidReason (#360, #375)', () => {
  const hostOnly = session({ participants: ['host'] });

  it('does not decide anything before the roster check', () => {
    assert.equal(invalidReason(hostOnly, at(-5 * MINUTE - 1)), null);
  });

  it('calls off a session that only has the host from the roster check on', () => {
    assert.match(invalidReason(hostOnly, at(-5 * MINUTE)), /Nobody else joined/);
    assert.match(invalidReason(hostOnly, at(30 * MINUTE)), /Nobody else joined/);
  });

  it('calls off a full-only session that did not fill up', () => {
    const notFull = session({ fullOnly: true, participants: ['host', 'a', 'b'] });
    assert.match(invalidReason(notFull, at(-5 * MINUTE)), /only happens if it's full/);
  });

  it('lets a full-only session that filled up go ahead', () => {
    const full = session({ fullOnly: true, participants: ['host', 'a', 'b', 'c'] });
    assert.equal(invalidReason(full, at(-5 * MINUTE)), null);
  });

  it('lets a regular session with 2 players go ahead', () => {
    assert.equal(invalidReason(session(), at(-5 * MINUTE)), null);
  });

  it('leaves cancelled and legacy completed sessions alone', () => {
    assert.equal(invalidReason(session({ status: 'cancelled', participants: ['host'] }), END), null);
    assert.equal(invalidReason(session({ status: 'completed', endsAt: undefined, participants: ['host'] }), END), null);
  });
});

describe('sessionStatus', () => {
  it('moves a valid session from upcoming to in progress to completed', () => {
    assert.equal(sessionStatus(session(), at(-MINUTE)), 'upcoming');
    assert.equal(sessionStatus(session(), START), 'in_progress');
    assert.equal(sessionStatus(session(), END), 'completed');
  });

  it('shows a session that did not go ahead as invalid, then cancelled once it would have ended', () => {
    const hostOnly = session({ participants: ['host'] });
    assert.equal(sessionStatus(hostOnly, at(-10 * MINUTE)), 'upcoming');
    assert.equal(sessionStatus(hostOnly, at(-5 * MINUTE)), 'invalid');
    assert.equal(sessionStatus(hostOnly, at(MINUTE)), 'invalid');
    assert.equal(sessionStatus(hostOnly, END), 'cancelled');
  });

  it('keeps a session the host cancelled as cancelled', () => {
    assert.equal(sessionStatus(session({ status: 'cancelled' }), at(-60 * MINUTE)), 'cancelled');
  });
});

describe('isOpen', () => {
  it('is true only for upcoming sessions that have not started', () => {
    assert.equal(isOpen(session(), at(-1)), true);
    assert.equal(isOpen(session(), START), false);
    assert.equal(isOpen(session({ status: 'cancelled' }), at(-60 * MINUTE)), false);
  });
});

describe('MongoDB filters for joining and leaving', () => {
  const now = at(-30 * MINUTE);

  it('joinOpenFilter matches the joinClosesAt rule', () => {
    const [beforeRosterCheck, regularWithPlayers] = joinOpenFilter(now).$or;
    assert.deepEqual(beforeRosterCheck, { startsAt: { $gt: new Date(now.getTime() + JOIN_CUTOFF_MS) } });
    assert.deepEqual(regularWithPlayers.fullOnly, { $ne: true });
    assert.deepEqual(regularWithPlayers.startsAt, { $gt: now });
    assert.deepEqual(regularWithPlayers.$expr, { $gte: [{ $size: { $ifNull: ['$participants', []] } }, MIN_PLAYERS] });
  });

  it('leavableSessionFilter stops leaving 5 minutes before the start (#361)', () => {
    assert.deepEqual(leavableSessionFilter(now), {
      status: 'upcoming',
      startsAt: { $gt: new Date(now.getTime() + CHANGE_FREEZE_MS) },
    });
  });
});

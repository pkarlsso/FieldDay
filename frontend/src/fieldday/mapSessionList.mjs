// Build one entry per session, even when several use the same coordinates.
export function initialMapSessions(isLive, demoSessions) {
  return isLive ? [] : demoSessions;
}

export function mapSessionList(sessions) {
  return sessions.map((session) => {
    const capacityKnown = Number.isInteger(session.maxParticipants) && Array.isArray(session.participants);
    const spots = capacityKnown ? Math.max(0, session.maxParticipants - session.participants.length) : null;
    return { ...session, spotsLabel: spots === null ? 'Capacity unavailable' : `${spots} ${spots === 1 ? 'spot' : 'spots'} open` };
  });
}

export function sessionListMessage({ loading, error, count }) {
  if (loading) return 'Loading sessions…';
  if (error) return 'Could not load sessions. Please try again later.';
  return count === 0 ? 'No sessions available.' : null;
}

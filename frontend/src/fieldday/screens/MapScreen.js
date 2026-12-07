import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import MapView, { Callout, Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { getDiscoveryOrigin, loadDiscoverySessions } from '../discovery';
import { formatSessionTime, playersLabel, skillLabel } from '../sessionInfo';
import { useSessionUpdates } from '../useSessionUpdates';
import { colors, getSportConfig } from '../theme';
import logger from '../../logger';
import { graphql } from '../../api';
import { initialMapSessions, mapSessionList, sessionListMessage } from '../mapSessionList.mjs';

const useGoogleMaps = process.env.EXPO_PUBLIC_MAP_PROVIDER === 'google';
const DEFAULT_REGION = {
  latitude: 40.4237,
  longitude: -86.9212,
  latitudeDelta: 0.08,
  longitudeDelta: 0.08,
};
const DEMO_SESSIONS = [
  { id: 's1', sport: 'Pickleball', startsAt: '2026-04-12T18:00:00', location: 'Hildegard Park', latitude: 40.4237, longitude: -86.9212 },
  { id: 's2', sport: 'Soccer', startsAt: '2026-04-12T17:30:00', location: 'Central Field', latitude: 40.431, longitude: -86.915 },
  { id: 's3', sport: 'Basketball', startsAt: '2026-04-13T19:00:00', location: 'Co-Rec Courts', latitude: 40.428, longitude: -86.921 },
  { id: 's4', sport: 'Tennis', startsAt: '2026-04-18T10:00:00', location: 'Riverside Courts', latitude: 40.419, longitude: -86.907 },
  { id: 's5', sport: 'Volleyball', startsAt: '2026-04-12T20:15:00', location: 'Third Street Courts', latitude: 40.426, longitude: -86.93 },
  { id: 's6', sport: 'Running', startsAt: '2026-04-16T18:30:00', location: 'Discovery Park Loop', latitude: 40.438, longitude: -86.912 },
  { id: 's7', sport: 'Baseball', startsAt: '2026-04-17T17:45:00', location: 'Slater Hill', latitude: 40.416, longitude: -86.923 },
];
const useLiveData = process.env.EXPO_PUBLIC_LIVE_DATA !== 'false';

function SessionMarkerIcon({ sport, selected }) {
  const config = getSportConfig(sport);
  return (
    <View style={[styles.markerOuter, selected && { borderColor: config.color, borderWidth: 3 }]}>
      <View style={[styles.markerInner, { backgroundColor: config.color }]}>
        <MaterialCommunityIcons name={config.icon} size={20} color={colors.card} />
      </View>
    </View>
  );
}

function hasCoordinates(session) {
  return Number.isFinite(session?.locationPoint?.coordinates?.[0]) && Number.isFinite(session?.locationPoint?.coordinates?.[1]);
}

const RECORD_SESSION_OPEN = 'mutation($sessionId:ID!){recordSessionOpen(sessionId:$sessionId)}';

export default function MapScreen({ navigation }) {
  const [region, setRegion] = useState(DEFAULT_REGION);
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState(() => initialMapSessions(useLiveData, DEMO_SESSIONS));
  const [sessionsLoading, setSessionsLoading] = useState(useLiveData);
  const [sessionsError, setSessionsError] = useState(false);
  const requestId = useRef(0);
  const [selectedSessionId, setSelectedSessionId] = useState(null);
  const [origin, setOrigin] = useState(null);
  const [showSessionList, setShowSessionList] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function locateUser() {
      const location = await getDiscoveryOrigin();
      if (location) {
        if (mounted) {
          setOrigin(location);
          setRegion({ ...DEFAULT_REGION, latitude: location.latitude, longitude: location.longitude });
        }
      }
      if (mounted) setLoading(false);
    }
    locateUser().catch((error) => {
      logger.warn('Could not determine map location:', error);
      if (mounted) setLoading(false);
    });
    return () => { mounted = false; };
  }, []);

  const loadSessions = useCallback(() => {
    const currentRequest = ++requestId.current;
    setSessionsLoading(true);
    setSessionsError(false);
    loadDiscoverySessions({ origin }).then((data) => {
      if (currentRequest !== requestId.current) return;
      setSessions(data.filter(hasCoordinates).map((session) => ({
      id: session.id,
      sport: session.sport,
      startsAt: session.startsAt,
      location: session.location,
      venueDetail: session.venueDetail,
      skillLevel: session.skillLevel,
      skillRange: session.skillRange,
      maxParticipants: session.maxParticipants,
      participants: session.participants,
      latitude: session.locationPoint.coordinates[1],
      longitude: session.locationPoint.coordinates[0],
      })));
    }).catch((error) => {
      if (currentRequest !== requestId.current) return;
      setSessionsError(true);
      logger.error('Could not load map sessions:', error);
    }).finally(() => {
      if (currentRequest === requestId.current) setSessionsLoading(false);
    });
  }, [origin]);

  useEffect(() => {
    if (!useLiveData) return undefined;
    const timer = setTimeout(loadSessions, 0);
    return () => {
      clearTimeout(timer);
      requestId.current += 1;
    };
  }, [loadSessions]);
  // Keeps player counts on the markers current as people join and leave.
  useSessionUpdates(loadSessions, { enabled: useLiveData });

  function openSession(sessionId) {
    // Use the same authorized, best-effort feedback as marker callouts.
    if (useLiveData) graphql(RECORD_SESSION_OPEN, { sessionId }).catch(() => {});
    navigation?.navigate('SessionDetails', { sessionId });
  }

  const listMessage = sessionListMessage({ loading: sessionsLoading, error: sessionsError, count: sessions.length });

  return (
    <View style={styles.container}>
      <MapView
        style={styles.map}
        region={region}
        provider={Platform.OS === 'ios' && useGoogleMaps ? PROVIDER_GOOGLE : undefined}
        showsUserLocation
        showsMyLocationButton
      >
        {sessions.map((session) => (
          <Marker
            key={session.id}
            coordinate={session}
            anchor={{ x: 0.5, y: 0.5 }}
            title={session.sport}
            description={`${formatSessionTime(session.startsAt)} · ${session.location}`}
            accessibilityLabel={`${session.sport} session at ${session.location}`}
            onPress={() => setSelectedSessionId(session.id)}
          >
            <SessionMarkerIcon sport={session.sport} selected={session.id === selectedSessionId} />
            <Callout
              tooltip
              onPress={() => openSession(session.id)}
              accessibilityLabel={`Open ${session.sport} session details`}
            >
              <View style={styles.calloutCard}>
                <Text style={styles.calloutSport}>{session.sport}</Text>
                <Text style={styles.calloutDetail}>{formatSessionTime(session.startsAt)}</Text>
                <Text style={styles.calloutDetail}>{session.location}</Text>
                {session.venueDetail ? <Text style={styles.calloutDetail}>Meet at: {session.venueDetail}</Text> : null}
                {session.maxParticipants ? (
                  <Text style={styles.calloutDetail}>{playersLabel(session)} • {skillLabel(session)}</Text>
                ) : null}
                <Text style={styles.calloutAction}>Tap for session details</Text>
              </View>
            </Callout>
          </Marker>
        ))}
      </MapView>
      {loading && <View style={styles.status}><ActivityIndicator /><Text>Finding your location</Text></View>}
      <View style={styles.listPanel}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={showSessionList ? 'Hide session list' : 'Show session list'}
          accessibilityState={{ expanded: showSessionList }}
          onPress={() => setShowSessionList((current) => !current)}
          style={styles.listToggle}
        >
          <Text style={styles.listToggleText}>{showSessionList ? 'Hide sessions' : sessionsLoading ? 'Show sessions' : `Show sessions (${sessions.length})`}</Text>
        </TouchableOpacity>
        {showSessionList ? (
          <ScrollView style={styles.sessionList} keyboardShouldPersistTaps="handled" accessibilityLabel="Nearby sessions">
            {listMessage ? (
              <Text style={styles.listEmpty} accessibilityLiveRegion="polite">{listMessage}</Text>
            ) : null}
            {mapSessionList(sessions).map((session) => (
              <TouchableOpacity
                key={session.id}
                accessibilityRole="button"
                accessibilityLabel={`Open ${session.sport} at ${session.location}, ${formatSessionTime(session.startsAt)}, ${session.spotsLabel}${session.venueDetail ? `, meet at ${session.venueDetail}` : ''}`}
                onPress={() => openSession(session.id)}
                style={styles.listItem}
              >
                <Text style={styles.listTitle}>{session.sport} · {session.location}</Text>
                <Text style={styles.calloutDetail}>{formatSessionTime(session.startsAt)} · {session.spotsLabel}</Text>
                {session.venueDetail ? <Text style={styles.calloutDetail}>Meet at: {session.venueDetail}</Text> : null}
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
  status: { position: 'absolute', top: 58, alignSelf: 'center', flexDirection: 'row', gap: 8, backgroundColor: '#fff', padding: 10, borderRadius: 8 },
  listPanel: { position: 'absolute', bottom: 16, left: 16, right: 16, backgroundColor: colors.card, borderRadius: 12, overflow: 'hidden', elevation: 4 },
  listToggle: { padding: 14, alignItems: 'center' },
  listToggleText: { color: colors.purple, fontWeight: '800' },
  sessionList: { maxHeight: 240 },
  listItem: { paddingHorizontal: 14, paddingVertical: 12, borderTopWidth: 1, borderColor: colors.line },
  listTitle: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  listEmpty: { color: colors.muted, padding: 14 },
  markerOuter: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.ink,
    shadowOpacity: 0.18,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  markerInner: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  calloutCard: { width: 220, backgroundColor: '#fff', borderRadius: 12, padding: 14, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 6, elevation: 4 },
  calloutSport: { color: '#1f2937', fontSize: 17, fontWeight: '700', marginBottom: 6 },
  calloutDetail: { color: '#4b5563', fontSize: 14, lineHeight: 20 },
  calloutAction: { color: '#5856d6', fontSize: 13, fontWeight: '600', marginTop: 10 },
});

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { getDiscoveryOrigin, loadDiscoverySessions } from '../discovery';
import { formatSessionTime, playersLabel, skillLabel } from '../sessionInfo';
import { useSessionUpdates } from '../useSessionUpdates';
import { colors, getSportConfig } from '../theme';
import logger from '../../logger';
import {
  groupSessionsByMapPoint,
  isOversizedViewportError,
  MAP_VIEWPORT_SEARCH_DEBOUNCE_MS,
  regionToViewportBounds,
  viewportSearchFilter,
} from '../mapViewport';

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
  { id: 's8', sport: 'Volleyball', startsAt: '2026-04-13T20:00:00', location: 'Co-Rec Courts', latitude: 40.428, longitude: -86.921 },
  { id: 's4', sport: 'Tennis', startsAt: '2026-04-18T10:00:00', location: 'Riverside Courts', latitude: 40.419, longitude: -86.907 },
  { id: 's5', sport: 'Volleyball', startsAt: '2026-04-12T20:15:00', location: 'Third Street Courts', latitude: 40.426, longitude: -86.93 },
  { id: 's6', sport: 'Running', startsAt: '2026-04-16T18:30:00', location: 'Discovery Park Loop', latitude: 40.438, longitude: -86.912 },
  { id: 's7', sport: 'Baseball', startsAt: '2026-04-17T17:45:00', location: 'Slater Hill', latitude: 40.416, longitude: -86.923 },
];
const useLiveData = process.env.EXPO_PUBLIC_LIVE_DATA !== 'false';

function SessionMarkerIcon({ sport, selected, count }) {
  const config = getSportConfig(sport);
  return (
    <View style={[styles.markerOuter, selected && { borderColor: config.color, borderWidth: 3 }]}>
      <View style={[styles.markerInner, { backgroundColor: config.color }]}>
        {count > 1
          ? <Text style={styles.markerCount}>{count}</Text>
          : <MaterialCommunityIcons name={config.icon} size={20} color={colors.card} />}
      </View>
    </View>
  );
}

function hasCoordinates(session) {
  return Number.isFinite(session?.locationPoint?.coordinates?.[0]) && Number.isFinite(session?.locationPoint?.coordinates?.[1]);
}

export default function MapScreen({ navigation, filter }) {
  const mapRef = useRef(null);
  const movedMapRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [viewportTooBroad, setViewportTooBroad] = useState(false);
  const [sessions, setSessions] = useState(useLiveData ? [] : DEMO_SESSIONS);
  const [selection, setSelection] = useState(null);
  const groups = useMemo(() => groupSessionsByMapPoint(sessions), [sessions]);
  const selectedGroup = groups.find(({ key }) => key === selection?.key);
  const selectedIndex = Math.max(0, selectedGroup?.sessions.findIndex(({ id }) => id === selection?.id) ?? 0);
  const selectedSession = selectedGroup?.sessions[selectedIndex];

  function cycleSession(step) {
    const count = selectedGroup.sessions.length;
    const next = selectedGroup.sessions[(selectedIndex + step + count) % count];
    setSelection({ key: selectedGroup.key, id: next.id });
  }
  const regionRef = useRef(DEFAULT_REGION);
  const locationReadyRef = useRef(false);
  const activeBoundsRef = useRef(null);
  const debounceTimerRef = useRef(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    let mounted = true;
    async function locateUser() {
      const location = await getDiscoveryOrigin();
      if (!mounted) return;
      const nextRegion = location
        ? { ...DEFAULT_REGION, latitude: location.latitude, longitude: location.longitude }
        : DEFAULT_REGION;
      if (location && !movedMapRef.current) {
        regionRef.current = nextRegion;
        mapRef.current?.animateToRegion(nextRegion, 250);
      }
      locationReadyRef.current = true;
      setLoading(false);
    }
    locateUser().catch((error) => {
      logger.warn('Could not determine map location:', error);
      if (mounted) {
        locationReadyRef.current = true;
        setLoading(false);
      }
    });
    return () => { mounted = false; };
  }, []);

  const fetchViewport = useCallback(async (bounds, requestId) => {
    setSearching(true);
    setSearchError('');
    setViewportTooBroad(false);
    try {
      const data = await loadDiscoverySessions(viewportSearchFilter(filter, bounds));
      if (requestId !== requestIdRef.current) return;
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
    } catch (error) {
      if (requestId !== requestIdRef.current) return;
      if (isOversizedViewportError(error)) {
        activeBoundsRef.current = null;
        setSessions([]);
        setViewportTooBroad(true);
      } else {
        setSearchError(error.message || 'Could not load sessions for this map area.');
        logger.error('Could not load map sessions:', error);
      }
    } finally {
      if (requestId === requestIdRef.current) setSearching(false);
    }
  }, [filter]);

  const scheduleViewportSearch = useCallback((nextRegion) => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    const requestId = ++requestIdRef.current;
    const bounds = regionToViewportBounds(nextRegion);
    activeBoundsRef.current = bounds;
    setSearchError('');
    setViewportTooBroad(false);
    if (!bounds) {
      setSearching(false);
      const isFullWorld = Number.isFinite(nextRegion?.longitudeDelta) && Math.abs(nextRegion.longitudeDelta) >= 360;
      setViewportTooBroad(isFullWorld);
      setSearchError(isFullWorld ? '' : 'Unable to read the visible map area.');
      if (isFullWorld) setSessions([]);
      return;
    }
    if (useLiveData) {
      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        fetchViewport(bounds, requestId);
      }, MAP_VIEWPORT_SEARCH_DEBOUNCE_MS);
    }
  }, [fetchViewport]);

  const loadSessions = useCallback(() => {
    if (!useLiveData || !activeBoundsRef.current) return;
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = null;
    fetchViewport(activeBoundsRef.current, ++requestIdRef.current);
  }, [fetchViewport]);

  useEffect(() => {
    if (!loading) scheduleViewportSearch(regionRef.current);
  }, [loading, scheduleViewportSearch]);

  useEffect(() => () => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    requestIdRef.current += 1;
  }, []);

  const onRegionChangeComplete = useCallback((nextRegion) => {
    regionRef.current = nextRegion;
    if (locationReadyRef.current) scheduleViewportSearch(nextRegion);
  }, [scheduleViewportSearch]);

  // Keeps player counts on the markers current as people join and leave.
  useSessionUpdates(loadSessions, { enabled: useLiveData });

  return (
    <View style={styles.container}>
      <MapView
        style={styles.map}
        ref={mapRef}
        initialRegion={DEFAULT_REGION}
        onPanDrag={() => { movedMapRef.current = true; }}
        onPress={(event) => {
          if (event.nativeEvent.action !== 'marker-press') setSelection(null);
        }}
        onRegionChangeComplete={onRegionChangeComplete}
        provider={Platform.OS === 'ios' && useGoogleMaps ? PROVIDER_GOOGLE : undefined}
        showsUserLocation
        showsMyLocationButton
      >
        {groups.map((group) => {
          const first = group.sessions[0];
          const count = group.sessions.length;
          return (
            <Marker
              key={group.key}
              coordinate={group.coordinate}
              anchor={{ x: 0.5, y: 0.5 }}
              accessibilityLabel={count > 1 ? `${count} sessions at ${first.location}` : `${first.sport} at ${first.location}`}
              onPress={(event) => {
                event.stopPropagation();
                setSelection({ key: group.key, id: first.id });
              }}
            >
              <SessionMarkerIcon sport={first.sport} count={count} selected={group.key === selection?.key} />
            </Marker>
          );
        })}
      </MapView>
      {(loading || searching || searchError || viewportTooBroad) && (
        <View pointerEvents="none" style={styles.status} accessibilityLiveRegion="polite">
          {(loading || searching) && <ActivityIndicator size="small" color={colors.purple} />}
          <Text style={searchError ? styles.statusError : styles.statusText}>
            {loading ? 'Finding your location' : viewportTooBroad ? 'Zoom in to see sessions' : searchError || 'Updating sessions'}
          </Text>
        </View>
      )}
      {selectedSession && (
        <View style={styles.sessionCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.sessionSport}>{selectedSession.sport}</Text>
            <Pressable onPress={() => setSelection(null)} accessibilityRole="button" accessibilityLabel="Close sessions" hitSlop={8}>
              <MaterialCommunityIcons name="close" size={24} color={colors.ink} />
            </Pressable>
          </View>
          <Text style={styles.sessionDetail}>{formatSessionTime(selectedSession.startsAt)} · {selectedSession.location}</Text>
          {selectedSession.venueDetail ? <Text style={styles.sessionDetail}>Meet at: {selectedSession.venueDetail}</Text> : null}
          {selectedSession.maxParticipants ? <Text style={styles.sessionDetail}>{playersLabel(selectedSession)} · {skillLabel(selectedSession)}</Text> : null}
          <View style={styles.cardFooter}>
            {selectedGroup.sessions.length > 1 ? (
              <View style={styles.pagination}>
                <Pressable onPress={() => cycleSession(-1)} accessibilityRole="button" accessibilityLabel="Previous session" hitSlop={5}>
                  <MaterialCommunityIcons name="chevron-left" size={24} color={colors.purple} />
                </Pressable>
                <Text style={styles.sessionDetail} accessibilityLiveRegion="polite">{selectedIndex + 1} of {selectedGroup.sessions.length}</Text>
                <Pressable onPress={() => cycleSession(1)} accessibilityRole="button" accessibilityLabel="Next session" hitSlop={5}>
                  <MaterialCommunityIcons name="chevron-right" size={24} color={colors.purple} />
                </Pressable>
              </View>
            ) : <View />}
            <Pressable onPress={() => navigation?.navigate('SessionDetails', { sessionId: selectedSession.id })} accessibilityRole="button" style={styles.detailsButton}>
              <Text style={styles.detailsLabel}>View session</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
  status: { position: 'absolute', top: 54, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  statusText: { color: colors.ink, fontWeight: '600' },
  statusError: { color: '#b91c1c', fontWeight: '700' },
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
  markerCount: { color: colors.card, fontWeight: '800', fontSize: 13 },
  sessionCard: { position: 'absolute', bottom: 18, left: 16, right: 16, gap: 6, backgroundColor: colors.card, borderRadius: 18, padding: 14, borderWidth: 1, borderColor: colors.line },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  pagination: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sessionSport: { color: colors.ink, fontSize: 18, fontWeight: '800' },
  sessionDetail: { color: colors.text, fontSize: 13 },
  detailsButton: { backgroundColor: colors.purple, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12 },
  detailsLabel: { color: colors.card, fontWeight: '700' },
});

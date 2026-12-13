import { describe, it, test } from 'node:test';
import assert from 'node:assert/strict';
import {
	isOversizedViewportError,
	MAP_VIEWPORT_SEARCH_DEBOUNCE_MS,
	groupSessionsByMapPoint,
	regionToViewportBounds,
	viewportSearchFilter,
} from '../src/fieldday/mapViewport.js';

describe('map viewport search', () => {
	it('converts a map region into north/south/east/west bounds', () => {
		const bounds = regionToViewportBounds({
			latitude: 40.4,
			longitude: -86.9,
			latitudeDelta: 0.1,
			longitudeDelta: 0.2,
		});
		assert.equal(bounds.south, 40.35);
		assert.equal(bounds.west, -87);
		assert.ok(Math.abs(bounds.north - 40.45) < 1e-9);
		assert.ok(Math.abs(bounds.east + 86.8) < 1e-9);
	});

	it('represents antimeridian-crossing regions with west greater than east', () => {
		const bounds = regionToViewportBounds({
			latitude: 10,
			longitude: 179.9,
			latitudeDelta: 0.2,
			longitudeDelta: 1,
		});
		assert.ok(bounds.west > bounds.east);
		assert.ok(Math.abs(bounds.west - 179.4) < 1e-9);
		assert.ok(Math.abs(bounds.east + 179.6) < 1e-9);
	});

	it('returns null for invalid or full-world regions', () => {
		assert.equal(regionToViewportBounds(null), null);
		assert.equal(regionToViewportBounds({ latitude: 0, longitude: 0, latitudeDelta: 1, longitudeDelta: 360 }), null);
	});

	it('keeps a broad zoomed-out viewport for server validation and recognizes its rejection', () => {
		const bounds = regionToViewportBounds({
			latitude: 40.4,
			longitude: -86.9,
			latitudeDelta: 2,
			longitudeDelta: 2,
		});
		assert.ok(bounds);
		assert.deepEqual(viewportSearchFilter({}, bounds).viewportBounds, bounds);
		assert.equal(isOversizedViewportError(new Error('viewportBounds diagonal must not exceed 100 miles')), true);
	});

	it('uses viewport bounds instead of origin and radius while retaining other filters', () => {
		const bounds = { north: 1, south: 0, east: 1, west: 0 };
		assert.deepEqual(viewportSearchFilter({
			origin: { latitude: 0.5, longitude: 0.5 },
			maxDistanceMiles: 25,
			sports: ['Tennis'],
			tags: ['casual'],
		}, bounds), {
			sports: ['Tennis'],
			tags: ['casual'],
			viewportBounds: bounds,
		});
	});

	it('recognizes backend oversized-area errors and exposes the settle delay', () => {
		assert.equal(isOversizedViewportError(new Error('viewportBounds diagonal must not exceed 100 miles')), true);
		assert.equal(isOversizedViewportError(new Error('viewportBounds longitude span must not exceed 180 degrees')), true);
		assert.equal(isOversizedViewportError(new Error('network unavailable')), false);
		assert.equal(MAP_VIEWPORT_SEARCH_DEBOUNCE_MS, 220);
	});
});

test('shares a marker for co-located sessions and keeps nearby courts separate', () => {
  const base = { latitude: 40.4237, longitude: -86.9212 };
  const groups = groupSessionsByMapPoint([
    { ...base, id: 'later', startsAt: '2027-01-01T18:00:00Z' },
    { ...base, id: 'earlier', startsAt: '2027-01-01T17:00:00Z' },
    { ...base, longitude: -86.9215, id: 'next-court', startsAt: '2027-01-01T16:00:00Z' },
  ]);
  assert.deepEqual(groups.map((group) => group.sessions.map(({ id }) => id)), [
    ['earlier', 'later'], ['next-court'],
  ]);
});

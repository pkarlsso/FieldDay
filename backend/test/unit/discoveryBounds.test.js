import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import Session from '../../src/models/Session.js';
import resolvers from '../../src/graphql/resolvers.js';
import {
  discoveryViewportQuery,
  MAX_DISCOVERY_VIEWPORT_DIAGONAL_MILES,
  validateDiscoveryViewport,
} from '../../src/utils/discoveryBounds.js';

describe('discovery viewport bounds', () => {
  it('accepts a small viewport and builds a GeoJSON polygon query', () => {
    const bounds = { north: 40.5, south: 40.4, east: -86.8, west: -86.9 };
    assert.deepEqual(validateDiscoveryViewport(bounds), bounds);
    assert.deepEqual(discoveryViewportQuery(bounds), {
      $and: [
        {
          locationPoint: {
            $geoWithin: {
              $geometry: {
                type: 'Polygon',
                coordinates: [[[-86.9, 40.4], [-86.8, 40.4], [-86.8, 40.5], [-86.9, 40.5], [-86.9, 40.4]]],
              },
            },
          },
        },
        { 'locationPoint.coordinates.1': { $gte: 40.4, $lte: 40.5 } },
      ],
    });
  });

  it('splits antimeridian-crossing bounds into two polygons', () => {
    const query = discoveryViewportQuery({ north: 10, south: 9.5, east: -179.5, west: 179.5 });
    const [polygonFilter, latitudeFilter] = query.$and;
    assert.equal(polygonFilter.$or.length, 2);
    assert.deepEqual(polygonFilter.$or.map(({ locationPoint }) => locationPoint.$geoWithin.$geometry.coordinates[0]), [
      [[179.5, 9.5], [180, 9.5], [180, 10], [179.5, 10], [179.5, 9.5]],
      [[-180, 9.5], [-179.5, 9.5], [-179.5, 10], [-180, 10], [-180, 9.5]],
    ]);
    assert.deepEqual(latitudeFilter, { 'locationPoint.coordinates.1': { $gte: 9.5, $lte: 10 } });
  });

  it('omits the zero-width half when the west longitude is exactly 180', () => {
    const query = discoveryViewportQuery({ north: 10, south: 9.5, east: -179.5, west: 180 });
    const [polygonFilter] = query.$and;

    assert.equal(polygonFilter.$or.length, 1);
    assert.deepEqual(polygonFilter.$or[0].locationPoint.$geoWithin.$geometry.coordinates[0], [
      [-180, 9.5], [-179.5, 9.5], [-179.5, 10], [-180, 10], [-180, 9.5],
    ]);
  });

  it('rejects malformed, reversed, and overbroad bounds with client errors', () => {
    for (const bounds of [
      null,
      { north: 10, south: 9, east: 181, west: 0 },
      { north: 9, south: 10, east: 1, west: 0 },
      { north: 10, south: 9, east: 0, west: 0 },
      { north: 10, south: 9, east: 170, west: -170 },
      { north: 2, south: 0, east: 2, west: 0 },
    ]) {
      assert.throws(() => validateDiscoveryViewport(bounds), (error) => {
        assert.equal(error.extensions.code, 'BAD_USER_INPUT');
        return true;
      });
    }
  });

  it('documents the maximum supported diagonal', () => {
    assert.equal(MAX_DISCOVERY_VIEWPORT_DIAGONAL_MILES, 100);
  });

  it('preserves visibility and filters eligible sessions before applying the result cap', async () => {
    const viewer = { _id: 'viewer-id', friends: ['friend-host-id'] };
    const candidates = [
      { _id: 'not-eligible', skillRange: '1-2', locationPoint: { coordinates: [-86.9, 40.4] } },
      ...Array.from({ length: 101 }, (_, index) => ({
        _id: `eligible-${index}`,
        skillRange: '3-4',
        locationPoint: { coordinates: [-86.9, 40.4] },
      })),
    ];
    let capturedQuery;
    let capturedSort;
    let cursorClosed = false;
    const find = mock.method(Session, 'find', (query) => {
      capturedQuery = query;
      return {
        sort(sort) { capturedSort = sort; return this; },
        lean() { return this; },
        cursor: () => ({
          async *[Symbol.asyncIterator]() { yield* candidates; },
          async close() { cursorClosed = true; },
        }),
      };
    });
    const populate = mock.method(Session, 'populate', async (sessions) => sessions);

    try {
      const results = await resolvers.Query.getSessions(null, {
        status: 'upcoming',
        filter: {
          viewportBounds: { north: 40.5, south: 40.4, east: -86.8, west: -86.9 },
          origin: { longitude: -86.9, latitude: 40.4 },
          maxDistanceMiles: 12501,
          minSkillLevel: 3,
        },
      }, { currentUser: viewer });

      assert.equal(results.length, 100);
      assert.equal(results[0]._id, 'eligible-0');
      assert.equal(results[0].id, 'eligible-0');
      assert.deepEqual(capturedSort, { createdAt: -1, _id: -1 });
      assert.equal(cursorClosed, true);
      assert.deepEqual(capturedQuery.$or, [
        { visibility: { $in: ['PUBLIC', null] } },
        { host: viewer._id },
        { participants: viewer._id },
        { visibility: 'FRIENDS', host: { $in: viewer.friends } },
        { visibility: 'INVITE_ONLY', invitees: viewer._id },
      ]);
      assert.equal(capturedQuery.locationPoint, undefined);
      assert.equal(capturedQuery.$and.length, 2);
      assert.equal(capturedQuery.$and[1].$and[0].locationPoint.$geoWithin.$geometry.type, 'Polygon');
      assert.deepEqual(capturedQuery.$and[1].$and[1], {
        'locationPoint.coordinates.1': { $gte: 40.4, $lte: 40.5 },
      });
      assert.equal(populate.mock.calls[0].arguments[0].length, 100);
    } finally {
      find.mock.restore();
      populate.mock.restore();
    }
  });

  it('keeps radius results nearest-first and applies skill matching before the 500-result cap', async () => {
    const viewer = { _id: 'viewer-id', friends: [] };
    const candidates = [
      ...Array.from({ length: 500 }, (_, index) => ({
        _id: `not-eligible-${index}`,
        skillRange: '1-2',
        locationPoint: { coordinates: [-86.9, 40.4] },
      })),
      ...Array.from({ length: 501 }, (_, index) => ({
        _id: `eligible-${index}`,
        skillRange: '3-4',
        locationPoint: { coordinates: [-86.9, 40.4] },
      })),
    ];
    let capturedQuery;
    let sortCalled = false;
    let cursorClosed = false;
    const find = mock.method(Session, 'find', (query) => {
      capturedQuery = query;
      return {
        sort() { sortCalled = true; return this; },
        lean() { return this; },
        cursor: () => ({
          async *[Symbol.asyncIterator]() { yield* candidates; },
          async close() { cursorClosed = true; },
        }),
      };
    });
    const populate = mock.method(Session, 'populate', async (sessions) => sessions);

    try {
      const results = await resolvers.Query.getSessions(null, {
        status: 'upcoming',
        filter: {
          origin: { longitude: -86.9, latitude: 40.4 },
          maxDistanceMiles: 12500,
          minSkillLevel: 3,
        },
      }, { currentUser: viewer });

      assert.equal(results.length, 500);
      assert.equal(results[0].id, 'eligible-0');
      assert.equal(sortCalled, false, '$near order must not be overwritten');
      assert.equal(capturedQuery.locationPoint.$near.$maxDistance, 12500 * 1609.344);
      assert.equal(capturedQuery.$or[0].visibility.$in[0], 'PUBLIC');
      assert.equal(cursorClosed, true);
      assert.equal(populate.mock.calls[0].arguments[0].length, 500);
      await assert.rejects(resolvers.Query.getSessions(null, {
        status: 'upcoming',
        filter: { origin: { longitude: 0, latitude: 0 }, maxDistanceMiles: 12501 },
      }, { currentUser: viewer }), /no more than 12500/);
      assert.equal(find.mock.callCount(), 1, 'over-limit radii fail before querying');
    } finally {
      find.mock.restore();
      populate.mock.restore();
    }
  });

  it('keeps unlocated list discovery newest-first with the shared 500-result cap', async () => {
    const candidates = [
      { _id: 'not-eligible', skillRange: '1-2' },
      ...Array.from({ length: 501 }, (_, index) => ({
        _id: `eligible-${index}`,
        skillRange: '3-4',
      })),
    ];
    let capturedSort;
    let cursorClosed = false;
    const find = mock.method(Session, 'find', () => ({
      sort(sort) { capturedSort = sort; return this; },
      lean() { return this; },
      cursor: () => ({
        async *[Symbol.asyncIterator]() { yield* candidates; },
        async close() { cursorClosed = true; },
      }),
    }));
    const populate = mock.method(Session, 'populate', async (sessions) => sessions);

    try {
      const results = await resolvers.Query.getSessions(null, {
        status: 'upcoming',
        filter: { minSkillLevel: 3 },
      }, { currentUser: null });

      assert.equal(results.length, 500);
      assert.equal(results[0].id, 'eligible-0');
      assert.deepEqual(capturedSort, { createdAt: -1, _id: -1 });
      assert.equal(cursorClosed, true);
      assert.equal(populate.mock.calls[0].arguments[0].length, 500);
    } finally {
      find.mock.restore();
      populate.mock.restore();
    }
  });
});
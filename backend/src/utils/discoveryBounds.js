import { GraphQLError } from 'graphql';

export const MAX_DISCOVERY_VIEWPORT_DIAGONAL_MILES = 100;

const EARTH_RADIUS_MILES = 3958.7613;

function badBounds(message) {
  return new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT' } });
}

function distanceMiles(first, second) {
  const radians = (degrees) => degrees * Math.PI / 180;
  const latitudeDelta = radians(second.latitude - first.latitude);
  const longitudeDelta = radians(second.longitude - first.longitude);
  const haversine = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(radians(first.latitude)) * Math.cos(radians(second.latitude))
      * Math.sin(longitudeDelta / 2) ** 2;
  return 2 * EARTH_RADIUS_MILES * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

export function validateDiscoveryViewport(bounds) {
  if (!bounds || typeof bounds !== 'object') {
    throw badBounds('viewportBounds must include north, south, east, and west coordinates');
  }

  const { north, south, east, west } = bounds;
  if (![north, south, east, west].every(Number.isFinite)) {
    throw badBounds('viewportBounds coordinates must be finite numbers');
  }
  if (north < -90 || north > 90 || south < -90 || south > 90) {
    throw badBounds('viewportBounds latitude must be between -90 and 90');
  }
  if (east < -180 || east > 180 || west < -180 || west > 180) {
    throw badBounds('viewportBounds longitude must be between -180 and 180');
  }
  if (north <= south) {
    throw badBounds('viewportBounds north must be greater than south');
  }

  const longitudeSpan = (east - west + 360) % 360;
  if (longitudeSpan === 0) {
    throw badBounds('viewportBounds east and west must not be equal');
  }
  if (longitudeSpan > 180) {
    throw badBounds('viewportBounds longitude span must not exceed 180 degrees');
  }

  const corners = [
    { latitude: south, longitude: west },
    { latitude: north, longitude: east },
    { latitude: north, longitude: west },
    { latitude: south, longitude: east },
  ];
  const diagonal = Math.max(
    distanceMiles(corners[0], corners[1]),
    distanceMiles(corners[2], corners[3])
  );
  if (diagonal > MAX_DISCOVERY_VIEWPORT_DIAGONAL_MILES) {
    throw badBounds(`viewportBounds diagonal must not exceed ${MAX_DISCOVERY_VIEWPORT_DIAGONAL_MILES} miles`);
  }

  return { north, south, east, west };
}

function polygonQuery(west, south, east, north) {
  return {
    locationPoint: {
      $geoWithin: {
        $geometry: {
          type: 'Polygon',
          coordinates: [[
            [west, south],
            [east, south],
            [east, north],
            [west, north],
            [west, south],
          ]],
        },
      },
    },
  };
}

export function discoveryViewportQuery(bounds) {
  const validated = validateDiscoveryViewport(bounds);
  const latitudeBounds = {
    'locationPoint.coordinates.1': { $gte: validated.south, $lte: validated.north },
  };
  if (validated.west <= validated.east) {
    return {
      $and: [
        polygonQuery(validated.west, validated.south, validated.east, validated.north),
        latitudeBounds,
      ],
    };
  }

  const polygons = [
    validated.west < 180
      ? polygonQuery(validated.west, validated.south, 180, validated.north)
      : null,
    validated.east > -180
      ? polygonQuery(-180, validated.south, validated.east, validated.north)
      : null,
  ].filter(Boolean);

  return {
    $and: [
      { $or: polygons },
      latitudeBounds,
    ],
  };
}
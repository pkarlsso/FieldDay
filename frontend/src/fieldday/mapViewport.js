export const MAP_VIEWPORT_SEARCH_DEBOUNCE_MS = 400;

function normalizeLongitude(longitude) {
  return ((longitude + 180) % 360 + 360) % 360 - 180;
}

export function regionToViewportBounds(region) {
  const { latitude, longitude, latitudeDelta, longitudeDelta } = region || {};
  if (![latitude, longitude, latitudeDelta, longitudeDelta].every(Number.isFinite)
    || latitudeDelta <= 0 || longitudeDelta <= 0 || longitudeDelta >= 360) {
    return null;
  }

  const north = Math.min(90, latitude + latitudeDelta / 2);
  const south = Math.max(-90, latitude - latitudeDelta / 2);
  const west = normalizeLongitude(longitude - longitudeDelta / 2);
  const east = normalizeLongitude(longitude + longitudeDelta / 2);
  if (north <= south || west === east) return null;
  return { north, south, east, west };
}

export function viewportSearchFilter(filter = {}, viewportBounds) {
  const otherFilters = { ...filter };
  delete otherFilters.origin;
  delete otherFilters.maxDistanceMiles;
  return { ...otherFilters, viewportBounds };
}

export function isOversizedViewportError(error) {
  return /viewportBounds (?:diagonal|longitude span)/i.test(error?.message || '');
}
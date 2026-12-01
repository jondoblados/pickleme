// FR-022: pure helpers for choosing a venue's NEA forecast area. No network or DOM access.
// NEA publishes only a label point per area (where the name is drawn), not boundaries, so the
// nearest label point is a suggestion that organisers confirm or change.

/** Distance in km between two points (equirectangular; accurate to well under 1% across Singapore). */
export function distanceKm(lat1, lon1, lat2, lon2) {
  const x = (lon2 - lon1) * Math.cos(((lat1 + lat2) / 2) * Math.PI / 180)
  const y = lat2 - lat1
  return Math.sqrt(x * x + y * y) * 111.32
}

/** Areas sorted nearest first, each with its distance in km (1 decimal). */
export function rankAreas(areas, lat, lon) {
  if (!Array.isArray(areas) || !Number.isFinite(lat) || !Number.isFinite(lon)) return []
  return areas
    .filter(a => a && typeof a.name === 'string' && Number.isFinite(Number(a.latitude)) && Number.isFinite(Number(a.longitude)))
    .map(a => ({ name: a.name, km: Math.round(distanceKm(lat, lon, Number(a.latitude), Number(a.longitude)) * 10) / 10 }))
    .sort((a, b) => a.km - b.km || a.name.localeCompare(b.name))
}

/** How the chosen area is recorded: 'nearest' if it is the top suggestion, otherwise 'override'. */
export function methodFor(ranked, chosen) {
  return ranked.length && ranked[0].name === chosen ? 'nearest' : 'override'
}

/** True when the nearest two label points are within 1 km of each other's distance, so the choice is a close call. */
export function isCloseCall(ranked) {
  return ranked.length > 1 && ranked[1].km - ranked[0].km < 1
}

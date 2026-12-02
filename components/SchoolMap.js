// SchoolMap — OpenStreetMap embed for a school page.
// FREE: OpenStreetMap embed + Google Maps directions link. No API key,
// no paid service, no invented coordinates.
//
// Props:
//   lat, lng       number|null — school coordinates (from source data only).
//   name           string      — school name (iframe title / link text).
//   address        string      — street address, e.g. "123 Main St".
//   city, state    string      — e.g. "Austin", "TX".
//   zip            string      — e.g. "78701".
//   cityLat, cityLng number|null — fallback city-centre coordinates.
//
// Behaviour:
//   lat+lng present  -> exact map with a pin + "View larger map" +
//                       "Get directions" links.
//   only city coords -> city-level map (no pin) + caption saying the map
//                       shows the city area, not the exact location.
//   neither          -> no map at all, only the "Get directions" link.
//                       A pin is NEVER drawn from guessed coordinates.

function formatCoord(n) {
  return Number(n).toFixed(5);
}

function osmEmbedUrl(lat, lng, delta, withMarker) {
  const bbox = [
    formatCoord(lng - delta),
    formatCoord(lat - delta),
    formatCoord(lng + delta),
    formatCoord(lat + delta),
  ].join("%2C");
  const marker = withMarker
    ? `&marker=${formatCoord(lat)}%2C${formatCoord(lng)}`
    : "";
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik${marker}`;
}

function osmLargeUrl(lat, lng, zoom) {
  return `https://www.openstreetmap.org/?mlat=${formatCoord(lat)}&mlon=${formatCoord(lng)}#map=${zoom}/${formatCoord(lat)}/${formatCoord(lng)}`;
}

function directionsUrl({ address, city, state, zip }) {
  const parts = [address, city, state, zip].filter(Boolean).join(", ");
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(parts)}`;
}

function hasCoords(lat, lng) {
  return (
    lat != null &&
    lng != null &&
    Number.isFinite(Number(lat)) &&
    Number.isFinite(Number(lng))
  );
}

export default function SchoolMap({
  lat,
  lng,
  name,
  address,
  city,
  state,
  zip,
  cityLat,
  cityLng,
}) {
  const hasSchoolCoords = hasCoords(lat, lng);
  const hasCityCoords = hasCoords(cityLat, cityLng);
  const hasAddress = [address, city, state, zip].some(Boolean);
  const dirUrl = hasAddress
    ? directionsUrl({ address, city, state, zip })
    : null;

  // No coordinates at all: no map, no pin — directions link only.
  if (!hasSchoolCoords && !hasCityCoords) {
    if (!dirUrl) return null;
    return (
      <div className="map-block">
        <p className="map-links">
          <a href={dirUrl} target="_blank" rel="noopener noreferrer">
            Get directions →
          </a>
        </p>
        <p className="data-note">
          No map is shown because the source data does not include
          coordinates for this school.
        </p>
      </div>
    );
  }

  const exact = hasSchoolCoords;
  const mapLat = exact ? Number(lat) : Number(cityLat);
  const mapLng = exact ? Number(lng) : Number(cityLng);
  // Tight zoom for an exact pin, wide zoom for a city area.
  const delta = exact ? 0.02 : 0.09;
  const zoom = exact ? 15 : 12;

  return (
    <div className="map-block">
      <div className="map-frame">
        <iframe
          title={`Map showing ${exact ? "the location of" : "the area around"} ${name || "this school"}`}
          src={osmEmbedUrl(mapLat, mapLng, delta, exact)}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
      {!exact && (
        <p className="map-caption">
          Map shows the city area — exact location not in the source data.
        </p>
      )}
      <p className="map-links">
        <a
          href={osmLargeUrl(mapLat, mapLng, zoom)}
          target="_blank"
          rel="noopener noreferrer"
        >
          View larger map
        </a>
        {dirUrl && (
          <>
            {" · "}
            <a href={dirUrl} target="_blank" rel="noopener noreferrer">
              Get directions →
            </a>
          </>
        )}
      </p>
      <p className="data-note">Map data © OpenStreetMap contributors.</p>
    </div>
  );
}

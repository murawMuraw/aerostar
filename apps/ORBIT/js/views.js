/* ORBIT — synchronized map windows */
const EARTH_RADIUS_KM = 6371;
const HUMAN_VIEW_FOV_DEG = 60; // Approximate central viewing field, not the full peripheral field of the human eye.
const TILE_SIZE = 256;

let orbitMap = null;
let groundMap = null;
let issMarker = null;
let subpointMarker = null;
let groundTrack = null;
let lastFollow = 0;
let lastTrackBuild = 0;
let lastGroundScale = 0;

function icon(className) {
  return L.divIcon({ className: "", html: `<div class="${className}"></div>`, iconSize: [16, 16], iconAnchor: [8, 8] });
}

function splitTrack(points) {
  const segments = [];
  let segment = [];
  for (const point of points) {
    if (segment.length && Math.abs(point[1] - segment[segment.length - 1][1]) > 180) {
      if (segment.length > 1) segments.push(segment);
      segment = [];
    }
    segment.push(point);
  }
  if (segment.length > 1) segments.push(segment);
  return segments;
}

export function initializeViews() {
  if (!window.L) throw new Error("Leaflet did not load");

  orbitMap = L.map("orbit-map", { zoomControl: true, worldCopyJump: true, attributionControl: true }).setView([15, 0], 2);
  L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
    subdomains: "abcd", maxZoom: 18,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
  }).addTo(orbitMap);

  groundMap = L.map("ground-map", { zoomControl: true, worldCopyJump: true, attributionControl: true }).setView([0, 0], 3);
  L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
    maxZoom: 19,
    attribution: "Imagery &copy; Esri, Maxar, Earthstar Geographics"
  }).addTo(groundMap);

  issMarker = L.marker([0, 0], { icon: icon("iss-marker"), title: "International Space Station" }).addTo(orbitMap);
  subpointMarker = L.marker([0, 0], { icon: icon("subpoint-marker"), title: "ISS subsatellite point" }).addTo(groundMap);
  groundTrack = L.layerGroup().addTo(orbitMap);

  setTimeout(() => { orbitMap.invalidateSize(); groundMap.invalidateSize(); }, 150);
}

function calculateGroundScale(latitude, altitudeKm, widthPx) {
  const fov = HUMAN_VIEW_FOV_DEG * Math.PI / 180;
  const footprintKm = 2 * altitudeKm * Math.tan(fov / 2);
  const latitudeFactor = Math.max(0.08, Math.cos(latitude * Math.PI / 180));
  const circumferenceKm = 2 * Math.PI * EARTH_RADIUS_KM;
  const zoom = Math.log2((circumferenceKm * 1000 * latitudeFactor * widthPx) / (TILE_SIZE * footprintKm * 1000));
  return { footprintKm, zoom: Math.max(2, Math.min(12, zoom)) };
}

function rebuildTrack(calculateOrbit, now) {
  const points = [];
  // A 90-minute predicted ground track, sampled every 60 seconds from the current TLE.
  for (let minute = 0; minute <= 90; minute++) {
    const sample = calculateOrbit(new Date(now.getTime() + minute * 60 * 1000));
    points.push([sample.latitude, sample.longitude]);
  }
  groundTrack.clearLayers();
  for (const segment of splitTrack(points)) {
    L.polyline(segment, { color: "#70c9f4", weight: 2, opacity: 0.72, dashArray: "5 7" }).addTo(groundTrack);
  }
  lastTrackBuild = Date.now();
}

export function updateViews(data, calculateOrbit) {
  if (!orbitMap || !groundMap || !data) return;
  const latlng = [data.latitude, data.longitude];
  issMarker.setLatLng(latlng);
  subpointMarker.setLatLng(latlng);

  const nowMs = Date.now();
  if (nowMs - lastFollow > 4500) {
    orbitMap.panTo(latlng, { animate: true, duration: 0.8 });
    const size = groundMap.getSize();
    const scale = calculateGroundScale(data.latitude, data.altitude, Math.max(320, size.x));
    groundMap.setView(latlng, scale.zoom, { animate: true, duration: 0.7 });
    document.getElementById("ground-scale").textContent =
      `GROUND FOOTPRINT: ≈ ${Math.round(scale.footprintKm)} KM`;
    document.getElementById("ground-view-status").textContent =
      `ALT ${Math.round(data.altitude)} KM · ${HUMAN_VIEW_FOV_DEG}° FIELD`;
    lastGroundScale = scale.footprintKm;
    lastFollow = nowMs;
  }

  if (nowMs - lastTrackBuild > 60000) {
    try { rebuildTrack(calculateOrbit, new Date()); }
    catch (error) { console.warn("[ORBIT] Ground track update failed:", error); }
  }

  document.getElementById("orbit-view-status").textContent =
    `${data.latitude.toFixed(1)}° / ${data.longitude.toFixed(1)}°`;
}

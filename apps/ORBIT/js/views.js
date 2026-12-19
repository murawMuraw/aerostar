
/* =========================================
   ORBIT — SYNCHRONIZED EARTH VIEWS
   LEFT: OpenStreetMap
   RIGHT: Esri World Imagery
   ISS: CelesTrak TLE + SGP4
   ========================================= */

const EARTH_RADIUS_KM = 6371;
const HUMAN_VIEW_FOV_DEG = 60;

let orbitMap = null;
let groundMap = null;

let issMarker = null;
let subpointMarker = null;
let groundTrack = null;

let lastFollow = 0;
let lastTrackBuild = 0;

const TILE_SIZE = 256;

/* =========================================
   MARKERS
   ========================================= */

function createMarker(className) {
  return L.divIcon({
    className: "",
    html: `<div class="${className}"></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8]
  });
}

/* =========================================
   INITIALIZE MAPS
   ========================================= */

export function initializeViews() {

  if (!window.L) {
    throw new Error("Leaflet not loaded");
  }

  /* LEFT WINDOW — OPENSTREETMAP */

  orbitMap = L.map("orbit-map", {
    zoomControl: true,
    worldCopyJump: true,
    attributionControl: true
  }).setView([15, 0], 2);

  L.tileLayer(
    "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }
  ).addTo(orbitMap);

  /* RIGHT WINDOW — ESRI SATELLITE */

  groundMap = L.map("ground-map", {
    zoomControl: true,
    worldCopyJump: true,
    attributionControl: true
  }).setView([0, 0], 3);

  L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    {
      maxZoom: 19,
      attribution:
        "Imagery &copy; Esri, Maxar, Earthstar Geographics"
    }
  ).addTo(groundMap);

  /* ISS MARKER */

  issMarker = L.marker(
    [0, 0],
    {
      icon: createMarker("iss-marker"),
      title: "International Space Station"
    }
  ).addTo(orbitMap);

  /* SUBSATELLITE POINT */

  subpointMarker = L.marker(
    [0, 0],
    {
      icon: createMarker("subpoint-marker"),
      title: "ISS ground position"
    }
  ).addTo(groundMap);

  /* ORBIT TRACK */

  groundTrack = L.layerGroup().addTo(orbitMap);

  setTimeout(() => {
    orbitMap.invalidateSize();
    groundMap.invalidateSize();
  }, 300);

  console.info("[ORBIT] Two map views initialized");
}

/* =========================================
   GROUND FOOTPRINT
   ========================================= */

function calculateGroundScale(
  latitude,
  altitudeKm,
  widthPx
) {

  const fov =
    HUMAN_VIEW_FOV_DEG * Math.PI / 180;

  const footprintKm =
    2 * altitudeKm * Math.tan(fov / 2);

  const latitudeFactor = Math.max(
    0.08,
    Math.cos(latitude * Math.PI / 180)
  );

  const circumferenceKm =
    2 * Math.PI * EARTH_RADIUS_KM;

  const zoom = Math.log2(
    (
      circumferenceKm *
      1000 *
      latitudeFactor *
      widthPx
    ) /
    (
      TILE_SIZE *
      footprintKm *
      1000
    )
  );

  return {
    footprintKm,
    zoom: Math.max(2, Math.min(12, zoom))
  };
}

/* =========================================
   ANTIMERIDIAN HANDLING
   ========================================= */

function splitTrack(points) {

  const segments = [];
  let segment = [];

  for (const point of points) {

    if (
      segment.length > 0 &&
      Math.abs(
        point[1] -
        segment[segment.length - 1][1]
      ) > 180
    ) {

      if (segment.length > 1) {
        segments.push(segment);
      }

      segment = [];
    }

    segment.push(point);
  }

  if (segment.length > 1) {
    segments.push(segment);
  }

  return segments;
}

/* =========================================
   PREDICTED ORBIT TRACK
   ========================================= */

function rebuildTrack(calculateOrbit, now) {

  const points = [];

  // Predict the next 90 minutes.
  // Samples every 60 seconds.

  for (let minute = 0; minute <= 90; minute++) {

    const sample = calculateOrbit(
      new Date(
        now.getTime() +
        minute * 60 * 1000
      )
    );

    points.push([
      sample.latitude,
      sample.longitude
    ]);
  }

  groundTrack.clearLayers();

  for (const segment of splitTrack(points)) {

    L.polyline(
      segment,
      {
        color: "#70c9f4",
        weight: 2,
        opacity: 0.75,
        dashArray: "5 7"
      }
    ).addTo(groundTrack);
  }

  lastTrackBuild = Date.now();
}

/* =========================================
   UPDATE BOTH WINDOWS
   ========================================= */

export function updateViews(data, calculateOrbit) {

  if (
    !orbitMap ||
    !groundMap ||
    !data
  ) {
    return;
  }

  const latlng = [
    data.latitude,
    data.longitude
  ];

  /* UPDATE ISS POSITION */

  issMarker.setLatLng(latlng);

  /* UPDATE GROUND POSITION */

  subpointMarker.setLatLng(latlng);

  const nowMs = Date.now();

  /* FOLLOW ISS */

  if (nowMs - lastFollow > 4500) {

    orbitMap.panTo(
      latlng,
      {
        animate: true,
        duration: 0.8
      }
    );

    /* SATELLITE IMAGE SCALE */

    const size = groundMap.getSize();

    const scale = calculateGroundScale(
      data.latitude,
      data.altitude,
      Math.max(320, size.x)
    );

    groundMap.setView(
      latlng,
      scale.zoom,
      {
        animate: true,
        duration: 0.7
      }
    );

    /* DISPLAY FOOTPRINT */

    const footprint =
      document.getElementById("ground-scale");

    if (footprint) {
      footprint.textContent =
        `GROUND FOOTPRINT: ≈ ${Math.round(scale.footprintKm)} KM`;
    }

    const groundStatus =
      document.getElementById("ground-view-status");

    if (groundStatus) {
      groundStatus.textContent =
        `ALT ${Math.round(data.altitude)} KM · ${HUMAN_VIEW_FOV_DEG}° FIELD`;
    }

    lastFollow = nowMs;
  }

  /* UPDATE ORBIT TRACK */

  if (nowMs - lastTrackBuild > 60000) {

    try {

      rebuildTrack(
        calculateOrbit,
        new Date()
      );

    } catch (error) {

      console.warn(
        "[ORBIT] Track update failed:",
        error
      );
    }
  }

  /* POSITION STATUS */

  const orbitStatus =
    document.getElementById("orbit-view-status");

  if (orbitStatus) {
    orbitStatus.textContent =
      `${data.latitude.toFixed(1)}° / ${data.longitude.toFixed(1)}°`;
  }
}

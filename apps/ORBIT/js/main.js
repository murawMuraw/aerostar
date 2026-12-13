
/* =========================================
   ORBIT — MAIN APPLICATION
   NASA REAL CAMERA + ISS TELEMETRY
   ========================================= */

import { initializeVideo } from "./video.js";

import {
  initializeOrbit,
  calculateOrbit,
  isOrbitReady
} from "./orbit.js";

/* =========================================
   DOM ELEMENTS
   ========================================= */

const elements = {
  status: document.getElementById("mission-status"),
  dataStatus: document.getElementById("data-status"),

  altitude: document.getElementById("altitude"),
  velocity: document.getElementById("velocity"),
  latitude: document.getElementById("latitude"),
  longitude: document.getElementById("longitude"),
  orbitNumber: document.getElementById("orbit-number"),

  clock: document.getElementById("mission-clock")
};

/* =========================================
   HELPERS
   ========================================= */

function setStatus(message) {
  if (elements.status) {
    elements.status.textContent = message;
  }
}

function setDataStatus(message) {
  if (elements.dataStatus) {
    elements.dataStatus.textContent = message;
  }
}

function formatNumber(value, decimals = 1) {
  return Number.isFinite(value)
    ? value.toFixed(decimals)
    : "---";
}

function formatCoordinate(value, positive, negative) {
  if (!Number.isFinite(value)) return "---";

  return (
    Math.abs(value).toFixed(2) +
    "° " +
    (value >= 0 ? positive : negative)
  );
}

/* =========================================
   UTC CLOCK
   ========================================= */

function updateClock() {
  if (!elements.clock) return;

  elements.clock.textContent =
    new Date().toISOString().substring(11, 19);
}

/* =========================================
   TELEMETRY
   ========================================= */

function updateTelemetry(data) {
  if (!data) return;

  if (elements.altitude) {
    elements.altitude.textContent =
      formatNumber(data.altitude, 1);
  }

  if (elements.velocity) {
    elements.velocity.textContent =
      formatNumber(data.speed, 0);
  }

  if (elements.latitude) {
    elements.latitude.textContent =
      formatCoordinate(data.latitude, "N", "S");
  }

  if (elements.longitude) {
    elements.longitude.textContent =
      formatCoordinate(data.longitude, "E", "W");
  }

  // A real orbit counter is not calculated yet.
  if (elements.orbitNumber) {
    elements.orbitNumber.textContent = "---";
  }
}

/* =========================================
   ORBIT TELEMETRY UPDATE
   ========================================= */

function updateOrbitTelemetry() {
  if (!isOrbitReady()) return;

  try {
    const data = calculateOrbit(new Date());

    updateTelemetry(data);
    setDataStatus("ORBIT DATA CONNECTED");

  } catch (error) {
    console.error("[ORBIT] Telemetry error:", error);
    setDataStatus("ORBIT DATA TEMPORARILY UNAVAILABLE");
  }
}

/* =========================================
   START APPLICATION
   ========================================= */

async function startApplication() {
  console.info("[ORBIT] Starting application");

  // Video must not depend on CelesTrak or SGP4.
  initializeVideo();

  setStatus("LIVE EARTH OBSERVATION");
  setDataStatus("CONNECTING TO ORBIT DATA");

  updateClock();

  // Clock continues even if orbit data is unavailable.
  setInterval(updateClock, 1000);

  // Try to load ISS orbit data independently.
  try {
    await initializeOrbit();

    updateOrbitTelemetry();

    // Refresh telemetry once per second.
    setInterval(updateOrbitTelemetry, 1000);

    console.info("[ORBIT] Telemetry started");

  } catch (error) {
    console.error("[ORBIT] Orbit initialization failed:", error);

    setDataStatus("ORBIT DATA UNAVAILABLE");
  }

  console.info("[ORBIT] Application initialized");
}

/* =========================================
   START
   ========================================= */

startApplication();

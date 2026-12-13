
/* =========================================
   ORBIT — MAIN APPLICATION
   ========================================= */

import {
  initializeVideo,
  destroyVideo
} from "./video.js";

import {
  initializeOrbit,
  calculateOrbit
} from "./orbit.js";

import {
  initializeEarth,
  updateEarth,
  resizeEarth
} from "./earth.js";

const elements = {
  canvas: document.getElementById("orbit-canvas"),

  status: document.getElementById("mission-status"),
  dataStatus: document.getElementById("data-status"),

  altitude: document.getElementById("altitude"),
  velocity: document.getElementById("velocity"),
  latitude: document.getElementById("latitude"),
  longitude: document.getElementById("longitude"),
  orbitNumber: document.getElementById("orbit-number"),

  clock: document.getElementById("mission-clock"),

  live: document.getElementById("live-button"),
  pause: document.getElementById("pause-button"),
  speed: document.getElementById("speed-button")
};

let running = false;
let paused = false;

let simulationTime = Date.now();
let lastFrameTime = 0;
let lastTelemetryUpdate = 0;

let playbackSpeed = 1;

const SPEEDS = [1, 10, 60];

let previousOrbitData = null;

/* =========================================
   UI HELPERS
   ========================================= */

function setStatus(message) {
  elements.status.textContent = message;
}

function setDataStatus(message) {
  elements.dataStatus.textContent = message;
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

function updateTelemetry(data, date) {

  elements.altitude.textContent =
    formatNumber(data.altitude, 1);

  elements.velocity.textContent =
    formatNumber(data.speed, 0);

  elements.latitude.textContent =
    formatCoordinate(data.latitude, "N", "S");

  elements.longitude.textContent =
    formatCoordinate(data.longitude, "E", "W");

  elements.clock.textContent =
    date.toISOString().substring(11, 19);

  /*
   * Approximate orbit count.
   * A precise mission orbit counter will
   * be implemented separately.
   */

  elements.orbitNumber.textContent =
    data.altitude > 0 ? "~" : "---";
}

/* =========================================
   PLAYBACK CONTROLS
   ========================================= */

function updateButtons() {

  elements.live.classList.toggle(
    "active",
    !paused && playbackSpeed === 1
  );

  elements.pause.classList.toggle(
    "active",
    paused
  );

  elements.speed.classList.toggle(
    "active",
    !paused && playbackSpeed > 1
  );

  elements.speed.textContent =
    playbackSpeed + "×";
}

elements.live.addEventListener("click", () => {

  simulationTime = Date.now();

  playbackSpeed = 1;
  paused = false;

  setStatus("LIVE ORBIT");

  updateButtons();
});

elements.pause.addEventListener("click", () => {

  paused = !paused;

  setStatus(
    paused ? "SIMULATION PAUSED" : "ORBITAL SIMULATION"
  );

  updateButtons();
});

elements.speed.addEventListener("click", () => {

  const index = SPEEDS.indexOf(playbackSpeed);

  playbackSpeed =
    SPEEDS[(index + 1) % SPEEDS.length];

  paused = false;

  setStatus("ACCELERATED SIMULATION");

  updateButtons();
});

/* =========================================
   MAIN ANIMATION LOOP
   ========================================= */

function animate(timestamp) {

  requestAnimationFrame(animate);

  if (!running) return;

  if (!lastFrameTime) {
    lastFrameTime = timestamp;
  }

  const delta = Math.min(
    (timestamp - lastFrameTime) / 1000,
    0.25
  );

  lastFrameTime = timestamp;

  if (!paused) {
    simulationTime +=
      delta * 1000 * playbackSpeed;
  }

  const simulationDate = new Date(simulationTime);

  try {

    const orbitData = calculateOrbit(simulationDate);

    updateEarth(orbitData, simulationDate);

    previousOrbitData = orbitData;

    if (timestamp - lastTelemetryUpdate >= 1000) {

      updateTelemetry(orbitData, simulationDate);

      lastTelemetryUpdate = timestamp;
    }

  } catch (error) {

    console.error("[ORBIT] Frame error:", error);

    setDataStatus("ORBIT CALCULATION ERROR");
  }
}

/* =========================================
   RESIZE HANDLING
   ========================================= */

const resizeObserver = new ResizeObserver(() => {
  resizeEarth();
});

resizeObserver.observe(elements.canvas);

/* =========================================
   APPLICATION START
   ========================================= */

async function startOrbit() {

  try {

    setStatus("CONNECTING TO ISS ORBIT DATA");
    setDataStatus("DOWNLOADING TLE");

    await initializeOrbit();

    setDataStatus("INITIALIZING EARTH");

    await initializeEarth(elements.canvas);

    /*
     * Remove the temporary CSS Earth
     * after Three.js has successfully loaded.
     */

    const fallback =
      document.querySelector(".earth-fallback");

    if (fallback) {
      fallback.remove();
    }

    simulationTime = Date.now();

    running = true;

     initializeVideo();

    setStatus("ISS ORBITAL SIMULATION");
    setDataStatus("ORBIT DATA CONNECTED");

    updateButtons();

    requestAnimationFrame(animate);

    console.info("[ORBIT] Application started");

  } catch (error) {

    console.error("[ORBIT] Startup failed:", error);

    setStatus("CONNECTION ERROR");
    setDataStatus("UNABLE TO LOAD ORBIT DATA");

  }
}

/* =========================================
   VISIBILITY HANDLING
   ========================================= */

document.addEventListener("visibilitychange", () => {

  lastFrameTime = 0;

  /*
   * Simulation time is based on its own clock.
   * It continues while the tab is inactive.
   */

});

/* =========================================
   START
   ========================================= */

startOrbit();


/* ORBIT — ISS position and Earth observation */
import { initializeOrbit, calculateOrbit, isOrbitReady } from "./orbit.js";
import { initializeViews, updateViews } from "./views.js";

const el = {
  status: document.getElementById("mission-status"),
  dataStatus: document.getElementById("data-status"),
  altitude: document.getElementById("altitude"),
  velocity: document.getElementById("velocity"),
  latitude: document.getElementById("latitude"),
  longitude: document.getElementById("longitude"),
  orbitNumber: document.getElementById("orbit-number"),
  clock: document.getElementById("mission-clock")
};

function setDataStatus(message) {
  if (el.dataStatus) el.dataStatus.textContent = message;
}
function fmt(value, digits = 1) {
  return Number.isFinite(value) ? value.toFixed(digits) : "—";
}
function coord(value, positive, negative) {
  if (!Number.isFinite(value)) return "—";
  return `${Math.abs(value).toFixed(2)}° ${value >= 0 ? positive : negative}`;
}
function updateClock() {
  if (el.clock) el.clock.textContent = new Date().toISOString().slice(11, 19);
}
function updateTelemetry(data) {
  el.altitude.textContent = fmt(data.altitude, 1);
  el.velocity.textContent = fmt(data.speed, 0);
  el.latitude.textContent = coord(data.latitude, "N", "S");
  el.longitude.textContent = coord(data.longitude, "E", "W");
  el.orbitNumber.textContent = "—";
}
function update() {
  if (!isOrbitReady()) return;
  try {
    const data = calculateOrbit(new Date());
    updateTelemetry(data);
    updateViews(data, calculateOrbit);
    setDataStatus("ISS ORBIT DATA CONNECTED");
  } catch (error) {
    console.error("[ORBIT] Update failed:", error);
    setDataStatus("ORBIT DATA TEMPORARILY UNAVAILABLE");
  }
}

async function start() {
  console.info("[ORBIT] Starting dual-view Earth observation");
  try {
    initializeViews();
    setDataStatus("CONNECTING TO CELESTRAK");
    updateClock();
    setInterval(updateClock, 1000);
    await initializeOrbit();
    update();
    setInterval(update, 1000);
    console.info("[ORBIT] Dual views initialized");
  } catch (error) {
    console.error("[ORBIT] Startup failed:", error);
    setDataStatus("ORBIT INITIALIZATION FAILED");
  }
}
start();

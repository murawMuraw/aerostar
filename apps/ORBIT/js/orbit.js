
/* =========================================
   ORBIT — ISS ORBIT CALCULATOR
   Real orbital propagation using SGP4
   ========================================= */

import {
  twoline2satrec,
  propagate,
  gstime,
  eciToGeodetic,
  degreesLat,
  degreesLong
} from "https://esm.sh/satellite.js@6.0.1";

const ISS_TLE_URL =
  "https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE";

let satrec = null;
let tleEpoch = null;

const EARTH_RADIUS_KM = 6371;

export async function initializeOrbit() {
  try {
    const response = await fetch(ISS_TLE_URL, {
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error(`CelesTrak HTTP ${response.status}`);
    }

    const text = await response.text();

    const lines = text.trim().split(/\r?\n/);

    const line1 = lines.find(line => line.startsWith("1 "));
    const line2 = lines.find(line => line.startsWith("2 "));

    if (!line1 || !line2) {
      throw new Error("Invalid ISS TLE data");
    }

    satrec = twoline2satrec(line1, line2);

    if (satrec.error !== 0) {
      throw new Error(`SGP4 initialization error: ${satrec.error}`);
    }

    tleEpoch = new Date();

    console.info("[ORBIT] ISS TLE loaded successfully");

    return true;

  } catch (error) {
    console.error("[ORBIT] Initialization failed:", error);
    throw error;
  }
}

/*
 * Calculate ISS position for a given date.
 *
 * Returns:
 * position: ECI coordinates in km
 * velocity: ECI velocity in km/s
 * latitude / longitude: geographic coordinates
 * altitude: km
 * speed: km/h
 */

export function calculateOrbit(date = new Date()) {

  if (!satrec) {
    throw new Error("Orbit model is not initialized");
  }

  const positionAndVelocity = propagate(satrec, date);

  if (
    !positionAndVelocity ||
    !positionAndVelocity.position ||
    !positionAndVelocity.velocity
  ) {
    throw new Error("SGP4 propagation failed");
  }

  const position = positionAndVelocity.position;
  const velocity = positionAndVelocity.velocity;

  const gmst = gstime(date);

  const geodetic = eciToGeodetic(position, gmst);

  const latitude = degreesLat(geodetic.latitude);
  const longitude = degreesLong(geodetic.longitude);

  const altitude = geodetic.height;

  const speed = Math.sqrt(
    velocity.x ** 2 +
    velocity.y ** 2 +
    velocity.z ** 2
  ) * 3600;

  const radius = Math.sqrt(
    position.x ** 2 +
    position.y ** 2 +
    position.z ** 2
  );

  return {
    date: date.toISOString(),
    gmst,
    position: {
      x: position.x,
      y: position.y,
      z: position.z
    },

    velocity: {
      x: velocity.x,
      y: velocity.y,
      z: velocity.z
    },

    latitude,
    longitude,
    altitude,

    speed,

    orbitalRadius: radius,

    earthRadius: EARTH_RADIUS_KM
  };
}

export function getOrbitEpoch() {
  return tleEpoch;
}

export function isOrbitReady() {
  return satrec !== null;
}


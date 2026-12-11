
/* =========================================
   ORBIT — CUPOLA CAMERA
   Camera attached to the ISS
   Earth-fixed coordinate system
   ========================================= */

const EARTH_RADIUS_KM = 6371;

/*
 * Convert ECI coordinates to Earth-fixed coordinates.
 * GMST is in radians.
 *
 * ECI:
 *   X, Y — equatorial plane
 *   Z    — north pole
 *
 * Three.js:
 *   X — Greenwich direction
 *   Y — north pole
 *   Z — east direction
 */

function eciToEarthFixed(THREE, vector, gmst) {
  const cosG = Math.cos(gmst);
  const sinG = Math.sin(gmst);

  const x = cosG * vector.x + sinG * vector.y;
  const y = -sinG * vector.x + cosG * vector.y;
  const z = vector.z;

  return new THREE.Vector3(x, z, y);
}

/* =========================================
   CREATE CAMERA
   ========================================= */

export function createCupolaCamera(THREE, aspect = 1) {

  const camera = new THREE.PerspectiveCamera(
    100,
    aspect,
    0.001,
    100
  );

  camera.position.set(0, 0, 1.066);
  camera.up.set(0, 1, 0);
  camera.lookAt(0, 0, 0);

  camera.updateProjectionMatrix();

  return camera;
}

/* =========================================
   UPDATE CAMERA
   ========================================= */

export function updateCupolaCamera(
  THREE,
  camera,
  orbitData
) {

  if (
    !camera ||
    !orbitData?.position ||
    !orbitData?.velocity ||
    !Number.isFinite(orbitData.gmst)
  ) {
    return;
  }

  const gmst = orbitData.gmst;

  const p = orbitData.position;
  const v = orbitData.velocity;

  // ISS position: ECI -> Earth-fixed -> Three.js

  const positionECI = new THREE.Vector3(
    p.x,
    p.y,
    p.z
  );

  const position = eciToEarthFixed(
    THREE,
    positionECI,
    gmst
  ).divideScalar(EARTH_RADIUS_KM);

  // ISS velocity in the same coordinate system

  const velocityECI = new THREE.Vector3(
    v.x,
    v.y,
    v.z
  );

  const velocity = eciToEarthFixed(
    THREE,
    velocityECI,
    gmst
  ).normalize();

  // Direction from ISS to Earth's center

  const nadir = position.clone().negate().normalize();

  // Project velocity onto local horizontal plane

  const screenUp = velocity
    .clone()
    .addScaledVector(
      nadir,
      -velocity.dot(nadir)
    );

  // Fallback if velocity is almost vertical

  if (screenUp.lengthSq() < 1e-8) {

    const north = new THREE.Vector3(0, 1, 0);

    screenUp.copy(
      north.addScaledVector(
        nadir,
        -north.dot(nadir)
      )
    );
  }

  screenUp.normalize();

  camera.position.copy(position);
  camera.up.copy(screenUp);

  camera.lookAt(0, 0, 0);

  camera.updateMatrixWorld(true);
}

/* =========================================
   EXPORT COORDINATE CONVERSION
   ========================================= */

export function convertECIToThree(
  THREE,
  vector,
  gmst
) {
  return eciToEarthFixed(THREE, vector, gmst);
}

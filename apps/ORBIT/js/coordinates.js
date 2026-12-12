
/* =========================================
   ORBIT — COORDINATE SYSTEM
   ECI -> ECEF -> THREE.JS

   Earth-fixed Three.js axes:
   X = Greenwich / longitude 0°
   Y = North Pole
   Z = longitude 90° West

   Earth sphere remains stationary.
   ========================================= */

export const EARTH_RADIUS_KM = 6371;

export function eciToThree(THREE, vector, gmst) {
  const cosG = Math.cos(gmst);
  const sinG = Math.sin(gmst);

  // ECI -> Earth-Centered Earth-Fixed.
  const xEcef =
    cosG * vector.x +
    sinG * vector.y;

  const yEcef =
    -sinG * vector.x +
    cosG * vector.y;

  const zEcef = vector.z;

  // ECEF -> Three.js.
  // SphereGeometry uses +Y as its north axis
  // and the standard equirectangular UV orientation.
  return new THREE.Vector3(
    xEcef,
    zEcef,
    -yEcef
  );
}

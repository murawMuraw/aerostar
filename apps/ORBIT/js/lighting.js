
/* =========================================
   ORBIT — SOLAR LIGHTING
   Sun position and Earth illumination
   Earth-fixed Three.js coordinate system
   ========================================= */

import {
  eciToThree
} from "./coordinates.js";

/*
 * Approximate geocentric Sun position
 * in equatorial inertial coordinates.
 */

function calculateSunECI(THREE, date) {
  const jd =
    date.getTime() / 86400000 + 2440587.5;

  const n = jd - 2451545.0;

  const meanLongitude = THREE.MathUtils.degToRad(
    (280.460 + 0.9856474 * n) % 360
  );

  const meanAnomaly = THREE.MathUtils.degToRad(
    (357.528 + 0.9856003 * n) % 360
  );

  const eclipticLongitude =
    meanLongitude +
    THREE.MathUtils.degToRad(1.915) *
      Math.sin(meanAnomaly) +
    THREE.MathUtils.degToRad(0.020) *
      Math.sin(2 * meanAnomaly);

  const obliquity = THREE.MathUtils.degToRad(
    23.439 - 0.0000004 * n
  );

  return new THREE.Vector3(
    Math.cos(eclipticLongitude),
    Math.cos(obliquity) *
      Math.sin(eclipticLongitude),
    Math.sin(obliquity) *
      Math.sin(eclipticLongitude)
  ).normalize();
}

/* =========================================
   CREATE LIGHTING
   ========================================= */

export function createLighting(THREE, scene) {
  const ambient = new THREE.AmbientLight(
    0x8094b5,
    0.16
  );

  scene.add(ambient);

  const hemisphere = new THREE.HemisphereLight(
    0x9bbce5,
    0x101827,
    0.12
  );

  scene.add(hemisphere);

  const sunLight = new THREE.DirectionalLight(
    0xffffff,
    3.0
  );

  sunLight.position.set(10, 0, 0);
  sunLight.target.position.set(0, 0, 0);

  scene.add(sunLight);
  scene.add(sunLight.target);

  const sunDirection = new THREE.Vector3(1, 0, 0);

  function update(date, gmst) {
    const sunECI = calculateSunECI(
      THREE,
      date
    );

    /*
     * Use the same ECI -> Three.js
     * transformation as the ISS camera.
     */

    sunDirection.copy(
      eciToThree(
        THREE,
        sunECI,
        gmst
      )
    ).normalize();

    sunLight.position
      .copy(sunDirection)
      .multiplyScalar(10);

    sunLight.target.position.set(0, 0, 0);

    sunLight.updateMatrixWorld(true);

    return sunDirection;
  }

  return {
    update,
    sunDirection,
    sunLight,
    ambient,
    hemisphere
  };
}

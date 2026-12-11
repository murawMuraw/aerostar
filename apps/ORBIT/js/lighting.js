
/* =========================================
   ORBIT — SOLAR LIGHTING
   Sun position and Earth illumination
   ========================================= */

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
   ECI -> EARTH FIXED -> THREE.JS
   ========================================= */

function sunToEarthFixed(THREE, sunECI, gmst) {

  const cosG = Math.cos(gmst);
  const sinG = Math.sin(gmst);

  const x =
    cosG * sunECI.x +
    sinG * sunECI.y;

  const y =
    -sinG * sunECI.x +
    cosG * sunECI.y;

  const z = sunECI.z;

  return new THREE.Vector3(
    x,
    z,
    y
  ).normalize();
}

/* =========================================
   CREATE LIGHTING
   ========================================= */

export function createLighting(THREE, scene) {

  // Very weak background illumination.
  // Avoid excessive brightness on the night side.

  const ambient = new THREE.AmbientLight(
    0x8094b5,
    0.16
  );

  scene.add(ambient);

  // Hemisphere illumination

  const hemisphere = new THREE.HemisphereLight(
    0x9bbce5,
    0x101827,
    0.12
  );

  scene.add(hemisphere);

  // Sun

  const sunLight = new THREE.DirectionalLight(
    0xffffff,
    3.0
  );

  sunLight.position.set(10, 0, 0);
  sunLight.target.position.set(0, 0, 0);

  scene.add(sunLight);
  scene.add(sunLight.target);

  const sunDirection = new THREE.Vector3(1, 0, 0);

  /* =====================================
     UPDATE SUN
     ===================================== */

  function update(date, gmst) {

    const sunECI = calculateSunECI(
      THREE,
      date
    );

    sunDirection.copy(
      sunToEarthFixed(
        THREE,
        sunECI,
        gmst
      )
    );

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

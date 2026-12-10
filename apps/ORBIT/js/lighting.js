
/* =========================================
   ORBIT — SOLAR LIGHTING
   Sun position and Earth illumination
   ========================================= */

export function createLighting(THREE, scene) {

  // Soft ambient illumination.
  // Prevents the night side from becoming completely black.
  const ambient = new THREE.HemisphereLight(
    0xb5d5ff,
    0x182338,
    0.55
  );

  scene.add(ambient);

  // Direct sunlight.
  const sunLight = new THREE.DirectionalLight(
    0xffffff,
    3.0
  );

  sunLight.position.set(10, 0, 0);
  sunLight.target.position.set(0, 0, 0);

  scene.add(sunLight);
  scene.add(sunLight.target);

  const sunDirection = new THREE.Vector3(1, 0, 0);

  function calculateSunDirection(date) {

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
      Math.cos(obliquity) * Math.sin(eclipticLongitude),
      Math.sin(obliquity) * Math.sin(eclipticLongitude)
    ).normalize();
  }

  function update(date) {

    sunDirection.copy(calculateSunDirection(date));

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
    sunLight
  };
}


/* =========================================
   ORBIT — CUPOLA CAMERA
   Camera attached to the ISS
   ========================================= */

const EARTH_RADIUS_KM = 6371;

export function createCupolaCamera(THREE, aspect = 1) {
  const camera = new THREE.PerspectiveCamera(
    90,
    aspect,
    0.001,
    100
  );

  camera.position.set(0, 0, 1.065);
  camera.up.set(0, 0, 1);

  camera.lookAt(0, 0, 0);

  return camera;
}

/* =========================================
   UPDATE CAMERA FROM ISS STATE
   ========================================= */

export function updateCupolaCamera(camera, orbitData) {
  if (!camera || !orbitData?.position || !orbitData?.velocity) {
    return;
  }

  const p = orbitData.position;
  const v = orbitData.velocity;

  // ECI position in Earth-radius units
  const position = new THREE.Vector3(
    p.x / EARTH_RADIUS_KM,
    p.y / EARTH_RADIUS_KM,
    p.z / EARTH_RADIUS_KM
  );

  // Direction from ISS toward Earth's center
  const nadir = position.clone().negate().normalize();

  // ISS velocity direction
  const velocity = new THREE.Vector3(
    v.x,
    v.y,
    v.z
  ).normalize();

  // Project velocity onto the plane perpendicular to nadir
  const screenUp = velocity
    .clone()
    .addScaledVector(nadir, -velocity.dot(nadir));

  if (screenUp.lengthSq() < 1e-8) {
    screenUp.set(0, 0, 1);
    screenUp.addScaledVector(
      nadir,
      -screenUp.dot(nadir)
    );
  }

  screenUp.normalize();

  camera.position.copy(position);
  camera.up.copy(screenUp);

  // Look toward Earth's center
  camera.lookAt(0, 0, 0);

  camera.updateMatrixWorld(true);
}


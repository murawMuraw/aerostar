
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

export function updateCupolaCamera(THREE, camera, orbitData) {
  if (!camera || !orbitData?.position || !orbitData?.velocity) {
    return;
  }

  const p = orbitData.position;
  const v = orbitData.velocity;

  const position = new THREE.Vector3(
    p.x / EARTH_RADIUS_KM,
    p.y / EARTH_RADIUS_KM,
    p.z / EARTH_RADIUS_KM
  );

  const nadir = position.clone().negate().normalize();

  const velocity = new THREE.Vector3(
    v.x,
    v.y,
    v.z
  ).normalize();

  const screenUp = velocity
    .clone()
    .addScaledVector(nadir, -velocity.dot(nadir));

  if (screenUp.lengthSq() < 1e-8) {
    const fallback = new THREE.Vector3(0, 0, 1);
    screenUp.copy(
      fallback.addScaledVector(nadir, -fallback.dot(nadir))
    );
  }

  screenUp.normalize();

  camera.position.copy(position);
  camera.up.copy(screenUp);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
}


/* =========================================
   ORBIT — CUPOLA CAMERA
   ISS-mounted camera with visible horizon
   ========================================= */

const EARTH_RADIUS_KM = 6371;
const VIEW_ANGLE = THREE_PLACEHOLDER;

export function createCupolaCamera(THREE, aspect = 1) {
  const camera = new THREE.PerspectiveCamera(
    90,
    aspect,
    0.001,
    100
  );

  camera.position.set(0, 0, 1.065);
  camera.up.set(0, 0, 1);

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

  // Направление строго вниз, к центру Земли.
  const nadir = position.clone().negate().normalize();

  // Направление движения МКС.
  const velocity = new THREE.Vector3(v.x, v.y, v.z).normalize();

  // Убираем радиальную составляющую скорости.
  const alongTrack = velocity
    .clone()
    .addScaledVector(nadir, -velocity.dot(nadir))
    .normalize();

  // Наклоняем взгляд вперёд относительно надира.
  const angle = THREE.MathUtils.degToRad(48);

  const viewDirection = nadir
    .clone()
    .multiplyScalar(Math.cos(angle))
    .addScaledVector(alongTrack, Math.sin(angle))
    .normalize();

  // Нормаль к плоскости орбиты.
  const orbitNormal = new THREE.Vector3()
    .crossVectors(position, velocity)
    .normalize();

  camera.position.copy(position);
  camera.up.copy(orbitNormal);

  camera.lookAt(
    position.clone().add(viewDirection)
  );

  camera.updateMatrixWorld(true);
}

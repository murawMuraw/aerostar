
/* =========================================
   ORBIT — CUPOLA CAMERA
   Camera attached to ISS
   Earth-fixed coordinate system
   Geometric horizon positioning
   ========================================= */

import {
  EARTH_RADIUS_KM,
  eciToThree
} from "./coordinates.js";

const HORIZON_MARGIN_DEG = 8;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function createCupolaCamera(THREE, aspect = 1) {
  const camera = new THREE.PerspectiveCamera(
    90,
    aspect,
    0.001,
    100
  );

  camera.up.set(0, 1, 0);

  return camera;
}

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

  /*
   * 1. ISS position:
   * ECI -> ECEF -> Three.js.
   */

  const position = eciToThree(
    THREE,
    orbitData.position,
    orbitData.gmst
  ).multiplyScalar(1 / EARTH_RADIUS_KM);

  /*
   * 2. ISS velocity:
   * transform into the same coordinate system.
   */

  const velocity = eciToThree(
    THREE,
    orbitData.velocity,
    orbitData.gmst
  ).normalize();

  /*
   * 3. Nadir direction:
   * from ISS towards Earth's centre.
   */

  const nadir = position.clone()
    .negate()
    .normalize();

  /*
   * 4. Along-track direction:
   * remove radial component of velocity.
   */

  const alongTrack = velocity
    .clone()
    .addScaledVector(
      nadir,
      -velocity.dot(nadir)
    );

  if (alongTrack.lengthSq() < 1e-10) {
    return;
  }

  alongTrack.normalize();

  /*
   * 5. Calculate geometric horizon.
   *
   * alpha = asin(R / r)
   *
   * alpha is the angular distance
   * from nadir to the visible horizon.
   */

  const orbitalRadiusKm =
    Number.isFinite(orbitData.orbitalRadius)
      ? orbitData.orbitalRadius
      : Math.hypot(
          orbitData.position.x,
          orbitData.position.y,
          orbitData.position.z
        );

  const radiusRatio = clamp(
    EARTH_RADIUS_KM / orbitalRadiusKm,
    0,
    1
  );

  const horizonAngle = Math.asin(radiusRatio);

  /*
   * 6. Position the horizon inside the image.
   *
   * The camera's vertical FOV is 90°.
   * We leave an 8° strip of space above
   * the visible horizon.
   *
   * The viewing angle is calculated from
   * altitude and camera FOV, not guessed.
   */

  const halfVerticalFov = THREE.MathUtils.degToRad(
    camera.fov * 0.5
  );

  const horizonMargin = THREE.MathUtils.degToRad(
    HORIZON_MARGIN_DEG
  );

  const viewAngle = clamp(
    horizonAngle - halfVerticalFov + horizonMargin,
    0,
    horizonAngle - THREE.MathUtils.degToRad(0.1)
  );

  /*
   * 7. Camera direction:
   * nadir + forward orbital direction.
   */

  const viewDirection = nadir
    .clone()
    .multiplyScalar(Math.cos(viewAngle))
    .addScaledVector(
      alongTrack,
      Math.sin(viewAngle)
    )
    .normalize();

  /*
   * 8. Camera orientation.
   *
   * Along-track direction is screen-up.
   * This places the Earth below the horizon.
   */

  camera.position.copy(position);
  camera.up.copy(alongTrack);

  camera.lookAt(
    position.clone().add(viewDirection)
  );

  camera.updateMatrixWorld(true);
}

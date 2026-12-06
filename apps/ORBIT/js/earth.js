
/* =========================================
   ORBIT — 3D EARTH AND CUPOLA CAMERA
   Three.js rendering
   ========================================= */

import * as THREE from
  "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

const EARTH_RADIUS = 6371;

const TEXTURES = {
  day: "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/earth_atmos_2048.jpg",

  clouds: "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/earth_clouds_1024.png",

  night: "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/earth_lights_2048.png"
};

let scene;
let camera;
let renderer;

let earth;
let clouds;
let atmosphere;
let sunLight;
let nightLights;

let initialized = false;

const textureLoader = new THREE.TextureLoader();

function loadTexture(url) {
  return new Promise((resolve, reject) => {
    textureLoader.load(url, resolve, undefined, reject);
  });
}

/* =========================================
   SUN POSITION
   Approximate geocentric solar direction
   ========================================= */

function getSunDirection(date) {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const n = jd - 2451545.0;

  const meanLongitude =
    THREE.MathUtils.degToRad((280.460 + 0.9856474 * n) % 360);

  const meanAnomaly =
    THREE.MathUtils.degToRad((357.528 + 0.9856003 * n) % 360);

  const eclipticLongitude =
    meanLongitude +
    THREE.MathUtils.degToRad(1.915) * Math.sin(meanAnomaly) +
    THREE.MathUtils.degToRad(0.020) * Math.sin(2 * meanAnomaly);

  const obliquity = THREE.MathUtils.degToRad(23.439 - 0.0000004 * n);

  return new THREE.Vector3(
    Math.cos(eclipticLongitude),
    Math.cos(obliquity) * Math.sin(eclipticLongitude),
    Math.sin(obliquity) * Math.sin(eclipticLongitude)
  ).normalize();
}

/* =========================================
   EARTH INITIALIZATION
   ========================================= */

export async function initializeEarth(canvas) {

  if (!canvas) {
    throw new Error("Earth canvas not found");
  }

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x02050b);

  camera = new THREE.PerspectiveCamera(
    100,
    1,
    0.001,
    100
  );

  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance"
  });

  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio || 1, 2)
  );

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  /* Lighting */

  scene.add(new THREE.AmbientLight(0x7895bd, 0.35));

  sunLight = new THREE.DirectionalLight(0xffffff, 3.0);
  scene.add(sunLight);

  /* Stars */

  const starGeometry = new THREE.BufferGeometry();
  const starPositions = [];

  for (let i = 0; i < 2500; i++) {
    const radius = 30 + Math.random() * 20;

    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);

    starPositions.push(
      radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.cos(phi),
      radius * Math.sin(phi) * Math.sin(theta)
    );
  }

  starGeometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(starPositions, 3)
  );

  const starMaterial = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.055,
    transparent: true,
    opacity: 0.85,
    sizeAttenuation: true
  });

  scene.add(new THREE.Points(starGeometry, starMaterial));

  /* Load Earth textures */

  const [dayTexture, cloudTexture, nightTexture] =
    await Promise.all([
      loadTexture(TEXTURES.day),
      loadTexture(TEXTURES.clouds),
      loadTexture(TEXTURES.night)
    ]);

  dayTexture.colorSpace = THREE.SRGBColorSpace;
  cloudTexture.colorSpace = THREE.SRGBColorSpace;
  nightTexture.colorSpace = THREE.SRGBColorSpace;

  /* Earth surface */

  const earthGeometry = new THREE.SphereGeometry(
    1,
    128,
    96
  );

  const earthMaterial = new THREE.MeshPhongMaterial({
    map: dayTexture,
    shininess: 12,
    specular: new THREE.Color(0x223344)
  });

  earth = new THREE.Mesh(earthGeometry, earthMaterial);

  /*
   * Earth sphere uses Z as its polar axis.
   * ECI coordinates are also represented in XYZ.
   */

  earth.rotation.x = Math.PI / 2;

  scene.add(earth);

  /* Night lights */

  const nightMaterial = new THREE.MeshBasicMaterial({
    map: nightTexture,
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  nightLights = new THREE.Mesh(
    new THREE.SphereGeometry(1.001, 128, 96),
    nightMaterial
  );

  nightLights.rotation.x = Math.PI / 2;
  scene.add(nightLights);

  /* Clouds */

  const cloudMaterial = new THREE.MeshPhongMaterial({
    map: cloudTexture,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  clouds = new THREE.Mesh(
    new THREE.SphereGeometry(1.003, 128, 96),
    cloudMaterial
  );

  clouds.rotation.x = Math.PI / 2;
  scene.add(clouds);

  /* Atmospheric glow */

  const atmosphereMaterial = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 vNormal;

      void main() {
        vNormal = normalize(normalMatrix * normal);

        gl_Position =
          projectionMatrix *
          modelViewMatrix *
          vec4(position, 1.0);
      }
    `,

    fragmentShader: `
      varying vec3 vNormal;

      void main() {
        float intensity =
          pow(0.72 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.0);

        gl_FragColor = vec4(
          0.16,
          0.48,
          0.95,
          intensity * 0.65
        );
      }
    `,

    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false
  });

  atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(1.018, 96, 64),
    atmosphereMaterial
  );

  atmosphere.rotation.x = Math.PI / 2;
  scene.add(atmosphere);

  resizeEarth();

  initialized = true;

  console.info("[ORBIT] Earth renderer initialized");

  return true;
}

/* =========================================
   UPDATE CAMERA AND EARTH
   ========================================= */

export function updateEarth(orbitData, date = new Date()) {

  if (!initialized || !orbitData) return;

  const p = orbitData.position;
  const v = orbitData.velocity;

  /*
   * Convert ISS ECI position from km
   * to Earth-radius units.
   */

  const position = new THREE.Vector3(
    p.x / EARTH_RADIUS,
    p.y / EARTH_RADIUS,
    p.z / EARTH_RADIUS
  );

  const velocity = new THREE.Vector3(
    v.x,
    v.y,
    v.z
  ).normalize();

  /*
   * Camera is located at the ISS.
   * It looks toward the center of Earth.
   */

  camera.position.copy(position);

  const directionToEarth = position.clone().negate().normalize();

  /*
   * Approximate station orientation:
   * velocity determines the vertical screen direction.
   */

  const screenUp = velocity
    .clone()
    .addScaledVector(
      directionToEarth,
      -velocity.dot(directionToEarth)
    );

  if (screenUp.lengthSq() > 0.000001) {
    camera.up.copy(screenUp.normalize());
  } else {
    camera.up.set(0, 0, 1);
  }

  camera.lookAt(0, 0, 0);

  /*
   * Earth rotates in the inertial ECI frame.
   * GMST is supplied by the orbital calculation.
   */

  if (Number.isFinite(orbitData.gmst)) {
    const rotation = orbitData.gmst;

    earth.rotation.z = rotation;
    clouds.rotation.z = rotation;
    nightLights.rotation.z = rotation;
    atmosphere.rotation.z = rotation;
  }

  /* Update sunlight */

  const sunDirection = getSunDirection(date);

  sunLight.position.copy(sunDirection.multiplyScalar(10));

  renderer.render(scene, camera);
}

/* =========================================
   RESIZE
   ========================================= */

export function resizeEarth() {

  if (!renderer || !camera) return;

  const canvas = renderer.domElement;

  const width = canvas.clientWidth;
  const height = canvas.clientHeight;

  if (!width || !height) return;

  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  renderer.setSize(width, height, false);
}

/* =========================================
   CLEANUP
   ========================================= */

export function destroyEarth() {

  if (!initialized) return;

  renderer.dispose();

  scene.traverse(object => {
    if (object.geometry) {
      object.geometry.dispose();
    }

    if (object.material) {
      const materials = Array.isArray(object.material)
        ? object.material
        : [object.material];

      materials.forEach(material => material.dispose());
    }
  });

  initialized = false;
}

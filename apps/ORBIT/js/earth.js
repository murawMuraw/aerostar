
/* =========================================
   ORBIT — EARTH RENDERER
   Three.js scene and Earth visualization
   ========================================= */

import * as THREE from
  "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

import {
  createCupolaCamera,
  updateCupolaCamera
} from "./camera.js";

import {
  createLighting
} from "./lighting.js";

const EARTH_RADIUS_KM = 6371;

const TEXTURES = {
  day:
    "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/earth_atmos_2048.jpg",

  clouds:
    "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/earth_clouds_1024.png",

  night:
    "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/earth_lights_2048.png"
};

let scene;
let camera;
let renderer;

let earthRoot;
let earth;
let clouds;
let nightLights;
let atmosphere;

let lighting;

let initialized = false;

const textureLoader = new THREE.TextureLoader();

/* =========================================
   TEXTURE LOADING
   ========================================= */

function loadTexture(url, optional = false) {
  return new Promise((resolve, reject) => {
    textureLoader.load(
      url,
      texture => resolve(texture),
      undefined,
      error => {
        if (optional) {
          console.warn("[ORBIT] Optional texture unavailable:", url);
          resolve(null);
        } else {
          reject(error);
        }
      }
    );
  });
}

/* =========================================
   STAR FIELD
   ========================================= */

function createStarField() {
  const geometry = new THREE.BufferGeometry();
  const positions = [];

  for (let i = 0; i < 3000; i++) {
    const radius = 30 + Math.random() * 30;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);

    positions.push(
      radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.cos(phi),
      radius * Math.sin(phi) * Math.sin(theta)
    );
  }

  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3)
  );

  const material = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.045,
    transparent: true,
    opacity: 0.85,
    sizeAttenuation: true
  });

  scene.add(new THREE.Points(geometry, material));
}

/* =========================================
   EARTH ROTATION GROUP
   ========================================= */

function createEarthGroup() {
  earthRoot = new THREE.Group();
  scene.add(earthRoot);
}

/* =========================================
   EARTH SURFACE
   ========================================= */

function createEarthSurface(texture) {
  const geometry = new THREE.SphereGeometry(
    1,
    192,
    128
  );

  const material = new THREE.MeshPhongMaterial({
    map: texture,
    shininess: 8,
    specular: new THREE.Color(0x263b50)
  });

  earth = new THREE.Mesh(geometry, material);

  // Align the geographic north axis with ECI Z.
  earth.rotation.x = Math.PI / 2;

  earthRoot.add(earth);
}

/* =========================================
   NIGHT LIGHTS
   ========================================= */

function createNightLights(texture) {
  if (!texture) return;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      map: { value: texture },
      sunDirection: {
        value: new THREE.Vector3(1, 0, 0)
      },
      intensity: { value: 1.0 }
    },

    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldNormal;

      void main() {
        vUv = uv;

        vWorldNormal = normalize(
          mat3(modelMatrix) * normal
        );

        gl_Position =
          projectionMatrix *
          modelViewMatrix *
          vec4(position, 1.0);
      }
    `,

    fragmentShader: `
      uniform sampler2D map;
      uniform vec3 sunDirection;
      uniform float intensity;

      varying vec2 vUv;
      varying vec3 vWorldNormal;

      void main() {
        vec4 city = texture2D(map, vUv);

        float daylight = dot(
          normalize(vWorldNormal),
          normalize(sunDirection)
        );

        float nightMask =
          1.0 - smoothstep(-0.08, 0.12, daylight);

        float brightness = max(
          max(city.r, city.g),
          city.b
        );

        float alpha =
          nightMask * brightness * intensity;

        gl_FragColor = vec4(
          city.rgb * intensity,
          alpha
        );
      }
    `,

    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  nightLights = new THREE.Mesh(
    new THREE.SphereGeometry(1.002, 192, 128),
    material
  );

  nightLights.rotation.x = Math.PI / 2;
  nightLights.renderOrder = 2;

  earthRoot.add(nightLights);
}

/* =========================================
   CLOUD LAYER
   ========================================= */

function createCloudLayer(texture) {
  if (!texture) return;

  const material = new THREE.MeshPhongMaterial({
    map: texture,
    color: 0xffffff,
    transparent: true,
    opacity: 0.30,
    depthWrite: false
  });

  clouds = new THREE.Mesh(
    new THREE.SphereGeometry(1.006, 192, 128),
    material
  );

  clouds.rotation.x = Math.PI / 2;
  clouds.renderOrder = 3;

  earthRoot.add(clouds);
}

/* =========================================
   ATMOSPHERE
   ========================================= */

function createAtmosphere() {
  const material = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewPosition;

      void main() {
        vec4 mvPosition =
          modelViewMatrix * vec4(position, 1.0);

        vNormalView = normalize(
          normalMatrix * normal
        );

        vViewPosition = -mvPosition.xyz;

        gl_Position =
          projectionMatrix * mvPosition;
      }
    `,

    fragmentShader: `
      varying vec3 vNormalView;
      varying vec3 vViewPosition;

      void main() {
        float viewDot = abs(
          dot(
            normalize(vNormalView),
            normalize(vViewPosition)
          )
        );

        float rim = pow(
          1.0 - viewDot,
          3.0
        );

        gl_FragColor = vec4(
          0.12,
          0.42,
          0.95,
          rim * 0.70
        );
      }
    `,

    side: THREE.BackSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(1.018, 128, 96),
    material
  );

  atmosphere.rotation.x = Math.PI / 2;
  atmosphere.renderOrder = 4;

  earthRoot.add(atmosphere);
}

/* =========================================
   INITIALIZE EARTH
   ========================================= */

export async function initializeEarth(canvas) {
  if (!canvas) {
    throw new Error("Earth canvas not found");
  }

  if (initialized) {
    return true;
  }

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x02050b);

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
  renderer.toneMappingExposure = 1.35;

  camera = createCupolaCamera(
    THREE,
    canvas.clientWidth / Math.max(canvas.clientHeight, 1)
  );

  scene.add(camera);

  lighting = createLighting(THREE, scene);

  createStarField();

  // The daytime Earth texture is required.
  // Clouds and city lights are optional.
  const [dayTexture, cloudTexture, nightTexture] =
    await Promise.all([
      loadTexture(TEXTURES.day),
      loadTexture(TEXTURES.clouds, true),
      loadTexture(TEXTURES.night, true)
    ]);

  dayTexture.colorSpace = THREE.SRGBColorSpace;

  if (cloudTexture) {
    cloudTexture.colorSpace = THREE.SRGBColorSpace;
  }

  if (nightTexture) {
    nightTexture.colorSpace = THREE.SRGBColorSpace;
  }

  createEarthGroup();
  createEarthSurface(dayTexture);
  createNightLights(nightTexture);
  createCloudLayer(cloudTexture);
  createAtmosphere();

  resizeEarth();

  initialized = true;

  console.info("[ORBIT] Earth renderer initialized");

  return true;
}

/* =========================================
   UPDATE EARTH AND CAMERA
   ========================================= */

export function updateEarth(orbitData, date = new Date()) {
  if (!initialized || !orbitData) return;

  // Update camera from current ISS position.
  updateCupolaCamera(THREE, camera, orbitData);

  // Rotate Earth from ECI to its current inertial orientation.
  if (Number.isFinite(orbitData.gmst)) {
    earthRoot.rotation.z = orbitData.gmst;
  }

  // Update solar direction and illumination.
  const sunDirection = lighting.update(date);

  if (nightLights) {
    nightLights.material.uniforms.sunDirection.value.copy(
      sunDirection
    );
  }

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

  const disposedTextures = new Set();

  scene.traverse(object => {
    if (object.geometry) {
      object.geometry.dispose();
    }

    if (!object.material) return;

    const materials = Array.isArray(object.material)
      ? object.material
      : [object.material];

    materials.forEach(material => {
      for (const value of Object.values(material)) {
        if (value && value.isTexture && !disposedTextures.has(value)) {
          value.dispose();
          disposedTextures.add(value);
        }
      }

      if (material.uniforms) {
        for (const uniform of Object.values(material.uniforms)) {
          const value = uniform?.value;

          if (value?.isTexture && !disposedTextures.has(value)) {
            value.dispose();
            disposedTextures.add(value);
          }
        }
      }

      material.dispose();
    });
  });

  renderer.dispose();

  initialized = false;

  scene = null;
  camera = null;
  renderer = null;
  earthRoot = null;
  earth = null;
  clouds = null;
  nightLights = null;
  atmosphere = null;
  lighting = null;
}

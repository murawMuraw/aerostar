
/* =========================================
   ORBIT — EARTH RENDERER
   Three.js
   Earth-fixed coordinate system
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


const TEXTURES = {

  day:
    "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/earth_atmos_2048.jpg",

  clouds:
    "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/earth_clouds_1024.png",

  night:
    "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/earth_lights_2048.png"

};


/* =========================================
   MODULE STATE
   ========================================= */

let scene = null;
let camera = null;
let renderer = null;

let earth = null;
let clouds = null;
let nightLights = null;
let atmosphere = null;

let lighting = null;

let initialized = false;

const textureLoader = new THREE.TextureLoader();


/* =========================================
   TEXTURE LOADER
   ========================================= */

function loadTexture(url) {

  return new Promise((resolve, reject) => {

    textureLoader.load(
      url,
      resolve,
      undefined,
      reject
    );

  });

}


/* =========================================
   STARS
   ========================================= */

function createStars() {

  const geometry = new THREE.BufferGeometry();

  const positions = [];

  for (let i = 0; i < 2500; i++) {

    const radius = 30 + Math.random() * 20;

    const theta = Math.random() * Math.PI * 2;

    const phi = Math.acos(
      2 * Math.random() - 1
    );

    positions.push(
      radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.cos(phi),
      radius * Math.sin(phi) * Math.sin(theta)
    );

  }

  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      positions,
      3
    )
  );

  const material = new THREE.PointsMaterial({

    color: 0xffffff,

    size: 0.055,

    transparent: true,

    opacity: 0.85,

    sizeAttenuation: true

  });

  const stars = new THREE.Points(
    geometry,
    material
  );

  scene.add(stars);

}


/* =========================================
   NIGHT LIGHTS SHADER
   Only visible on the dark side of Earth
   ========================================= */

function createNightMaterial(texture) {

  return new THREE.ShaderMaterial({

    uniforms: {

      nightMap: {
        value: texture
      },

      sunDirection: {
        value: new THREE.Vector3(1, 0, 0)
      }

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

      uniform sampler2D nightMap;
      uniform vec3 sunDirection;

      varying vec2 vUv;
      varying vec3 vWorldNormal;

      void main() {

        vec3 lightTexture = texture2D(
          nightMap,
          vUv
        ).rgb;

        float daylight = dot(
          normalize(vWorldNormal),
          normalize(sunDirection)
        );

        float nightFactor = 1.0 - smoothstep(
          -0.18,
          0.12,
          daylight
        );

        float brightness = max(
          max(lightTexture.r, lightTexture.g),
          lightTexture.b
        );

        float alpha =
          brightness *
          nightFactor *
          0.9;

        gl_FragColor = vec4(
          lightTexture * 1.5,
          alpha
        );

      }

    `,

    transparent: true,

    blending: THREE.AdditiveBlending,

    depthWrite: false

  });

}


/* =========================================
   ATMOSPHERE
   ========================================= */

function createAtmosphere() {

  const material = new THREE.ShaderMaterial({

    vertexShader: `

      varying vec3 vNormal;
      varying vec3 vViewPosition;

      void main() {

        vec4 mvPosition =
          modelViewMatrix * vec4(position, 1.0);

        vNormal = normalize(
          normalMatrix * normal
        );

        vViewPosition = -mvPosition.xyz;

        gl_Position =
          projectionMatrix * mvPosition;

      }

    `,

    fragmentShader: `

      varying vec3 vNormal;
      varying vec3 vViewPosition;

      void main() {

        vec3 normal = normalize(vNormal);

        vec3 viewDirection = normalize(
          vViewPosition
        );

        float rim = 1.0 - max(
          dot(normal, viewDirection),
          0.0
        );

        float intensity = pow(rim, 3.0);

        float alpha = intensity * 0.65;

        gl_FragColor = vec4(
    0.12,
    0.38,
    0.75,
    intensity * 0.22);

      }

    `,

    side: THREE.BackSide,

    transparent: true,

    blending: THREE.AdditiveBlending,

    depthWrite: false

  });

  atmosphere = new THREE.Mesh(

    new THREE.SphereGeometry(
      1.018,
      128,
      96
    ),

    material

  );

  scene.add(atmosphere);

}


/* =========================================
   INITIALIZE EARTH
   ========================================= */

export async function initializeEarth(canvas) {

  if (!canvas) {

    throw new Error(
      "ORBIT: canvas not found"
    );

  }

  if (initialized) {

    return true;

  }

  scene = new THREE.Scene();

   /*
 * Earth-fixed world:
 * +X = longitude 0°
 * +Y = North Pole
 * +Z = longitude 90° West
 *
 * Earth, clouds, night lights and atmosphere
 * share the same stationary coordinate frame.
 */

  scene.background = new THREE.Color(
    0x02050b
  );

  camera = createCupolaCamera(
    THREE,
    1
  );

  renderer = new THREE.WebGLRenderer({

    canvas,

    antialias: true,

    alpha: false,

    powerPreference: "high-performance"

  });

  renderer.setPixelRatio(
    Math.min(
      window.devicePixelRatio || 1,
      2
    )
  );

  renderer.outputColorSpace =
    THREE.SRGBColorSpace;

  renderer.toneMapping =
    THREE.ACESFilmicToneMapping;

  renderer.toneMappingExposure = 1.15;


  /* Lighting */

  lighting = createLighting(
    THREE,
    scene
  );


  /* Stars */

  createStars();


  /* Load textures */

  let dayTexture;
  let cloudTexture;
  let nightTexture;

  try {

    [
      dayTexture,
      cloudTexture,
      nightTexture
    ] = await Promise.all([

      loadTexture(TEXTURES.day),

      loadTexture(TEXTURES.clouds),

      loadTexture(TEXTURES.night)

    ]);

  } catch (error) {

    console.error(
      "[ORBIT] Texture loading failed:",
      error
    );

    throw error;

  }


  dayTexture.colorSpace =
    THREE.SRGBColorSpace;

  cloudTexture.colorSpace =
    THREE.SRGBColorSpace;

  nightTexture.colorSpace =
    THREE.SRGBColorSpace;


  /* =====================================
     EARTH SURFACE
     ===================================== */

  const earthGeometry =
    new THREE.SphereGeometry(
      1,
      192,
      128
    );

  const earthMaterial =
    new THREE.MeshPhongMaterial({

      map: dayTexture,

      shininess: 8,

      specular: new THREE.Color(
        0x223344
      )

    });

  earth = new THREE.Mesh(
    earthGeometry,
    earthMaterial
  );

  /*
   * SphereGeometry default orientation:
   * Y axis = north pole.
   *
   * The Earth-fixed coordinates are mapped
   * to the same Three.js orientation.
   */

  scene.add(earth);


  /* =====================================
     NIGHT LIGHTS
     ===================================== */

  nightLights = new THREE.Mesh(

    new THREE.SphereGeometry(
      1.0015,
      192,
      128
    ),

    createNightMaterial(nightTexture)

  );

  scene.add(nightLights);


  /* =====================================
     CLOUDS
     ===================================== */

  const cloudMaterial =
    new THREE.MeshPhongMaterial({

      map: cloudTexture,

      transparent: true,

      opacity: 0.38,

      depthWrite: false,

      side: THREE.DoubleSide

    });

  clouds = new THREE.Mesh(

    new THREE.SphereGeometry(
      1.008,
      96,
      64
    ),

    cloudMaterial

  );

  scene.add(clouds);


  /* =====================================
     ATMOSPHERE
     ===================================== */

  createAtmosphere();


  /* Resize */

  resizeEarth();

  initialized = true;

  console.info(
    "[ORBIT] Earth renderer initialized"
  );

  return true;

}


/* =========================================
   UPDATE EARTH
   ========================================= */

export function updateEarth(
  orbitData,
  date = new Date()
) {

  if (
    !initialized ||
    !orbitData ||
    !Number.isFinite(orbitData.gmst)
  ) {

    return;

  }


  /* Update ISS camera */

  updateCupolaCamera(
    THREE,
    camera,
    orbitData
  );


  /* Update sunlight */

  const sunDirection = lighting.update(
    date,
    orbitData.gmst
  );


  /* Update night lights */

  nightLights.material.uniforms
    .sunDirection.value
    .copy(sunDirection);


  /* Render */

  renderer.render(
    scene,
    camera
  );

}


/* =========================================
   RESIZE
   ========================================= */

export function resizeEarth() {

  if (!renderer || !camera) {

    return;

  }

  const canvas = renderer.domElement;

  const width = canvas.clientWidth;
  const height = canvas.clientHeight;

  if (!width || !height) {

    return;

  }

  camera.aspect = width / height;

  camera.updateProjectionMatrix();

  renderer.setSize(
    width,
    height,
    false
  );

}


/* =========================================
   CLEANUP
   ========================================= */

export function destroyEarth() {

  if (!initialized) {

    return;

  }

  scene.traverse(object => {

    if (object.geometry) {

      object.geometry.dispose();

    }

    if (object.material) {

      const materials = Array.isArray(
        object.material
      )
        ? object.material
        : [object.material];

      materials.forEach(material => {

        material.dispose();

      });

    }

  });

  renderer.dispose();

  scene = null;
  camera = null;
  renderer = null;

  earth = null;
  clouds = null;
  nightLights = null;
  atmosphere = null;

  lighting = null;

  initialized = false;

  console.info(
    "[ORBIT] Earth renderer destroyed"
  );

}

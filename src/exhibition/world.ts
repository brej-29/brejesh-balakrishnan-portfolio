import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { places, type SkyMood } from "./places";

export type SfxKind =
  | "bloom"
  | "train"
  | "pip"
  | "mail"
  | "balloon-up"
  | "balloon-down"
  | "boost"
  | "contraption"
  | "meteor"
  | "hover";

type Options = {
  visit: (place: number) => void;
  flybyStamp?: (place: number) => void;
  message: (text: string) => void;
  rideEnd: () => void;
  hover?: (place: number) => void;
  flightTick?: (
    progress: number,
    nearestPlace: number,
    mode: "autopilot" | "piloting",
  ) => void;
  sfx?: (kind: SfxKind) => void;
};

/** Procedural warm paper/plaster bump texture so surfaces feel handcrafted. */
function createPaperBumpTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const img = ctx.createImageData(128, 128);
    let s = 1337;
    for (let i = 0; i < img.data.length; i += 4) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const v = 114 + ((s >>> 24) % 32);
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new T.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

/** Soft radial glow sprite texture — replaces expensive per-pixel PointLights! */
function createGlowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(255, 240, 195, 1)");
    grad.addColorStop(0.32, "rgba(255, 200, 112, 0.55)");
    grad.addColorStop(0.68, "rgba(255, 165, 82, 0.14)");
    grad.addColorStop(1, "rgba(255, 150, 70, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  return new T.CanvasTexture(canvas);
}

const SKY_PRESETS: Record<
  SkyMood,
  {
    hemiSky: [number, number, number];
    hemiGround: [number, number, number];
    hemiInt: number;
    sunColor: [number, number, number];
    sunInt: number;
    sunPos: [number, number, number];
    rimInt: number;
    bounceInt: number;
    nightFactor: number;
    auroraFactor: number;
  }
> = {
  day: {
    hemiSky: [1.0, 0.97, 0.89],
    hemiGround: [0.36, 0.56, 0.55],
    hemiInt: 2.8,
    sunColor: [1.0, 0.93, 0.78],
    sunInt: 4.35,
    sunPos: [-16, 28, 14],
    rimInt: 1.65,
    bounceInt: 0.78,
    nightFactor: 0,
    auroraFactor: 0,
  },
  sunset: {
    hemiSky: [1.0, 0.78, 0.66],
    hemiGround: [0.42, 0.34, 0.45],
    hemiInt: 2.35,
    sunColor: [1.0, 0.64, 0.38],
    sunInt: 4.1,
    sunPos: [-24, 13, 16],
    rimInt: 1.9,
    bounceInt: 1.05,
    nightFactor: 0.42,
    auroraFactor: 0,
  },
  evening: {
    hemiSky: [0.56, 0.62, 0.92],
    hemiGround: [0.22, 0.3, 0.42],
    hemiInt: 1.35,
    sunColor: [0.76, 0.84, 1.0],
    sunInt: 1.05,
    sunPos: [14, 24, -12],
    rimInt: 1.25,
    bounceInt: 0.35,
    nightFactor: 1,
    auroraFactor: 0,
  },
  aurora: {
    hemiSky: [0.42, 0.86, 0.78],
    hemiGround: [0.18, 0.28, 0.44],
    hemiInt: 1.55,
    sunColor: [0.58, 0.95, 0.86],
    sunInt: 1.15,
    sunPos: [10, 26, -16],
    rimInt: 1.55,
    bounceInt: 0.45,
    nightFactor: 1,
    auroraFactor: 1,
  },
};

/**
 * Elsewhere: Kinetic Sky-Observatory Archipelago.
 * High-FPS procedural Three.js diorama with zero external model downloads,
 * GPU-friendly additive light halos, 4 sky moods + GLSL Aurora, pilotable airship,
 * and bespoke kinetic contraptions on all 7 islands.
 */
export function createWorld(
  host: HTMLElement,
  labels: HTMLElement[],
  options: Options,
) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const mobile = matchMedia("(max-width: 650px), (pointer: coarse)").matches;
  const renderer = new T.WebGLRenderer({
    antialias: !mobile,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.25 : 1.65));
  renderer.shadowMap.enabled = !mobile;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.09;
  host.append(renderer.domElement);
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");

  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-20, 20, 16, -16, 0.1, 180);

  // Three-light directional rig (zero dynamic PointLights for locked 60-120fps)
  const hemisphere = new T.HemisphereLight(0xfff7e2, 0x5d8d8b, 2.8);
  scene.add(hemisphere);

  const sun = new T.DirectionalLight(0xffebc2, 4.35);
  sun.position.set(-16, 28, 14);
  sun.castShadow = !mobile;
  if (!mobile) {
    sun.shadow.mapSize.set(1536, 1536);
    Object.assign(sun.shadow.camera, {
      left: -22,
      right: 22,
      top: 22,
      bottom: -22,
      far: 82,
    });
    sun.shadow.normalBias = 0.05;
    sun.shadow.bias = -0.00015;
  }
  scene.add(sun);

  const rim = new T.DirectionalLight(0xcfe9ff, 1.65);
  rim.position.set(14, 10, -18);
  scene.add(rim);

  const warmBounce = new T.DirectionalLight(0xffd2a6, 0.78);
  warmBounce.position.set(4, -12, 12);
  scene.add(warmBounce);

  const world = new T.Group();
  scene.add(world);

  const paperBump = createPaperBumpTexture();
  const glowTex = createGlowTexture();
  const mats = new Map<string, T.MeshStandardMaterial>();
  function material(
    color: string,
    finish: "matte" | "brass" | "water" = "matte",
  ) {
    const key = `${color}:${finish}`;
    if (!mats.has(key)) {
      if (finish === "brass") {
        mats.set(
          key,
          new T.MeshStandardMaterial({
            color,
            roughness: 0.28,
            metalness: 0.52,
          }),
        );
      } else if (finish === "water") {
        mats.set(
          key,
          new T.MeshStandardMaterial({
            color,
            roughness: 0.14,
            metalness: 0.08,
            transparent: true,
            opacity: 0.85,
          }),
        );
      } else {
        mats.set(
          key,
          new T.MeshStandardMaterial({
            color,
            roughness: 0.84,
            bumpMap: paperBump,
            bumpScale: 0.013,
          }),
        );
      }
    }
    return mats.get(key)!;
  }

  const C = {
    cream: "#fff2cf",
    coral: "#dc573e",
    red: "#b83d34",
    teal: "#2b7869",
    mint: "#7eb899",
    grass: "#93ba87",
    sand: "#eed6a7",
    rock: "#ba8163",
    pink: "#e0ab89",
    ink: "#29464b",
    gold: "#f0b449",
    brass: "#e3a63b",
    blue: "#58b6c9",
    white: "#fff9e8",
    lilac: "#9f80b0",
    leaf: "#4a8e6c",
  };

  const sphere = new T.SphereGeometry(1, 14, 10);
  const cube = new RoundedBoxGeometry(1, 1, 1, 2, 0.08);
  const cone = new T.ConeGeometry(1, 1, 14);
  const cylinder = new T.CylinderGeometry(1, 1, 1, 28);
  const hitSphereGeo = new T.SphereGeometry(1, 8, 6);
  const hitInvisibleMat = new T.MeshBasicMaterial({ visible: false });
  const sourceGeometries = new Set<T.BufferGeometry>([
    sphere,
    cube,
    cone,
    cylinder,
    hitSphereGeo,
  ]);

  function mesh(
    geometry: T.BufferGeometry,
    color: string,
    parent: T.Object3D,
    x = 0,
    y = 0,
    z = 0,
    sx = 1,
    sy = 1,
    sz = 1,
    finish: "matte" | "brass" | "water" = "matte",
  ) {
    const m = new T.Mesh(geometry, material(color, finish));
    sourceGeometries.add(geometry);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.castShadow = !mobile;
    m.receiveShadow = !mobile;
    parent.add(m);
    return m;
  }

  const box = (
    p: T.Object3D,
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    finish: "matte" | "brass" | "water" = "matte",
  ) => mesh(cube, c, p, x, y, z, w, h, d, finish);

  const ball = (
    p: T.Object3D,
    c: string,
    x: number,
    y: number,
    z: number,
    r: number,
    sy = r,
    finish: "matte" | "brass" | "water" = "matte",
  ) => mesh(sphere, c, p, x, y, z, r, sy, r, finish);

  const cyl = (
    p: T.Object3D,
    c: string,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    finish: "matte" | "brass" | "water" = "matte",
  ) => mesh(cylinder, c, p, x, y, z, r, h, r, finish);

  const group = (p: T.Object3D, x = 0, y = 0, z = 0) => {
    const g = new T.Group();
    g.position.set(x, y, z);
    p.add(g);
    return g;
  };

  /** Fast invisible bounding-sphere hit target for zero-lag raycasting. */
  const hitProxies: T.Mesh[] = [];
  function addHitProxy(
    parent: T.Object3D,
    radius: number,
    yOffset: number,
    data: Record<string, unknown>,
  ) {
    const proxy = new T.Mesh(hitSphereGeo, hitInvisibleMat);
    proxy.position.set(0, yOffset, 0);
    proxy.scale.setScalar(radius);
    Object.assign(proxy.userData, data);
    parent.add(proxy);
    hitProxies.push(proxy);
    return proxy;
  }

  /** Soft additive lantern halo sprite (replaces dynamic PointLights). */
  const lanternHalos: { sprite: T.Sprite; maxOpacity: number }[] = [];
  function addLanternHalo(
    parent: T.Object3D,
    x: number,
    y: number,
    z: number,
    scale = 1.9,
    color = "#ffbe64",
    maxOpacity = 0.72,
  ) {
    const mat = new T.SpriteMaterial({
      map: glowTex,
      color,
      transparent: true,
      opacity: 0.05,
      blending: T.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new T.Sprite(mat);
    sp.position.set(x, y, z);
    sp.scale.setScalar(scale);
    parent.add(sp);
    lanternHalos.push({ sprite: sp, maxOpacity });
    return sp;
  }

  let seed = 29;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const gardens: T.Object3D[] = [];
  const windows: T.Mesh[] = [];
  const marqueeBulbs: T.Mesh[] = [];
  const floaters: {
    obj: T.Object3D;
    baseY: number;
    amp: number;
    speed: number;
    phase: number;
  }[] = [];

  function glowWindow(
    p: T.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
  ) {
    const m = box(p, C.gold, x, y, z, w, h, 0.07);
    m.material = new T.MeshStandardMaterial({
      color: C.gold,
      emissive: "#ffac38",
      emissiveIntensity: 0.18,
      roughness: 0.42,
    });
    windows.push(m);
    return m;
  }

  function tree(
    p: T.Object3D,
    x: number,
    z: number,
    scale = 1,
    color = C.teal,
  ) {
    const t = group(p, x, 0.1, z);
    t.scale.setScalar(scale);
    cyl(t, C.rock, 0, 0.6, 0, 0.1, 1.2);
    ball(t, color, 0, 1.22, 0, 0.56, 0.84);
    ball(t, color, 0.25, 1.68, 0, 0.43, 0.62);
    ball(t, color, -0.26, 1.48, 0.1, 0.41, 0.56);
    return t;
  }

  function island(x: number, y: number, z: number, r: number) {
    const g = group(world, x, y, z);
    mesh(new T.CylinderGeometry(r, r * 0.85, 0.65, 40), C.sand, g, 0, -0.35);
    mesh(
      new T.CylinderGeometry(r * 0.87, r * 0.44, 1.65, 14),
      C.rock,
      g,
      0,
      -1.35,
    );
    mesh(
      new T.CylinderGeometry(r * 0.45, r * 0.09, 1.3, 10),
      C.pink,
      g,
      0.12,
      -2.72,
    );
    // Brass rim band around top terrace for Kinetic Observatory craft
    mesh(
      new T.TorusGeometry(r * 0.99, 0.042, 6, 48),
      C.brass,
      g,
      0,
      -0.02,
      0,
      1,
      1,
      1,
      "brass",
    ).rotation.x = Math.PI / 2;

    const grass = cyl(g, C.grass, 0, 0, 0, r * 0.98, 0.2);
    grass.userData.soil = true;
    gardens.push(grass);
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4;
      const stone = ball(
        g,
        j % 2 ? C.rock : C.pink,
        Math.cos(a) * r * 0.7,
        -1.0,
        Math.sin(a) * r * 0.7,
        r * 0.22,
        0.58,
      );
      stone.rotation.z = a;
    }
    for (let k = 0; k < 2; k++) {
      const a = random() * Math.PI * 2;
      const dist = r * (0.74 + random() * 0.42);
      const py = -2.2 - random() * 1.1;
      const pebble = group(g, Math.cos(a) * dist, py, Math.sin(a) * dist);
      ball(pebble, k ? C.pink : C.rock, 0, 0, 0, 0.24 + random() * 0.14, 0.18);
      if (k === 0) ball(pebble, C.grass, 0, 0.12, 0, 0.19, 0.08);
      floaters.push({
        obj: pebble,
        baseY: py,
        amp: 0.18 + random() * 0.1,
        speed: 0.95 + random() * 0.5,
        phase: random() * Math.PI * 2,
      });
    }
    return g;
  }

  // =========================================================================
  // GRAND CELESTIAL BRASS ASTROLABE & CLOUD-SEA BENEATH THE ARCHIPELAGO
  // =========================================================================
  const astrolabeOuter = group(world, 0, -3.5, 0);
  const astrolabeInner = group(world, 0, -3.15, 0);
  {
    const outerRing = mesh(
      new T.TorusGeometry(15.6, 0.075, 8, 96),
      C.brass,
      astrolabeOuter,
      0,
      0,
      0,
      1,
      1,
      1,
      "brass",
    );
    outerRing.rotation.x = Math.PI / 2;
    outerRing.castShadow = false;
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI * 2) / 24;
      const isCardinal = i % 6 === 0;
      const tick = box(
        astrolabeOuter,
        isCardinal ? C.coral : C.brass,
        Math.cos(a) * 15.6,
        0,
        Math.sin(a) * 15.6,
        isCardinal ? 0.95 : 0.42,
        0.06,
        isCardinal ? 0.16 : 0.07,
        isCardinal ? "matte" : "brass",
      );
      tick.rotation.y = -a;
      tick.castShadow = false;
    }
    const innerRing = mesh(
      new T.TorusGeometry(10.8, 0.055, 8, 72),
      C.brass,
      astrolabeInner,
      0,
      0,
      0,
      1,
      1,
      1,
      "brass",
    );
    innerRing.rotation.x = Math.PI / 2;
    innerRing.castShadow = false;
    // Orbiting celestial brass bodies on the inner astrolabe
    ball(astrolabeInner, C.gold, 10.8, 0, 0, 0.34, 0.34, "brass");
    ball(astrolabeInner, C.coral, -10.8, 0, 0, 0.24, 0.24);
    ball(astrolabeInner, C.blue, 0, 0, 10.8, 0.22, 0.22);
  }

  // Procedural GLSL Aurora Borealis Ribbons (visible in "aurora" sky mood!)
  const auroraUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
  };
  const auroraMat = new T.ShaderMaterial({
    uniforms: auroraUniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 p = position;
        float wave = sin(uv.x * 18.0 + uTime * 0.85) * 1.15 + cos(uv.x * 31.0 - uTime * 0.55) * 0.65;
        p.x += normalize(p.xz + vec2(0.001)).x * wave;
        p.z += normalize(p.xz + vec2(0.001)).y * wave;
        p.y += sin(uv.x * 12.0 + uTime * 0.6) * 0.6;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uOpacity;
      void main() {
        float bands = sin(vUv.x * 22.0 + uTime * 1.3) * 0.5 + 0.5;
        float shimmer = sin(vUv.x * 47.0 - uTime * 2.1) * 0.5 + 0.5;
        float vertical = smoothstep(0.0, 0.26, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
        float edge = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        vec3 emerald = vec3(0.18, 0.95, 0.68);
        vec3 cyan = vec3(0.24, 0.78, 0.98);
        vec3 violet = vec3(0.68, 0.38, 0.96);
        vec3 col = mix(emerald, cyan, smoothstep(0.2, 0.65, vUv.y));
        col = mix(col, violet, smoothstep(0.55, 0.95, vUv.y) * (0.45 + 0.55 * bands));
        float alpha = vertical * edge * (0.38 + 0.42 * bands + 0.2 * shimmer) * uOpacity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const auroraGroup = group(world, 0, 5.4, 0);
  for (let a = 0; a < 2; a++) {
    const ag = new T.CylinderGeometry(
      19.5 + a * 3.2,
      20.5 + a * 3.2,
      10.5,
      64,
      8,
      true,
      -Math.PI * 0.46,
      Math.PI * 0.92,
    );
    sourceGeometries.add(ag);
    const am = new T.Mesh(ag, auroraMat);
    am.position.set(0, a * 1.4, 0);
    auroraGroup.add(am);
  }

  // Flowing 3D Silk Wind Ribbons curling gently through the archipelago
  const windRibbons: { mesh: T.Mesh; speed: number; baseRot: number }[] = [];
  const windMat = new T.MeshBasicMaterial({
    color: C.white,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  for (let w = 0; w < 5; w++) {
    const baseAngle = (w * Math.PI * 2) / 5;
    const rad = 8.2 + (w % 2) * 5.2;
    const yLvl = 2.2 + (w % 3) * 1.65;
    const pts = Array.from({ length: 18 }, (_, k) => {
      const t = (k / 17) * 1.05 - 0.52;
      const ang = baseAngle + t;
      return new T.Vector3(
        Math.cos(ang) * (rad + Math.sin(k * 0.5) * 0.8),
        yLvl + Math.sin(k * 0.45) * 0.45,
        Math.sin(ang) * (rad + Math.cos(k * 0.5) * 0.8),
      );
    });
    const rg = new T.TubeGeometry(
      new T.CatmullRomCurve3(pts),
      28,
      0.032,
      5,
      false,
    );
    sourceGeometries.add(rg);
    const rm = new T.Mesh(rg, windMat);
    world.add(rm);
    windRibbons.push({
      mesh: rm,
      speed: 0.09 + (w % 3) * 0.035,
      baseRot: baseAngle,
    });
  }

  // =========================================================================
  // CENTRAL HUB: GRAND POST OFFICE, RAILWAY & SKY-CRUISER MOORING
  // =========================================================================
  const home = island(0, 0.4, 0, 5.2);

  function trackRadius(a: number) {
    return 4.16 + Math.sin(a * 3 + 0.4) * 0.3 + Math.cos(a * 2) * 0.12;
  }
  function trackPoint(a: number) {
    const r = trackRadius(a);
    return new T.Vector3(Math.sin(a) * r, 0, Math.cos(a) * r);
  }
  cyl(home, C.sand, 0, 0.13, 0, 4.78, 0.08);
  cyl(home, C.grass, 0, 0.18, 0, 3.65, 0.08);

  for (const r of [4.07, 4.39]) {
    const rail = mesh(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(
          Array.from({ length: 120 }, (_, i) => {
            const a = (i / 120) * Math.PI * 2;
            const radius = trackRadius(a) + r - 4.23;
            return new T.Vector3(
              Math.sin(a) * radius,
              Math.cos(a) * radius,
              0,
            );
          }),
          true,
        ),
        120,
        0.036,
        6,
        true,
      ),
      C.ink,
      home,
      0,
      0.29,
      0,
      1,
      1,
      1,
      "brass",
    );
    rail.rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 78; i++) {
    const a = (i * Math.PI * 2) / 78;
    const tie = box(
      home,
      C.rock,
      Math.sin(a) * trackRadius(a),
      0.23,
      Math.cos(a) * trackRadius(a),
      0.6,
      0.08,
      0.12,
    );
    tie.rotation.y = -a;
  }

  // Post office, brass weathervane, chimney, porch & stepping stones
  const post = group(home, 0.6, 0.2, -0.7);
  box(post, C.cream, 0, 0.8, 0, 2.3, 1.62, 1.82);
  const roof = mesh(
    new T.CylinderGeometry(0, 1.86, 1.06, 4),
    C.coral,
    post,
    0,
    1.98,
  );
  roof.rotation.y = Math.PI / 4;
  box(post, C.rock, -0.75, 1.96, -0.45, 0.34, 0.84, 0.34);
  box(post, C.cream, -0.75, 2.4, -0.45, 0.42, 0.08, 0.42);
  const weathervane = group(post, 0, 2.55, 0);
  cyl(weathervane, C.brass, 0, 0.16, 0, 0.026, 0.38, "brass");
  box(weathervane, C.brass, 0, 0.32, 0, 0.58, 0.036, 0.036, "brass");
  mesh(
    cone,
    C.gold,
    weathervane,
    0.31,
    0.32,
    0,
    0.085,
    0.15,
    0.04,
    "brass",
  ).rotation.z = -Math.PI / 2;
  box(weathervane, C.coral, -0.25, 0.32, 0, 0.15, 0.11, 0.03);

  box(post, C.coral, 0, 0.38, 0.94, 0.48, 0.75, 0.08);
  glowWindow(post, -0.7, 0.95, 0.94, 0.43, 0.53);
  glowWindow(post, 0.7, 0.95, 0.94, 0.43, 0.53);
  box(post, C.teal, 0, 1.35, 1.22, 2.54, 0.12, 0.82);
  for (const x of [-1.1, 1.1]) cyl(post, C.cream, x, 0.7, 1.5, 0.055, 1.4);
  box(post, C.sand, 0, 0, 1.5, 2.54, 0.12, 1.3);
  addLanternHalo(post, 0, 1.22, 1.35, 2.6, "#ffba5a", 0.85);
  for (let i = 0; i < 4; i++)
    box(home, C.cream, 0.6, 0.26, 1.6 + i * 0.44, 0.7, 0.08, 0.3);

  // Interactive Mailbox with animated postal flag
  const mailbox = group(home, -0.9, 0.2, 1.7);
  cyl(mailbox, C.ink, 0, 0.4, 0, 0.06, 0.8);
  box(mailbox, C.coral, 0, 0.9, 0, 0.55, 0.45, 0.38);
  box(mailbox, C.ink, 0, 0.96, 0.2, 0.34, 0.035, 0.02);
  const mailFlag = group(mailbox, 0.3, 0.92, 0);
  box(mailFlag, C.gold, 0, 0.15, 0, 0.04, 0.3, 0.04, "brass");
  box(mailFlag, C.cream, 0.09, 0.25, 0, 0.16, 0.1, 0.03);
  mailFlag.rotation.x = 0.6;
  addHitProxy(mailbox, 0.72, 0.75, { action: "mail" });
  let mailBounce = 0;

  tree(home, -2.05, -1.2, 1.38);
  tree(home, 2.35, -1.8, 1.12, C.mint);
  tree(home, -2.65, 1.1, 0.82, C.mint);

  // Courtyard pond with lily pads and interactive cruising paper boat
  const pond = cyl(home, C.blue, 2.1, 0.25, 1.5, 0.78, 0.05, "water");
  pond.scale.z *= 0.74;
  for (let i = 0; i < 9; i++) {
    const a = (i * Math.PI * 2) / 9;
    ball(
      home,
      C.sand,
      2.1 + Math.cos(a) * 0.79,
      0.26,
      1.5 + Math.sin(a) * 0.55,
      0.14,
      0.08,
    );
  }
  cyl(home, C.leaf, 1.75, 0.29, 1.42, 0.14, 0.02);
  cyl(home, C.mint, 2.42, 0.29, 1.62, 0.11, 0.02);
  const paperBoat = group(home, 2.1, 0.31, 1.5);
  box(paperBoat, C.white, 0, 0.03, 0, 0.26, 0.06, 0.13);
  mesh(cone, C.cream, paperBoat, 0, 0.14, 0, 0.09, 0.18, 0.04);

  // Post office facade clock
  const clock = cyl(post, C.cream, 0, 1.95, 0.92, 0.25, 0.05);
  clock.rotation.x = Math.PI / 2;
  const clockMinute = group(post, 0, 1.95, 0.96);
  box(clockMinute, C.ink, 0, 0.055, 0, 0.025, 0.12, 0.02);
  const clockHour = group(post, 0, 1.95, 0.97);
  box(clockHour, C.coral, 0.045, 0, 0, 0.09, 0.025, 0.02);

  // Pip, the postmaster
  const pip = group(home, -1.1, 0.3, 2.6);
  ball(pip, C.gold, 0, 0.25, 0, 0.21, 0.27);
  ball(pip, C.cream, 0, 0.52, 0.06, 0.19);
  for (const x of [-0.09, 0.09]) {
    ball(pip, C.cream, x, 0.77, 0.03, 0.068, 0.21);
    ball(pip, C.ink, x, 0.54, 0.22, 0.024);
  }
  box(pip, C.coral, 0, 0.37, 0.04, 0.35, 0.06, 0.37);
  addHitProxy(pip, 0.68, 0.45, { action: "pip" });
  let pipHop = 0;

  for (let i = 0; i < 24; i++) {
    const a = random() * Math.PI * 2,
      r = 2.85 + random() * 0.52;
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    cyl(home, C.teal, x, 0.35, z, 0.015, 0.3);
    ball(home, i % 2 ? C.gold : C.coral, x, 0.53, z, 0.095, 0.065);
  }

  const chimneySmoke = Array.from({ length: 5 }, () => {
    const m = ball(home, C.white, -0.15, 2.7, -1.15, 0.15);
    m.castShadow = false;
    return m;
  });

  // =========================================================================
  // PILOTABLE SKY-CRUISER AIRSHIP (Autopilot Tour + WASD Free Flight + Boost!)
  // =========================================================================
  const balloon = group(world, 0.1, 7.5, 0.1);
  const balloonDock = new T.Vector3(0.1, 7.5, 0.1);
  for (let i = 0; i < 12; i++) {
    mesh(
      new T.SphereGeometry(
        2.08,
        6,
        22,
        (i * Math.PI) / 6,
        Math.PI / 6 + 0.005,
        0,
        Math.PI * 0.87,
      ),
      i % 2 ? C.cream : C.coral,
      balloon,
      0,
      0,
      0,
      1,
      1.23,
      1,
    );
  }
  // Equatorial brass belt & finial crown on envelope
  mesh(
    new T.TorusGeometry(2.07, 0.032, 6, 36),
    C.brass,
    balloon,
    0,
    0.15,
    0,
    1,
    1,
    1,
    "brass",
  ).rotation.x = Math.PI / 2;
  ball(balloon, C.brass, 0, 2.6, 0, 0.16, 0.16, "brass");

  cyl(balloon, C.red, 0, -2.28, 0, 0.78, 0.15);
  mesh(
    new T.TorusGeometry(0.81, 0.048, 6, 24),
    C.brass,
    balloon,
    0,
    -2.22,
    0,
    1,
    1,
    1,
    "brass",
  ).rotation.x = Math.PI / 2;

  const burnerFlame = ball(balloon, "#ffbc47", 0, -2.44, 0, 0.24, 0.36);
  burnerFlame.material = new T.MeshStandardMaterial({
    color: "#ffd166",
    emissive: "#ff8c24",
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });
  burnerFlame.castShadow = false;
  const burnerGlow = addLanternHalo(
    balloon,
    0,
    -2.44,
    0,
    2.5,
    "#ffae42",
    0.95,
  );

  // Gondola basket, sandbags & spinning brass stern propeller!
  box(balloon, C.rock, 0, -3.36, 0, 1.04, 0.66, 0.84);
  box(balloon, C.sand, 0, -3.04, 0, 1.14, 0.095, 0.92);
  for (const x of [-0.45, 0.45])
    for (const z of [-0.33, 0.33])
      cyl(balloon, C.ink, x, -2.65, z, 0.018, 0.9);
  for (const sx of [-0.56, 0.56])
    ball(balloon, C.gold, sx, -3.32, 0.22, 0.12, 0.16);
  const airshipProp = group(balloon, 0, -3.35, -0.52);
  cyl(airshipProp, C.brass, 0, 0, 0, 0.07, 0.14, "brass").rotation.x =
    Math.PI / 2;
  box(airshipProp, C.brass, 0, 0, -0.05, 0.68, 0.09, 0.03, "brass");
  box(airshipProp, C.brass, 0, 0, -0.05, 0.09, 0.68, 0.03, "brass");
  ball(balloon, C.cream, 0, -2.9, 0.08, 0.17);
  addHitProxy(balloon, 2.55, -0.7, { action: "balloon" });

  // Curved courtyard bunting
  for (const x of [-2.6, 2.8]) cyl(home, C.cream, x, 1.5, 2.1, 0.04, 2.8);
  const cordPoints = Array.from(
    { length: 25 },
    (_, i) =>
      new T.Vector3(
        -2.6 + (i * 5.4) / 24,
        2.8 - Math.sin((i / 24) * Math.PI) * 0.65,
        2.1,
      ),
  );
  mesh(
    new T.TubeGeometry(new T.CatmullRomCurve3(cordPoints), 24, 0.015, 4, false),
    C.ink,
    home,
  );
  const buntingFlags: T.Mesh[] = [];
  for (let i = 0; i < 13; i++) {
    const flag = mesh(
      cone,
      [C.coral, C.cream, C.gold, C.blue][i % 4],
      home,
      -2.5 + i * 0.43,
      2.58 - Math.sin((i / 12) * Math.PI) * 0.65,
      2.1,
      0.16,
      0.3,
      0.035,
    );
    flag.rotation.z = Math.PI;
    buntingFlags.push(flag);
  }

  // =========================================================================
  // SEVEN DESTINATION ISLANDS + ARCHED SUSPENSION SKY-BRIDGES + CONTRAPTIONS
  // =========================================================================
  const placeGroups: T.Group[] = [];
  const placeBaseY: number[] = [];
  const placeHoverLift: number[] = [];
  const bridges: T.Group[] = [];
  const bridgeCurves: T.CatmullRomCurve3[] = [];
  const bridgeSparks: { mesh: T.Mesh; placeIdx: number; offset: number }[] = [];
  let inside = -1;
  let hoveredPlace = -1;
  let externalHoverPlace = -1;

  const spinners: {
    object: T.Object3D;
    axis: "x" | "z" | "y";
    speed: number;
    placeIdx?: number;
  }[] = [];
  const waters: { object: T.Mesh; base: number; length: number }[] = [];
  const mistBalls: { object: T.Mesh; baseScale: number; phase: number }[] = [];
  const butterflies: {
    group: T.Group;
    leftWing: T.Mesh;
    rightWing: T.Mesh;
    center: T.Vector3;
    phase: number;
  }[] = [];
  const flyingPages: {
    group: T.Group;
    angle: number;
    radius: number;
    baseY: number;
  }[] = [];

  let lighthouseBeamPivot: T.Group | null = null;
  let lighthouseBeamMat: T.MeshBasicMaterial | null = null;
  let shieldDome: T.Mesh | null = null;
  let shieldDomeMat: T.MeshBasicMaterial | null = null;
  let stageKnight: T.Group | null = null;
  let semaphoreArm: T.Group | null = null;
  let stationMinHand: T.Group | null = null;
  let stationHourHand: T.Group | null = null;
  let observatoryTelescope: T.Group | null = null;
  let pennantFlag: T.Mesh | null = null;

  const contraptionTimers = new Float32Array(places.length);

  places.forEach((place, i) => {
    const rIsland = i === 3 ? 2.65 : 2.4;
    const g = island(place.x, place.y, place.z, rIsland);
    placeGroups.push(g);
    placeBaseY.push(place.y);
    placeHoverLift.push(0);
    addHitProxy(g, rIsland * 1.18, 1.35, { place: i });

    // Graceful parabolic arched suspension bridge to central hub
    const distance = Math.hypot(place.x, place.z);
    const direction = new T.Vector3(place.x, 0, place.z).normalize();
    const bridge = group(world);
    bridges.push(bridge);
    const yawBridge = Math.atan2(place.x, place.z);
    bridge.rotation.y = yawBridge;
    const zStart = 4.75;
    const zEnd = distance - (rIsland - 0.35);
    const length = Math.max(2.2, zEnd - zStart);
    const archHeight = 0.62 + length * 0.055;
    const steps = Math.max(6, Math.ceil(length / 0.25));

    // World-space curve for animated signal sparks along the bridge
    const worldCurvePts: T.Vector3[] = [];
    const cablePtsL: T.Vector3[] = [];
    const cablePtsR: T.Vector3[] = [];

    for (let j = 0; j <= steps; j++) {
      const u = j / steps;
      const z = zStart + u * length;
      const arch = Math.sin(u * Math.PI) * archHeight;
      const y = 0.38 + (place.y - 0.38) * u + arch;
      box(bridge, j % 2 ? C.sand : C.cream, 0, y, z, 0.88, 0.11, 0.2);
      if (j === 0 || j === steps || j % 4 === 0) {
        for (const x of [-0.46, 0.46]) {
          cyl(bridge, C.rock, x, y + 0.42, z, 0.036, 0.82);
          if (j === 0 || j === steps) {
            ball(bridge, C.brass, x, y + 0.86, z, 0.065, 0.065, "brass");
          }
        }
      }
      const sag = Math.sin(u * Math.PI) * -0.18 + 0.78;
      cablePtsL.push(new T.Vector3(-0.46, y + sag, z));
      cablePtsR.push(new T.Vector3(0.46, y + sag, z));
      worldCurvePts.push(
        new T.Vector3(Math.sin(yawBridge) * z, y + 0.22, Math.cos(yawBridge) * z),
      );
    }
    for (const pts of [cablePtsL, cablePtsR]) {
      mesh(
        new T.TubeGeometry(new T.CatmullRomCurve3(pts), 20, 0.022, 5, false),
        C.brass,
        bridge,
        0,
        0,
        0,
        1,
        1,
        1,
        "brass",
      );
    }
    bridgeCurves.push(new T.CatmullRomCurve3(worldCurvePts));
    for (let s = 0; s < 2; s++) {
      const sp = new T.Mesh(
        sphere,
        new T.MeshBasicMaterial({ color: place.color }),
      );
      sp.position.set(0, -20, 0);
      sp.scale.setScalar(0.11);
      world.add(sp);
      bridgeSparks.push({ mesh: sp, placeIdx: i, offset: s * 0.5 });
    }

    // Landing path, wooden signpost & brass street lamp with warm halo
    const path = box(
      g,
      C.sand,
      -direction.x,
      0.14,
      -direction.z,
      0.65,
      0.04,
      1.9,
    );
    path.rotation.y = Math.atan2(direction.x, direction.z);
    const sign = group(g, -1.52, 0.15, 0.6);
    cyl(sign, C.rock, 0, 0.55, 0, 0.04, 1.1);
    box(sign, C.cream, 0, 1, 0, 0.55, 0.4, 0.1);
    box(sign, place.color, 0, 1, 0.06, 0.38, 0.09, 0.02);

    const lamp = group(g, 1.42, 0.15, 0.8);
    cyl(lamp, C.ink, 0, 0.65, 0, 0.028, 1.3);
    const bulb = ball(lamp, C.gold, 0, 1.37, 0, 0.13, 0.18);
    bulb.material = new T.MeshStandardMaterial({
      color: C.gold,
      emissive: "#ffb348",
      emissiveIntensity: 0.16,
    });
    windows.push(bulb);
    mesh(cone, C.teal, lamp, 0, 1.62, 0, 0.22, 0.15, 0.22);
    addLanternHalo(lamp, 0, 1.38, 0, 1.95, "#ffc168", 0.78);

    tree(g, 1.32, -0.92, 0.82, i % 2 ? C.mint : C.teal);
    tree(g, -1.32, -0.82, 0.62, C.mint);

    if (i === 0) {
      // 01 The Watchtower: lighthouse, Fresnel brass gallery, sweeping beam & Guardrail Shield Dome!
      for (let k = 0; k < 6; k++)
        cyl(
          g,
          k % 2 ? C.cream : C.coral,
          0,
          0.4 + k * 0.48,
          0,
          0.66 - k * 0.025,
          0.49,
        );
      cyl(g, C.ink, 0, 3.05, 0, 0.92, 0.14);
      mesh(
        new T.TorusGeometry(0.88, 0.032, 6, 28),
        C.brass,
        g,
        0,
        3.22,
        0,
        1,
        1,
        1,
        "brass",
      ).rotation.x = Math.PI / 2;
      const lanternCore = cyl(g, C.gold, 0, 3.46, 0, 0.48, 0.68);
      lanternCore.material = new T.MeshStandardMaterial({
        color: "#ffe184",
        emissive: "#ffb63c",
        emissiveIntensity: 0.32,
        roughness: 0.28,
      });
      windows.push(lanternCore);
      addLanternHalo(g, 0, 3.46, 0, 2.8, "#ffd275", 0.88);
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        cyl(
          g,
          C.cream,
          Math.sin(a) * 0.64,
          3.38,
          Math.cos(a) * 0.64,
          0.035,
          0.6,
        );
      }
      mesh(cone, C.teal, g, 0, 4.02, 0, 0.96, 0.72, 0.96);
      ball(g, C.brass, 0, 4.46, 0, 0.13, 0.13, "brass");
      cyl(g, C.brass, 0, 4.74, 0, 0.024, 0.52, "brass");
      pennantFlag = box(g, C.coral, 0.24, 4.88, 0, 0.46, 0.19, 0.03);
      glowWindow(g, 0, 1.5, 0.63, 0.24, 0.45);
      box(g, C.ink, 0, 0.48, 0.67, 0.36, 0.7, 0.08);

      lighthouseBeamPivot = group(g, 0, 3.46, 0);
      const beamGeo = new T.ConeGeometry(1.2, 5.6, 20, 1, true);
      sourceGeometries.add(beamGeo);
      lighthouseBeamMat = new T.MeshBasicMaterial({
        color: "#ffe49e",
        transparent: true,
        opacity: 0.11,
        side: T.DoubleSide,
        depthWrite: false,
      });
      const beam = new T.Mesh(beamGeo, lighthouseBeamMat);
      beam.rotation.z = Math.PI / 2;
      beam.position.x = 2.8;
      lighthouseBeamPivot.add(beam);

      // Interactive Guardrail Shield Dome (pulses when Watchtower contraption fires!)
      const domeGeo = new T.IcosahedronGeometry(2.5, 1);
      sourceGeometries.add(domeGeo);
      shieldDomeMat = new T.MeshBasicMaterial({
        color: "#ffbe55",
        wireframe: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      shieldDome = new T.Mesh(domeGeo, shieldDomeMat);
      shieldDome.position.set(0, 1.7, 0);
      shieldDome.visible = false;
      g.add(shieldDome);
    } else if (i === 1) {
      // 02 The Paper Library: monumental volumes, rolling ladder, reading desk & orbiting scrolls
      for (let k = 0; k < 4; k++) {
        const b = group(g, -0.82 + k * 0.56, 0.2, -0.1);
        b.rotation.z = (k - 1.5) * -0.07;
        const h = [1.95, 2.78, 2.35, 1.8][k];
        box(
          b,
          [C.teal, C.coral, C.gold, C.lilac][k],
          0,
          h / 2,
          0,
          0.5,
          h,
          1.26,
        );
        box(b, C.cream, 0, h / 2, 0.65, 0.36, h - 0.16, 0.04);
        for (let j = 0; j < 7; j++)
          box(
            b,
            C.sand,
            0,
            0.3 + (j * (h - 0.4)) / 7,
            0.68,
            0.32,
            0.025,
            0.02,
          );
      }
      const ladder = group(g, -0.25, 0.2, 0.86);
      ladder.rotation.x = -0.28;
      for (const lx of [-0.14, 0.14])
        cyl(ladder, C.rock, lx, 0.9, 0, 0.025, 1.82);
      for (let r = 0; r < 6; r++)
        box(ladder, C.sand, 0, 0.25 + r * 0.28, 0, 0.28, 0.03, 0.03);
      box(g, C.rock, 0, 0.4, 1.36, 1.32, 0.15, 0.46);
      for (const x of [-0.5, 0.5])
        box(g, C.teal, x, 0.2, 1.36, 0.1, 0.4, 0.4);
      box(g, C.cream, 0.1, 0.52, 1.36, 0.42, 0.08, 0.3).rotation.y = 0.3;
      cyl(g, C.brass, -0.42, 0.68, 1.36, 0.026, 0.38, "brass");
      mesh(cone, C.teal, g, -0.42, 0.89, 1.36, 0.19, 0.15, 0.19);
      for (let p = 0; p < 5; p++) {
        const pg = group(g, 0, 2.9 + p * 0.22, 0);
        const lWing = box(pg, C.cream, -0.13, 0, 0, 0.25, 0.025, 0.3);
        const rWing = box(pg, C.white, 0.13, 0, 0, 0.25, 0.025, 0.3);
        lWing.rotation.z = 0.32;
        rWing.rotation.z = -0.32;
        flyingPages.push({
          group: pg,
          angle: (p * Math.PI * 2) / 5,
          radius: 0.96 + (p % 3) * 0.2,
          baseY: 2.95 + p * 0.2,
        });
      }
    } else if (i === 2) {
      // 03 The Dream Studio: theatre proscenium, checkered chess plaza & leaping Knight!
      box(g, C.lilac, 0, 1.05, -0.25, 2.02, 1.92, 1.45);
      box(g, C.cream, 0, 2.08, -0.25, 2.28, 0.18, 1.65);
      mesh(cone, C.coral, g, 0, 2.62, -0.25, 1.52, 1.06, 1.2).rotation.y =
        Math.PI / 4;
      box(g, C.ink, 0, 1.1, 0.51, 1.36, 1.1, 0.08);
      const stageMoon = ball(g, C.gold, 0.22, 1.34, 0.57, 0.16, 0.16);
      stageMoon.material = new T.MeshStandardMaterial({
        color: "#ffe082",
        emissive: "#ffb338",
        emissiveIntensity: 0.38,
      });
      windows.push(stageMoon);
      for (const x of [-0.5, 0.5])
        box(g, C.red, x, 1.12, 0.57, 0.3, 1.12, 0.08);
      for (let j = 0; j < 7; j++) {
        ball(
          g,
          j % 2 ? C.coral : C.cream,
          -0.9 + j * 0.3,
          1.8,
          0.63,
          0.15,
          0.1,
        );
        const mb = ball(g, C.gold, -0.9 + j * 0.3, 2.08, 0.61, 0.058);
        mb.material = new T.MeshStandardMaterial({
          color: "#ffe99e",
          emissive: "#ffae34",
          emissiveIntensity: 0.45,
        });
        marqueeBulbs.push(mb);
      }
      // Checkered Chess Courtyard + Sculptural Brass Knight (Gambit Realms nod!)
      for (let cx = 0; cx < 3; cx++) {
        for (let cz = 0; cz < 2; cz++) {
          box(
            g,
            (cx + cz) % 2 === 0 ? C.cream : C.ink,
            -0.38 + cx * 0.38,
            0.14,
            1.02 + cz * 0.38,
            0.36,
            0.05,
            0.36,
          );
        }
      }
      stageKnight = group(g, -0.38, 0.18, 1.02);
      cyl(stageKnight, C.brass, 0, 0.12, 0, 0.14, 0.18, "brass");
      box(stageKnight, C.brass, 0, 0.36, 0, 0.16, 0.36, 0.2, "brass").rotation.x =
        -0.2;
      box(stageKnight, C.gold, 0, 0.56, 0.08, 0.15, 0.18, 0.28, "brass");

      const key = group(g, 0, 3.38, -0.25);
      for (const x of [-0.2, 0.2]) {
        const ring = mesh(
          new T.TorusGeometry(0.21, 0.07, 8, 18),
          C.brass,
          key,
          x,
          0.1,
          0,
          1,
          1,
          1,
          "brass",
        );
        ring.rotation.y = 0.3;
      }
      cyl(key, C.brass, 0, -0.25, 0, 0.055, 0.5, "brass");
      spinners.push({ object: key, axis: "y", speed: 0.52, placeIdx: 2 });
    } else if (i === 3) {
      // 04 The Forecast Garden: crystal conservatory, brass anemometer, sun-arc & butterflies
      box(g, C.cream, 0, 0.15, -0.1, 2.28, 0.2, 1.82);
      const glass = box(g, C.blue, 0, 0.9, -0.1, 2.08, 1.32, 1.62);
      glass.material = new T.MeshStandardMaterial({
        color: "#8fd4df",
        transparent: true,
        opacity: 0.45,
        roughness: 0.16,
        metalness: 0.06,
        depthWrite: false,
      });
      for (const x of [-1, -0.5, 0, 0.5, 1]) {
        box(g, C.cream, x, 0.9, 0.75, 0.045, 1.46, 0.045);
        box(g, C.cream, x, 0.9, -0.95, 0.045, 1.46, 0.045);
      }
      for (const z of [-0.95, 0.75]) {
        box(g, C.cream, 0, 1.6, z, 2.12, 0.06, 0.06);
        for (const x of [-0.5, 0.5]) {
          const beam = box(g, C.cream, x, 1.95, z, 1.24, 0.06, 0.06);
          beam.rotation.z = x < 0 ? 0.6 : -0.6;
        }
      }
      box(g, C.cream, 0, 2.3, -0.1, 0.06, 0.06, 1.82);
      // Brass sun-window arc (Outside weather-window nod!)
      const sunArc = mesh(
        new T.TorusGeometry(1.38, 0.03, 6, 32, Math.PI),
        C.brass,
        g,
        0,
        1.15,
        -0.1,
        1,
        1,
        1,
        "brass",
      );
      sunArc.rotation.y = 0.4;
      ball(g, C.gold, 0.98, 2.12, -0.45, 0.14, 0.14, "brass");

      const anemo = group(g, 0, 2.6, -0.1);
      cyl(anemo, C.brass, 0, -0.14, 0, 0.025, 0.34, "brass");
      for (let a = 0; a < 3; a++) {
        const arm = group(anemo);
        arm.rotation.y = (a * Math.PI * 2) / 3;
        box(arm, C.brass, 0.15, 0, 0, 0.3, 0.025, 0.025, "brass");
        ball(arm, C.coral, 0.3, 0, 0, 0.07);
      }
      spinners.push({ object: anemo, axis: "y", speed: 1.4, placeIdx: 3 });

      for (let j = 0; j < 5; j++) tree(g, -0.7 + j * 0.35, -0.1, 0.4, C.teal);
      for (let j = 0; j < 3; j++) {
        box(g, C.rock, -0.7 + j * 0.7, 0.24, 1.25, 0.5, 0.2, 0.6);
        ball(
          g,
          [C.coral, C.gold, "#e970ad"][j],
          -0.7 + j * 0.7,
          0.45,
          1.25,
          0.17,
        );
      }
      for (let b = 0; b < 3; b++) {
        const bf = group(g, 0, 1.15, 1.2);
        const col = [C.coral, C.gold, "#54afd2"][b];
        const lw = box(bf, col, -0.09, 0, 0, 0.16, 0.02, 0.13);
        const rw = box(bf, col, 0.09, 0, 0, 0.16, 0.02, 0.13);
        lw.castShadow = rw.castShadow = false;
        butterflies.push({
          group: bf,
          leftWing: lw,
          rightWing: rw,
          center: new T.Vector3(0, 1.15 + b * 0.28, 1.18),
          phase: (b * Math.PI * 2) / 3,
        });
      }
    } else if (i === 4) {
      // 05 The Number Mill: windmill sails, brass facade gears, waterwheel & silos
      mesh(new T.CylinderGeometry(0.66, 1.02, 2.42, 14), C.cream, g, 0, 1.3);
      mesh(cone, C.teal, g, 0, 2.96, 0, 1.12, 1.02, 1.12);
      box(g, C.coral, 0, 0.55, 0.99, 0.43, 0.8, 0.08);
      glowWindow(g, 0, 1.55, 0.85, 0.28, 0.36);
      const sails = group(g, 0, 2.42, 1.12);
      for (let k = 0; k < 4; k++) {
        const arm = group(sails);
        arm.rotation.z = (k * Math.PI) / 2 + 0.3;
        box(arm, C.rock, 0, 0.9, 0, 0.07, 2.22, 0.07);
        box(arm, C.sand, 0.18, 1.3, 0, 0.43, 1.06, 0.05);
        for (let j = 0; j < 5; j++)
          box(arm, C.cream, 0.18, 0.82 + j * 0.22, 0.04, 0.48, 0.035, 0.035);
      }
      ball(sails, C.coral, 0, 0, 0.12, 0.17);
      spinners.push({ object: sails, axis: "z", speed: 0.44, placeIdx: 4 });

      // Interlocking brass gear-wheels on side of the Mill
      for (let gr = 0; gr < 2; gr++) {
        const gear = group(g, 0.86, 1.05 + gr * 0.56, 0.18 - gr * 0.28);
        mesh(
          new T.TorusGeometry(0.26 - gr * 0.05, 0.045, 6, 16),
          C.brass,
          gear,
          0,
          0,
          0,
          1,
          1,
          1,
          "brass",
        ).rotation.y = Math.PI / 2;
        for (let t = 0; t < 6; t++) {
          const tooth = box(
            gear,
            C.brass,
            0,
            0,
            0,
            0.05,
            0.62 - gr * 0.12,
            0.07,
            "brass",
          );
          tooth.rotation.x = (t * Math.PI) / 6;
        }
        spinners.push({
          object: gear,
          axis: "x",
          speed: gr ? -1.4 : 1.0,
          placeIdx: 4,
        });
      }

      const waterwheel = group(g, -1.25, 0.25, 1.3);
      mesh(
        new T.TorusGeometry(0.43, 0.05, 6, 18),
        C.rock,
        waterwheel,
        0,
        0,
        0,
      ).rotation.y = Math.PI / 2;
      for (let p = 0; p < 6; p++) {
        const paddle = box(waterwheel, C.sand, 0, 0, 0, 0.18, 0.86, 0.05);
        paddle.rotation.x = (p * Math.PI) / 6;
      }
      spinners.push({ object: waterwheel, axis: "x", speed: 1.05, placeIdx: 4 });
      for (let j = 0; j < 3; j++)
        ball(g, C.gold, 1.22, 0.4, j * 0.4, 0.25, 0.35);
    } else if (i === 5) {
      // 06 The Journey Station: arched canopy, brass station clock, semaphore & trunks
      box(g, C.cream, 0, 0.9, 0, 2.42, 1.62, 1.42);
      box(g, C.teal, 0, 1.86, 0.2, 2.84, 0.22, 2.04);
      for (const x of [-0.8, 0, 0.8]) glowWindow(g, x, 1, 0.75, 0.42, 0.65);
      cyl(g, C.rock, 0, 2.32, 0, 0.06, 0.9);
      const face = cyl(g, C.brass, 0, 2.82, 0, 0.44, 0.12, "brass");
      face.rotation.x = Math.PI / 2;
      cyl(g, C.cream, 0, 2.82, 0.04, 0.36, 0.08).rotation.x = Math.PI / 2;
      stationMinHand = group(g, 0, 2.82, 0.09);
      box(stationMinHand, C.ink, 0, 0.1, 0, 0.035, 0.22, 0.03);
      stationHourHand = group(g, 0, 2.82, 0.1);
      box(stationHourHand, C.coral, 0.08, 0, 0, 0.16, 0.035, 0.03);
      const signalPost = group(g, -1.56, 0.2, -0.15);
      cyl(signalPost, C.ink, 0, 1.0, 0, 0.04, 2.0);
      semaphoreArm = group(signalPost, 0, 1.82, 0.05);
      box(semaphoreArm, C.coral, 0.34, 0, 0, 0.68, 0.15, 0.04);
      box(semaphoreArm, C.white, 0.52, 0, 0.025, 0.12, 0.15, 0.02);
      for (let k = 0; k < 3; k++)
        box(
          g,
          k % 2 ? C.coral : C.gold,
          -0.6 + k * 0.6,
          0.4,
          1.3,
          0.5,
          0.5,
          0.4,
        );
    } else if (i === 6) {
      // 07 The Medal Observatory: copper-lilac dome, brass telescope & twin-ring armillary sphere
      cyl(g, C.cream, 0, 1, 0, 1.02, 1.82);
      ball(g, C.lilac, 0, 1.92, 0, 1.12, 0.92);
      const orrery = group(g, 0, 2.18, 0);
      const orreryRing = mesh(
        new T.TorusGeometry(1.56, 0.04, 8, 42),
        C.brass,
        orrery,
        0,
        0,
        0,
        1,
        1,
        1,
        "brass",
      );
      orreryRing.rotation.x = Math.PI / 2 - 0.34;
      const orreryRing2 = mesh(
        new T.TorusGeometry(1.32, 0.03, 8, 36),
        C.brass,
        orrery,
        0,
        0,
        0,
        1,
        1,
        1,
        "brass",
      );
      orreryRing2.rotation.x = Math.PI / 2 + 0.42;
      ball(orrery, C.gold, 1.56, 0, 0, 0.17, 0.17, "brass");
      ball(orrery, C.coral, -1.32, 0.48, 0, 0.13);
      ball(orrery, C.blue, 0, -0.35, 1.32, 0.11);
      spinners.push({ object: orrery, axis: "y", speed: 0.48, placeIdx: 6 });

      observatoryTelescope = group(g, 0.35, 2.36, 0.2);
      const tube = cyl(
        observatoryTelescope,
        C.brass,
        0.2,
        0.25,
        0.1,
        0.22,
        1.65,
        "brass",
      );
      tube.rotation.z = -0.82;
      glowWindow(g, 0, 1, 1.02, 0.5, 0.7);
      for (const x of [-1.3, 1.3]) {
        cyl(g, C.rock, x, 0.5, 0.9, 0.25, 0.8);
        ball(g, C.brass, x, 1.05, 0.9, 0.32, 0.32, "brass");
      }
    }

    // Cascading sky-waterfalls & pulsing mist clouds
    const water = group(g, i % 2 ? 1.2 : -1.2, 0, 1.72);
    box(water, C.blue, 0, 0.12, -0.35, 0.56, 0.08, 1.14, "water");
    for (let j = 0; j < 5; j++) {
      const stream = box(
        water,
        j % 2 ? C.white : C.blue,
        -0.2 + j * 0.1,
        -1.85,
        0.2,
        0.09,
        3.7 + j * 0.2,
        0.09,
        "water",
      );
      waters.push({ object: stream, base: -1.85, length: j });
    }
    for (let j = 0; j < 4; j++) {
      const baseScale = 0.34 + random() * 0.22;
      const mb = ball(
        water,
        C.white,
        (random() - 0.5) * 0.74,
        -3.75 - random() * 0.3,
        0.2 + random() * 0.3,
        baseScale,
        baseScale * 0.72,
      );
      mb.castShadow = false;
      mistBalls.push({ object: mb, baseScale, phase: random() * Math.PI * 2 });
    }
  });

  // =========================================================================
  // TOY STEAM RAILWAY, VOLUMETRIC CLOUD-SEA, SEABIRDS, SHOOTING STARS & WHALE
  // =========================================================================
  const train: T.Group[] = [];
  let trainBoost = 0;
  for (let k = 0; k < 3; k++) {
    const wagon = group(home);
    train.push(wagon);
    box(wagon, C.ink, 0, 0.45, 0, 0.56, 0.13, 0.92);
    for (const x of [-0.3, 0.3])
      for (const z of [-0.28, 0.28]) {
        const wheel = cyl(wagon, C.ink, x, 0.33, z, 0.15, 0.08);
        wheel.rotation.z = Math.PI / 2;
        ball(wagon, C.brass, x * 1.13, 0.33, z, 0.055, 0.055, "brass");
      }
    if (k === 0) {
      const boiler = cyl(wagon, C.coral, 0, 0.68, 0.15, 0.26, 0.62);
      boiler.rotation.x = Math.PI / 2;
      box(wagon, C.coral, 0, 0.85, -0.3, 0.56, 0.66, 0.38);
      box(wagon, C.cream, 0, 1.2, -0.3, 0.72, 0.1, 0.54);
      cyl(wagon, C.ink, 0, 1.04, 0.32, 0.09, 0.32);
      const headlamp = ball(wagon, C.gold, 0, 0.7, 0.5, 0.1);
      headlamp.material = new T.MeshStandardMaterial({
        color: "#ffe38f",
        emissive: "#ffb338",
        emissiveIntensity: 0.4,
      });
      windows.push(headlamp);
    } else {
      box(wagon, k === 1 ? C.gold : C.teal, 0, 0.75, 0, 0.58, 0.52, 0.82);
      box(wagon, C.cream, 0, 1.08, 0, 0.68, 0.12, 0.94);
      for (const x of [-0.3, 0.3])
        for (const z of [-0.23, 0.23]) {
          const w = box(wagon, C.gold, x, 0.83, z, 0.028, 0.23, 0.22);
          w.material = new T.MeshStandardMaterial({
            color: "#b7e4ed",
            emissive: "#ffbe59",
            emissiveIntensity: 0.15,
          });
          windows.push(w);
        }
    }
    addHitProxy(wagon, 0.68, 0.72, { action: "train" });
  }

  const smoke = Array.from({ length: 8 }, () => {
    const m = ball(world, C.white, 0, 0, 0, 0.2);
    m.castShadow = false;
    return m;
  });

  // Rich layered Cloud-Sea (outer horizon banks + lower abyssal clouds around the astrolabe)
  const clouds: { g: T.Group; x: number; phase: number; speed: number }[] = [];
  for (let i = 0; i < 16; i++) {
    const isLower = i >= 8;
    const a =
      ((i % 8) * Math.PI * 2) / 8 + (isLower ? 0.72 : 0.32);
    const r = isLower ? 15.5 + random() * 6 : 23 + random() * 8;
    const y = isLower ? -5.4 + random() * 1.6 : -3.8 + random() * 4.4;
    const g = group(world, Math.sin(a) * r, y, Math.cos(a) * r);
    const puffCount = isLower ? 4 : 5;
    for (let j = 0; j < puffCount; j++) {
      const c = ball(
        g,
        C.white,
        (j - (puffCount - 1) / 2) * 0.86,
        Math.sin(j) * 0.24,
        random() * 0.55,
        0.78 + random() * 0.52,
        0.38 + random() * 0.24,
      );
      c.castShadow = false;
    }
    clouds.push({
      g,
      x: g.position.x,
      phase: random() * 6,
      speed: isLower ? 0.055 : 0.036,
    });
  }

  // Origami seabirds
  const birds: T.Group[] = [];
  for (let i = 0; i < 8; i++) {
    const b = group(world);
    birds.push(b);
    for (const sign of [-1, 1]) {
      const wing = box(b, C.cream, sign * 0.19, 0, 0, 0.44, 0.035, 0.14);
      wing.rotation.z = sign * 0.3;
      wing.castShadow = false;
    }
  }

  // Sunlit pollen motes -> glowing golden evening/aurora fireflies
  const moteCount = 78;
  const moteGeo = new T.BufferGeometry();
  const motePositions = new Float32Array(moteCount * 3);
  const moteBase: {
    x: number;
    y: number;
    z: number;
    phase: number;
    r: number;
  }[] = [];
  for (let i = 0; i < moteCount; i++) {
    const a = random() * Math.PI * 2;
    const rad = 2 + random() * 16.5;
    const bx = Math.cos(a) * rad;
    const by = 0.8 + random() * 7.2;
    const bz = Math.sin(a) * rad;
    moteBase.push({
      x: bx,
      y: by,
      z: bz,
      phase: random() * Math.PI * 2,
      r: 0.32 + random() * 0.65,
    });
    motePositions[i * 3] = bx;
    motePositions[i * 3 + 1] = by;
    motePositions[i * 3 + 2] = bz;
  }
  moteGeo.setAttribute("position", new T.BufferAttribute(motePositions, 3));
  const moteMat = new T.PointsMaterial({
    color: "#fff4c9",
    size: 0.19,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  world.add(new T.Points(moteGeo, moteMat));

  // Distant stars
  const starGeo = new T.BufferGeometry();
  const starPositions = new Float32Array(150 * 3);
  for (let i = 0; i < 150; i++) {
    starPositions[i * 3] = (random() - 0.5) * 95;
    starPositions[i * 3 + 1] = 8 + random() * 34;
    starPositions[i * 3 + 2] = -22 - random() * 28;
  }
  starGeo.setAttribute("position", new T.BufferAttribute(starPositions, 3));
  const starMat = new T.PointsMaterial({
    color: C.cream,
    size: 0.15,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  world.add(new T.Points(starGeo, starMat));

  // Shooting stars / Meteor shower pool!
  const meteors: {
    group: T.Group;
    vel: T.Vector3;
    life: number;
    maxLife: number;
  }[] = [];
  const meteorMat = new T.MeshBasicMaterial({
    color: "#fff3b8",
    transparent: true,
    opacity: 0.92,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  for (let i = 0; i < 7; i++) {
    const mg = group(world, 0, -40, 0);
    mg.visible = false;
    const streak = new T.Mesh(
      new T.CylinderGeometry(0.01, 0.09, 2.8, 6),
      meteorMat,
    );
    streak.rotation.z = Math.PI / 2;
    mg.add(streak);
    meteors.push({ group: mg, vel: new T.Vector3(), life: 0, maxLife: 1.2 });
  }

  function launchMeteorShower(count = 6) {
    if (reduced.matches) return;
    let spawned = 0;
    for (const m of meteors) {
      if (spawned >= count) break;
      m.life = 1.05 + random() * 0.55;
      m.maxLife = m.life;
      m.group.position.set(
        -16 + random() * 26,
        13 + random() * 7,
        -12 - random() * 10,
      );
      m.vel.set(14 + random() * 6, -6.5 - random() * 3.5, 2 + random() * 3);
      m.group.rotation.z = Math.atan2(m.vel.y, m.vel.x);
      m.group.visible = true;
      spawned++;
    }
    options.sfx?.("meteor");
  }

  // Confetti + Contraption Spark Pool
  const confetti: { m: T.Mesh; velocity: T.Vector3 }[] = [];
  for (let i = 0; i < 72; i++) {
    const m = box(
      world,
      [C.coral, C.gold, C.cream, C.lilac, C.blue][i % 5],
      0,
      0,
      0,
      0.15,
      0.05,
      0.23,
    );
    m.visible = false;
    m.castShadow = false;
    confetti.push({ m, velocity: new T.Vector3() });
  }

  const petalSparks: { m: T.Mesh; velocity: T.Vector3; life: number }[] = [];
  for (let i = 0; i < 20; i++) {
    const m = ball(world, C.gold, 0, -20, 0, 0.09, 0.05);
    m.visible = false;
    m.castShadow = false;
    petalSparks.push({ m, velocity: new T.Vector3(), life: 0 });
  }

  function burstSparks(origin: T.Vector3, colorHex: string, speedScale = 1) {
    if (reduced.matches) return;
    const mat = material(colorHex);
    petalSparks.forEach((p, idx) => {
      p.m.material = mat;
      p.m.position.copy(origin);
      p.m.visible = true;
      const a = (idx / petalSparks.length) * Math.PI * 2;
      p.velocity.set(
        Math.cos(a) * (1.3 + random() * 1.6) * speedScale,
        (2.0 + random() * 1.8) * speedScale,
        Math.sin(a) * (1.3 + random() * 1.6) * speedScale,
      );
      p.life = 1.15;
    });
  }

  // Parachute Seed Pod (for Airship Seed Drop!)
  const seedPod = group(world, 0, -30, 0);
  seedPod.visible = false;
  mesh(
    new T.SphereGeometry(0.42, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    C.cream,
    seedPod,
    0,
    0.55,
    0,
  );
  ball(seedPod, C.gold, 0, 0, 0, 0.16, 0.2);
  let seedPodActive = false;
  const seedPodTarget = new T.Vector3();

  // Grand Celestial Sky Whale + 2 Companion Sky-Rays!
  const whale = group(world, -35, 7.5, -7);
  whale.visible = false;
  ball(whale, C.teal, 0, 0, 0, 1.38, 1.14).scale.z = 3.3;
  ball(whale, C.cream, 0, -0.56, 0.1, 1.1, 0.6).scale.z = 2.65;
  const tail = group(whale, 0, 0.2, -3.1);
  for (const side of [-1, 1]) {
    const fin = ball(tail, C.teal, side * 0.76, 0.2, 0, 0.64, 0.13);
    fin.scale.z = 0.88;
    fin.rotation.y = side * 0.5;
    const flipper = ball(whale, C.teal, side * 1.22, -0.2, 0.1, 0.72, 0.12);
    flipper.scale.z = 1.15;
    flipper.rotation.z = side * -0.35;
    ball(whale, C.ink, side * 1.08, 0.05, 1.85, 0.11);
    ball(whale, C.cream, side * 1.14, 0.08, 1.89, 0.03);
  }
  box(whale, C.brass, 0, 1.1, 0, 0.96, 0.13, 1.55, "brass");
  addLanternHalo(whale, 0, 1.35, 0, 2.8, "#ffd573", 0.9);
  const whaleSpout = group(whale, 0, 1.35, 1.05);
  for (let i = 0; i < 4; i++)
    ball(whaleSpout, C.white, (i - 1.5) * 0.16, i * 0.26, 0, 0.12 + i * 0.045);
  let whaleTime = -1;

  // Folded envelope + sparkle trail flying from Post Office to destination
  const letter = group(world);
  letter.visible = false;
  box(letter, C.cream, 0, 0, 0, 0.6, 0.4, 0.05);
  const fold = mesh(cone, C.sand, letter, 0, 0.04, 0.04, 0.3, 0.2, 0.02);
  fold.rotation.z = Math.PI;
  ball(letter, C.coral, 0, -0.02, 0.07, 0.06, 0.06);
  const letterTrail = Array.from({ length: 6 }, () => {
    const s = ball(world, C.cream, 0, -10, 0, 0.075);
    s.visible = false;
    s.castShadow = false;
    return s;
  });
  let letterTime = 4;
  const letterDestination = new T.Vector3();

  // =========================================================================
  // FLOWER PLANTING SYSTEM (Bounded pool of 36 lush blooms)
  // =========================================================================
  const sprouts: { g: T.Group; scale: number; phase: number }[] = [];
  const bloomColors = [
    C.coral,
    "#b479d9",
    "#e970ad",
    "#54afd2",
    "#f4c844",
    C.white,
  ];
  const bloomNames = ["coral", "violet", "pink", "blue", "gold", "ivory"];
  let planted = 0;
  const bloomMarker = document.createElement("div");
  bloomMarker.className = "bloom-marker";
  bloomMarker.setAttribute("aria-hidden", "true");
  host.append(bloomMarker);
  const bloomPoint = new T.Vector3();
  let bloomLife = 0;

  function plant(point: T.Vector3, focusCamera = true, silent = false) {
    if (sprouts.length >= 36) {
      const oldest = sprouts.shift()!;
      oldest.g.removeFromParent();
      oldest.g.traverse((o) => {
        if (
          o instanceof T.Mesh &&
          !sourceGeometries.has(o.geometry)
        )
          o.geometry.dispose();
      });
    }
    const colorIndex = planted++ % bloomColors.length;
    const flowerColor = bloomColors[colorIndex];
    const flower = group(world, point.x, point.y, point.z);
    bloomPoint.copy(point);
    bloomPoint.y += 1.65;
    bloomLife = 3.8;
    bloomMarker.textContent = `✿ ${bloomNames[colorIndex]} joy +1`;
    bloomMarker.style.setProperty("--bloom", flowerColor);
    host.dataset.flowers = String(planted);
    host.dataset.flowerColor = bloomNames[colorIndex];
    if (focusCamera && !riding && !piloting) {
      focusTarget.copy(point);
      focusTarget.y = point.y + 0.9;
      zoomTarget = Math.max(zoomTarget, mobile ? 2.4 : 1.95);
    }

    cyl(flower, C.teal, 0, 0.35, 0, 0.028, 0.7);
    for (const side of [-1, 1]) {
      const leaf = ball(flower, C.leaf, side * 0.15, 0.26, 0, 0.15, 0.048);
      leaf.rotation.z = side * 0.45;
    }
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      ball(
        flower,
        flowerColor,
        Math.cos(a) * 0.25,
        0.72,
        Math.sin(a) * 0.25,
        0.21,
        0.075,
      );
    }
    ball(flower, C.gold, 0, 0.76, 0, 0.11, 0.085);
    flower.scale.setScalar(reduced.matches ? 1.18 : 0.01);
    sprouts.push({
      g: flower,
      scale: reduced.matches ? 1 : 0,
      phase: random() * Math.PI * 2,
    });

    burstSparks(new T.Vector3(point.x, point.y + 0.75, point.z), flowerColor);
    if (!silent) {
      options.sfx?.("bloom");
      options.message(
        `A ${bloomNames[colorIndex]} bloom took root. Keep planting anywhere on the grass.`,
      );
    }
  }

  function triggerContraption(placeIdx: number) {
    if (placeIdx < 0 || placeIdx >= places.length) return;
    contraptionTimers[placeIdx] = 2.8;
    const p = places[placeIdx];
    burstSparks(new T.Vector3(p.x, p.y + 2.2, p.z), p.color, 1.35);
    options.sfx?.("contraption");

    if (placeIdx === 0) {
      options.message(
        "Watchtower shield pulsed: deterministic log check active, rogue tool calls deflected.",
      );
    } else if (placeIdx === 1) {
      options.message(
        "Citation whirlwind: 3,946 EU and NIST provisions indexed, out-of-scope queries declined.",
      );
    } else if (placeIdx === 2) {
      options.message(
        "Stage Knight leaps across the plaza: 3,560 chess games and 12,809 cross-media titles.",
      );
    } else if (placeIdx === 3) {
      for (let b = 0; b < 3; b++) {
        const ang = random() * Math.PI * 2;
        plant(
          new T.Vector3(
            p.x + Math.cos(ang) * 1.65,
            p.y + 0.12,
            p.z + Math.sin(ang) * 1.65,
          ),
          false,
          true,
        );
      }
      options.sfx?.("bloom");
      options.message(
        "Forecast sunshower! Three fresh blooms sprouted across the conservatory.",
      );
    } else if (placeIdx === 4) {
      options.message(
        "Number Mill overdrive: sails, brass gears and waterwheel spinning at full torque.",
      );
    } else if (placeIdx === 5) {
      trainBoost = 2.2;
      letterTime = 0;
      letterDestination.set(p.x, p.y + 2.4, p.z);
      options.sfx?.("train");
      options.message(
        "Semaphore cleared! Express dispatch launched from the Journey Station.",
      );
    } else if (placeIdx === 6) {
      launchMeteorShower(7);
      options.message(
        "Observatory shutter open: seven golden meteors streaking across Elsewhere!",
      );
    }
  }

  // =========================================================================
  // CAMERA, AIRSHIP CONTROLS, SKY INTERPOLATION & BATCHING
  // =========================================================================
  let time = 0,
    last = performance.now(),
    raf = 0,
    stopped = reduced.matches,
    reading = false,
    disposed = false,
    contextLost = false;

  // Snappy cinematic arrival swoop on first frame!
  let yaw = reduced.matches ? 0.14 : -0.28,
    targetYaw = 0.14,
    pitch = reduced.matches ? 0.7 : 0.84,
    targetPitch = 0.7,
    zoom = reduced.matches ? 1.03 : 0.86,
    zoomTarget = 1.03;

  let velocityYaw = 0,
    drag = false,
    downX = 0,
    downY = 0,
    prevX = 0,
    prevY = 0,
    travel = 0;

  // Subtle mouse parallax offset
  let parallaxX = 0,
    parallaxY = 0,
    pointerDirty = false;

  // Sky mood smooth state
  let currentMood: SkyMood = "day";
  const skyCurrent = {
    hemiSky: new T.Color(...SKY_PRESETS.day.hemiSky),
    hemiGround: new T.Color(...SKY_PRESETS.day.hemiGround),
    hemiInt: SKY_PRESETS.day.hemiInt,
    sunColor: new T.Color(...SKY_PRESETS.day.sunColor),
    sunInt: SKY_PRESETS.day.sunInt,
    sunPos: new T.Vector3(...SKY_PRESETS.day.sunPos),
    rimInt: SKY_PRESETS.day.rimInt,
    bounceInt: SKY_PRESETS.day.bounceInt,
    night: 0,
    aurora: 0,
  };
  const tmpColor = new T.Color();
  const tmpVec = new T.Vector3();

  // Airship autopilot & manual pilot physics
  let riding = false,
    piloting = false,
    rideTime = 0,
    boostTimer = 0,
    celebration = 0,
    ambientMeteorTimer = 5;
  const pilotKeys = { forward: 0, right: 0 };
  const airshipVel = new T.Vector3();
  const flybyCooldown = new Float32Array(places.length);

  const focusTarget = new T.Vector3(0, 1.45, 0),
    focus = focusTarget.clone();
  const ray = new T.Raycaster(),
    pointer = new T.Vector2(),
    projection = new T.Vector3();

  // Selection & hover glowing rings
  const haloMat = new T.MeshBasicMaterial({
    color: C.cream,
    transparent: true,
    opacity: 0.9,
  });
  const haloGeo = new T.TorusGeometry(2.62, 0.052, 6, 64);
  sourceGeometries.add(haloGeo);
  const halo = new T.Mesh(haloGeo, haloMat);
  halo.rotation.x = Math.PI / 2;
  halo.visible = false;
  world.add(halo);

  const hoverRingMat = new T.MeshBasicMaterial({
    color: C.cream,
    transparent: true,
    opacity: 0.8,
  });
  const hoverRingGeo = new T.TorusGeometry(2.66, 0.045, 6, 64);
  sourceGeometries.add(hoverRingGeo);
  const hoverRing = new T.Mesh(hoverRingGeo, hoverRingMat);
  hoverRing.rotation.x = Math.PI / 2;
  hoverRing.visible = false;
  world.add(hoverRing);

  // Batch static scenery by material while keeping animated & hit-proxy parts intact
  const dynamic = new Set<T.Object3D>([
    ...hitProxies,
    ...lanternHalos.map((h) => h.sprite),
    ...train,
    ...windows,
    ...marqueeBulbs,
    ...gardens,
    ...spinners.map((s) => s.object),
    ...floaters.map((f) => f.obj),
    ...buntingFlags,
    ...chimneySmoke,
    ...butterflies.map((b) => b.group),
    ...flyingPages.map((f) => f.group),
    ...mistBalls.map((m) => m.object),
    weathervane,
    paperBoat,
    clockMinute,
    clockHour,
    mailFlag,
    pip,
    mailbox,
    airshipProp,
    burnerFlame,
    ...waters.map((w) => w.object),
    ...(lighthouseBeamPivot ? [lighthouseBeamPivot] : []),
    ...(shieldDome ? [shieldDome] : []),
    ...(stageKnight ? [stageKnight] : []),
    ...(semaphoreArm ? [semaphoreArm] : []),
    ...(stationMinHand ? [stationMinHand] : []),
    ...(stationHourHand ? [stationHourHand] : []),
    ...(observatoryTelescope ? [observatoryTelescope] : []),
    ...(pennantFlag ? [pennantFlag] : []),
  ]);

  world.updateMatrixWorld(true);
  for (const root of [
    home,
    ...placeGroups,
    ...bridges,
    ...clouds.map((c) => c.g),
  ]) {
    const batches = new Map<T.Material, T.Mesh[]>();
    root.traverse((o) => {
      if (!(o instanceof T.Mesh) || Array.isArray(o.material)) return;
      let parent: T.Object3D | null = o;
      while (parent && parent !== root) {
        if (dynamic.has(parent)) return;
        parent = parent.parent;
      }
      if (dynamic.has(o)) return;
      const list = batches.get(o.material) ?? [];
      list.push(o);
      batches.set(o.material, list);
    });
    const inverse = root.matrixWorld.clone().invert();
    for (const [mat, meshes] of batches) {
      if (meshes.length < 2) continue;
      const geometries = meshes.map((m) => {
        const g = m.geometry.index
          ? m.geometry.toNonIndexed()
          : m.geometry.clone();
        g.applyMatrix4(
          new T.Matrix4().multiplyMatrices(inverse, m.matrixWorld),
        );
        return g;
      });
      const merged = mergeGeometries(geometries, false);
      geometries.forEach((g) => g.dispose());
      if (!merged) continue;
      meshes.forEach((m) => m.removeFromParent());
      const batch = new T.Mesh(merged, mat);
      batch.castShadow = !mobile;
      batch.receiveShadow = !mobile;
      root.add(batch);
    }
  }

  // Cached viewport & label metrics (ZERO DOM layout reads inside requestAnimationFrame!)
  let hostW = Math.max(host.clientWidth, 1);
  let hostH = Math.max(host.clientHeight, 1);
  let hostLeft = 0;
  let hostTop = 0;
  let labelHalfW = labels.map(() => 68);
  const prevLabelPos = labels.map(() => ({ x: -999, y: -999, vis: "" }));

  function cacheLayoutMetrics() {
    const rect = host.getBoundingClientRect();
    hostW = Math.max(rect.width, 1);
    hostH = Math.max(rect.height, 1);
    hostLeft = rect.left;
    hostTop = rect.top;
    labelHalfW = labels.map((l) => Math.max(l.offsetWidth / 2, 42));
  }

  function resize() {
    cacheLayoutMetrics();
    renderer.setSize(hostW, hostH);
    const aspect = hostW / hostH;
    const span = aspect < 0.75 ? 35.5 : aspect < 1 ? 38.5 : aspect < 1.4 ? 41.5 : 44;
    camera.left = -span / 2;
    camera.right = span / 2;
    camera.top = span / aspect / 2;
    camera.bottom = -span / aspect / 2;
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  requestAnimationFrame(cacheLayoutMetrics);

  function updatePointerNDC(clientX: number, clientY: number) {
    pointer.set(
      ((clientX - hostLeft) / hostW) * 2 - 1,
      (-(clientY - hostTop) / hostH) * 2 + 1,
    );
  }

  function startRide() {
    if (reduced.matches) {
      options.message(
        "Airship flights use camera motion. Turn off reduced motion in your device settings to fly.",
      );
      return false;
    }
    leaveIslandState();
    stopped = false;
    if (riding || piloting) {
      riding = false;
      piloting = false;
      airshipVel.set(0, 0, 0);
      zoomTarget = 1.03;
      focusTarget.set(0, 1.45, 0);
      host.dataset.flight = "landing";
      options.sfx?.("balloon-down");
      options.message("Returning to the Post Office mooring mast.");
      return false;
    }
    riding = true;
    piloting = false;
    rideTime = 0;
    focusTarget.set(0, 2.6, 0);
    zoomTarget = 1.28;
    host.dataset.flight = "taking-off";
    options.sfx?.("balloon-up");
    options.message(
      "Airborne! Enjoy the scenic tour, or press WASD / Space anytime to pilot the airship yourself.",
    );
    return true;
  }

  function engageManualPilot(forward: number, right: number) {
    pilotKeys.forward = forward;
    pilotKeys.right = right;
    if ((forward !== 0 || right !== 0) && !reduced.matches) {
      if (!piloting) {
        leaveIslandState();
        stopped = false;
        riding = false;
        piloting = true;
        if (balloon.position.y < 8.4) balloon.position.y = 8.4;
        zoomTarget = 1.32;
        host.dataset.flight = "piloting";
        options.sfx?.("balloon-up");
        options.rideEnd();
      }
    }
  }

  function boostAirship() {
    if (reduced.matches) return;
    if (!riding && !piloting) {
      startRide();
      options.rideEnd();
    }
    boostTimer = 1.35;
    burstSparks(
      new T.Vector3(
        balloon.position.x,
        balloon.position.y - 2.6,
        balloon.position.z,
      ),
      "#ffb845",
      1.25,
    );
    options.sfx?.("boost");
  }

  function dropAirshipSeed() {
    const origin =
      riding || piloting
        ? balloon.position
        : new T.Vector3(0.1, 7.2, 0.1);
    // Find nearest island or hub beneath the airship
    let targetX = 0,
      targetY = 0.55,
      targetZ = 0,
      bestD = Math.hypot(origin.x, origin.z);
    places.forEach((p) => {
      const d = Math.hypot(origin.x - p.x, origin.z - p.z);
      if (d < bestD) {
        bestD = d;
        targetX = p.x;
        targetY = p.y + 0.15;
        targetZ = p.z;
      }
    });
    const jitterA = random() * Math.PI * 2;
    const jitterR = 0.9 + random() * 0.9;
    seedPodTarget.set(
      targetX + Math.cos(jitterA) * jitterR,
      targetY,
      targetZ + Math.sin(jitterA) * jitterR,
    );
    if (reduced.matches) {
      plant(seedPodTarget, false);
      return;
    }
    seedPod.position.set(origin.x, origin.y - 3.2, origin.z);
    seedPod.visible = true;
    seedPodActive = true;
    options.sfx?.("mail");
  }

  // Multi-touch pinch zoom tracking
  const activePointers = new Map<number, { x: number; y: number }>();
  let pinchStartDist = 0;
  let pinchStartZoom = 1;

  canvas.addEventListener("pointerdown", (e) => {
    cacheLayoutMetrics();
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size === 2) {
      const pts = [...activePointers.values()];
      pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStartZoom = zoomTarget;
      drag = false;
      return;
    }
    drag = true;
    travel = 0;
    downX = prevX = e.clientX;
    downY = prevY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
    host.classList.add("dragging");
  });

  canvas.addEventListener("pointermove", (e) => {
    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (activePointers.size === 2 && pinchStartDist > 10) {
      const pts = [...activePointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      zoomTarget = T.MathUtils.clamp(
        pinchStartZoom * (dist / pinchStartDist),
        0.78,
        2.9,
      );
      travel = 99;
      return;
    }
    if (drag) {
      const dx = e.clientX - prevX,
        dy = e.clientY - prevY;
      targetYaw -= dx * 0.0065;
      velocityYaw = -dx * 0.00085;
      targetPitch = T.MathUtils.clamp(targetPitch + dy * 0.0034, 0.36, 1.12);
      prevX = e.clientX;
      prevY = e.clientY;
      travel = Math.max(
        travel,
        Math.hypot(e.clientX - downX, e.clientY - downY),
      );
      if (riding) {
        riding = false;
        options.rideEnd();
      }
    } else if (!mobile) {
      updatePointerNDC(e.clientX, e.clientY);
      parallaxX = pointer.x * 0.032;
      parallaxY = pointer.y * 0.018;
      pointerDirty = true;
    }
  });

  canvas.addEventListener("pointerleave", () => {
    parallaxX = 0;
    parallaxY = 0;
    if (hoveredPlace !== -1) {
      hoveredPlace = -1;
      options.hover?.(-1);
    }
  });

  function release(e: PointerEvent) {
    activePointers.delete(e.pointerId);
    if (activePointers.size === 0) {
      drag = false;
      host.classList.remove("dragging");
    }
  }
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("lostpointercapture", release);

  canvas.addEventListener("pointerup", (e) => {
    release(e);
    if (travel > 7) return;
    updatePointerNDC(e.clientX, e.clientY);
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObjects(hitProxies, false)[0];
    if (hit) {
      const ud = hit.object.userData;
      if (typeof ud.place === "number") {
        if (inside === ud.place) {
          triggerContraption(ud.place);
        } else {
          options.visit(ud.place);
        }
      } else if (ud.action === "balloon") {
        startRide();
        options.rideEnd();
      } else if (ud.action === "train") {
        trainBoost = 2.0;
        options.sfx?.("train");
        options.message(
          "Toot-toot! Turbo steam express engaged around the courtyard.",
        );
      } else if (ud.action === "mail") {
        mailBounce = 1.5;
        options.sfx?.("mail");
        options.message(
          "Postbox dispatch from Brejesh: write the pass marks first, publish the misses.",
        );
      } else if (ud.action === "pip") {
        pipHop = 1.3;
        options.sfx?.("pip");
        options.message(
          "Pip salutes! Chief Postmaster of Elsewhere. Zero dropped packets.",
        );
      }
    } else {
      const soil = ray.intersectObjects(gardens, false)[0];
      if (soil) plant(soil.point, inside < 0);
    }
  });

  const wheelHandler = (e: WheelEvent) => {
    e.preventDefault();
    zoomTarget = T.MathUtils.clamp(zoomTarget - e.deltaY * 0.0009, 0.78, 2.85);
  };
  canvas.addEventListener("wheel", wheelHandler, { passive: false });

  function findNearestPlace(x: number, z: number) {
    let nearestIdx = 0;
    let bestDist = Infinity;
    places.forEach((p, idx) => {
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < bestDist) {
        bestDist = d;
        nearestIdx = idx;
      }
    });
    return { nearestIdx, bestDist };
  }

  // =========================================================================
  // MAIN ANIMATION LOOP — LOCKED 60-120 FPS, ZERO FORCED LAYOUT REFLOWS
  // =========================================================================
  function animate(now: number) {
    if (disposed) return;
    raf = requestAnimationFrame(animate);
    const dt = Math.min((now - last) / 1000, 0.04);
    last = now;
    if (document.hidden || reading || contextLost) return;

    // Snappy, responsive exponential smoothing (9.2 vs sluggish 5.2!)
    const smooth = reduced.matches ? 1 : 1 - Math.exp(-dt * 9.2);
    const skyLerp = reduced.matches ? 1 : 1 - Math.exp(-dt * 3.4);
    if (!stopped) time += dt;

    // Once-per-frame hover raycast against lightweight bounding spheres
    if (pointerDirty && !drag && !mobile) {
      pointerDirty = false;
      ray.setFromCamera(pointer, camera);
      const hit = ray.intersectObjects(hitProxies, false)[0];
      canvas.style.cursor = hit ? "pointer" : "grab";
      const nextHover =
        hit && typeof hit.object.userData.place === "number"
          ? (hit.object.userData.place as number)
          : -1;
      if (nextHover !== hoveredPlace) {
        hoveredPlace = nextHover;
        options.hover?.(nextHover);
        if (nextHover >= 0) options.sfx?.("hover");
      }
    }

    if (!drag && !reduced.matches) {
      targetYaw += velocityYaw;
      velocityYaw *= Math.exp(-dt * 6.5);
    }

    if (boostTimer > 0) boostTimer = Math.max(0, boostTimer - dt);
    const boostMult = boostTimer > 0 ? 1.85 : 1;

    // Airship Autopilot Scenic Tour (lively 24s banking tour across all 7 islands)
    if (riding && !stopped) {
      rideTime += dt * boostMult;
      const tourDuration = 24;
      const progress = Math.min(rideTime / tourDuration, 1);
      const lift = Math.max(
        0,
        Math.min(rideTime / 2.2, 1, (tourDuration - rideTime) / 2.2),
      );
      const angle = progress * Math.PI * 2;
      const prevBx = balloon.position.x;
      const prevBz = balloon.position.z;
      const nextBx = Math.sin(angle) * 10.6 * lift;
      const nextBz = Math.cos(angle) * 10.2 * lift * Math.sin(angle * 0.5 + 0.8);
      balloon.position.set(
        nextBx,
        7.6 + lift * 2.4 + Math.sin(angle * 3) * 0.55,
        nextBz,
      );
      const vx = (nextBx - prevBx) / Math.max(dt, 0.001);
      const vz = (nextBz - prevBz) / Math.max(dt, 0.001);
      if (Math.hypot(vx, vz) > 0.05) {
        balloon.rotation.y = Math.atan2(vx, vz);
      }
      balloon.rotation.z = Math.sin(angle * 2) * -0.09 * lift;

      focusTarget.set(
        balloon.position.x * 0.62,
        3.2,
        balloon.position.z * 0.62,
      );
      host.dataset.flight =
        rideTime < 2.2
          ? "taking-off"
          : rideTime > tourDuration - 2.2
            ? "landing"
            : "cruising";
      host.dataset.balloonPosition = balloon.position
        .toArray()
        .map((n) => n.toFixed(2))
        .join(",");
      targetYaw += dt * 0.19;
      targetPitch = 0.62 + Math.sin(rideTime * 0.35) * 0.06;

      const { nearestIdx, bestDist } = findNearestPlace(
        balloon.position.x,
        balloon.position.z,
      );
      if (bestDist < 4.7 && flybyCooldown[nearestIdx] <= 0) {
        flybyCooldown[nearestIdx] = 10;
        options.flybyStamp?.(nearestIdx);
      }
      options.flightTick?.(progress, nearestIdx, "autopilot");

      if (rideTime > tourDuration) {
        riding = false;
        zoomTarget = 1.03;
        focusTarget.set(0, 1.45, 0);
        options.rideEnd();
        options.sfx?.("balloon-down");
        options.message("Scenic lap complete! Airship docked at the Post Office.");
      }
    }

    // Airship Live Manual Piloting (WASD / Arrow / Boost)
    if (piloting && !stopped) {
      const camYaw = yaw + 0.65;
      const fwdX = -Math.sin(camYaw);
      const fwdZ = -Math.cos(camYaw);
      const rightX = Math.cos(camYaw);
      const rightZ = -Math.sin(camYaw);

      const moveX = fwdX * pilotKeys.forward + rightX * pilotKeys.right;
      const moveZ = fwdZ * pilotKeys.forward + rightZ * pilotKeys.right;
      const mag = Math.hypot(moveX, moveZ) || 1;
      const topSpeed = 9.2 * boostMult;

      if (pilotKeys.forward !== 0 || pilotKeys.right !== 0) {
        airshipVel.x += ((moveX / mag) * topSpeed - airshipVel.x) * dt * 4.8;
        airshipVel.z += ((moveZ / mag) * topSpeed - airshipVel.z) * dt * 4.8;
      } else {
        airshipVel.multiplyScalar(Math.exp(-dt * 3.4));
      }

      balloon.position.x = T.MathUtils.clamp(
        balloon.position.x + airshipVel.x * dt,
        -16.5,
        16.5,
      );
      balloon.position.z = T.MathUtils.clamp(
        balloon.position.z + airshipVel.z * dt,
        -16.5,
        16.5,
      );
      balloon.position.y =
        8.6 + Math.sin(time * 1.4) * 0.32 + (boostTimer > 0 ? 0.55 : 0);

      const speedHoriz = Math.hypot(airshipVel.x, airshipVel.z);
      if (speedHoriz > 0.25) {
        const targetHeading = Math.atan2(airshipVel.x, airshipVel.z);
        let diff = targetHeading - balloon.rotation.y;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        balloon.rotation.y += diff * Math.min(1, dt * 6);
      }
      balloon.rotation.z = T.MathUtils.lerp(
        balloon.rotation.z,
        -pilotKeys.right * 0.16,
        dt * 6,
      );
      balloon.rotation.x = T.MathUtils.lerp(
        balloon.rotation.x,
        pilotKeys.forward * 0.12,
        dt * 6,
      );

      focusTarget.set(
        balloon.position.x * 0.72,
        3.1,
        balloon.position.z * 0.72,
      );
      host.dataset.flight = "piloting";
      host.dataset.balloonPosition = balloon.position
        .toArray()
        .map((n) => n.toFixed(2))
        .join(",");

      const { nearestIdx, bestDist } = findNearestPlace(
        balloon.position.x,
        balloon.position.z,
      );
      if (bestDist < 4.9 && flybyCooldown[nearestIdx] <= 0) {
        flybyCooldown[nearestIdx] = 10;
        options.flybyStamp?.(nearestIdx);
        burstSparks(
          new T.Vector3(
            places[nearestIdx].x,
            places[nearestIdx].y + 2.2,
            places[nearestIdx].z,
          ),
          places[nearestIdx].color,
          1.2,
        );
      }
      options.flightTick?.(
        Math.min(1, speedHoriz / 9.2),
        nearestIdx,
        "piloting",
      );
    }

    for (let i = 0; i < flybyCooldown.length; i++) {
      if (flybyCooldown[i] > 0) flybyCooldown[i] -= dt;
    }

    yaw += (targetYaw - yaw) * smooth;
    pitch += (targetPitch - pitch) * smooth;
    zoom += (zoomTarget - zoom) * smooth;
    focus.lerp(focusTarget, smooth);

    const effYaw = yaw + 0.65 + (inside < 0 ? parallaxX : parallaxX * 0.35);
    const effPitch = T.MathUtils.clamp(
      pitch + (inside < 0 ? parallaxY : parallaxY * 0.35),
      0.32,
      1.16,
    );

    camera.position.set(
      focus.x + Math.sin(effYaw) * Math.cos(effPitch) * 45,
      focus.y + Math.sin(effPitch) * 45,
      focus.z + Math.cos(effYaw) * Math.cos(effPitch) * 45,
    );
    camera.lookAt(focus);
    camera.zoom = zoom;
    camera.updateProjectionMatrix();

    // Dock float & propeller spin
    if (!riding && !piloting) {
      balloon.position.lerp(
        balloonDock.set(0.1, 7.5 + Math.sin(time * 0.65) * 0.26, 0.1),
        smooth * 0.6,
      );
      balloon.rotation.x *= 0.9;
      balloon.rotation.z = Math.sin(time * 0.45) * 0.038;
      if (balloon.position.distanceTo(balloonDock) < 0.12) {
        host.dataset.flight = "docked";
      }
    }
    const airborne = riding || piloting;
    airshipProp.rotation.z += dt * (airborne ? 18 * boostMult : 2.2);
    const flamePulse = airborne
      ? (1.4 + Math.sin(time * 16) * 0.25) * boostMult
      : 0.78 + Math.sin(time * 5) * 0.12;
    burnerFlame.scale.set(
      0.24 * flamePulse,
      0.36 * flamePulse,
      0.24 * flamePulse,
    );
    (burnerFlame.material as T.MeshStandardMaterial).emissiveIntensity =
      (airborne ? 2.1 * boostMult : 0.5) + skyCurrent.night * 1.4;
    burnerGlow.material.opacity =
      (airborne ? 0.85 : 0.28) + skyCurrent.night * 0.35;

    // Parachute Seed Pod descent
    if (seedPodActive) {
      seedPod.position.lerp(
        new T.Vector3(seedPodTarget.x, seedPod.position.y, seedPodTarget.z),
        dt * 3,
      );
      seedPod.position.y -= dt * 5.2;
      seedPod.rotation.y += dt * 2.5;
      seedPod.rotation.z = Math.sin(time * 5) * 0.18;
      if (seedPod.position.y <= seedPodTarget.y + 0.2) {
        seedPodActive = false;
        seedPod.visible = false;
        plant(seedPodTarget, false);
      }
    }

    // Astrolabe & Wind Ribbons
    if (!reduced.matches) {
      astrolabeOuter.rotation.y = time * 0.045;
      astrolabeInner.rotation.y = -time * 0.085;
      windRibbons.forEach((wr, idx) => {
        wr.mesh.rotation.y = time * wr.speed;
        wr.mesh.position.y = Math.sin(time * 0.7 + idx) * 0.22;
      });
    }

    // Island buoyancy & contraption timers
    const activeHover =
      inside >= 0
        ? inside
        : externalHoverPlace >= 0
          ? externalHoverPlace
          : hoveredPlace;
    placeGroups.forEach((g, i) => {
      if (contraptionTimers[i] > 0) {
        contraptionTimers[i] = Math.max(0, contraptionTimers[i] - dt);
      }
      const targetLift = i === activeHover && inside < 0 ? 0.38 : 0;
      placeHoverLift[i] += (targetLift - placeHoverLift[i]) * smooth * 1.4;
      const bob = reduced.matches ? 0 : Math.sin(time * 0.78 + i * 1.15) * 0.12;
      g.position.y = placeBaseY[i] + placeHoverLift[i] + bob;
    });

    // Bridge signal pulses racing to active/hovered islands
    bridgeSparks.forEach((bs) => {
      const highlighted =
        bs.placeIdx === activeHover || contraptionTimers[bs.placeIdx] > 0;
      const speed = highlighted ? 0.72 : 0.22;
      const u = (time * speed + bs.offset + bs.placeIdx * 0.17) % 1;
      const pt = bridgeCurves[bs.placeIdx].getPointAt(u);
      bs.mesh.position.copy(pt);
      bs.mesh.scale.setScalar(highlighted ? 0.13 : 0.065);
      bs.mesh.visible = !reduced.matches && (highlighted || skyCurrent.night > 0.25);
    });

    if (activeHover >= 0 && inside < 0) {
      const pg = placeGroups[activeHover];
      hoverRing.visible = true;
      hoverRing.position.set(pg.position.x, pg.position.y + 0.18, pg.position.z);
      const pulse = 1 + Math.sin(time * 4.8) * 0.032;
      hoverRing.scale.set(pulse, pulse, 1);
      hoverRingMat.color.set(places[activeHover].color);
    } else {
      hoverRing.visible = false;
    }

    if (halo.visible && inside >= 0) {
      const pg = placeGroups[inside];
      halo.position.set(pg.position.x, pg.position.y + 0.2, pg.position.z);
      const hp = 1 + Math.sin(time * 2.8) * 0.028;
      halo.scale.set(hp, hp, 1);
    }

    if (!reduced.matches) {
      floaters.forEach((f) => {
        f.obj.position.y = f.baseY + Math.sin(time * f.speed + f.phase) * f.amp;
      });
    }

    if (pipHop > 0) {
      pipHop = Math.max(0, pipHop - dt * 1.7);
      const arc = Math.sin(pipHop * Math.PI);
      pip.position.y = 0.3 + Math.abs(arc) * 0.8;
      pip.rotation.y += dt * 9.5;
    } else {
      pip.position.y = 0.3;
      pip.rotation.y = Math.sin(time * 0.4) * 0.7;
    }

    if (mailBounce > 0) {
      mailBounce = Math.max(0, mailBounce - dt * 1.4);
      mailFlag.rotation.x = Math.sin(mailBounce * Math.PI * 3) * 0.58;
    } else {
      mailFlag.rotation.x = 0.55;
    }

    weathervane.rotation.y = Math.sin(time * 0.5) * 0.7 + time * 0.18;
    clockMinute.rotation.z = -time * 0.28;
    clockHour.rotation.z = -time * 0.045;
    const boatA = time * 0.55;
    paperBoat.position.set(
      2.1 + Math.cos(boatA) * 0.37,
      0.31 + Math.sin(time * 2.8) * 0.016,
      1.5 + Math.sin(boatA) * 0.25,
    );
    paperBoat.rotation.y = -boatA;
    buntingFlags.forEach((f, idx) => {
      f.rotation.x = Math.sin(time * 2.7 + idx * 0.55) * 0.17;
    });
    chimneySmoke.forEach((m, idx) => {
      const age = (time * 0.34 + idx / chimneySmoke.length) % 1;
      m.position.set(
        -0.15 + Math.sin(age * 4 + idx) * 0.14 + age * 0.32,
        2.68 + age * 1.55,
        -1.15 + age * 0.15,
      );
      m.scale.setScalar(0.06 + age * 0.16);
      m.visible = age < 0.88;
    });

    // Landmark animations + active contraption boosts!
    if (lighthouseBeamPivot && lighthouseBeamMat) {
      const c0 = contraptionTimers[0] > 0 ? 3.2 : 1;
      lighthouseBeamPivot.rotation.y += dt * 0.72 * c0;
      lighthouseBeamMat.opacity =
        0.08 + skyCurrent.night * 0.24 + (contraptionTimers[0] > 0 ? 0.18 : 0);
    }
    if (shieldDome && shieldDomeMat) {
      if (contraptionTimers[0] > 0) {
        shieldDome.visible = true;
        const p0 = 1 - contraptionTimers[0] / 2.8;
        shieldDome.scale.setScalar(0.55 + p0 * 0.75);
        shieldDome.rotation.y += dt * 1.8;
        shieldDomeMat.opacity = Math.sin(p0 * Math.PI) * 0.68;
      } else {
        shieldDome.visible = false;
      }
    }
    if (pennantFlag) {
      pennantFlag.rotation.y = Math.sin(time * 3.9) * 0.3;
    }

    const libBoost = contraptionTimers[1] > 0 ? 3.4 : 1;
    flyingPages.forEach((fp, idx) => {
      const a = fp.angle + time * (0.48 + idx * 0.09) * libBoost;
      const liftExtra =
        contraptionTimers[1] > 0
          ? Math.sin((contraptionTimers[1] / 2.8) * Math.PI) * 1.15
          : 0;
      fp.group.position.set(
        Math.cos(a) * fp.radius,
        fp.baseY + liftExtra + Math.sin(time * 2.0 + idx * 1.7) * 0.22,
        Math.sin(a) * fp.radius,
      );
      fp.group.rotation.y = -a + Math.PI / 2;
      fp.group.rotation.z = Math.sin(time * 2.4 + idx) * 0.14;
    });

    const studioBoost = contraptionTimers[2] > 0 ? 3.0 : 1;
    marqueeBulbs.forEach((mb, idx) => {
      const chase =
        Math.sin(time * 4.8 * studioBoost - idx * 0.9) * 0.5 + 0.5;
      (mb.material as T.MeshStandardMaterial).emissiveIntensity =
        0.22 + chase * (0.6 + skyCurrent.night * 1.8);
    });
    if (stageKnight) {
      if (contraptionTimers[2] > 0) {
        const u = 1 - contraptionTimers[2] / 2.8;
        stageKnight.position.set(
          -0.38 + Math.sin(u * Math.PI * 2) * 0.38,
          0.18 + Math.abs(Math.sin(u * Math.PI * 2)) * 0.85,
          1.02 + Math.sin(u * Math.PI) * 0.38,
        );
        stageKnight.rotation.y = u * Math.PI * 2;
      } else {
        stageKnight.position.set(-0.38, 0.18, 1.02);
        stageKnight.rotation.y = Math.sin(time * 0.5) * 0.25;
      }
    }

    butterflies.forEach((bf) => {
      const t = time * 1.45 + bf.phase;
      bf.group.position.set(
        bf.center.x + Math.sin(t) * 0.82,
        bf.center.y + Math.sin(t * 2.2) * 0.24,
        bf.center.z + Math.sin(t * 2) * 0.38,
      );
      bf.group.rotation.y = Math.cos(t) * 0.8;
      const flap = Math.sin(time * 14 + bf.phase) * 0.72;
      bf.leftWing.rotation.z = flap;
      bf.rightWing.rotation.z = -flap;
    });

    if (semaphoreArm) {
      semaphoreArm.rotation.z =
        contraptionTimers[5] > 0 || Math.sin(time * 0.75) > 0.3 ? 0.58 : -0.05;
    }
    if (stationMinHand && stationHourHand) {
      stationMinHand.rotation.z = -time * 0.32;
      stationHourHand.rotation.z = -time * 0.055;
    }
    if (observatoryTelescope) {
      observatoryTelescope.rotation.y =
        Math.sin(time * 0.38) * 0.48 +
        (contraptionTimers[6] > 0 ? Math.sin(time * 4) * 0.25 : 0);
    }

    spinners.forEach((s) => {
      const extra =
        s.placeIdx !== undefined && contraptionTimers[s.placeIdx] > 0
          ? 3.4
          : 1;
      s.object.rotation[s.axis] += dt * s.speed * extra;
    });

    // Flying letter + sparkle trail
    if (letterTime < 2.1 && !stopped) {
      letterTime += dt;
      const t = Math.min(letterTime / 2.1, 1);
      letter.visible = t < 1;
      letter.position.set(
        letterDestination.x * t,
        2 + (letterDestination.y - 2) * t + Math.sin(t * Math.PI) * 5,
        letterDestination.z * t,
      );
      letter.rotation.set(-0.2, yaw + 0.65, Math.sin(t * 8) * 0.2);
      letterTrail.forEach((sp, idx) => {
        const st = t - (idx + 1) * 0.045;
        sp.visible = t < 1 && st > 0;
        if (sp.visible) {
          sp.position.set(
            letterDestination.x * st,
            2 + (letterDestination.y - 2) * st + Math.sin(st * Math.PI) * 5,
            letterDestination.z * st,
          );
          sp.scale.setScalar(Math.max(0.02, (1 - idx / 6) * 0.08));
        }
      });
    } else {
      letterTrail.forEach((sp) => (sp.visible = false));
    }

    // Sky Whale
    if (whaleTime >= 0 && !stopped) {
      whaleTime += dt;
      whale.visible = whaleTime < 30;
      whale.position.set(
        -28 + whaleTime * 1.9,
        7.4 + Math.sin(whaleTime * 0.55) * 0.65,
        -5 + Math.sin(whaleTime * 0.18) * 2.2,
      );
      whale.rotation.y = Math.PI / 2;
      whale.rotation.z = Math.sin(whaleTime * 0.55) * 0.06;
      tail.rotation.x = Math.sin(whaleTime * 1.9) * 0.32;
    }

    // Toy train with click boost (faster lively base pace: 0.28 rad/s!)
    if (trainBoost > 0) trainBoost = Math.max(0, trainBoost - dt * 0.85);
    const trainAngle = time * (0.28 + trainBoost * 0.32) + 1.3;
    train.forEach((w, i) => {
      const a = trainAngle - i * 0.28;
      w.position.set(
        Math.sin(a) * trackRadius(a),
        0,
        Math.cos(a) * trackRadius(a),
      );
      const tangent = trackPoint(a + 0.01).sub(trackPoint(a - 0.01));
      w.rotation.y = Math.atan2(tangent.x, tangent.z);
    });
    smoke.forEach((m, i) => {
      const age = (time * (0.75 + trainBoost * 0.6) + i / 8) % 1,
        a = trainAngle - age * 0.42;
      m.position.set(
        Math.sin(a) * trackRadius(a),
        1.8 + age * 2.1,
        Math.cos(a) * trackRadius(a),
      );
      m.scale.setScalar(0.09 + age * 0.32);
      m.visible = age < 0.87;
    });

    clouds.forEach(({ g, x, phase, speed }) => {
      g.position.x = x + Math.sin(time * speed + phase) * 1.45;
    });
    waters.forEach((w) => {
      w.object.position.y = w.base + Math.sin(time * 3.0 + w.length) * 0.15;
    });
    mistBalls.forEach((mb) => {
      const s = mb.baseScale * (1 + Math.sin(time * 2.4 + mb.phase) * 0.13);
      mb.object.scale.set(s, s * 0.72, s);
    });
    birds.forEach((b, i) => {
      const a = time * 0.15 + i * 0.55;
      b.position.set(
        Math.cos(a) * (12.8 + i * 0.45),
        5.5 + Math.sin(time * 0.45 + i) * 0.48,
        Math.sin(a) * 10.8,
      );
      b.rotation.y = -a;
      b.children.forEach((w, j) => {
        w.rotation.z = (j ? 1 : -1) * (0.2 + Math.sin(time * 4.5 + i) * 0.42);
      });
    });

    // Fireflies / Pollen motes
    if (!reduced.matches) {
      const posAttr = moteGeo.getAttribute("position") as T.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        const b = moteBase[i];
        posAttr.setXYZ(
          i,
          b.x + Math.sin(time * 0.5 + b.phase) * b.r,
          b.y + Math.cos(time * 0.7 + b.phase * 1.3) * 0.48,
          b.z + Math.cos(time * 0.45 + b.phase) * b.r,
        );
      }
      posAttr.needsUpdate = true;
    }
    moteMat.opacity = 0.28 + skyCurrent.night * 0.65;
    moteMat.size = 0.17 + skyCurrent.night * 0.12;
    moteMat.color.setRGB(
      1 - skyCurrent.aurora * 0.35,
      0.96 - skyCurrent.night * 0.08 + skyCurrent.aurora * 0.04,
      0.8 - skyCurrent.night * 0.42 + skyCurrent.aurora * 0.35,
    );

    // Ambient occasional shooting stars in evening / aurora
    if (skyCurrent.night > 0.65 && !stopped && !reduced.matches) {
      ambientMeteorTimer -= dt;
      if (ambientMeteorTimer <= 0) {
        ambientMeteorTimer = 4.5 + random() * 5.5;
        const idle = meteors.find((m) => m.life <= 0);
        if (idle) {
          idle.life = 1.1;
          idle.maxLife = 1.1;
          idle.group.position.set(
            -14 + random() * 20,
            15 + random() * 5,
            -14 - random() * 8,
          );
          idle.vel.set(15, -7, 2);
          idle.group.rotation.z = Math.atan2(idle.vel.y, idle.vel.x);
          idle.group.visible = true;
        }
      }
    }
    meteors.forEach((m) => {
      if (m.life > 0) {
        m.life -= dt;
        m.group.position.addScaledVector(m.vel, dt);
        const s = Math.sin(Math.max(0, m.life / m.maxLife) * Math.PI);
        m.group.scale.set(s, s, s);
        m.group.visible = m.life > 0;
      }
    });

    // Sprouting blooms + sparkle bursts
    sprouts.forEach((s) => {
      s.scale += (1 - s.scale) * smooth * 1.45;
      s.g.scale.setScalar(s.scale * 1.18);
      if (!reduced.matches) {
        s.g.rotation.z = Math.sin(time * 1.7 + s.phase) * 0.065;
      }
    });
    petalSparks.forEach((p) => {
      if (p.life > 0) {
        p.life -= dt;
        p.velocity.y -= dt * 4.0;
        p.m.position.addScaledVector(p.velocity, dt);
        p.m.scale.setScalar(Math.max(0.01, p.life));
        p.m.visible = p.life > 0;
      }
    });

    // Smooth 4-mode Sky & Aurora Interpolation
    const preset = SKY_PRESETS[currentMood];
    skyCurrent.hemiSky.lerp(tmpColor.setRGB(...preset.hemiSky), skyLerp);
    skyCurrent.hemiGround.lerp(tmpColor.setRGB(...preset.hemiGround), skyLerp);
    skyCurrent.hemiInt += (preset.hemiInt - skyCurrent.hemiInt) * skyLerp;
    skyCurrent.sunColor.lerp(tmpColor.setRGB(...preset.sunColor), skyLerp);
    skyCurrent.sunInt += (preset.sunInt - skyCurrent.sunInt) * skyLerp;
    skyCurrent.sunPos.lerp(tmpVec.set(...preset.sunPos), skyLerp);
    skyCurrent.rimInt += (preset.rimInt - skyCurrent.rimInt) * skyLerp;
    skyCurrent.bounceInt += (preset.bounceInt - skyCurrent.bounceInt) * skyLerp;
    skyCurrent.night += (preset.nightFactor - skyCurrent.night) * skyLerp;
    skyCurrent.aurora += (preset.auroraFactor - skyCurrent.aurora) * skyLerp;

    hemisphere.color.copy(skyCurrent.hemiSky);
    hemisphere.groundColor.copy(skyCurrent.hemiGround);
    hemisphere.intensity = skyCurrent.hemiInt;
    sun.color.copy(skyCurrent.sunColor);
    sun.intensity = skyCurrent.sunInt;
    sun.position.copy(skyCurrent.sunPos);
    rim.intensity = skyCurrent.rimInt;
    warmBounce.intensity = skyCurrent.bounceInt;

    auroraUniforms.uTime.value = time;
    auroraUniforms.uOpacity.value = skyCurrent.aurora;
    auroraGroup.visible = skyCurrent.aurora > 0.01;
    auroraGroup.rotation.y = effYaw + Math.PI;
    windMat.opacity = 0.14 + skyCurrent.aurora * 0.16;

    windows.forEach((w) => {
      (w.material as T.MeshStandardMaterial).emissiveIntensity =
        0.18 + skyCurrent.night * 2.15;
    });
    lanternHalos.forEach((lh) => {
      if (lh.sprite !== burnerGlow) {
        lh.sprite.material.opacity = 0.06 + skyCurrent.night * lh.maxOpacity;
      }
    });
    starMat.opacity = Math.max(0, (skyCurrent.night - 0.25) * 1.2);

    if (celebration > 0 && !stopped) {
      celebration -= dt;
      confetti.forEach(({ m, velocity: v }) => {
        m.visible = celebration > 0;
        v.y -= dt * 1.8;
        m.position.addScaledVector(v, dt);
        m.rotation.x += dt * 2.2;
        m.rotation.z += dt * 1.2;
      });
    }

    if (bloomLife > 0) {
      bloomLife -= dt;
      projection.copy(bloomPoint).project(camera);
      bloomMarker.style.transform = `translate3d(${((projection.x * 0.5 + 0.5) * hostW).toFixed(1)}px,${((-projection.y * 0.5 + 0.5) * hostH).toFixed(1)}px,0) translate(-50%,-100%)`;
    }
    bloomMarker.hidden = bloomLife <= 0;

    renderer.render(scene, camera);

    // Projected paper labels (zero layout thrashing!)
    for (let i = 0; i < places.length; i++) {
      const p = places[i];
      const pg = placeGroups[i];
      projection
        .set(p.x, pg.position.y + [5.0, 3.6, 4.15, 3.1, 4.15, 3.45, 3.65][i], p.z)
        .project(camera);
      const label = labels[i];
      const half = labelHalfW[i];
      const marginX = mobile ? hostW * 0.06 + half + 4 : half + 10;
      const marginYTop = mobile ? 24 : 34;
      const marginYBottom = mobile ? 18 : 18;
      const lx = T.MathUtils.clamp(
        (projection.x * 0.5 + 0.5) * hostW,
        marginX,
        Math.max(marginX, hostW - marginX),
      );
      const ly = T.MathUtils.clamp(
        (-projection.y * 0.5 + 0.5) * hostH,
        marginYTop,
        Math.max(marginYTop, hostH - marginYBottom),
      );
      const vis =
        inside < 0 &&
        projection.z < 1 &&
        Math.abs(projection.x) < 0.99 &&
        Math.abs(projection.y) < 0.98
          ? "visible"
          : "hidden";
      const prev = prevLabelPos[i];
      if (vis !== prev.vis) {
        label.style.visibility = vis;
        prev.vis = vis;
      }
      if (
        vis === "visible" &&
        (Math.abs(lx - prev.x) > 0.2 || Math.abs(ly - prev.y) > 0.2)
      ) {
        label.style.transform = `translate3d(${lx.toFixed(1)}px,${ly.toFixed(1)}px,0) translate(-50%,-100%)`;
        prev.x = lx;
        prev.y = ly;
      }
    }
  }
  raf = requestAnimationFrame(animate);

  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    contextLost = true;
    host.classList.add("lost");
    host.dataset.error =
      "The 3D observatory is taking a breather. Every project, metric and note remains open in the Field Guide.";
  });

  function leaveIslandState() {
    inside = -1;
    host.dataset.destination = "map";
  }

  return {
    visit(index: number) {
      const p = places[index];
      haloMat.color.set(p.color);
      halo.position.set(p.x, p.y + 0.2, p.z);
      halo.visible = true;
      if (!reduced.matches) {
        letterTime = 0;
        letterDestination.set(p.x, p.y + 2.1, p.z);
      }
      inside = index;
      riding = false;
      piloting = false;
      airshipVel.set(0, 0, 0);
      options.rideEnd();
      host.dataset.destination = String(index);
      // Keep the entire living archipelago visible while zooming heroically onto the chosen island!
      focusTarget.set(p.x, p.y + (mobile ? 0.55 : 0.72), p.z);
      targetYaw = p.cameraYaw;
      targetPitch = 0.54;
      velocityYaw = 0;
      zoomTarget = mobile ? 2.75 : 2.55;
    },
    home() {
      leaveIslandState();
      halo.visible = false;
      focusTarget.set(0, 1.45, 0);
      targetYaw = 0.14;
      targetPitch = 0.7;
      zoomTarget = 1.03;
      velocityYaw = 0;
      riding = false;
      piloting = false;
      airshipVel.set(0, 0, 0);
      options.rideEnd();
    },
    highlight(index: number) {
      externalHoverPlace = index;
    },
    triggerContraption,
    ride: startRide,
    pilot: engageManualPilot,
    boost: boostAirship,
    dropSeed: dropAirshipSeed,
    isRiding: () => riding || piloting,
    setMood(mood: SkyMood) {
      currentMood = mood;
    },
    getMood: () => currentMood,
    night(value: boolean) {
      currentMood = value ? "evening" : "day";
    },
    summonMeteors: () => launchMeteorShower(7),
    run(value: boolean) {
      stopped = !value;
      if (!value && (riding || piloting)) {
        riding = false;
        piloting = false;
        options.rideEnd();
      }
    },
    pause(value: boolean) {
      reading = value;
    },
    plant() {
      riding = false;
      piloting = false;
      options.rideEnd();
      const p = inside >= 0 ? places[inside] : { x: 0, y: 0.4, z: 0 };
      const a = yaw + 0.65 + (random() - 0.5) * 0.85;
      const r = inside >= 0 ? 1.72 : 3.1;
      plant(
        new T.Vector3(p.x + Math.sin(a) * r, p.y + 0.22, p.z + Math.cos(a) * r),
      );
    },
    celebrate() {
      if (reduced.matches) return;
      whaleTime = 0;
      celebration = 5.5;
      launchMeteorShower(6);
      confetti.forEach(({ m, velocity: v }) => {
        m.position.set(0, 7.5, 0);
        m.visible = true;
        v.set(
          (random() - 0.5) * 9,
          2.4 + random() * 4.5,
          (random() - 0.5) * 9,
        );
      });
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      const geometries = new Set<T.BufferGeometry>(),
        materials = new Set<T.Material>();
      scene.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.Points || o instanceof T.Sprite) {
          if ("geometry" in o && o.geometry) geometries.add(o.geometry);
          const mat = o.material;
          (Array.isArray(mat) ? mat : [mat]).forEach((m) => materials.add(m));
        }
      });
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      paperBump.dispose();
      glowTex.dispose();
      auroraMat.dispose();
      bloomMarker.remove();
      renderer.dispose();
      sourceGeometries.forEach((g) => g.dispose());
    },
  };
}

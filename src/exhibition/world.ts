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

/** Procedural warm paper/stone bump texture so surfaces feel handcrafted. */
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

/** Soft radial glow texture — powers GPU-friendly lantern halos & organic ground light pools. */
function createGlowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(255, 244, 208, 1)");
    grad.addColorStop(0.32, "rgba(255, 206, 122, 0.56)");
    grad.addColorStop(0.68, "rgba(255, 168, 86, 0.16)");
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
    sunPos: [-22, 32, 18],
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
    sunPos: [-28, 15, 20],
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
    sunPos: [18, 28, -16],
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
    sunPos: [14, 30, -20],
    rimInt: 1.55,
    bounceInt: 0.45,
    nightFactor: 1,
    auroraFactor: 1,
  },
};

/**
 * Elsewhere: Spread-Out Multi-Biome Living Sky World.
 * Eight bespoke geological landforms (river valley, basalt sea-cliffs, stepped
 * autumn sandstone terraces, sunken sakura coral lagoon, tropical waterfall
 * conservatory terraces, stratified red-rock canyon mesa, granite birch pass,
 * and snow-crowned crystal peak), unique biome flora & animated wildlife,
 * six distinct non-radial bridge styles, and a winding multi-style Sky-Railway.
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
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.25 : 1.5));
  renderer.shadowMap.enabled = !mobile;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.09;
  host.append(renderer.domElement);
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");

  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-28, 28, 20, -20, 0.1, 220);

  // Three-light directional rig covering the wide spread-out world cleanly
  const hemisphere = new T.HemisphereLight(0xfff7e2, 0x5d8d8b, 2.8);
  scene.add(hemisphere);

  const sun = new T.DirectionalLight(0xffebc2, 4.35);
  sun.position.set(-22, 32, 18);
  sun.castShadow = !mobile;
  if (!mobile) {
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, {
      left: -33,
      right: 33,
      top: 30,
      bottom: -30,
      far: 98,
    });
    sun.shadow.normalBias = 0.055;
    sun.shadow.bias = -0.00018;
  }
  scene.add(sun);

  const rim = new T.DirectionalLight(0xcfe9ff, 1.65);
  rim.position.set(18, 12, -22);
  scene.add(rim);

  const warmBounce = new T.DirectionalLight(0xffd2a6, 0.78);
  warmBounce.position.set(6, -14, 16);
  scene.add(warmBounce);

  const world = new T.Group();
  scene.add(world);

  const paperBump = createPaperBumpTexture();
  const glowTex = createGlowTexture();
  const mats = new Map<string, T.MeshStandardMaterial>();
  const matteMats: T.MeshStandardMaterial[] = [];
  function material(
    color: string,
    finish: "matte" | "brass" | "water" | "crystal" = "matte",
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
            opacity: 0.84,
          }),
        );
      } else if (finish === "crystal") {
        mats.set(
          key,
          new T.MeshStandardMaterial({
            color,
            emissive: color,
            emissiveIntensity: 0.28,
            roughness: 0.18,
            metalness: 0.15,
            transparent: true,
            opacity: 0.88,
          }),
        );
      } else {
        const m = new T.MeshStandardMaterial({
          color,
          roughness: 0.84,
          ...(mobile ? {} : { bumpMap: paperBump, bumpScale: 0.013 }),
        });
        matteMats.push(m);
        mats.set(key, m);
      }
    }
    return mats.get(key)!;
  }

  const C = {
    cream: "#fff2cf",
    coral: "#dc573e",
    red: "#b83d34",
    vermilion: "#c94138",
    teal: "#2b7869",
    mint: "#7eb899",
    grass: "#8ab57c",
    willow: "#78b066",
    sand: "#eed6a7",
    ochre: "#d8a86e",
    sandstone: "#c68d58",
    rock: "#b07c5e",
    canyonRed: "#c75b3b",
    canyonBand: "#e29a63",
    canyonDark: "#8f3f2d",
    basalt: "#36454f",
    basaltMid: "#4b5d69",
    basaltLight: "#647782",
    granite: "#6f7880",
    graniteDark: "#505860",
    graniteLight: "#969fa6",
    snow: "#f5f9ff",
    ice: "#cbeaf6",
    coralSand: "#f4ded0",
    coralRock: "#cf8f8c",
    sakura: "#f6a5c0",
    sakuraLight: "#ffd4e3",
    plumBark: "#523743",
    ginkgo: "#f2b632",
    maple: "#d85038",
    birch: "#f2efe6",
    larch: "#dba038",
    heather: "#8e6c9e",
    spruce: "#264d46",
    alpineFir: "#284952",
    bamboo: "#64a964",
    cactus: "#467f52",
    wheat: "#f0c24b",
    pink: "#e0ab89",
    ink: "#29464b",
    gold: "#f0b449",
    brass: "#e3a63b",
    blue: "#52b8cc",
    lagoon: "#3ec4d4",
    white: "#fff9e8",
    lilac: "#9f80b0",
    leaf: "#4a8e6c",
  };

  const sphere = new T.SphereGeometry(1, 14, 10);
  const cube = new RoundedBoxGeometry(1, 1, 1, 2, 0.08);
  const cone = new T.ConeGeometry(1, 1, 12);
  const cylinder = new T.CylinderGeometry(1, 1, 1, 24);
  const hexGeo = new T.CylinderGeometry(1, 0.94, 1, 6);
  const octGeo = new T.CylinderGeometry(1, 0.88, 1, 8);
  const crystalGeo = new T.CylinderGeometry(0.18, 1, 1, 6);
  const hitSphereGeo = new T.SphereGeometry(1, 8, 6);
  const hitInvisibleMat = new T.MeshBasicMaterial({ visible: false });

  const sourceGeometries = new Set<T.BufferGeometry>([
    sphere,
    cube,
    cone,
    cylinder,
    hexGeo,
    octGeo,
    crystalGeo,
    hitSphereGeo,
  ]);

  /** Set of objects excluded from static geometry batching because they animate or raycast. */
  const dynamic = new Set<T.Object3D>();
  function markDynamic<O extends T.Object3D>(obj: O): O {
    dynamic.add(obj);
    return obj;
  }

  function disableShadows(obj: T.Object3D) {
    obj.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.castShadow = false;
        o.receiveShadow = false;
      }
    });
  }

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
    finish: "matte" | "brass" | "water" | "crystal" = "matte",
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
    finish: "matte" | "brass" | "water" | "crystal" = "matte",
  ) => mesh(cube, c, p, x, y, z, w, h, d, finish);

  const ball = (
    p: T.Object3D,
    c: string,
    x: number,
    y: number,
    z: number,
    r: number,
    sy = r,
    finish: "matte" | "brass" | "water" | "crystal" = "matte",
  ) => mesh(sphere, c, p, x, y, z, r, sy, r, finish);

  const cyl = (
    p: T.Object3D,
    c: string,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    finish: "matte" | "brass" | "water" | "crystal" = "matte",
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
    xOffset = 0,
    zOffset = 0,
  ) {
    const proxy = new T.Mesh(hitSphereGeo, hitInvisibleMat);
    proxy.position.set(xOffset, yOffset, zOffset);
    proxy.scale.setScalar(radius);
    Object.assign(proxy.userData, data);
    parent.add(proxy);
    hitProxies.push(proxy);
    dynamic.add(proxy);
    return proxy;
  }

  /** Register any ground/turf/sand mesh so visitors can click it to plant flowers. */
  const gardens: T.Object3D[] = [];
  function addSoil<M extends T.Object3D>(m: M): M {
    m.userData.soil = true;
    gardens.push(m);
    dynamic.add(m);
    return m;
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
    dynamic.add(sp);
    return sp;
  }

  let seed = 47;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const marqueeBulbs: T.Mesh[] = [];
  const floaters: {
    obj: T.Object3D;
    baseY: number;
    amp: number;
    speed: number;
    phase: number;
  }[] = [];

  // Shared emissive materials so static glowing windows batch per root cleanly
  const glowWindowMat = new T.MeshStandardMaterial({
    color: C.gold,
    emissive: "#ffac38",
    emissiveIntensity: 0.18,
    roughness: 0.42,
  });
  const beaconGlowMat = new T.MeshStandardMaterial({
    color: "#ffe184",
    emissive: "#ffb338",
    emissiveIntensity: 0.36,
    roughness: 0.28,
  });

  function glowWindow(
    p: T.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d = 0.08,
  ) {
    const m = box(p, C.gold, x, y, z, w, h, d);
    m.material = glowWindowMat;
    return m;
  }

  // =========================================================================
  // BIOME-SPECIFIC FLORA BUILDERS (Distinct trees & plants per island!)
  // =========================================================================
  /** 1. Weeping Willow (Central River Valley) */
  function willowTree(p: T.Object3D, x: number, y: number, z: number, s = 1) {
    const t = group(p, x, y, z);
    t.scale.setScalar(s);
    const trunk = cyl(t, "#725542", 0, 0.72, 0, 0.14, 1.45);
    trunk.rotation.z = 0.08;
    ball(t, C.willow, 0, 1.55, 0, 0.72, 0.52);
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7;
      cyl(
        t,
        i % 2 ? C.willow : "#93c476",
        Math.cos(a) * 0.48,
        1.05,
        Math.sin(a) * 0.48,
        0.13,
        0.95,
      );
    }
    return t;
  }

  /** 2. Wind-Sculpted Dark Coastal Spruce (Watchtower Sea-Cliffs) */
  function coastalPine(
    p: T.Object3D,
    x: number,
    y: number,
    z: number,
    s = 1,
    lean = 0.09,
  ) {
    const t = group(p, x, y, z);
    t.scale.setScalar(s);
    t.rotation.z = lean;
    cyl(t, "#4d392e", 0, 0.45, 0, 0.09, 0.9);
    mesh(cone, C.spruce, t, 0, 0.95, 0, 0.62, 0.92, 0.62);
    mesh(cone, "#2f5f55", t, 0.03, 1.48, 0, 0.48, 0.82, 0.48);
    mesh(cone, "#3b7064", t, 0.06, 1.94, 0, 0.32, 0.68, 0.32);
    return t;
  }

  /** 3. Autumn Ginkgo & Crimson Maple (Paper Library Sandstone Terraces) */
  function autumnTree(
    p: T.Object3D,
    x: number,
    y: number,
    z: number,
    s = 1,
    crimson = false,
  ) {
    const t = group(p, x, y, z);
    t.scale.setScalar(s);
    cyl(t, "#5c4033", 0, 0.65, 0, 0.11, 1.3);
    const c1 = crimson ? C.maple : C.ginkgo;
    const c2 = crimson ? "#ef7a44" : "#ffd05b";
    ball(t, c1, 0, 1.42, 0, 0.62, 0.46);
    ball(t, c2, 0.32, 1.68, 0.12, 0.44, 0.36);
    ball(t, c1, -0.28, 1.56, -0.14, 0.42, 0.34);
    return t;
  }

  /** 4. Gnarled Pink Blossoming Sakura (Dream Studio Lagoon Atoll) */
  function sakuraTree(p: T.Object3D, x: number, y: number, z: number, s = 1) {
    const t = group(p, x, y, z);
    t.scale.setScalar(s);
    const tr = cyl(t, C.plumBark, 0, 0.55, 0, 0.12, 1.15);
    tr.rotation.z = -0.18;
    const b2 = cyl(t, C.plumBark, 0.28, 1.05, 0.08, 0.07, 0.65);
    b2.rotation.z = -0.55;
    ball(t, C.sakura, -0.05, 1.32, 0, 0.65, 0.36);
    ball(t, C.sakuraLight, 0.46, 1.38, 0.14, 0.52, 0.3);
    ball(t, C.sakura, 0.18, 1.58, -0.18, 0.44, 0.28);
    return t;
  }

  /** 5. Segmented Tropical Bamboo & Palm Cluster (Forecast Garden) */
  function bambooGrove(p: T.Object3D, x: number, y: number, z: number, s = 1) {
    const g = group(p, x, y, z);
    g.scale.setScalar(s);
    for (let i = 0; i < 4; i++) {
      const bx = (i - 1.5) * 0.16;
      const bz = (i % 2 ? 1 : -1) * 0.1;
      const h = 1.65 + (i % 3) * 0.38;
      const stalk = cyl(g, C.bamboo, bx, h / 2, bz, 0.048, h);
      stalk.rotation.z = (i - 1.5) * 0.045;
      for (let n = 1; n <= 3; n++) {
        cyl(g, "#447e49", bx, (h * n) / 4, bz, 0.058, 0.03);
      }
      ball(g, "#77be70", bx + (i - 1.5) * 0.08, h + 0.06, bz, 0.28, 0.12);
    }
    return g;
  }

  function palmTree(p: T.Object3D, x: number, y: number, z: number, s = 1) {
    const t = group(p, x, y, z);
    t.scale.setScalar(s);
    for (let k = 0; k < 4; k++) {
      const seg = cyl(
        t,
        k % 2 ? "#9c714f" : "#865d3f",
        k * 0.07,
        0.28 + k * 0.42,
        0,
        0.11 - k * 0.012,
        0.46,
      );
      seg.rotation.z = -0.12;
    }
    const crown = group(t, 0.28, 1.92, 0);
    for (let f = 0; f < 6; f++) {
      const frond = group(crown);
      frond.rotation.y = (f * Math.PI * 2) / 6 + 0.2;
      const leaf = box(frond, "#2f8862", 0.44, -0.06, 0, 0.88, 0.04, 0.24);
      leaf.rotation.z = -0.34;
    }
    return t;
  }

  /** 6. Desert Saguaro Cactus & Agave (Number Mill Canyon Mesa) */
  function saguaroCactus(
    p: T.Object3D,
    x: number,
    y: number,
    z: number,
    s = 1,
  ) {
    const c = group(p, x, y, z);
    c.scale.setScalar(s);
    cyl(c, C.cactus, 0, 0.78, 0, 0.13, 1.56);
    ball(c, C.cactus, 0, 1.56, 0, 0.13, 0.13);
    // Left arm
    box(c, C.cactus, -0.2, 0.86, 0, 0.28, 0.14, 0.14);
    cyl(c, C.cactus, -0.32, 1.12, 0, 0.1, 0.56);
    ball(c, C.cactus, -0.32, 1.4, 0, 0.1, 0.1);
    // Right arm
    box(c, C.cactus, 0.19, 1.04, 0, 0.26, 0.13, 0.13);
    cyl(c, C.cactus, 0.3, 1.26, 0, 0.095, 0.46);
    ball(c, C.coral, 0, 1.68, 0, 0.065, 0.05);
    return c;
  }

  /** 7. White Silver-Birch & Golden Larch (Journey Station Highland Pass) */
  function birchTree(
    p: T.Object3D,
    x: number,
    y: number,
    z: number,
    s = 1,
    larch = false,
  ) {
    const t = group(p, x, y, z);
    t.scale.setScalar(s);
    if (larch) {
      cyl(t, "#594335", 0, 0.55, 0, 0.085, 1.1);
      mesh(cone, C.larch, t, 0, 1.15, 0, 0.52, 0.95, 0.52);
      mesh(cone, "#efb648", t, 0, 1.68, 0, 0.36, 0.78, 0.36);
    } else {
      cyl(t, C.birch, 0, 0.78, 0, 0.075, 1.56);
      for (const ny of [0.42, 0.85, 1.18]) {
        cyl(t, C.ink, 0, ny, 0, 0.08, 0.045);
      }
      ball(t, "#abc758", 0, 1.62, 0, 0.48, 0.62);
      ball(t, "#c6da6b", 0.22, 1.92, 0.08, 0.34, 0.44);
    }
    return t;
  }

  /** 8. Snow-Frosted Alpine Fir & Glowing Quartz Crystal (Medal Observatory) */
  function snowFir(p: T.Object3D, x: number, y: number, z: number, s = 1) {
    const t = group(p, x, y, z);
    t.scale.setScalar(s);
    cyl(t, "#46372f", 0, 0.4, 0, 0.09, 0.8);
    mesh(cone, C.alpineFir, t, 0, 0.92, 0, 0.6, 0.88, 0.6);
    mesh(cone, C.snow, t, 0, 1.06, 0, 0.56, 0.55, 0.56);
    mesh(cone, C.alpineFir, t, 0, 1.46, 0, 0.44, 0.78, 0.44);
    mesh(cone, C.snow, t, 0, 1.62, 0, 0.39, 0.48, 0.39);
    return t;
  }

  function crystalCluster(
    p: T.Object3D,
    x: number,
    y: number,
    z: number,
    s = 1,
    violet = false,
  ) {
    const c = group(p, x, y, z);
    c.scale.setScalar(s);
    const col = violet ? "#a774ff" : "#5ce1e6";
    const m1 = mesh(crystalGeo, col, c, 0, 0.52, 0, 0.24, 1.08, 0.24, "crystal");
    m1.rotation.z = 0.14;
    const m2 = mesh(
      crystalGeo,
      violet ? "#6fe3f2" : "#b282ff",
      c,
      0.2,
      0.34,
      0.1,
      0.17,
      0.72,
      0.17,
      "crystal",
    );
    m2.rotation.z = -0.36;
    m2.rotation.x = 0.2;
    const m3 = mesh(
      crystalGeo,
      col,
      c,
      -0.18,
      0.28,
      -0.08,
      0.15,
      0.58,
      0.15,
      "crystal",
    );
    m3.rotation.z = 0.42;
    return c;
  }

  // =========================================================================
  // ATMOSPHERIC AURORA CURTAINS & ORGANIC DRIFTING WIND STREAMS (NO CIRCLES!)
  // =========================================================================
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
        float wave = sin(uv.x * 16.0 + uTime * 0.8) * 1.6 + cos(uv.x * 29.0 - uTime * 0.55) * 0.85;
        p.z += wave;
        p.y += sin(uv.x * 11.0 + uTime * 0.6) * 0.7;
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
  const auroraGroup = group(world, 0, 8.2, -18);
  for (let a = 0; a < 2; a++) {
    const plane = new T.PlaneGeometry(54, 12.5, 64, 8);
    sourceGeometries.add(plane);
    const am = new T.Mesh(plane, auroraMat);
    am.position.set(a * 4 - 2, a * 1.8, -a * 4.5);
    am.rotation.y = a ? -0.14 : 0.12;
    auroraGroup.add(am);
  }

  // Organic S-curve silk wind streams drifting across the sky-archipelago
  const windRibbons: { mesh: T.Mesh; baseX: number; phase: number }[] = [];
  const windMat = new T.MeshBasicMaterial({
    color: C.white,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  });
  for (let w = 0; w < 5; w++) {
    const startX = -20 + w * 9.5;
    const startZ = -11 + (w % 3) * 9.5;
    const yLvl = 3.2 + (w % 3) * 2.1;
    const pts = Array.from({ length: 14 }, (_, k) => {
      const u = k / 13;
      return new T.Vector3(
        startX + u * 11.5,
        yLvl + Math.sin(u * Math.PI * 2 + w) * 0.55,
        startZ + Math.sin(u * Math.PI * 1.6 + w * 1.3) * 2.6,
      );
    });
    const rg = new T.TubeGeometry(
      new T.CatmullRomCurve3(pts),
      24,
      0.032,
      5,
      false,
    );
    sourceGeometries.add(rg);
    const rm = new T.Mesh(rg, windMat);
    world.add(rm);
    windRibbons.push({ mesh: rm, baseX: 0, phase: w * 1.4 });
  }

  // =========================================================================
  // CENTRAL RIVER VALLEY (`home` at -2.2, 0.35, 0.6) — LUSH PASTORAL MEADOW
  // =========================================================================
  const homePos = new T.Vector3(-2.2, 0.35, 0.6);
  const home = group(world, homePos.x, homePos.y, homePos.z);

  // Multi-lobed irregular valley terrain (NO circular cylinders!)
  {
    // West meadow lobe (Post Office & Airship Mooring Knoll)
    mesh(octGeo, C.sand, home, -1.35, -0.34, -0.1, 3.25, 0.68, 2.75).rotation.y =
      0.35;
    mesh(
      hexGeo,
      C.rock,
      home,
      -1.4,
      -1.35,
      -0.1,
      2.65,
      1.6,
      2.2,
    ).rotation.y = 0.5;
    mesh(cone, "#9b6d55", home, -1.2, -2.65, 0.1, 1.5, 1.7, 1.3).rotation.x =
      Math.PI;
    const westTurf = addSoil(
      mesh(octGeo, C.grass, home, -1.35, 0.02, -0.1, 3.12, 0.22, 2.62),
    );
    westTurf.rotation.y = 0.35;

    // East riverbank meadow lobe (across the turquoise brook)
    mesh(octGeo, C.sand, home, 2.35, -0.38, 0.65, 2.45, 0.66, 2.25).rotation.y =
      -0.42;
    mesh(hexGeo, C.rock, home, 2.3, -1.28, 0.6, 1.92, 1.45, 1.75).rotation.y =
      -0.3;
    mesh(cone, C.pink, home, 2.2, -2.4, 0.55, 1.1, 1.4, 1.0).rotation.x =
      Math.PI;
    const eastTurf = addSoil(
      mesh(octGeo, "#94bd84", home, 2.35, -0.02, 0.65, 2.34, 0.2, 2.14),
    );
    eastTurf.rotation.y = -0.42;

    // North railway depot shelf lobe
    box(home, C.graniteLight, 0.1, 0.08, -2.55, 5.2, 0.42, 1.45);
    box(home, C.rock, 0.1, -0.65, -2.45, 4.4, 1.15, 1.2);

    // Winding turquoise brook cutting between West & East meadow lobes
    const riverPts = [
      new T.Vector3(0.55, 0.08, -1.85),
      new T.Vector3(0.72, 0.07, -0.55),
      new T.Vector3(0.45, 0.06, 0.75),
      new T.Vector3(0.68, 0.05, 2.05),
    ];
    for (let r = 0; r < 10; r++) {
      const u = r / 9;
      const z = -1.8 + u * 3.85;
      const x = 0.58 + Math.sin(u * Math.PI * 1.8) * 0.22;
      box(home, C.lagoon, x, 0.07, z, 0.88, 0.08, 0.52, "water");
      if (r % 2 === 0) {
        ball(home, C.sand, x - 0.52, 0.1, z, 0.16, 0.09);
        ball(home, C.sand, x + 0.52, 0.1, z + 0.12, 0.15, 0.08);
      }
    }
    void riverPts;

    // Humped cobblestone footbridge spanning the valley brook
    for (let b = 0; b <= 6; b++) {
      const u = b / 6;
      const bx = -0.15 + u * 1.5;
      const arch = Math.sin(u * Math.PI) * 0.26;
      box(home, C.cream, bx, 0.18 + arch, 0.42, 0.28, 0.09, 0.78);
      if (b === 0 || b === 3 || b === 6) {
        for (const rz of [0.04, 0.8]) {
          box(home, C.rock, bx, 0.36 + arch, rz, 0.1, 0.28, 0.08);
        }
      }
    }

    // Western timber airship mooring jetty jutting over the sky
    box(home, "#8c6244", -3.95, 0.16, -0.85, 1.65, 0.12, 0.92);
    for (const pz of [-1.22, -0.48]) {
      cyl(home, "#6e4b33", -4.55, 0.45, pz, 0.06, 0.75);
    }
    cyl(home, C.brass, -4.6, 0.88, -0.85, 0.08, 0.18, "brass");
  }

  // Valley Post Office Cottage, Brass Weathervane & Porch
  const post = group(home, -1.65, 0.14, -0.35);
  post.rotation.y = 0.16;
  box(post, C.cream, 0, 0.8, 0, 2.18, 1.58, 1.72);
  const roof = mesh(
    new T.CylinderGeometry(0, 1.78, 1.04, 4),
    C.coral,
    post,
    0,
    1.95,
  );
  roof.rotation.y = Math.PI / 4;
  box(post, C.rock, -0.72, 1.94, -0.42, 0.34, 0.82, 0.34);
  box(post, C.cream, -0.72, 2.38, -0.42, 0.42, 0.08, 0.42);
  const weathervane = markDynamic(group(post, 0, 2.52, 0));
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

  box(post, C.coral, 0, 0.38, 0.89, 0.46, 0.74, 0.08);
  glowWindow(post, -0.66, 0.94, 0.89, 0.4, 0.5);
  glowWindow(post, 0.66, 0.94, 0.89, 0.4, 0.5);
  box(post, C.teal, 0, 1.32, 1.16, 2.38, 0.12, 0.78);
  for (const x of [-1.02, 1.02]) cyl(post, C.cream, x, 0.68, 1.42, 0.052, 1.36);
  box(post, C.sand, 0, 0, 1.42, 2.38, 0.12, 1.22);
  addLanternHalo(post, 0, 1.2, 1.28, 2.5, "#ffba5a", 0.85);

  // Post Office clock
  const clock = cyl(post, C.cream, 0, 1.92, 0.88, 0.24, 0.05);
  clock.rotation.x = Math.PI / 2;
  const clockMinute = markDynamic(group(post, 0, 1.92, 0.92));
  box(clockMinute, C.ink, 0, 0.055, 0, 0.025, 0.12, 0.02);
  const clockHour = markDynamic(group(post, 0, 1.92, 0.93));
  box(clockHour, C.coral, 0.045, 0, 0, 0.09, 0.025, 0.02);

  // Interactive Mailbox with animated postal flag
  const mailbox = markDynamic(group(home, -0.55, 0.14, 1.48));
  cyl(mailbox, C.ink, 0, 0.4, 0, 0.06, 0.8);
  box(mailbox, C.coral, 0, 0.9, 0, 0.55, 0.45, 0.38);
  box(mailbox, C.ink, 0, 0.96, 0.2, 0.34, 0.035, 0.02);
  const mailFlag = markDynamic(group(mailbox, 0.3, 0.92, 0));
  box(mailFlag, C.gold, 0, 0.15, 0, 0.04, 0.3, 0.04, "brass");
  box(mailFlag, C.cream, 0.09, 0.25, 0, 0.16, 0.1, 0.03);
  mailFlag.rotation.x = 0.6;
  addHitProxy(mailbox, 0.75, 0.75, { action: "mail" });
  let mailBounce = 0;

  // Pip, the postmaster
  const pip = markDynamic(group(home, -1.65, 0.22, 1.72));
  ball(pip, C.gold, 0, 0.25, 0, 0.21, 0.27);
  ball(pip, C.cream, 0, 0.52, 0.06, 0.19);
  for (const x of [-0.09, 0.09]) {
    ball(pip, C.cream, x, 0.77, 0.03, 0.068, 0.21);
    ball(pip, C.ink, x, 0.54, 0.22, 0.024);
  }
  box(pip, C.coral, 0, 0.37, 0.04, 0.35, 0.06, 0.37);
  addHitProxy(pip, 0.72, 0.45, { action: "pip" });
  let pipHop = 0;

  // Central Valley Flora: Weeping Willows, Cattail Reeds & Meadow Wildflowers
  willowTree(home, 2.75, 0.08, -0.45, 1.18);
  willowTree(home, -3.25, 0.12, 1.15, 0.96);
  for (let r = 0; r < 7; r++) {
    const rx = 1.15 + (r % 2) * 0.18;
    const rz = -1.1 + r * 0.42;
    cyl(home, "#5c8c58", rx, 0.28, rz, 0.018, 0.46);
    cyl(home, "#6d442d", rx, 0.46, rz, 0.04, 0.14);
  }
  for (let wf = 0; wf < 14; wf++) {
    const side = wf % 2 === 0 ? -2.6 - random() * 0.9 : 1.7 + random() * 1.4;
    const wz = -1.2 + random() * 2.8;
    ball(
      home,
      wf % 3 === 0 ? C.gold : wf % 3 === 1 ? C.coral : C.white,
      side,
      0.2,
      wz,
      0.085,
      0.055,
    );
  }

  // Central Valley Fauna: 2 White River Ducks paddling in the brook + Paper Boat!
  const riverDucks: { group: T.Group; phase: number }[] = [];
  for (let d = 0; d < 2; d++) {
    const dk = markDynamic(group(home, 0.58, 0.15, -0.8 + d * 1.6));
    ball(dk, C.white, 0, 0.06, 0, 0.14, 0.09).scale.z *= 1.35;
    ball(dk, C.white, 0, 0.16, 0.12, 0.085, 0.085);
    box(dk, C.gold, 0, 0.15, 0.21, 0.06, 0.03, 0.08);
    riverDucks.push({ group: dk, phase: d * Math.PI });
  }
  const paperBoat = markDynamic(group(home, 0.55, 0.15, 1.35));
  box(paperBoat, C.white, 0, 0.03, 0, 0.24, 0.06, 0.12);
  mesh(cone, C.cream, paperBoat, 0, 0.13, 0, 0.085, 0.16, 0.04);

  // Valley Chimney Smoke & Bunting
  const chimneySmoke = Array.from({ length: 5 }, () => {
    const m = markDynamic(ball(home, C.white, -2.35, 2.6, -0.75, 0.15));
    m.castShadow = false;
    return m;
  });
  const buntingFlags: T.Mesh[] = [];
  for (const x of [-3.3, 1.85]) cyl(home, C.cream, x, 1.35, 1.85, 0.036, 2.5);
  const cordPts = Array.from(
    { length: 20 },
    (_, i) =>
      new T.Vector3(
        -3.3 + (i * 5.15) / 19,
        2.5 - Math.sin((i / 19) * Math.PI) * 0.55,
        1.85,
      ),
  );
  mesh(
    new T.TubeGeometry(new T.CatmullRomCurve3(cordPts), 20, 0.014, 4, false),
    C.ink,
    home,
  );
  for (let i = 0; i < 11; i++) {
    const flag = markDynamic(
      mesh(
        cone,
        [C.coral, C.cream, C.gold, C.blue][i % 4],
        home,
        -3.1 + i * 0.47,
        2.3 - Math.sin((i / 10) * Math.PI) * 0.55,
        1.85,
        0.15,
        0.28,
        0.035,
      ),
    );
    flag.rotation.z = Math.PI;
    buntingFlags.push(flag);
  }

  // =========================================================================
  // PILOTABLE SKY-CRUISER AIRSHIP (Moored off Western Valley Jetty!)
  // =========================================================================
  const balloonDockPos = new T.Vector3(
    homePos.x - 4.5,
    7.8,
    homePos.z - 0.85,
  );
  const balloon = group(world, balloonDockPos.x, balloonDockPos.y, balloonDockPos.z);
  const balloonDock = balloonDockPos.clone();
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

  const burnerFlame = markDynamic(ball(balloon, "#ffbc47", 0, -2.44, 0, 0.24, 0.36));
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

  box(balloon, C.rock, 0, -3.36, 0, 1.04, 0.66, 0.84);
  box(balloon, C.sand, 0, -3.04, 0, 1.14, 0.095, 0.92);
  for (const x of [-0.45, 0.45])
    for (const z of [-0.33, 0.33])
      cyl(balloon, C.ink, x, -2.65, z, 0.018, 0.9);
  for (const sx of [-0.56, 0.56])
    ball(balloon, C.gold, sx, -3.32, 0.22, 0.12, 0.16);
  const airshipProp = markDynamic(group(balloon, 0, -3.35, -0.52));
  cyl(airshipProp, C.brass, 0, 0, 0, 0.07, 0.14, "brass").rotation.x =
    Math.PI / 2;
  box(airshipProp, C.brass, 0, 0, -0.05, 0.68, 0.09, 0.03, "brass");
  box(airshipProp, C.brass, 0, 0, -0.05, 0.09, 0.68, 0.03, "brass");
  ball(balloon, C.cream, 0, -2.9, 0.08, 0.17);
  addHitProxy(balloon, 2.65, -0.7, { action: "balloon" });

  // Grand Scenic Tour Spline visiting all 7 spread-out biomes smoothly
  const tourCurve = new T.CatmullRomCurve3(
    [
      balloonDockPos.clone(),
      new T.Vector3(-16.5, 9.6, 2.8), // 01 Watchtower
      new T.Vector3(-10.8, 8.2, 12.6), // 02 Paper Library
      new T.Vector3(6.2, 7.2, 12.4), // 03 Dream Studio
      new T.Vector3(18.2, 8.6, 2.2), // 04 Forecast Garden
      new T.Vector3(14.5, 11.2, -10.2), // 07 Medal Observatory
      new T.Vector3(2.0, 9.4, -12.2), // 05 Number Mill
      new T.Vector3(-12.2, 8.8, -9.2), // 06 Journey Station
    ],
    true,
    "catmullrom",
    0.5,
  );

  // =========================================================================
  // SEVEN UNIQUE GEOLOGICAL BIOME ISLANDS, FLORA, FAUNA & CONTRAPTIONS
  // =========================================================================
  const placeGroups: T.Group[] = [];
  const placeBaseY: number[] = [];
  const placeHoverLift: number[] = [];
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

  // Biome Fauna & Foliage Animation Registries
  const seagulls: {
    group: T.Group;
    lw: T.Mesh;
    rw: T.Mesh;
    radius: number;
    y: number;
    phase: number;
  }[] = [];
  let cliffFox: T.Group | null = null;
  const scholarOwls: {
    group: T.Group;
    lw: T.Mesh;
    rw: T.Mesh;
    perched: boolean;
    phase: number;
  }[] = [];
  const fallingLeaves: {
    mesh: T.Mesh;
    baseX: number;
    baseZ: number;
    topY: number;
    phase: number;
    sakura: boolean;
  }[] = [];
  const koiFish: {
    group: T.Group;
    tail: T.Mesh;
    rx: number;
    rz: number;
    phase: number;
    speed: number;
  }[] = [];
  const butterflies: {
    group: T.Group;
    leftWing: T.Mesh;
    rightWing: T.Mesh;
    center: T.Vector3;
    phase: number;
  }[] = [];
  const hummingbirds: {
    group: T.Group;
    lw: T.Mesh;
    rw: T.Mesh;
    targets: T.Vector3[];
    phase: number;
  }[] = [];
  const canyonHawks: {
    group: T.Group;
    radius: number;
    y: number;
    phase: number;
  }[] = [];
  const wheatStalks: { group: T.Group; phase: number }[] = [];
  let highlandStagHead: T.Group | null = null;
  let mountainGoat: T.Group | null = null;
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
    const g = group(world, place.x, place.y, place.z);
    placeGroups.push(g);
    placeBaseY.push(place.y);
    placeHoverLift.push(0);
    addHitProxy(g, 3.65, 1.45, { place: i });

    if (i === 0) {
      // =====================================================================
      // 01 THE WATCHTOWER: Jagged Hexagonal Basalt Sea-Cliffs, Spruce & Fox
      // =====================================================================
      const cols: [number, number, number, number, string][] = [
        [0, -1.25, 0, 1.55, C.basalt],
        [-1.35, -1.45, 0.75, 1.25, C.basaltMid],
        [1.35, -1.6, 0.65, 1.15, C.basalt],
        [-0.95, -1.75, -1.25, 1.18, C.basaltLight],
        [1.1, -1.5, -1.1, 1.2, C.basaltMid],
        [-2.25, -1.85, -0.15, 0.88, C.basalt],
        [2.15, -1.95, -0.25, 0.82, C.basaltLight],
        [0.15, -2.15, 1.65, 0.92, C.basaltMid],
        [-0.2, -2.75, -0.1, 0.95, C.basalt],
      ];
      for (const [cx, cy, cz, cr, col] of cols) {
        mesh(hexGeo, col, g, cx, cy, cz, cr, 2.75, cr);
      }
      // Detached western basalt sea-stack spire
      const stack = group(g, -3.45, -0.55, -1.15);
      mesh(hexGeo, C.basalt, stack, 0, -0.65, 0, 0.68, 2.5, 0.68);
      mesh(hexGeo, C.basaltMid, stack, 0.35, -1.1, 0.3, 0.42, 1.8, 0.42);
      coastalPine(stack, 0, 0.62, 0, 0.72, 0.14);
      floaters.push({
        obj: markDynamic(stack),
        baseY: -0.55,
        amp: 0.16,
        speed: 0.85,
        phase: 0.9,
      });

      // Rugged coastal heath turf on cliff top
      addSoil(mesh(hexGeo, "#5d8265", g, 0, 0.08, 0, 2.15, 0.22, 1.95));
      addSoil(mesh(hexGeo, "#6e9270", g, -1.25, -0.02, 0.65, 1.15, 0.2, 1.05));

      // Crashing sea-spray foam boulders at cliff base
      for (let f = 0; f < 6; f++) {
        const a = (f * Math.PI * 2) / 6 + 0.3;
        ball(
          g,
          C.white,
          Math.cos(a) * 2.15,
          -2.45,
          Math.sin(a) * 1.95,
          0.32,
          0.18,
        );
      }

      // Flora: Wind-sculpted dark coastal spruces & salt-heather
      coastalPine(g, -1.65, 0.12, -0.85, 1.08, 0.11);
      coastalPine(g, -2.05, 0.06, 0.25, 0.78, 0.14);
      coastalPine(g, 1.55, 0.1, -0.95, 0.92, 0.08);
      for (const [hx, hz] of [
        [-1.1, 1.35],
        [1.35, 1.1],
        [0.85, -1.45],
      ]) {
        ball(g, C.heather, hx, 0.22, hz, 0.24, 0.14);
      }

      // Fauna: Rust-Orange Cliff Fox trotting on the southern ledge + 4 wheeling Seagulls
      cliffFox = markDynamic(group(g, -0.6, 0.2, 1.35));
      box(cliffFox, "#d96634", 0, 0.15, 0, 0.16, 0.15, 0.38);
      box(cliffFox, "#d96634", 0, 0.25, 0.2, 0.15, 0.14, 0.16);
      mesh(cone, C.cream, cliffFox, 0, 0.23, 0.31, 0.06, 0.1, 0.06).rotation.x =
        Math.PI / 2;
      for (const ex of [-0.05, 0.05]) {
        mesh(cone, "#2b2b2b", cliffFox, ex, 0.35, 0.19, 0.035, 0.08, 0.035);
      }
      const tailFox = ball(cliffFox, "#d96634", 0, 0.18, -0.26, 0.075, 0.075);
      tailFox.scale.z *= 1.8;
      ball(cliffFox, C.white, 0, 0.19, -0.38, 0.055, 0.055);

      for (let sg = 0; sg < 4; sg++) {
        const gull = markDynamic(group(g, 0, 3.8, 0));
        box(gull, C.white, 0, 0, 0, 0.1, 0.06, 0.26);
        const lw = markDynamic(box(gull, C.white, -0.18, 0.02, 0, 0.32, 0.025, 0.1));
        const rw = markDynamic(box(gull, C.white, 0.18, 0.02, 0, 0.32, 0.025, 0.1));
        lw.castShadow = rw.castShadow = false;
        seagulls.push({
          group: gull,
          lw,
          rw,
          radius: 2.35 + (sg % 2) * 0.75,
          y: 3.3 + sg * 0.42,
          phase: (sg * Math.PI) / 2,
        });
      }

      // Landmark: Striped Lighthouse, Fresnel Gallery, Sweeping Beam & Shield Dome
      for (let k = 0; k < 6; k++) {
        cyl(
          g,
          k % 2 ? C.cream : C.coral,
          0.15,
          0.42 + k * 0.48,
          -0.1,
          0.66 - k * 0.025,
          0.49,
        );
      }
      cyl(g, C.ink, 0.15, 3.08, -0.1, 0.92, 0.14);
      const lanternCore = cyl(g, C.gold, 0.15, 3.48, -0.1, 0.48, 0.68);
      lanternCore.material = beaconGlowMat;
      addLanternHalo(g, 0.15, 3.48, -0.1, 2.9, "#ffd275", 0.88);
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        cyl(
          g,
          C.cream,
          0.15 + Math.sin(a) * 0.64,
          3.4,
          -0.1 + Math.cos(a) * 0.64,
          0.034,
          0.6,
        );
      }
      mesh(cone, C.teal, g, 0.15, 4.04, -0.1, 0.96, 0.72, 0.96);
      ball(g, C.brass, 0.15, 4.48, -0.1, 0.13, 0.13, "brass");
      cyl(g, C.brass, 0.15, 4.76, -0.1, 0.024, 0.52, "brass");
      pennantFlag = markDynamic(
        box(g, C.coral, 0.39, 4.9, -0.1, 0.46, 0.19, 0.03),
      );
      glowWindow(g, 0.15, 1.52, 0.54, 0.24, 0.45);
      box(g, C.ink, 0.15, 0.5, 0.58, 0.36, 0.7, 0.08);

      lighthouseBeamPivot = markDynamic(group(g, 0.15, 3.48, -0.1));
      const beamGeo = new T.ConeGeometry(1.25, 6.0, 20, 1, true);
      sourceGeometries.add(beamGeo);
      lighthouseBeamMat = new T.MeshBasicMaterial({
        color: "#ffe49e",
        transparent: true,
        opacity: 0.12,
        side: T.DoubleSide,
        depthWrite: false,
      });
      const beam = new T.Mesh(beamGeo, lighthouseBeamMat);
      beam.rotation.z = Math.PI / 2;
      beam.position.x = 3.0;
      lighthouseBeamPivot.add(beam);

      const domeGeo = new T.IcosahedronGeometry(2.7, 1);
      sourceGeometries.add(domeGeo);
      shieldDomeMat = new T.MeshBasicMaterial({
        color: "#ffbe55",
        wireframe: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      shieldDome = markDynamic(new T.Mesh(domeGeo, shieldDomeMat));
      shieldDome.position.set(0.15, 1.8, -0.1);
      shieldDome.visible = false;
      g.add(shieldDome);
    } else if (i === 1) {
      // =====================================================================
      // 02 THE PAPER LIBRARY: Stepped Sandstone Terraces, Ginkgos & Owls
      // =====================================================================
      // Rectangular chiseled quarry terraces (distinctly architectural, non-round!)
      box(g, C.sandstone, -0.35, -0.45, -0.35, 4.4, 0.95, 3.6);
      box(g, "#a66f45", -0.25, -1.45, -0.25, 3.5, 1.25, 2.8);
      box(g, "#895836", -0.1, -2.4, -0.1, 2.1, 1.1, 1.8);
      // Lower front scholar terrace & stone stairs
      box(g, C.ochre, 0.55, -0.68, 1.85, 3.3, 0.72, 1.75);
      for (let st = 0; st < 4; st++) {
        box(g, C.cream, 0.35, -0.24 + st * 0.11, 1.05 - st * 0.18, 1.15, 0.1, 0.28);
      }
      addSoil(box(g, "#c89e57", -0.35, 0.08, -0.35, 4.2, 0.14, 3.4));
      addSoil(box(g, "#b39c59", 0.55, -0.28, 1.85, 3.1, 0.12, 1.55));

      // Sandstone corner bollards & warm scholar lantern
      for (const [bx, bz] of [
        [-2.25, 1.15],
        [1.95, 2.5],
      ]) {
        box(g, C.cream, bx, 0.35, bz, 0.34, 0.68, 0.34);
        const lb = glowWindow(g, bx, 0.82, bz, 0.24, 0.28, 0.24);
        void lb;
        mesh(cone, C.teal, g, bx, 1.08, bz, 0.28, 0.2, 0.28).rotation.y =
          Math.PI / 4;
      }
      addLanternHalo(g, 1.95, 0.85, 2.5, 2.1, "#ffbe64", 0.78);

      // Flora: Golden Ginkgo & Crimson Autumn Maple trees + falling autumn leaves
      autumnTree(g, -2.05, 0.12, -1.25, 1.16, false);
      autumnTree(g, 1.75, 0.12, -1.15, 1.02, true);
      autumnTree(g, 1.85, -0.22, 1.95, 0.78, false);
      for (let lf = 0; lf < 10; lf++) {
        const lm = markDynamic(
          box(
            g,
            lf % 2 ? C.ginkgo : C.maple,
            -2.0 + (lf % 3) * 1.6,
            1.6,
            -1.0 + (lf % 2) * 1.8,
            0.13,
            0.025,
            0.09,
          ),
        );
        lm.castShadow = false;
        fallingLeaves.push({
          mesh: lm,
          baseX: lf < 5 ? -2.0 + (random() - 0.5) * 1.2 : 1.7 + (random() - 0.5) * 1.1,
          baseZ: -1.1 + (random() - 0.5) * 1.4,
          topY: 1.9 + random() * 0.6,
          phase: random() * Math.PI * 2,
          sakura: false,
        });
      }

      // Fauna: 2 Scholar Owls (one perched on bollard, one gliding in figure-8)
      for (let ow = 0; ow < 2; ow++) {
        const owl = markDynamic(
          group(g, ow === 0 ? -2.25 : 0.4, ow === 0 ? 1.18 : 2.35, ow === 0 ? 1.15 : 1.2),
        );
        ball(owl, "#7c5840", 0, 0.14, 0, 0.14, 0.18);
        ball(owl, C.cream, 0, 0.12, 0.08, 0.1, 0.13);
        ball(owl, "#7c5840", 0, 0.3, 0.02, 0.12, 0.11);
        for (const ex of [-0.05, 0.05]) {
          ball(owl, C.gold, ex, 0.31, 0.12, 0.032, 0.032);
          mesh(cone, "#5c3f2c", owl, ex * 1.6, 0.4, 0.02, 0.03, 0.08, 0.03);
        }
        const lw = markDynamic(box(owl, "#6b4a35", -0.16, 0.15, 0, 0.22, 0.03, 0.12));
        const rw = markDynamic(box(owl, "#6b4a35", 0.16, 0.15, 0, 0.22, 0.03, 0.12));
        scholarOwls.push({
          group: owl,
          lw,
          rw,
          perched: ow === 0,
          phase: ow * 2.1,
        });
      }

      // Landmark: Monumental Book Volumes, Rolling Ladder, Desk & Orbiting Scrolls
      for (let k = 0; k < 4; k++) {
        const b = group(g, -1.05 + k * 0.58, 0.16, -0.35);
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
      }
      const ladder = group(g, -0.45, 0.16, 0.62);
      ladder.rotation.x = -0.28;
      for (const lx of [-0.14, 0.14])
        cyl(ladder, C.rock, lx, 0.9, 0, 0.025, 1.82);
      for (let r = 0; r < 6; r++)
        box(ladder, C.sand, 0, 0.25 + r * 0.28, 0, 0.28, 0.03, 0.03);
      box(g, C.rock, 0.35, 0.02, 1.78, 1.32, 0.15, 0.48);
      box(g, C.cream, 0.45, 0.14, 1.78, 0.42, 0.08, 0.3).rotation.y = 0.3;
      for (let p = 0; p < 5; p++) {
        const pg = markDynamic(group(g, -0.2, 2.9 + p * 0.22, -0.2));
        const lWing = box(pg, C.cream, -0.13, 0, 0, 0.25, 0.025, 0.3);
        const rWing = box(pg, C.white, 0.13, 0, 0, 0.25, 0.025, 0.3);
        lWing.rotation.z = 0.32;
        rWing.rotation.z = -0.32;
        flyingPages.push({
          group: pg,
          angle: (p * Math.PI * 2) / 5,
          radius: 1.08 + (p % 3) * 0.22,
          baseY: 2.95 + p * 0.2,
        });
      }
    } else if (i === 2) {
      // =====================================================================
      // 03 THE DREAM STUDIO: Crescent Sakura Lagoon Atoll & Swimming Koi
      // =====================================================================
      // Luminous turquoise tidal lagoon flanked by a crescent coral-marble reef!
      const lagoonPool = cyl(g, C.lagoon, 0.35, -0.08, 0.55, 2.85, 0.14, "water");
      lagoonPool.scale.z *= 0.85;
      mesh(octGeo, C.coralRock, g, 0.2, -0.82, 0.2, 3.1, 1.25, 2.65);
      mesh(cone, "#a8686c", g, 0.1, -1.95, 0.1, 1.65, 1.35, 1.45).rotation.x =
        Math.PI;

      // Crescent coral-sand & rose-marble rim lobes hugging north/west/east of lagoon
      const rimArcs: [number, number, number, number][] = [
        [-0.35, 0.1, -1.25, 1.85],
        [-2.05, 0.08, 0.15, 1.35],
        [2.25, 0.06, -0.25, 1.28],
        [-1.45, 0.04, 1.65, 0.95],
      ];
      for (const [rx, ry, rz, rr] of rimArcs) {
        mesh(octGeo, C.coralRock, g, rx, ry - 0.34, rz, rr * 1.04, 0.62, rr * 0.94);
        addSoil(mesh(octGeo, C.coralSand, g, rx, ry, rz, rr, 0.18, rr * 0.9));
      }
      // Floating lagoon stepping-stone islets & glowing lotus lanterns
      for (const [lx, lz] of [
        [0.95, 1.65],
        [1.95, 1.2],
      ]) {
        ball(g, C.coralSand, lx, -0.02, lz, 0.38, 0.12);
        ball(g, C.sakuraLight, lx - 0.35, 0.05, lz - 0.25, 0.14, 0.09);
      }
      addLanternHalo(g, 0.55, 0.22, 1.45, 2.1, "#ff9ec6", 0.72);

      // Flora: Blossoming Pink Sakura Trees & drifting cherry petals
      sakuraTree(g, -2.15, 0.16, 0.15, 1.15);
      sakuraTree(g, 2.15, 0.14, -0.35, 0.98);
      sakuraTree(g, -1.45, 0.1, 1.68, 0.76);
      for (let sp = 0; sp < 10; sp++) {
        const pm = markDynamic(
          ball(g, sp % 2 ? C.sakura : C.sakuraLight, -2.0, 1.5, 0.2, 0.065, 0.025),
        );
        pm.castShadow = false;
        fallingLeaves.push({
          mesh: pm,
          baseX: sp < 5 ? -2.1 + (random() - 0.5) * 1.3 : 2.1 + (random() - 0.5) * 1.2,
          baseZ: (random() - 0.5) * 1.6,
          topY: 1.75 + random() * 0.5,
          phase: random() * Math.PI * 2,
          sakura: true,
        });
      }

      // Fauna: 3 Golden & Vermilion Koi Fish swimming in the turquoise lagoon!
      for (let k = 0; k < 3; k++) {
        const koi = markDynamic(group(g, 0.45, 0.01, 0.75));
        const kCol = k === 0 ? C.coral : k === 1 ? C.gold : C.white;
        ball(koi, kCol, 0, 0, 0, 0.09, 0.055).scale.z *= 2.1;
        if (k === 2) ball(koi, C.coral, 0.02, 0.03, 0.04, 0.045, 0.03);
        const tailKoi = markDynamic(
          box(koi, kCol, 0, 0.01, -0.2, 0.025, 0.08, 0.12),
        );
        koiFish.push({
          group: koi,
          tail: tailKoi,
          rx: 0.72 + k * 0.24,
          rz: 0.48 + k * 0.15,
          phase: (k * Math.PI * 2) / 3,
          speed: 0.85 + k * 0.18,
        });
      }

      // Landmark: Theatre Proscenium, Marquee, Checkered Waterfront Stage & Leaping Knight
      box(g, C.lilac, -0.35, 1.12, -1.35, 2.02, 1.92, 1.42);
      box(g, C.cream, -0.35, 2.14, -1.35, 2.28, 0.18, 1.62);
      mesh(cone, C.coral, g, -0.35, 2.68, -1.35, 1.52, 1.06, 1.2).rotation.y =
        Math.PI / 4;
      box(g, C.ink, -0.35, 1.16, -0.6, 1.36, 1.1, 0.08);
      const stageMoon = ball(g, C.gold, -0.13, 1.4, -0.54, 0.16, 0.16);
      stageMoon.material = beaconGlowMat;
      for (const x of [-0.85, 0.15])
        box(g, C.red, x, 1.18, -0.54, 0.3, 1.12, 0.08);
      for (let j = 0; j < 7; j++) {
        ball(
          g,
          j % 2 ? C.coral : C.cream,
          -1.25 + j * 0.3,
          1.86,
          -0.48,
          0.15,
          0.1,
        );
        const mb = markDynamic(
          ball(g, C.gold, -1.25 + j * 0.3, 2.14, -0.5, 0.058),
        );
        mb.material = new T.MeshStandardMaterial({
          color: "#ffe99e",
          emissive: "#ffae34",
          emissiveIntensity: 0.45,
        });
        marqueeBulbs.push(mb);
      }
      // Waterfront Checkered Chess Deck jutting over the lagoon
      box(g, C.cream, -0.35, 0.12, 0.12, 1.42, 0.1, 1.02);
      for (let cx = 0; cx < 3; cx++) {
        for (let cz = 0; cz < 2; cz++) {
          box(
            g,
            (cx + cz) % 2 === 0 ? C.cream : C.ink,
            -0.73 + cx * 0.38,
            0.19,
            -0.08 + cz * 0.38,
            0.36,
            0.05,
            0.36,
          );
        }
      }
      stageKnight = markDynamic(group(g, -0.73, 0.23, -0.08));
      cyl(stageKnight, C.brass, 0, 0.12, 0, 0.14, 0.18, "brass");
      box(stageKnight, C.brass, 0, 0.36, 0, 0.16, 0.36, 0.2, "brass").rotation.x =
        -0.2;
      box(stageKnight, C.gold, 0, 0.56, 0.08, 0.15, 0.18, 0.28, "brass");

      const key = markDynamic(group(g, -0.35, 3.44, -1.35));
      for (const x of [-0.2, 0.2]) {
        mesh(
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
        ).rotation.y = 0.3;
      }
      cyl(key, C.brass, 0, -0.25, 0, 0.055, 0.5, "brass");
      spinners.push({ object: key, axis: "y", speed: 0.52, placeIdx: 2 });
    } else if (i === 3) {
      // =====================================================================
      // 04 THE FORECAST GARDEN: 3 Stepped Waterfall Terraces, Bamboo & Hummingbirds
      // =====================================================================
      // Upper Conservatory Terrace
      mesh(octGeo, "#456350", g, 0.45, 0.05, -0.65, 2.35, 1.05, 1.95);
      addSoil(mesh(octGeo, "#6ca875", g, 0.45, 0.58, -0.65, 2.24, 0.18, 1.85));
      // Middle Botanical Pool Terrace
      mesh(octGeo, "#3c5746", g, -0.55, -0.55, 0.75, 2.25, 1.05, 1.85);
      addSoil(mesh(octGeo, "#7db87e", g, -0.55, -0.02, 0.75, 2.15, 0.18, 1.75));
      // Lower Mist-Basin Terrace
      mesh(octGeo, "#32493b", g, 0.75, -1.18, 1.85, 1.65, 1.05, 1.45);
      addSoil(mesh(octGeo, "#8ec486", g, 0.75, -0.64, 1.85, 1.55, 0.16, 1.35));
      // Deep mossy volcanic root spire
      mesh(cone, "#2d4236", g, 0.1, -2.35, 0.3, 1.85, 1.9, 1.65).rotation.x =
        Math.PI;

      // Twin Multi-Stage Cascading Waterfalls spilling across terraces into the sky!
      cyl(g, C.lagoon, -0.25, 0.09, 0.65, 0.85, 0.06, "water");
      cyl(g, C.lagoon, 0.75, -0.54, 1.85, 0.72, 0.06, "water");
      for (let wIdx = 0; wIdx < 4; wIdx++) {
        const s1 = markDynamic(
          box(
            g,
            wIdx % 2 ? C.white : C.lagoon,
            0.05 + wIdx * 0.12,
            0.28,
            0.15,
            0.1,
            0.68,
            0.1,
            "water",
          ),
        );
        waters.push({ object: s1, base: 0.28, length: wIdx });
        const s2 = markDynamic(
          box(
            g,
            wIdx % 2 ? C.lagoon : C.white,
            0.52 + wIdx * 0.12,
            -2.25,
            2.48,
            0.11,
            3.4 + wIdx * 0.2,
            0.11,
            "water",
          ),
        );
        waters.push({ object: s2, base: -2.25, length: wIdx + 2 });
      }
      for (let j = 0; j < 5; j++) {
        const bs = 0.36 + random() * 0.24;
        const mb = markDynamic(
          ball(
            g,
            C.white,
            0.65 + (random() - 0.5) * 0.85,
            -3.95 - random() * 0.3,
            2.5 + random() * 0.35,
            bs,
            bs * 0.7,
          ),
        );
        mb.castShadow = false;
        mistBalls.push({ object: mb, baseScale: bs, phase: random() * Math.PI * 2 });
      }

      // Flora: Segmented Bamboo Groves, Tropical Palms & Vibrant Blooms
      bambooGrove(g, 2.05, 0.65, -0.95, 1.08);
      bambooGrove(g, -2.1, 0.05, 0.45, 0.94);
      palmTree(g, -1.75, 0.06, 1.55, 0.96);
      palmTree(g, 1.72, -0.56, 1.95, 0.82);
      const bloomSpots = [
        new T.Vector3(-1.15, 0.26, 1.45),
        new T.Vector3(-0.35, 0.26, 1.65),
        new T.Vector3(1.25, -0.36, 1.55),
      ];
      bloomSpots.forEach((bp, idx) => {
        box(g, C.rock, bp.x, bp.y - 0.14, bp.z, 0.44, 0.18, 0.44);
        ball(
          g,
          [C.coral, C.gold, "#f06ca8"][idx],
          bp.x,
          bp.y + 0.06,
          bp.z,
          0.19,
          0.12,
        );
      });

      // Fauna: 2 Emerald Hummingbirds + 3 Tropical Butterflies
      for (let hb = 0; hb < 2; hb++) {
        const bird = markDynamic(group(g, -0.6, 0.65, 1.4));
        ball(bird, "#1cb589", 0, 0, 0, 0.075, 0.065).scale.z *= 1.6;
        cyl(bird, C.ink, 0, 0.01, 0.18, 0.01, 0.18).rotation.x = Math.PI / 2;
        const lw = markDynamic(box(bird, "#82f2d0", -0.11, 0.03, 0, 0.18, 0.015, 0.07));
        const rw = markDynamic(box(bird, "#82f2d0", 0.11, 0.03, 0, 0.18, 0.015, 0.07));
        lw.castShadow = rw.castShadow = false;
        hummingbirds.push({
          group: bird,
          lw,
          rw,
          targets: bloomSpots,
          phase: hb * 3.1,
        });
      }
      for (let b = 0; b < 3; b++) {
        const bf = markDynamic(group(g, -0.5, 1.25, 1.1));
        const col = [C.coral, C.gold, "#54afd2"][b];
        const lw = markDynamic(box(bf, col, -0.09, 0, 0, 0.16, 0.02, 0.13));
        const rw = markDynamic(box(bf, col, 0.09, 0, 0, 0.16, 0.02, 0.13));
        lw.castShadow = rw.castShadow = false;
        butterflies.push({
          group: bf,
          leftWing: lw,
          rightWing: rw,
          center: new T.Vector3(-0.35 + b * 0.45, 1.15 + b * 0.28, 0.95),
          phase: (b * Math.PI * 2) / 3,
        });
      }

      // Landmark: Crystal Conservatory on Upper Terrace + Brass Anemometer & Sun Arc
      const cx = 0.45,
        cy = 0.65,
        cz = -0.65;
      box(g, C.cream, cx, cy + 0.12, cz, 2.24, 0.18, 1.76);
      const glass = box(g, C.blue, cx, cy + 0.86, cz, 2.04, 1.3, 1.56);
      glass.material = new T.MeshStandardMaterial({
        color: "#8fd4df",
        transparent: true,
        opacity: 0.45,
        roughness: 0.16,
        metalness: 0.06,
        depthWrite: false,
      });
      for (const x of [-0.98, -0.49, 0, 0.49, 0.98]) {
        box(g, C.cream, cx + x, cy + 0.86, cz + 0.76, 0.045, 1.42, 0.045);
        box(g, C.cream, cx + x, cy + 0.86, cz - 0.76, 0.045, 1.42, 0.045);
      }
      for (const zOff of [-0.76, 0.76]) {
        box(g, C.cream, cx, cy + 1.55, cz + zOff, 2.08, 0.06, 0.06);
        for (const xOff of [-0.5, 0.5]) {
          const beam = box(
            g,
            C.cream,
            cx + xOff,
            cy + 1.88,
            cz + zOff,
            1.2,
            0.06,
            0.06,
          );
          beam.rotation.z = xOff < 0 ? 0.58 : -0.58;
        }
      }
      const sunArc = mesh(
        new T.TorusGeometry(1.35, 0.03, 6, 32, Math.PI),
        C.brass,
        g,
        cx,
        cy + 1.1,
        cz,
        1,
        1,
        1,
        "brass",
      );
      sunArc.rotation.y = 0.4;
      addLanternHalo(g, cx, cy + 1.0, cz, 2.4, "#ffe28a", 0.75);

      const anemo = markDynamic(group(g, cx, cy + 2.45, cz));
      cyl(anemo, C.brass, 0, -0.14, 0, 0.025, 0.34, "brass");
      for (let a = 0; a < 3; a++) {
        const arm = group(anemo);
        arm.rotation.y = (a * Math.PI * 2) / 3;
        box(arm, C.brass, 0.15, 0, 0, 0.3, 0.025, 0.025, "brass");
        ball(arm, C.coral, 0.3, 0, 0, 0.07);
      }
      spinners.push({ object: anemo, axis: "y", speed: 1.4, placeIdx: 3 });
    } else if (i === 4) {
      // =====================================================================
      // 05 THE NUMBER MILL: Stratified Red-Rock Canyon Mesa, Cacti & Hawks
      // =====================================================================
      // Stratified flat-topped Monument-Valley canyon mesa + aqueduct gorge
      const strata: [number, number, number, string][] = [
        [-0.22, 4.7, 3.6, C.canyonBand],
        [-0.68, 4.3, 3.3, C.canyonRed],
        [-1.18, 3.85, 2.95, C.canyonDark],
        [-1.72, 3.1, 2.4, C.canyonRed],
        [-2.32, 2.0, 1.7, C.canyonBand],
      ];
      for (const [sy, sw, sd, scol] of strata) {
        box(g, scol, -0.15, sy, -0.15, sw, 0.52, sd);
      }
      // Detached red-rock hoodoo pinnacle to the east
      const hoodoo = group(g, 3.15, -0.35, -0.55);
      box(hoodoo, C.canyonRed, 0, -0.55, 0, 1.15, 1.4, 1.05);
      box(hoodoo, C.canyonBand, 0, 0.32, 0, 1.38, 0.42, 1.25);
      saguaroCactus(hoodoo, 0, 0.54, 0, 0.68);

      // Dry ochre mesa soil + Canyon Aqueduct Flume feeding the waterwheel
      addSoil(box(g, "#dfa86d", -0.15, 0.08, -0.15, 4.45, 0.14, 3.35));
      box(g, C.granite, -1.55, 0.24, 0.35, 0.52, 0.22, 2.5);
      box(g, C.blue, -1.55, 0.36, 0.35, 0.34, 0.06, 2.44, "water");

      // Flora: Sculptural Saguaro Cacti, Agave & Swaying Golden Wheat Terrace!
      saguaroCactus(g, -1.95, 0.14, -1.15, 1.06);
      saguaroCactus(g, 1.75, 0.14, 1.15, 0.88);
      for (let w = 0; w < 12; w++) {
        const wx = 1.05 + (w % 4) * 0.28;
        const wz = -1.25 + Math.floor(w / 4) * 0.34;
        const wg = markDynamic(group(g, wx, 0.15, wz));
        cyl(wg, C.wheat, 0, 0.28, 0, 0.022, 0.56);
        ball(wg, C.gold, 0, 0.58, 0, 0.055, 0.14);
        wheatStalks.push({ group: wg, phase: w * 0.7 });
      }

      // Fauna: 2 Red-Tailed Canyon Hawks soaring on thermals above the mesa!
      for (let hk = 0; hk < 2; hk++) {
        const hawk = markDynamic(group(g, 0, 4.6, 0));
        box(hawk, "#6d3b26", 0, 0, 0, 0.14, 0.07, 0.34);
        box(hawk, "#b85232", 0, 0, -0.22, 0.18, 0.03, 0.16);
        box(hawk, "#7d452d", -0.28, 0.02, 0.02, 0.48, 0.025, 0.14).rotation.z =
          0.08;
        box(hawk, "#7d452d", 0.28, 0.02, 0.02, 0.48, 0.025, 0.14).rotation.z =
          -0.08;
        canyonHawks.push({
          group: hawk,
          radius: 2.85 + hk * 0.9,
          y: 4.5 + hk * 0.65,
          phase: hk * Math.PI,
        });
      }

      // Landmark: Windmill Sails, Interlocking Brass Gears, Waterwheel & Silos
      const mx = -0.15,
        mz = -0.35;
      mesh(new T.CylinderGeometry(0.66, 1.02, 2.42, 14), C.cream, g, mx, 1.32, mz);
      mesh(cone, C.teal, g, mx, 2.98, mz, 1.12, 1.02, 1.12);
      box(g, C.coral, mx, 0.56, mz + 0.99, 0.43, 0.8, 0.08);
      glowWindow(g, mx, 1.56, mz + 0.85, 0.28, 0.36);
      addLanternHalo(g, mx, 1.5, mz + 1.05, 2.1, "#ffbe64", 0.76);

      const sails = markDynamic(group(g, mx, 2.44, mz + 1.12));
      for (let k = 0; k < 4; k++) {
        const arm = group(sails);
        arm.rotation.z = (k * Math.PI) / 2 + 0.3;
        box(arm, C.rock, 0, 0.9, 0, 0.07, 2.22, 0.07);
        box(arm, C.sand, 0.18, 1.3, 0, 0.43, 1.06, 0.05);
      }
      ball(sails, C.coral, 0, 0, 0.12, 0.17);
      spinners.push({ object: sails, axis: "z", speed: 0.46, placeIdx: 4 });

      for (let gr = 0; gr < 2; gr++) {
        const gear = markDynamic(
          group(g, mx + 0.88, 1.06 + gr * 0.56, mz + 0.18 - gr * 0.28),
        );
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
          box(
            gear,
            C.brass,
            0,
            0,
            0,
            0.05,
            0.62 - gr * 0.12,
            0.07,
            "brass",
          ).rotation.x = (t * Math.PI) / 6;
        }
        spinners.push({
          object: gear,
          axis: "x",
          speed: gr ? -1.4 : 1.0,
          placeIdx: 4,
        });
      }

      const waterwheel = markDynamic(group(g, -1.55, 0.22, 1.62));
      mesh(
        new T.TorusGeometry(0.45, 0.05, 6, 18),
        C.rock,
        waterwheel,
        0,
        0,
        0,
      ).rotation.y = Math.PI / 2;
      for (let p = 0; p < 6; p++) {
        box(waterwheel, C.sand, 0, 0, 0, 0.18, 0.9, 0.05).rotation.x =
          (p * Math.PI) / 6;
      }
      spinners.push({ object: waterwheel, axis: "x", speed: 1.1, placeIdx: 4 });
    } else if (i === 5) {
      // =====================================================================
      // 06 THE JOURNEY STATION: Granite Highland Pass, Birches & Antlered Stag
      // =====================================================================
      // Elongated diagonal grey-granite mountain ridge & masonry retaining arches
      const ridge = group(g);
      ridge.rotation.y = -0.38;
      box(ridge, C.granite, 0, -0.42, 0, 5.3, 0.95, 3.25);
      box(ridge, C.graniteDark, -0.2, -1.38, -0.15, 4.2, 1.25, 2.55);
      mesh(cone, C.graniteDark, ridge, -0.4, -2.55, -0.2, 2.1, 1.6, 1.5).rotation.x =
        Math.PI;
      // Elevated northern granite crag overlook
      mesh(hexGeo, C.graniteLight, ridge, -1.85, 0.45, -1.05, 1.15, 1.1, 0.95);
      const moorTurf = addSoil(
        box(ridge, "#6f8f69", 0, 0.08, -0.15, 5.05, 0.14, 2.95),
      );
      void moorTurf;
      // Stone railway platform apron along south edge (aligned with Sky-Railway!)
      box(ridge, C.cream, 0.35, 0.18, 1.25, 4.1, 0.16, 0.85);

      // Flora: White Silver-Birch trees, Golden Highland Larches & Purple Heather
      birchTree(g, -2.15, 0.16, 0.35, 1.06, false);
      birchTree(g, 2.05, 0.16, -0.75, 1.12, false);
      birchTree(g, 1.55, 0.16, -1.45, 0.95, true);
      for (const [hx, hz] of [
        [-1.35, -1.25],
        [0.95, -1.35],
        [-2.25, -0.45],
      ]) {
        ball(g, C.heather, hx, 0.22, hz, 0.26, 0.13);
      }

      // Fauna: Proud Highland Stag with Branched Antlers on the granite crag!
      const stag = group(g, -1.95, 1.02, -0.45);
      stag.rotation.y = 0.65;
      box(stag, "#965b38", 0, 0.34, 0, 0.22, 0.24, 0.52);
      for (const lx of [-0.08, 0.08])
        for (const lz of [-0.18, 0.18])
          cyl(stag, "#6e4025", lx, 0.14, lz, 0.028, 0.28);
      highlandStagHead = markDynamic(group(stag, 0, 0.46, 0.22));
      box(highlandStagHead, "#965b38", 0, 0.14, 0.04, 0.14, 0.28, 0.14).rotation.x =
        0.25;
      box(highlandStagHead, "#965b38", 0, 0.28, 0.14, 0.13, 0.12, 0.22);
      // Branched cream antlers
      for (const side of [-1, 1]) {
        const ant = box(
          highlandStagHead,
          C.cream,
          side * 0.12,
          0.44,
          0.08,
          0.03,
          0.26,
          0.03,
        );
        ant.rotation.z = side * -0.42;
        box(
          highlandStagHead,
          C.cream,
          side * 0.2,
          0.48,
          0.14,
          0.14,
          0.028,
          0.028,
        );
      }

      // Landmark: Highland Depot Building, Brass Station Clock, Semaphore & Trunks
      const st = group(g, 0.15, 0.08, -0.35);
      st.rotation.y = -0.38;
      box(st, C.cream, 0, 0.88, 0, 2.38, 1.58, 1.38);
      box(st, C.teal, 0, 1.82, 0.22, 2.82, 0.22, 1.98);
      for (const x of [-0.78, 0, 0.78]) glowWindow(st, x, 0.98, 0.72, 0.4, 0.62);
      addLanternHalo(st, 0, 1.35, 1.05, 2.3, "#ffbe64", 0.82);

      cyl(st, C.rock, 0, 2.28, 0, 0.06, 0.88);
      cyl(st, C.brass, 0, 2.78, 0, 0.44, 0.12, "brass").rotation.x = Math.PI / 2;
      cyl(st, C.cream, 0, 2.78, 0.04, 0.36, 0.08).rotation.x = Math.PI / 2;
      stationMinHand = markDynamic(group(st, 0, 2.78, 0.09));
      box(stationMinHand, C.ink, 0, 0.1, 0, 0.035, 0.22, 0.03);
      stationHourHand = markDynamic(group(st, 0, 2.78, 0.1));
      box(stationHourHand, C.coral, 0.08, 0, 0, 0.16, 0.035, 0.03);

      const signalPost = group(st, -1.62, 0.14, 0.55);
      cyl(signalPost, C.ink, 0, 1.0, 0, 0.04, 2.0);
      semaphoreArm = markDynamic(group(signalPost, 0, 1.82, 0.05));
      box(semaphoreArm, C.coral, 0.34, 0, 0, 0.68, 0.15, 0.04);
      box(semaphoreArm, C.white, 0.52, 0, 0.025, 0.12, 0.15, 0.02);
      for (let k = 0; k < 3; k++) {
        box(
          st,
          k % 2 ? C.coral : C.gold,
          -0.6 + k * 0.6,
          0.34,
          1.22,
          0.46,
          0.44,
          0.36,
        );
      }
    } else if (i === 6) {
      // =====================================================================
      // 07 THE MEDAL OBSERVATORY: Snow-Capped Alpine Spire, Crystals & Ibex
      // =====================================================================
      // Steep jagged dark-granite alpine mountain spire + glistening snowcap!
      mesh(hexGeo, "#4c5466", g, 0, -0.78, 0, 2.55, 1.65, 2.35);
      mesh(hexGeo, "#3b4252", g, 0.2, -2.05, -0.1, 1.85, 1.85, 1.7);
      mesh(cone, "#2e3442", g, 0, -3.55, 0, 1.25, 2.0, 1.15).rotation.x =
        Math.PI;
      // Secondary eastern crag spur (Gondola upper landing & Ibex perch!)
      mesh(hexGeo, "#586175", g, -2.15, -0.45, 0.65, 1.28, 1.35, 1.15);
      addSoil(mesh(hexGeo, C.snow, g, 0, 0.08, 0, 2.42, 0.24, 2.24));
      addSoil(mesh(hexGeo, C.snow, g, -2.15, 0.24, 0.65, 1.18, 0.2, 1.06));
      // Hanging glacier icicles
      for (let ic = 0; ic < 7; ic++) {
        const a = (ic * Math.PI * 2) / 7;
        mesh(
          cone,
          C.ice,
          g,
          Math.cos(a) * 2.28,
          -0.38,
          Math.sin(a) * 2.08,
          0.11,
          0.62,
          0.11,
        ).rotation.x = Math.PI;
      }

      // Flora & Minerals: Snow-Frosted Alpine Firs + Glowing Cyan/Violet Quartz Crystals!
      snowFir(g, 1.65, 0.16, -0.95, 1.08);
      snowFir(g, -1.45, 0.16, -1.15, 0.88);
      crystalCluster(g, 1.72, 0.12, 0.95, 1.15, false);
      crystalCluster(g, -2.35, 0.3, -0.15, 0.95, true);
      crystalCluster(g, 0.45, -1.45, 1.85, 0.85, false);
      addLanternHalo(g, 1.72, 0.65, 0.95, 2.2, "#6cf0f8", 0.72);

      // Fauna: Agile White Alpine Mountain Goat / Ibex hopping on the snow crag!
      mountainGoat = markDynamic(group(g, -1.95, 0.36, 0.85));
      box(mountainGoat, C.snow, 0, 0.26, 0, 0.2, 0.22, 0.42);
      for (const lx of [-0.07, 0.07])
        for (const lz of [-0.14, 0.14])
          cyl(mountainGoat, C.graniteDark, lx, 0.1, lz, 0.025, 0.2);
      box(mountainGoat, C.snow, 0, 0.42, 0.18, 0.15, 0.16, 0.2);
      for (const side of [-1, 1]) {
        const horn = mesh(
           new T.TorusGeometry(0.11, 0.022, 6, 12, Math.PI * 0.85),
          C.brass,
          mountainGoat,
          side * 0.06,
          0.52,
          0.12,
          1,
          1,
          1,
          "brass",
        );
        horn.rotation.y = Math.PI / 2;
      }

      // Landmark: Copper-Lilac Observatory Dome, Brass Telescope & Twin Armillary Sphere
      cyl(g, C.cream, 0.1, 1.02, -0.1, 1.02, 1.82);
      ball(g, C.lilac, 0.1, 1.94, -0.1, 1.12, 0.92);
      const orrery = markDynamic(group(g, 0.1, 2.2, -0.1));
      mesh(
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
      ).rotation.x = Math.PI / 2 - 0.34;
      mesh(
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
      ).rotation.x = Math.PI / 2 + 0.42;
      ball(orrery, C.gold, 1.56, 0, 0, 0.17, 0.17, "brass");
      ball(orrery, C.coral, -1.32, 0.48, 0, 0.13);
      ball(orrery, C.blue, 0, -0.35, 1.32, 0.11);
      spinners.push({ object: orrery, axis: "y", speed: 0.48, placeIdx: 6 });

      observatoryTelescope = markDynamic(group(g, 0.45, 2.38, 0.1));
      cyl(
        observatoryTelescope,
        C.brass,
        0.2,
        0.25,
        0.1,
        0.22,
        1.65,
        "brass",
      ).rotation.z = -0.82;
      glowWindow(g, 0.1, 1.02, 0.92, 0.5, 0.7);
    }
  });

  // =========================================================================
  // GRAND WINDING INTER-ISLAND SKY-RAILWAY (3 Distinct Engineering Styles!)
  // =========================================================================
  // Connects Journey Station -> Masonry Stone Arch Viaduct -> Central Valley ->
  // Iron & Brass Lattice Truss Sky-Bridge -> Number Mill -> Timber Canyon Trestle!
  const routesAndRailRoot = group(world);
  const railwayRoot = routesAndRailRoot;
  const skyRailCurve = new T.CatmullRomCurve3(
    [
      new T.Vector3(-12.5, 2.08, -9.15), // u~0.00 Journey Station Platform
      new T.Vector3(-9.8, 1.62, -5.2), // u~0.10 Masonry Stone Arch Viaduct
      new T.Vector3(-6.2, 1.0, -2.55), // u~0.20 Masonry Viaduct Descent
      new T.Vector3(-2.1, 0.62, -1.95), // u~0.30 Central Valley North Depot
      new T.Vector3(3.2, 1.05, -2.55), // u~0.42 Iron & Brass Truss Sky-Bridge
      new T.Vector3(6.6, 1.78, -6.2), // u~0.54 Truss Curve Over East Gorge
      new T.Vector3(5.4, 2.48, -10.35), // u~0.66 Red-Rock Ballast Embankment
      new T.Vector3(1.65, 2.74, -11.65), // u~0.76 Number Mill Freight Siding
      new T.Vector3(-4.5, 2.6, -12.95), // u~0.87 Redwood Timber Canyon Trestle
      new T.Vector3(-9.7, 2.34, -11.35), // u~0.95 Highland Granite Cut
    ],
    true,
    "catmullrom",
    0.5,
  );

  {
    const railSteps = 180;
    const leftRailPts: T.Vector3[] = [];
    const rightRailPts: T.Vector3[] = [];
    const up = new T.Vector3(0, 1, 0);

    for (let s = 0; s < railSteps; s++) {
      const u = s / railSteps;
      const pt = skyRailCurve.getPointAt(u);
      const tan = skyRailCurve.getTangentAt(u);
      const flatTan = new T.Vector3(tan.x, 0, tan.z).normalize();
      const perp = new T.Vector3().crossVectors(flatTan, up).normalize();
      const yawSeg = Math.atan2(flatTan.x, flatTan.z);

      leftRailPts.push(pt.clone().addScaledVector(perp, -0.2));
      rightRailPts.push(pt.clone().addScaledVector(perp, 0.2));

      // Cross-ties along the entire route
      if (s % 2 === 0) {
        const isStone = u >= 0.04 && u <= 0.28;
        const isTruss = u >= 0.36 && u <= 0.62;
        const tieColor = isStone ? C.graniteLight : isTruss ? C.ink : "#7c5238";
        const tie = box(
          railwayRoot,
          tieColor,
          pt.x,
          pt.y - 0.05,
          pt.z,
          0.66,
          0.07,
          0.15,
        );
        tie.rotation.y = yawSeg;
      }

      // STYLE 1: Carved Stone Arch Viaduct (Journey Station -> Central Valley)
      if (u >= 0.04 && u <= 0.27) {
        if (s % 3 === 0) {
          const deck = box(
            railwayRoot,
            C.graniteLight,
            pt.x,
            pt.y - 0.16,
            pt.z,
            0.88,
            0.18,
            0.62,
          );
          deck.rotation.y = yawSeg;
          for (const side of [-0.4, 0.4]) {
            const curb = box(
              railwayRoot,
              C.cream,
              pt.x + perp.x * side,
              pt.y + 0.06,
              pt.z + perp.z * side,
              0.1,
              0.18,
              0.58,
            );
            curb.rotation.y = yawSeg;
          }
        }
        if (s % 9 === 0) {
          const pier = box(
            railwayRoot,
            C.granite,
            pt.x,
            pt.y - 1.35,
            pt.z,
            0.68,
            2.35,
            0.46,
          );
          pier.rotation.y = yawSeg;
        }
      }

      // STYLE 2: Riveted Iron & Brass Box-Truss Sky-Bridge (Central Valley -> Canyon)
      if (u >= 0.36 && u <= 0.62) {
        if (s % 3 === 0) {
          const girder = box(
            railwayRoot,
            C.ink,
            pt.x,
            pt.y - 0.14,
            pt.z,
            0.84,
            0.12,
            0.58,
          );
          girder.rotation.y = yawSeg;
        }
        if (s % 6 === 0) {
          const frame = group(railwayRoot, pt.x, pt.y, pt.z);
          frame.rotation.y = yawSeg;
          for (const sx of [-0.42, 0.42]) {
            box(frame, C.teal, sx, 0.42, 0, 0.07, 0.96, 0.07);
            const diag = box(
              frame,
              C.brass,
              sx,
              0.42,
              0.28,
              0.045,
              0.92,
              0.045,
              "brass",
            );
            diag.rotation.x = 0.52;
          }
          box(frame, C.brass, 0, 0.88, 0, 0.92, 0.06, 0.06, "brass");
        }
      }

      // STYLE 3: Redwood Timber Canyon Trestle (Number Mill -> Journey Station)
      if (u >= 0.8 && u <= 0.96 && s % 6 === 0) {
        const bent = group(railwayRoot, pt.x, pt.y, pt.z);
        bent.rotation.y = yawSeg;
        for (const sx of [-0.28, 0.28]) {
          const postT = box(bent, "#7a4d32", sx * 1.35, -1.25, 0, 0.1, 2.45, 0.1);
          postT.rotation.z = sx < 0 ? 0.14 : -0.14;
        }
        box(bent, "#8e5c3d", 0, -0.75, 0, 0.92, 0.08, 0.09);
        box(bent, "#8e5c3d", 0, -1.55, 0, 1.18, 0.08, 0.09);
      }
    }

    for (const rPts of [leftRailPts, rightRailPts]) {
      mesh(
        new T.TubeGeometry(
          new T.CatmullRomCurve3(rPts, true),
          200,
          0.032,
          5,
          true,
        ),
        C.brass,
        railwayRoot,
        0,
        0.02,
        0,
        1,
        1,
        1,
        "brass",
      );
    }
  }

  // 3-Car Express Steam Train riding the Winding Inter-Island Sky-Railway!
  const train: T.Group[] = [];
  let trainBoost = 0;
  let trainProgress = 0.02;
  for (let k = 0; k < 3; k++) {
    const wagon = markDynamic(group(world));
    train.push(wagon);
    box(wagon, C.ink, 0, 0.22, 0, 0.56, 0.13, 0.94);
    for (const x of [-0.28, 0.28])
      for (const z of [-0.28, 0.28]) {
        const wheel = cyl(wagon, C.ink, x, 0.12, z, 0.13, 0.08);
        wheel.rotation.z = Math.PI / 2;
        ball(wagon, C.brass, x * 1.14, 0.12, z, 0.052, 0.052, "brass");
      }
    if (k === 0) {
      const boiler = cyl(wagon, C.coral, 0, 0.45, 0.15, 0.25, 0.62);
      boiler.rotation.x = Math.PI / 2;
      box(wagon, C.coral, 0, 0.62, -0.3, 0.56, 0.64, 0.38);
      box(wagon, C.cream, 0, 0.96, -0.3, 0.7, 0.1, 0.52);
      cyl(wagon, C.ink, 0, 0.82, 0.32, 0.085, 0.32);
      const headlamp = ball(wagon, C.gold, 0, 0.48, 0.5, 0.1);
      headlamp.material = beaconGlowMat;
    } else {
      box(wagon, k === 1 ? C.gold : C.teal, 0, 0.52, 0, 0.58, 0.52, 0.84);
      box(wagon, C.cream, 0, 0.84, 0, 0.68, 0.11, 0.94);
      for (const x of [-0.3, 0.3])
        for (const z of [-0.23, 0.23]) {
          glowWindow(wagon, x, 0.58, z, 0.04, 0.22, 0.22);
        }
    }
    addHitProxy(wagon, 0.78, 0.5, { action: "train" });
  }
  const smoke = Array.from({ length: 8 }, () => {
    const m = markDynamic(ball(world, C.white, 0, -20, 0, 0.2));
    m.castShadow = false;
    return m;
  });

  // =========================================================================
  // ASYMMETRICAL INTER-ISLAND ROUTES (6 Varied Non-Radial Styles + Gondola!)
  // =========================================================================
  const bridgesRoot = routesAndRailRoot;
  const routeCurves: { curve: T.CatmullRomCurve3; places: number[]; color: string }[] =
    [];
  const bridgeSparks: {
    mesh: T.Mesh;
    routeIdx: number;
    offset: number;
  }[] = [];
  const sparkMats = new Map<string, T.MeshBasicMaterial>();
  function getSparkMat(color: string) {
    let m = sparkMats.get(color);
    if (!m) {
      m = new T.MeshBasicMaterial({ color });
      sparkMats.set(color, m);
    }
    return m;
  }
  let cableCar: T.Group | null = null;
  let cableCarCurve: T.CatmullRomCurve3 | null = null;

  function buildVariedRoute(
    pts: T.Vector3[],
    style: "rope" | "sandstone" | "moon" | "bamboo" | "pergola" | "cableway",
    linkedPlaces: number[],
    sparkColor: string,
  ) {
    const curve = new T.CatmullRomCurve3(pts);
    const rIdx = routeCurves.length;
    routeCurves.push({ curve, places: linkedPlaces, color: sparkColor });
    const len = curve.getLength();
    const steps = Math.max(14, Math.ceil(len / 0.46));
    const up = new T.Vector3(0, 1, 0);

    if (style === "cableway") {
      cableCarCurve = curve;
      // Twin taut brass sky-cables + support pylons + animated Alpine Gondola!
      const cL: T.Vector3[] = [];
      const cR: T.Vector3[] = [];
      for (let j = 0; j <= 24; j++) {
        const u = j / 24;
        const p = curve.getPointAt(u);
        const sag = Math.sin(u * Math.PI) * -0.35;
        cL.push(new T.Vector3(p.x - 0.14, p.y + 1.45 + sag, p.z - 0.14));
        cR.push(new T.Vector3(p.x + 0.14, p.y + 1.45 + sag, p.z + 0.14));
      }
      for (const cp of [cL, cR]) {
        mesh(
          new T.TubeGeometry(new T.CatmullRomCurve3(cp), 24, 0.022, 5, false),
          C.brass,
          bridgesRoot,
          0,
          0,
          0,
          1,
          1,
          1,
          "brass",
        );
      }
      // Mid-ridge alpine rocky spur & brass lattice tower
      const mid = curve.getPointAt(0.48);
      mesh(hexGeo, C.granite, bridgesRoot, mid.x, mid.y - 0.85, mid.z, 1.15, 1.65, 1.05);
      mesh(hexGeo, C.snow, bridgesRoot, mid.x, mid.y + 0.02, mid.z, 1.05, 0.18, 0.96);
      snowFir(bridgesRoot, mid.x + 0.55, mid.y + 0.12, mid.z - 0.35, 0.72);
      for (const uTower of [0.02, 0.48, 0.98]) {
        const tp = curve.getPointAt(uTower);
        const sag = Math.sin(uTower * Math.PI) * -0.35;
        const h = 1.55 + sag;
        cyl(bridgesRoot, C.ink, tp.x, tp.y + h / 2, tp.z, 0.07, h);
        box(bridgesRoot, C.brass, tp.x, tp.y + h, tp.z, 0.52, 0.09, 0.16, "brass");
      }
      // Animated Gondola Cabin
      cableCar = markDynamic(group(world, mid.x, mid.y + 0.8, mid.z));
      cyl(cableCar, C.brass, 0, 0.42, 0, 0.025, 0.45, "brass");
      box(cableCar, C.coral, 0, 0, 0, 0.56, 0.48, 0.42);
      box(cableCar, C.cream, 0, 0.24, 0, 0.62, 0.08, 0.48);
      glowWindow(cableCar, 0, 0.04, 0, 0.42, 0.2, 0.44);
    } else {
      const ropeL: T.Vector3[] = [];
      const ropeR: T.Vector3[] = [];
      for (let j = 0; j <= steps; j++) {
        const u = j / steps;
        const pt = curve.getPointAt(u);
        const tan = curve.getTangentAt(u);
        const flatTan = new T.Vector3(tan.x, 0, tan.z).normalize();
        const perp = new T.Vector3().crossVectors(flatTan, up).normalize();
        const yawSeg = Math.atan2(flatTan.x, flatTan.z);

        if (style === "rope") {
          const plank = box(
            bridgesRoot,
            j % 2 ? "#7a533a" : "#8f6447",
            pt.x,
            pt.y,
            pt.z,
            0.78,
            0.07,
            0.28,
          );
          plank.rotation.y = yawSeg + (j % 3 - 1) * 0.03;
          const rH = 0.56;
          ropeL.push(
            new T.Vector3(pt.x - perp.x * 0.42, pt.y + rH, pt.z - perp.z * 0.42),
          );
          ropeR.push(
            new T.Vector3(pt.x + perp.x * 0.42, pt.y + rH, pt.z + perp.z * 0.42),
          );
          if (j === 0 || j === steps || j === Math.floor(steps * 0.52)) {
            for (const s of [-0.42, 0.42]) {
              cyl(
                bridgesRoot,
                "#593b28",
                pt.x + perp.x * s,
                pt.y + 0.36,
                pt.z + perp.z * s,
                0.045,
                0.82,
              );
            }
          }
        } else if (style === "sandstone") {
          const slab = box(
            bridgesRoot,
            j % 2 ? C.ochre : C.cream,
            pt.x,
            pt.y,
            pt.z,
            0.94,
            0.14,
            0.46,
          );
          slab.rotation.y = yawSeg;
          if (j % 5 === 0) {
            for (const s of [-0.44, 0.44]) {
              const postS = box(
                bridgesRoot,
                C.sandstone,
                pt.x + perp.x * s,
                pt.y + 0.22,
                pt.z + perp.z * s,
                0.12,
                0.32,
                0.12,
              );
              postS.rotation.y = yawSeg;
            }
          }
          if (j % 7 === 3) {
            box(bridgesRoot, C.sandstone, pt.x, pt.y - 0.65, pt.z, 0.55, 1.2, 0.38).rotation.y =
              yawSeg;
          }
        } else if (style === "moon") {
          const deck = box(
            bridgesRoot,
            C.vermilion,
            pt.x,
            pt.y,
            pt.z,
            0.86,
            0.1,
            0.42,
          );
          deck.rotation.y = yawSeg;
          ropeL.push(
            new T.Vector3(pt.x - perp.x * 0.42, pt.y + 0.44, pt.z - perp.z * 0.42),
          );
          ropeR.push(
            new T.Vector3(pt.x + perp.x * 0.42, pt.y + 0.44, pt.z + perp.z * 0.42),
          );
          if (j % 4 === 0) {
            for (const s of [-0.42, 0.42]) {
              cyl(
                bridgesRoot,
                C.vermilion,
                pt.x + perp.x * s,
                pt.y + 0.24,
                pt.z + perp.z * s,
                0.036,
                0.46,
              );
            }
          }
        } else if (style === "bamboo") {
          const bDeck = box(
            bridgesRoot,
            j % 2 ? "#94b569" : "#b8ab6e",
            pt.x,
            pt.y,
            pt.z,
            0.82,
            0.08,
            0.38,
          );
          bDeck.rotation.y = yawSeg;
          if (j % 5 === 0) {
            for (const s of [-0.36, 0.36]) {
              cyl(
                bridgesRoot,
                C.bamboo,
                pt.x + perp.x * s,
                pt.y - 0.42,
                pt.z + perp.z * s,
                0.04,
                0.96,
              );
            }
          }
        } else if (style === "pergola") {
          const pSlab = box(
            bridgesRoot,
            C.cream,
            pt.x,
            pt.y,
            pt.z,
            0.88,
            0.11,
            0.44,
          );
          pSlab.rotation.y = yawSeg;
          if (j % 6 === 2) {
            const arch = group(bridgesRoot, pt.x, pt.y, pt.z);
            arch.rotation.y = yawSeg;
            for (const s of [-0.42, 0.42]) {
              cyl(arch, C.cream, s, 0.52, 0, 0.04, 1.04);
            }
            box(arch, "#6ea368", 0, 1.05, 0, 1.04, 0.1, 0.24);
          }
        }
      }

      if (ropeL.length > 2) {
        const railCol = style === "moon" ? C.vermilion : "#c9a875";
        for (const rPts of [ropeL, ropeR]) {
          mesh(
            new T.TubeGeometry(new T.CatmullRomCurve3(rPts), 24, 0.025, 5, false),
            railCol,
            bridgesRoot,
          );
        }
      }
    }

    for (let s = 0; s < 2; s++) {
      const sp = new T.Mesh(sphere, getSparkMat(sparkColor));
      sp.position.set(0, -30, 0);
      sp.scale.setScalar(0.11);
      sp.castShadow = false;
      sp.receiveShadow = false;
      world.add(sp);
      bridgeSparks.push({ mesh: sp, routeIdx: rIdx, offset: s * 0.5 });
    }
  }

  // 1. Coastal Rope Suspension Bridge: Watchtower <-> Sea-Stack Islet <-> Paper Library
  mesh(hexGeo, C.basaltMid, bridgesRoot, -15.8, 1.25, 8.7, 0.95, 1.8, 0.88);
  coastalPine(bridgesRoot, -16.2, 2.15, 8.5, 0.65, 0.1);
  buildVariedRoute(
    [
      new T.Vector3(-18.2, 3.05, 4.7),
      new T.Vector3(-17.1, 2.35, 6.8),
      new T.Vector3(-15.8, 2.18, 8.7),
      new T.Vector3(-14.2, 1.42, 10.6),
      new T.Vector3(-12.8, 0.98, 12.3),
    ],
    "rope",
    [0, 1],
    places[0].color,
  );

  // 2. Sandstone Scholar's Causeway: Paper Library <-> Central River Valley
  buildVariedRoute(
    [
      new T.Vector3(-9.5, 0.92, 12.1),
      new T.Vector3(-7.6, 0.82, 8.6),
      new T.Vector3(-5.5, 0.68, 5.4),
      new T.Vector3(-3.9, 0.45, 2.7),
    ],
    "sandstone",
    [1],
    places[1].color,
  );

  // 3. Vermilion Lacquer Moon-Bridge: Paper Library <-> Torii Islet <-> Dream Studio
  mesh(octGeo, C.coralSand, bridgesRoot, -2.2, -0.35, 14.3, 1.05, 0.55, 0.92);
  sakuraTree(bridgesRoot, -2.3, -0.05, 14.6, 0.68);
  buildVariedRoute(
    [
      new T.Vector3(-9.2, 0.62, 14.2),
      new T.Vector3(-5.8, 1.15, 14.5),
      new T.Vector3(-2.2, -0.02, 14.2),
      new T.Vector3(1.2, 0.58, 13.9),
      new T.Vector3(4.3, -0.68, 13.5),
    ],
    "moon",
    [1, 2],
    places[2].color,
  );

  // 4. Tropical Bamboo Boardwalk: Dream Studio <-> Palm Sandbar <-> Forecast Garden
  mesh(octGeo, C.sand, bridgesRoot, 14.1, -0.38, 8.2, 1.15, 0.58, 0.95);
  palmTree(bridgesRoot, 14.4, -0.06, 8.4, 0.78);
  buildVariedRoute(
    [
      new T.Vector3(9.2, -0.68, 12.6),
      new T.Vector3(11.9, -0.38, 10.6),
      new T.Vector3(14.1, -0.05, 8.2),
      new T.Vector3(16.6, 0.15, 5.9),
      new T.Vector3(18.5, 0.35, 3.8),
    ],
    "bamboo",
    [2, 3],
    places[3].color,
  );

  // 5. Botanical Vine Pergola Walkway: Central Valley <-> Mossy Outcrop <-> Forecast Garden
  mesh(octGeo, C.rock, bridgesRoot, 9.4, 0.25, 2.8, 1.1, 0.95, 0.95);
  mesh(octGeo, C.grass, bridgesRoot, 9.4, 0.75, 2.8, 1.02, 0.16, 0.88);
  buildVariedRoute(
    [
      new T.Vector3(2.2, 0.42, 1.4),
      new T.Vector3(5.8, 0.68, 2.4),
      new T.Vector3(9.4, 0.84, 2.8),
      new T.Vector3(13.6, 0.95, 2.5),
      new T.Vector3(17.4, 0.98, 2.2),
    ],
    "pergola",
    [3],
    places[3].color,
  );

  // 6. Alpine Brass-Cable Gondola Skyway: Number Mill <-> Alpine Spur <-> Medal Observatory
  buildVariedRoute(
    [
      new T.Vector3(4.1, 2.68, -12.8),
      new T.Vector3(8.8, 3.72, -12.3),
      new T.Vector3(13.3, 5.05, -11.1),
    ],
    "cableway",
    [4, 6],
    places[6].color,
  );

  // Plus floating Highland Slate Stepping Cairns between Watchtower & Journey Station
  for (let sc = 0; sc < 5; sc++) {
    const u = (sc + 1) / 6;
    const sx = -18.5 + u * 4.8 + Math.sin(u * Math.PI) * -1.2;
    const sy = 3.0 - u * 1.1 + Math.sin(u * 5) * 0.18;
    const sz = 1.4 - u * 9.8;
    const cairn = markDynamic(group(world, sx, sy, sz));
    mesh(hexGeo, C.granite, cairn, 0, -0.18, 0, 0.58, 0.42, 0.52);
    mesh(hexGeo, "#6e8a6b", cairn, 0, 0.05, 0, 0.52, 0.12, 0.48);
    if (sc === 2) {
      cyl(cairn, C.graniteLight, 0, 0.28, 0, 0.12, 0.36);
      ball(cairn, C.gold, 0, 0.52, 0, 0.075, 0.075, "brass");
    }
    floaters.push({
      obj: cairn,
      baseY: sy,
      amp: 0.14,
      speed: 0.9 + sc * 0.12,
      phase: sc * 1.1,
    });
  }

  // =========================================================================
  // LAYERED CLOUD-SEA, BIRDS, FIREFLIES, METEORS, SKY WHALE & PLANTING
  // =========================================================================
  const clouds: { g: T.Group; x: number; phase: number; speed: number }[] = [];
  const cloudCoords: [number, number, number, boolean][] = [
    [-31, -5.2, -2, false],
    [-25, -3.4, 14, false],
    [-6, -4.8, 21, false],
    [16, -3.2, 19, false],
    [29, -2.4, 8, false],
    [27, -2.8, -15, false],
    [6, -3.6, -23, false],
    [-18, -3.1, -21, false],
    [-11, -5.2, 4, true],
    [8, -5.4, 5, true],
    [11, -4.9, -5, true],
    [-8, -5.0, -7, true],
    [-22, -4.6, -4, true],
    [22, -4.8, -6, true],
  ];
  cloudCoords.forEach(([cx, cy, cz, isLower]) => {
    const g = group(world, cx, cy, cz);
    const puffCount = isLower ? 4 : 5;
    for (let j = 0; j < puffCount; j++) {
      const c = ball(
        g,
        C.white,
        (j - (puffCount - 1) / 2) * 0.98,
        Math.sin(j) * 0.25,
        (random() - 0.5) * 0.7,
        0.86 + random() * 0.58,
        0.4 + random() * 0.24,
      );
      c.castShadow = false;
      c.receiveShadow = false;
    }
    clouds.push({
      g,
      x: cx,
      phase: random() * 6,
      speed: isLower ? 0.055 : 0.035,
    });
  });

  // Sunlit pollen motes -> glowing evening/aurora fireflies across the wide world
  const moteCount = mobile ? 40 : 84;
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
    const bx = (random() - 0.5) * 44;
    const by = 0.4 + random() * 8.2;
    const bz = (random() - 0.5) * 32;
    moteBase.push({
      x: bx,
      y: by,
      z: bz,
      phase: random() * Math.PI * 2,
      r: 0.35 + random() * 0.75,
    });
    motePositions[i * 3] = bx;
    motePositions[i * 3 + 1] = by;
    motePositions[i * 3 + 2] = bz;
  }
  moteGeo.setAttribute("position", new T.BufferAttribute(motePositions, 3));
  const moteMat = new T.PointsMaterial({
    color: "#fff4c9",
    size: 0.2,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  world.add(new T.Points(moteGeo, moteMat));

  // Distant stars
  const starCount = mobile ? 90 : 160;
  const starGeo = new T.BufferGeometry();
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPositions[i * 3] = (random() - 0.5) * 120;
    starPositions[i * 3 + 1] = 8 + random() * 38;
    starPositions[i * 3 + 2] = -26 - random() * 32;
  }
  starGeo.setAttribute("position", new T.BufferAttribute(starPositions, 3));
  const starMat = new T.PointsMaterial({
    color: C.cream,
    size: 0.16,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  world.add(new T.Points(starGeo, starMat));

  // Shooting stars / Meteor shower pool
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
      new T.CylinderGeometry(0.01, 0.095, 3.1, 6),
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
        -22 + random() * 36,
        14 + random() * 8,
        -16 - random() * 12,
      );
      m.vel.set(15 + random() * 7, -6.8 - random() * 3.5, 2 + random() * 3);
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
      0.16,
      0.05,
      0.24,
    );
    m.visible = false;
    m.castShadow = false;
    confetti.push({ m, velocity: new T.Vector3() });
  }

  const petalSparks: { m: T.Mesh; velocity: T.Vector3; life: number }[] = [];
  for (let i = 0; i < 20; i++) {
    const m = ball(world, C.gold, 0, -20, 0, 0.095, 0.055);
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
        Math.cos(a) * (1.4 + random() * 1.6) * speedScale,
        (2.1 + random() * 1.8) * speedScale,
        Math.sin(a) * (1.4 + random() * 1.6) * speedScale,
      );
      p.life = 1.15;
    });
  }

  // Parachute Seed Pod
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

  // Grand Celestial Sky Whale
  const whale = group(world, -38, 8.5, -7);
  whale.visible = false;
  ball(whale, C.teal, 0, 0, 0, 1.45, 1.18).scale.z = 3.35;
  ball(whale, C.cream, 0, -0.58, 0.1, 1.12, 0.62).scale.z = 2.7;
  const tail = group(whale, 0, 0.2, -3.15);
  for (const side of [-1, 1]) {
    const fin = ball(tail, C.teal, side * 0.78, 0.2, 0, 0.66, 0.13);
    fin.scale.z = 0.88;
    fin.rotation.y = side * 0.5;
    const flipper = ball(whale, C.teal, side * 1.24, -0.2, 0.1, 0.74, 0.12);
    flipper.scale.z = 1.15;
    flipper.rotation.z = side * -0.35;
    ball(whale, C.ink, side * 1.1, 0.05, 1.88, 0.11);
  }
  box(whale, C.brass, 0, 1.12, 0, 0.98, 0.13, 1.58, "brass");
  addLanternHalo(whale, 0, 1.38, 0, 2.9, "#ffd573", 0.9);
  const whaleSpout = group(whale, 0, 1.38, 1.08);
  for (let i = 0; i < 4; i++)
    ball(whaleSpout, C.white, (i - 1.5) * 0.16, i * 0.26, 0, 0.12 + i * 0.045);
  let whaleTime = -1;

  // Folded envelope + sparkle trail flying from Valley Post Office to destination
  const letter = group(world);
  letter.visible = false;
  box(letter, C.cream, 0, 0, 0, 0.6, 0.4, 0.05);
  mesh(cone, C.sand, letter, 0, 0.04, 0.04, 0.3, 0.2, 0.02).rotation.z = Math.PI;
  ball(letter, C.coral, 0, -0.02, 0.07, 0.06, 0.06);
  const letterTrail = Array.from({ length: 6 }, () => {
    const s = ball(world, C.cream, 0, -10, 0, 0.075);
    s.visible = false;
    s.castShadow = false;
    return s;
  });
  let letterTime = 4;
  const letterOrigin = new T.Vector3(homePos.x - 1.6, homePos.y + 1.8, homePos.z);
  const letterDestination = new T.Vector3();

  // Flower Planting System (Bounded pool of 36 lush blooms)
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

  function plant(point: T.Vector3, silent = false) {
    if (sprouts.length >= 36) {
      const oldest = sprouts.shift()!;
      oldest.g.removeFromParent();
      oldest.g.traverse((o) => {
        if (o instanceof T.Mesh && !sourceGeometries.has(o.geometry))
          o.geometry.dispose();
      });
    }
    const colorIndex = planted++ % bloomColors.length;
    const flowerColor = bloomColors[colorIndex];
    const flower = group(world, point.x, point.y, point.z);
    host.dataset.flowers = String(planted);
    host.dataset.flowerColor = bloomNames[colorIndex];

    cyl(flower, C.teal, 0, 0.36, 0, 0.03, 0.72);
    for (const side of [-1, 1]) {
      const leaf = ball(flower, C.leaf, side * 0.16, 0.26, 0, 0.16, 0.05);
      leaf.rotation.z = side * 0.45;
    }
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      ball(
        flower,
        flowerColor,
        Math.cos(a) * 0.26,
        0.74,
        Math.sin(a) * 0.26,
        0.22,
        0.08,
      );
    }
    ball(flower, C.gold, 0, 0.78, 0, 0.12, 0.09);
    flower.scale.setScalar(reduced.matches ? 1.22 : 0.01);
    sprouts.push({
      g: flower,
      scale: reduced.matches ? 1 : 0,
      phase: random() * Math.PI * 2,
    });

    burstSparks(new T.Vector3(point.x, point.y + 0.78, point.z), flowerColor);
    if (!silent) {
      options.sfx?.("bloom");
    }
  }

  function triggerContraption(placeIdx: number) {
    if (placeIdx < 0 || placeIdx >= places.length) return;
    contraptionTimers[placeIdx] = 2.8;
    const p = places[placeIdx];
    burstSparks(new T.Vector3(p.x, p.y + 2.2, p.z), p.color, 1.35);
    options.sfx?.("contraption");

    if (placeIdx === 3) {
      for (let b = 0; b < 3; b++) {
        const ang = random() * Math.PI * 2;
        plant(
          new T.Vector3(
            p.x - 0.55 + Math.cos(ang) * 1.25,
            p.y + 0.12,
            p.z + 0.75 + Math.sin(ang) * 1.15,
          ),
          true,
        );
      }
      options.sfx?.("bloom");
    } else if (placeIdx === 5) {
      trainBoost = 2.4;
      letterTime = 0;
      letterDestination.set(p.x, p.y + 2.4, p.z);
      options.sfx?.("train");
    } else if (placeIdx === 6) {
      launchMeteorShower(7);
    }
  }

  // =========================================================================
  // CAMERA, ORBIT + PAN CONTROLS, AIRSHIP PHYSICS & STATIC BATCHING
  // =========================================================================
  let time = 0,
    last = performance.now(),
    raf = 0,
    stopped = reduced.matches,
    reading = false,
    disposed = false,
    contextLost = false;

  let yaw = reduced.matches ? 0.06 : -0.26,
    targetYaw = 0.06,
    pitch = reduced.matches ? 0.68 : 0.82,
    targetPitch = 0.68,
    zoom = reduced.matches ? 1.0 : 0.86,
    zoomTarget = 1.0;

  let velocityYaw = 0,
    drag = false,
    panDrag = false,
    downX = 0,
    downY = 0,
    prevX = 0,
    prevY = 0,
    travel = 0;

  let parallaxX = 0,
    parallaxY = 0,
    pointerDirty = false;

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
  const tmpPt = new T.Vector3();
  const tmpAhead = new T.Vector3();
  const tmpSeedTarget = new T.Vector3();

  let needsRender = true;
  const startTime = performance.now();
  let avgFrameMs = 16.6;
  let slowSince = 0;
  let qualityTier: 0 | 1 | 2 = 0;
  host.dataset.quality = "high";
  let prevDrawCalls = "";

  let riding = false,
    piloting = false,
    rideTime = 0,
    boostTimer = 0,
    celebration = 0,
    ambientMeteorTimer = 5;
  const pilotKeys = { forward: 0, right: 0 };
  const airshipVel = new T.Vector3();
  const flybyCooldown = new Float32Array(places.length);

  const overviewCenter = new T.Vector3(0.2, 1.55, 0.2);
  const focusTarget = overviewCenter.clone(),
    focus = focusTarget.clone();
  const ray = new T.Raycaster(),
    pointer = new T.Vector2(),
    projection = new T.Vector3();

  // Soft painterly ground-light aura pools (NO rigid geometric torus circles!)
  const auraPlane = new T.PlaneGeometry(7.8, 7.8);
  sourceGeometries.add(auraPlane);
  const haloMat = new T.MeshBasicMaterial({
    map: glowTex,
    color: C.cream,
    transparent: true,
    opacity: 0.78,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const halo = new T.Mesh(auraPlane, haloMat);
  halo.rotation.x = -Math.PI / 2;
  halo.visible = false;
  world.add(halo);

  const hoverAuraMat = new T.MeshBasicMaterial({
    map: glowTex,
    color: C.cream,
    transparent: true,
    opacity: 0.62,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const hoverRing = new T.Mesh(auraPlane, hoverAuraMat);
  hoverRing.rotation.x = -Math.PI / 2;
  hoverRing.visible = false;
  world.add(hoverRing);

  // Exclude tiny wildlife, foliage, water, and bunting from shadow map pass
  for (const obj of [
    ...buntingFlags,
    ...riverDucks.map((d) => d.group),
    paperBoat,
    ...(cliffFox ? [cliffFox] : []),
    ...seagulls.map((s) => s.group),
    ...scholarOwls.map((o) => o.group),
    ...fallingLeaves.map((l) => l.mesh),
    ...koiFish.map((k) => k.group),
    ...butterflies.map((b) => b.group),
    ...hummingbirds.map((h) => h.group),
    ...canyonHawks.map((c) => c.group),
    ...wheatStalks.map((w) => w.group),
    ...waters.map((w) => w.object),
  ]) {
    disableShadows(obj);
  }

  // Batch static scenery per biome/structure while preserving all dynamic elements
  world.updateMatrixWorld(true);
  const cloudRoots = new Set<T.Object3D>(clouds.map((c) => c.g));
  for (const root of [
    home,
    balloon,
    ...placeGroups,
    routesAndRailRoot,
    ...clouds.map((c) => c.g),
  ]) {
    const isCloud = cloudRoots.has(root);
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
      batch.castShadow = !mobile && !isCloud;
      batch.receiveShadow = !mobile && !isCloud;
      root.add(batch);
    }
  }

  // Cached viewport & label metrics (ZERO DOM layout reads inside requestAnimationFrame!)
  let hostW = Math.max(host.clientWidth, 1);
  let hostH = Math.max(host.clientHeight, 1);
  let hostLeft = 0;
  let hostTop = 0;
  let labelHalfW = labels.map(() => 48);
  const prevLabelPos = labels.map(() => ({ x: -999, y: -999, vis: "" }));

  function cacheLayoutMetrics() {
    const rect = host.getBoundingClientRect();
    hostW = Math.max(rect.width, 1);
    hostH = Math.max(rect.height, 1);
    hostLeft = rect.left;
    hostTop = rect.top;
    labelHalfW = labels.map((l) => Math.max(l.offsetWidth / 2, 24));
  }

  function resize() {
    cacheLayoutMetrics();
    renderer.setSize(hostW, hostH);
    const aspect = hostW / hostH;
    const span =
      aspect < 0.75 ? 47.5 : aspect < 1 ? 51.5 : aspect < 1.4 ? 54.5 : 57.5;
    camera.left = -span / 2;
    camera.right = span / 2;
    camera.top = span / aspect / 2;
    camera.bottom = -span / aspect / 2;
    camera.updateProjectionMatrix();
    needsRender = true;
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
        "Reduced motion is active. Turn off reduced motion in system settings to fly.",
      );
      return false;
    }
    leaveIslandState();
    stopped = false;
    if (riding || piloting) {
      riding = false;
      piloting = false;
      airshipVel.set(0, 0, 0);
      zoomTarget = 1.0;
      focusTarget.copy(overviewCenter);
      host.dataset.flight = "landing";
      options.sfx?.("balloon-down");
      return false;
    }
    riding = true;
    piloting = false;
    rideTime = 0;
    focusTarget.set(balloon.position.x * 0.65, 2.8, balloon.position.z * 0.65);
    zoomTarget = 1.24;
    host.dataset.flight = "taking-off";
    options.sfx?.("balloon-up");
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
        if (balloon.position.y < 8.8) balloon.position.y = 8.8;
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
      riding || piloting ? balloon.position : balloonDockPos.clone();
    let targetX = homePos.x - 1.2,
      targetY = homePos.y + 0.16,
      targetZ = homePos.z,
      bestD = Math.hypot(origin.x - homePos.x, origin.z - homePos.z);
    places.forEach((p) => {
      const d = Math.hypot(origin.x - p.x, origin.z - p.z);
      if (d < bestD) {
        bestD = d;
        targetX = p.x;
        targetY = p.y + 0.16;
        targetZ = p.z;
      }
    });
    const jitterA = random() * Math.PI * 2;
    const jitterR = 0.75 + random() * 0.85;
    seedPodTarget.set(
      targetX + Math.cos(jitterA) * jitterR,
      targetY,
      targetZ + Math.sin(jitterA) * jitterR,
    );
    if (reduced.matches) {
      plant(seedPodTarget);
      return;
    }
    seedPod.position.set(origin.x, origin.y - 3.2, origin.z);
    seedPod.visible = true;
    seedPodActive = true;
    options.sfx?.("mail");
  }

  function panCameraBy(dxScreen: number, dyScreen: number) {
    const camYaw = yaw + 0.65;
    const rightX = Math.cos(camYaw);
    const rightZ = -Math.sin(camYaw);
    const fwdX = -Math.sin(camYaw);
    const fwdZ = -Math.cos(camYaw);
    const scale = 0.042 / Math.max(zoom, 0.7);
    focusTarget.x = T.MathUtils.clamp(
      focusTarget.x + (-dxScreen * rightX + dyScreen * fwdX) * scale,
      -21,
      21,
    );
    focusTarget.z = T.MathUtils.clamp(
      focusTarget.z + (-dxScreen * rightZ + dyScreen * fwdZ) * scale,
      -16,
      16,
    );
    needsRender = true;
  }

  // Multi-touch pinch zoom + Orbit (left-drag) + Pan (right-drag / Shift+drag)
  const activePointers = new Map<number, { x: number; y: number }>();
  let pinchStartDist = 0;
  let pinchStartZoom = 1;
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  canvas.addEventListener("pointerdown", (e) => {
    cacheLayoutMetrics();
    needsRender = true;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size === 2) {
      const pts = [...activePointers.values()];
      pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStartZoom = zoomTarget;
      drag = false;
      panDrag = false;
      return;
    }
    drag = true;
    panDrag = e.button === 2 || e.button === 1 || e.shiftKey;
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
        0.68,
        3.5,
      );
      travel = 99;
      needsRender = true;
      return;
    }
    if (drag) {
      const dx = e.clientX - prevX,
        dy = e.clientY - prevY;
      if (panDrag || e.shiftKey) {
        panCameraBy(dx, dy);
      } else {
        targetYaw -= dx * 0.0065;
        velocityYaw = -dx * 0.00085;
        targetPitch = T.MathUtils.clamp(targetPitch + dy * 0.0034, 0.34, 1.12);
      }
      prevX = e.clientX;
      prevY = e.clientY;
      travel = Math.max(
        travel,
        Math.hypot(e.clientX - downX, e.clientY - downY),
      );
      needsRender = true;
      if (riding) {
        riding = false;
        options.rideEnd();
      }
    } else if (!mobile) {
      updatePointerNDC(e.clientX, e.clientY);
      parallaxX = pointer.x * 0.03;
      parallaxY = pointer.y * 0.016;
      pointerDirty = true;
      needsRender = true;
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
      panDrag = false;
      host.classList.remove("dragging");
    }
  }
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("lostpointercapture", release);

  canvas.addEventListener("pointerup", (e) => {
    const wasPan = panDrag;
    release(e);
    if (travel > 7 || wasPan) return;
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
        trainBoost = 2.2;
        options.sfx?.("train");
      } else if (ud.action === "mail") {
        mailBounce = 1.5;
        options.sfx?.("mail");
      } else if (ud.action === "pip") {
        pipHop = 1.3;
        options.sfx?.("pip");
      }
      needsRender = true;
    } else {
      const soil = ray.intersectObjects(gardens, false)[0];
      if (soil) {
        plant(soil.point);
        needsRender = true;
      }
    }
  });

  const wheelHandler = (e: WheelEvent) => {
    e.preventDefault();
    const dy = T.MathUtils.clamp(e.deltaY, -120, 120);
    const factor = e.ctrlKey ? 0.0042 : 0.00095;
    zoomTarget = T.MathUtils.clamp(zoomTarget - dy * factor, 0.68, 3.5);
    needsRender = true;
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
  // MAIN ANIMATION LOOP — ADAPTIVE QUALITY GOVERNOR, ZERO ALLOCS
  // =========================================================================
  function animate(now: number) {
    if (disposed) return;
    raf = requestAnimationFrame(animate);
    const rawMs = now - last;
    const dt = Math.min(rawMs / 1000, 0.05);
    last = now;
    if (document.hidden || reading || contextLost) return;

    // Adaptive Quality Governor: steps down DPR/bumpMap/shadows if frame times lag
    if (!stopped && now - startTime > 1500 && rawMs > 0 && rawMs < 120) {
      avgFrameMs = avgFrameMs * 0.9 + rawMs * 0.1;
      if (qualityTier === 0 && avgFrameMs > 24) {
        if (slowSince === 0) slowSince = now;
        else if (now - slowSince > 1500) {
          qualityTier = 1;
          host.dataset.quality = "balanced";
          renderer.setPixelRatio(
            Math.min(devicePixelRatio, mobile ? 1.0 : 1.15),
          );
          matteMats.forEach((m) => {
            if (m.bumpMap) {
              m.bumpMap = null;
              m.needsUpdate = true;
            }
          });
          slowSince = 0;
          needsRender = true;
        }
      } else if (qualityTier === 1 && avgFrameMs > 30) {
        if (slowSince === 0) slowSince = now;
        else if (now - slowSince > 1500) {
          qualityTier = 2;
          host.dataset.quality = "performance";
          renderer.setPixelRatio(Math.min(devicePixelRatio, 1.0));
          sun.castShadow = false;
          renderer.shadowMap.enabled = false;
          slowSince = 0;
          needsRender = true;
        }
      } else {
        slowSince = 0;
      }
    }

    const activeHover =
      inside >= 0
        ? inside
        : externalHoverPlace >= 0
          ? externalHoverPlace
          : hoveredPlace;
    const presetCheck = SKY_PRESETS[currentMood];

    // Demand-driven sleep when paused: skip redundant WebGL renders once settled
    if (stopped && !needsRender) {
      const cameraSettled =
        Math.abs(targetYaw - yaw) < 1e-4 &&
        Math.abs(targetPitch - pitch) < 1e-4 &&
        Math.abs(zoomTarget - zoom) < 1e-4 &&
        focus.distanceToSquared(focusTarget) < 1e-6 &&
        Math.abs(velocityYaw) < 1e-5;
      const skySettled =
        Math.abs(presetCheck.nightFactor - skyCurrent.night) < 1e-3 &&
        Math.abs(presetCheck.auroraFactor - skyCurrent.aurora) < 1e-3 &&
        Math.abs(presetCheck.hemiInt - skyCurrent.hemiInt) < 1e-3 &&
        Math.abs(presetCheck.sunInt - skyCurrent.sunInt) < 1e-3;
      const hoverSettled = placeHoverLift.every(
        (v, idx) =>
          Math.abs((idx === activeHover && inside < 0 ? 0.36 : 0) - v) < 1e-3,
      );
      const sproutsSettled = sprouts.every((s) => 1 - s.scale < 1e-3);
      if (cameraSettled && skySettled && hoverSettled && sproutsSettled) {
        return;
      }
    }

    const smooth = reduced.matches ? 1 : 1 - Math.exp(-dt * 9.2);
    const skyLerp = reduced.matches ? 1 : 1 - Math.exp(-dt * 3.4);
    if (!stopped) time += dt;

    // Once-per-frame hover raycast against bounding spheres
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
        needsRender = true;
      }
    }

    if (!drag && !reduced.matches) {
      targetYaw += velocityYaw * dt * 60;
      velocityYaw *= Math.exp(-dt * 6.5);
    }

    if (boostTimer > 0) boostTimer = Math.max(0, boostTimer - dt);
    const boostMult = boostTimer > 0 ? 1.85 : 1;

    // Airship Autopilot Grand Archipelago Spline Tour (28s across all 7 biomes)
    if (riding && !stopped) {
      rideTime += dt * boostMult;
      const tourDuration = 28;
      const progress = Math.min(rideTime / tourDuration, 1);
      const prevBx = balloon.position.x;
      const prevBz = balloon.position.z;
      tourCurve.getPointAt(progress % 1, tmpPt);
      balloon.position.set(
        tmpPt.x,
        tmpPt.y + Math.sin(progress * Math.PI * 6) * 0.42,
        tmpPt.z,
      );
      const vx = (balloon.position.x - prevBx) / Math.max(dt, 0.001);
      const vz = (balloon.position.z - prevBz) / Math.max(dt, 0.001);
      if (Math.hypot(vx, vz) > 0.05) {
        balloon.rotation.y = Math.atan2(vx, vz);
      }
      balloon.rotation.z = Math.sin(progress * Math.PI * 4) * -0.09;

      focusTarget.set(
        balloon.position.x * 0.68,
        3.2,
        balloon.position.z * 0.68,
      );
      host.dataset.flight =
        rideTime < 2.0
          ? "taking-off"
          : rideTime > tourDuration - 2.0
            ? "landing"
            : "cruising";
      host.dataset.balloonPosition = balloon.position
        .toArray()
        .map((n) => n.toFixed(2))
        .join(",");
      targetYaw += dt * 0.16;
      targetPitch = 0.62 + Math.sin(rideTime * 0.35) * 0.05;

      const { nearestIdx, bestDist } = findNearestPlace(
        balloon.position.x,
        balloon.position.z,
      );
      if (bestDist < 5.6 && flybyCooldown[nearestIdx] <= 0) {
        flybyCooldown[nearestIdx] = 10;
        options.flybyStamp?.(nearestIdx);
      }
      options.flightTick?.(progress, nearestIdx, "autopilot");

      if (rideTime > tourDuration) {
        riding = false;
        zoomTarget = 1.0;
        focusTarget.copy(overviewCenter);
        options.rideEnd();
        options.sfx?.("balloon-down");
      }
    }

    // Airship Live Manual Piloting (WASD / Boost across the wide world)
    if (piloting && !stopped) {
      const camYaw = yaw + 0.65;
      const fwdX = -Math.sin(camYaw);
      const fwdZ = -Math.cos(camYaw);
      const rightX = Math.cos(camYaw);
      const rightZ = -Math.sin(camYaw);

      const moveX = fwdX * pilotKeys.forward + rightX * pilotKeys.right;
      const moveZ = fwdZ * pilotKeys.forward + rightZ * pilotKeys.right;
      const mag = Math.hypot(moveX, moveZ) || 1;
      const topSpeed = 12.2 * boostMult;

      if (pilotKeys.forward !== 0 || pilotKeys.right !== 0) {
        airshipVel.x += ((moveX / mag) * topSpeed - airshipVel.x) * dt * 4.8;
        airshipVel.z += ((moveZ / mag) * topSpeed - airshipVel.z) * dt * 4.8;
      } else {
        airshipVel.multiplyScalar(Math.exp(-dt * 3.4));
      }

      balloon.position.x = T.MathUtils.clamp(
        balloon.position.x + airshipVel.x * dt,
        -24.5,
        24.5,
      );
      balloon.position.z = T.MathUtils.clamp(
        balloon.position.z + airshipVel.z * dt,
        -18.5,
        18.5,
      );
      balloon.position.y =
        9.4 + Math.sin(time * 1.4) * 0.32 + (boostTimer > 0 ? 0.55 : 0);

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
        balloon.position.x * 0.78,
        3.2,
        balloon.position.z * 0.78,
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
      if (bestDist < 5.6 && flybyCooldown[nearestIdx] <= 0) {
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
        Math.min(1, speedHoriz / 12.2),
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
      focus.x + Math.sin(effYaw) * Math.cos(effPitch) * 62,
      focus.y + Math.sin(effPitch) * 62,
      focus.z + Math.cos(effYaw) * Math.cos(effPitch) * 62,
    );
    camera.lookAt(focus);
    if (Math.abs(camera.zoom - zoom) > 1e-5) {
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    }

    // Airship Dock Float & Propeller Spin
    if (!riding && !piloting) {
      balloon.position.lerp(
        balloonDock.set(
          balloonDockPos.x,
          balloonDockPos.y + Math.sin(time * 0.65) * 0.26,
          balloonDockPos.z,
        ),
        smooth * 0.85,
      );
      balloon.rotation.x *= 0.9;
      balloon.rotation.z = Math.sin(time * 0.45) * 0.038;
      if (balloon.position.distanceTo(balloonDock) < 0.25) {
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
      tmpSeedTarget.set(seedPodTarget.x, seedPod.position.y, seedPodTarget.z);
      seedPod.position.lerp(tmpSeedTarget, dt * 3);
      seedPod.position.y -= dt * 5.2;
      seedPod.rotation.y += dt * 2.5;
      seedPod.rotation.z = Math.sin(time * 5) * 0.18;
      if (seedPod.position.y <= seedPodTarget.y + 0.2) {
        seedPodActive = false;
        seedPod.visible = false;
        plant(seedPodTarget);
      }
    }

    // Drifting wind streams
    if (!reduced.matches) {
      windRibbons.forEach((wr) => {
        wr.mesh.position.x = Math.sin(time * 0.22 + wr.phase) * 1.8;
        wr.mesh.position.y = Math.sin(time * 0.65 + wr.phase) * 0.24;
      });
    }

    // Island buoyancy & contraption timers
    placeGroups.forEach((g, i) => {
      if (contraptionTimers[i] > 0) {
        contraptionTimers[i] = Math.max(0, contraptionTimers[i] - dt);
      }
      const targetLift = i === activeHover && inside < 0 ? 0.36 : 0;
      placeHoverLift[i] += (targetLift - placeHoverLift[i]) * smooth * 1.4;
      const bob = reduced.matches ? 0 : Math.sin(time * 0.72 + i * 1.25) * 0.11;
      g.position.y = placeBaseY[i] + placeHoverLift[i] + bob;
    });

    // Route sparks & Alpine Gondola Cabin
    bridgeSparks.forEach((bs) => {
      const route = routeCurves[bs.routeIdx];
      const highlighted = route.places.some(
        (idx) => idx === activeHover || contraptionTimers[idx] > 0,
      );
      const visible =
        !reduced.matches && (highlighted || skyCurrent.night > 0.25);
      bs.mesh.visible = visible;
      if (!visible) return;
      const speed = highlighted ? 0.42 : 0.15;
      const u = (time * speed + bs.offset + bs.routeIdx * 0.19) % 1;
      route.curve.getPointAt(u, tmpPt);
      bs.mesh.position.copy(tmpPt);
      bs.mesh.scale.setScalar(highlighted ? 0.13 : 0.07);
    });
    if (cableCar && cableCarCurve && !reduced.matches) {
      const uCab = 0.08 + (Math.sin(time * 0.32) * 0.5 + 0.5) * 0.84;
      cableCarCurve.getPointAt(uCab, tmpPt);
      const sag = Math.sin(uCab * Math.PI) * -0.35;
      cableCar.position.set(tmpPt.x, tmpPt.y + 0.82 + sag, tmpPt.z);
      cableCar.rotation.z = Math.cos(time * 0.32) * 0.06;
    }

    // Organic soft light-pool aura under hovered / active island
    if (activeHover >= 0 && inside < 0) {
      const pg = placeGroups[activeHover];
      hoverRing.visible = true;
      hoverRing.position.set(pg.position.x, pg.position.y + 0.18, pg.position.z);
      const pulse = 1 + Math.sin(time * 4.2) * 0.05;
      hoverRing.scale.set(pulse, pulse, 1);
      hoverAuraMat.color.set(places[activeHover].color);
    } else {
      hoverRing.visible = false;
    }

    if (halo.visible && inside >= 0) {
      const pg = placeGroups[inside];
      halo.position.set(pg.position.x, pg.position.y + 0.2, pg.position.z);
      const hp = 1 + Math.sin(time * 2.6) * 0.04;
      halo.scale.set(hp, hp, 1);
    }

    if (!reduced.matches) {
      floaters.forEach((f) => {
        f.obj.position.y = f.baseY + Math.sin(time * f.speed + f.phase) * f.amp;
      });
    }

    // =======================================================================
    // LIVING BIOME FAUNA & FOLIAGE ANIMATIONS
    // =======================================================================
    // Central Valley: Pip, River Ducks, Paper Boat, Weathervane & Smoke
    if (pipHop > 0) {
      pipHop = Math.max(0, pipHop - dt * 1.7);
      const arc = Math.sin(pipHop * Math.PI);
      pip.position.y = 0.22 + Math.abs(arc) * 0.8;
      pip.rotation.y += dt * 9.5;
    } else {
      pip.position.y = 0.22;
      pip.rotation.y = Math.sin(time * 0.4) * 0.7;
    }
    if (mailBounce > 0) {
      mailBounce = Math.max(0, mailBounce - dt * 1.4);
      mailFlag.rotation.x = Math.sin(mailBounce * Math.PI * 3) * 0.58;
    } else {
      mailFlag.rotation.x = 0.55;
    }
    riverDucks.forEach((d, idx) => {
      const u = (Math.sin(time * 0.42 + d.phase) * 0.5 + 0.5) * 0.7 + idx * 0.22;
      const dz = -1.35 + u * 2.6;
      const dx = 0.58 + Math.sin(u * Math.PI * 1.8) * 0.16;
      d.group.position.set(dx, 0.15 + Math.sin(time * 3 + idx) * 0.012, dz);
      d.group.rotation.y = Math.cos(time * 0.42 + d.phase) >= 0 ? 0 : Math.PI;
    });
    paperBoat.position.set(
      0.56 + Math.sin(time * 0.8) * 0.12,
      0.15 + Math.sin(time * 2.8) * 0.015,
      1.35 + Math.cos(time * 0.65) * 0.35,
    );
    paperBoat.rotation.y = Math.sin(time * 0.65) * 0.4;
    weathervane.rotation.y = Math.sin(time * 0.5) * 0.7 + time * 0.18;
    clockMinute.rotation.z = -time * 0.28;
    clockHour.rotation.z = -time * 0.045;
    buntingFlags.forEach((f, idx) => {
      f.rotation.x = Math.sin(time * 2.7 + idx * 0.55) * 0.17;
    });
    chimneySmoke.forEach((m, idx) => {
      const age = (time * 0.34 + idx / chimneySmoke.length) % 1;
      m.position.set(
        -2.35 + Math.sin(age * 4 + idx) * 0.14 + age * 0.32,
        2.58 + age * 1.55,
        -0.75 + age * 0.15,
      );
      m.scale.setScalar(0.06 + age * 0.16);
      m.visible = age < 0.88;
    });

    // 01 Watchtower: Wheeling Seagulls + Trotting Cliff Fox + Lighthouse Beam
    seagulls.forEach((sg, idx) => {
      const a = time * 0.58 + sg.phase;
      sg.group.position.set(
        Math.cos(a) * sg.radius,
        sg.y + Math.sin(time * 1.2 + idx) * 0.28,
        Math.sin(a) * sg.radius * 0.85,
      );
      sg.group.rotation.y = -a;
      sg.group.rotation.z = 0.22;
      const flap = Math.sin(time * 6.5 + sg.phase) * 0.38;
      sg.lw.rotation.z = flap;
      sg.rw.rotation.z = -flap;
    });
    if (cliffFox && !reduced.matches) {
      const fa = time * 0.75;
      const fx = -0.35 + Math.sin(fa) * 0.85;
      const fz = 1.25 + Math.cos(fa * 2) * 0.22;
      cliffFox.position.set(fx, 0.2 + Math.abs(Math.sin(time * 6)) * 0.05, fz);
      cliffFox.rotation.y = Math.cos(fa) >= 0 ? Math.PI / 2 : -Math.PI / 2;
    }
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
    if (pennantFlag) pennantFlag.rotation.y = Math.sin(time * 3.9) * 0.3;

    // 02 Paper Library & 03 Dream Studio: Owls, Falling Leaves/Sakura & Koi Fish!
    scholarOwls.forEach((ow) => {
      if (ow.perched) {
        ow.group.rotation.y = Math.sin(time * 0.85) * 0.65;
        const flutter = Math.max(0, Math.sin(time * 2.2)) * 0.25;
        ow.lw.rotation.z = 0.55 - flutter;
        ow.rw.rotation.z = -0.55 + flutter;
      } else {
        const oa = time * 0.65 + ow.phase;
        ow.group.position.set(
          Math.sin(oa) * 1.65,
          2.25 + Math.sin(oa * 2) * 0.28,
          0.65 + Math.cos(oa) * 1.15,
        );
        ow.group.rotation.y = Math.atan2(Math.cos(oa) * 1.65, -Math.sin(oa) * 1.15);
        const flap = Math.sin(time * 8.5) * 0.52;
        ow.lw.rotation.z = flap;
        ow.rw.rotation.z = -flap;
      }
    });
    if (!reduced.matches) {
      fallingLeaves.forEach((lf, idx) => {
        const cycle = (time * (lf.sakura ? 0.24 : 0.28) + lf.phase) % 1;
        lf.mesh.position.set(
          lf.baseX + Math.sin(cycle * 6 + idx) * 0.42,
          lf.topY - cycle * 1.85,
          lf.baseZ + Math.cos(cycle * 5 + idx) * 0.36,
        );
        lf.mesh.rotation.set(cycle * 4, cycle * 5, Math.sin(time * 3 + idx) * 0.5);
      });
    }
    koiFish.forEach((k) => {
      const ka = time * k.speed + k.phase;
      const kx = 0.35 + Math.cos(ka) * k.rx;
      const kz = 0.55 + Math.sin(ka) * k.rz;
      k.group.position.set(kx, 0.01, kz);
      k.group.rotation.y = Math.atan2(-Math.sin(ka) * k.rx, Math.cos(ka) * k.rz);
      k.tail.rotation.y = Math.sin(time * 12 + k.phase) * 0.45;
    });

    const libBoost = contraptionTimers[1] > 0 ? 3.4 : 1;
    flyingPages.forEach((fp, idx) => {
      const a = fp.angle + time * (0.48 + idx * 0.09) * libBoost;
      const liftExtra =
        contraptionTimers[1] > 0
          ? Math.sin((contraptionTimers[1] / 2.8) * Math.PI) * 1.15
          : 0;
      fp.group.position.set(
        -0.2 + Math.cos(a) * fp.radius,
        fp.baseY + liftExtra + Math.sin(time * 2.0 + idx * 1.7) * 0.22,
        -0.2 + Math.sin(a) * fp.radius,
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
          -0.73 + Math.sin(u * Math.PI * 2) * 0.38,
          0.23 + Math.abs(Math.sin(u * Math.PI * 2)) * 0.85,
          -0.08 + Math.sin(u * Math.PI) * 0.38,
        );
        stageKnight.rotation.y = u * Math.PI * 2;
      } else {
        stageKnight.position.set(-0.73, 0.23, -0.08);
        stageKnight.rotation.y = Math.sin(time * 0.5) * 0.25;
      }
    }

    // 04 Forecast Garden: Hovering Hummingbirds + Butterflies
    hummingbirds.forEach((hb, idx) => {
      const slot = Math.floor((time * 0.55 + hb.phase) % hb.targets.length);
      const tgt = hb.targets[slot];
      hb.group.position.lerp(
        tmpVec.set(
          tgt.x + Math.sin(time * 3 + idx) * 0.15,
          tgt.y + 0.32 + Math.sin(time * 5 + idx) * 0.06,
          tgt.z - 0.18,
        ),
        dt * 4.2,
      );
      hb.group.rotation.y = Math.sin(time * 1.8 + idx) * 0.4;
      const buzz = Math.sin(time * 34 + idx) * 0.82;
      hb.lw.rotation.z = buzz;
      hb.rw.rotation.z = -buzz;
    });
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

    // 05 Number Mill: Soaring Canyon Hawks + Swaying Wheat
    canyonHawks.forEach((hk, idx) => {
      const ha = -time * 0.42 + hk.phase;
      hk.group.position.set(
        Math.cos(ha) * hk.radius,
        hk.y + Math.sin(time * 0.8 + idx) * 0.32,
        Math.sin(ha) * hk.radius * 0.82,
      );
      hk.group.rotation.y = -ha + Math.PI;
      hk.group.rotation.z = -0.22;
    });
    wheatStalks.forEach((ws) => {
      ws.group.rotation.z = Math.sin(time * 2.4 + ws.phase) * 0.14;
    });

    // 06 Journey Station & 07 Medal Observatory: Stag, Mountain Goat & Instruments
    if (highlandStagHead) {
      highlandStagHead.rotation.y = Math.sin(time * 0.55) * 0.45;
    }
    if (mountainGoat && !reduced.matches) {
      const hopPhase = (time * 0.9) % (Math.PI * 2);
      const jump = Math.max(0, Math.sin(hopPhase * 2));
      mountainGoat.position.set(
        -1.95 + Math.sin(hopPhase) * 0.35,
        0.36 + jump * 0.28,
        0.75 + Math.cos(hopPhase) * 0.28,
      );
      mountainGoat.rotation.y = hopPhase + Math.PI / 2;
    }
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

    // Flying letter + sparkle trail from Central Valley Post Office
    if (letterTime < 2.1 && !stopped) {
      letterTime += dt;
      const t = Math.min(letterTime / 2.1, 1);
      letter.visible = t < 1;
      letter.position.set(
        T.MathUtils.lerp(letterOrigin.x, letterDestination.x, t),
        T.MathUtils.lerp(letterOrigin.y, letterDestination.y, t) +
          Math.sin(t * Math.PI) * 5.2,
        T.MathUtils.lerp(letterOrigin.z, letterDestination.z, t),
      );
      letter.rotation.set(-0.2, yaw + 0.65, Math.sin(t * 8) * 0.2);
      letterTrail.forEach((sp, idx) => {
        const st = t - (idx + 1) * 0.045;
        sp.visible = t < 1 && st > 0;
        if (sp.visible) {
          sp.position.set(
            T.MathUtils.lerp(letterOrigin.x, letterDestination.x, st),
            T.MathUtils.lerp(letterOrigin.y, letterDestination.y, st) +
              Math.sin(st * Math.PI) * 5.2,
            T.MathUtils.lerp(letterOrigin.z, letterDestination.z, st),
          );
          sp.scale.setScalar(Math.max(0.02, (1 - idx / 6) * 0.085));
        }
      });
    } else {
      letterTrail.forEach((sp) => (sp.visible = false));
    }

    // Sky Whale
    if (whaleTime >= 0 && !stopped) {
      whaleTime += dt;
      whale.visible = whaleTime < 34;
      whale.position.set(
        -34 + whaleTime * 2.1,
        8.2 + Math.sin(whaleTime * 0.55) * 0.68,
        -6 + Math.sin(whaleTime * 0.18) * 2.6,
      );
      whale.rotation.y = Math.PI / 2;
      whale.rotation.z = Math.sin(whaleTime * 0.55) * 0.06;
      tail.rotation.x = Math.sin(whaleTime * 1.9) * 0.32;
    }

    // Express Steam Train along Winding Inter-Island Sky-Railway!
    if (trainBoost > 0) trainBoost = Math.max(0, trainBoost - dt * 0.85);
    if (!stopped) {
      trainProgress = (trainProgress + dt * (0.042 + trainBoost * 0.055)) % 1;
    }
    train.forEach((w, idx) => {
      const u = (trainProgress - idx * 0.021 + 1) % 1;
      skyRailCurve.getPointAt(u, tmpPt);
      skyRailCurve.getPointAt((u + 0.006) % 1, tmpAhead);
      w.position.copy(tmpPt);
      w.lookAt(tmpAhead);
    });
    smoke.forEach((m, idx) => {
      const age = (time * (0.78 + trainBoost * 0.6) + idx / 8) % 1;
      const uSmoke = (trainProgress - age * 0.032 + 1) % 1;
      skyRailCurve.getPointAt(uSmoke, tmpPt);
      m.position.set(tmpPt.x, tmpPt.y + 1.05 + age * 2.1, tmpPt.z);
      m.scale.setScalar(0.09 + age * 0.32);
      m.visible = age < 0.87;
    });

    clouds.forEach(({ g, x, phase, speed }) => {
      g.position.x = x + Math.sin(time * speed + phase) * 1.6;
    });
    waters.forEach((w) => {
      w.object.position.y = w.base + Math.sin(time * 3.0 + w.length) * 0.14;
    });
    mistBalls.forEach((mb) => {
      const s = mb.baseScale * (1 + Math.sin(time * 2.4 + mb.phase) * 0.13);
      mb.object.scale.set(s, s * 0.72, s);
    });

    // Fireflies / Pollen motes (skip GPU vertex uploads when paused)
    if (!reduced.matches && !stopped) {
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
    moteMat.size = 0.18 + skyCurrent.night * 0.12;
    moteMat.color.setRGB(
      1 - skyCurrent.aurora * 0.35,
      0.96 - skyCurrent.night * 0.08 + skyCurrent.aurora * 0.04,
      0.8 - skyCurrent.night * 0.42 + skyCurrent.aurora * 0.35,
    );

    // Ambient shooting stars in evening / aurora
    if (skyCurrent.night > 0.65 && !stopped && !reduced.matches) {
      ambientMeteorTimer -= dt;
      if (ambientMeteorTimer <= 0) {
        ambientMeteorTimer = 4.5 + random() * 5.5;
        const idle = meteors.find((m) => m.life <= 0);
        if (idle) {
          idle.life = 1.1;
          idle.maxLife = 1.1;
          idle.group.position.set(
            -18 + random() * 26,
            16 + random() * 5,
            -16 - random() * 8,
          );
          idle.vel.set(16, -7, 2);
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
    windMat.opacity = 0.13 + skyCurrent.aurora * 0.16;

    glowWindowMat.emissiveIntensity = 0.18 + skyCurrent.night * 2.15;
    beaconGlowMat.emissiveIntensity = 0.34 + skyCurrent.night * 2.15;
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

    renderer.render(scene, camera);
    needsRender = false;
    const dc = String(renderer.info.render.calls);
    if (prevDrawCalls !== dc) {
      prevDrawCalls = dc;
      host.dataset.drawCalls = dc;
    }

    // Projected jewel landmark pins
    for (let i = 0; i < places.length; i++) {
      const p = places[i];
      const pg = placeGroups[i];
      projection
        .set(p.x, pg.position.y + [5.2, 3.6, 4.1, 3.8, 4.2, 3.5, 3.8][i], p.z)
        .project(camera);
      const label = labels[i];
      const half = labelHalfW[i];
      const marginX = mobile ? 26 : half + 12;
      const marginYTop = mobile ? 56 : 56;
      const marginYBottom = mobile ? 78 : 76;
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
        inside !== i &&
        projection.z < 1 &&
        Math.abs(projection.x) < 0.97 &&
        Math.abs(projection.y) < 0.94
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
      "The 3D sky world is taking a breather. Every project, metric and note remains open in the Field Guide.";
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
      focusTarget.set(p.x, p.y + 0.95, p.z);
      targetYaw = p.cameraYaw;
      targetPitch = 0.56;
      velocityYaw = 0;
      zoomTarget = mobile ? 2.95 : 2.85;
      needsRender = true;
    },
    home() {
      leaveIslandState();
      halo.visible = false;
      focusTarget.copy(overviewCenter);
      targetYaw = 0.06;
      targetPitch = 0.68;
      zoomTarget = 1.0;
      velocityYaw = 0;
      riding = false;
      piloting = false;
      airshipVel.set(0, 0, 0);
      options.rideEnd();
      needsRender = true;
    },
    pan: panCameraBy,
    highlight(index: number) {
      externalHoverPlace = index;
      needsRender = true;
    },
    triggerContraption(index: number) {
      needsRender = true;
      triggerContraption(index);
    },
    ride() {
      needsRender = true;
      return startRide();
    },
    pilot(forward: number, right: number) {
      needsRender = true;
      engageManualPilot(forward, right);
    },
    boost() {
      needsRender = true;
      boostAirship();
    },
    dropSeed() {
      needsRender = true;
      dropAirshipSeed();
    },
    isRiding: () => riding || piloting,
    setMood(mood: SkyMood) {
      currentMood = mood;
      needsRender = true;
    },
    getMood: () => currentMood,
    night(value: boolean) {
      currentMood = value ? "evening" : "day";
      needsRender = true;
    },
    summonMeteors() {
      needsRender = true;
      launchMeteorShower(7);
    },
    run(value: boolean) {
      stopped = !value;
      needsRender = true;
      if (!value && (riding || piloting)) {
        riding = false;
        piloting = false;
        options.rideEnd();
      }
    },
    pause(value: boolean) {
      reading = value;
      if (!value) needsRender = true;
    },
    plant() {
      riding = false;
      piloting = false;
      options.rideEnd();
      const p =
        inside >= 0
          ? places[inside]
          : { x: homePos.x - 1.2, y: homePos.y, z: homePos.z };
      const a = yaw + 0.65 + (random() - 0.5) * 0.85;
      const r = inside >= 0 ? 1.45 : 1.85;
      plant(
        new T.Vector3(p.x + Math.sin(a) * r, p.y + 0.22, p.z + Math.cos(a) * r),
      );
      needsRender = true;
    },
    celebrate() {
      needsRender = true;
      if (reduced.matches) return;
      whaleTime = 0;
      celebration = 5.5;
      launchMeteorShower(6);
      confetti.forEach(({ m, velocity: v }) => {
        m.position.set(homePos.x, 8.2, homePos.z);
        m.visible = true;
        v.set(
          (random() - 0.5) * 11,
          2.6 + random() * 4.5,
          (random() - 0.5) * 11,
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
        if (
          o instanceof T.Mesh ||
          o instanceof T.Points ||
          o instanceof T.Sprite
        ) {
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
      renderer.dispose();
      sourceGeometries.forEach((g) => g.dispose());
    },
  };
}

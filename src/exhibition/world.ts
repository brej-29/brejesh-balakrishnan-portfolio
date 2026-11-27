import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { places } from "./places";

type Options = {
  visit: (place: number) => void;
  message: (text: string) => void;
  rideEnd: () => void;
  hover?: (place: number) => void;
  flightTick?: (progress: number, nearestPlace: number) => void;
  sfx?: (
    kind:
      | "bloom"
      | "train"
      | "pip"
      | "mail"
      | "balloon-up"
      | "balloon-down"
      | "hover",
  ) => void;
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
      const v = 112 + ((s >>> 24) % 36);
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

/** A handcrafted, procedural toy archipelago. Zero external model downloads. */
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
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.25 : 1.75));
  renderer.shadowMap.enabled = !mobile;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  host.append(renderer.domElement);
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");

  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-20, 20, 16, -16, 0.1, 160);

  // Warm three-point daylight rig + soft sky bounce
  const hemisphere = new T.HemisphereLight(0xfff7e2, 0x5d8d8b, 2.75);
  scene.add(hemisphere);

  const sun = new T.DirectionalLight(0xffebc2, 4.3);
  sun.position.set(-16, 28, 14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -24,
    right: 24,
    top: 24,
    bottom: -24,
    far: 85,
  });
  sun.shadow.normalBias = 0.055;
  sun.shadow.bias = -0.00014;
  scene.add(sun);

  const rim = new T.DirectionalLight(0xcfe9ff, 1.65);
  rim.position.set(14, 10, -18);
  scene.add(rim);

  const warmBounce = new T.DirectionalLight(0xffd2a6, 0.75);
  warmBounce.position.set(4, -12, 12);
  scene.add(warmBounce);

  const world = new T.Group();
  scene.add(world);

  const paperBump = createPaperBumpTexture();
  const mats = new Map<string, T.MeshStandardMaterial>();
  function material(color: string, finish: "matte" | "brass" | "water" = "matte") {
    const key = `${color}:${finish}`;
    if (!mats.has(key)) {
      if (finish === "brass") {
        mats.set(
          key,
          new T.MeshStandardMaterial({
            color,
            roughness: 0.32,
            metalness: 0.45,
          }),
        );
      } else if (finish === "water") {
        mats.set(
          key,
          new T.MeshStandardMaterial({
            color,
            roughness: 0.16,
            metalness: 0.08,
            transparent: true,
            opacity: 0.84,
          }),
        );
      } else {
        mats.set(
          key,
          new T.MeshStandardMaterial({
            color,
            roughness: 0.86,
            bumpMap: paperBump,
            bumpScale: 0.014,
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
    teal: "#2f7769",
    mint: "#7eb697",
    grass: "#95b889",
    sand: "#eed6a7",
    rock: "#ba8163",
    pink: "#e0ab89",
    ink: "#2f4b50",
    gold: "#ebb04c",
    brass: "#e3a740",
    blue: "#5eb3c4",
    white: "#fff8e4",
    lilac: "#a184ae",
    leaf: "#4e8d6d",
  };

  const sphere = new T.SphereGeometry(1, 14, 10);
  const cube = new RoundedBoxGeometry(1, 1, 1, 2, 0.08);
  const cone = new T.ConeGeometry(1, 1, 14);
  const cylinder = new T.CylinderGeometry(1, 1, 1, 32);
  const sourceGeometries = new Set<T.BufferGeometry>([
    sphere,
    cube,
    cone,
    cylinder,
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
    m.castShadow = true;
    m.receiveShadow = true;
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

  let seed = 29;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const pickables: T.Object3D[] = [];
  const gardens: T.Object3D[] = [];
  const windows: T.Mesh[] = [];
  const marqueeBulbs: T.Mesh[] = [];
  const lanterns: T.PointLight[] = [];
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
      emissiveIntensity: 0.16,
      roughness: 0.45,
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
    ball(t, color, 0, 1.2, 0, 0.56, 0.82);
    ball(t, color, 0.25, 1.66, 0, 0.43, 0.62);
    ball(t, color, -0.26, 1.46, 0.1, 0.41, 0.56);
    return t;
  }

  function island(x: number, y: number, z: number, r: number) {
    const g = group(world, x, y, z);
    mesh(new T.CylinderGeometry(r, r * 0.85, 0.65, 48), C.sand, g, 0, -0.35);
    mesh(
      new T.CylinderGeometry(r * 0.87, r * 0.44, 1.65, 14),
      C.rock,
      g,
      0,
      -1.35,
    );
    mesh(
      new T.CylinderGeometry(r * 0.45, r * 0.09, 1.25, 10),
      C.pink,
      g,
      0.12,
      -2.7,
    );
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
    // Floating companion pebbles beneath each island for Ghibli weightlessness
    for (let k = 0; k < 2; k++) {
      const a = random() * Math.PI * 2;
      const dist = r * (0.72 + random() * 0.42);
      const py = -2.2 - random() * 1.1;
      const pebble = group(g, Math.cos(a) * dist, py, Math.sin(a) * dist);
      ball(pebble, k ? C.pink : C.rock, 0, 0, 0, 0.22 + random() * 0.14, 0.17);
      if (k === 0) ball(pebble, C.grass, 0, 0.12, 0, 0.18, 0.08);
      floaters.push({
        obj: pebble,
        baseY: py,
        amp: 0.16 + random() * 0.1,
        speed: 0.9 + random() * 0.5,
        phase: random() * Math.PI * 2,
      });
    }
    return g;
  }

  // Central Hub: Elsewhere Post Office & Courtyard
  const home = island(0, 0.4, 0, 5.1);

  function trackRadius(a: number) {
    return 4.12 + Math.sin(a * 3 + 0.4) * 0.3 + Math.cos(a * 2) * 0.12;
  }
  function trackPoint(a: number) {
    const r = trackRadius(a);
    return new T.Vector3(Math.sin(a) * r, 0, Math.cos(a) * r);
  }
  cyl(home, C.sand, 0, 0.13, 0, 4.7, 0.08);
  cyl(home, C.grass, 0, 0.18, 0, 3.6, 0.08);

  for (const r of [4.03, 4.35]) {
    const rail = mesh(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(
          Array.from({ length: 160 }, (_, i) => {
            const a = (i / 160) * Math.PI * 2;
            const radius = trackRadius(a) + r - 4.19;
            return new T.Vector3(Math.sin(a) * radius, Math.cos(a) * radius, 0);
          }),
          true,
        ),
        160,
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
  for (let i = 0; i < 86; i++) {
    const a = (i * Math.PI * 2) / 86;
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
  box(post, C.cream, 0, 0.8, 0, 2.25, 1.6, 1.8);
  const roof = mesh(
    new T.CylinderGeometry(0, 1.82, 1.02, 4),
    C.coral,
    post,
    0,
    1.96,
  );
  roof.rotation.y = Math.PI / 4;
  // Cozy terracotta chimney
  box(post, C.rock, -0.75, 1.95, -0.45, 0.34, 0.82, 0.34);
  box(post, C.cream, -0.75, 2.38, -0.45, 0.42, 0.08, 0.42);
  // Brass weathervane atop Post Office roof
  const weathervane = group(post, 0, 2.52, 0);
  cyl(weathervane, C.brass, 0, 0.16, 0, 0.024, 0.38, "brass");
  box(weathervane, C.brass, 0, 0.32, 0, 0.56, 0.035, 0.035, "brass");
  mesh(cone, C.gold, weathervane, 0.3, 0.32, 0, 0.08, 0.14, 0.04, "brass").rotation.z =
    -Math.PI / 2;
  box(weathervane, C.coral, -0.24, 0.32, 0, 0.14, 0.11, 0.03);

  box(post, C.coral, 0, 0.38, 0.93, 0.48, 0.75, 0.08);
  glowWindow(post, -0.7, 0.95, 0.93, 0.43, 0.53);
  glowWindow(post, 0.7, 0.95, 0.93, 0.43, 0.53);
  box(post, C.teal, 0, 1.35, 1.2, 2.5, 0.12, 0.8);
  for (const x of [-1.1, 1.1]) cyl(post, C.cream, x, 0.7, 1.48, 0.055, 1.4);
  box(post, C.sand, 0, 0, 1.5, 2.5, 0.12, 1.3);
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
  mailbox.userData.action = "mail";
  pickables.push(mailbox);
  let mailBounce = 0;

  tree(home, -2, -1.2, 1.35);
  tree(home, 2.3, -1.8, 1.1, C.mint);
  tree(home, -2.6, 1.1, 0.8, C.mint);

  const porchLight = new T.PointLight(0xffba62, 0, 8, 1.4);
  porchLight.position.set(0.6, 1.6, 1.25);
  home.add(porchLight);
  lanterns.push(porchLight);

  // Courtyard pond with lily pads and a miniature cruising paper boat!
  const pond = cyl(home, C.blue, 2.1, 0.25, 1.5, 0.74, 0.05, "water");
  pond.scale.z *= 0.72;
  for (let i = 0; i < 9; i++) {
    const a = (i * Math.PI * 2) / 9;
    ball(
      home,
      C.sand,
      2.1 + Math.cos(a) * 0.75,
      0.26,
      1.5 + Math.sin(a) * 0.52,
      0.14,
      0.08,
    );
  }
  cyl(home, C.leaf, 1.75, 0.29, 1.42, 0.14, 0.02);
  cyl(home, C.mint, 2.42, 0.29, 1.62, 0.11, 0.02);
  const paperBoat = group(home, 2.1, 0.31, 1.5);
  box(paperBoat, C.white, 0, 0.03, 0, 0.24, 0.06, 0.12);
  mesh(cone, C.cream, paperBoat, 0, 0.13, 0, 0.08, 0.16, 0.04);

  // Post office facade clock
  const clock = cyl(post, C.cream, 0, 1.95, 0.91, 0.24, 0.05);
  clock.rotation.x = Math.PI / 2;
  const clockMinute = group(post, 0, 1.95, 0.95);
  box(clockMinute, C.ink, 0, 0.055, 0, 0.025, 0.12, 0.02);
  const clockHour = group(post, 0, 1.95, 0.96);
  box(clockHour, C.coral, 0.045, 0, 0, 0.09, 0.025, 0.02);

  // Pip, the postmaster — hops joyfully on click!
  const pip = group(home, -1.1, 0.3, 2.6);
  ball(pip, C.gold, 0, 0.25, 0, 0.2, 0.26);
  ball(pip, C.cream, 0, 0.5, 0.06, 0.18);
  for (const x of [-0.09, 0.09]) {
    ball(pip, C.cream, x, 0.75, 0.03, 0.065, 0.2);
    ball(pip, C.ink, x, 0.52, 0.21, 0.022);
  }
  box(pip, C.coral, 0, 0.36, 0.04, 0.34, 0.06, 0.36);
  pip.userData.action = "pip";
  pickables.push(pip);
  let pipHop = 0;

  for (let i = 0; i < 22; i++) {
    const a = random() * Math.PI * 2,
      r = 2.8 + random() * 0.5;
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    cyl(home, C.teal, x, 0.35, z, 0.014, 0.3);
    ball(home, i % 2 ? C.gold : C.coral, x, 0.53, z, 0.09, 0.06);
  }

  // Chimney smoke puffs above Post Office
  const chimneySmoke = Array.from({ length: 5 }, () => {
    const m = ball(home, C.white, -0.15, 2.7, -1.15, 0.15);
    m.castShadow = false;
    return m;
  });

  // Striped Passenger Balloon with warm internal burner glow
  const balloon = group(world, 0.1, 7.4, 0.1);
  const balloonDock = new T.Vector3(0.1, 7.4, 0.1);
  for (let i = 0; i < 12; i++) {
    mesh(
      new T.SphereGeometry(
        2.05,
        6,
        24,
        (i * Math.PI) / 6,
        Math.PI / 6 + 0.004,
        0,
        Math.PI * 0.87,
      ),
      i % 2 ? C.cream : C.coral,
      balloon,
      0,
      0,
      0,
      1,
      1.22,
      1,
    );
  }
  cyl(balloon, C.red, 0, -2.27, 0, 0.77, 0.14);
  // Brass trim ring
  mesh(
    new T.TorusGeometry(0.79, 0.045, 6, 24),
    C.brass,
    balloon,
    0,
    -2.21,
    0,
    1,
    1,
    1,
    "brass",
  ).rotation.x = Math.PI / 2;
  // Warm balloon burner flame
  const burnerFlame = ball(balloon, "#ffbc47", 0, -2.42, 0, 0.22, 0.34);
  burnerFlame.material = new T.MeshStandardMaterial({
    color: "#ffd166",
    emissive: "#ff8c24",
    emissiveIntensity: 0.6,
    roughness: 0.2,
  });
  burnerFlame.castShadow = false;
  const burnerLight = new T.PointLight(0xffa947, 0.6, 7, 1.5);
  burnerLight.position.set(0, -2.45, 0);
  balloon.add(burnerLight);

  box(balloon, C.rock, 0, -3.35, 0, 1, 0.64, 0.8);
  box(balloon, C.sand, 0, -3.04, 0, 1.1, 0.09, 0.88);
  for (const x of [-0.44, 0.44])
    for (const z of [-0.32, 0.32]) cyl(balloon, C.ink, x, -2.65, z, 0.017, 0.9);
  for (let i = 0; i < 5; i++)
    box(balloon, C.sand, -0.4 + i * 0.2, -3.34, 0.41, 0.025, 0.48, 0.02);
  ball(balloon, C.cream, 0, -2.9, 0, 0.16);
  balloon.userData.action = "balloon";
  pickables.push(balloon);

  // Curved bunting between two courtyard posts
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

  const placeGroups: T.Group[] = [];
  const placeBaseY: number[] = [];
  const placeHoverLift: number[] = [];
  const bridges: T.Group[] = [];
  let inside = -1;
  let hoveredPlace = -1;
  let externalHoverPlace = -1;

  const spinners: {
    object: T.Object3D;
    axis: "x" | "z" | "y";
    speed: number;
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
  let semaphoreArm: T.Group | null = null;
  let stationMinHand: T.Group | null = null;
  let stationHourHand: T.Group | null = null;
  let observatoryTelescope: T.Group | null = null;
  let pennantFlag: T.Mesh | null = null;

  places.forEach((place, i) => {
    const g = island(place.x, place.y, place.z, i === 3 ? 2.6 : 2.35);
    g.userData.place = i;
    pickables.push(g);
    placeGroups.push(g);
    placeBaseY.push(place.y);
    placeHoverLift.push(0);

    // Walking bridges connect each island to the central Post Office
    const distance = Math.hypot(place.x, place.z),
      direction = new T.Vector3(place.x, 0, place.z).normalize();
    const bridge = group(world);
    bridges.push(bridge);
    bridge.rotation.y = Math.atan2(place.x, place.z);
    const length = Math.max(2.2, distance - 6.7);
    box(
      bridge,
      C.rock,
      0,
      (place.y + 0.4) / 2 - 0.12,
      4.7 + length / 2,
      0.72,
      0.15,
      length,
    );
    const steps = Math.max(4, Math.ceil(length / 0.22));
    for (let j = 0; j <= steps; j++) {
      const z = 4.7 + (j * length) / steps;
      const y = 0.4 + ((place.y - 0.4) * j) / steps;
      box(bridge, C.sand, 0, y + 0.06, z, 0.85, 0.13, 0.18);
      if (j % 3 === 0)
        for (const x of [-0.45, 0.45])
          cyl(bridge, C.cream, x, y + 0.42, z, 0.035, 0.75);
    }
    for (const x of [-0.45, 0.45])
      box(
        bridge,
        C.cream,
        x,
        (place.y + 0.4) / 2 + 0.75,
        4.7 + length / 2,
        0.05,
        0.05,
        length + 0.15,
      );

    // Landing path, wooden signpost & brass street lamp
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
    const sign = group(g, -1.5, 0.15, 0.6);
    cyl(sign, C.rock, 0, 0.55, 0, 0.04, 1.1);
    box(sign, C.cream, 0, 1, 0, 0.55, 0.4, 0.1);
    box(sign, place.color, 0, 1, 0.06, 0.36, 0.08, 0.02);

    const lamp = group(g, 1.4, 0.15, 0.8);
    cyl(lamp, C.ink, 0, 0.65, 0, 0.025, 1.3);
    const bulb = ball(lamp, C.gold, 0, 1.37, 0, 0.13, 0.18);
    bulb.material = new T.MeshStandardMaterial({
      color: C.gold,
      emissive: "#ffb348",
      emissiveIntensity: 0.12,
    });
    windows.push(bulb);
    mesh(cone, C.teal, lamp, 0, 1.62, 0, 0.21, 0.15, 0.21);
    if (i === 0 || i === 2 || i === 5) {
      const light = new T.PointLight(0xffc26b, 0, 5.5, 1.5);
      light.position.set(1.4, 1.5, 0.8);
      g.add(light);
      lanterns.push(light);
    }

    tree(g, 1.3, -0.9, 0.8, i % 2 ? C.mint : C.teal);
    tree(g, -1.3, -0.8, 0.6, C.mint);

    if (i === 0) {
      // 01 The Watchtower: striped lighthouse, brass lantern room, sweeping beam & pennant
      for (let k = 0; k < 6; k++)
        cyl(
          g,
          k % 2 ? C.cream : C.coral,
          0,
          0.4 + k * 0.48,
          0,
          0.65 - k * 0.025,
          0.49,
        );
      cyl(g, C.ink, 0, 3.05, 0, 0.9, 0.13);
      const lanternCore = cyl(g, C.gold, 0, 3.45, 0, 0.48, 0.68);
      lanternCore.material = new T.MeshStandardMaterial({
        color: "#ffe184",
        emissive: "#ffb63c",
        emissiveIntensity: 0.25,
        roughness: 0.3,
      });
      windows.push(lanternCore);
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
      mesh(cone, C.teal, g, 0, 4, 0, 0.95, 0.7, 0.95);
      ball(g, C.brass, 0, 4.45, 0, 0.13, 0.13, "brass");
      cyl(g, C.brass, 0, 4.72, 0, 0.022, 0.5, "brass");
      pennantFlag = box(g, C.coral, 0.24, 4.86, 0, 0.44, 0.18, 0.03);
      glowWindow(g, 0, 1.5, 0.62, 0.23, 0.45);
      box(g, C.ink, 0, 0.48, 0.66, 0.35, 0.7, 0.08);
      // Sweeping golden lighthouse beacon cone
      lighthouseBeamPivot = group(g, 0, 3.45, 0);
      const beamGeo = new T.ConeGeometry(1.15, 5.2, 20, 1, true);
      sourceGeometries.add(beamGeo);
      lighthouseBeamMat = new T.MeshBasicMaterial({
        color: "#ffe49e",
        transparent: true,
        opacity: 0.09,
        side: T.DoubleSide,
        depthWrite: false,
      });
      const beam = new T.Mesh(beamGeo, lighthouseBeamMat);
      beam.rotation.z = Math.PI / 2;
      beam.position.x = 2.6;
      lighthouseBeamPivot.add(beam);
    } else if (i === 1) {
      // 02 The Paper Library: monumental books, ladder, reading lamp & orbiting origami pages
      for (let k = 0; k < 4; k++) {
        const b = group(g, -0.8 + k * 0.55, 0.2, -0.1);
        b.rotation.z = (k - 1.5) * -0.07;
        const h = [1.9, 2.7, 2.3, 1.75][k];
        box(
          b,
          [C.teal, C.coral, C.gold, C.lilac][k],
          0,
          h / 2,
          0,
          0.5,
          h,
          1.25,
        );
        box(b, C.cream, 0, h / 2, 0.64, 0.35, h - 0.16, 0.04);
        for (let j = 0; j < 7; j++)
          box(b, C.sand, 0, 0.3 + (j * (h - 0.4)) / 7, 0.67, 0.32, 0.025, 0.02);
      }
      // Miniature wooden library ladder
      const ladder = group(g, -0.25, 0.2, 0.85);
      ladder.rotation.x = -0.28;
      for (const lx of [-0.14, 0.14]) cyl(ladder, C.rock, lx, 0.9, 0, 0.024, 1.8);
      for (let r = 0; r < 6; r++)
        box(ladder, C.sand, 0, 0.25 + r * 0.28, 0, 0.28, 0.03, 0.03);
      // Reading bench + warm brass desk lamp
      box(g, C.rock, 0, 0.4, 1.35, 1.3, 0.15, 0.45);
      for (const x of [-0.5, 0.5]) box(g, C.teal, x, 0.2, 1.35, 0.1, 0.4, 0.4);
      box(g, C.cream, 0.1, 0.52, 1.35, 0.4, 0.08, 0.3).rotation.y = 0.3;
      cyl(g, C.brass, -0.42, 0.68, 1.35, 0.025, 0.36, "brass");
      mesh(cone, C.teal, g, -0.42, 0.88, 1.35, 0.18, 0.14, 0.18);
      // Floating orbiting origami open pages
      for (let p = 0; p < 3; p++) {
        const pg = group(g, 0, 3.0 + p * 0.28, 0);
        const lWing = box(pg, C.cream, -0.13, 0, 0, 0.25, 0.025, 0.3);
        const rWing = box(pg, C.white, 0.13, 0, 0, 0.25, 0.025, 0.3);
        lWing.rotation.z = 0.32;
        rWing.rotation.z = -0.32;
        flyingPages.push({
          group: pg,
          angle: (p * Math.PI * 2) / 3,
          radius: 0.95 + p * 0.18,
          baseY: 3.1 + p * 0.24,
        });
      }
    } else if (i === 2) {
      // 03 The Dream Studio: miniature theatre, marquee chase bulbs, stage moon & wind-up key
      box(g, C.lilac, 0, 1.05, 0, 2, 1.9, 1.5);
      box(g, C.cream, 0, 2.07, 0, 2.25, 0.18, 1.7);
      mesh(cone, C.coral, g, 0, 2.6, 0, 1.5, 1.05, 1.2).rotation.y =
        Math.PI / 4;
      box(g, C.ink, 0, 1.1, 0.78, 1.35, 1.1, 0.08);
      // Warm theatrical stage moon inside proscenium
      const stageMoon = ball(g, C.gold, 0.22, 1.32, 0.84, 0.16, 0.16);
      stageMoon.material = new T.MeshStandardMaterial({
        color: "#ffe082",
        emissive: "#ffb338",
        emissiveIntensity: 0.35,
      });
      windows.push(stageMoon);
      for (const x of [-0.5, 0.5])
        box(g, C.red, x, 1.12, 0.84, 0.3, 1.12, 0.08);
      for (let j = 0; j < 7; j++) {
        ball(g, j % 2 ? C.coral : C.cream, -0.9 + j * 0.3, 1.8, 0.9, 0.15, 0.1);
        // Marquee chase bulbs along the frieze
        const mb = ball(g, C.gold, -0.9 + j * 0.3, 2.07, 0.88, 0.055);
        mb.material = new T.MeshStandardMaterial({
          color: "#ffe99e",
          emissive: "#ffae34",
          emissiveIntensity: 0.4,
        });
        marqueeBulbs.push(mb);
      }
      const key = group(g, 0, 3.35, 0);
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
      spinners.push({ object: key, axis: "y", speed: 0.48 });
    } else if (i === 3) {
      // 04 The Forecast Garden: glasshouse, brass anemometer & fluttering paper butterflies
      box(g, C.cream, 0, 0.15, -0.1, 2.25, 0.2, 1.8);
      const glass = box(g, C.blue, 0, 0.9, -0.1, 2.05, 1.3, 1.6);
      glass.material = new T.MeshStandardMaterial({
        color: "#8fd4df",
        transparent: true,
        opacity: 0.46,
        roughness: 0.18,
        metalness: 0.05,
        depthWrite: false,
      });
      for (const x of [-1, -0.5, 0, 0.5, 1]) {
        box(g, C.cream, x, 0.9, 0.74, 0.045, 1.45, 0.045);
        box(g, C.cream, x, 0.9, -0.94, 0.045, 1.45, 0.045);
      }
      for (const z of [-0.94, 0.74]) {
        box(g, C.cream, 0, 1.6, z, 2.1, 0.06, 0.06);
        for (const x of [-0.5, 0.5]) {
          const beam = box(g, C.cream, x, 1.95, z, 1.23, 0.06, 0.06);
          beam.rotation.z = x < 0 ? 0.6 : -0.6;
        }
      }
      box(g, C.cream, 0, 2.3, -0.1, 0.06, 0.06, 1.8);
      // Spinning brass anemometer on glasshouse ridge
      const anemo = group(g, 0, 2.58, -0.1);
      cyl(anemo, C.brass, 0, -0.14, 0, 0.025, 0.34, "brass");
      for (let a = 0; a < 3; a++) {
        const arm = group(anemo);
        arm.rotation.y = (a * Math.PI * 2) / 3;
        box(arm, C.brass, 0.15, 0, 0, 0.3, 0.025, 0.025, "brass");
        ball(arm, C.coral, 0.3, 0, 0, 0.07);
      }
      spinners.push({ object: anemo, axis: "y", speed: 1.3 });

      for (let j = 0; j < 5; j++) tree(g, -0.7 + j * 0.35, -0.1, 0.4, C.teal);
      for (let j = 0; j < 3; j++) {
        box(g, C.rock, -0.7 + j * 0.7, 0.24, 1.25, 0.5, 0.2, 0.6);
        ball(g, [C.coral, C.gold, "#e970ad"][j], -0.7 + j * 0.7, 0.45, 1.25, 0.17);
      }
      // Two delicate fluttering butterflies
      for (let b = 0; b < 2; b++) {
        const bf = group(g, 0, 1.15, 1.2);
        const lw = box(bf, b ? C.gold : C.coral, -0.09, 0, 0, 0.16, 0.02, 0.13);
        const rw = box(bf, b ? C.gold : C.coral, 0.09, 0, 0, 0.16, 0.02, 0.13);
        lw.castShadow = rw.castShadow = false;
        butterflies.push({
          group: bf,
          leftWing: lw,
          rightWing: rw,
          center: new T.Vector3(0, 1.15 + b * 0.35, 1.2),
          phase: b * Math.PI,
        });
      }
    } else if (i === 4) {
      // 05 The Number Mill: windmill sails, turning wooden waterwheel & grain sacks
      mesh(new T.CylinderGeometry(0.65, 1, 2.4, 14), C.cream, g, 0, 1.3);
      mesh(cone, C.teal, g, 0, 2.95, 0, 1.1, 1, 1.1);
      box(g, C.coral, 0, 0.55, 0.98, 0.43, 0.8, 0.08);
      glowWindow(g, 0, 1.55, 0.84, 0.28, 0.36);
      const sails = group(g, 0, 2.4, 1.1);
      for (let k = 0; k < 4; k++) {
        const arm = group(sails);
        arm.rotation.z = (k * Math.PI) / 2 + 0.3;
        box(arm, C.rock, 0, 0.9, 0, 0.07, 2.2, 0.07);
        box(arm, C.sand, 0.18, 1.3, 0, 0.42, 1.05, 0.05);
        for (let j = 0; j < 5; j++)
          box(arm, C.cream, 0.18, 0.82 + j * 0.22, 0.04, 0.48, 0.035, 0.035);
      }
      ball(sails, C.coral, 0, 0, 0.12, 0.17);
      spinners.push({ object: sails, axis: "z", speed: 0.38 });
      // Turning wooden waterwheel next to the stream
      const waterwheel = group(g, -1.25, 0.25, 1.3);
      mesh(
        new T.TorusGeometry(0.42, 0.05, 6, 18),
        C.rock,
        waterwheel,
        0,
        0,
        0,
      ).rotation.y = Math.PI / 2;
      for (let p = 0; p < 6; p++) {
        const paddle = box(waterwheel, C.sand, 0, 0, 0, 0.18, 0.84, 0.05);
        paddle.rotation.x = (p * Math.PI) / 6;
      }
      spinners.push({ object: waterwheel, axis: "x", speed: 0.95 });
      for (let j = 0; j < 3; j++)
        ball(g, C.gold, 1.2, 0.4, j * 0.4, 0.25, 0.35);
    } else if (i === 5) {
      // 06 The Journey Station: canopy, ticking brass clock, semaphore signal & trunks
      box(g, C.cream, 0, 0.9, 0, 2.4, 1.6, 1.4);
      box(g, C.teal, 0, 1.85, 0.2, 2.8, 0.2, 2);
      for (const x of [-0.8, 0, 0.8]) glowWindow(g, x, 1, 0.74, 0.42, 0.65);
      cyl(g, C.rock, 0, 2.3, 0, 0.06, 0.9);
      const face = cyl(g, C.brass, 0, 2.8, 0, 0.42, 0.12, "brass");
      face.rotation.x = Math.PI / 2;
      cyl(g, C.cream, 0, 2.8, 0.04, 0.35, 0.08).rotation.x = Math.PI / 2;
      stationMinHand = group(g, 0, 2.8, 0.09);
      box(stationMinHand, C.ink, 0, 0.1, 0, 0.035, 0.22, 0.03);
      stationHourHand = group(g, 0, 2.8, 0.1);
      box(stationHourHand, C.coral, 0.08, 0, 0, 0.16, 0.035, 0.03);
      // Animated railway semaphore signal post
      const signalPost = group(g, -1.55, 0.2, -0.15);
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
      // 07 The Medal Observatory: lilac dome, brass telescope & orbiting armillary orrery
      cyl(g, C.cream, 0, 1, 0, 1, 1.8);
      ball(g, C.lilac, 0, 1.9, 0, 1.1, 0.9);
      // Orbiting gilded brass armillary ring with miniature planets
      const orrery = group(g, 0, 2.15, 0);
      const orreryRing = mesh(
        new T.TorusGeometry(1.52, 0.038, 8, 42),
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
      ball(orrery, C.gold, 1.52, 0, 0, 0.16, 0.16, "brass");
      ball(orrery, C.coral, -1.42, 0.52, 0, 0.12);
      spinners.push({ object: orrery, axis: "y", speed: 0.42 });

      observatoryTelescope = group(g, 0.35, 2.35, 0.2);
      const tube = cyl(
        observatoryTelescope,
        C.brass,
        0.2,
        0.25,
        0.1,
        0.21,
        1.6,
        "brass",
      );
      tube.rotation.z = -0.82;
      glowWindow(g, 0, 1, 1, 0.5, 0.7);
      for (const x of [-1.3, 1.3]) {
        cyl(g, C.rock, x, 0.5, 0.9, 0.25, 0.8);
        ball(g, C.brass, x, 1.05, 0.9, 0.32, 0.32, "brass");
      }
    }

    // Streams cascade into the sky, turning into pulsing mist clouds
    const water = group(g, i % 2 ? 1.2 : -1.2, 0, 1.7);
    box(water, C.blue, 0, 0.12, -0.35, 0.54, 0.08, 1.12, "water");
    for (let j = 0; j < 5; j++) {
      const stream = box(
        water,
        j % 2 ? C.white : C.blue,
        -0.2 + j * 0.1,
        -1.8,
        0.2,
        0.085,
        3.6 + j * 0.2,
        0.085,
        "water",
      );
      waters.push({ object: stream, base: -1.8, length: j });
    }
    for (let j = 0; j < 4; j++) {
      const baseScale = 0.32 + random() * 0.22;
      const mb = ball(
        water,
        C.white,
        (random() - 0.5) * 0.72,
        -3.7 - random() * 0.3,
        0.2 + random() * 0.3,
        baseScale,
        baseScale * 0.72,
      );
      mb.castShadow = false;
      mistBalls.push({ object: mb, baseScale, phase: random() * Math.PI * 2 });
    }
  });

  // Toy railway locomotive + two carriages with glowing headlamp & carriage windows
  const train: T.Group[] = [];
  let trainBoost = 0;
  for (let k = 0; k < 3; k++) {
    const wagon = group(home);
    train.push(wagon);
    box(wagon, C.ink, 0, 0.45, 0, 0.55, 0.13, 0.9);
    for (const x of [-0.3, 0.3])
      for (const z of [-0.28, 0.28]) {
        const wheel = cyl(wagon, C.ink, x, 0.33, z, 0.15, 0.08);
        wheel.rotation.z = Math.PI / 2;
        ball(wagon, C.brass, x * 1.13, 0.33, z, 0.055, 0.055, "brass");
      }
    if (k === 0) {
      const boiler = cyl(wagon, C.coral, 0, 0.68, 0.15, 0.25, 0.6);
      boiler.rotation.x = Math.PI / 2;
      box(wagon, C.coral, 0, 0.85, -0.3, 0.55, 0.65, 0.38);
      box(wagon, C.cream, 0, 1.2, -0.3, 0.7, 0.1, 0.53);
      cyl(wagon, C.ink, 0, 1.03, 0.32, 0.09, 0.3);
      const headlamp = ball(wagon, C.gold, 0, 0.7, 0.49, 0.095);
      headlamp.material = new T.MeshStandardMaterial({
        color: "#ffe38f",
        emissive: "#ffb338",
        emissiveIntensity: 0.3,
      });
      windows.push(headlamp);
    } else {
      box(wagon, k === 1 ? C.gold : C.teal, 0, 0.75, 0, 0.57, 0.52, 0.8);
      box(wagon, C.cream, 0, 1.08, 0, 0.67, 0.12, 0.93);
      for (const x of [-0.3, 0.3])
        for (const z of [-0.23, 0.23]) {
          const w = box(wagon, C.gold, x, 0.83, z, 0.028, 0.23, 0.22);
          w.material = new T.MeshStandardMaterial({
            color: "#b7e4ed",
            emissive: "#ffbe59",
            emissiveIntensity: 0.12,
          });
          windows.push(w);
        }
    }
    wagon.userData.action = "train";
    pickables.push(wagon);
  }

  const smoke = Array.from({ length: 8 }, () => {
    const m = ball(world, C.white, 0, 0, 0, 0.2);
    m.castShadow = false;
    return m;
  });

  // Soft banks of cloud placed clear of the central title & mobile subtitle
  const clouds: { g: T.Group; x: number; phase: number }[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8 + 0.35;
    const r = 24 + random() * 8;
    const g = group(world, Math.sin(a) * r, -4.2 + random() * 4.2, Math.cos(a) * r);
    for (let j = 0; j < 5; j++) {
      const c = ball(
        g,
        C.white,
        (j - 2) * 0.82,
        Math.sin(j) * 0.24,
        random() * 0.5,
        0.72 + random() * 0.5,
        0.38 + random() * 0.24,
      );
      c.castShadow = false;
    }
    clouds.push({ g, x: g.position.x, phase: random() * 6 });
  }

  // Folded origami seabirds
  const birds: T.Group[] = [];
  for (let i = 0; i < 7; i++) {
    const b = group(world);
    birds.push(b);
    for (const sign of [-1, 1]) {
      const wing = box(b, C.cream, sign * 0.18, 0, 0, 0.42, 0.035, 0.13);
      wing.rotation.z = sign * 0.3;
    }
  }

  // Sunlit pollen motes by day -> glowing golden fireflies by night!
  const moteCount = 65;
  const moteGeo = new T.BufferGeometry();
  const motePositions = new Float32Array(moteCount * 3);
  const moteBase: { x: number; y: number; z: number; phase: number; r: number }[] = [];
  for (let i = 0; i < moteCount; i++) {
    const a = random() * Math.PI * 2;
    const rad = 2 + random() * 16;
    const bx = Math.cos(a) * rad;
    const by = 1.2 + random() * 6.5;
    const bz = Math.sin(a) * rad;
    moteBase.push({ x: bx, y: by, z: bz, phase: random() * Math.PI * 2, r: 0.3 + random() * 0.6 });
    motePositions[i * 3] = bx;
    motePositions[i * 3 + 1] = by;
    motePositions[i * 3 + 2] = bz;
  }
  moteGeo.setAttribute("position", new T.BufferAttribute(motePositions, 3));
  const moteMat = new T.PointsMaterial({
    color: "#fff4c9",
    size: 0.18,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const motes = new T.Points(moteGeo, moteMat);
  world.add(motes);

  // Distant stars
  const starGeo = new T.BufferGeometry();
  const starPositions = new Float32Array(120 * 3);
  for (let i = 0; i < 120; i++) {
    starPositions[i * 3] = (random() - 0.5) * 90;
    starPositions[i * 3 + 1] = 10 + random() * 30;
    starPositions[i * 3 + 2] = -25 - random() * 25;
  }
  starGeo.setAttribute("position", new T.BufferAttribute(starPositions, 3));
  const starMat = new T.PointsMaterial({
    color: C.cream,
    size: 0.14,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  world.add(new T.Points(starGeo, starMat));

  // Confetti celebration burst
  const confetti: { m: T.Mesh; velocity: T.Vector3 }[] = [];
  for (let i = 0; i < 72; i++) {
    const m = box(
      world,
      [C.coral, C.gold, C.cream, C.lilac, C.blue][i % 5],
      0,
      0,
      0,
      0.14,
      0.05,
      0.22,
    );
    m.visible = false;
    m.castShadow = false;
    confetti.push({ m, velocity: new T.Vector3() });
  }

  // Bloom petal sparkle burst pool
  const petalSparks: { m: T.Mesh; velocity: T.Vector3; life: number }[] = [];
  for (let i = 0; i < 14; i++) {
    const m = ball(world, C.gold, 0, -20, 0, 0.08, 0.04);
    m.visible = false;
    m.castShadow = false;
    petalSparks.push({ m, velocity: new T.Vector3(), life: 0 });
  }

  // Sky Whale for 7/7 completed passport!
  const whale = group(world, -35, 7, -7);
  whale.visible = false;
  ball(whale, C.teal, 0, 0, 0, 1.3, 1.1).scale.z = 3.2;
  ball(whale, C.cream, 0, -0.55, 0.1, 1.06, 0.58).scale.z = 2.6;
  const tail = group(whale, 0, 0.2, -3);
  for (const side of [-1, 1]) {
    const fin = ball(tail, C.teal, side * 0.72, 0.2, 0, 0.6, 0.13);
    fin.scale.z = 0.85;
    fin.rotation.y = side * 0.5;
    const flipper = ball(whale, C.teal, side * 1.15, -0.2, 0, 0.65, 0.12);
    flipper.scale.z = 1.1;
    flipper.rotation.z = side * -0.35;
    ball(whale, C.ink, side * 1.05, 0.05, 1.8, 0.1);
    ball(whale, C.cream, side * 1.1, 0.08, 1.83, 0.025);
  }
  box(whale, C.brass, 0, 1.05, 0, 0.9, 0.12, 1.5, "brass");
  const whaleSpout = group(whale, 0, 1.3, 1);
  for (let i = 0; i < 4; i++)
    ball(whaleSpout, C.white, (i - 1.5) * 0.15, i * 0.25, 0, 0.12 + i * 0.04);
  let whaleTime = -1;

  // Folded envelope + sparkle trail flying from Post Office to destination
  const letter = group(world);
  letter.visible = false;
  box(letter, C.cream, 0, 0, 0, 0.58, 0.38, 0.05);
  const fold = mesh(cone, C.sand, letter, 0, 0.04, 0.04, 0.28, 0.19, 0.02);
  fold.rotation.z = Math.PI;
  ball(letter, C.coral, 0, -0.02, 0.07, 0.055, 0.055);
  const letterTrail = Array.from({ length: 6 }, () => {
    const s = ball(world, C.cream, 0, -10, 0, 0.07);
    s.visible = false;
    s.castShadow = false;
    return s;
  });
  let letterTime = 4;
  const letterDestination = new T.Vector3();

  // Flower planting system (bounded pool of 32)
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

  function plant(point: T.Vector3) {
    if (sprouts.length >= 32) {
      const oldest = sprouts.shift()!;
      oldest.g.removeFromParent();
      oldest.g.traverse((o) => {
        if (
          o instanceof T.Mesh &&
          o.geometry !== sphere &&
          o.geometry !== cylinder &&
          o.geometry !== cube
        )
          o.geometry.dispose();
      });
    }
    const colorIndex = planted++ % bloomColors.length;
    const flowerColor = bloomColors[colorIndex];
    const flower = group(world, point.x, point.y, point.z);
    bloomPoint.copy(point);
    bloomPoint.y += 1.65;
    bloomLife = 4;
    bloomMarker.textContent = "✿ " + bloomNames[colorIndex] + " joy +1";
    bloomMarker.style.setProperty("--bloom", flowerColor);
    host.dataset.flowers = String(planted);
    host.dataset.flowerColor = bloomNames[colorIndex];
    focusTarget.copy(point);
    focusTarget.y = point.y + 1;
    zoomTarget = mobile ? 3.5 : 2.8;

    cyl(flower, C.teal, 0, 0.34, 0, 0.026, 0.68);
    // Pair of emerald leaves on stem
    for (const side of [-1, 1]) {
      const leaf = ball(flower, C.leaf, side * 0.14, 0.25, 0, 0.14, 0.045);
      leaf.rotation.z = side * 0.45;
    }
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      ball(
        flower,
        flowerColor,
        Math.cos(a) * 0.24,
        0.7,
        Math.sin(a) * 0.24,
        0.2,
        0.07,
      );
    }
    ball(flower, C.gold, 0, 0.74, 0, 0.1, 0.08);
    flower.scale.setScalar(reduced.matches ? 1.15 : 0.01);
    sprouts.push({
      g: flower,
      scale: reduced.matches ? 1 : 0,
      phase: random() * Math.PI * 2,
    });

    // Cheerful petal burst
    if (!reduced.matches) {
      const mat = material(flowerColor);
      petalSparks.forEach((p, idx) => {
        p.m.material = mat;
        p.m.position.set(point.x, point.y + 0.75, point.z);
        p.m.visible = true;
        const a = (idx / petalSparks.length) * Math.PI * 2;
        p.velocity.set(
          Math.cos(a) * (1.2 + random() * 1.4),
          1.8 + random() * 1.6,
          Math.sin(a) * (1.2 + random() * 1.4),
        );
        p.life = 1.1;
      });
    }
    options.sfx?.("bloom");
    options.message(
      "A " + bloomNames[colorIndex] + " flower, just for you. Keep planting.",
    );
  }

  let time = 0,
    last = performance.now(),
    raf = 0,
    stopped = reduced.matches,
    reading = false,
    disposed = false,
    contextLost = false;
  let yaw = 0.12,
    targetYaw = 0.12,
    pitch = 0.72,
    targetPitch = 0.72,
    zoom = 1,
    zoomTarget = 1;
  let velocity = 0,
    drag = false,
    downX = 0,
    downY = 0,
    prevX = 0,
    prevY = 0,
    travel = 0;
  let night = 0,
    nightTarget = 0,
    riding = false,
    rideTime = 0,
    celebration = 0;
  let focusTarget = new T.Vector3(0, 1.5, 0),
    focus = focusTarget.clone();
  const ray = new T.Raycaster(),
    pointer = new T.Vector2();
  const projection = new T.Vector3();

  // Selection & hover glowing rings
  const haloMat = new T.MeshBasicMaterial({
    color: C.cream,
    transparent: true,
    opacity: 0.88,
  });
  const haloGeo = new T.TorusGeometry(2.58, 0.048, 6, 64);
  sourceGeometries.add(haloGeo);
  const halo = new T.Mesh(haloGeo, haloMat);
  halo.rotation.x = Math.PI / 2;
  halo.visible = false;
  world.add(halo);

  const hoverRingMat = new T.MeshBasicMaterial({
    color: C.cream,
    transparent: true,
    opacity: 0.75,
  });
  const hoverRingGeo = new T.TorusGeometry(2.62, 0.042, 6, 64);
  sourceGeometries.add(hoverRingGeo);
  const hoverRing = new T.Mesh(hoverRingGeo, hoverRingMat);
  hoverRing.rotation.x = Math.PI / 2;
  hoverRing.visible = false;
  world.add(hoverRing);

  // Batch static scenery by material while keeping animated & interactive parts separate
  const dynamic = new Set<T.Object3D>([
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
    ...waters.map((w) => w.object),
    ...(lighthouseBeamPivot ? [lighthouseBeamPivot] : []),
    ...(semaphoreArm ? [semaphoreArm] : []),
    ...(stationMinHand ? [stationMinHand] : []),
    ...(stationHourHand ? [stationHourHand] : []),
    ...(observatoryTelescope ? [observatoryTelescope] : []),
    ...(pennantFlag ? [pennantFlag] : []),
  ]);

  world.updateMatrixWorld(true);
  for (const root of [home, ...placeGroups, ...clouds.map((c) => c.g)]) {
    const batches = new Map<T.Material, T.Mesh[]>();
    root.traverse((o) => {
      if (!(o instanceof T.Mesh) || Array.isArray(o.material)) return;
      let parent: T.Object3D | null = o;
      while (parent && parent !== root) {
        if (dynamic.has(parent)) return;
        parent = parent.parent;
      }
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
      batch.castShadow = true;
      batch.receiveShadow = true;
      root.add(batch);
    }
  }

  function resize() {
    const w = host.clientWidth,
      h = Math.max(host.clientHeight, 1);
    renderer.setSize(w, h);
    const aspect = w / h;
    // Tuned spans so all 7 islands & labels fit comfortably across phone, tablet, laptop & desktop
    const span = aspect < 0.75 ? 36 : aspect < 1 ? 39 : aspect < 1.4 ? 42 : 45;
    camera.left = -span / 2;
    camera.right = span / 2;
    camera.top = span / aspect / 2;
    camera.bottom = -span / aspect / 2;
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  function coordinates(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      (-(e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    ray.setFromCamera(pointer, camera);
  }

  function startRide() {
    if (reduced.matches) {
      options.message(
        "Balloon rides use camera motion. Turn off reduced motion in your device settings to fly.",
      );
      return false;
    }
    leaveIsland();
    stopped = false;
    riding = !riding;
    rideTime = 0;
    focusTarget.set(0, 2.5, 0);
    zoomTarget = riding ? 1.24 : 1;
    host.dataset.flight = riding ? "taking-off" : "landing";
    options.sfx?.(riding ? "balloon-up" : "balloon-down");
    options.message(
      riding
        ? "You're aboard. A slow lap around nowhere in particular."
        : "Back on the ground. Where next?",
    );
    return riding;
  }

  canvas.addEventListener("pointerdown", (e) => {
    drag = true;
    travel = 0;
    downX = prevX = e.clientX;
    downY = prevY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
    host.classList.add("dragging");
  });

  function resolvePick(obj: T.Object3D | null) {
    let o = obj;
    while (o && o.userData.place === undefined && !o.userData.action)
      o = o.parent;
    return o;
  }

  function activePickables() {
    return pickables.filter((o) => {
      let p: T.Object3D | null = o;
      while (p) {
        if (!p.visible) return false;
        p = p.parent;
      }
      return true;
    });
  }

  canvas.addEventListener("pointermove", (e) => {
    if (drag) {
      const dx = e.clientX - prevX,
        dy = e.clientY - prevY;
      targetYaw -= dx * 0.004;
      velocity = -dx * 0.0005;
      targetPitch = T.MathUtils.clamp(targetPitch + dy * 0.002, 0.42, 1.1);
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
      coordinates(e);
      const hit = ray.intersectObjects(activePickables(), true)[0];
      canvas.style.cursor = hit ? "pointer" : "grab";
      const target = hit ? resolvePick(hit.object) : null;
      const nextHover =
        target && typeof target.userData.place === "number"
          ? (target.userData.place as number)
          : -1;
      if (nextHover !== hoveredPlace) {
        hoveredPlace = nextHover;
        options.hover?.(nextHover);
        if (nextHover >= 0) options.sfx?.("hover");
      }
    }
  });

  canvas.addEventListener("pointerleave", () => {
    if (hoveredPlace !== -1) {
      hoveredPlace = -1;
      options.hover?.(-1);
    }
  });

  function release() {
    drag = false;
    host.classList.remove("dragging");
  }
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("lostpointercapture", release);

  canvas.addEventListener("pointerup", (e) => {
    release();
    if (travel > 6) return;
    coordinates(e);
    const hit = ray.intersectObjects(activePickables(), true)[0];
    if (hit) {
      const o = resolvePick(hit.object);
      if (o?.userData.place !== undefined) options.visit(o.userData.place);
      else if (o?.userData.action === "balloon") {
        startRide();
        options.rideEnd();
      } else if (o?.userData.action === "train") {
        trainBoost = 1.6;
        options.sfx?.("train");
        options.message(
          "Toot-toot! All aboard the scenic route. Next stop: absolutely no rush.",
        );
      } else if (o?.userData.action === "mail") {
        mailBounce = 1.4;
        options.sfx?.("mail");
        options.message(
          "A note from Brejesh: thanks for taking the long way round.",
        );
      } else if (o?.userData.action === "pip") {
        pipHop = 1.2;
        options.sfx?.("pip");
        options.message(
          "Pip hops happily! Postmaster of Elsewhere. Excellent listener. Terrible at deadlines.",
        );
      }
    } else {
      const soil = ray.intersectObjects(gardens, false)[0];
      if (soil) plant(soil.point);
    }
  });

  const wheelHandler = (e: WheelEvent) => {
    e.preventDefault();
    zoomTarget = T.MathUtils.clamp(zoomTarget - e.deltaY * 0.0007, 0.82, 1.7);
  };
  canvas.addEventListener("wheel", wheelHandler, { passive: false });

  function animate(now: number) {
    if (disposed) return;
    raf = requestAnimationFrame(animate);
    const dt = Math.min((now - last) / 1000, 0.04);
    last = now;
    if (document.hidden || reading || contextLost) return;
    const smooth = reduced.matches ? 1 : 1 - Math.exp(-dt * 5.2);
    if (!stopped) time += dt;

    if (!drag && !reduced.matches) {
      targetYaw += velocity;
      velocity *= Math.exp(-dt * 7);
    }

    if (riding && !stopped) {
      rideTime += dt;
      const progress = Math.min(rideTime / 38, 1);
      const lift = Math.max(0, Math.min(rideTime / 3, 1, (38 - rideTime) / 3));
      const angle = progress * Math.PI * 2;
      balloon.position.set(
        Math.sin(angle) * 10 * lift,
        7.4 + lift * 3 + Math.sin(angle * 2) * 0.6,
        (Math.cos(angle) - 1) * 5 * lift,
      );
      focusTarget.set(
        balloon.position.x * 0.55,
        3.5,
        balloon.position.z * 0.55,
      );
      host.dataset.flight =
        rideTime < 3 ? "taking-off" : rideTime > 35 ? "landing" : "cruising";
      host.dataset.balloonPosition = balloon.position
        .toArray()
        .map((n) => n.toFixed(2))
        .join(",");
      targetYaw += dt * 0.14;
      targetPitch = 0.65 + Math.sin(rideTime * 0.25) * 0.08;
      // Find nearest island below for flight HUD ribbon
      let nearestIdx = 0;
      let bestDist = Infinity;
      places.forEach((p, idx) => {
        const d = Math.hypot(balloon.position.x - p.x, balloon.position.z - p.z);
        if (d < bestDist) {
          bestDist = d;
          nearestIdx = idx;
        }
      });
      options.flightTick?.(progress, nearestIdx);
      if (rideTime > 38) {
        riding = false;
        zoomTarget = 1;
        options.rideEnd();
        options.sfx?.("balloon-down");
        options.message("One lovely lap. Your balloon has landed.");
      }
    }

    yaw += (targetYaw - yaw) * smooth;
    pitch += (targetPitch - pitch) * smooth;
    zoom += (zoomTarget - zoom) * smooth;
    focus.lerp(focusTarget, smooth);

    camera.position.set(
      focus.x + Math.sin(yaw + 0.65) * Math.cos(pitch) * 45,
      focus.y + Math.sin(pitch) * 45,
      focus.z + Math.cos(yaw + 0.65) * Math.cos(pitch) * 45,
    );
    camera.lookAt(focus);
    camera.zoom = zoom;
    camera.updateProjectionMatrix();

    // Balloon dock float & burner glow
    if (!riding) {
      balloon.position.lerp(
        balloonDock.set(0.1, 7.4 + Math.sin(time * 0.55) * 0.25, 0.1),
        smooth * 0.65,
      );
      if (balloon.position.distanceTo(balloonDock) < 0.1)
        host.dataset.flight = "docked";
    }
    balloon.rotation.z = Math.sin(time * 0.4) * 0.038;
    const flamePulse = riding ? 1.35 + Math.sin(time * 14) * 0.25 : 0.75 + Math.sin(time * 5) * 0.12;
    burnerFlame.scale.set(0.22 * flamePulse, 0.32 * flamePulse, 0.22 * flamePulse);
    (burnerFlame.material as T.MeshStandardMaterial).emissiveIntensity =
      (riding ? 1.8 : 0.45) + night * 1.4;
    burnerLight.intensity = (riding ? 2.4 : 0.4) + night * 2.1;

    // Gentle island hover buoyancy & subtle airborne breathing
    const activeHover = inside >= 0 ? -1 : externalHoverPlace >= 0 ? externalHoverPlace : hoveredPlace;
    placeGroups.forEach((g, i) => {
      const targetLift = i === activeHover ? 0.36 : 0;
      placeHoverLift[i] += (targetLift - placeHoverLift[i]) * smooth * 1.5;
      const bob = reduced.matches ? 0 : Math.sin(time * 0.72 + i * 1.15) * 0.11;
      g.position.y = placeBaseY[i] + placeHoverLift[i] + bob;
    });

    if (activeHover >= 0 && inside < 0) {
      const pg = placeGroups[activeHover];
      hoverRing.visible = true;
      hoverRing.position.set(pg.position.x, pg.position.y + 0.18, pg.position.z);
      const pulse = 1 + Math.sin(time * 4.5) * 0.03;
      hoverRing.scale.set(pulse, pulse, 1);
      hoverRingMat.color.set(places[activeHover].color);
    } else {
      hoverRing.visible = false;
    }

    if (halo.visible && inside >= 0) {
      const pg = placeGroups[inside];
      halo.position.set(pg.position.x, pg.position.y + 0.2, pg.position.z);
      const hp = 1 + Math.sin(time * 2.5) * 0.025;
      halo.scale.set(hp, hp, 1);
    }

    // Companion floating pebbles
    if (!reduced.matches) {
      floaters.forEach((f) => {
        f.obj.position.y = f.baseY + Math.sin(time * f.speed + f.phase) * f.amp;
      });
    }

    // Pip animation + joyful click hop!
    if (pipHop > 0) {
      pipHop = Math.max(0, pipHop - dt * 1.6);
      const arc = Math.sin(pipHop * Math.PI);
      pip.position.y = 0.3 + Math.abs(arc) * 0.75;
      pip.rotation.y += dt * 9;
    } else {
      pip.position.y = 0.3;
      pip.rotation.y = Math.sin(time * 0.35) * 0.7;
    }

    // Mailbox flag bounce
    if (mailBounce > 0) {
      mailBounce = Math.max(0, mailBounce - dt * 1.3);
      mailFlag.rotation.x = Math.sin(mailBounce * Math.PI * 3) * 0.55;
    } else {
      mailFlag.rotation.x = 0.55;
    }

    // Post office living details
    weathervane.rotation.y = Math.sin(time * 0.45) * 0.7 + time * 0.15;
    clockMinute.rotation.z = -time * 0.25;
    clockHour.rotation.z = -time * 0.04;
    const boatA = time * 0.5;
    paperBoat.position.set(
      2.1 + Math.cos(boatA) * 0.35,
      0.31 + Math.sin(time * 2.8) * 0.015,
      1.5 + Math.sin(boatA) * 0.24,
    );
    paperBoat.rotation.y = -boatA;
    buntingFlags.forEach((f, idx) => {
      f.rotation.x = Math.sin(time * 2.6 + idx * 0.55) * 0.16;
    });
    chimneySmoke.forEach((m, idx) => {
      const age = (time * 0.32 + idx / chimneySmoke.length) % 1;
      m.position.set(
        -0.15 + Math.sin(age * 4 + idx) * 0.14 + age * 0.32,
        2.65 + age * 1.5,
        -1.15 + age * 0.15,
      );
      m.scale.setScalar(0.06 + age * 0.16);
      m.visible = inside < 0 && age < 0.88;
    });

    // Island landmark storytelling motion
    if (lighthouseBeamPivot && lighthouseBeamMat) {
      lighthouseBeamPivot.rotation.y = time * 0.65;
      lighthouseBeamMat.opacity = 0.06 + night * 0.24;
    }
    if (pennantFlag) {
      pennantFlag.rotation.y = Math.sin(time * 3.8) * 0.28;
    }
    flyingPages.forEach((fp, idx) => {
      const a = fp.angle + time * (0.45 + idx * 0.08);
      fp.group.position.set(
        Math.cos(a) * fp.radius,
        fp.baseY + Math.sin(time * 1.9 + idx * 1.7) * 0.22,
        Math.sin(a) * fp.radius,
      );
      fp.group.rotation.y = -a + Math.PI / 2;
      fp.group.rotation.z = Math.sin(time * 2.2 + idx) * 0.12;
    });
    marqueeBulbs.forEach((mb, idx) => {
      const chase = Math.sin(time * 4.5 - idx * 0.9) * 0.5 + 0.5;
      (mb.material as T.MeshStandardMaterial).emissiveIntensity =
        0.2 + chase * (0.55 + night * 1.8);
    });
    butterflies.forEach((bf) => {
      const t = time * 1.35 + bf.phase;
      bf.group.position.set(
        bf.center.x + Math.sin(t) * 0.78,
        bf.center.y + Math.sin(t * 2.2) * 0.22,
        bf.center.z + Math.sin(t * 2) * 0.35,
      );
      bf.group.rotation.y = Math.cos(t) * 0.8;
      const flap = Math.sin(time * 13 + bf.phase) * 0.7;
      bf.leftWing.rotation.z = flap;
      bf.rightWing.rotation.z = -flap;
    });
    if (semaphoreArm) {
      semaphoreArm.rotation.z = Math.sin(time * 0.7) > 0.3 ? 0.55 : -0.05;
    }
    if (stationMinHand && stationHourHand) {
      stationMinHand.rotation.z = -time * 0.3;
      stationHourHand.rotation.z = -time * 0.05;
    }
    if (observatoryTelescope) {
      observatoryTelescope.rotation.y = Math.sin(time * 0.35) * 0.45;
    }

    // Flying letter + sparkle trail
    if (letterTime < 2.3 && !stopped) {
      letterTime += dt;
      const t = Math.min(letterTime / 2.3, 1);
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
      whale.visible = whaleTime < 34;
      whale.position.set(
        -28 + whaleTime * 1.65,
        7 + Math.sin(whaleTime * 0.5) * 0.6,
        -5 + Math.sin(whaleTime * 0.15) * 2,
      );
      whale.rotation.y = Math.PI / 2;
      whale.rotation.z = Math.sin(whaleTime * 0.5) * 0.06;
      tail.rotation.x = Math.sin(whaleTime * 1.8) * 0.3;
    }

    spinners.forEach((s) => {
      s.object.rotation[s.axis] = time * s.speed;
    });

    // Toy train with click boost
    if (trainBoost > 0) trainBoost = Math.max(0, trainBoost - dt * 0.9);
    const trainAngle = time * (0.19 + trainBoost * 0.22) + 1.3;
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
      const age = (time * (0.65 + trainBoost * 0.5) + i / 8) % 1,
        a = trainAngle - age * 0.45;
      m.position.set(
        Math.sin(a) * trackRadius(a),
        1.8 + age * 2,
        Math.cos(a) * trackRadius(a),
      );
      m.scale.setScalar(0.09 + age * 0.32);
      m.visible = inside < 0 && age < 0.87;
    });

    clouds.forEach(({ g, x, phase }) => {
      g.position.x = x + Math.sin(time * 0.035 + phase) * 1.2;
    });
    waters.forEach((w) => {
      w.object.position.y = w.base + Math.sin(time * 2.8 + w.length) * 0.14;
    });
    mistBalls.forEach((mb) => {
      const s = mb.baseScale * (1 + Math.sin(time * 2.2 + mb.phase) * 0.12);
      mb.object.scale.set(s, s * 0.72, s);
    });
    birds.forEach((b, i) => {
      const a = time * 0.12 + i * 0.55;
      b.position.set(
        Math.cos(a) * (12.5 + i * 0.45),
        5.4 + Math.sin(time * 0.4 + i) * 0.45,
        Math.sin(a) * 10.5,
      );
      b.rotation.y = -a;
      b.children.forEach((w, j) => {
        w.rotation.z = (j ? 1 : -1) * (0.2 + Math.sin(time * 4 + i) * 0.4);
      });
    });

    // Floating sunlit dust motes -> glowing golden evening fireflies
    if (!reduced.matches) {
      const posAttr = moteGeo.getAttribute("position") as T.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        const b = moteBase[i];
        posAttr.setXYZ(
          i,
          b.x + Math.sin(time * 0.45 + b.phase) * b.r,
          b.y + Math.cos(time * 0.65 + b.phase * 1.3) * 0.45,
          b.z + Math.cos(time * 0.4 + b.phase) * b.r,
        );
      }
      posAttr.needsUpdate = true;
    }
    moteMat.opacity = 0.25 + night * 0.65;
    moteMat.size = 0.16 + night * 0.12;
    moteMat.color.setRGB(1, 0.96 - night * 0.12, 0.8 - night * 0.45);

    // Botanical blooms spring scale + gentle breeze sway
    sprouts.forEach((s) => {
      s.scale += (1 - s.scale) * smooth * 1.4;
      s.g.scale.setScalar(s.scale * 1.15);
      if (!reduced.matches) {
        s.g.rotation.z = Math.sin(time * 1.6 + s.phase) * 0.06;
      }
    });

    // Petal sparkle bursts
    petalSparks.forEach((p) => {
      if (p.life > 0) {
        p.life -= dt;
        p.velocity.y -= dt * 3.8;
        p.m.position.addScaledVector(p.velocity, dt);
        p.m.scale.setScalar(Math.max(0.01, p.life));
        p.m.visible = p.life > 0;
      }
    });

    // Smooth afternoon <-> twilight/evening lighting transition
    night += (nightTarget - night) * smooth;
    hemisphere.intensity = 2.75 - night * 1.55;
    sun.intensity = 4.3 - night * 3.6;
    rim.intensity = 1.65 - night * 0.55;
    warmBounce.intensity = 0.75 - night * 0.4;
    hemisphere.color.setRGB(
      1 - night * 0.42,
      0.96 - night * 0.36,
      0.86 + night * 0.14,
    );
    windows.forEach((w) => {
      (w.material as T.MeshStandardMaterial).emissiveIntensity =
        0.16 + night * 2.1;
    });
    lanterns.forEach((l) => {
      l.intensity = night * 3.2;
    });
    starMat.opacity = night * 0.9;

    if (celebration > 0 && !stopped) {
      celebration -= dt;
      confetti.forEach(({ m, velocity: v }) => {
        m.visible = celebration > 0;
        v.y -= dt * 1.8;
        m.position.addScaledVector(v, dt);
        m.rotation.x += dt * 2;
        m.rotation.z += dt;
      });
    }

    if (bloomLife > 0) {
      bloomLife -= dt;
      projection.copy(bloomPoint).project(camera);
      bloomMarker.style.transform = `translate(${(projection.x * 0.5 + 0.5) * host.clientWidth}px,${(-projection.y * 0.5 + 0.5) * host.clientHeight}px) translate(-50%,-100%)`;
    }
    bloomMarker.hidden = bloomLife <= 0;

    renderer.render(scene, camera);

    const w = host.clientWidth,
      h = host.clientHeight;
    places.forEach((p, i) => {
      const pg = placeGroups[i];
      projection
        .set(p.x, pg.position.y + [4.9, 3.5, 4.1, 3.0, 4.1, 3.4, 3.6][i], p.z)
        .project(camera);
      const label = labels[i];
      const marginX = mobile
        ? w * 0.08 + label.offsetWidth / 2 + 4
        : label.offsetWidth / 2 + 10;
      const marginYTop = mobile ? 26 : 36;
      const marginYBottom = mobile ? 20 : 18;
      const labelX = T.MathUtils.clamp(
        (projection.x * 0.5 + 0.5) * w,
        marginX,
        w - marginX,
      );
      const labelY = T.MathUtils.clamp(
        (-projection.y * 0.5 + 0.5) * h,
        marginYTop,
        h - marginYBottom,
      );
      label.style.transform = `translate(${labelX}px,${labelY}px) translate(-50%,-100%)`;
      label.style.visibility =
        inside < 0 &&
        projection.z < 1 &&
        Math.abs(projection.x) < 0.99 &&
        Math.abs(projection.y) < 0.98
          ? "visible"
          : "hidden";
    });
  }
  raf = requestAnimationFrame(animate);

  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    contextLost = true;
    host.classList.add("lost");
    host.dataset.error =
      "The little world is taking a breather. All the real work is in the field guide.";
  });

  function leaveIsland() {
    inside = -1;
    home.visible = balloon.visible = true;
    placeGroups.forEach((g) => (g.visible = true));
    bridges.forEach((g) => (g.visible = true));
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
        letterDestination.set(p.x, p.y + 2, p.z);
      }
      inside = index;
      riding = false;
      options.rideEnd();
      home.visible = balloon.visible = false;
      placeGroups.forEach((g, i) => (g.visible = i === index));
      bridges.forEach((g) => (g.visible = false));
      host.dataset.destination = String(index);
      focusTarget.set(p.x, p.y + 1.15, p.z);
      targetPitch = 0.58;
      velocity = 0;
      zoomTarget = mobile ? 3.5 : 3.25;
    },
    home() {
      leaveIsland();
      halo.visible = false;
      focusTarget.set(0, 1.5, 0);
      targetYaw = 0.12;
      targetPitch = 0.72;
      zoomTarget = 1;
      velocity = 0;
      riding = false;
      options.rideEnd();
    },
    highlight(index: number) {
      externalHoverPlace = index;
    },
    ride: startRide,
    isRiding: () => riding,
    night(value: boolean) {
      nightTarget = value ? 1 : 0;
    },
    run(value: boolean) {
      stopped = !value;
      if (!value && riding) {
        riding = false;
        options.rideEnd();
      }
    },
    pause(value: boolean) {
      reading = value;
    },
    plant() {
      riding = false;
      options.rideEnd();
      const p = inside >= 0 ? places[inside] : { x: 0, y: 0.4, z: 0 };
      const a = yaw + 0.65 + (random() - 0.5) * 0.7;
      const r = inside >= 0 ? 1.75 : 3.1;
      plant(
        new T.Vector3(p.x + Math.sin(a) * r, p.y + 0.25, p.z + Math.cos(a) * r),
      );
    },
    celebrate() {
      if (reduced.matches) return;
      whaleTime = 0;
      celebration = 5.5;
      confetti.forEach(({ m, velocity: v }) => {
        m.position.set(0, 7, 0);
        m.visible = true;
        v.set((random() - 0.5) * 8.5, 2.2 + random() * 4.2, (random() - 0.5) * 8.5);
      });
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      const geometries = new Set<T.BufferGeometry>(),
        materials = new Set<T.Material>();
      scene.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.Points) {
          geometries.add(o.geometry);
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) =>
            materials.add(m),
          );
        }
      });
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      paperBump.dispose();
      bloomMarker.remove();
      renderer.dispose();
      sourceGeometries.forEach((g) => g.dispose());
    },
  };
}

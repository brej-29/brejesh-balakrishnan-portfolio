import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { places } from "./places";

type Options = {
  visit: (place: number) => void;
  message: (text: string) => void;
  rideEnd: () => void;
};

/** A small, procedural toy world. No model downloads and no network dependencies. */
export function createWorld(
  host: HTMLElement,
  labels: HTMLElement[],
  options: Options,
) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  host.append(renderer.domElement);
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-20, 20, 16, -16, 0.1, 160);
  const hemisphere = new T.HemisphereLight(0xfff6dd, 0x618e8c, 2.8);
  scene.add(hemisphere);
  const sun = new T.DirectionalLight(0xffecc6, 4.2);
  sun.position.set(-15, 26, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -24,
    right: 24,
    top: 24,
    bottom: -24,
    far: 80,
  });
  sun.shadow.normalBias = 0.06;
  sun.shadow.bias = -0.00015;
  scene.add(sun);
  const rim = new T.DirectionalLight(0xd7edff, 1.5);
  rim.position.set(12, 8, -18);
  scene.add(rim);
  const world = new T.Group();
  scene.add(world);
  const mats = new Map<string, T.MeshStandardMaterial>();
  function material(color: string) {
    if (!mats.has(color))
      mats.set(color, new T.MeshStandardMaterial({ color, roughness: 0.85 }));
    return mats.get(color)!;
  }
  const C = {
    cream: "#fff1cc",
    coral: "#d9553d",
    red: "#b93e36",
    teal: "#32796b",
    mint: "#81b597",
    grass: "#97b58c",
    sand: "#edd6a9",
    rock: "#b98265",
    pink: "#dfaa88",
    ink: "#334e52",
    gold: "#e9af4f",
    blue: "#65b5c3",
    white: "#fff6df",
    lilac: "#a58bae",
  };
  const sphere = new T.SphereGeometry(1, 12, 8);
  const cube = new RoundedBoxGeometry(1, 1, 1, 2, 0.07);
  const cone = new T.ConeGeometry(1, 1, 12);
  const cylinder = new T.CylinderGeometry(1, 1, 1, 32);
  const sourceGeometries = new Set<T.BufferGeometry>();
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
  ) {
    const m = new T.Mesh(geometry, material(color));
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
  ) => mesh(cube, c, p, x, y, z, w, h, d);
  const ball = (
    p: T.Object3D,
    c: string,
    x: number,
    y: number,
    z: number,
    r: number,
    sy = r,
  ) => mesh(sphere, c, p, x, y, z, r, sy, r);
  const cyl = (
    p: T.Object3D,
    c: string,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
  ) => mesh(cylinder, c, p, x, y, z, r, h, r);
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
  const lanterns: T.PointLight[] = [];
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
      emissive: "#ffad37",
      emissiveIntensity: 0.15,
      roughness: 0.5,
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
    ball(t, color, 0, 1.2, 0, 0.55, 0.8);
    ball(t, color, 0.25, 1.65, 0, 0.42, 0.6);
    ball(t, color, -0.26, 1.45, 0.1, 0.4, 0.55);
    return t;
  }
  function island(x: number, y: number, z: number, r: number) {
    const g = group(world, x, y, z);
    mesh(new T.CylinderGeometry(r, r * 0.85, 0.65, 48), C.sand, g, 0, -0.35);
    mesh(
      new T.CylinderGeometry(r * 0.87, r * 0.44, 1.6, 12),
      C.rock,
      g,
      0,
      -1.35,
    );
    mesh(
      new T.CylinderGeometry(r * 0.45, r * 0.1, 1.15, 9),
      C.pink,
      g,
      0.13,
      -2.65,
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
        -1,
        Math.sin(a) * r * 0.7,
        r * 0.22,
        0.6,
      );
      stone.rotation.z = a;
    }
    return g;
  }
  const home = island(0, 0.4, 0, 5.1);
  cyl(home, C.sand, 0, 0.13, 0, 4.7, 0.08);
  cyl(home, C.grass, 0, 0.18, 0, 3.6, 0.08);
  // A small circular railway, with individual wooden sleepers and brass rails.
  for (const r of [4.03, 4.35]) {
    const rail = mesh(
      new T.TorusGeometry(r, 0.035, 5, 128),
      C.ink,
      home,
      0,
      0.29,
    );
    rail.rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 86; i++) {
    const a = (i * Math.PI * 2) / 86;
    const tie = box(
      home,
      C.rock,
      Math.sin(a) * 4.19,
      0.23,
      Math.cos(a) * 4.19,
      0.6,
      0.08,
      0.12,
    );
    tie.rotation.y = -a;
  }
  // Post office, canopy, letter box, courtyard and hand-built details.
  const post = group(home, 0.6, 0.2, -0.7);
  box(post, C.cream, 0, 0.8, 0, 2.25, 1.6, 1.8);
  const roof = mesh(
    new T.CylinderGeometry(0, 1.8, 1, 4),
    C.coral,
    post,
    0,
    1.95,
  );
  roof.rotation.y = Math.PI / 4;
  box(post, C.coral, 0, 0.38, 0.93, 0.48, 0.75, 0.08);
  glowWindow(post, -0.7, 0.95, 0.93, 0.43, 0.53);
  glowWindow(post, 0.7, 0.95, 0.93, 0.43, 0.53);
  box(post, C.teal, 0, 1.35, 1.2, 2.5, 0.12, 0.8);
  for (const x of [-1.1, 1.1]) cyl(post, C.cream, x, 0.7, 1.48, 0.055, 1.4);
  box(post, C.sand, 0, 0, 1.5, 2.5, 0.12, 1.3);
  for (let i = 0; i < 4; i++)
    box(home, C.cream, 0.6, 0.26, 1.6 + i * 0.44, 0.7, 0.08, 0.3);
  const mailbox = group(home, -0.9, 0.2, 1.7);
  cyl(mailbox, C.ink, 0, 0.4, 0, 0.06, 0.8);
  box(mailbox, C.coral, 0, 0.9, 0, 0.55, 0.45, 0.38);
  box(mailbox, C.ink, 0, 0.96, 0.2, 0.34, 0.035, 0.02);
  mailbox.userData.action = "mail";
  pickables.push(mailbox);
  tree(home, -2, -1.2, 1.35);
  tree(home, 2.3, -1.8, 1.1, C.mint);
  tree(home, -2.6, 1.1, 0.8, C.mint);
  const porchLight = new T.PointLight(0xffba62, 0, 7, 1.5);
  porchLight.position.set(0.6, 1.5, 1.2);
  home.add(porchLight);
  lanterns.push(porchLight);
  // Courtyard pond, a tiny clock and a resident who has nowhere urgent to be.
  const pond = cyl(home, C.blue, 2.1, 0.25, 1.5, 0.7, 0.04);
  pond.scale.z *= 0.7;
  for (let i = 0; i < 9; i++) {
    const a = (i * Math.PI * 2) / 9;
    ball(
      home,
      C.sand,
      2.1 + Math.cos(a) * 0.72,
      0.26,
      1.5 + Math.sin(a) * 0.5,
      0.14,
      0.08,
    );
  }
  const clock = cyl(post, C.cream, 0, 1.95, 0.91, 0.23, 0.05);
  clock.rotation.x = Math.PI / 2;
  box(post, C.ink, 0, 2, 0.95, 0.025, 0.12, 0.02);
  box(post, C.ink, 0.05, 1.95, 0.95, 0.12, 0.025, 0.02);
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
  for (let i = 0; i < 22; i++) {
    const a = random() * Math.PI * 2,
      r = 2.8 + random() * 0.5;
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    cyl(home, C.teal, x, 0.35, z, 0.014, 0.3);
    ball(home, i % 2 ? C.gold : C.coral, x, 0.53, z, 0.09, 0.06);
  }
  // A striped passenger balloon. Twelve curved fabric panels share the silhouette.
  const balloon = group(world, 0.1, 7.4, 0.1);
  for (let i = 0; i < 12; i++) {
    mesh(
      new T.SphereGeometry(
        2.05,
        5,
        24,
        (i * Math.PI) / 6,
        Math.PI / 6 + 0.003,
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
  box(balloon, C.rock, 0, -3.35, 0, 1, 0.64, 0.8);
  box(balloon, C.sand, 0, -3.04, 0, 1.1, 0.09, 0.88);
  for (const x of [-0.44, 0.44])
    for (const z of [-0.32, 0.32]) cyl(balloon, C.ink, x, -2.65, z, 0.017, 0.9);
  for (let i = 0; i < 5; i++)
    box(balloon, C.sand, -0.4 + i * 0.2, -3.34, 0.41, 0.025, 0.48, 0.02);
  ball(balloon, C.cream, 0, -2.9, 0, 0.16);
  balloon.userData.action = "balloon";
  pickables.push(balloon);
  // Curved bunting between two courtyard posts.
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
  }
  const placeGroups: T.Group[] = [];
  const spinners: {
    object: T.Object3D;
    axis: "x" | "z" | "y";
    speed: number;
  }[] = [];
  const waters: { object: T.Mesh; base: number; length: number }[] = [];
  places.forEach((place, i) => {
    const g = island(place.x, place.y, place.z, i === 3 ? 2.65 : 2.35);
    g.userData.place = i;
    pickables.push(g);
    placeGroups.push(g);
    // Little walking bridges connect the islands to the central post office.
    const distance = Math.hypot(place.x, place.z),
      direction = new T.Vector3(place.x, 0, place.z).normalize();
    const bridge = group(world);
    bridge.rotation.y = Math.atan2(place.x, place.z);
    const length = distance - 6.7;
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
    for (let j = 0; j <= Math.ceil(length / 0.22); j++) {
      const z = 4.7 + (j * length) / Math.ceil(length / 0.22);
      const y = 0.4 + ((place.y - 0.4) * j) / Math.ceil(length / 0.22);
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
    // Every place has a landing path and a small numbered sign.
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
    const lamp = group(g, 1.4, 0.15, 0.8);
    cyl(lamp, C.ink, 0, 0.65, 0, 0.025, 1.3);
    const bulb = ball(lamp, C.gold, 0, 1.37, 0, 0.13, 0.18);
    bulb.material = new T.MeshStandardMaterial({
      color: C.gold,
      emissive: "#ffb348",
      emissiveIntensity: 0.1,
    });
    windows.push(bulb);
    mesh(cone, C.teal, lamp, 0, 1.62, 0, 0.21, 0.15, 0.21);
    if (i === 0 || i === 2) {
      const light = new T.PointLight(0xffc26b, 0, 5, 1.6);
      light.position.set(1.4, 1.5, 0.8);
      g.add(light);
      lanterns.push(light);
    }
    tree(g, 1.3, -0.9, 0.8, i % 2 ? C.mint : C.teal);
    tree(g, -1.3, -0.8, 0.6, C.mint);
    if (i === 0) {
      // Candy-striped lookout, balcony, conical roof and telescope.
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
      cyl(g, C.gold, 0, 3.45, 0, 0.5, 0.7);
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
      ball(g, C.gold, 0, 4.45, 0, 0.12);
      glowWindow(g, 0, 1.5, 0.62, 0.23, 0.45);
      box(g, C.ink, 0, 0.48, 0.66, 0.35, 0.7, 0.08);
    } else if (i === 1) {
      // Books are buildings here, with a little reading canopy.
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
      box(g, C.rock, 0, 0.4, 1.3, 1.3, 0.15, 0.45);
      for (const x of [-0.5, 0.5]) box(g, C.teal, x, 0.2, 1.3, 0.1, 0.4, 0.4);
      box(g, C.cream, 0.1, 0.52, 1.3, 0.4, 0.08, 0.3).rotation.y = 0.3;
    } else if (i === 2) {
      // A little theatre with a scalloped awning and a wind-up key.
      box(g, C.lilac, 0, 1.05, 0, 2, 1.9, 1.5);
      box(g, C.cream, 0, 2.07, 0, 2.25, 0.18, 1.7);
      mesh(cone, C.coral, g, 0, 2.6, 0, 1.5, 1.05, 1.2).rotation.y =
        Math.PI / 4;
      box(g, C.ink, 0, 1.1, 0.78, 1.35, 1.1, 0.08);
      for (const x of [-0.5, 0.5])
        box(g, C.red, x, 1.12, 0.84, 0.3, 1.12, 0.08);
      for (let j = 0; j < 7; j++)
        ball(g, j % 2 ? C.coral : C.cream, -0.9 + j * 0.3, 1.8, 0.9, 0.15, 0.1);
      const key = group(g, 0, 3.35, 0);
      for (const x of [-0.2, 0.2]) {
        const ring = mesh(
          new T.TorusGeometry(0.21, 0.07, 6, 16),
          C.gold,
          key,
          x,
          0.1,
        );
        ring.rotation.y = 0.3;
      }
      cyl(key, C.gold, 0, -0.25, 0, 0.055, 0.5);
      spinners.push({ object: key, axis: "y", speed: 0.45 });
    } else if (i === 3) {
      // A glasshouse, tiled growing beds and a brass weather vane.
      box(g, C.cream, 0, 0.15, -0.1, 2.25, 0.2, 1.8);
      const glass = box(g, C.blue, 0, 0.9, -0.1, 2.05, 1.3, 1.6);
      glass.material = new T.MeshStandardMaterial({
        color: C.blue,
        transparent: true,
        opacity: 0.55,
        roughness: 0.3,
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
      for (let j = 0; j < 5; j++) tree(g, -0.7 + j * 0.35, -0.1, 0.4, C.teal);
      for (let j = 0; j < 3; j++) {
        box(g, C.rock, -0.7 + j * 0.7, 0.24, 1.25, 0.5, 0.2, 0.6);
        ball(g, C.coral, -0.7 + j * 0.7, 0.45, 1.25, 0.17);
      }
    } else {
      // Windmill with four sail frames, a small door and sacks of numbers.
      mesh(new T.CylinderGeometry(0.65, 1, 2.4, 12), C.cream, g, 0, 1.3);
      mesh(cone, C.teal, g, 0, 2.95, 0, 1.1, 1, 1.1);
      box(g, C.coral, 0, 0.55, 0.98, 0.43, 0.8, 0.08);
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
      spinners.push({ object: sails, axis: "z", speed: 0.35 });
      for (let j = 0; j < 3; j++)
        ball(g, C.gold, 1.2, 0.4, j * 0.4, 0.25, 0.35);
    }
    // Streams fall into the sky, then turn into mist.
    const water = group(g, i % 2 ? 1.2 : -1.2, 0, 1.7);
    box(water, C.blue, 0, 0.12, -0.35, 0.5, 0.08, 1.1);
    for (let j = 0; j < 5; j++) {
      const stream = box(
        water,
        j % 2 ? C.white : C.blue,
        -0.2 + j * 0.1,
        -1.8,
        0.2,
        0.08,
        3.6 + j * 0.2,
        0.08,
      );
      waters.push({ object: stream, base: -1.8, length: j });
    }
    for (let j = 0; j < 4; j++)
      ball(
        water,
        C.white,
        (random() - 0.5) * 0.7,
        -3.7 - random() * 0.3,
        0.2 + random() * 0.3,
        0.3 + random() * 0.2,
        0.22,
      );
  });
  // Toy railway locomotive and two carriages.
  const train: T.Group[] = [];
  for (let k = 0; k < 3; k++) {
    const wagon = group(home);
    train.push(wagon);
    box(wagon, C.ink, 0, 0.45, 0, 0.55, 0.13, 0.9);
    for (const x of [-0.3, 0.3])
      for (const z of [-0.28, 0.28]) {
        const wheel = cyl(wagon, C.ink, x, 0.33, z, 0.15, 0.08);
        wheel.rotation.z = Math.PI / 2;
        ball(wagon, C.gold, x * 1.13, 0.33, z, 0.055);
      }
    if (k === 0) {
      const boiler = cyl(wagon, C.coral, 0, 0.68, 0.15, 0.25, 0.6);
      boiler.rotation.x = Math.PI / 2;
      box(wagon, C.coral, 0, 0.85, -0.3, 0.55, 0.65, 0.38);
      box(wagon, C.cream, 0, 1.2, -0.3, 0.7, 0.1, 0.53);
      cyl(wagon, C.ink, 0, 1.03, 0.32, 0.09, 0.3);
      ball(wagon, C.gold, 0, 0.7, 0.49, 0.09);
    } else {
      box(wagon, k === 1 ? C.gold : C.teal, 0, 0.75, 0, 0.57, 0.52, 0.8);
      box(wagon, C.cream, 0, 1.08, 0, 0.67, 0.12, 0.93);
      for (const x of [-0.3, 0.3])
        for (const z of [-0.23, 0.23])
          box(wagon, C.blue, x, 0.83, z, 0.025, 0.23, 0.22);
    }
    wagon.userData.action = "train";
    pickables.push(wagon);
  }
  const smoke = Array.from({ length: 8 }, () => {
    const m = ball(world, C.white, 0, 0, 0, 0.2);
    m.castShadow = false;
    return m;
  });
  // Soft banks of cloud surround the scene without obscuring its paths.
  const clouds: { g: T.Group; x: number; phase: number }[] = [];
  for (let i = 0; i < 13; i++) {
    const a = (i * Math.PI * 2) / 13;
    const r = 16 + random() * 7;
    const g = group(world, Math.sin(a) * r, -3 + random() * 5, Math.cos(a) * r);
    for (let j = 0; j < 5; j++) {
      const c = ball(
        g,
        C.white,
        (j - 2) * 0.8,
        Math.sin(j) * 0.25,
        random() * 0.5,
        0.75 + random() * 0.55,
        0.4 + random() * 0.25,
      );
      c.castShadow = false;
    }
    clouds.push({ g, x: g.position.x, phase: random() * 6 });
  }
  // Seabirds are two folded wings, not sprites.
  const birds: T.Group[] = [];
  for (let i = 0; i < 7; i++) {
    const b = group(world);
    birds.push(b);
    for (const sign of [-1, 1]) {
      const wing = box(b, C.cream, sign * 0.18, 0, 0, 0.42, 0.035, 0.13);
      wing.rotation.z = sign * 0.3;
    }
  }
  // Distant night lights and a confetti burst for the completed passport.
  const starGeo = new T.BufferGeometry();
  const starPositions = new Float32Array(110 * 3);
  for (let i = 0; i < 110; i++) {
    starPositions[i * 3] = (random() - 0.5) * 90;
    starPositions[i * 3 + 1] = 10 + random() * 30;
    starPositions[i * 3 + 2] = -25 - random() * 25;
  }
  starGeo.setAttribute("position", new T.BufferAttribute(starPositions, 3));
  const starMat = new T.PointsMaterial({
    color: C.cream,
    size: 0.12,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  world.add(new T.Points(starGeo, starMat));
  const confetti: { m: T.Mesh; velocity: T.Vector3 }[] = [];
  for (let i = 0; i < 70; i++) {
    const m = box(
      world,
      [C.coral, C.gold, C.cream, C.lilac][i % 4],
      0,
      0,
      0,
      0.13,
      0.05,
      0.2,
    );
    m.visible = false;
    m.castShadow = false;
    confetti.push({ m, velocity: new T.Vector3() });
  }
  // Complete the passport and an improbable local resident comes to say hello.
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
  box(whale, C.gold, 0, 1.05, 0, 0.9, 0.12, 1.5);
  const whaleSpout = group(whale, 0, 1.3, 1);
  for (let i = 0; i < 4; i++)
    ball(whaleSpout, C.white, (i - 1.5) * 0.15, i * 0.25, 0, 0.12 + i * 0.04);
  let whaleTime = -1;
  // Folded envelopes fly from the post office to each selected destination.
  const letter = group(world);
  letter.visible = false;
  box(letter, C.cream, 0, 0, 0, 0.55, 0.36, 0.05);
  const fold = mesh(cone, C.sand, letter, 0, 0.04, 0.04, 0.27, 0.18, 0.02);
  fold.rotation.z = Math.PI;
  ball(letter, C.coral, 0, -0.02, 0.07, 0.05, 0.05);
  let letterTime = 4;
  const letterDestination = new T.Vector3();
  const sprouts: { g: T.Group; scale: number }[] = [];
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
    const flower = group(world, point.x, point.y, point.z);
    cyl(flower, C.teal, 0, 0.3, 0, 0.025, 0.6);
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      ball(
        flower,
        C.coral,
        Math.cos(a) * 0.14,
        0.65,
        Math.sin(a) * 0.14,
        0.13,
        0.07,
      );
    }
    ball(flower, C.gold, 0, 0.68, 0, 0.09, 0.07);
    flower.scale.setScalar(reduced.matches ? 1 : 0.01);
    sprouts.push({ g: flower, scale: reduced.matches ? 1 : 0 });
    options.message("A little more life in the world. Keep planting.");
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
  let focusTarget = new T.Vector3(0, 1.7, 0),
    focus = focusTarget.clone();
  const ray = new T.Raycaster(),
    pointer = new T.Vector2();
  const projection = new T.Vector3();
  const halo = mesh(
    new T.TorusGeometry(2.48, 0.035, 5, 64),
    C.cream,
    world,
    0,
    -10,
    0,
  );
  halo.rotation.x = Math.PI / 2;
  halo.castShadow = false;
  halo.visible = false;
  // Batch static scenery by material. Moving parts and interactive objects stay separate.
  const dynamic = new Set<T.Object3D>([
    ...train,
    ...windows,
    ...gardens,
    ...spinners.map((s) => s.object),
    pip,
    mailbox,
    ...waters.map((w) => w.object),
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
    const span = aspect < 1 ? 33 : aspect < 1.35 ? 36 : 40;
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
    riding = !riding;
    rideTime = 0;
    focusTarget.set(0, 2.5, 0);
    zoomTarget = riding ? 1.35 : 1;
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
    } else {
      coordinates(e);
      const hit = ray.intersectObjects(pickables, true)[0];
      canvas.style.cursor = hit ? "pointer" : "grab";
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
    const hit = ray.intersectObjects(pickables, true)[0];
    if (hit) {
      let o: T.Object3D | null = hit.object;
      while (o && o.userData.place === undefined && !o.userData.action)
        o = o.parent;
      if (o?.userData.place !== undefined) options.visit(o.userData.place);
      else if (o?.userData.action === "balloon") {
        startRide();
        options.rideEnd();
      } else if (o?.userData.action === "train") {
        time += 2;
        options.message(
          "All aboard the very scenic route. Next stop: absolutely no rush.",
        );
      } else if (o?.userData.action === "mail")
        options.message(
          "A note from Brejesh: thanks for taking the long way round.",
        );
      else if (o?.userData.action === "pip")
        options.message(
          "This is Pip, the postmaster. Excellent listener. Terrible at deadlines.",
        );
    } else {
      const soil = ray.intersectObjects(gardens, false)[0];
      if (soil) plant(soil.point);
    }
  });
  const wheelHandler = (e: WheelEvent) => {
    e.preventDefault();
    zoomTarget = T.MathUtils.clamp(zoomTarget - e.deltaY * 0.0007, 0.8, 1.65);
  };
  canvas.addEventListener("wheel", wheelHandler, { passive: false });
  function animate(now: number) {
    if (disposed) return;
    raf = requestAnimationFrame(animate);
    const dt = Math.min((now - last) / 1000, 0.04);
    last = now;
    if (document.hidden || reading || contextLost) return;
    const smooth = reduced.matches ? 1 : 1 - Math.exp(-dt * 5);
    if (!stopped) time += dt;
    if (!drag && !reduced.matches) {
      targetYaw += velocity;
      velocity *= Math.exp(-dt * 7);
    }
    if (riding && !stopped) {
      rideTime += dt;
      targetYaw += dt * 0.14;
      targetPitch = 0.65 + Math.sin(rideTime * 0.25) * 0.08;
      if (rideTime > 45) {
        riding = false;
        zoomTarget = 1;
        options.rideEnd();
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
    balloon.position.y = 7.4 + Math.sin(time * 0.55) * 0.25;
    balloon.rotation.z = Math.sin(time * 0.4) * 0.035;
    pip.rotation.y = Math.sin(time * 0.3) * 0.7;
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
    }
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
    const trainAngle = time * 0.19 + 1.3;
    train.forEach((w, i) => {
      const a = trainAngle - i * 0.28;
      w.position.set(Math.sin(a) * 4.19, 0, Math.cos(a) * 4.19);
      w.rotation.y = a + Math.PI / 2;
    });
    smoke.forEach((m, i) => {
      const age = (time * 0.65 + i / 8) % 1,
        a = trainAngle - age * 0.45;
      m.position.set(Math.sin(a) * 4.19, 1.8 + age * 2, Math.cos(a) * 4.19);
      m.scale.setScalar(0.09 + age * 0.3);
      m.visible = age < 0.87;
    });
    clouds.forEach(({ g, x, phase }) => {
      g.position.x = x + Math.sin(time * 0.035 + phase) * 1.2;
    });
    waters.forEach((w) => {
      w.object.position.y = w.base + Math.sin(time * 2.5 + w.length) * 0.12;
    });
    birds.forEach((b, i) => {
      const a = time * 0.12 + i * 0.55;
      b.position.set(
        Math.cos(a) * (12 + i * 0.4),
        5 + Math.sin(time * 0.4 + i) * 0.4,
        Math.sin(a) * 10,
      );
      b.rotation.y = -a;
      b.children.forEach((w, j) => {
        w.rotation.z = (j ? 1 : -1) * (0.2 + Math.sin(time * 4 + i) * 0.4);
      });
    });
    sprouts.forEach((s) => {
      s.scale += (1 - s.scale) * smooth;
      s.g.scale.setScalar(s.scale);
    });
    night += (nightTarget - night) * smooth;
    hemisphere.intensity = 2.8 - night * 1.5;
    sun.intensity = 4.2 - night * 3.5;
    rim.intensity = 1.5 - night * 0.7;
    hemisphere.color.setRGB(
      1 - night * 0.45,
      0.96 - night * 0.4,
      0.85 + night * 0.15,
    );
    windows.forEach((w) => {
      (w.material as T.MeshStandardMaterial).emissiveIntensity =
        0.15 + night * 2;
    });
    lanterns.forEach((l) => {
      l.intensity = night * 3;
    });
    starMat.opacity = night;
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
    renderer.render(scene, camera);
    const w = host.clientWidth,
      h = host.clientHeight;
    places.forEach((p, i) => {
      projection
        .set(p.x, p.y + [4.7, 3.3, 4, 2.9, 4.1][i], p.z)
        .project(camera);
      const label = labels[i];
      label.style.transform = `translate(${(projection.x * 0.5 + 0.5) * w}px,${(-projection.y * 0.5 + 0.5) * h}px) translate(-50%,-100%)`;
      label.style.visibility =
        projection.z < 1 &&
        Math.abs(projection.x) < 0.94 &&
        Math.abs(projection.y) < 0.88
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
  return {
    visit(index: number) {
      const p = places[index];
      halo.position.set(p.x, p.y + 0.2, p.z);
      halo.visible = true;
      if (!reduced.matches) {
        letterTime = 0;
        letterDestination.set(p.x, p.y + 2, p.z);
      }
      focusTarget.set(p.x * 0.19, 1.7, p.z * 0.19);
      if (!riding) zoomTarget = host.clientWidth < 650 ? 1.08 : 1.04;
    },
    home() {
      focusTarget.set(0, 1.7, 0);
      targetYaw = 0.12;
      targetPitch = 0.72;
      zoomTarget = 1;
      velocity = 0;
      riding = false;
      options.rideEnd();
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
      const a = random() * Math.PI * 2;
      plant(new T.Vector3(Math.cos(a) * 2.7, 0.65, Math.sin(a) * 2.7));
    },
    celebrate() {
      if (reduced.matches) return;
      whaleTime = 0;
      celebration = 5;
      confetti.forEach(({ m, velocity: v }) => {
        m.position.set(0, 7, 0);
        m.visible = true;
        v.set((random() - 0.5) * 8, 2 + random() * 4, (random() - 0.5) * 8);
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
      renderer.dispose();
      sourceGeometries.forEach((g) => g.dispose());
    },
  };
}

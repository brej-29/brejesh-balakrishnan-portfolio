import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export function createMachine(host: HTMLElement, onInspect: () => void) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  renderer.setClearColor(0xede9df, 0);
  host.append(renderer.domElement);
  renderer.domElement.setAttribute("aria-hidden", "true");
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(34, 1, 0.1, 80);
  camera.position.set(10, 8, 13);
  camera.lookAt(0, 1.5, 0);
  scene.add(new T.HemisphereLight(0xfffcf1, 0x8c9688, 3));
  const sun = new T.DirectionalLight(0xfff4df, 4);
  sun.position.set(-6, 12, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);
  const fill = new T.DirectionalLight(0xe2f5ff, 1.3);
  fill.position.set(5, 3, -4);
  scene.add(fill);
  const ground = new T.Mesh(
    new T.PlaneGeometry(200, 200),
    new T.ShadowMaterial({ opacity: 0.15 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.28;
  ground.receiveShadow = true;
  scene.add(ground);
  const assembly = new T.Group();
  scene.add(assembly);
  const cream = new T.MeshStandardMaterial({
    color: 0xe7dfcc,
    roughness: 0.65,
  });
  const dark = new T.MeshStandardMaterial({
    color: 0x283b37,
    roughness: 0.5,
    metalness: 0.35,
  });
  const red = new T.MeshStandardMaterial({
    color: 0xcd482c,
    roughness: 0.38,
    metalness: 0.15,
  });
  const mint = new T.MeshStandardMaterial({
    color: 0x7eaaa0,
    roughness: 0.45,
    metalness: 0.2,
  });
  const brass = new T.MeshStandardMaterial({
    color: 0xb99b60,
    roughness: 0.3,
    metalness: 0.7,
  });
  const rubber = new T.MeshStandardMaterial({
    color: 0x30342e,
    roughness: 0.9,
  });
  const parts: { mesh: T.Object3D; base: number; level: number }[] = [];
  const rotors: { group: T.Group; speed: number }[] = [];
  function mesh(
    g: T.BufferGeometry,
    m: T.Material,
    p: T.Object3D,
    x = 0,
    y = 0,
    z = 0,
  ) {
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = true;
    o.receiveShadow = true;
    p.add(o);
    return o;
  }
  function cylinder(
    r: number,
    h: number,
    m: T.Material,
    p: T.Object3D,
    x = 0,
    y = 0,
    z = 0,
  ) {
    return mesh(new T.CylinderGeometry(r, r, h, 64), m, p, x, y, z);
  }
  function box(
    w: number,
    h: number,
    d: number,
    m: T.Material,
    p: T.Object3D,
    x = 0,
    y = 0,
    z = 0,
  ) {
    return mesh(
      Math.min(w, h, d) > 0.15
        ? new RoundedBoxGeometry(w, h, d, 2, 0.035)
        : new T.BoxGeometry(w, h, d),
      m,
      p,
      x,
      y,
      z,
    );
  }
  function ring(
    r: number,
    t: number,
    m: T.Material,
    p: T.Object3D,
    x = 0,
    y = 0,
    z = 0,
  ) {
    const o = mesh(new T.TorusGeometry(r, t, 12, 90), m, p, x, y, z);
    o.rotation.x = Math.PI / 2;
    return o;
  }
  function layer(y: number, level: number) {
    const g = new T.Group();
    g.position.y = y;
    assembly.add(g);
    parts.push({ mesh: g, base: y, level });
    return g;
  }
  function gear(r: number, p: T.Object3D, m: T.Material) {
    cylinder(r, 0.19, m, p);
    for (let i = 0; i < 32; i++) {
      const a = (i * Math.PI) / 16;
      const tooth = box(
        0.18,
        0.2,
        0.24,
        m,
        p,
        Math.sin(a) * r,
        0,
        Math.cos(a) * r,
      );
      tooth.rotation.y = a;
    }
    cylinder(r * 0.65, 0.205, dark, p);
    cylinder(r * 0.55, 0.215, m, p);
    cylinder(0.18, 0.36, brass, p);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.5;
    cylinder(
      0.34,
      0.3,
      rubber,
      assembly,
      Math.sin(a) * 2.5,
      -0.1,
      Math.cos(a) * 2.5,
    );
  }
  cylinder(3.3, 0.36, dark, assembly, 0, 0.1);
  cylinder(3.24, 0.12, brass, assembly, 0, 0.31);
  cylinder(3.12, 0.24, cream, assembly, 0, 0.49);
  for (let i = 0; i < 100; i++) {
    const a = (i * Math.PI) / 50;
    const mark = box(
      0.023,
      0.1,
      0.12,
      brass,
      assembly,
      Math.sin(a) * 3.25,
      0.13,
      Math.cos(a) * 3.25,
    );
    mark.rotation.y = a;
  }
  ring(2.93, 0.018, dark, assembly, 0, 0.62);
  const lower = layer(0.73, 1);
  cylinder(2.25, 0.16, mint, lower);
  ring(2.15, 0.045, brass, lower, 0, 0.13);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    cylinder(
      0.055,
      0.07,
      dark,
      lower,
      Math.sin(a) * 2.6,
      -0.04,
      Math.cos(a) * 2.6,
    );
  }
  const rotor = layer(1.05, 2);
  gear(1.64, rotor, red);
  rotors.push({ group: rotor, speed: 0.17 });
  const smallGear = layer(1.05, 2);
  smallGear.position.x = 2.05;
  gear(0.48, smallGear, brass);
  rotors.push({ group: smallGear, speed: -0.58 });
  const frame = layer(1.1, 3);
  for (const x of [-1.55, 1.55]) {
    box(0.29, 2.8, 0.45, cream, frame, x, 1.22, 0);
    box(0.4, 0.18, 0.57, brass, frame, x, 0.02, 0);
    cylinder(0.09, 2.7, brass, frame, x, 1.2, 0.38);
  }
  box(3.6, 0.28, 0.75, red, frame, 0, 2.64);
  box(3.8, 0.12, 0.84, cream, frame, 0, 2.83);
  const barrel = layer(2.25, 4);
  const spindle = cylinder(0.1, 3.3, brass, barrel);
  spindle.rotation.z = Math.PI / 2;
  const wheel = new T.Group();
  barrel.add(wheel);
  wheel.rotation.z = Math.PI / 2;
  cylinder(1.02, 0.84, mint, wheel);
  ring(1.03, 0.085, brass, wheel, 0, -0.46);
  ring(1.03, 0.085, brass, wheel, 0, 0.46);
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    box(
      0.12,
      0.84,
      0.12,
      cream,
      wheel,
      Math.sin(a) * 1.04,
      0,
      Math.cos(a) * 1.04,
    );
  }
  rotors.push({ group: wheel, speed: 0.42 });
  const crown = layer(4.18, 5);
  cylinder(0.65, 0.14, dark, crown);
  cylinder(0.48, 0.34, brass, crown, 0, 0.23);
  cylinder(0.68, 0.09, red, crown, 0, 0.45);
  for (let i = 0; i < 18; i++) {
    const a = (i * Math.PI) / 9;
    const blade = box(
      0.08,
      0.14,
      0.48,
      red,
      crown,
      Math.sin(a) * 0.46,
      0.48,
      Math.cos(a) * 0.46,
    );
    blade.rotation.y = a;
  }
  rotors.push({ group: crown, speed: -0.22 });
  const pointer = layer(0.9, 1);
  box(0.12, 0.12, 1.25, red, pointer, 0, 0, 2.12);
  cylinder(0.18, 0.2, brass, pointer, 0, 0, 1.5);
  // Interchangeable cartridges are artistic interpretations, never benchmark visualizations.
  const gate = layer(1.3, 3);
  for (const x of [-1.6, 1.6]) {
    box(0.55, 2.8, 0.7, dark, gate, x, 1.2);
    cylinder(0.32, 0.15, brass, gate, x, 2.7);
  }
  box(3.7, 0.28, 0.8, cream, gate, 0, 2.6);
  const gateRotor = new T.Group();
  gate.add(gateRotor);
  gateRotor.position.y = 1.25;
  box(2.6, 1.95, 0.22, red, gateRotor);
  for (let i = 0; i < 5; i++)
    box(0.1, 1.4, 0.25, brass, gateRotor, -0.9 + i * 0.45, 0, 0.05);
  rotors.push({ group: gateRotor, speed: 0.25 });
  const library = layer(1.4, 3);
  for (let i = 0; i < 9; i++) {
    const page = box(
      2.8,
      0.16,
      1.8,
      i % 3 === 0 ? mint : cream,
      library,
      0,
      i * 0.29,
    );
    page.rotation.y = (i - 4) * 0.09;
    box(0.35, 0.07, 0.12, red, library, 1.35, i * 0.29, 0.85);
  }
  for (const x of [-1.3, 1.3]) cylinder(0.07, 3, brass, library, x, 1.2, -0.65);
  const lens = layer(2.6, 3);
  for (const x of [-1.6, 1.6]) box(0.22, 2.8, 0.45, cream, lens, x, -0.25);
  const optics = new T.Group();
  lens.add(optics);
  optics.rotation.x = 0.45;
  for (let i = 0; i < 4; i++) {
    const optic = ring(
      1.25 - i * 0.19,
      0.11,
      i % 2 ? brass : red,
      optics,
      0,
      0,
      i * 0.23,
    );
    optic.rotation.x = 0;
  }
  mesh(new T.IcosahedronGeometry(0.7, 0), mint, optics, 0, 0, 0.35);
  rotors.push({ group: optics, speed: 0.18 });
  const route = layer(1.5, 3);
  for (let i = 0; i < 3; i++) {
    const track = ring(
      1.7 - i * 0.38,
      0.075,
      i % 2 ? mint : brass,
      route,
      0,
      i * 0.7,
    );
    track.rotation.z = 0.24 * (i % 2 ? -1 : 1);
    cylinder(
      0.08,
      2.9,
      cream,
      route,
      Math.sin(i * 2.1) * 1.2,
      1,
      Math.cos(i * 2.1) * 1.2,
    );
  }
  const orbit = new T.Group();
  route.add(orbit);
  orbit.position.y = 1.4;
  mesh(new T.SphereGeometry(0.27, 24, 16), red, orbit, 1.05, 0, 0);
  rotors.push({ group: orbit, speed: 0.6 });
  const modules = [gate, library, lens, route];
  modules.forEach((m) => (m.visible = false));
  const beads: Array<{ object: T.Mesh; offset: number }> = [];
  for (let i = 0; i < 12; i++) {
    const object = mesh(
      new T.SphereGeometry(0.095, 12, 10),
      i % 3 === 0 ? red : brass,
      assembly,
    );
    object.visible = false;
    beads.push({ object, offset: i * 0.1 });
  }
  let signalTime = 10;
  let targetYaw = -0.32,
    yaw = -0.32,
    velocity = 0,
    explode = 0,
    targetExplode = 0,
    running = !reduced.matches,
    impulse = 0,
    dragging = false,
    moved = 0,
    previousX = 0,
    downX = 0;
  let last = 0,
    raf = 0,
    active = true,
    inspectionPaused = false;
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.zoom = w < 550 ? 0.82 : 1;
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  const canvas = renderer.domElement;
  canvas.addEventListener("pointerdown", (e) => {
    dragging = true;
    downX = previousX = e.clientX;
    moved = 0;
    canvas.setPointerCapture(e.pointerId);
    host.classList.add("dragging");
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const d = e.clientX - previousX;
    targetYaw += d * 0.008;
    velocity = d * 0.002;
    previousX = e.clientX;
    moved = Math.abs(e.clientX - downX);
  });
  function release() {
    dragging = false;
    host.classList.remove("dragging");
  }
  canvas.addEventListener("pointerup", () => {
    release();
    if (moved < 5) onInspect();
  });
  canvas.addEventListener("pointercancel", release);
  function animate(now: number) {
    raf = requestAnimationFrame(animate);
    if (!active || inspectionPaused) return;
    const dt = Math.min((now - last) / 1000, 0.035);
    last = now;
    if (!dragging && !reduced.matches) {
      targetYaw += velocity;
      velocity *= 0.93;
    }
    yaw += (targetYaw - yaw) * (reduced.matches ? 1 : 0.1);
    assembly.rotation.y = yaw;
    explode += (targetExplode - explode) * (reduced.matches ? 1 : 0.075);
    for (const p of parts)
      p.mesh.position.y = p.base + p.level * explode * 0.32;
    impulse *= 0.96;
    if (running && !inspectionPaused) signalTime += dt;
    for (const bead of beads) {
      const t = signalTime - bead.offset;
      bead.object.visible = t >= 0 && t < 2.8;
      if (bead.object.visible) {
        const a = t * 4 + bead.offset * 5;
        bead.object.position.set(
          Math.sin(a) * (1 + t * 0.45),
          4.6 - t * 1.42 + Math.abs(Math.sin(t * 7)) * 0.15,
          Math.cos(a) * (1 + t * 0.45),
        );
      }
    }
    if (running && !inspectionPaused)
      for (const r of rotors)
        r.group.rotation.y += dt * r.speed * (1 + impulse * 5);
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(animate);
  const visibility = () => {
    active = !document.hidden;
    last = performance.now();
  };
  document.addEventListener("visibilitychange", visibility);
  const motion = () => {
    running = !reduced.matches;
  };
  reduced.addEventListener("change", motion);
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    host.classList.add("lost");
    host.setAttribute(
      "data-error",
      "The 3D view paused. The catalog still works. Reload to restore the machine.",
    );
  });
  return {
    select(index: number) {
      targetYaw = -0.32 + index * 0.68;
      const kind = index % 5;
      frame.visible = barrel.visible = crown.visible = kind === 0;
      modules.forEach((m, i) => (m.visible = i === kind - 1));
      red.color.setHex(
        [0xcd482c, 0xb85e30, 0x447e74, 0xbc633f, 0xb58b35][kind],
      );
      mint.color.setHex(
        [0x7eaaa0, 0x8faaa6, 0xc1b589, 0xa3a98c, 0x709f9b][kind],
      );
      impulse = 2;
    },
    explode(value: boolean) {
      targetExplode = value ? 1 : 0;
    },
    run(value: boolean) {
      running = value;
    },
    pause(value: boolean) {
      inspectionPaused = value;
    },
    pulse() {
      impulse = 5;
      velocity = 0.025;
      signalTime = 0;
    },
    dispose() {
      cancelAnimationFrame(raf);
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      reduced.removeEventListener("change", motion);
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          const materials = Array.isArray(o.material)
            ? o.material
            : [o.material];
          materials.forEach((m) => m.dispose());
        }
      });
      renderer.dispose();
    },
  };
}

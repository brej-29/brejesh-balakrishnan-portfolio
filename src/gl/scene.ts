// BREJ·OS latent space.
//
// One continuous computational environment whose state is a function of
// scroll position. Particle positions are evaluated analytically in the
// vertex shader from per-stage formation functions (see shaders.ts), so the
// CPU uploads nothing per frame and the field can carry tens of thousands of
// points. Three layers compose the world:
//
//   1. volumetric backdrop — parallaxed fbm haze, stage-tinted
//   2. particle field      — the eight formations, morphed and flow-driven
//   3. structure layer     — line work that materialises per stage
//
// A custom post chain (post.ts) grades the result.
import * as THREE from "three"
import { NOISE, FORMATIONS } from "./shaders"
import { Post, type PostParams } from "./post"

// ── stage looks ────────────────────────────────────────────────
interface StageLook {
  cam: [number, number, number]
  target: [number, number, number]
  fov: number
  /** particle colours, dark theme */
  a: string
  b: string
  /** particle colours, diagnostic-daylight theme */
  dayA: string
  dayB: string
  /** backdrop haze tint */
  haze: string
  dayHaze: string
  bloom: number
  streak: number
  /** ambient rotation of the whole field */
  spin: number
  density: number
}

const LOOKS: StageLook[] = [
  // 01 INGEST — expansive, deep, slow
  { cam: [0, 2, 62], target: [0, 0, 0], fov: 58, a: "#7cebff", b: "#2b4a7d", dayA: "#0e7490", dayB: "#2f4463", haze: "#1a4675", dayHaze: "#a9c0d6", bloom: 0.383, streak: 0.17, spin: 0.016, density: 1.0 },
  // 02 PARSE — flattened, front-on, reading the lattice
  { cam: [0, 0, 52], target: [0, 0, 0], fov: 52, a: "#a8c8e8", b: "#2e5586", dayA: "#1e3a5f", dayB: "#33475f", haze: "#173257", dayHaze: "#b3c4d6", bloom: 0.248, streak: 0.09, spin: 0.004, density: 0.92 },
  // 03 RETRIEVE — orbiting the cluster ring
  { cam: [6, 6, 56], target: [0, 0, 0], fov: 60, a: "#8ee6ff", b: "#7a5cc9", dayA: "#0f766e", dayB: "#42357d", haze: "#2a2a63", dayHaze: "#b0b8d8", bloom: 0.405, streak: 0.2, spin: 0.01, density: 1.0 },
  // 04 TRACE — low and lateral, watching lanes execute
  { cam: [0, -3, 46], target: [4, 0, 0], fov: 62, a: "#ffc26b", b: "#3d5f96", dayA: "#b45309", dayB: "#4a3a2c", haze: "#3a2450", dayHaze: "#cfc0ab", bloom: 0.36, streak: 0.23, spin: 0.006, density: 0.96 },
  // 05 WEIGHTS — angled across the parameter planes
  { cam: [-8, 4, 50], target: [0, 0, 0], fov: 56, a: "#b79bff", b: "#2f6ea8", dayA: "#5b3fbf", dayB: "#3a2f66", haze: "#2e2168", dayHaze: "#b8b2dc", bloom: 0.315, streak: 0.12, spin: 0.008, density: 1.0 },
  // 06 METRICS — square-on to the columns, analytical
  { cam: [0, 3, 58], target: [0, -1, 0], fov: 56, a: "#ffcf8a", b: "#4a7fb5", dayA: "#a16207", dayB: "#3d4a5e", haze: "#243356", dayHaze: "#c3c6b8", bloom: 0.32, streak: 0.14, spin: 0.003, density: 1.0 },
  // 07 EVAL — head-on to the verification rings
  { cam: [0, 0, 50], target: [0, 0, 0], fov: 58, a: "#6fe6a4", b: "#2f5d8f", dayA: "#047857", dayB: "#25514a", haze: "#134450", dayHaze: "#aacbb8", bloom: 0.338, streak: 0.15, spin: 0.009, density: 0.94 },
  // 08 OUTPUT — pulled in close, everything settles
  { cam: [0, 0, 40], target: [0, 0, 0], fov: 50, a: "#ffe0b0", b: "#6ee7ff", dayA: "#155e75", dayB: "#284a5c", haze: "#132c4a", dayHaze: "#b6c8da", bloom: 0.306, streak: 0.11, spin: 0.014, density: 0.82 },
]

export type ThemeName = "dark" | "day"

// ── quality tiers ──────────────────────────────────────────────
interface Tier {
  particles: number
  dpr: number
  post: boolean
  structures: boolean
}

function detectTier(reduced: boolean): { tier: Tier; label: string } {
  const w = innerWidth
  const cores = navigator.hardwareConcurrency ?? 8
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 8
  const coarse = matchMedia("(pointer: coarse)").matches

  if (reduced) return { tier: { particles: 9000, dpr: 1.5, post: true, structures: true }, label: "reduced" }
  if (w < 700 || coarse) {
    const weak = cores <= 4 || mem <= 4
    return weak
      ? { tier: { particles: 12000, dpr: 1.3, post: false, structures: true }, label: "mobile-low" }
      : { tier: { particles: 24000, dpr: 1.6, post: true, structures: true }, label: "mobile" }
  }
  if (cores <= 4 || mem <= 4) return { tier: { particles: 22000, dpr: 1.3, post: true, structures: true }, label: "desktop-low" }
  if (w < 1200) return { tier: { particles: 40000, dpr: 1.6, post: true, structures: true }, label: "desktop" }
  return { tier: { particles: 60000, dpr: 1.75, post: true, structures: true }, label: "desktop-high" }
}

// ── shaders ────────────────────────────────────────────────────
const PARTICLE_VERT = /* glsl */ `
  attribute vec4 aSeed;
  attribute float aRole;

  uniform float uTime;
  uniform float uMix;
  uniform float uTurb;
  uniform float uSize;
  uniform float uAudio;
  uniform float uPixelRatio;
  uniform float uFocus;
  uniform vec3 uPointer;
  uniform float uPointerForce;
  uniform int uStageA;
  uniform int uStageB;

  varying float vRole;
  varying float vFade;
  varying float vSoft;

  ${NOISE}
  ${FORMATIONS}

  void main() {
    vec3 pa = formation(uStageA, aSeed, uTime);
    vec3 pb = formation(uStageB, aSeed, uTime);
    vec3 p = mix(pa, pb, uMix);

    // incompressible drift — the field is always alive, and swells into
    // turbulence at the midpoint of a stage change before re-crystallising
    vec3 f = flowField(p * 0.055, uTime * 0.5);
    p += f * (0.8 + uTurb * 9.0);

    // pointer pressure: matter eases out of the way of the cursor
    vec3 toP = p - uPointer;
    float d2 = dot(toP, toP);
    p += normalize(toP + 0.001) * (uPointerForce * 90.0 / (d2 + 30.0));

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float dist = -mv.z;
    gl_Position = projectionMatrix * mv;

    // cheap depth-of-field: points away from the focal plane grow and soften
    float coc = clamp(abs(dist - uFocus) / uFocus, 0.0, 1.0);
    float size = uSize * (0.30 + aSeed.w * 0.85) * (1.0 + coc * 0.7) * (1.0 + uAudio * 0.3);
    gl_PointSize = size * uPixelRatio * (58.0 / max(dist, 1.0));

    vRole = aRole;
    vSoft = coc;
    // additive blending accumulates, so each point contributes only a little;
    // density is what builds the volume, not per-point brightness
    vFade = smoothstep(170.0, 26.0, dist) * (1.0 - coc * 0.42);
  }
`

const PARTICLE_FRAG = /* glsl */ `
  precision mediump float;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uAccent;
  uniform float uOpacity;
  varying float vRole;
  varying float vFade;
  varying float vSoft;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    // softer edge for out-of-focus points — reads as real defocus
    float edge = mix(0.14, 0.48, vSoft);
    float alpha = smoothstep(0.5, edge, d);
    if (alpha < 0.01) discard;

    vec3 col = mix(uColorB, uColorA, vRole);
    // a small population burns hot — gives the field its highlights
    col = mix(col, uAccent, step(0.94, vRole) * 0.85);

    gl_FragColor = vec4(col, alpha * vFade * uOpacity);
  }
`

const STRUCT_VERT = /* glsl */ `
  attribute float aStageId;
  attribute float aFlow;
  uniform float uTime;
  uniform float uMix;
  uniform int uStageA;
  uniform int uStageB;
  varying float vAlpha;
  varying float vFlow;

  ${NOISE}

  void main() {
    float wa = 1.0 - step(0.5, abs(aStageId - float(uStageA)));
    float wb = 1.0 - step(0.5, abs(aStageId - float(uStageB)));
    vAlpha = wa * (1.0 - uMix) + wb * uMix;

    vec3 p = position;
    p += flowField(p * 0.05, uTime * 0.4) * 0.5;

    vFlow = fract(aFlow - uTime * 0.09);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
  }
`

const STRUCT_FRAG = /* glsl */ `
  precision mediump float;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlpha;
  varying float vFlow;
  void main() {
    if (vAlpha < 0.01) discard;
    // a signal pulse travels along each run of line work
    float pulse = smoothstep(0.0, 0.12, vFlow) * smoothstep(0.34, 0.14, vFlow);
    gl_FragColor = vec4(uColor * (0.5 + pulse * 1.6), vAlpha * uOpacity * (0.35 + pulse * 0.65));
  }
`

const BACKDROP_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`

const BACKDROP_FRAG = /* glsl */ `
  precision mediump float;
  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uParallax;
  uniform vec3 uHaze;
  uniform vec3 uDeep;
  uniform float uIntensity;
  uniform float uWarp;
  uniform float uGlow;   // 1 in the dark, ~0 on paper
  varying vec2 vUv;

  ${NOISE}

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p *= 2.03;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    vec2 asp = vec2(uResolution.x / uResolution.y, 1.0);
    vec2 q = (uv - 0.5) * asp;

    // two haze sheets at different parallax depths give volume without
    // paying for a raymarch
    float near = fbm(vec3(q * 2.1 + uParallax * 1.4, uTime * 0.035));
    float far = fbm(vec3(q * 0.95 - uParallax * 0.6, 40.0 + uTime * 0.018));

    float vol = far * 0.7 + near * 0.5;
    // remapped rather than mixed: building up from the deep value keeps the
    // voids genuinely black, so the haze reads as clouds in space instead of
    // a flat wash over everything
    vol = smoothstep(0.26, 0.86, clamp(vol, 0.0, 1.0));

    // a slow light shaft sweeps the volume, keyed to the stage tint
    float shaft = smoothstep(0.45, 1.0, sin(q.x * 0.7 - q.y * 0.4 + uTime * 0.08) * 0.5 + 0.5);

    // Interpolating toward the haze tint works in both directions: against
    // the void it builds glowing cloud, against paper it lays down grey
    // shading. Adding light would simply blow the daylight mode to white.
    vec3 col = mix(uDeep, uHaze, vol);
    col += uHaze * shaft * vol * 0.5 * uGlow;
    col *= uIntensity * (1.0 + uWarp * 0.5 * uGlow);

    gl_FragColor = vec4(col, 1.0);
  }
`

// ── structure geometry ─────────────────────────────────────────
/** Line work that belongs to a single stage; it fades in with that stage. */
function buildStructures(): THREE.BufferGeometry {
  const pos: number[] = []
  const stage: number[] = []
  const flow: number[] = []

  const seg = (a: THREE.Vector3, b: THREE.Vector3, s: number) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z)
    const f = Math.random()
    stage.push(s, s)
    flow.push(f, f + 0.34)
  }
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

  // 02 PARSE — lattice edges across the reading grid
  {
    const cols = 17
    const rows = 10
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const px = (x / cols - 0.5) * 74
        const py = (y / rows - 0.5) * 34
        const nx = ((x + 1) / cols - 0.5) * 74
        const ny = ((y + 1) / rows - 0.5) * 34
        if (x < cols - 1 && Math.random() > 0.35) seg(V(px, py, 0), V(nx, py, 0), 1)
        if (y < rows - 1 && Math.random() > 0.72) seg(V(px, py, 0), V(px, ny, 0), 1)
      }
    }
  }

  // 03 RETRIEVE — query hub linked out to each ranked cluster
  {
    const k = 16
    for (let c = 0; c < k; c++) {
      const ang = (c / k) * Math.PI * 2
      const ring = 15 + (c % 3) * 9.5
      const center = V(Math.cos(ang) * ring, Math.sin(ang * 1.7) * 9, Math.sin(ang) * ring)
      seg(V(0, 0, 0), center, 2)
      // a few local edges inside each cluster
      for (let j = 0; j < 3; j++) {
        const o = V(
          center.x + (Math.random() - 0.5) * 7,
          center.y + (Math.random() - 0.5) * 7,
          center.z + (Math.random() - 0.5) * 7,
        )
        seg(center, o, 2)
      }
    }
  }

  // 04 TRACE — long execution lanes
  {
    const lanes = 9
    for (let l = 0; l < lanes; l++) {
      const y = (l / lanes - 0.5) * 30
      const steps = 26
      let prev = V(-46, y + Math.sin(-46 * 0.09 + l) * 1.8, Math.cos(-46 * 0.07 + l * 2) * 3.2)
      for (let i = 1; i <= steps; i++) {
        const x = -46 + (92 * i) / steps
        const p = V(x, y + Math.sin(x * 0.09 + l) * 1.8, Math.cos(x * 0.07 + l * 2) * 3.2)
        seg(prev, p, 3)
        prev = p
      }
    }
  }

  // 05 WEIGHTS — plane outlines, one per layer
  {
    for (let li = 0; li < 5; li++) {
      const z = (li - 2) * 9
      const hw = 23
      const hh = 13.8
      const corners = [V(-hw, -hh, z), V(hw, -hh, z), V(hw, hh, z), V(-hw, hh, z)]
      for (let i = 0; i < 4; i++) seg(corners[i], corners[(i + 1) % 4], 4)
      // sparse inter-layer connections read as weights between planes
      if (li < 4) {
        for (let j = 0; j < 6; j++) {
          const a = V((Math.random() - 0.5) * 44, (Math.random() - 0.5) * 26, z)
          const b = V((Math.random() - 0.5) * 44, (Math.random() - 0.5) * 26, z + 9)
          seg(a, b, 4)
        }
      }
    }
  }

  // 06 METRICS — baseline, column ticks and the reading envelope
  {
    const cols = 30
    seg(V(-48, -16, 0), V(48, -16, 0), 5)
    let prevTop: THREE.Vector3 | null = null
    for (let c = 0; c < cols; c++) {
      const x = (c / cols - 0.5) * 96
      const h = 8 + (Math.sin(c * 1.7) * 0.5 + 0.5) * 26
      const top = V(x, -16 + h, 0)
      seg(V(x, -16, 0), top, 5)
      if (prevTop) seg(prevTop, top, 5)
      prevTop = top
    }
  }

  // 07 EVAL — verification rings
  {
    for (let ri = 0; ri < 6; ri++) {
      const r = 8 + ri * 6.2
      const steps = 56
      for (let i = 0; i < steps; i++) {
        const a1 = (i / steps) * Math.PI * 2
        const a2 = ((i + 1) / steps) * Math.PI * 2
        seg(
          V(Math.cos(a1) * r, Math.sin(a1) * r * 0.66, -ri * 1.6),
          V(Math.cos(a2) * r, Math.sin(a2) * r * 0.66, -ri * 1.6),
          6,
        )
      }
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute("aStageId", new THREE.Float32BufferAttribute(stage, 1))
  geo.setAttribute("aFlow", new THREE.Float32BufferAttribute(flow, 1))
  return geo
}

// ── public API ─────────────────────────────────────────────────
export interface SceneApi {
  ok: boolean
  quality: string
  setProgress: (p: number) => void
  setTheme: (t: ThemeName) => void
  setAudioLevel: (v: number) => void
  /** brief energy surge — used when a case study opens */
  pulse: (amount?: number) => void
}

export function createScene(mount: HTMLElement, reduced: boolean): SceneApi {
  const noop: SceneApi = {
    ok: false,
    quality: "none",
    setProgress: () => {},
    setTheme: () => {},
    setAudioLevel: () => {},
    pulse: () => {},
  }

  // Probe support on a throwaway canvas first. Letting THREE fail instead
  // would work, but it logs its own console error on the way out — and a
  // device without WebGL should reach the fallback silently.
  const supportsWebGL = (() => {
    try {
      const probe = document.createElement("canvas")
      return !!(probe.getContext("webgl2") ?? probe.getContext("webgl"))
    } catch {
      return false
    }
  })()
  if (!supportsWebGL) {
    mount.classList.add("gl-fallback")
    return noop
  }

  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: false,
      powerPreference: "high-performance",
      failIfMajorPerformanceCaveat: false,
    })
    if (!renderer.getContext()) throw new Error("no webgl context")
  } catch {
    mount.classList.add("gl-fallback")
    return noop
  }

  const { tier, label } = detectTier(reduced)
  const isWebGL2 = renderer.capabilities.isWebGL2
  const hdr = isWebGL2 || !!renderer.extensions.get("OES_texture_half_float")

  renderer.setPixelRatio(Math.min(devicePixelRatio, tier.dpr))
  renderer.setSize(innerWidth, innerHeight)
  renderer.setClearColor(0x030509, 1)
  mount.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 400)
  camera.position.set(0, 2, 62)

  // ── layer 1: volumetric backdrop ──
  const backdropMat = new THREE.ShaderMaterial({
    vertexShader: BACKDROP_VERT,
    fragmentShader: BACKDROP_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(innerWidth, innerHeight) },
      uParallax: { value: new THREE.Vector2() },
      uHaze: { value: new THREE.Color(LOOKS[0].haze) },
      uDeep: { value: new THREE.Color(0x030509) },
      uIntensity: { value: 1 },
      uWarp: { value: 0 },
      uGlow: { value: 1 },
    },
    depthTest: false,
    depthWrite: false,
  })
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), backdropMat)
  backdrop.frustumCulled = false
  backdrop.renderOrder = -10
  scene.add(backdrop)

  // ── layer 2: particle field ──
  const N = tier.particles
  const seeds = new Float32Array(N * 4)
  const roles = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    seeds[i * 4] = Math.random()
    seeds[i * 4 + 1] = Math.random()
    seeds[i * 4 + 2] = Math.random()
    seeds[i * 4 + 3] = Math.random()
    roles[i] = Math.pow(Math.random(), 1.6)
  }
  const pGeo = new THREE.BufferGeometry()
  // positions are computed in the shader; this is only here to satisfy the
  // draw call and define the vertex count
  pGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3))
  pGeo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4))
  pGeo.setAttribute("aRole", new THREE.BufferAttribute(roles, 1))
  pGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 200)

  const pMat = new THREE.ShaderMaterial({
    vertexShader: PARTICLE_VERT,
    fragmentShader: PARTICLE_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uMix: { value: 0 },
      uTurb: { value: 0 },
      uSize: { value: 1 },
      uAudio: { value: 0 },
      uPixelRatio: { value: renderer.getPixelRatio() },
      uFocus: { value: 60 },
      uPointer: { value: new THREE.Vector3(0, 0, 999) },
      uPointerForce: { value: 0 },
      uStageA: { value: 0 },
      uStageB: { value: 0 },
      uColorA: { value: new THREE.Color(LOOKS[0].a) },
      uColorB: { value: new THREE.Color(LOOKS[0].b) },
      uAccent: { value: new THREE.Color("#ffffff") },
      uOpacity: { value: 1 },
    },
  })
  const field = new THREE.Points(pGeo, pMat)
  field.frustumCulled = false
  scene.add(field)

  // ── layer 3: structures ──
  const sMat = new THREE.ShaderMaterial({
    vertexShader: STRUCT_VERT,
    fragmentShader: STRUCT_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uMix: { value: 0 },
      uStageA: { value: 0 },
      uStageB: { value: 0 },
      uColor: { value: new THREE.Color(LOOKS[0].a) },
      uOpacity: { value: 0.5 },
    },
  })
  let structures: THREE.LineSegments | null = null
  if (tier.structures) {
    structures = new THREE.LineSegments(buildStructures(), sMat)
    structures.frustumCulled = false
    scene.add(structures)
  }

  const post = new Post(renderer, hdr)
  post.enabled = tier.post
  post.setSize(
    Math.floor(innerWidth * renderer.getPixelRatio()),
    Math.floor(innerHeight * renderer.getPixelRatio()),
  )

  // ── state ──
  let theme: ThemeName = "dark"
  let progress = 0
  let lastProgress = 0
  let scrollVel = 0
  let pulseEnergy = 0
  let audioLevel = 0
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 }
  const camPos = new THREE.Vector3(0, 2, 62)
  const camTarget = new THREE.Vector3(0, 0, 0)
  const colA = new THREE.Color()
  const colB = new THREE.Color()
  const haze = new THREE.Color()
  const lift = new THREE.Color(0, 0, 0)
  const postParams: PostParams = {
    bloom: 0.8,
    streak: 0.3,
    ca: 1,
    grain: 0.055,
    vignette: 0.55,
    warp: 0,
    exposure: 1,
    lift,
  }

  if (!reduced) {
    addEventListener(
      "pointermove",
      (e) => {
        pointer.tx = (e.clientX / innerWidth - 0.5) * 2
        pointer.ty = (e.clientY / innerHeight - 0.5) * 2
      },
      { passive: true },
    )
  }

  const smooth = (t: number) => t * t * (3 - 2 * t)
  const clock = new THREE.Clock()
  let raf = 0
  let running = false

  // adaptive quality: sustained slow frames step the cost down rather than
  // letting the experience judder
  let govStart = 0
  let frameCount = 0
  let downgrades = 0
  let drawCount = N
  let qualityScale = 1

  function applyStageState(t: number) {
    const clamped = Math.max(0, Math.min(LOOKS.length - 1 - 1e-5, progress))
    const iA = Math.floor(clamped)
    const iB = Math.min(iA + 1, LOOKS.length - 1)
    const raw = clamped - iA
    const mix = smooth(raw)
    const la = LOOKS[iA]
    const lb = LOOKS[iB]

    // turbulence peaks at the midpoint of a morph, plus a kick from fast
    // scrolling and any explicit pulse
    const turb = Math.sin(raw * Math.PI) * 0.14 + Math.min(0.22, scrollVel * 0.05) + pulseEnergy * 0.3

    pMat.uniforms.uStageA.value = iA
    pMat.uniforms.uStageB.value = iB
    pMat.uniforms.uMix.value = mix
    pMat.uniforms.uTurb.value = turb
    pMat.uniforms.uTime.value = t
    pMat.uniforms.uAudio.value = audioLevel
    sMat.uniforms.uStageA.value = iA
    sMat.uniforms.uStageB.value = iB
    sMat.uniforms.uMix.value = mix
    sMat.uniforms.uTime.value = t

    const dark = theme === "dark"
    colA.set(dark ? la.a : la.dayA).lerp(new THREE.Color(dark ? lb.a : lb.dayA), mix)
    colB.set(dark ? la.b : la.dayB).lerp(new THREE.Color(dark ? lb.b : lb.dayB), mix)
    haze.set(dark ? la.haze : la.dayHaze).lerp(new THREE.Color(dark ? lb.haze : lb.dayHaze), mix)
    ;(pMat.uniforms.uColorA.value as THREE.Color).copy(colA)
    ;(pMat.uniforms.uColorB.value as THREE.Color).copy(colB)
    ;(sMat.uniforms.uColor.value as THREE.Color).copy(colA)
    ;(backdropMat.uniforms.uHaze.value as THREE.Color).copy(haze)
    backdropMat.uniforms.uTime.value = t
    backdropMat.uniforms.uWarp.value = turb * 2

    // density: fewer points where the composition needs calm, further scaled
    // by whatever headroom the quality governor has decided we have
    const density = la.density + (lb.density - la.density) * mix
    const want = Math.floor(N * density * qualityScale)
    if (want !== drawCount) {
      drawCount = want
      pGeo.setDrawRange(0, want)
    }

    pMat.uniforms.uOpacity.value = dark ? 0.82 : 0.7
    sMat.uniforms.uOpacity.value = dark ? 0.42 : 0.55
    pMat.uniforms.uSize.value = dark ? 1 : 0.86

    // camera rig
    camTarget.set(
      la.cam[0] + (lb.cam[0] - la.cam[0]) * mix,
      la.cam[1] + (lb.cam[1] - la.cam[1]) * mix,
      la.cam[2] + (lb.cam[2] - la.cam[2]) * mix,
    )
    // fast scrolling dollies the camera back — the world opens up as you move
    camTarget.z += Math.min(9, scrollVel * 2.4)
    const lookX = la.target[0] + (lb.target[0] - la.target[0]) * mix
    const lookY = la.target[1] + (lb.target[1] - la.target[1]) * mix
    const fov = la.fov + (lb.fov - la.fov) * mix
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }

    field.rotation.y = t * (la.spin + (lb.spin - la.spin) * mix)
    if (structures) structures.rotation.y = field.rotation.y * 0.6

    pMat.uniforms.uFocus.value = camTarget.z * 0.92

    // post intensity follows the narrative: loud at scene changes, calm at
    // the resolved end of the run
    const bloom = la.bloom + (lb.bloom - la.bloom) * mix
    const streak = la.streak + (lb.streak - la.streak) * mix
    postParams.bloom = (dark ? bloom : bloom * 0.12) * (1 + audioLevel * 0.5 + pulseEnergy)
    postParams.streak = (dark ? streak : streak * 0.06) * (1 + pulseEnergy)
    postParams.warp = turb * 1.6
    // kept low at rest — thin structure lines fringe badly otherwise — and
    // only allowed to bloom during a stage change
    // daylight is a precision mode: no aberration at rest, only a hint
    // during a stage change
    postParams.ca = dark ? 0.2 + turb * 3.2 : turb * 0.8
    postParams.grain = dark ? 0.05 : 0.022
    postParams.vignette = dark ? 0.58 : 0.16
    postParams.exposure = dark ? 1 : 1.02
    // The clear colour and backdrop already establish the ground in both
    // themes; any meaningful lift here just crushes daylight to white.
    lift.setRGB(0, 0, 0)

    return { lookX, lookY }
  }

  function renderFrame(t: number) {
    const { lookX, lookY } = applyStageState(t)

    pointer.x += (pointer.tx - pointer.x) * 0.045
    pointer.y += (pointer.ty - pointer.y) * 0.045

    camPos.x += (camTarget.x + pointer.x * 5.5 - camPos.x) * 0.05
    camPos.y += (camTarget.y - pointer.y * 4.0 - camPos.y) * 0.05
    camPos.z += (camTarget.z - camPos.z) * 0.04
    camera.position.copy(camPos)
    camera.lookAt(lookX + pointer.x * 1.5, lookY - pointer.y * 1.2, 0)

    backdropMat.uniforms.uParallax.value.set(pointer.x * 0.12 + camPos.x * 0.004, -pointer.y * 0.1)
    backdropMat.uniforms.uIntensity.value = 1
    backdropMat.uniforms.uGlow.value = theme === "dark" ? 1 : 0.1

    // pointer in world space, on the focal plane
    const pw = pMat.uniforms.uPointer.value as THREE.Vector3
    pw.set(pointer.x * 34, -pointer.y * 22, 0)
    pMat.uniforms.uPointerForce.value = reduced ? 0 : 1

    post.render(scene, camera, t, postParams)
  }

  function frame() {
    raf = requestAnimationFrame(frame)
    const t = clock.getElapsedTime()

    scrollVel *= 0.88
    pulseEnergy *= 0.93
    renderFrame(t)

    // Quality governor. Measured against the wall clock, not the clamped
    // simulation delta — otherwise the sampling window itself stretches on
    // exactly the slow devices that need to be downgraded soonest.
    const nowMs = performance.now()
    if (govStart === 0) govStart = nowMs
    frameCount++
    const windowMs = nowMs - govStart
    if (windowMs >= 1500 && frameCount >= 8) {
      const avg = windowMs / frameCount
      govStart = nowMs
      frameCount = 0
      if (avg > 23 && downgrades < 3) {
        downgrades++
        if (downgrades === 1) {
          postParams.streak = 0
          renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25))
          post.setSize(
            Math.floor(innerWidth * renderer.getPixelRatio()),
            Math.floor(innerHeight * renderer.getPixelRatio()),
          )
          pMat.uniforms.uPixelRatio.value = renderer.getPixelRatio()
        } else if (downgrades === 2) {
          // set the scale, not the draw range directly — per-stage density
          // recomputes the range every frame and would undo a direct write
          qualityScale = 0.55
        } else {
          post.enabled = false
        }
      }
    }
  }

  function start() {
    if (running) return
    running = true
    clock.getDelta()
    frame()
  }
  function stop() {
    running = false
    cancelAnimationFrame(raf)
  }

  if (reduced) {
    // one composed still per state change — no loop, no ambient motion
    renderFrame(0)
  } else {
    start()
    document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()))
  }

  addEventListener("resize", () => {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    renderer.setSize(innerWidth, innerHeight)
    backdropMat.uniforms.uResolution.value.set(innerWidth, innerHeight)
    post.setSize(
      Math.floor(innerWidth * renderer.getPixelRatio()),
      Math.floor(innerHeight * renderer.getPixelRatio()),
    )
    if (reduced) renderFrame(0)
  })

  if (import.meta.env.DEV) {
    ;(window as unknown as Record<string, unknown>).__scene = {
      pause: () => { stop(); renderFrame(clock.getElapsedTime()) },
      resume: () => start(),
      quality: label,
      stats: () => ({ label, downgrades, drawCount, particles: N, post: post.enabled, dpr: renderer.getPixelRatio() }),
    }
  }

  return {
    ok: true,
    quality: label,
    setProgress(p) {
      scrollVel = Math.min(3, scrollVel + Math.abs(p - lastProgress) * 6)
      lastProgress = p
      progress = p
      if (reduced) renderFrame(0)
    },
    setTheme(t) {
      theme = t
      renderer.setClearColor(t === "dark" ? 0x030509 : 0xeef2f6, 1)
      ;(backdropMat.uniforms.uDeep.value as THREE.Color).set(t === "dark" ? 0x030509 : 0xe9eef4)
      // highlights burn white against the void and ink-black against paper
      ;(pMat.uniforms.uAccent.value as THREE.Color).set(t === "dark" ? 0xffffff : 0x0b1728)
      pMat.blending = t === "dark" ? THREE.AdditiveBlending : THREE.NormalBlending
      sMat.blending = t === "dark" ? THREE.AdditiveBlending : THREE.NormalBlending
      pMat.needsUpdate = true
      sMat.needsUpdate = true
      if (reduced) renderFrame(0)
    },
    setAudioLevel(v) {
      audioLevel = v
    },
    pulse(amount = 1) {
      pulseEnergy = Math.min(1.4, pulseEnergy + amount)
      if (reduced) renderFrame(0)
    },
  }
}

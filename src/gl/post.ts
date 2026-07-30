// A lean post chain built for this site rather than a general-purpose
// composer: bright-pass → separable blur → anamorphic streak → composite
// (chromatic aberration, grain, vignette, transition warp, colour grade).
// Everything after the scene pass runs at quarter resolution.
import * as THREE from "three"

const QUAD_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`

const BRIGHT_FRAG = /* glsl */ `
  precision mediump float;
  uniform sampler2D tScene;
  uniform float uThreshold;
  uniform float uKnee;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tScene, vUv).rgb;
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float soft = smoothstep(uThreshold, uThreshold + uKnee, l);
    gl_FragColor = vec4(c * soft, 1.0);
  }
`

const BLUR_FRAG = /* glsl */ `
  precision mediump float;
  uniform sampler2D tMap;
  uniform vec2 uDir;      // texel-space blur direction
  varying vec2 vUv;
  void main() {
    // 9-tap gaussian, linear-sampled
    vec4 sum = texture2D(tMap, vUv) * 0.2270270270;
    sum += texture2D(tMap, vUv + uDir * 1.3846153846) * 0.3162162162;
    sum += texture2D(tMap, vUv - uDir * 1.3846153846) * 0.3162162162;
    sum += texture2D(tMap, vUv + uDir * 3.2307692308) * 0.0702702703;
    sum += texture2D(tMap, vUv - uDir * 3.2307692308) * 0.0702702703;
    gl_FragColor = sum;
  }
`

const COMPOSITE_FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D tScene;
  uniform sampler2D tBloom;
  uniform sampler2D tStreak;
  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uBloom;
  uniform float uStreak;
  uniform float uCA;        // chromatic aberration strength
  uniform float uGrain;
  uniform float uVignette;
  uniform float uWarp;      // transition displacement
  uniform float uExposure;
  uniform vec3 uLift;       // colour grade
  uniform float uDither;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  void main() {
    vec2 uv = vUv;
    vec2 centred = uv - 0.5;
    float r2 = dot(centred, centred);

    // transition warp: a gentle radial ripple that only exists mid-morph
    if (uWarp > 0.001) {
      float ripple = sin(r2 * 26.0 - uTime * 2.6) * 0.006 * uWarp;
      uv += centred * ripple;
    }

    // chromatic aberration scales with radius so the centre stays sharp
    vec2 caOff = centred * (uCA * 0.0035 + uWarp * 0.004) * (0.35 + r2 * 2.2);
    vec3 col;
    col.r = texture2D(tScene, uv + caOff).r;
    col.g = texture2D(tScene, uv).g;
    col.b = texture2D(tScene, uv - caOff).b;

    col += texture2D(tBloom, uv).rgb * uBloom;
    col += texture2D(tStreak, uv).rgb * uStreak;

    col *= uExposure;
    col += uLift;

    // vignette
    col *= 1.0 - smoothstep(0.28, 0.92, r2 * 1.6) * uVignette;

    // grain, animated per frame; dither breaks up banding in the dark falloff
    float g = hash(gl_FragCoord.xy + fract(uTime) * 137.0);
    col += (g - 0.5) * uGrain;
    col += (hash(gl_FragCoord.xy * 1.7 + uTime) - 0.5) * uDither;

    gl_FragColor = vec4(col, 1.0);
  }
`

export interface PostParams {
  bloom: number
  streak: number
  ca: number
  grain: number
  vignette: number
  warp: number
  exposure: number
  lift: THREE.Color
}

export class Post {
  private renderer: THREE.WebGLRenderer
  private quadScene = new THREE.Scene()
  private quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private quad: THREE.Mesh
  private sceneRT!: THREE.WebGLRenderTarget
  private rtA!: THREE.WebGLRenderTarget
  private rtB!: THREE.WebGLRenderTarget
  private rtStreak!: THREE.WebGLRenderTarget
  private bright: THREE.ShaderMaterial
  private blur: THREE.ShaderMaterial
  private composite: THREE.ShaderMaterial
  private w = 1
  private h = 1
  enabled = true

  constructor(renderer: THREE.WebGLRenderer, hdr: boolean) {
    this.renderer = renderer
    const type = hdr ? THREE.HalfFloatType : THREE.UnsignedByteType
    const opts = { type, depthBuffer: false, stencilBuffer: false }
    this.sceneRT = new THREE.WebGLRenderTarget(1, 1, { ...opts, depthBuffer: true })
    this.rtA = new THREE.WebGLRenderTarget(1, 1, opts)
    this.rtB = new THREE.WebGLRenderTarget(1, 1, opts)
    this.rtStreak = new THREE.WebGLRenderTarget(1, 1, opts)

    this.bright = new THREE.ShaderMaterial({
      vertexShader: QUAD_VERT,
      fragmentShader: BRIGHT_FRAG,
      uniforms: {
        tScene: { value: null },
        uThreshold: { value: 0.42 },
        uKnee: { value: 0.35 },
      },
      depthTest: false,
      depthWrite: false,
    })
    this.blur = new THREE.ShaderMaterial({
      vertexShader: QUAD_VERT,
      fragmentShader: BLUR_FRAG,
      uniforms: { tMap: { value: null }, uDir: { value: new THREE.Vector2() } },
      depthTest: false,
      depthWrite: false,
    })
    this.composite = new THREE.ShaderMaterial({
      vertexShader: QUAD_VERT,
      fragmentShader: COMPOSITE_FRAG,
      uniforms: {
        tScene: { value: null },
        tBloom: { value: null },
        tStreak: { value: null },
        uResolution: { value: new THREE.Vector2() },
        uTime: { value: 0 },
        uBloom: { value: 0.6 },
        uStreak: { value: 0.25 },
        uCA: { value: 1 },
        uGrain: { value: 0.05 },
        uVignette: { value: 0.5 },
        uWarp: { value: 0 },
        uExposure: { value: 1 },
        uLift: { value: new THREE.Color(0, 0, 0) },
        uDither: { value: 0.012 },
      },
      depthTest: false,
      depthWrite: false,
    })

    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.bright)
    this.quad.frustumCulled = false
    this.quadScene.add(this.quad)
  }

  setSize(w: number, h: number) {
    this.w = Math.max(1, w)
    this.h = Math.max(1, h)
    const q = Math.max(1, Math.floor(this.w / 4))
    const qh = Math.max(1, Math.floor(this.h / 4))
    this.sceneRT.setSize(this.w, this.h)
    this.rtA.setSize(q, qh)
    this.rtB.setSize(q, qh)
    this.rtStreak.setSize(q, qh)
    this.composite.uniforms.uResolution.value.set(this.w, this.h)
  }

  private pass(mat: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = mat
    this.renderer.setRenderTarget(target)
    this.renderer.render(this.quadScene, this.quadCam)
  }

  render(scene: THREE.Scene, camera: THREE.Camera, time: number, p: PostParams) {
    if (!this.enabled) {
      this.renderer.setRenderTarget(null)
      this.renderer.render(scene, camera)
      return
    }

    this.renderer.setRenderTarget(this.sceneRT)
    this.renderer.clear()
    this.renderer.render(scene, camera)

    // bright pass
    this.bright.uniforms.tScene.value = this.sceneRT.texture
    this.pass(this.bright, this.rtA)

    // separable blur, two widening iterations
    const tw = 1 / this.rtA.width
    const th = 1 / this.rtA.height
    for (let i = 0; i < 2; i++) {
      const spread = 1 + i * 1.8
      this.blur.uniforms.tMap.value = this.rtA.texture
      this.blur.uniforms.uDir.value.set(tw * spread, 0)
      this.pass(this.blur, this.rtB)
      this.blur.uniforms.tMap.value = this.rtB.texture
      this.blur.uniforms.uDir.value.set(0, th * spread)
      this.pass(this.blur, this.rtA)
    }

    // anamorphic streak: two widening horizontal-only passes, ping-ponged
    // through rtB so a target is never bound as its own input
    if (p.streak > 0.001) {
      this.blur.uniforms.tMap.value = this.rtA.texture
      this.blur.uniforms.uDir.value.set(tw * 9.0, 0)
      this.pass(this.blur, this.rtB)
      this.blur.uniforms.tMap.value = this.rtB.texture
      this.blur.uniforms.uDir.value.set(tw * 18.0, 0)
      this.pass(this.blur, this.rtStreak)
    }

    const u = this.composite.uniforms
    u.tScene.value = this.sceneRT.texture
    u.tBloom.value = this.rtA.texture
    u.tStreak.value = this.rtStreak.texture
    u.uTime.value = time
    u.uBloom.value = p.bloom
    u.uStreak.value = p.streak
    u.uCA.value = p.ca
    u.uGrain.value = p.grain
    u.uVignette.value = p.vignette
    u.uWarp.value = p.warp
    u.uExposure.value = p.exposure
    ;(u.uLift.value as THREE.Color).copy(p.lift)
    this.pass(this.composite, null)
  }

  dispose() {
    this.sceneRT.dispose()
    this.rtA.dispose()
    this.rtB.dispose()
    this.rtStreak.dispose()
    this.bright.dispose()
    this.blur.dispose()
    this.composite.dispose()
    this.quad.geometry.dispose()
  }
}

// Shared GLSL. Written to GLSL ES 1.00 so the same source compiles on
// WebGL1 and WebGL2 contexts alike.

/** Cheap hash + value noise + an analytically divergence-free flow field. */
export const NOISE = /* glsl */ `
  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    return fract(p * (p + p));
  }

  float hash13(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }

  float vnoise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash13(i);
    float n100 = hash13(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash13(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash13(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash13(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash13(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash13(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash13(i + vec3(1.0, 1.0, 1.0));
    return mix(
      mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
      mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
      f.z
    );
  }

  // Each component depends only on the other two axes, so divergence is
  // exactly zero — an incompressible field with the character of curl noise
  // at a fraction of the cost (no finite differences, no 6 noise taps).
  vec3 flowField(vec3 p, float t) {
    vec3 a = vec3(
      sin(p.y * 0.21 + t * 0.62) + cos(p.z * 0.17 - t * 0.44),
      sin(p.z * 0.19 - t * 0.53) + cos(p.x * 0.23 + t * 0.40),
      sin(p.x * 0.15 + t * 0.48) + cos(p.y * 0.20 - t * 0.36)
    );
    vec3 b = vec3(
      sin(p.y * 0.61 - t * 0.9),
      sin(p.z * 0.57 + t * 0.8),
      sin(p.x * 0.66 - t * 0.7)
    );
    return a + b * 0.32;
  }
`

/**
 * The eight formations. Each maps a stable per-particle seed to a position,
 * so the whole field is recomputed on the GPU every frame with zero CPU cost
 * and no vertex buffer uploads.
 */
export const FORMATIONS = /* glsl */ `
  const float TAU = 6.2831853;

  // 01 INGEST — expansive latent volume: a breathing shell of drifting matter.
  // Deliberately hollow: the headline sits inside the quiet centre while the
  // volume reads as depth around it.
  vec3 formIngest(vec4 s, float t) {
    float th = s.y * TAU;
    float ph = acos(clamp(s.z * 2.0 - 1.0, -1.0, 1.0));
    float base = 16.0 + pow(s.x, 0.5) * 48.0;
    // noise-driven clumping: a uniform shell reads as scattered dots, but
    // modulating radius by a slowly drifting field pulls the matter into
    // filaments and voids — the difference between confetti and a nebula
    float wisp = vnoise(vec3(cos(th) * 2.2, sin(th) * 2.2, ph * 2.4 + t * 0.03));
    float r = base * (0.58 + wisp * 0.92);
    r *= 1.0 + sin(t * 0.28 + s.w * 3.0) * 0.1;
    return vec3(
      r * sin(ph) * cos(th),
      r * cos(ph) * 0.62,
      r * sin(ph) * sin(th)
    );
  }

  // 02 PARSE — signal lattice: tokens snapped onto a reading grid
  vec3 formParse(vec4 s, float t) {
    float cols = 34.0;
    float rows = 20.0;
    float id = floor(s.x * cols * rows);
    float cx = mod(id, cols);
    float cy = floor(id / cols);
    // a scan wave sweeps left→right, briefly lifting rows as they are parsed
    float scan = sin(t * 0.5 - cx * 0.16) * 0.5 + 0.5;
    return vec3(
      (cx / cols - 0.5) * 74.0,
      (cy / rows - 0.5) * 34.0 + scan * 1.7,
      (s.w - 0.5) * 10.0 - scan * 3.0
    );
  }

  // 03 RETRIEVE — clustered documents ranked around a query hub
  vec3 formRetrieve(vec4 s, float t) {
    float k = 16.0;
    float ci = floor(s.x * k);
    float ang = (ci / k) * TAU;
    float ring = 15.0 + mod(ci, 3.0) * 9.5;
    vec3 center = vec3(cos(ang) * ring, sin(ang * 1.7) * 9.0, sin(ang) * ring);
    // top-ranked clusters sit nearer the camera and hold tighter
    float rank = mod(ci, 4.0) / 4.0;
    float spread = 2.2 + rank * 3.4;
    float orbit = t * (0.16 + rank * 0.1) + s.y * TAU;
    vec3 local = vec3(cos(orbit), sin(orbit * 1.3), sin(orbit)) * spread * (0.4 + s.z);
    return center + local;
  }

  // 04 TRACE — execution lanes: spans flowing along the timeline
  vec3 formTrace(vec4 s, float t) {
    float lanes = 9.0;
    float lane = floor(s.x * lanes);
    float along = fract(s.y + t * (0.03 + mod(lane, 3.0) * 0.012));
    float x = (along - 0.5) * 92.0;
    float y = (lane / lanes - 0.5) * 30.0 + sin(x * 0.09 + lane) * 1.8;
    return vec3(x, y, (s.w - 0.5) * 9.0 + cos(x * 0.07 + lane * 2.0) * 3.2);
  }

  // 05 WEIGHTS — layered parameter planes
  vec3 formWeights(vec4 s, float t) {
    float layers = 5.0;
    float li = floor(s.x * layers);
    float side = 46.0;
    float gx = fract(s.y * 37.0);
    float gy = fract(s.z * 41.0);
    // each plane ripples with its own phase, like activations settling
    float ripple = sin(gx * 7.0 + t * 0.5 + li) * cos(gy * 6.0 - t * 0.4) * 1.1;
    return vec3(
      (gx - 0.5) * side,
      (gy - 0.5) * side * 0.6 + ripple,
      (li - (layers - 1.0) * 0.5) * 9.0
    );
  }

  // 06 METRICS — measurement columns rising off a baseline. Kept wide and
  // tall so the geometry frames the metric cards instead of hiding behind
  // them, with a signal trace running along the column tops.
  vec3 formMetrics(vec4 s, float t) {
    float cols = 30.0;
    float ci = floor(s.x * cols);
    float h = 8.0 + hash11(ci * 1.7) * 26.0;
    float grow = 0.62 + 0.38 * sin(t * 0.4 + ci * 0.5);
    float x = (ci / cols - 0.5) * 96.0;

    // one in six particles rides the envelope, drawing the reading line
    if (s.z > 0.84) {
      return vec3(x + (s.y - 0.5) * 3.2, -16.0 + h * grow, (s.w - 0.5) * 4.0);
    }
    return vec3(x, -16.0 + pow(s.y, 1.25) * h * grow, (s.w - 0.5) * 12.0);
  }

  // 07 EVAL — concentric verification rings with a sweeping check
  vec3 formEval(vec4 s, float t) {
    float rings = 6.0;
    float ri = floor(s.x * rings);
    float r = 8.0 + ri * 6.2;
    float ang = s.y * TAU + t * (0.06 + ri * 0.02);
    // the sweep pulse briefly pushes each ring outward as it passes
    float sweep = smoothstep(0.86, 1.0, sin(t * 0.6 - ri * 0.7) * 0.5 + 0.5);
    r += sweep * 1.6;
    return vec3(cos(ang) * r, sin(ang) * r * 0.66, (s.w - 0.5) * 3.0 - ri * 1.6);
  }

  // 08 OUTPUT — the run resolves: a calm core with one settled halo
  vec3 formOutput(vec4 s, float t) {
    if (s.x > 0.78) {
      float ang = s.y * TAU;
      float r = 20.0 + sin(ang * 3.0 + t * 0.2) * 0.8;
      return vec3(cos(ang) * r, sin(ang) * r * 0.4, sin(ang * 2.0) * 2.5);
    }
    float r = pow(s.y, 2.1) * 10.5;
    float th = s.z * TAU;
    float ph = acos(clamp(s.w * 2.0 - 1.0, -1.0, 1.0));
    float calm = 1.0 + sin(t * 0.2) * 0.04;
    return vec3(r * sin(ph) * cos(th), r * sin(ph) * sin(th) * 0.82, r * cos(ph)) * calm;
  }

  // Single assignment + single return: the multi-return version is valid
  // GLSL, but ANGLE's HLSL translation flags it as a possibly-uninitialised
  // result and logs a compiler warning on D3D backends.
  vec3 formation(int idx, vec4 s, float t) {
    vec3 r = formOutput(s, t);
    if (idx <= 0) r = formIngest(s, t);
    else if (idx == 1) r = formParse(s, t);
    else if (idx == 2) r = formRetrieve(s, t);
    else if (idx == 3) r = formTrace(s, t);
    else if (idx == 4) r = formWeights(s, t);
    else if (idx == 5) r = formMetrics(s, t);
    else if (idx == 6) r = formEval(s, t);
    return r;
  }
`

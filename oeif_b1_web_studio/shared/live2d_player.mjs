/**
 * Zero-SDK WebGL2 Deformable-Mesh Live2D Player aligned with langcore-live2d-studio best practices:
 *  - Slow, calm, zero-jitter phrase-level Head & Body motion (100% decoupled from syllable RMS!)
 *  - Calm natural eyebrows (slow expressive phrase arch + subtle blink dip, never bouncing per syllable!)
 *  - Steady human eye contact (vestibulo-ocular lock onto viewer + crisp saccade-and-hold photo glances,
 *    travel bounded to DEFAULT_EYE_GAZE_LEGACY <= 8px — zero continuous left-right drifting!)
 *  - Real Physics3 MultiPendulumChain damped spring integrator for hair, front ponytail & eye highlight jelly
 *  - Smooth crossfaded German phoneme visemes (C / A / I / U / E / O) anchored to WhisperX word timings
 *  - WebGL2 Hardware Stencil Buffer eye masking + premultiplied alpha (zero edge halos)
 */

const VS_SRC = `#version 300 es
precision highp float;
in vec2 a_pos;
in vec2 a_uv;
uniform vec2 u_res;
out vec2 v_uv;
void main() {
  vec2 clip = (a_pos / u_res) * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
  v_uv = a_uv;
}
`;

const FS_SRC = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_tex;
uniform float u_alpha;
uniform float u_alphaTest;
out vec4 outColor;
void main() {
  vec4 c = texture(u_tex, v_uv);
  if (c.a < u_alphaTest) discard;
  outColor = c * u_alpha;
}
`;

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${url}`));
    img.src = url;
  });
}

function smoothstep(edge0, edge1, x) {
  const u = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-6, edge1 - edge0)));
  return u * u * (3 - 2 * u);
}

/**
 * Coupled MultiPendulumChain (Live2D Physics3 spec, following langcore-live2d-studio/src/engine/physics.ts)
 */
class MultiPendulumChain {
  constructor(stages) {
    this.stages = stages.map(s => ({ ...s, pos: 0, vel: 0 }));
  }
  reset() {
    for (const s of this.stages) { s.pos = 0; s.vel = 0; }
  }
  step(dt, target, impulse) {
    let prevPos = target;
    let prevImp = impulse;
    const out = [];
    for (const s of this.stages) {
      const force = (prevPos - s.pos) * s.stiffness + prevImp * s.reaction;
      s.vel += force * dt;
      s.vel *= Math.exp(-s.damping * dt);
      s.pos += s.vel * dt;
      s.pos = Math.max(-1.3, Math.min(1.3, s.pos));
      out.push(s.pos * s.scale);
      prevPos = s.pos;
      prevImp = s.vel * 0.45;
    }
    return out;
  }
}

/**
 * Natural asymmetric anime blink curve (following physics.ts: 36% fast close, 64% gentle open)
 */
function blinkEnvelope(t) {
  const blinks = [2.85, 6.45, 9.95, 10.28, 13.75, 17.2]; // includes 1 natural double-blink!
  const dur = 0.19;
  for (const b0 of blinks) {
    if (t >= b0 && t < b0 + dur) {
      const p = (t - b0) / dur;
      return p < 0.36
        ? Math.sin((p / 0.36) * (Math.PI / 2))
        : Math.cos(((p - 0.36) / 0.64) * (Math.PI / 2));
    }
  }
  return 0;
}

/**
 * Calm, smooth, zero-jitter pose curves decoupled completely from syllable-rate audio RMS.
 * Evaluated smoothly so Physics3 chains receive clean continuous derivatives.
 */
function samplePose(t, speaking) {
  // Natural breathing (~17 breaths/min, physics.ts: 1.82 rad/s)
  const breath = 0.5 + 0.5 * Math.sin(t * 1.82);

  // Slow, poised weight shift & gentle phrasing head motion (0.28..0.55 Hz — zero jitter!)
  const bodyX = Math.sin(t * 0.42) * 8.0 + Math.sin(t * 0.21 + 1.1) * 4.0;
  const bodyRoll = Math.sin(t * 0.38 + 0.4) * 0.014;

  // Head gently angles slightly toward viewer with slow natural phrasing nods
  const nod1 = Math.exp(-Math.pow((t - 2.1) / 0.55, 2)) * 0.14;
  const nod2 = Math.exp(-Math.pow((t - 6.9) / 0.60, 2)) * 0.13;
  const nod3 = Math.exp(-Math.pow((t - 11.8) / 0.65, 2)) * 0.12;
  const nod = nod1 + nod2 + nod3;

  const yaw = Math.sin(t * 0.48) * 0.14 + Math.sin(t * 0.23 + 1.7) * 0.08;
  const pitch = Math.sin(t * 0.36 + 0.5) * 0.055 + nod;
  const headRoll = Math.sin(t * 0.44 + 0.9) * 0.032 + Math.sin(t * 0.19) * 0.016;

  // Calm, natural eyebrows: ONLY slow gentle phrasing arch (<= 4px), ZERO syllable bouncing!
  const browArch = (
    Math.exp(-Math.pow((t - 1.9) / 0.9, 2)) * 3.8 +
    Math.exp(-Math.pow((t - 7.1) / 1.0, 2)) * 3.4 +
    Math.exp(-Math.pow((t - 12.2) / 1.0, 2)) * 3.6 +
    (speaking ? 1.4 : 0.0)
  );

  // Steady, warm human eye contact with viewer!
  // Hold center (0, 0) ~82% of the time; make only 2 crisp saccade-and-hold glances toward the photo on the left!
  const glance1 = smoothstep(0.55, 0.70, t) * (1 - smoothstep(1.85, 2.02, t));
  const glance2 = smoothstep(9.25, 9.40, t) * (1 - smoothstep(10.55, 10.72, t));
  const photoGlance = Math.max(glance1, glance2);

  // Vestibulo-ocular reflex: eyes counter-compensate slightly for head yaw so eye contact stays LOCKED on viewer!
  const gazeNormX = -photoGlance * 0.72 - yaw * 0.28;
  const gazeNormY = -photoGlance * 0.08 - pitch * 0.22;

  return { breath, bodyX, bodyRoll, yaw, pitch, headRoll, browArch, gazeNormX, gazeNormY };
}

/**
 * Compute smooth blended weights across { C, A, I, U, O } from WhisperX-pinned German phoneme segments
 * with 55ms crossfade transitions and gentle loudness gating (zero flicker!).
 */
export function evaluateVisemeWeights(phonemes, localT, loudness) {
  const weights = { C: 0, A: 0, I: 0, U: 0, O: 0 };
  if (!phonemes || !phonemes.length || loudness < 0.035) {
    weights.C = 1.0;
    return weights;
  }

  // Smooth overlap window (+/- 0.042s) for silky crossfade between German phonemes
  const blendHalf = 0.042;
  let total = 0;
  for (const seg of phonemes) {
    if (localT < seg.s - blendHalf || localT > seg.e + blendHalf) continue;
    const fadeIn = smoothstep(seg.s - blendHalf, seg.s + blendHalf, localT);
    const fadeOut = 1 - smoothstep(seg.e - blendHalf, seg.e + blendHalf, localT);
    const w = fadeIn * fadeOut;
    if (w <= 0.001) continue;
    if (seg.v === 'E') {
      // 'E' blends smoothly between I (wide smile) and A (open)
      weights.I += w * 0.58;
      weights.A += w * 0.42;
    } else if (weights[seg.v] !== undefined) {
      weights[seg.v] += w;
    }
    total += w;
  }

  if (total < 0.01) {
    weights.C = 1.0;
    return weights;
  }
  for (const k of Object.keys(weights)) weights[k] /= total;

  // Softly blend toward closed smile when audio loudness dips between phrases
  const openGate = smoothstep(0.04, 0.14, loudness);
  if (openGate < 1.0) {
    for (const k of ['A', 'I', 'U', 'O']) weights[k] *= openGate;
    weights.C = 1.0 - (weights.A + weights.I + weights.U + weights.O);
  }
  return weights;
}

export class Live2DPlayer {
  constructor(canvas, width, height) {
    this.canvas = canvas;
    this.width = width;
    this.height = height;
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
      stencil: true,
      preserveDrawingBuffer: true,
    });
    if (!gl) throw new Error('WebGL2 not available for Live2DPlayer');
    this.gl = gl;
    gl.viewport(0, 0, width, height);

    const vs = compileShader(gl, gl.VERTEX_SHADER, VS_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FS_SRC);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    this.prog = prog;
    this.locPos = gl.getAttribLocation(prog, 'a_pos');
    this.locUv = gl.getAttribLocation(prog, 'a_uv');
    this.locRes = gl.getUniformLocation(prog, 'u_res');
    this.locAlpha = gl.getUniformLocation(prog, 'u_alpha');
    this.locAlphaTest = gl.getUniformLocation(prog, 'u_alphaTest');

    this.vao = gl.createVertexArray();
    this.vbo = gl.createBuffer();
    this.ibo = gl.createBuffer();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.enableVertexAttribArray(this.locPos);
    gl.vertexAttribPointer(this.locPos, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(this.locUv);
    gl.vertexAttribPointer(this.locUv, 2, gl.FLOAT, false, 16, 8);
    gl.bindVertexArray(null);

    this.rig = null;
    this.parts = {};
    this.physicsCache = null;
  }

  async loadRig(rigBaseUrl) {
    const rig = await fetch(`${rigBaseUrl}/rig.json`).then(r => r.json());
    this.rig = rig;
    const gl = this.gl;
    await Promise.all(rig.parts.map(async part => {
      const img = await loadImage(`${rigBaseUrl}/${part.file}`);
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      this.parts[part.id] = { ...part, tex };
    }));
  }

  /**
   * Deterministically pre-simulate Physics3 MultiPendulumChains at 60Hz from t=0..duration
   * so any parallel Chromium worker seeking any frame t gets IDENTICAL spring-damped hair & eye jelly!
   */
  preSimulatePhysics(durationSec) {
    const hz = 60;
    const dt = 1 / hz;
    const steps = Math.ceil((durationSec + 1.0) * hz);

    const bangsChain = new MultiPendulumChain([
      { reaction: 0.95, damping: 6.4, stiffness: 52, scale: 1.0 },
    ]);
    const sideChain = new MultiPendulumChain([
      { reaction: 1.0, damping: 5.5, stiffness: 46, scale: 0.85 },
      { reaction: 1.15, damping: 4.4, stiffness: 36, scale: 1.15 },
    ]);
    const ponyChain = new MultiPendulumChain([
      { reaction: 0.92, damping: 4.8, stiffness: 36, scale: 0.85 },
      { reaction: 1.15, damping: 3.8, stiffness: 28, scale: 1.2 },
    ]);
    const eyeJellyX = new MultiPendulumChain([
      { reaction: 1.2, damping: 5.2, stiffness: 95, scale: 1.0 },
    ]);
    const eyeJellyY = new MultiPendulumChain([
      { reaction: 1.2, damping: 5.0, stiffness: 98, scale: 1.0 },
    ]);

    const frames = new Array(steps);
    let prev = samplePose(0, false);
    let prevBlink = 0;

    for (let i = 0; i < steps; i++) {
      const t = i * dt;
      const p = samplePose(t, true);
      const bl = blinkEnvelope(t);

      const vYaw = (p.yaw - prev.yaw) / dt;
      const vRoll = (p.headRoll - prev.headRoll) / dt;
      const vBodyZ = (p.bodyRoll - prev.bodyRoll) / dt;
      const vGazeX = (p.gazeNormX - prev.gazeNormX) / dt;
      const vGazeY = (p.gazeNormY - prev.gazeNormY) / dt;
      const vBlink = (bl - prevBlink) / dt;

      // Subtle studio breeze (following physics.ts)
      const breeze1 = Math.sin(t * 1.35) * 0.032 + Math.sin(t * 2.4) * 0.01;
      const breeze2 = Math.sin(t * 1.1 + 0.8) * 0.04;
      const gravTilt = p.headRoll * 2.8 + p.bodyRoll * 1.4;
      const imp = (-vYaw * 0.45 - vRoll * 2.2 - vBodyZ * 1.6);

      const bangs = bangsChain.step(dt, gravTilt * 0.6 + breeze1 * 0.7, imp * 0.7)[0];
      const [side1, side2] = sideChain.step(dt, gravTilt + breeze1, imp * 1.0);
      const [pony1, pony2] = ponyChain.step(dt, gravTilt * 0.95 - p.yaw * 0.2 + breeze2, imp * 1.15);
      const jx = eyeJellyX.step(dt, 0, -vGazeX * 1.4 - vYaw * 0.25)[0];
      const jy = eyeJellyY.step(dt, 0, -vGazeY * 1.4 - vBlink * 0.45)[0];

      frames[i] = { bangs, side1, side2, pony1, pony2, jx, jy };
      prev = p;
      prevBlink = bl;
    }
    this.physicsCache = { hz, frames };
  }

  _samplePhysics(t) {
    if (!this.physicsCache) return { bangs: 0, side1: 0, side2: 0, pony1: 0, pony2: 0, jx: 0, jy: 0 };
    const { hz, frames } = this.physicsCache;
    const idx = Math.max(0, Math.min(frames.length - 1, Math.round(t * hz)));
    return frames[idx];
  }

  _drawMesh(part, { cols = 6, rows = 6, deformFn, alpha = 1.0, alphaTest = 0.0 }) {
    const gl = this.gl;
    if (!part || alpha <= 0.004) return;
    const [x0, y0, x1, y1] = part.box;
    const verts = new Float32Array((cols + 1) * (rows + 1) * 4);
    let vi = 0;
    for (let r = 0; r <= rows; r++) {
      const v = r / rows;
      const py = y0 + v * (y1 - y0);
      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        const px = x0 + u * (x1 - x0);
        const [sx, sy] = deformFn(px, py, u, v);
        verts[vi++] = sx;
        verts[vi++] = sy;
        verts[vi++] = u;
        verts[vi++] = v;
      }
    }
    const indices = new Uint16Array(cols * rows * 6);
    let ii = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = r * (cols + 1) + c;
        const b = a + 1;
        const d = a + (cols + 1);
        const e = d + 1;
        indices[ii++] = a; indices[ii++] = b; indices[ii++] = d;
        indices[ii++] = b; indices[ii++] = e; indices[ii++] = d;
      }
    }
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.DYNAMIC_DRAW);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, part.tex);
    gl.uniform1f(this.locAlpha, alpha);
    gl.uniform1f(this.locAlphaTest, alphaTest);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
  }

  render({
    t = 0,
    centerX = 995,
    topY = 74,
    scale = 0.44,
    speaking = false,
    loudness = 0,
    visemeWeights = { C: 1, A: 0, I: 0, U: 0, O: 0 },
  }) {
    if (!this.rig) return;
    const gl = this.gl;
    const [cw] = this.rig.canvas;
    const piv = this.rig.pivots;

    gl.clearColor(0, 0, 0, 0);
    gl.clearStencil(0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.useProgram(this.prog);
    gl.uniform2f(this.locRes, this.width, this.height);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.STENCIL_TEST);

    const pose = samplePose(t, speaking);
    const phys = this._samplePhysics(t);
    const blink = blinkEnvelope(t);

    // Eye gaze strictly within DEFAULT_EYE_GAZE_LEGACY bounds (<= 8.5px X, <= 5.5px Y)
    const gazeX = pose.gazeNormX * 8.5;
    const gazeY = pose.gazeNormY * 5.2;
    const hlX = gazeX * 1.08 + phys.jx * 3.2;
    const hlY = gazeY * 1.08 + phys.jy * 2.8;

    // Calm brows: gentle phrase arch minus subtle dip during blink (NEVER bounces on syllables!)
    const browOffsetY = -pose.browArch + blink * 4.5;

    const originX = centerX - (cw * 0.5) * scale;
    const originY = topY;
    const toScreen = (x, y) => [originX + x * scale, originY + y * scale];

    const rot = (x, y, px, py, a) => {
      const ca = Math.cos(a), sa = Math.sin(a);
      const dx = x - px, dy = y - py;
      return [px + dx * ca - dy * sa, py + dx * sa + dy * ca];
    };

    // Unified Body -> Neck -> Head FK
    const [bpx, bpy] = piv.body;
    const evalBody = (x, y) => {
      const hFrac = Math.max(0, Math.min(1, (bpy - y) / (bpy - 920)));
      const breathY = -(pose.breath - 0.5) * 9.5 * hFrac;
      const breathX = (x - bpx) * ((pose.breath - 0.5) * 0.011 * hFrac);
      const [rx, ry] = rot(x + breathX, y + breathY, bpx, bpy, pose.bodyRoll * hFrac);
      return [rx + pose.bodyX * hFrac, ry];
    };

    const [hpx0, hpy0] = piv.head;
    const [hpx, hpy] = evalBody(hpx0, hpy0);
    const headShiftX = hpx - hpx0;
    const headShiftY = hpy - hpy0;

    // 2.5D Head Transform (clean, zero diagonal eye shear per SKILL.md Phase 2 §4!)
    const evalHead = (x, y, zDepth = 0.0, eyeSide = 0) => {
      const dx0 = x - hpx0;
      const dy0 = y - hpy0;
      const fore = 1.0 - (eyeSide !== 0 ? eyeSide * pose.yaw * 0.13 : (dx0 / 260) * pose.yaw * 0.07);
      const px = hpx0 + dx0 * fore + pose.yaw * 28 * zDepth;
      const py = hpy0 + dy0 + pose.pitch * 22 * zDepth;
      const [rx, ry] = rot(px, py, hpx0, hpy0, pose.headRoll + pose.bodyRoll * 0.65);
      return [rx + headShiftX, ry + headShiftY];
    };

    // 1. BACK HAIR
    this._drawMesh(this.parts.back_hair, {
      cols: 8, rows: 10,
      deformFn: (x, y, u, v) => {
        const [hx, hy] = evalHead(x, y, -0.52);
        return toScreen(hx + v * v * phys.pony1 * 28, hy);
      },
    });

    // 2. ARMS (slow breathing sway only — zero jitter!)
    for (const [id, sign] of [['arm_R', -1], ['arm_L', 1]]) {
      const p = this.parts[id];
      if (!p) continue;
      const [apx, apy] = p.pivot;
      const ang = sign * ((pose.breath - 0.5) * 0.024 + Math.sin(t * 0.52) * 0.012);
      this._drawMesh(p, {
        cols: 6, rows: 10,
        deformFn: (x, y) => {
          const [rx, ry] = rot(x, y, apx, apy, ang);
          const [bx, by] = evalBody(rx, ry);
          return toScreen(bx, by);
        },
      });
    }

    // 3. BODY & NECK (welded Body -> Neck -> Head)
    this._drawMesh(this.parts.body_inner, {
      cols: 10, rows: 16,
      deformFn: (x, y) => {
        const [bx, by] = evalBody(x, y);
        if (y < 960) {
          const w = Math.max(0, Math.min(1, (960 - y) / 170));
          const [hx, hy] = evalHead(x, y, -0.08);
          return toScreen(bx + (hx - bx) * w * 0.65, by + (hy - by) * w * 0.65);
        }
        return toScreen(bx, by);
      },
    });

    // 4. FRONT PONYTAIL (2-stage Physics3 coupled pendulum bend!)
    if (this.parts.ponytail_front) {
      const [ppx, ppy] = piv.ponytail;
      this._drawMesh(this.parts.ponytail_front, {
        cols: 8, rows: 12,
        deformFn: (x, y, u, v) => {
          const [hx, hy] = evalHead(x, y, -0.12);
          const dx = v * phys.pony1 * 24 + v * v * phys.pony2 * 44;
          const dy = Math.abs(v * v * phys.pony2) * 5;
          const [rx, ry] = rot(hx + dx, hy - dy, ppx + headShiftX, ppy + headShiftY, phys.pony1 * 0.045 * v);
          return toScreen(rx, ry);
        },
      });
    }

    // 5. FACE BASE
    this._drawMesh(this.parts.face_base, {
      cols: 10, rows: 10,
      deformFn: (x, y) => {
        const [hx, hy] = evalHead(x, y, 0.22);
        return toScreen(hx, hy);
      },
    });

    // 6. EYES (Stencil-clipped sclera -> iris + jelly highlights + smooth asymmetric blink!)
    const openAlpha = Math.max(0, 1 - Math.max(0, (blink - 0.55) / 0.28));
    const closedAlpha = Math.max(0, Math.min(1, (blink - 0.48) / 0.34));
    const eyeSquash = Math.max(0.08, 1 - blink * 0.92);

    for (const [side, eyeSide, pivKey] of [['R', -1, 'eye_R'], ['L', 1, 'eye_L']]) {
      const [epx, epy] = piv[pivKey];
      const lidCenterY = epy + 16;

      if (openAlpha > 0.01) {
        const eyeDeform = (x, y, extraX = 0, extraY = 0, squash = true) => {
          const sy = squash ? lidCenterY + (y - lidCenterY) * eyeSquash : y;
          const [hx, hy] = evalHead(x + extraX, sy + extraY, 0.68, eyeSide);
          return toScreen(hx, hy);
        };

        gl.enable(gl.STENCIL_TEST);
        gl.clear(gl.STENCIL_BUFFER_BIT);
        gl.stencilFunc(gl.ALWAYS, 1, 0xff);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
        this._drawMesh(this.parts[`eye_sclera_${side}`], {
          cols: 4, rows: 4, alpha: openAlpha, alphaTest: 0.15,
          deformFn: (x, y) => eyeDeform(x, y, 0, 0, true),
        });

        gl.stencilFunc(gl.EQUAL, 1, 0xff);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
        this._drawMesh(this.parts[`eye_iris_${side}`], {
          cols: 4, rows: 4, alpha: openAlpha,
          deformFn: (x, y) => eyeDeform(x, y, gazeX, gazeY, false),
        });
        this._drawMesh(this.parts[`eye_hl_${side}`], {
          cols: 2, rows: 2, alpha: openAlpha,
          deformFn: (x, y) => eyeDeform(x, y, hlX, hlY, false),
        });
        gl.disable(gl.STENCIL_TEST);

        this._drawMesh(this.parts[`eye_lash_l_${side}`], {
          cols: 4, rows: 2, alpha: openAlpha,
          deformFn: (x, y) => eyeDeform(x, y, 0, 0, false),
        });
        this._drawMesh(this.parts[`eye_lash_u_${side}`], {
          cols: 4, rows: 4, alpha: openAlpha,
          deformFn: (x, y) => eyeDeform(x, y, 0, 0, true),
        });
      }

      if (closedAlpha > 0.01 && this.parts[`eye_closed_${side}`]) {
        this._drawMesh(this.parts[`eye_closed_${side}`], {
          cols: 4, rows: 4, alpha: closedAlpha,
          deformFn: (x, y) => {
            const [hx, hy] = evalHead(x, y, 0.68, eyeSide);
            return toScreen(hx, hy);
          },
        });
      }
    }

    // 7. NOSE
    this._drawMesh(this.parts.nose, {
      cols: 2, rows: 2,
      deformFn: (x, y) => {
        const [hx, hy] = evalHead(x, y, 0.98);
        return toScreen(hx, hy);
      },
    });

    // 8. SMOOTH CROSSFADED GERMAN PHONEME VISEME MOUTHS (C / A / I / U / O)
    const [mpx, mpy] = piv.mouth;
    const jawScaleY = 0.86 + Math.min(1.0, loudness) * 0.24;
    for (const [k, w] of Object.entries(visemeWeights)) {
      if (w <= 0.01) continue;
      const mPart = this.parts[`mouth_${k}`];
      if (!mPart) continue;
      const syMult = k === 'C' ? 1.0 : jawScaleY;
      this._drawMesh(mPart, {
        cols: 4, rows: 4, alpha: w,
        deformFn: (x, y) => {
          const sy = (mpy - 8) + (y - (mpy - 8)) * syMult;
          const [hx, hy] = evalHead(x, sy, 0.86);
          return toScreen(hx, hy);
        },
      });
    }

    // 9. SIDE LOCKS & BANGS (Physics3 2-stage coupled pendulum lag!)
    for (const id of ['hair_side_R', 'hair_side_L']) {
      const p = this.parts[id];
      if (!p) continue;
      this._drawMesh(p, {
        cols: 6, rows: 10,
        deformFn: (x, y, u, v) => {
          const [hx, hy] = evalHead(x, y, 0.88);
          const dx = v * phys.side1 * 18 + v * v * phys.side2 * 30;
          return toScreen(hx + dx, hy);
        },
      });
    }

    this._drawMesh(this.parts.hair_bangs, {
      cols: 10, rows: 8,
      deformFn: (x, y, u, v) => {
        const [hx, hy] = evalHead(x, y, 1.02);
        return toScreen(hx + v * v * phys.bangs * 20, hy);
      },
    });

    // 10. TRANSLUCENT BROWS OVER BANGS (~68% alpha per SKILL.md Phase 2 §4, calm & steady!)
    for (const [side, eyeSide] of [['R', -1], ['L', 1]]) {
      this._drawMesh(this.parts[`brow_${side}`], {
        cols: 4, rows: 2, alpha: 0.72,
        deformFn: (x, y) => {
          const [hx, hy] = evalHead(x, y + browOffsetY, 0.78, eyeSide);
          return toScreen(hx, hy);
        },
      });
    }
  }
}

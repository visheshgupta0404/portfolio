import {
  HalfFloatType, MathUtils, Mesh, NoBlending, OrthographicCamera, PlaneGeometry, RGBFormat, Scene, ShaderMaterial, UnsignedInt101111Type, Vector2, WebGLRenderTarget,
  type Camera, type Material, type PerspectiveCamera, type Texture, type WebGLRenderer,
} from 'three';

/**
 * Draws the tour at the full sharpness of the screen, with a soft glow, tone mapping and a touch of sharpening in one go.
 * The screen itself always stays at full resolution. On a slow graphics card only the 3D view is drawn a little smaller
 * while the camera moves (where nobody can see it), and at full size again the moment it rests.
 */
const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }';
const LEVELS = 6, SOFT = [0.16, 0.24, 0.40, 0.55, 0.62, 0.62];   // little glow right at the edges, so bright text stays crisp

/** How many screen points per CSS pixel are worth drawing: the screen's own, up to a sensible total. */
export function fullDensity(w: number, h: number, dpr: number, phone: boolean): number {
  return Math.max(Math.min(1, dpr), Math.min(dpr, phone ? 2.5 : 2, Math.sqrt((phone ? 2.3e6 : 3.7e6) / Math.max(1, w * h))));
}

/** What a frame may cost. None of these touches the sharpness: extras go first (shadow updates, then the glow). */
const EXTRAS = [
  { name: 'high', glow: true, shadowEvery: 4 },
  { name: 'medium', glow: true, shadowEvery: 8 },
  { name: 'low', glow: false, shadowEvery: 0 },
] as const;
/** Below this many frames a second a level is too much: on a computer the glow only goes when it really has to, on a phone smoothness comes first. */
const TOO_SLOW = { computer: [45, 24, 0], phone: [45, 40, 0] };

/** Decides by the frame rate which extras this device can carry. Phones start one level lower. */
export class Extras {
  private i: number; private readonly top: number; private sum = 0; private n = 0; private good = 0; private raised = false;
  constructor(private phone: boolean) { this.i = this.top = phone ? 1 : 0; }
  get now() { return EXTRAS[this.i]; }
  /** Forget what was measured so far: it was not a normal moment (loading, another tab). */
  forget() { this.sum = this.n = 0; }
  /** `ms`: the last frame. Judges every 3 seconds; `true` when something changes. */
  next(ms: number): boolean {
    this.sum += ms; this.n++; if (this.sum < 3000) return false;
    const fps = (1000 * this.n) / this.sum; this.forget();
    if (fps < TOO_SLOW[this.phone ? 'phone' : 'computer'][this.i]) { this.i++; this.good = 0; return true; }
    // Fast for a while after a slow moment: try again, but only once.
    this.good = fps > 56 ? this.good + 1 : 0;
    if (this.good >= 3 && this.i > this.top && !this.raised) { this.i--; this.good = 0; this.raised = true; return true; }
    return false;
  }
}

/**
 * Decides how large the 3D view is drawn (1 = full size). On a computer only while the camera moves: at rest it is always
 * full size. A phone that is slow even at rest draws a little smaller all the time, if that helps: what you read is laid
 * over the picture in full sharpness anyway.
 */
export class Pace {
  scale = 1;
  private moving = 1; private avg = 16.7; private calm = 0; private wait = 1.5; private raised = false; private rest = 0;
  private still = 1; private quiet = 16.7; private since = 0; private before = 0; private again = 0; private fine = 0; private patience = 3; private readonly min: number;
  constructor(private phone = false) { this.min = phone ? 0.6 : 0.8; }
  /** `ms`: the last frame; `moves`: the camera is moving. */
  next(ms: number, moves: boolean): number {
    const dt = Math.min(ms, 100) / 1000; this.rest = moves ? 0 : this.rest + dt;
    if (moves && ms < 250) {
      this.avg += (Math.min(ms, 80) - this.avg) * 0.08;
      if (this.avg > 23 && this.moving > this.min) {
        if (this.raised) { this.wait = Math.min(30, this.wait * 2); this.raised = false; }   // that was too much: try again much later
        this.moving = Math.max(this.min, this.moving - 0.08); this.avg = 19; this.calm = 0;
      } else if (this.avg < 18.5) { this.calm += dt; if (this.calm > this.wait && this.moving < 1) { this.moving = Math.min(1, this.moving + 0.08); this.raised = true; this.calm = 0; } }
      else this.calm = 0;
    } else if (this.phone && this.rest > 0.5 && ms < 250) this.settle(ms, dt);
    const want = this.rest > 0.06 ? this.still : Math.min(this.still, this.moving);
    this.scale = want > this.scale ? Math.min(want, this.scale + dt * 3) : Math.max(want, this.scale - dt * 3);   // eases, so the change is never seen
    return this.scale;
  }
  /** At rest on a phone: one step smaller, then see whether that made it faster. If not, the graphics card was not the slow part, and it goes back to full size. */
  private settle(ms: number, dt: number) {
    this.quiet += (Math.min(ms, 100) - this.quiet) * 0.05; this.since += dt; this.again -= dt;
    if (this.since < 2) return; this.since = 0;
    if (this.before && this.quiet > this.before * 0.94) { this.still = 1; this.before = 0; this.again = 40; }
    else if (this.quiet > 25 && this.still > 0.71 && this.again <= 0) { this.before = this.quiet; this.still -= 0.1; this.fine = 0; }
    else {
      this.before = 0; this.fine = this.quiet < 17.5 && this.still < 1 ? this.fine + 1 : 0;
      if (this.fine > this.patience) { this.still = Math.min(1, this.still + 0.1); this.fine = 0; this.patience *= 2; }   // it was only slow for a while
    }
  }
}

export class Picture {
  /** The glow can be switched off on very slow devices: it fades out first. */
  glow = true; strength = 0.5; private shown = 1;
  /** Part of the full size to draw the 3D view at. */
  scale = 1;
  private view: WebGLRenderTarget; private down: WebGLRenderTarget[] = []; private up: WebGLRenderTarget[] = [];
  private bright: ShaderMaterial; private half: ShaderMaterial; private grow: ShaderMaterial; private last: ShaderMaterial;
  private quad = new Mesh(new PlaneGeometry(1, 1).deleteAttribute('normal')); private flat = new Scene(); private eye = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  constructor(private renderer: WebGLRenderer, private scene: Scene, private camera: PerspectiveCamera) {
    // Packed brightness values: half the memory traffic of the usual format, which is what slows down built-in graphics.
    const kind = renderer.extensions.has('EXT_color_buffer_float') ? { type: UnsignedInt101111Type, format: RGBFormat } as const : { type: HalfFloatType } as const;
    this.view = new WebGLRenderTarget(4, 4, { ...kind, samples: 4 }); this.view.scissorTest = true;
    const small = () => new WebGLRenderTarget(4, 4, { ...kind, depthBuffer: false });
    for (let i = 0; i < LEVELS; i++) { this.down.push(small()); if (i < LEVELS - 1) this.up.push(small()); }
    const make = (uniforms: Record<string, unknown>, body: string, extra: Partial<ShaderMaterial> = {}) => new ShaderMaterial({
      uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])), vertexShader: VERT, fragmentShader: `varying vec2 vUv; ${body}`, depthTest: false, depthWrite: false, blending: NoBlending, ...extra,
    });
    const at = () => ({ src: null as Texture | null, px: new Vector2() });
    this.bright = make({ ...at(), part: new Vector2(1, 1), edge: 0.85 }, `uniform sampler2D src; uniform vec2 px, part; uniform float edge;
      vec3 lit(vec2 o) { vec3 c = min(texture2D(src, min(vUv * part + o * px, part - px * 0.5)).rgb, vec3(12.0)); return c * smoothstep(edge, edge + 0.12, dot(c, vec3(0.2126, 0.7152, 0.0722))); }
      void main() { gl_FragColor = vec4((lit(vec2(-1.0, -1.0)) + lit(vec2(1.0, -1.0)) + lit(vec2(-1.0, 1.0)) + lit(vec2(1.0, 1.0))) * 0.25, 1.0); }`);
    this.half = make(at(), `uniform sampler2D src; uniform vec2 px; vec3 s(float x, float y) { return texture2D(src, vUv + vec2(x, y) * px).rgb; }
      void main() { gl_FragColor = vec4(s(0.0, 0.0) * 0.5 + (s(-1.0, -1.0) + s(1.0, -1.0) + s(-1.0, 1.0) + s(1.0, 1.0)) * 0.125, 1.0); }`);
    this.grow = make({ ...at(), own: null, k: 1, kSrc: 1 }, `uniform sampler2D src, own; uniform vec2 px; uniform float k, kSrc; vec3 s(float x, float y) { return texture2D(src, vUv + vec2(x, y) * px).rgb; }
      void main() { vec3 c = s(0.0, 0.0) * 4.0 + (s(-1.0, 0.0) + s(1.0, 0.0) + s(0.0, -1.0) + s(0.0, 1.0)) * 2.0 + s(-1.0, -1.0) + s(1.0, -1.0) + s(-1.0, 1.0) + s(1.0, 1.0);
        gl_FragColor = vec4(c * kSrc / 16.0 + texture2D(own, vUv).rgb * k, 1.0); }`);
    // The sharpening looks at the four neighbours and never goes beyond them, so it cannot draw halos.
    this.last = make({ ...at(), part: new Vector2(1, 1), soft: null, glow: 0.5, crisp: 0.35 }, `uniform sampler2D src, soft; uniform vec2 px, part; uniform float glow, crisp;
      vec3 s(vec2 o) { vec3 c = max(texture2D(src, clamp(vUv * part + o * px, px * 0.5, part - px * 0.5)).rgb, 0.0); return c / (1.0 + max(c.r, max(c.g, c.b))); }
      void main() {
        vec3 c = s(vec2(0.0)), a = s(vec2(-1.0, 0.0)), b = s(vec2(1.0, 0.0)), d = s(vec2(0.0, -1.0)), e = s(vec2(0.0, 1.0));
        vec3 lo = min(c, min(min(a, b), min(d, e))), hi = max(c, max(max(a, b), max(d, e)));
        c = clamp(c + (c * 4.0 - a - b - d - e) * crisp * 0.5, lo, hi);
        c = c / max(1.0 - max(c.r, max(c.g, c.b)), 0.004);
        gl_FragColor = vec4(c + texture2D(soft, vUv).rgb * glow, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));   // hides colour steps in dark, smooth walls
        gl_FragColor.rgb += (n - 0.5) / 255.0;
      }`);
    this.quad.frustumCulled = false; this.flat.add(this.quad);
  }

  /** Size in CSS pixels and points per pixel. */
  setSize(w: number, h: number, density: number) {
    this.renderer.setPixelRatio(density); this.renderer.setSize(w, h, false);
    const W = Math.max(8, Math.floor(w * density)), H = Math.max(8, Math.floor(h * density));
    if (this.view.width !== W || this.view.height !== H) this.view.setSize(W, H);
    this.down.forEach((t, i) => { const k = 4 << i, x = Math.max(2, Math.ceil(W / k)), y = Math.max(2, Math.ceil(H / k)); t.setSize(x, y); this.up[i]?.setSize(x, y); });
  }

  private pass(m: Material, to: WebGLRenderTarget | null) { this.quad.material = m; this.renderer.setRenderTarget(to); this.renderer.render(this.flat, this.eye); }

  render() {
    const { renderer: r, view: v, bright, half, grow, last } = this, w = Math.max(4, Math.round(v.width * this.scale)), h = Math.max(4, Math.round(v.height * this.scale));
    v.viewport.set(0, 0, w, h); v.scissor.set(0, 0, w, h);
    r.setRenderTarget(v); r.render(this.scene, this.camera);
    const px = 1 / v.width, py = 1 / v.height, shadows = r.shadowMap.needsUpdate, clears = r.autoClear;
    r.shadowMap.needsUpdate = false; r.autoClear = false;
    this.shown = MathUtils.clamp(this.shown + (this.glow ? 0.04 : -0.04), 0, 1);
    if (this.shown > 0) {
      const b = bright.uniforms; b.src.value = v.texture; b.px.value.set(px, py); b.part.value.set(w * px, h * py); this.pass(bright, this.down[0]);
      for (let i = 1; i < LEVELS; i++) { const f = this.down[i - 1]; half.uniforms.src.value = f.texture; half.uniforms.px.value.set(1 / f.width, 1 / f.height); this.pass(half, this.down[i]); }
      for (let i = LEVELS - 2; i >= 0; i--) {
        const top = i === LEVELS - 2, f = top ? this.down[i + 1] : this.up[i + 1], g = grow.uniforms;
        g.src.value = f.texture; g.px.value.set(1 / f.width, 1 / f.height); g.own.value = this.down[i].texture; g.k.value = SOFT[i]; g.kSrc.value = top ? SOFT[i + 1] : 1; this.pass(grow, this.up[i]);
      }
    }
    const u = last.uniforms; u.src.value = v.texture; u.px.value.set(px, py); u.part.value.set(w * px, h * py); u.soft.value = this.up[0].texture; u.glow.value = this.strength * this.shown;
    u.crisp.value = MathUtils.lerp(0.75, 0.35, MathUtils.clamp((this.scale - 0.6) / 0.4, 0, 1));
    this.pass(last, null);
    r.shadowMap.needsUpdate = shadows; r.autoClear = clears;
  }

  /** Lets the graphics driver prepare the effects' programs ahead of time. */
  async warm(camera: Camera) {
    const s = new Scene(), one = (m: Material) => { const q = new Mesh(this.quad.geometry, m); q.frustumCulled = false; return q; };
    s.add(one(this.bright), one(this.half), one(this.grow)); this.renderer.setRenderTarget(this.down[0]); const a = this.renderer.compileAsync(s, camera);
    const f = new Scene(); f.add(one(this.last)); this.renderer.setRenderTarget(null); await Promise.all([a, this.renderer.compileAsync(f, camera)]);
  }
}

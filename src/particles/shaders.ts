/* Mode indices must match MODES in shapes/core.ts:
   0 static · 1 spin · 2 pulse · 3 sweep · 4 tick · 5 sync · 6 flicker · 7 explode */

export const morphVertex = /* glsl */ `
attribute vec3 posB;
attribute vec3 colA;
attribute vec3 colB;
attribute vec2 aMeta;
attribute vec4 aRand;

uniform float uProgress, uTime, uSize, uPR, uMouseOn, uDrift, uModeA, uModeB, uVel, uMotion;
uniform float uTheme, uGlitch, uPushR, uPushS, uAudio, uStyle;
uniform vec4 uBurst, uRipple;  // xyz = world point, w = start time (seconds)
uniform vec4 uOffA, uOffB;   // xyz = offset, w = scale
uniform vec3 uMouse;

varying vec3 vColor;
varying float vAlpha;

float hash(float n) { return fract(sin(n) * 43758.5453); }
vec3 rotY(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); }

vec3 motion(vec3 p, float mode, float m, float t, inout float glow) {
  if (uMotion < .5 || mode < .5) return p;
  if (mode < 1.5) return rotY(p, t * .22);
  if (mode < 2.5) { float w = sin(t * 2. + m * 6.2832); glow *= .85 + .25 * w; return p * (1. + .035 * w); }
  if (mode < 3.5) { float beam = fract(t * .16); float d = fract(beam - m + 1.); glow *= .3 + 1.7 * exp(-d * 10.); return p; }
  if (mode < 4.5) { float c = fract(t * .1) * 1.3; glow *= m < c ? 1.35 : .4; return p; }
  if (mode < 5.5) {
    float k = smoothstep(0., .6, fract(t * .07));
    float w = sin(t * 2.4 + m * 6.2832 * (1. - k));
    glow *= .8 + .35 * w;
    return vec3(p.xy * (1. + .06 * w), p.z);
  }
  if (mode < 6.5) {
    if (fract(t * .12) < .35) {
      float f = floor(t * 10.);
      glow *= hash(f + m * 97.) > .45 ? 1. : .15;
      p += (vec3(hash(m * 13. + f), hash(m * 29. + f), .5) - .5) * .14;
    }
    return p;
  }
  float e = .5 - .5 * cos(t * .8);
  return vec3(p.x, p.y + (m - .5) * e * 1.7, p.z);
}

void main() {
  float gA = 1., gB = 1.;
  vec3 a = motion(position, uModeA, aMeta.x, uTime, gA) * uOffA.w + uOffA.xyz;
  vec3 b = motion(posB, uModeB, aMeta.y, uTime, gB) * uOffB.w + uOffB.xyz;

  // Each transition style decides WHO moves first (stagger) and HOW they fly (mid-flight path).
  // 0 drift · 1 sand (blows away left to right) · 2 vortex · 3 shatter · 4 ripple (centre out) · 5 print (top to bottom)
  float st = aRand.x * .45;
  if (uStyle > .5 && uStyle < 1.5) st = clamp((position.x + 2.2) / 4.4, 0., 1.) * .38 + aRand.x * .07;
  else if (uStyle < 2.5 && uStyle > 1.5) st = aRand.x * .3;
  else if (uStyle < 3.5 && uStyle > 2.5) st = (1. - clamp(length(position.xy) / 2.4, 0., 1.)) * .3 + aRand.x * .12;
  else if (uStyle < 4.5 && uStyle > 3.5) st = clamp(length(posB.xy) / 2.4, 0., 1.) * .38 + aRand.x * .07;
  else if (uStyle > 4.5) st = clamp((2.2 - posB.y) / 4.4, 0., 1.) * .38 + aRand.x * .07;
  float t = clamp((uProgress - st) / .55, 0., 1.);
  t = t < .5 ? 4. * t * t * t : 1. - pow(-2. * t + 2., 3.) / 2.;
  vec3 p = mix(a, b, t);
  float arc = sin(t * 3.14159);
  vec3 jit = aRand.yzw - .5;

  p += jit * uAudio * (.25 + aRand.x * .5);          // sound makes the shape shimmer
  if (uMotion < .5 || uStyle < .5) {
    p += jit * arc * 1.3;                             // scatter mid-flight
    p.z += arc * (aRand.x - .3) * 1.6;
  } else if (uStyle < 1.5) {                          // sand in the wind
    p.x += arc * (1.1 + aRand.y * 1.6);
    p.y += arc * (aRand.z - .35) * 1.1 + arc * sin(p.x * 2.3 + uTime) * .25;
    p.z += arc * jit.x * .8;
  } else if (uStyle < 2.5) {                          // vortex around the midpoint
    vec3 c = mix(uOffA.xyz, uOffB.xyz, t);
    vec3 q = p - c;
    float ang = arc * (2.4 + aRand.y * 2.2);
    float cs = cos(ang), sn = sin(ang);
    q.xy = mat2(cs, sn, -sn, cs) * q.xy * (1. + arc * .45);
    q.z += arc * jit.z * 1.2;
    p = c + q;
  } else if (uStyle < 3.5) {                          // shatter outward, then re-assemble
    vec3 c = mix(uOffA.xyz, uOffB.xyz, t);
    vec3 dir = normalize(p - c + jit * .4 + 1e-4);
    p += dir * arc * (1.2 + aRand.y * 2.2);
  } else if (uStyle < 4.5) {                          // ripple from the centre
    vec3 c = mix(uOffA.xyz, uOffB.xyz, t);
    float r = length(p.xy - c.xy);
    p.z += arc * sin(r * 5. - uProgress * 9.) * 1.1;
    p += jit * arc * .35;
  } else {                                            // print: rain down into place
    p.y += arc * (1.2 + aRand.y * 1.4);
    p.x += jit.x * arc * .35;
    p.z += jit.z * arc * .6;
  }
  p += uDrift * .022 * vec3(sin(uTime * .7 + aRand.y * 40.), cos(uTime * .6 + aRand.z * 40.), sin(uTime * .5 + aRand.w * 40.));
  p.y += uVel * (aRand.y - .2) * 1.4;                // scroll-speed streaks

  vec2 d = p.xy - uMouse.xy;                          // cursor push (stronger while dragging)
  p.xy += normalize(d + 1e-4) * smoothstep(uPushR, 0., length(d)) * uPushS * uMouseOn;

  // click: a burst that blows particles away from the point and lets them fall back
  float bt = uTime - uBurst.w;
  if (bt > 0. && bt < 3.5 && uMotion > .5) {
    vec3 d2 = p - uBurst.xyz;
    float k = bt < .16 ? bt / .16 : exp(-(bt - .16) * 2.1);
    float fall = 1.9 / (1. + dot(d2.xy, d2.xy) * .35);
    p += normalize(d2 + jit * .5 + 1e-4) * k * fall * (.6 + aRand.y * 1.3);
  }
  // hover: a glowing ring wave travels across the shape
  float rt = uTime - uRipple.w;
  float wv = 0.;
  if (rt > 0. && rt < 2.6 && uMotion > .5) {
    float r = length(p.xy - uRipple.xy);
    wv = exp(-pow(r - rt * 2.4, 2.) * 7.) * exp(-rt * 1.1);
    p.z += wv * .55;
    p.xy += normalize(p.xy - uRipple.xy + 1e-4) * wv * .14;
  }

  if (uGlitch > .001) {                               // portrait glitch easter egg
    float row = floor(p.y * 16.);
    p.x += (hash(row + floor(uTime * 24.)) - .5) * uGlitch * .9;
  }

  vColor = mix(colA * gA, colB * gB, t) * (1. + wv * 1.1);
  vAlpha = .5 + .5 * aRand.w;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_PointSize = uSize * uPR * (.7 + .6 * aRand.z) * (10. / -mv.z) * (1. + abs(uVel) * .5);
  gl_Position = projectionMatrix * mv;

  // day/night: a wave sweeps left to right; light mode darkens particles so they read on a light background
  float sx = gl_Position.x / gl_Position.w * .5 + .5;
  float f = smoothstep(0., .25, uTheme * 1.25 - sx);
  vColor = mix(vColor, pow(vColor, vec3(1.25)) * .62, f);
  vAlpha *= mix(1., 1.15, f);
}
`;

export const morphFragment = /* glsl */ `
uniform float uOpacity;
varying vec3 vColor;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - .5);
  if (d > .5) discard;
  gl_FragColor = vec4(vColor, smoothstep(.5, .12, d) * vAlpha * uOpacity);
}
`;

export const starVertex = /* glsl */ `
attribute float aSeed;
uniform float uTime, uPR, uScroll;
uniform vec2 uPar;
varying float vA;
void main() {
  vec3 p = position;
  float depth = clamp((-p.z - 4.) / 24., 0., 1.);      // near stars move more: parallax
  p.y = mod(p.y + uScroll * (.2 + (1. - depth) * .9) + 12., 24.) - 12.;
  p.xy += uPar * (1.4 - depth);
  vA = .25 + .45 * (.5 + .5 * sin(uTime * (.4 + aSeed) + aSeed * 50.));
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_PointSize = uPR * (.6 + aSeed * 1.1) * (1.6 - depth * .8);
  gl_Position = projectionMatrix * mv;
}
`;

export const starFragment = /* glsl */ `
uniform float uOpacity;
varying float vA;
void main() {
  float d = length(gl_PointCoord - .5);
  if (d > .5) discard;
  gl_FragColor = vec4(vec3(.75, .82, 1.), vA * uOpacity * smoothstep(.5, 0., d));
}
`;

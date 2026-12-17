/* Mode indices must match MODES in shapes/core.ts:
   0 static · 1 spin · 2 pulse · 3 sweep · 4 tick · 5 sync · 6 flicker · 7 explode */

export const morphVertex = /* glsl */ `
attribute vec3 posB;
attribute vec3 colA;
attribute vec3 colB;
attribute vec2 aMeta;
attribute vec4 aRand;

uniform float uProgress, uTime, uSize, uPR, uMouseOn, uDrift, uModeA, uModeB, uVel, uMotion;
uniform float uTheme, uGlitch, uPushR, uPushS, uAudio;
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

  // staggered per-particle progress + cubic ease
  float t = clamp((uProgress - aRand.x * .45) / .55, 0., 1.);
  t = t < .5 ? 4. * t * t * t : 1. - pow(-2. * t + 2., 3.) / 2.;
  vec3 p = mix(a, b, t);

  p += (aRand.yzw - .5) * uAudio * (.25 + aRand.x * .5);   // sound makes the shape shimmer
  float arc = sin(t * 3.14159);
  p += (aRand.yzw - .5) * arc * 1.3;                 // scatter mid-flight
  p.z += arc * (aRand.x - .3) * 1.6;
  p += uDrift * .022 * vec3(sin(uTime * .7 + aRand.y * 40.), cos(uTime * .6 + aRand.z * 40.), sin(uTime * .5 + aRand.w * 40.));
  p.y += uVel * (aRand.y - .2) * 1.4;                // scroll-speed streaks

  vec2 d = p.xy - uMouse.xy;                          // cursor push (stronger while dragging)
  p.xy += normalize(d + 1e-4) * smoothstep(uPushR, 0., length(d)) * uPushS * uMouseOn;

  if (uGlitch > .001) {                               // portrait glitch easter egg
    float row = floor(p.y * 16.);
    p.x += (hash(row + floor(uTime * 24.)) - .5) * uGlitch * .9;
  }

  vColor = mix(colA * gA, colB * gB, t);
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
varying float vA;
void main() {
  vec3 p = position;
  p.y = mod(p.y + uScroll * (.2 + aSeed * .4) + 12., 24.) - 12.;
  vA = .25 + .45 * (.5 + .5 * sin(uTime * (.4 + aSeed) + aSeed * 50.));
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_PointSize = uPR * (.6 + aSeed * 1.1);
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

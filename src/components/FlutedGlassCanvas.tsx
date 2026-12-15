import { useEffect, useRef } from 'react';
import type React from 'react';
import {
  createSpring,
  stepSpring,
  usePrefersReducedMotion,
  useSpringRef,
} from '../hooks/useSpringValue';
import type { SpringConfig } from '../hooks/useSpringValue';

export interface FlutedGlassCanvasProps {
  slideIndex: number;
  totalSlides: number;
  ripple?: { x: number; y: number; id: number } | null;
}

const SLIDE_SPRING_CONFIG: SpringConfig = {
  stiffness: 96,
  mass: 1,
  precision: 0.0002,
};

const MOUSE_SPRING_CONFIG: SpringConfig = {
  stiffness: 60,
  mass: 1,
  precision: 0.0002,
};

const MAX_DPR = 2.5;
const RIPPLE_MAX_AGE = 2.8;

const VERTEX_SHADER_GL2 = `#version 300 es
precision highp float;
in vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const VERTEX_SHADER_GL1 = `
precision highp float;
attribute vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const FRAGMENT_BODY = `
uniform vec2 uResolution;
uniform float uTime;
uniform float uSlideProgress;
uniform float uSlideNorm;
uniform float uFluteCount;
uniform vec2 uMouse;
uniform float uMouseStrength;
uniform vec4 uRipple0;
uniform vec4 uRipple1;
uniform float uReducedMotion;

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);

  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));

  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

// Interleaved gradient noise for banding-free dark obsidian transitions
float ign(vec2 fragCoord) {
  return fract(52.9829189 * fract(dot(fragCoord, vec2(0.06711056, 0.00583715))));
}

// Physically-inspired thin-film pearlescent interference palette
vec3 pearlescentSpectrum(float phase) {
  // Cycles smoothly through cobalt -> ice-cyan -> amethyst-lavender -> orchid-rose -> champagne-amber
  vec3 a = vec3(0.54, 0.50, 0.62);
  vec3 b = vec3(0.46, 0.42, 0.42);
  vec3 c = vec3(1.00, 0.92, 0.85);
  vec3 d = vec3(0.58, 0.24, 0.06);
  return clamp(a + b * cos(6.28318 * (c * phase + d)), 0.0, 1.0);
}

// Narkowicz ACES filmic tone-mapping for luminous mirror crests & deep obsidian blacks
vec3 acesFilmic(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

// Expanding circular liquid ripple: returns vec3(dispX, dispY, causticGlint)
vec3 evalRipple(vec2 uv, vec4 rip, float aspect) {
  if (rip.w < 0.5) return vec3(0.0);
  float age = rip.z;
  vec2 delta = (uv - rip.xy) * vec2(aspect, 1.0);
  float dist = length(delta);
  float radius = age * 0.72;
  float ring = dist - radius;

  float env = exp(-ring * ring * 44.0) * exp(-age * 1.18) * smoothstep(0.0, 0.035, age);
  float wave = sin(ring * 36.0) * env;
  vec2 dir = delta / max(dist, 0.001);
  vec2 disp = dir * wave * 0.026 * vec2(1.0 / max(aspect, 0.5), 1.0);
  float glint = abs(wave) * 1.15;
  return vec3(disp, glint);
}

// Sculptural panoramic 3D pearlescent liquid-mercury & iridescent folded ribbon field
// Uses wide panoramic coordinate wx so sliding across slides glides through varied chromatic zones
vec3 samplePearlescentLiquid(vec2 p, float t, float slideProgress) {
  vec3 obsidian = vec3(0.008, 0.009, 0.015);

  // Seamless panoramic horizontal coordinate + slow continuous breathing drift across flutes
  float driftX = sin(t * 0.22) * 0.26 + t * 0.065;
  float breathe = sin(t * 0.34) * 0.032;
  float wx = p.x * 2.05 + slideProgress * 1.48 + driftX;
  float y = p.y;

  // Smooth fluid domain warp for slow, velvety 3D silk & liquid-mercury drapery
  float n1 = vnoise(vec2(wx * 0.78 + t * 0.16, y * 1.45 - t * 0.11));
  float n2 = vnoise(vec2(wx * 1.48 - t * 0.13 + n1 * 0.85, y * 2.20 + t * 0.14));
  float warpX = (n1 - 0.5) * 0.28 + sin(y * 2.8 + wx * 0.65 + t * 0.26) * 0.14;
  float warpY = (n2 - 0.5) * 0.17 + breathe;

  // Regional composition envelopes across the panoramic width:
  // Juxtaposes dramatic dark obsidian voids against varied cobalt, lavender-pearl, and copper-gold ribbons
  float regionCobalt = smoothstep(-0.30, 0.58, cos(wx * 1.12 - 0.35 + t * 0.09));
  float regionPearl  = smoothstep(0.05, 0.86, sin(wx * 1.02 - 1.15 - t * 0.08));
  float regionCopper = smoothstep(0.16, 0.92, sin(wx * 1.32 - 2.30 + t * 0.10));
  float regionVoid   = smoothstep(0.24, 0.90, sin(wx * 1.38 - 0.68 + t * 0.07)) * (1.0 - regionPearl * 0.68);

  // --- RIBBON 1: Sculptural Midnight-Cobalt & Ice-Blue Chrome Wave ---
  float waveCobalt =
    0.34 +
    0.24 * sin(wx * 1.35 + 0.55 + t * 0.30 + sin(wx * 0.58 - t * 0.16) * 1.05) +
    0.08 * cos(wx * 2.30 - t * 0.23) +
    warpY * 0.68;
  float dCob = y - waveCobalt;
  float cobUnder = (1.0 - smoothstep(-0.04, 0.06, dCob)) * exp(-max(-dCob, 0.0) * 3.2);
  float cobFold  = exp(-dCob * dCob * 52.0);
  float cobCrest = exp(-dCob * dCob * 360.0);
  float cobSub   = exp(-pow(dCob + 0.15 + 0.04 * sin(wx * 2.0 + t * 0.18), 2.0) * 78.0);

  vec3 cCobaltDeep  = vec3(0.042, 0.110, 0.450);
  vec3 cCobaltMid   = vec3(0.140, 0.370, 0.940);
  vec3 cCobaltIce   = vec3(0.500, 0.830, 1.000);
  vec3 cPearlWhite  = vec3(0.955, 0.972, 1.000);

  vec3 colCobalt =
    cCobaltDeep * (cobUnder * 0.80) +
    cCobaltMid  * (cobFold * 0.88 + cobSub * 0.55) +
    cCobaltIce  * (cobCrest * 0.72 + cobSub * 0.24) +
    cPearlWhite * (cobCrest * 0.84);

  // --- RIBBON 2: Tall Sculptural Pearlescent Lavender / Orchid-Pink / Smoked-Chrome Veil ---
  float vx = wx + warpX;
  float veilAxis = sin(vx * 2.05 + y * 2.25 - t * 0.32 + sin(y * 2.9 - vx * 0.85 + t * 0.15) * 0.85);
  float veilRibbon = exp(-pow(veilAxis, 2.0) * 6.8);
  float veilSharp  = exp(-pow(veilAxis - 0.13, 2.0) * 34.0);
  float veilSweep  = smoothstep(0.05, 0.85, 0.65 - abs(y - 0.46 - 0.18 * sin(wx * 1.15 + t * 0.14)));

  float mercuryFold = sin(vx * 2.85 - y * 2.45 + t * 0.26 + n2 * 1.7);
  float mercuryBody = exp(-pow(mercuryFold, 2.0) * 8.5);
  float mercuryEdge = exp(-pow(mercuryFold + 0.17, 2.0) * 44.0);

  float iridPhase = wx * 0.30 + y * 0.52 + n1 * 0.44 + t * 0.095;
  vec3 iridTint = pearlescentSpectrum(iridPhase);
  vec3 cAmethyst  = vec3(0.45, 0.23, 0.90);
  vec3 cLavender  = vec3(0.76, 0.66, 0.98);
  vec3 cOrchid    = vec3(0.88, 0.60, 0.86);
  vec3 cChrome    = vec3(0.74, 0.80, 0.90);

  float orchidMix = smoothstep(0.15, 0.85, 0.5 + 0.5 * sin(wx * 1.65 + y * 1.35 - t * 0.22));
  vec3 pearlTone = mix(mix(cAmethyst, cLavender, 0.58), cOrchid, orchidMix * 0.68);
  pearlTone = mix(pearlTone, iridTint, 0.38);

  vec3 colPearl =
    pearlTone * (veilRibbon * 0.84 + mercuryBody * 0.38) * (0.45 + 0.65 * veilSweep) +
    mix(cChrome, cPearlWhite, 0.62) * (veilSharp * 0.78 + mercuryEdge * 0.48) * (0.40 + 0.70 * veilSweep);

  // --- RIBBON 3: Warm Champagne / Rose-Gold / Molten Copper-Amber Liquid Curl ---
  float waveWarm =
    0.48 +
    0.30 * sin(wx * 1.55 - 1.30 - t * 0.28 + cos(wx * 0.88 + t * 0.20) * 1.20) +
    warpY * 0.88;
  float dWarm = y - waveWarm;
  float warmCurl   = exp(-dWarm * dWarm * 48.0);
  float warmRim    = exp(-pow(dWarm - 0.032, 2.0) * 290.0);
  float warmPlume  = exp(-pow(sin(vx * 2.3 - y * 2.7 + 1.0 + t * 0.24), 2.0) * 14.0) * regionCopper * veilSweep;

  vec3 cCopperDeep  = vec3(0.70, 0.28, 0.11);
  vec3 cAmberGold   = vec3(0.92, 0.56, 0.26);
  vec3 cChampagne   = vec3(0.96, 0.81, 0.68);
  vec3 cRoseGold    = vec3(0.94, 0.68, 0.74);

  vec3 colWarm =
    cCopperDeep * (warmCurl * 0.68 + warmPlume * 0.42) +
    cAmberGold  * (warmCurl * 0.52 + warmRim * 0.72 + warmPlume * 0.48) +
    mix(cChampagne, cRoseGold, orchidMix * 0.5) * (warmRim * 0.88 + warmPlume * 0.30);

  // Compose regions with deep obsidian pockets so classic white typography stays crisp & effortless to read
  vec3 col = obsidian;
  col += colCobalt * (0.26 + 0.88 * regionCobalt);
  col += colPearl  * (0.14 + 0.96 * regionPearl);
  col += colWarm   * (0.16 + 0.90 * regionCopper);

  float darkPocket = regionVoid * smoothstep(0.12, 0.82, y) * (1.0 - warmRim * 0.82);
  col = mix(col, obsidian, clamp(darkPocket * 0.84, 0.0, 0.86));

  // Soft vertical atmospheric vignette (keeps top & center-top obsidian deep and refined while letting luminous sweeps glow)
  float topCalm = smoothstep(0.68, 1.0, y);
  col = mix(col, obsidian, topCalm * 0.46);

  // Iridescent edge caustic sheen
  float luma = dot(col, vec3(0.299, 0.587, 0.114));
  float edgeBand = smoothstep(0.08, 0.34, luma) * (1.0 - smoothstep(0.38, 0.85, luma));
  col += iridTint * edgeBand * 0.22;

  return col;
}

void main() {
  vec2 uv = gl_FragCoord.xy / max(uResolution, vec2(1.0));
  float aspect = uResolution.x / max(uResolution.y, 1.0);

  float motionScale = mix(1.0, 0.06, uReducedMotion);
  float t = uTime * 0.34 * motionScale;

  // Slide-calibrated luminance (slightly calmer on Slide 2 Research for crystal-clear card readability)
  float s2 = smoothstep(1.0, 2.0, uSlideProgress) * (1.0 - smoothstep(2.0, 3.0, uSlideProgress));
  float lumaScale = mix(0.84, 0.56, s2);

  vec3 obsidianBg = vec3(4.0 / 255.0, 4.0 / 255.0, 7.0 / 255.0);

  // Full-bleed vertical fluted cylindrical glass columns spanning edge-to-edge
  float fluteCount = max(uFluteCount, 5.0);
  float xFlute = uv.x * fluteCount;
  float colIdx = floor(xFlute);
  float localX = fract(xFlute) * 2.0 - 1.0;

  // Cylindrical fluted lens normal
  float k = 0.90;
  float nx = localX * k;
  float nz = sqrt(max(1.0 - nx * nx, 0.04));
  float curvature = 1.0 - nz;

  // Architectural stepped cylindrical glass UV refraction per vertical column
  float fluteCenter = (colIdx + 0.5) / fluteCount;
  float lensWarpX = (localX * 0.44 + localX * localX * localX * 0.56) * (0.52 / fluteCount);
  float stepPhaseX = sin(colIdx * 1.73 + 0.4) * (0.14 / fluteCount);
  float refractX = mix(uv.x, fluteCenter, 0.48) + lensWarpX - nx * (0.34 / fluteCount) + stepPhaseX;

  float stepPhaseY = sin(colIdx * 2.15 + uSlideProgress * 0.95) * 0.030;
  float refractY = clamp(uv.y - curvature * 0.055 + stepPhaseY, 0.0, 1.0);

  vec2 refractedUV = vec2(refractX, refractY);

  // Interactive mouse refraction lens
  vec2 mDelta = (uv - uMouse) * vec2(aspect, 1.0);
  float mDist = length(mDelta);
  float mLens = exp(-mDist * mDist * 4.5) * uMouseStrength * mix(1.0, 0.25, uReducedMotion);
  vec2 mDir = mDelta / max(mDist, 0.001);
  vec2 mouseDisp = mDir * mLens * 0.032 * vec2(1.0 / max(aspect, 0.5), 1.0);
  float mouseGlow = exp(-mDist * mDist * 6.8) * uMouseStrength;

  // Dual overlapping click ripples
  vec3 rip0 = evalRipple(uv, uRipple0, aspect);
  vec3 rip1 = evalRipple(uv, uRipple1, aspect);
  vec2 rippleDisp = (rip0.xy + rip1.xy) * mix(1.0, 0.35, uReducedMotion);
  float rippleGlint = (rip0.z + rip1.z) * mix(1.0, 0.45, uReducedMotion);

  refractedUV += mouseDisp + rippleDisp;

  // Cauchy R/G/B prismatic chromatic dispersion along curved flute walls
  float dispScale = (0.0050 + 0.0145 * abs(nx) + 0.011 * rippleGlint) * (10.0 / fluteCount);
  vec2 dispVec = vec2(dispScale, dispScale * 0.30 * nx);

  vec3 colR = samplePearlescentLiquid(refractedUV + dispVec, t, uSlideProgress);
  vec3 colG = samplePearlescentLiquid(refractedUV, t, uSlideProgress);
  vec3 colB = samplePearlescentLiquid(refractedUV - dispVec, t, uSlideProgress);
  vec3 col = vec3(colR.r, colG.g, colB.b);

  float waveLuma = min(dot(col, vec3(0.299, 0.587, 0.114)), 1.35);

  // Internal cylindrical rib shading & crisp dark architectural vertical seams
  float ribShade = 0.87 + 0.20 * smoothstep(-0.85, 0.65, localX);
  col *= ribShade;

  float seamDark = 1.0 - 0.78 * smoothstep(0.945, 1.0, abs(localX));
  col *= seamDark;

  // Delicate luminous glass bevel highlight catching adjacent pearlescent liquid
  float lb = (localX + 0.915) / 0.055;
  float rb = (localX - 0.925) / 0.042;
  float leftBevel = exp(-(lb * lb));
  float rightBevel = exp(-(rb * rb));
  vec3 bevelColor = mix(vec3(0.90, 0.92, 1.00), pearlescentSpectrum(uv.x * 0.6 + uSlideNorm * 0.4), 0.35);
  col += bevelColor * (leftBevel * 0.19 + rightBevel * 0.12) * (0.035 + 0.50 * waveLuma + mouseGlow * 0.26);

  // Cylindrical Fresnel grazing highlight & ripple glint
  float fresnel = pow(max(1.0 - nz, 0.0001), 3.1);
  col += bevelColor * fresnel * (0.02 + 0.14 * waveLuma + mouseGlow * 0.12);
  col += vec3(0.95, 0.93, 1.00) * rippleGlint * (0.24 + 0.76 * fresnel + leftBevel * 0.35);

  // ACES filmic tone-mapping + 8-bit de-banding dither
  col = max(acesFilmic(col * lumaScale), obsidianBg);
  col += (ign(gl_FragCoord.xy) - 0.5) / 255.0;

  OUT_COLOR = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

const FRAGMENT_SHADER_GL2 = `#version 300 es
precision highp float;
out vec4 fragColor;
#define OUT_COLOR fragColor
${FRAGMENT_BODY}
`;

const FRAGMENT_SHADER_GL1 = `
precision highp float;
#define OUT_COLOR gl_FragColor
${FRAGMENT_BODY}
`;

interface ActiveRipple {
  x: number;
  y: number;
  age: number;
  active: boolean;
}

interface FlutedProgramState {
  gl: WebGLRenderingContext | WebGL2RenderingContext;
  program: WebGLProgram;
  buffer: WebGLBuffer;
  uniforms: {
    resolution: WebGLUniformLocation | null;
    time: WebGLUniformLocation | null;
    slideProgress: WebGLUniformLocation | null;
    slideNorm: WebGLUniformLocation | null;
    fluteCount: WebGLUniformLocation | null;
    mouse: WebGLUniformLocation | null;
    mouseStrength: WebGLUniformLocation | null;
    ripple0: WebGLUniformLocation | null;
    ripple1: WebGLUniformLocation | null;
    reducedMotion: WebGLUniformLocation | null;
  };
}

function getResponsiveFluteCount(cssWidth: number): number {
  if (cssWidth >= 1150) return 11;
  if (cssWidth >= 820) return 9;
  if (cssWidth >= 560) return 7;
  return 5;
}

function compileShader(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function initFlutedGL(canvas: HTMLCanvasElement): FlutedProgramState | null {
  const contextOptions: WebGLContextAttributes = {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
    powerPreference: 'high-performance',
  };

  let isWebGL2 = true;
  let gl: WebGLRenderingContext | WebGL2RenderingContext | null = canvas.getContext(
    'webgl2',
    contextOptions,
  );
  if (!gl) {
    isWebGL2 = false;
    gl = canvas.getContext('webgl', contextOptions);
  }
  if (!gl) return null;

  const vert = compileShader(
    gl,
    gl.VERTEX_SHADER,
    isWebGL2 ? VERTEX_SHADER_GL2 : VERTEX_SHADER_GL1,
  );
  const frag = compileShader(
    gl,
    gl.FRAGMENT_SHADER,
    isWebGL2 ? FRAGMENT_SHADER_GL2 : FRAGMENT_SHADER_GL1,
  );
  if (!vert || !frag) {
    if (vert) gl.deleteShader(vert);
    if (frag) gl.deleteShader(frag);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vert);
    gl.deleteShader(frag);
    return null;
  }

  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  gl.deleteShader(vert);
  gl.deleteShader(frag);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  const buffer = gl.createBuffer();
  if (!buffer) {
    gl.deleteProgram(program);
    return null;
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );

  const posLoc = gl.getAttribLocation(program, 'aPosition');
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  return {
    gl,
    program,
    buffer,
    uniforms: {
      resolution: gl.getUniformLocation(program, 'uResolution'),
      time: gl.getUniformLocation(program, 'uTime'),
      slideProgress: gl.getUniformLocation(program, 'uSlideProgress'),
      slideNorm: gl.getUniformLocation(program, 'uSlideNorm'),
      fluteCount: gl.getUniformLocation(program, 'uFluteCount'),
      mouse: gl.getUniformLocation(program, 'uMouse'),
      mouseStrength: gl.getUniformLocation(program, 'uMouseStrength'),
      ripple0: gl.getUniformLocation(program, 'uRipple0'),
      ripple1: gl.getUniformLocation(program, 'uRipple1'),
      reducedMotion: gl.getUniformLocation(program, 'uReducedMotion'),
    },
  };
}

export function FlutedGlassCanvas({
  slideIndex,
  totalSlides,
  ripple,
}: FlutedGlassCanvasProps): React.ReactElement {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  const reducedMotionRef = useRef<boolean>(reducedMotion);

  const maxSlide = Math.max(1, totalSlides - 1);
  const clampedTarget = Math.min(Math.max(slideIndex, 0), maxSlide);
  const slideSpring = useSpringRef(clampedTarget, SLIDE_SPRING_CONFIG);
  const maxSlideRef = useRef<number>(maxSlide);

  const ripplesRef = useRef<[ActiveRipple, ActiveRipple]>([
    { x: 0.5, y: 0.5, age: 0, active: false },
    { x: 0.5, y: 0.5, age: 0, active: false },
  ]);
  const lastRippleIdRef = useRef<number | null>(null);

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);

  useEffect(() => {
    maxSlideRef.current = maxSlide;
  }, [maxSlide]);

  // Queue incoming click ripples (converts top-down normalized Y to WebGL bottom-up UV)
  useEffect(() => {
    if (!ripple || ripple.id === lastRippleIdRef.current) return;
    lastRippleIdRef.current = ripple.id;

    const clampedX = Math.min(Math.max(ripple.x, 0), 1);
    const clampedY = 1 - Math.min(Math.max(ripple.y, 0), 1);

    const [slot0] = ripplesRef.current;
    ripplesRef.current[1] = { ...slot0 };
    ripplesRef.current[0] = {
      x: clampedX,
      y: clampedY,
      age: 0,
      active: true,
    };
  }, [ripple]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let state = initFlutedGL(canvas);
    if (!state) {
      container.style.background =
        'linear-gradient(180deg, rgba(5,5,8,0) 0%, rgba(5,5,8,0.82) 32%, rgba(22,64,168,0.52) 72%, rgba(16,38,108,0.72) 100%)';
    } else {
      container.style.background = 'transparent';
    }
    let rafId = 0;
    let lastTimestamp = performance.now();
    let elapsedSeconds = 0;
    let contextLost = false;
    let fluteCount = 10;

    const mouseXSpring = createSpring(0.5);
    const mouseYSpring = createSpring(0.45);
    const mouseStrengthSpring = createSpring(0);

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      const width = Math.max(1, Math.round(rect.width * dpr));
      const height = Math.max(1, Math.round(rect.height * dpr));
      fluteCount = getResponsiveFluteCount(rect.width);

      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      if (state && !contextLost) {
        state.gl.viewport(0, 0, width, height);
      }
    };

    resize();

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    const handlePointerMove = (event: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const relX = (event.clientX - rect.left) / rect.width;
      const relYTopDown = (event.clientY - rect.top) / rect.height;

      mouseXSpring.target = Math.min(Math.max(relX, 0), 1);
      // Allow subtle upper-window tracking while clamping inside optical strip
      mouseYSpring.target = Math.min(Math.max(1 - relYTopDown, 0), 1);

      const withinHoriz = relX >= -0.05 && relX <= 1.05;
      const withinVert = relYTopDown >= -0.85 && relYTopDown <= 1.08;
      if (withinHoriz && withinVert) {
        const proximity = relYTopDown < 0 ? Math.max(0.25, 1 + relYTopDown * 0.9) : 1.0;
        mouseStrengthSpring.target = proximity;
      } else {
        mouseStrengthSpring.target = 0;
      }
    };

    const handlePointerLeave = () => {
      mouseStrengthSpring.target = 0;
    };

    const handleCanvasPointerDown = (event: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const x = Math.min(Math.max((event.clientX - rect.left) / rect.width, 0), 1);
      const y = 1 - Math.min(Math.max((event.clientY - rect.top) / rect.height, 0), 1);
      const [slot0] = ripplesRef.current;
      ripplesRef.current[1] = { ...slot0 };
      ripplesRef.current[0] = { x, y, age: 0, active: true };
    };

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
    };

    const handleContextRestored = () => {
      contextLost = false;
      state = initFlutedGL(canvas);
      resize();
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('pointerleave', handlePointerLeave);
    canvas.addEventListener('pointerdown', handleCanvasPointerDown, { passive: true });
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    const render = (now: number) => {
      rafId = requestAnimationFrame(render);
      if (document.hidden || contextLost || !state) {
        lastTimestamp = now;
        return;
      }

      const rawDt = (now - lastTimestamp) / 1000;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);
      lastTimestamp = now;
      elapsedSeconds += dt;

      const progress = slideSpring.step(dt);
      const mx = stepSpring(mouseXSpring, dt, MOUSE_SPRING_CONFIG);
      const my = stepSpring(mouseYSpring, dt, MOUSE_SPRING_CONFIG);
      const mStrength = stepSpring(mouseStrengthSpring, dt, MOUSE_SPRING_CONFIG);

      // Advance active click ripples
      const ripples = ripplesRef.current;
      for (let i = 0; i < 2; i += 1) {
        const rip = ripples[i];
        if (rip.active) {
          rip.age += dt;
          if (rip.age >= RIPPLE_MAX_AGE) {
            rip.active = false;
          }
        }
      }

      const { gl, program, uniforms } = state;
      gl.useProgram(program);
      gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
      gl.uniform1f(uniforms.time, elapsedSeconds);
      gl.uniform1f(uniforms.slideProgress, progress);
      gl.uniform1f(uniforms.slideNorm, progress / maxSlideRef.current);
      gl.uniform1f(uniforms.fluteCount, fluteCount);
      gl.uniform2f(uniforms.mouse, mx, my);
      gl.uniform1f(uniforms.mouseStrength, mStrength);
      gl.uniform4f(
        uniforms.ripple0,
        ripples[0].x,
        ripples[0].y,
        ripples[0].age,
        ripples[0].active ? 1.0 : 0.0,
      );
      gl.uniform4f(
        uniforms.ripple1,
        ripples[1].x,
        ripples[1].y,
        ripples[1].age,
        ripples[1].active ? 1.0 : 0.0,
      );
      gl.uniform1f(uniforms.reducedMotion, reducedMotionRef.current ? 1.0 : 0.0);

      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('pointerleave', handlePointerLeave);
      canvas.removeEventListener('pointerdown', handleCanvasPointerDown);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      if (state) {
        state.gl.deleteBuffer(state.buffer);
        state.gl.deleteProgram(state.program);
      }
    };
  }, [slideSpring]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="relative h-full w-full overflow-hidden select-none"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}

// The QR code that turns into a menu: 629 small tiles, drawn with bare WebGL2.
//
// The code has 25 x 25 modules and the phone's screen is cut into 17 x 37
// pieces, which is 625 against 629 — close enough that every module can fly off
// and land as one piece of the menu, with four spares hidden under the middle.
//
// No 3D library: one instanced quad and two short shaders do the whole job, and
// a library would weigh more than every picture on the page.

import { type QrRows, isGreenModule } from "./art";

const COLS = 17;
const ROWS = 37;
const SCREEN_W = 393;
const SCREEN_H = 852;

const VERTEX = `#version 300 es
precision highp float;
in vec2 corner; in vec2 module; in vec2 piece; in vec4 seed;
uniform vec2 uView, uTilt; uniform vec3 uCode, uMouse, uTap; uniform vec4 uScreen; uniform float uT, uShadow;
out vec2 vUv, vCorner; out float vFace, vInk, vLight, vShade;
const vec2 GRID = vec2(${COLS}., ${ROWS}.); const float PI = 3.14159265;
vec3 tilt(vec3 v, vec2 t) {
  float cb = cos(t.y), sb = sin(t.y), ca = cos(t.x), sa = sin(t.x);
  v = vec3(v.x * cb + v.z * sb, v.y, -v.x * sb + v.z * cb);
  return vec3(v.x, v.y * ca - v.z * sa, v.y * sa + v.z * ca);
}
void main() {
  float r = seed.y, r2 = fract(r * 7.31);
  // The queue: from the far corner, or outwards from where the code was tapped.
  float turn = mix(seed.z, min(.66 * length(module - uTap.xy) / 24. + .34 * r2, 1.), uTap.z);
  float t = clamp((uT - turn * .5) / .5, 0., 1.);
  t = t * t * t * (t * (t * 6. - 15.) + 10.);
  float bow = sin(PI * t);
  // From: a module of the code, pushed up a little where the mouse is.
  vec3 q = vec3(module * uCode.z, 0.);
  float d = length(q.xy + uCode.xy - uMouse.xy);
  q.z = uMouse.z * exp(-d * d / (2. * 74. * 74.)) * 34.;
  vec3 from = vec3(uCode.xy, 0.) + tilt(q, uTilt);
  // To: a piece of the phone's screen.
  vec2 cell = uScreen.zw / GRID;
  vec3 to = vec3(uScreen.xy + (piece + .5) * cell, 0.);
  vec3 p = mix(from, to, t);
  p.z += bow * (90. + 330. * r);
  p.x += bow * (r2 - .5) * uView.y * .34;
  p.y += bow * (fract(r * 3.7) - .62) * uView.y * .3;
  // On the way it flips over one of four axes, so the menu is its other side.
  float angle = PI * t * (r > .72 ? 3. : 1.);
  int k = int(r * 3.999);
  vec2 axis = k == 0 ? vec2(1, 0) : k == 1 ? vec2(0, 1) : k == 2 ? vec2(.70710678) : vec2(.70710678, -.70710678);
  vec2 size = mix(vec2(uCode.z), cell, t) * mix(1., .9, bow) + mix(.35, .8, t);
  if (seed.w > .5) size *= smoothstep(.5, 1., t);
  vec2 c = corner * size;
  vec2 along = dot(c, axis) * axis, across = c - along;
  vec3 l = vec3(along + across * cos(angle), (axis.x * c.y - axis.y * c.x) * sin(angle));
  l = tilt(l, uTilt * (1. - t));
  vec2 centre = mix(uCode.xy, uScreen.xy + uScreen.zw * .5, smoothstep(0., 1., uT));
  vec3 o = p + l;
  vShade = 0.;
  if (uShadow > .5) {
    float z = max(p.z, 0.);
    o = vec3(p.xy + vec2(z * .10, z * .34) + corner * (size * 1.5 + z * .16), -2.);
    vShade = smoothstep(2., 46., z) * (.2 - .12 * smoothstep(80., 420., z));
  }
  float f = 1400. / (1400. - o.z);
  vec2 s = centre + (o.xy - centre) * f;
  gl_Position = vec4(s.x / uView.x * 2. - 1., 1. - s.y / uView.y * 2., -o.z / 2000., 1.);
  vFace = cos(angle);
  vLight = .66 + .34 * abs(vFace) + .05 * sin(angle);
  vInk = seed.x;
  vCorner = corner * 2.;
  vUv = (piece + .5 + 2. * dot(corner, axis) * axis - corner) / GRID;
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv, vCorner; in float vFace, vInk, vLight, vShade;
uniform sampler2D uMenu; uniform float uShadow; out vec4 color;
void main() {
  if (uShadow > .5) {
    vec2 q = abs(vCorner);
    float a = vShade * smoothstep(1., .25, max(q.x, q.y)) * smoothstep(1.35, .6, length(q));
    color = vec4(vec3(.05, .13, .1) * a, a);
    return;
  }
  vec3 c; float a = 1.;
  if (vFace > 0.) {
    c = vInk > 1.5 ? vec3(.055, .42, .29) : vInk > .5 ? vec3(.082, .075, .055) : vec3(1.);
  } else {
    c = texture(uMenu, vUv).rgb;
    // The screen's round corners.
    vec2 z = vec2(${SCREEN_W}., ${SCREEN_H}.), p = abs(vUv * z - z * .5) - (z * .5 - 55.);
    float s = length(max(p, 0.)) + min(max(p.x, p.y), 0.) - 55.;
    a = 1. - smoothstep(-.8, .8, s);
    if (a < .01) discard;
  }
  color = vec4(c * clamp(vLight, 0., 1.) * a, a);
}`;

const ATTRIBUTES = ["corner", "module", "piece", "seed"] as const;
const UNIFORMS = ["uView", "uTilt", "uCode", "uMouse", "uTap", "uScreen", "uT", "uShadow"] as const;

export type TileFrame = {
  width: number;
  height: number;
  tilt: [number, number];
  /** Centre of the code and the side of one module. */
  code: [number, number, number];
  /** Pointer position and how strongly it lifts the tiles. */
  mouse: [number, number, number];
  /** Where the code was tapped, in modules from its centre, and 1 once it was. */
  tap: [number, number, number];
  /** Left, top, width, height of the phone's screen. */
  screen: [number, number, number, number];
  /** 0 is the code, 1 is the menu. */
  t: number;
};

export type Tiles = { draw(frame: TileFrame): void; clear(): void };

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("WebGL shader unavailable");

  gl.shaderSource(shader, source);
  gl.compileShader(shader);

  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader) ?? "WebGL shader failed");
  }

  return shader;
}

/** A repeatable 0..1 value, so the tiles fly the same way every time. */
const noise = (i: number) => {
  const x = Math.sin(i * 127.1 + 3.3) * 43758.5453;
  return x - Math.floor(x);
};

export function createTiles(gl: WebGL2RenderingContext, rows: QrRows, menu: TexImageSource): Tiles {
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
  ATTRIBUTES.forEach((name, i) => gl.bindAttribLocation(program, i, name));
  gl.linkProgram(program);
  gl.useProgram(program);

  const at = Object.fromEntries(
    UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]),
  ) as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;

  const size = rows.length;
  const half = (size - 1) / 2;
  const count = COLS * ROWS;
  const data: number[] = [];

  for (let i = 0; i < count; i += 1) {
    const x = i % size;
    const y = Math.floor(i / size);
    const spare = i >= size * size;
    const ink = spare || rows[y][x] !== "1" ? 0 : isGreenModule(x, y) ? 2 : 1;
    // The far corner leaves first, with a little disorder in the queue.
    const distance = spare ? 1 : Math.hypot(x - size + 1, y) / 34.7;
    const delay = Math.min(1, 0.62 * distance + 0.38 * noise(i + 99));

    data.push(spare ? 0 : x - half, spare ? half : y - half, i % COLS, Math.floor(i / COLS));
    data.push(ink, noise(i), delay, spare ? 1 : 0);
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  [
    [1, 2, 0],
    [2, 2, 8],
    [3, 4, 16],
  ].forEach(([slot, length, offset]) => {
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, length, gl.FLOAT, false, 32, offset);
    gl.vertexAttribDivisor(slot, 1);
  });

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, menu);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthFunc(gl.LEQUAL);
  gl.clearColor(0, 0, 0, 0);

  const clear = () => {
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  };

  return {
    clear,
    draw(frame) {
      clear();
      gl.uniform2f(at.uView, frame.width, frame.height);
      gl.uniform2f(at.uTilt, ...frame.tilt);
      gl.uniform3f(at.uCode, ...frame.code);
      gl.uniform3f(at.uMouse, ...frame.mouse);
      gl.uniform3f(at.uTap, ...frame.tap);
      gl.uniform4f(at.uScreen, ...frame.screen);
      gl.uniform1f(at.uT, frame.t);

      // Shadows first and flat, then the tiles themselves with depth.
      gl.disable(gl.DEPTH_TEST);
      gl.uniform1f(at.uShadow, 1);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      gl.enable(gl.DEPTH_TEST);
      gl.uniform1f(at.uShadow, 0);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    },
  };
}

const load = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${src}`));
    image.src = src;
  });

/** The light menu's first screen as one picture, for the tiles to assemble. */
export async function paintMenu(statusIcons: SVGElement | null): Promise<HTMLCanvasElement> {
  const [body, total] = await Promise.all([load("/landing/menu-light.webp"), load("/landing/menu-cart-0.webp")]);
  const canvas = document.createElement("canvas");
  canvas.width = SCREEN_W * 2;
  canvas.height = SCREEN_H * 2;

  const c = canvas.getContext("2d");
  if (!c) throw new Error("2D canvas unavailable");

  c.fillStyle = "#faf8f3";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.drawImage(body, 0, 100);
  c.drawImage(total, 0, 1550);

  if (statusIcons) {
    const icons = await load(
      `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(statusIcons))}`,
    );
    c.drawImage(icons, (SCREEN_W - 32 - 66) * 2, 36, 132, 28);
  }

  c.fillStyle = "#26231d";
  c.font = '700 32px "Helvetica Neue", Arial, sans-serif';
  c.fillText("9:41", 88, 60);
  c.fillStyle = "#000";
  c.beginPath();
  if (typeof c.roundRect === "function") c.roundRect(282, 22, 222, 64, 40);
  else c.rect(282, 22, 222, 64);
  c.fill();

  return canvas;
}

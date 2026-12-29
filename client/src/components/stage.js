// Makes the still pictures move. Each picture is laid on a stretchy grid; every
// frame bends the grid and draws it. One hidden WebGL canvas draws them all, and
// each result is copied to that creature's own canvas on the page.
import { moveFor } from './moves';

const GRID = 14;
const PAD = 0.25; // room around the picture to move into, as a share of its size
const LARGEST = 640;
const { sin, cos, abs, max, min, PI } = Math;
const smooth = (v) => { const t = max(0, min(1, v)); return t * t * (3 - 2 * t); };

// Each takes a point (x from the middle, y up from the feet, both in picture
// heights), the time and how lively it is, and moves the point.
const turn = (p, angle, y0 = 0) => {
  const [x, y] = [p.x, p.y - y0];
  p.x = x * cos(angle) - y * sin(angle);
  p.y = x * sin(angle) + y * cos(angle) + y0;
};
const BODIES = {
  fly(p, t, k) { p.y += 0.05 - 0.035 * k * sin(t * 5.5 - 0.6); turn(p, 0.04 * sin(t * 1.3), 0.5); },
  hover(p, t, k) { p.y += 0.05 + 0.035 * k * sin(t * 2.1); turn(p, 0.05 * k * sin(t * 1.4), 0.5); },
  bounce(p, t, k) {
    const up = abs(sin(t * 2.7));
    const squash = 0.08 * k * (1 - up) ** 3;
    p.x *= 1 + squash;
    p.y = p.y * (1 - squash) + 0.055 * k * up;
    turn(p, 0.035 * sin(t * 2.7));
  },
  stomp(p, t, k) {
    const step = sin(t * 3.2);
    const foot = smooth(1 - p.y / 0.4) * smooth(abs(p.x) / 0.15);
    p.y += 0.055 * k * max(0, step * Math.sign(p.x)) * foot;
    turn(p, 0.055 * k * step);
  },
  slither(p, t, k) { p.x += 0.045 * k * smooth(p.y * 1.4) * sin(p.y * 5 - t * 2.8); p.y *= 1 + 0.025 * sin(t * 2.8); },
  crawl(p, t, k) {
    const pull = sin(t * 3.4);
    p.y *= 1 + 0.06 * k * pull;
    p.x += 0.04 * k * sin(t * 3.4 - p.y * 3.5) * smooth(p.y * 1.5);
  },
  sway(p, t, k) { p.x += 0.085 * k * p.y ** 1.5 * sin(t * 2.2); p.y *= 1 + 0.02 * sin(t * 4.4); },
  rock(p, t, k) { turn(p, 0.13 * k * sin(t * 9) * max(0, sin(t * 1.1)) ** 2); },
  breathe(p, t, k) {
    const breath = sin(t * 1.9);
    p.x *= 1 + 0.035 * k * breath * sin(PI * max(0, min(1, p.y)));
    p.y *= 1 + 0.025 * k * breath;
  },
  ooze(p, t, k) { p.x += 0.045 * k * p.y * sin(p.y * 6 + t * 2.6); const s = 0.07 * k * sin(t * 2.6); p.y *= 1 + s; p.x *= 1 - s * 0.6; },
  smoke(p, t, k) {
    const [x, y] = [p.x, p.y - 0.5];
    const edge = smooth((Math.hypot(x, y) - 0.27) / 0.25);
    const wave = 1 + 0.12 * k * edge * sin(Math.atan2(y, x) * 5 + t * 3);
    p.x = x * wave;
    p.y = y * wave + 0.54 + 0.03 * k * sin(t * 2);
  },
  swim(p, t, k) { turn(p, 0.05 * k * sin(t * 1.9)); p.y += 0.02 + 0.02 * k * sin(t * 1.9 + 1); }
};
const IN_AIR = ['fly', 'hover', 'smoke'];

// Where every grid point sits, and how strongly each limb pulls it.
function buildRig(image, art) {
  const wide = art.width / art.height;
  const { body, parts } = moveFor(image);
  const points = [];
  for (let row = 0; row <= GRID; row += 1) {
    for (let col = 0; col <= GRID; col += 1) points.push({ x: (col / GRID - 0.5) * wide, y: 1 - row / GRID });
  }
  const limbs = parts.map(([jx, jy, tx, ty, degrees, speed = 1], i) => {
    const joint = { x: (jx - 0.5) * wide, y: 1 - jy };
    const reach = { x: (tx - jx) * wide, y: jy - ty };
    const length = Math.hypot(reach.x, reach.y);
    const pull = points.map(({ x, y }) => {
      const [dx, dy] = [x - joint.x, y - joint.y];
      const along = (dx * reach.x + dy * reach.y) / length ** 2;
      const aside = abs(dx * reach.y - dy * reach.x) / length ** 2;
      return smooth(along) * smooth(1.6 - aside * 1.7);
    });
    // Wings beat together; other limbs take turns. Left and right mirror each other.
    const side = reach.x < 0 ? -1 : 1;
    return { joint, pull, angle: side * (degrees * PI) / 180, speed, late: body === 'fly' ? 0 : i * 1.7 };
  });
  const beat = { fly: 5.5, bounce: 5.4, stomp: 3.2, crawl: 3.4 }[body] || 2.6;
  return { wide, body, points, limbs, beat };
}

let gl = null;
let program = null;
let textures = new Map();
let unavailable = false;
const vertices = new Float32Array((GRID + 1) ** 2 * 4);

function start() {
  const shader = (type, source) => {
    const made = gl.createShader(type);
    gl.shaderSource(made, source);
    gl.compileShader(made);
    gl.attachShader(program, made);
  };
  program = gl.createProgram();
  shader(gl.VERTEX_SHADER, 'attribute vec4 a; varying vec2 v; void main() { v = a.zw; gl_Position = vec4(a.xy, 0., 1.); }');
  shader(gl.FRAGMENT_SHADER, 'precision mediump float; varying vec2 v; uniform sampler2D s; void main() { gl_FragColor = texture2D(s, v); }');
  gl.linkProgram(program);
  gl.useProgram(program);
  const triangles = [];
  for (let row = 0; row < GRID; row += 1) {
    for (let col = 0; col < GRID; col += 1) {
      const p = row * (GRID + 1) + col;
      triangles.push(p, p + 1, p + GRID + 1, p + 1, p + GRID + 2, p + GRID + 1);
    }
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(triangles), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  const place = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(place);
  gl.vertexAttribPointer(place, 4, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.enable(gl.SCISSOR_TEST);
  textures = new Map();
}

// False where the browser can't do this, or the person prefers less motion.
export function canMove() {
  if (unavailable || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
  if (gl) return true;
  const canvas = document.createElement('canvas');
  canvas.width = LARGEST;
  canvas.height = LARGEST;
  gl = canvas.getContext?.('webgl2', { premultipliedAlpha: true, antialias: true }) || null;
  if (!gl) { unavailable = true; return false; }
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', start);
  start();
  return true;
}

function textureFor(image, art) {
  if (!textures.has(image)) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    textures.set(image, texture);
  }
  return textures.get(image);
}

// Every couple of seconds a creature leaps.
function leapOf(actor, now) {
  if (now > actor.nextLeap) {
    actor.leapStart = now;
    actor.nextLeap = now + 1.6 + Math.random() * 1.4;
  }
  const part = (now - actor.leapStart) / 0.75;
  return part < 1 ? sin(part * PI) : 0;
}

function drawActor(actor, now) {
  const { canvas, rig, art, image } = actor;
  const { width, height } = canvas;
  actor.time += min(0.1, now - actor.last) * 1.25;
  actor.last = now;
  const t = actor.time;
  const leap = leapOf(actor, now);
  const k = 1.25 + leap * 0.5;
  const move = BODIES[rig.body];
  const high = height / (1 + PAD * 2); // the picture's height in pixels
  let top = 0;
  rig.points.forEach((from, i) => {
    const p = { x: from.x, y: from.y };
    rig.limbs.forEach((limb) => {
      const pull = limb.pull[i];
      if (pull === 0) return;
      const angle = limb.angle * pull * k * sin(t * rig.beat * limb.speed - limb.late - pull * 0.7);
      const [dx, dy] = [p.x - limb.joint.x, p.y - limb.joint.y];
      p.x = limb.joint.x + dx * cos(angle) - dy * sin(angle);
      p.y = limb.joint.y + dx * sin(angle) + dy * cos(angle);
    });
    move(p, t, k);
    p.y += leap * 0.1;
    vertices[i * 4] = (p.x * high * 2) / width;
    top = max(top, p.y);
    vertices[i * 4 + 1] = p.y;
    vertices[i * 4 + 2] = from.x / rig.wide + 0.5;
    vertices[i * 4 + 3] = 1 - from.y;
  });
  // Raised wings on top of a leap could leave the canvas, so leap a little lower.
  const lower = max(0, top - (1 + PAD - 0.02));
  for (let i = 1; i < vertices.length; i += 4) vertices[i] = ((vertices[i] - lower + PAD) * high * 2) / height - 1;
  gl.bindTexture(gl.TEXTURE_2D, textureFor(image, art));
  gl.viewport(0, 0, width, height);
  gl.scissor(0, 0, width, height);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW);
  gl.drawElements(gl.TRIANGLES, GRID * GRID * 6, gl.UNSIGNED_SHORT, 0);

  const page = actor.context;
  page.clearRect(0, 0, width, height);
  const size = (IN_AIR.includes(rig.body) ? 0.24 : 0.34) * (1 - leap * 0.3) * high * min(1.3, rig.wide);
  page.fillStyle = 'rgba(43, 47, 85, .2)';
  page.beginPath();
  page.ellipse(width / 2, height - high * PAD * 0.85, size, high * 0.045, 0, 0, PI * 2);
  page.fill();
  page.drawImage(gl.canvas, 0, LARGEST - height, width, height, 0, 0, width, height);
}

const actors = new Map(); // canvas -> what it is showing
let frame = 0;
let lastDraw = 0;
let cost = 0;

function tick(time) {
  frame = 0;
  const showing = [...actors.values()].filter((actor) => actor.canvas.width > 1);
  const wait = cost > 6 ? 30 : 0; // draw less often on a slow device
  if (time - lastDraw >= wait && !gl.isContextLost()) {
    lastDraw = time;
    const began = performance.now();
    showing.forEach((actor) => drawActor(actor, time / 1000));
    cost = cost * 0.9 + (performance.now() - began) * 0.1;
  }
  if (showing.length > 0) frame = requestAnimationFrame(tick);
}
const wake = () => { if (!frame && actors.size > 0) frame = requestAnimationFrame(tick); };

// Matches the canvas to its size on screen, so it is sharp without extra work.
function fit(actor) {
  const { canvas, art } = actor;
  const [wide, high] = [art.width + art.height * PAD * 2, art.height * (1 + PAD * 2)];
  const scale = min((canvas.clientWidth / wide), (canvas.clientHeight / high)) * min(2, window.devicePixelRatio || 1) * 1.45; // shown a little enlarged
  const shrink = min(scale, LARGEST / wide, LARGEST / high);
  const [width, height] = [Math.round(wide * shrink), Math.round(high * shrink)];
  if (width > 1 && (canvas.width !== width || canvas.height !== height)) {
    canvas.width = width;
    canvas.height = height;
  }
}

const sizes = window.ResizeObserver && new ResizeObserver((entries) => {
  entries.forEach(({ target }) => { if (actors.has(target)) fit(actors.get(target)); });
  wake();
});

// Starts moving a picture on this canvas. Returns a function that stops it.
export function perform(canvas, image, art, leapAfter) {
  const now = performance.now() / 1000;
  const actor = {
    canvas, image, art, rig: buildRig(image, art), context: canvas.getContext('2d'),
    time: Math.random() * 20, last: now, leapStart: -9, nextLeap: now + leapAfter
  };
  actors.set(canvas, actor);
  fit(actor);
  sizes?.observe(canvas);
  wake();
  return () => {
    actors.delete(canvas);
    sizes?.unobserve(canvas);
  };
}

// 3D view (three.js). Models and textures are generated in code.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
export const CHARS = ['warlock', 'orc', 'knight', 'necromancer', 'ranger', 'demon'];
export const TEAM = ['#4a8fe0', '#d9483b', '#58b453'];
// hit radius of every character; the circle under them is drawn at this size
export const HIT = 60;
const TILE = 96, HOLE = 420;
export function shapeK(shape, a) {
  if (shape === 'square') return .9 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
  if (shape === 'hexagon') return .91 / Math.cos(((a % 1.0472) + 1.0472) % 1.0472 - .5236);
  if (shape === 'octagon') return .95 / Math.cos((((a + .3927) % .7854) + .7854) % .7854 - .3927);
  if (shape === 'star') return .7 + 1.2 * Math.abs((((a + 1.5708) / 1.2566) % 1 + 1) % 1 - .5);
  return shape === 'ring' ? 1.1 : 1;
}
const solid = (x, y, R, shape) => { const r = Math.hypot(x, y); return r <= R * shapeK(shape, Math.atan2(y, x)) && !(shape === 'ring' && r < HOLE); };
// lava follows the exact outline that is drawn
export const outside = (x, y, R, shape) => !solid(x, y, R, shape);

// tileable noise textures
const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
function noise(u, v, f) {
  const x = u * f, y = v * f, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b);
  const h = (p, q) => hash(p % f, q % f);
  return (h(i, j) * (1 - s) + h(i + 1, j) * s) * (1 - t) + (h(i, j + 1) * (1 - s) + h(i + 1, j + 1) * s) * t;
}
const fbm = (u, v) => noise(u, v, 4) * .5 + noise(u, v, 8) * .27 + noise(u, v, 16) * .15 + noise(u, v, 64) * .08;
const mix = (a, b, t) => a.map((c, i) => c + (b[i] - c) * Math.max(0, Math.min(1, t)));
// distance to the nearest two random points: gives irregular stones that tile
function cells(u, v, f) {
  const x = u * f, y = v * f, i = Math.floor(x), j = Math.floor(y);
  let a = 9, b = 9, id = 0;
  for (let p = i - 1; p <= i + 1; p++) for (let q = j - 1; q <= j + 1; q++) {
    const h = (p + f) % f, k = (q + f) % f, d = Math.hypot(p + hash(h, k) - x, q + hash(k + 7, h + 3) - y);
    if (d < a) { b = a; a = d; id = hash(h + 1, k + 9); } else if (d < b) b = d;
  }
  return [b - a, id];
}
const PAINT = {
  stone: (u, v, n, g) => { const [e, id] = cells(u + n * .05, v + n * .05, 7); return mix([30, 27, 25], mix(mix([78, 72, 66], [128, 118, 106], id), [52, 48, 44], (.55 - n) * 2.2 + g - .5), e * 9); },
  grass: (u, v, n, g) => mix(mix([30, 46, 18], [94, 116, 44], (g - .2) * 1.4 + noise(u, v, 128) - .5), [92, 72, 46], (.44 - n) * 6),
  sand: (u, v, n, g) => mix([136, 108, 70], [196, 168, 116], .5 + .35 * Math.sin((v * 22 + n * 5) * 6.2832) + (g - .5) * 1.5),
  snow: (u, v, n, g) => mix([168, 184, 202], [240, 245, 250], (n - .3) * 2 + (g - .5) * .6),
};
const cache = {};
function texture(name) {
  if (cache[name]) return cache[name];
  const N = 512, c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = c.height = N; const img = x.createImageData(N, N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N;
    img.data.set([...PAINT[name](u, v, fbm(u, v), noise(u, v, 64) * .5 + noise(u, v, 256) * .5), 255], (j * N + i) * 4);
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return cache[name] = t;
}
// ground texture follows world position, so tiles join without a visible grid
function ground(name) {
  return mats['g' + name] ||= Object.assign(new THREE.MeshStandardMaterial({ map: texture(name), bumpMap: texture(name), bumpScale: name === 'stone' ? 6 : 2, roughness: .95 }), {
    onBeforeCompile: sh => sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      vec4 wp = vec4(position, 1.0);
      #ifdef USE_INSTANCING
      wp = instanceMatrix * wp;
      #endif
      vMapUv = vBumpMapUv = wp.xz / 800.0;`),
  });
}

// flowing lava / water / void, computed live so it never repeats
const FLOW = { lava: [[1, .78, .25], [.85, .23, .02], [.13, .05, .04], 1], water: [[.45, .68, .72], [.08, .28, .38], [.03, .13, .21], .15], void: [[.65, .55, .95], [.16, .08, .3], [.02, .01, .05], .25] };
const flow = new THREE.ShaderMaterial({
  uniforms: { t: { value: 0 }, hot: { value: new THREE.Vector3() }, warm: { value: new THREE.Vector3() }, cold: { value: new THREE.Vector3() }, veins: { value: 1 } },
  vertexShader: 'varying vec2 p; void main() { vec4 w = modelMatrix * vec4(position, 1.0); p = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `uniform float t, veins; uniform vec3 hot, warm, cold; varying vec2 p;
    float h(vec2 i) { return fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y); }
    float fbm(vec2 x) { float s = 0.0, a = .5; for (int k = 0; k < 5; k++) { s += a * n(x); x = mat2(1.6, 1.2, -1.2, 1.6) * x; a *= .5; } return s; }
    void main() {
      vec2 u = p / 520.0;
      vec2 q = vec2(fbm(u + t * .045), fbm(u + 5.2 - t * .035));
      float m = fbm(u * 1.4 + q * 2.2), crust = smoothstep(.42, .6, m);
      vec3 c = mix(mix(hot, warm, smoothstep(.22, .42, m)), cold * (.7 + .6 * fbm(u * 7.0)), crust);
      float r = abs(fbm(u * 3.0 + q * 1.5 - t * .02) - .5);
      c += hot * veins * smoothstep(.035, 0.0, r) * crust * (.7 + .3 * sin(t * 2.0 + m * 20.0));
      gl_FragColor = vec4(c, 1.0);
    }`,
});

const gl = new THREE.WebGLRenderer({ antialias: true });
gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.15;
gl.domElement.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:-1';
document.body.prepend(gl.domElement);
const world = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1, 50, 60000);
const sun = new THREE.DirectionalLight(0xfff0dd, 2.6);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -3000, right: 3000, top: 3000, bottom: -3000, near: 100, far: 9000 });
sun.position.set(-1500, 3000, 1200);
const glow = new THREE.PointLight(0xff5a10, 1.2, 0, 0); glow.position.set(0, -200, 0);
world.add(sun, new THREE.HemisphereLight(0xaab8d0, 0x50281c, 1.1), glow);
const sea = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000).rotateX(-Math.PI / 2), flow);
sea.position.y = -18; world.add(sea);

const mats = {};
const mat = (color, o = {}) => mats[color + JSON.stringify(o)] ||= new THREE.MeshStandardMaterial({ color, roughness: .8, flatShading: true, ...o });
const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1), ball: new THREE.IcosahedronGeometry(1, 2), rock: new THREE.DodecahedronGeometry(1, 0),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10), cone: new THREE.ConeGeometry(1, 1, 10), robe: new THREE.CylinderGeometry(.45, 1, 1, 10),
  disc: new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), hoop: new THREE.RingGeometry(.84, 1, 40).rotateX(-Math.PI / 2),
};
function part(group, geo, m, sx, sy, sz, x = 0, y = 0, z = 0, rz = 0, rx = 0) {
  const p = new THREE.Mesh(GEO[geo], m);
  p.scale.set(sx, sy, sz); p.position.set(x, y, z); p.rotation.set(rx, 0, rz); p.castShadow = true; group.add(p); return p;
}
const capsule = {};
const limbGeo = (r, len) => capsule[r + ':' + len] ||= new THREE.CapsuleGeometry(r, len, 4, 10);
function bone(parent, r, len, m, x, y, z = 0) {
  const joint = new THREE.Group(); joint.position.set(x, y, z); parent.add(joint);
  const mesh = new THREE.Mesh(limbGeo(r, len), m); mesh.position.y = -len / 2; mesh.castShadow = true; joint.add(mesh);
  return joint;
}
// about 105 units tall, facing +z, with hips, knees, shoulders and elbows that move
function build(type, color) {
  const g = new THREE.Group(), body = new THREE.Group(), torso = new THREE.Group(); g.add(body); body.add(torso);
  const soft = (hex, o) => mat(hex, { flatShading: false, ...o });
  const c = soft(new THREE.Color(color).multiplyScalar(.42).getHex(), { roughness: .9 });
  const steel = soft(0x8d939c, { metalness: .85, roughness: .32 }), leather = soft(0x3a281c), dark = soft(0x1c1a1a), wood = soft(0x4a3320), ivory = soft(0xcfc6ac);
  const skin = soft({ orc: 0x4f6a30, demon: 0x7c241c, necromancer: 0xbdb5a0 }[type] || 0xa97658, { roughness: .65 });
  const cloth = { knight: steel, orc: leather, demon: skin, ranger: soft(0x2f3d26), warlock: c, necromancer: soft(0x17121f) }[type];
  const robed = type === 'warlock' || type === 'necromancer', w = type === 'orc' || type === 'demon' ? 1.3 : type === 'ranger' ? .9 : 1;
  const add = (...a) => part(torso, ...a);
  const legs = [], arms = [];
  for (const s of [-1, 1]) {
    const hip = bone(body, 6 * w, 19, type === 'knight' ? steel : dark, s * 8 * w, 45);
    const knee = bone(hip, 5 * w, 18, type === 'knight' ? steel : leather, 0, -21);
    part(knee, 'box', dark, 11 * w, 7, 17, 0, -21, 4);
    legs.push([hip, knee]);
    const shoulder = bone(torso, 5 * w, 15, type === 'knight' ? steel : cloth, s * 19 * w, 74);
    const elbow = bone(shoulder, 4.3 * w, 15, type === 'knight' ? steel : skin, 0, -18);
    part(elbow, 'ball', type === 'knight' ? dark : skin, 4.8 * w, 5.5, 4.8 * w, 0, -20, 0);
    shoulder.rotation.z = s * .13;
    arms.push([shoulder, elbow]);
    add('ball', type === 'demon' ? skin : type === 'knight' ? steel : leather, 8.5 * w, 7, 9, s * 18 * w, 75, 0);
  }
  add('cyl', cloth, 12 * w, 16, 9 * w, 0, 52, 0);
  add('robe', cloth, 17 * w, 24, 11 * w, 0, 68, 0, Math.PI);
  add('ball', cloth, 16 * w, 8, 10.5 * w, 0, 76, 0);
  add('cyl', leather, 13 * w, 4, 10 * w, 0, 48, 0); add('box', steel, 5, 4, 2, 0, 48, 10 * w);
  if (robed) add('robe', cloth, 20, 32, 15, 0, 32, 0);
  add('cyl', skin, 4 * w, 7, 4 * w, 0, 82, 0);
  add('ball', skin, 8.5, 10.5, 9, 0, 92, 1);
  add('box', skin, 2.2, 4, 3, 0, 91, 9.5);
  const eye = mat(0xffcc55, { emissive: type === 'necromancer' ? 0x44ff88 : 0xff5511, emissiveIntensity: type === 'demon' || type === 'necromancer' || type === 'orc' ? 2.5 : .2 });
  for (const s of [-1, 1]) add('ball', eye, 1.3, 1.1, 1, s * 3.2, 94, 9);
  let cape = null;
  if (type !== 'knight' || true) {
    cape = new THREE.Group(); cape.position.set(0, 76, -11 * w); torso.add(cape);
    part(cape, 'box', c, 28 * w, 48, 2, 0, -24, -1);
  }
  const hand = arms[1][1], off = arms[0][1];
  if (robed) {
    add('cone', cloth, 13, 24, 13, 0, 105, -3, 0, -.3); add('ball', cloth, 11, 11, 10, 0, 94, -3);
    if (type === 'warlock') add('cone', dark, 6, 16, 4, 0, 81, 6, Math.PI);
    part(hand, 'cyl', wood, 1.8, 96, 1.8, 0, -4, 5);
    part(hand, type === 'warlock' ? 'ball' : 'rock', type === 'warlock' ? mat(0xffaa44, { emissive: 0xff6600, emissiveIntensity: 2 }) : ivory, 6, 6, 6, 0, 47, 5);
  }
  if (type === 'necromancer') for (const y of [58, 64, 70]) add('box', ivory, 20, 2, 3, 0, y, 11);
  if (type === 'knight') {
    add('cyl', steel, 10.5, 15, 10.5, 0, 94, 0); add('ball', steel, 10.5, 7, 10.5, 0, 101, 0); add('box', dark, 14, 2.4, 3, 0, 94, 10); add('box', c, 3, 8, 18, 0, 109, -2);
    add('box', c, 12, 30, 2, 0, 58, 11.5);
    part(hand, 'box', steel, 4, 2.5, 52, 0, -20, 30); part(hand, 'box', wood, 15, 3, 4, 0, -20, 6);
    part(off, 'box', c, 4, 36, 26, -6, -14, 4); part(off, 'ball', steel, 3, 6, 6, -9, -14, 4);
  }
  if (type === 'orc') {
    for (const s of [-1, 1]) { add('cone', ivory, 1.6, 7, 1.6, s * 4, 87, 9); add('cone', skin, 3, 11, 2, s * 10, 95, 0, -s * 1.2); }
    part(hand, 'cyl', wood, 2.5, 56, 2.5, 0, -20, 20, 0, 1.5708); part(hand, 'box', steel, 4, 24, 18, 0, -12, 46);
  }
  if (type === 'ranger') {
    add('cone', cloth, 12, 20, 12, 0, 103, -4, 0, -.5); add('ball', cloth, 10.5, 10.5, 9.5, 0, 94, -3);
    add('cyl', leather, 5, 34, 5, -9, 70, -15, .5);
    for (const t of [-1, 1]) part(off, 'cyl', wood, 1.4, 30, 1.4, -3, -20 + t * 14, 5, 0, -t * .35);
    part(off, 'cyl', ivory, .4, 54, .4, -3, -20, 0);
  }
  if (type === 'demon') for (const s of [-1, 1]) {
    add('cone', dark, 3.5, 20, 3.5, s * 8, 105, -1, -s * .6);
    add('cone', soft(0x2e0d10), 11, 56, 2.5, s * 32, 84, -18, -s * 1.15);
  }
  const ring = part(g, 'hoop', new THREE.MeshBasicMaterial({ color }), 44, 1, 44, 0, 2, 0); ring.castShadow = false;
  const bubble = part(g, 'ball', new THREE.MeshBasicMaterial({ color: 0x88ccff, transparent: true, opacity: .25 }), 48, 66, 48, 0, 52, 0);
  bubble.castShadow = false; g.userData = { body, torso, legs, arms, cape, bubble, ring };
  return g;
}
// walk cycle; amount fades between standing and walking
function animate(u, moved, walking, now) {
  u.amt = (u.amt || 0) + ((walking ? 1 : 0) - (u.amt || 0)) * .15;
  u.step = (u.step || 0) + (walking ? Math.min(moved, 12) * .11 : 0);
  const a = u.amt, idle = Math.sin(now * 2);
  u.legs.forEach(([hip, knee], i) => {
    const t = u.step + i * Math.PI;
    hip.rotation.x = -Math.sin(t) * .75 * a; knee.rotation.x = Math.max(0, Math.cos(t)) * 1.1 * a;
  });
  u.arms.forEach(([shoulder, elbow], i) => {
    shoulder.rotation.x = Math.sin(u.step + i * Math.PI) * .6 * a + idle * .03 * (1 - a);
    elbow.rotation.x = -.25 - .3 * a;
  });
  u.body.position.y = Math.abs(Math.cos(u.step)) * 3.5 * a;
  u.torso.rotation.x = .12 * a; u.torso.rotation.y = Math.sin(u.step) * .12 * a; u.torso.position.y = idle * .5 * (1 - a);
  u.cape.rotation.x = .12 + a * (.45 + Math.sin(now * 11) * .08);
}

// the platform is a stack of 100-wide bands cut to the arena outline; each sinks on its step
let tiles = null, key = '', bands = [];
function outline(R, shape, path) {
  for (let i = 0; i < 720; i++) {
    const a = i / 720 * Math.PI * 2, r = Math.max(R * shapeK(shape, a), shape === 'ring' ? HOLE : 0);
    path[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, -Math.sin(a) * r);
  }
  return path;
}
function arena(S, R0) {
  const { shape, floor, outside: out } = S.cfg, k = [R0, shape, floor, out].join();
  if (k === key) return;
  key = k;
  if (tiles) { world.remove(tiles); bands.forEach(b => b.mesh.geometry.dispose()); }
  tiles = new THREE.Group(); bands = []; world.add(tiles);
  for (let R = R0; R > 0; R -= 100) {
    if (shape === 'ring' && R * 1.1 <= HOLE) break;
    const face = outline(R, shape, new THREE.Shape());
    if (R > 100 || shape === 'ring') face.holes.push(outline(R - 100, shape, new THREE.Path()));
    const geo = new THREE.ExtrudeGeometry(face, { depth: 60, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -60, 0);
    const mesh = new THREE.Mesh(geo, [ground(floor), mat(0x2b211d)]);
    mesh.receiveShadow = true; tiles.add(mesh); bands.push({ mesh, R });
  }
  const [hot, warm, cold, veins] = FLOW[out], U = flow.uniforms;
  U.hot.value.set(...hot); U.warm.value.set(...warm); U.cold.value.set(...cold); U.veins.value = veins;
  glow.color.set(out === 'lava' ? 0xff5a10 : out === 'water' ? 0x2080c0 : 0x6030c0);
}
function sink(S) {
  for (const b of bands) b.mesh.position.y += ((b.R <= S.R ? 0 : -34) - b.mesh.position.y) * .08;
}

export function view(W, H, S, me, zoom) {
  const R = S.R0 || 1500, k = S.cfg.shape === 'star' ? 1.2 : 1.05;
  const d = R * k / Math.tan(cam.fov * Math.PI / 360) / Math.min(1, W / H) * 1.02 / zoom;
  const f = zoom > 1 && me && me.hp > 0 ? me : { x: 0, y: 0 };
  cam.aspect = W / H; cam.updateProjectionMatrix();
  cam.position.set(f.x, d * .83, f.y + d * .56); cam.lookAt(f.x, 0, f.y + R * .06 / zoom); cam.updateMatrixWorld();
  return {};
}
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -30), hitAt = new THREE.Vector3();
export function unproject(mx, my, W, H) {
  ray.setFromCamera(new THREE.Vector2(mx / W * 2 - 1, 1 - my / H * 2), cam);
  return ray.ray.intersectPlane(plane, hitAt) ? [hitAt.x, hitAt.z] : [0, 0];
}

const LOOK = { ember: 0xff7a18, disc: 0xd8e0ea, seeker: 0xb060ff, trade: 0x40ffd0, siphon: 0x60ff70, boulder: 0x9a948c, well: 0x8030a0, snare: 0x8a6a30, lode: 0xff4040, tether: 0xffe060 };
const flat = c => mats['f' + c] ||= new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .35, depthWrite: false });
const halo = c => mats['h' + c] ||= new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .4, blending: THREE.AdditiveBlending, depthWrite: false });
const fx = new THREE.Group(), players = new Map(); world.add(fx);
const at = new THREE.Vector3();
let size = '';
export function scene(g, dpr, W, H, S, myId) {
  const me = S.P[myId], cfg = S.cfg, now = performance.now() / 1000, R0 = S.R0 || 1500;
  if (size !== [W, H, dpr].join()) { size = [W, H, dpr].join(); gl.setPixelRatio(Math.min(dpr, 2)); gl.setSize(W, H, false); }
  arena(S, R0); sink(S);
  flow.uniforms.t.value = now;
  const seen = p => !(p.b.veil > 0) || p.id === myId || (cfg.teams > 1 && me && p.team === me.team);
  for (const [id, m] of players) if (!S.P[id]) { world.remove(m); players.delete(id); }
  for (const p of Object.values(S.P)) {
    const color = cfg.teams > 1 ? TEAM[p.team] : p.col, k = p.char + color;
    let m = players.get(p.id);
    if (!m || m.userData.k !== k) {
      if (m) world.remove(m);
      m = build(p.char, color); Object.assign(m.userData, { k, px: p.x, py: p.y, a: 0 }); players.set(p.id, m); world.add(m);
    }
    const u = m.userData, dx = p.x - u.px, dy = p.y - u.py, walking = p.ix || p.iy;
    m.visible = p.hp > 0 && S.phase !== 'lobby' && seen(p);
    if (walking) u.a = Math.atan2(p.ix, p.iy); else if (Math.hypot(dx, dy) > 30) u.a = Math.atan2(dx, dy);
    u.px = p.x; u.py = p.y;
    m.position.set(p.x, 0, p.y); m.scale.setScalar(2);
    let turn = u.a - u.body.rotation.y; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    u.body.rotation.y += turn * .3; animate(u, Math.hypot(dx, dy), walking, now);
    u.ring.scale.setScalar(HIT / m.scale.x); u.bubble.visible = p.b.ward > 0;
    const veiled = p.b.veil > 0;
    if (veiled !== !!u.veiled) {
      u.veiled = veiled;
      u.body.traverse(o => { if (o.isMesh) { o.userData.solid ||= o.material; o.material = o.userData.solid; if (veiled) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = .3; } o.castShadow = !veiled; } });
    }
  }
  fx.clear();
  for (const o of S.O) { part(fx, 'rock', mat(0x6e655c), o.r, o.r * 1.7, o.r, o.x, o.r * .8, o.y).receiveShadow = true; part(fx, 'rock', mat(0x584f48), o.r * .6, o.r * .7, o.r * .6, o.x + o.r * .7, 15, o.y + o.r * .5); }
  for (const z of S.Z) {
    if (z.k === 'beam') {
      const l = Math.hypot(z.x2 - z.x, z.y2 - z.y), p = part(fx, 'box', halo(0xaaccff), 14, 14, l, (z.x + z.x2) / 2, 60, (z.y + z.y2) / 2);
      p.rotation.y = Math.atan2(z.x2 - z.x, z.y2 - z.y);
      continue;
    }
    part(fx, 'disc', flat(z.k === 'slow' ? 0x3377ff : 0xff5522), z.r, 1, z.r, z.x, 4, z.y).castShadow = false;
    if (z.k === 'comet') part(fx, 'rock', mat(0x552211, { emissive: 0xff4400 }), 60, 60, 60, z.x, 60 + z.life * 900, z.y);
    if (z.k === 'flash') part(fx, 'ball', halo(0xff9933), z.r, z.r * .5, z.r, z.x, 0, z.y).castShadow = false;
  }
  for (const b of S.B) {
    const c = LOOK[b.id] || 0xff7a18;
    if (b.id === 'boulder') { part(fx, 'rock', mat(c), b.r, b.r, b.r, b.x, b.r * .8, b.y).rotation.x = now * 6; continue; }
    part(fx, 'ball', mat(c, { emissive: c, emissiveIntensity: 2 }), b.r * .7, b.r * .7, b.r * .7, b.x, 60, b.y);
    for (let i = 0; i < 4; i++) { const s = b.r * (1.3 - i * .2), back = i * .022; part(fx, 'ball', halo(c), s, s, s, b.x - b.vx * back, 60, b.y - b.vy * back).castShadow = false; }
  }
  gl.render(world, cam);
  // names and health on the flat canvas, so they stay sharp
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  for (const p of Object.values(S.P)) {
    if (p.hp <= 0 || S.phase === 'lobby' || !seen(p)) continue;
    at.set(p.x, 260, p.y).project(cam);
    const x = Math.round((at.x + 1) * W / 2), y = Math.round((1 - at.y) * H / 2);
    g.fillStyle = '#000b'; g.fillRect(x - 27, y, 54, 7); g.fillStyle = '#5c5'; g.fillRect(x - 26, y + 1, 52 * p.hp / p.max, 5);
    g.font = 'bold 13px system-ui,sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = '#000'; g.strokeText(p.name, x, y - 4); g.fillStyle = '#fff'; g.fillText(p.name, x, y - 4);
  }
}

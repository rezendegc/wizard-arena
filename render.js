// 3D view (three.js). Models and textures are generated in code.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
export const CHARS = ['warlock', 'orc', 'knight', 'necromancer', 'ranger', 'demon'];
export const TEAM = ['#4a8fe0', '#d9483b', '#58b453'];
const TILE = 96, HOLE = 420;
export function shapeK(shape, a) {
  if (shape === 'square') return .9 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
  if (shape === 'hexagon') return .91 / Math.cos(((a % 1.0472) + 1.0472) % 1.0472 - .5236);
  if (shape === 'star') return .7 + 1.2 * Math.abs((((a + 1.5708) / 1.2566) % 1 + 1) % 1 - .5);
  return shape === 'ring' ? 1.1 : 1;
}
const solid = (x, y, R, shape) => { const r = Math.hypot(x, y); return r <= R * shapeK(shape, Math.atan2(y, x)) && !(shape === 'ring' && r < HOLE); };
const mid = v => (Math.floor(v / TILE) + .5) * TILE;
// lava is decided per tile, so damage matches what is drawn
export const outside = (x, y, R, shape) => !solid(mid(x), mid(y), R, shape);

// tileable noise textures
const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
function noise(u, v, f) {
  const x = u * f, y = v * f, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b);
  const h = (p, q) => hash(p % f, q % f);
  return (h(i, j) * (1 - s) + h(i + 1, j) * s) * (1 - t) + (h(i, j + 1) * (1 - s) + h(i + 1, j + 1) * s) * t;
}
const fbm = (u, v) => noise(u, v, 4) * .5 + noise(u, v, 8) * .27 + noise(u, v, 16) * .15 + noise(u, v, 64) * .08;
const mix = (a, b, t) => a.map((c, i) => c + (b[i] - c) * Math.max(0, Math.min(1, t)));
const PAINT = {
  lava: (n, r) => r < .035 ? mix([255, 150, 40], [150, 40, 4], r / .035) : mix(mix([34, 14, 10], [105, 26, 5], (n - .45) * 2.5), [20, 10, 9], (r - .2) * 4),
  water: (n, r) => mix(mix([8, 34, 52], [24, 80, 104], n), [120, 170, 180], (.05 - r) * 12),
  void: (n, r) => mix(mix([5, 3, 10], [40, 22, 70], (n - .4) * 2), [160, 130, 230], (.03 - r) * 25),
  stone: (n, r) => mix(mix([62, 58, 56], [128, 120, 110], n), [28, 25, 24], (.04 - r) * 20),
  grass: (n, r) => mix([38, 54, 24], mix([92, 110, 46], [96, 76, 46], (r - .3) * 3), n),
  sand: (n, r) => mix([128, 100, 62], [190, 160, 108], n + (r - .2) * .3),
  snow: (n, r) => mix([150, 165, 182], [232, 238, 244], n + .15),
};
const cache = {};
function texture(name, repeat) {
  if (cache[name]) return cache[name];
  const N = 256, c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = c.height = N; const img = x.createImageData(N, N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N, n = fbm(u, v), r = Math.abs(noise(u + n * .15, v + n * .15, 6) - .5);
    img.data.set([...PAINT[name](n, r), 255], (j * N + i) * 4);
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return cache[name] = t;
}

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
const sea = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial());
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
// about 110 units tall, facing +z
function build(type, color) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const add = (...a) => part(body, ...a), c = mat(new THREE.Color(color).multiplyScalar(.55).getHex());
  const metal = mat(0x8b919c, { metalness: .8, roughness: .35 }), dark = mat(0x24201f), wood = mat(0x4a3320), bone = mat(0xd8d0ba);
  const skin = mat({ orc: 0x55702f, demon: 0x8c2a20, necromancer: 0xd8d0ba }[type] || 0xb58465);
  const armor = { knight: metal, orc: mat(0x4a3a2c), demon: skin, ranger: mat(0x33442a), warlock: c, necromancer: mat(0x1d1824) }[type];
  const wide = type === 'orc' || type === 'demon' ? 1.3 : 1;
  if (type === 'warlock' || type === 'necromancer') add('robe', armor, 30, 62, 30, 0, 31, 0);
  else for (const s of [-1, 1]) { add('cyl', type === 'knight' ? metal : dark, 7, 40, 7, s * 11 * wide, 20, 0); add('box', dark, 14, 8, 22, s * 11 * wide, 4, 4); }
  add('robe', armor, 24 * wide, 38, 17 * wide, 0, 57, 0, Math.PI);
  add('cyl', dark, 16 * wide, 7, 12 * wide, 0, 43, 0);
  for (const s of [-1, 1]) {
    add('ball', type === 'demon' ? skin : c, 11 * wide, 9, 11, s * 23 * wide, 74, 0);
    add('cyl', type === 'knight' ? metal : skin, 5.5 * wide, 36, 5.5 * wide, s * 28 * wide, 56, 3, s * .18);
    add('ball', dark, 7, 7, 7, s * 31 * wide, 38, 5);
  }
  add('ball', skin, 12, 13, 12, 0, 90, 1);
  const eye = mat(0xffcc55, { emissive: type === 'necromancer' ? 0x44ff88 : 0xff5511, emissiveIntensity: type === 'knight' || type === 'ranger' ? .3 : 2 });
  for (const s of [-1, 1]) add('ball', eye, 2, 2, 2, s * 5, 92, 12);
  if (type !== 'knight') add('box', c, 34 * wide, 52, 4, 0, 50, -17 * wide, 0, .14);
  if (type === 'warlock' || type === 'necromancer') {
    add('cone', armor, 18, 30, 18, 0, 105, -3, 0, -.25);
    add('cyl', wood, 2.5, 112, 2.5, 34, 55, 8);
    add(type === 'warlock' ? 'ball' : 'rock', type === 'warlock' ? mat(0xffaa44, { emissive: 0xff6600, emissiveIntensity: 2 }) : bone, 9, 9, 9, 34, 116, 8);
  }
  if (type === 'necromancer') for (const y of [52, 60, 68]) add('box', bone, 26, 3, 4, 0, y, 16);
  if (type === 'knight') {
    add('cyl', metal, 14, 20, 14, 0, 94, 0); add('box', dark, 18, 3, 4, 0, 93, 13); add('box', c, 4, 10, 26, 0, 108, -2);
    add('box', metal, 6, 66, 2, 34, 66, 12); add('box', wood, 20, 4, 6, 34, 36, 12);
    add('box', c, 6, 40, 30, -37, 54, 8); add('ball', metal, 4, 8, 8, -41, 54, 8);
  }
  if (type === 'orc') {
    for (const s of [-1, 1]) add('cone', bone, 2.5, 10, 2.5, s * 6, 84, 12);
    add('cyl', wood, 3.5, 80, 3.5, 44, 56, 8, -.15); add('box', metal, 30, 26, 6, 55, 90, 8, -.15);
  }
  if (type === 'ranger') {
    add('cone', armor, 17, 26, 17, 0, 102, -4, 0, -.45); add('cyl', wood, 7, 44, 7, -12, 70, -22, .5);
    for (const s of [-1, 1]) add('cyl', wood, 2, 44, 2, 36, 56 + s * 20, 10, s * .35);
    add('cyl', bone, .6, 80, .6, 28, 56, 10);
  }
  if (type === 'demon') for (const s of [-1, 1]) {
    add('cone', dark, 5, 26, 5, s * 11, 108, -2, -s * .6);
    add('cone', mat(0x3a1012), 14, 66, 3, s * 42, 78, -22, -s * 1.1);
  }
  const ring = part(g, 'hoop', new THREE.MeshBasicMaterial({ color }), 44, 1, 44, 0, 2, 0); ring.castShadow = false;
  const bubble = part(g, 'ball', new THREE.MeshBasicMaterial({ color: 0x88ccff, transparent: true, opacity: .25 }), 58, 70, 58, 0, 55, 0);
  bubble.castShadow = false; g.userData = { body, bubble, ring };
  return g;
}

// arena tiles and rocks
let tiles = null, key = '', list = [];
function arena(S, R0) {
  const { shape, floor, outside: out } = S.cfg, k = [R0, shape, floor, out].join();
  if (k === key) return;
  key = k;
  if (tiles) { world.remove(tiles); tiles.dispose(); }
  list = []; const n = Math.ceil(R0 * 1.4 / TILE);
  for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) {
    const x = (i + .5) * TILE, z = (j + .5) * TILE;
    if (solid(x, z, R0, shape)) list.push({ x, z, y: 0, set: null });
  }
  const side = mat(0x2b211d);
  tiles = new THREE.InstancedMesh(GEO.box, [side, side, mat(0xffffff, { map: texture(floor, 1) }), side, side, side], list.length);
  tiles.receiveShadow = true; tiles.frustumCulled = false; world.add(tiles);
  sea.material.map = texture(out, 24); sea.material.needsUpdate = true;
  glow.color.set(out === 'lava' ? 0xff5a10 : out === 'water' ? 0x2080c0 : 0x6030c0);
}
const m4 = new THREE.Matrix4(), tint = new THREE.Color();
function sink(S) {
  let moved = false;
  list.forEach((t, i) => {
    const goal = solid(t.x, t.z, S.R, S.cfg.shape) ? 0 : -34;
    const y = Math.abs(goal - t.y) < .5 ? goal : t.y + (goal - t.y) * .08;
    if (y === t.set) return;
    t.y = t.set = y; moved = true;
    // small height and shade differences break up the grid
    m4.makeScale(TILE - 2, 60, TILE - 2).setPosition(t.x, y - 30 - hash(t.x, t.z) * 3, t.z);
    tiles.setMatrixAt(i, m4);
    tiles.setColorAt(i, y < -10 ? tint.setRGB(.5, .18, .1) : tint.setScalar(.82 + hash(t.z, t.x) * .18));
  });
  if (moved) { tiles.instanceMatrix.needsUpdate = true; if (tiles.instanceColor) tiles.instanceColor.needsUpdate = true; }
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
  const t = sea.material.map; t.offset.set(now * .006 % 1, now * .004 % 1);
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
    u.body.rotation.y = u.a; u.body.position.y = walking ? Math.abs(Math.sin(now * 9)) * 6 : 0;
    u.ring.scale.setScalar(p.id === myId ? 48 : 40); u.bubble.visible = p.b.ward > 0;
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

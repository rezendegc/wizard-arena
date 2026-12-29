// tilted-camera drawing; textures and characters are all generated in code
export const CHARS = ['wizard', 'orc', 'chicken', 'knight', 'skeleton', 'frog'];
export const TEAM = ['#4af', '#f55', '#6e6'];
const T = .6, TAU = 6.2832;
export function shapeK(shape, a) {
  if (shape === 'square') return .9 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
  if (shape === 'hexagon') return .91 / Math.cos(((a % 1.0472) + 1.0472) % 1.0472 - .5236);
  if (shape === 'star') return .7 + 1.2 * Math.abs((((a + 1.5708) / 1.2566) % 1 + 1) % 1 - .5);
  return shape === 'ring' ? 1.1 : 1;
}
export const outside = (x, y, R, shape) => { const r = Math.hypot(x, y); return r > R * shapeK(shape, Math.atan2(y, x)) || (shape === 'ring' && r < R * .3); };

const TEX = {
  lava: ['#8a1c04', '#c93a06', '#f77a12', '#ffc53a', '#4a0d02'], water: ['#0d4a73', '#15628f', '#2a85ad', '#8fd0e0', '#093a5c'], void: ['#0b0716', '#140d29', '#22163f', '#cbb8ff', '#05030b'],
  stone: ['#5b5660', '#6a6470', '#4c4852', '#77717d', '#38353d'], grass: ['#3f6b2a', '#4d7f33', '#365c24', '#7aa843', '#2c4a1d'], sand: ['#b99a5f', '#c8ab70', '#a9894f', '#dcc48c', '#8f7340'], snow: ['#c9d6e0', '#dbe6ee', '#b7c6d4', '#ffffff', '#93a7b9'],
};
const cache = {};
function texture(g, name) {
  if (cache[name]) return cache[name];
  const c = document.createElement('canvas'), x = c.getContext('2d'), N = 256, col = TEX[name];
  c.width = c.height = N; x.fillStyle = col[0]; x.fillRect(0, 0, N, N);
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const wrap = f => { for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) f(dx, dy); };
  for (let i = 0; i < 260; i++) {
    const px = rnd() * N, py = rnd() * N, r = 3 + rnd() * (i < 40 ? 26 : 7);
    x.fillStyle = col[i < 40 ? 1 + (i % 2) : i % 17 === 0 ? 3 : 1 + (i % 2)]; x.globalAlpha = i < 40 ? .6 : .8;
    wrap((dx, dy) => { x.beginPath(); x.ellipse(px + dx, py + dy, r, r * .7, 0, 0, TAU); x.fill(); });
  }
  x.globalAlpha = .7; x.strokeStyle = col[4]; x.lineWidth = name === 'lava' || name === 'stone' ? 4 : 1.5;
  for (let i = 0; i < 22; i++) {
    let px = rnd() * N, py = rnd() * N; const pts = [[px, py]];
    for (let j = 0; j < 4; j++) pts.push([px += rnd() * 40 - 20, py += rnd() * 40 - 20]);
    wrap((dx, dy) => { x.beginPath(); for (const [a, b] of pts) x.lineTo(a + dx, b + dy); x.stroke(); });
  }
  return cache[name] = g.createPattern(c, 'repeat');
}

const dot = (g, x, y, r, c, ry = r) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, TAU); g.fill(); };
const shape = (g, c, ...p) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); g.stroke(); };
// drawn standing on (0,0), facing the camera, about 70 units tall
export function figure(g, type, col, bob = 0) {
  g.lineWidth = 2; g.strokeStyle = '#0008';
  const eyes = (y, c = '#111', w = 5) => { dot(g, -w, y, 2.6, c); dot(g, w, y, 2.6, c); };
  g.translate(0, bob);
  if (type === 'chicken') {
    shape(g, '#e90', -9, -2, -5, -14, -1, -2); shape(g, '#e90', 2, -2, 6, -14, 10, -2);
    dot(g, 0, -28, 22, '#fff', 19); dot(g, -19, -28, 8, col, 12); dot(g, 19, -28, 8, col, 12);
    dot(g, 0, -52, 13, '#fff'); shape(g, '#e22', -7, -62, -3, -73, 1, -64, 6, -72, 8, -61); eyes(-55);
    shape(g, '#fa0', -6, -50, 6, -50, 0, -41);
  } else if (type === 'frog') {
    dot(g, -18, -6, 11, '#2c7a35', 7); dot(g, 18, -6, 11, '#2c7a35', 7);
    dot(g, 0, -26, 23, '#46b04e', 21); dot(g, 0, -20, 15, '#cde89a', 13); shape(g, col, -21, -31, 21, -31, 17, -23, -17, -23);
    dot(g, -12, -48, 9, '#46b04e'); dot(g, 12, -48, 9, '#46b04e'); dot(g, -12, -49, 5, '#fff'); dot(g, 12, -49, 5, '#fff'); eyes(-49, '#111', 12);
    g.beginPath(); g.arc(0, -40, 9, .3, 2.84); g.stroke();
  } else {
    const skin = { wizard: '#f0c49a', orc: '#69a83e', knight: '#c3cad3', skeleton: '#e9e4d0' }[type];
    shape(g, '#333', -12, 0, -9, -15, -3, -15, -3, 0); shape(g, '#333', 3, 0, 3, -15, 9, -15, 12, 0);
    if (type === 'wizard') shape(g, col, -19, -6, -11, -42, 11, -42, 19, -6);
    else { shape(g, col, -15, -13, -17, -41, 17, -41, 15, -13); shape(g, skin, -24, -38, -16, -40, -14, -18, -22, -17); shape(g, skin, 16, -40, 24, -38, 22, -17, 14, -18); }
    dot(g, 0, -52, type === 'orc' ? 15 : 13, skin);
    if (type === 'wizard') { shape(g, '#eee', -9, -49, 9, -49, 0, -30); eyes(-55); shape(g, col, -20, -60, 20, -60, 7, -66, 3, -90, -7, -66); shape(g, '#a70', 19, -2, 22, -2, 26, -58, 23, -58); dot(g, 25, -61, 5, '#fd5'); }
    if (type === 'orc') { eyes(-56, '#f33', 6); shape(g, '#fff', -9, -45, -6, -53, -4, -45); shape(g, '#fff', 4, -45, 6, -53, 9, -45); shape(g, skin, -13, -55, -25, -63, -12, -48); shape(g, skin, 13, -55, 25, -63, 12, -48); shape(g, '#865', 21, -10, 25, -10, 31, -50, 27, -50); shape(g, '#aaa', 27, -54, 41, -58, 40, -38, 26, -42); }
    if (type === 'knight') { shape(g, '#222', -10, -56, 10, -56, 10, -51, -10, -51); shape(g, col, -3, -64, 3, -64, 8, -80, -6, -73); shape(g, '#aab', -30, -36, -14, -36, -14, -22, -22, -12, -30, -22); shape(g, '#dde', 20, -20, 24, -20, 27, -62, 23, -68, 20, -62); }
    if (type === 'skeleton') { dot(g, -5, -54, 4, '#111'); dot(g, 5, -54, 4, '#111'); shape(g, '#111', -6, -46, 6, -46, 5, -43, -5, -43); for (const y of [-36, -29, -22]) shape(g, skin, -9, y, 9, y, 8, y + 3, -8, y + 3); }
  }
}

const LOOK = { ember: ['#fa3', 3], disc: ['#ddd', 4], seeker: ['#c6f', 3], trade: ['#4fc', 6], siphon: ['#6f8', 5], boulder: ['#cde', 9], well: ['#939', 10], snare: ['#a74', 5], lode: ['#f55', 4], tether: ['#ff8', 6] };
export function view(W, H, S, me, zoom) {
  const R = S.R0 || 1500, s = zoom * Math.min(W / (2.5 * R), H / (2.5 * R * T));
  const f = zoom > 1 && me && me.hp > 0 ? me : { x: 0, y: 0 };
  return { s, fx: f.x, fy: f.y };
}
export const unproject = (mx, my, W, H, v) => [(mx - W / 2) / v.s + v.fx, (my - H / 2 + 30 * v.s) / (v.s * T) + v.fy];

export function scene(g, dpr, W, H, S, myId, v) {
  const { s, fx, fy } = v, cfg = S.cfg, me = S.P[myId], now = performance.now() / 1000;
  const ground = (z = 0) => g.setTransform(dpr * s, 0, 0, dpr * s * T, dpr * (W / 2 - fx * s), dpr * (H / 2 - fy * s * T - z * s));
  const at = (x, y, z, k) => g.setTransform(dpr * k, 0, 0, dpr * k, dpr * (W / 2 + (x - fx) * s), dpr * (H / 2 + (y - fy) * s * T - z * s));
  const circle = (x, y, r, c) => dot(g, x, y, r, c);
  // outside, drifting slowly
  ground(-90); const d = now * (cfg.outside === 'void' ? 4 : 18) % 768;
  g.save(); g.translate(d, d / 2); g.scale(3, 3); g.fillStyle = texture(g, cfg.outside); g.fillRect(-4000, -4000, 8000, 8000); g.restore();
  const arena = () => {
    g.beginPath();
    for (let i = 0; i <= 180; i++) { const a = i / 180 * TAU, r = S.R * shapeK(cfg.shape, a); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    if (cfg.shape === 'ring') { g.moveTo(S.R * .3, 0); g.arc(0, 0, S.R * .3, 0, TAU, true); }
  };
  ground(-90); arena(); g.strokeStyle = cfg.outside === 'lava' ? '#ffd24a99' : '#ffffff55'; g.lineWidth = 40; g.stroke();
  for (let z = -70; z < 0; z += 7) { ground(z); arena(); g.fillStyle = z < -35 ? '#241a18' : '#3a2c26'; g.fill('evenodd'); }
  ground(); arena(); g.save(); g.scale(2, 2); g.fillStyle = texture(g, cfg.floor); g.fill('evenodd'); g.restore();
  arena(); g.strokeStyle = '#0007'; g.lineWidth = 12; g.stroke();
  for (const z of S.Z) {
    if (z.k === 'beam') continue;
    circle(z.x, z.y, z.r, z.k === 'slow' ? '#48f6' : z.k === 'flash' ? '#fc59' : '#f624');
  }
  const seen = p => !(p.b.veil > 0) || p.id === myId || (cfg.teams > 1 && me && p.team === me.team);
  const list = [];
  for (const o of S.O) list.push([o.y, () => {
    at(o.x, o.y, 0, s); dot(g, 8, 4, o.r * 1.15, '#0006', o.r * .6);
    g.strokeStyle = '#0008'; g.lineWidth = 4;
    shape(g, '#6d655f', -o.r, 0, -o.r * .8, -90, -o.r * .2, -125, o.r * .7, -95, o.r, -10, o.r * .3, 22, -o.r * .5, 20);
    shape(g, '#948a81', -o.r * .8, -90, -o.r * .2, -125, o.r * .7, -95, 0, -70);
  }]);
  for (const p of Object.values(S.P)) {
    if (p.hp <= 0 || S.phase === 'lobby' || !seen(p)) continue;
    list.push([p.y, () => {
      const col = cfg.teams > 1 ? TEAM[p.team] : p.col;
      ground(); circle(p.x, p.y, 34, '#0006'); g.strokeStyle = col; g.lineWidth = p.id === myId ? 10 : 6; g.beginPath(); g.arc(p.x, p.y, 42, 0, TAU); g.stroke();
      if (p.b.snared > 0) circle(p.x, p.y, 48, '#a74a');
      at(p.x, p.y, 0, s * 1.8); g.globalAlpha = p.b.veil > 0 ? .35 : 1;
      figure(g, p.char, col, p.ix || p.iy ? -Math.abs(Math.sin(now * 12)) * 5 : 0);
      g.globalAlpha = 1;
      if (p.b.ward > 0) circle(0, -34, 46, '#8cf6');
      if (p.b.magnet > 0) circle(0, -34, 44, '#f554');
    }]);
  }
  for (const b of S.B) {
    const own = S.P[b.o];
    if (!own) continue;
    list.push([b.y, () => {
      const [col, n] = LOOK[b.id] || ['#f84', 8];
      ground(); circle(b.x, b.y, b.r, '#0005');
      at(b.x, b.y, 40, s); g.shadowColor = col; g.shadowBlur = 18; g.fillStyle = col; g.beginPath();
      for (let i = 0; i < n; i++) g.lineTo(Math.cos(now * 9 + i / n * TAU) * b.r * 1.2, Math.sin(now * 9 + i / n * TAU) * b.r * 1.2);
      g.fill(); g.shadowBlur = 0; circle(0, 0, b.r * .45, '#fff9');
    }]);
  }
  list.sort((a, b) => a[0] - b[0]).forEach(e => e[1]());
  for (const z of S.Z) if (z.k === 'beam') { ground(40); g.strokeStyle = '#cdf'; g.lineWidth = 16; g.beginPath(); g.moveTo(z.x, z.y); g.lineTo(z.x2, z.y2); g.stroke(); }
  // names and health in screen pixels so they stay sharp
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const p of Object.values(S.P)) {
    if (p.hp <= 0 || S.phase === 'lobby' || !seen(p)) continue;
    const x = Math.round(W / 2 + (p.x - fx) * s), y = Math.round(H / 2 + (p.y - fy) * s * T - 170 * s);
    g.fillStyle = '#000b'; g.fillRect(x - 27, y, 54, 7); g.fillStyle = '#5d5'; g.fillRect(x - 26, y + 1, 52 * p.hp / p.max, 5);
    g.font = 'bold 13px system-ui,sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = '#000'; g.strokeText(p.name, x, y - 4); g.fillStyle = '#fff'; g.fillText(p.name, x, y - 4);
  }
}

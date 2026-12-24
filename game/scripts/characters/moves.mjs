// Give a finished character its own standing pose and its signature power move (clips `idle` and `power`).
// node moves.mjs CHAR IN.glb OUT.glb     (run from a folder that has the packages listed in README.md)
// Poses are written in plain directions (x = out to that side, y = up, z = forward) and the legs are solved, so the feet stay planted.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, resample } from '@gltf-transform/functions';
import * as THREE from 'three';
import { STANCE, POWER, BASE } from './poses.mjs';
const [,, WHO, IN, OUT] = process.argv;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), doc = await io.read(IN), root = doc.getRoot(), buf = root.listBuffers()[0];
const skin = root.listSkins()[0], joints = skin.listJoints(), names = joints.map((j) => j.getName());
const V = (a) => new THREE.Vector3(...a), rad = THREE.MathUtils.degToRad;

// ---- the skeleton, standing as it was bound
const obj = new Map(); const mk = (n) => { const o = new THREE.Object3D(); o.name = n.getName(); o.position.fromArray(n.getTranslation()); o.quaternion.fromArray(n.getRotation()); o.scale.fromArray(n.getScale()); obj.set(o.name, o); n.listChildren().forEach((c) => o.add(mk(c))); return o; };
const scene = new THREE.Object3D(); root.listScenes()[0].listChildren().forEach((n) => scene.add(mk(n)));
const B = (n) => obj.get(n); const ibm = skin.getInverseBindMatrices();
{ // rest = bind pose, whatever pose the nodes were left in
  scene.updateMatrixWorld(true); const visit = (o) => { const i = names.indexOf(o.name); if (i >= 0) { const w = new THREE.Matrix4().fromArray(ibm.getElement(i, [])).invert(); o.parent.updateWorldMatrix(true, false); o.parent.matrixWorld.clone().invert().multiply(w).decompose(o.position, o.quaternion, o.scale); o.updateMatrixWorld(true); } o.children.forEach(visit); }; visit(scene); }
const restQ = new Map(), restP = new Map(); for (const [n, o] of obj) { restQ.set(n, o.getWorldQuaternion(new THREE.Quaternion())); restP.set(n, o.getWorldPosition(new THREE.Vector3())); }
const spine = []; for (let o = B('neck').parent; o.name !== 'Hips'; o = o.parent) spine.unshift(o.name);
const H = (restP.get('LeftUpLeg').y + restP.get('RightUpLeg').y) / 2, dirOf = (a, b) => restP.get(b).clone().sub(restP.get(a)).normalize();
const yFix = (restP.get('LeftFoot').y + restP.get('RightFoot').y) / 2;
const setW = (n, q) => { const o = B(n); o.quaternion.copy(o.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q)); o.updateMatrixWorld(true); };
const euler = ([p, y, r]) => new THREE.Quaternion().setFromEuler(new THREE.Euler(rad(p), rad(y), rad(r), 'YXZ'));
const toward = (delta, a, b, want) => new THREE.Quaternion().setFromUnitVectors(dirOf(a, b).applyQuaternion(delta), want).multiply(delta);

function apply(p) {
  for (const [n, o] of obj) if (restQ.has(n)) { /* start clean */ }
  const hips = B('Hips'), hd = euler([0, p.hy, p.hr]);
  const hp = restP.get('Hips').clone().add(V([p.hip[0] * H, p.hip[1] * H, p.hip[2] * H]));
  hips.position.copy(hips.parent.worldToLocal(hp)); setW('Hips', hd.clone().multiply(restQ.get('Hips')));
  // chest: the bend is shared out along the spine
  const chest = euler([p.sp[0], p.sp[1] + p.hy, p.sp[2]]);
  spine.forEach((n, i) => setW(n, hd.clone().slerp(chest, (i + 1) / spine.length).multiply(restQ.get(n))));
  const head = euler(p.hd); setW('neck', chest.clone().slerp(head, 0.45).multiply(restQ.get('neck'))); setW('Head', head.clone().multiply(restQ.get('Head')));
  for (const [S, s] of [['Left', 1], ['Right', -1]]) {
    const k = S[0].toLowerCase(), out = (a) => V([a[0] * s, a[1], a[2]]).normalize(), up = out(p[k + 'u']), fo = out(p[k + 'f']), ha = out(p[k + 'h']);
    const lift = Math.max(0, up.y + 0.35) * 22, sh = chest.clone().multiply(euler([0, -Math.max(0, up.z) * 10 * s, lift * s]));
    setW(S + 'Shoulder', sh.clone().multiply(restQ.get(S + 'Shoulder')));
    const du = toward(sh, S + 'Arm', S + 'ForeArm', up); setW(S + 'Arm', du.clone().multiply(restQ.get(S + 'Arm')));
    // forearm and hand roll around the forearm: half in the forearm, the rest at the wrist, as a real arm does
    const roll = (deg, ax) => new THREE.Quaternion().setFromAxisAngle(ax, rad(deg * s));
    const df = roll(p[k + 'r'] * 0.5, fo).multiply(toward(du, S + 'ForeArm', S + 'Hand', fo)); setW(S + 'ForeArm', df.clone().multiply(restQ.get(S + 'ForeArm')));
    const hr = dirOf(S + 'ForeArm', S + 'Hand').applyQuaternion(df); const dh = roll(p[k + 'r'] * 0.5, ha).multiply(new THREE.Quaternion().setFromUnitVectors(hr, ha).multiply(df)); setW(S + 'Hand', dh.multiply(restQ.get(S + 'Hand')));
    // leg: ankle goes where the pose puts it, the knee points where the foot points
    const [fx, fz, fy, fl] = p[k + 't'], ank = new THREE.Vector3(fx * H * s, yFix + fl * H, fz * H), hipP = B(S + 'UpLeg').getWorldPosition(new THREE.Vector3());
    const L1 = restP.get(S + 'UpLeg').distanceTo(restP.get(S + 'Leg')), L2 = restP.get(S + 'Leg').distanceTo(restP.get(S + 'Foot'));
    const to = ank.clone().sub(hipP), d = Math.min(to.length(), (L1 + L2) * 0.9995), dir = to.normalize(), pole = V([Math.sin(rad(fy * s)), 0, Math.cos(rad(fy * s))]); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const ca = (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), a = Math.acos(THREE.MathUtils.clamp(ca, -1, 1)), knee = hipP.clone().addScaledVector(dir, Math.cos(a) * L1).addScaledVector(pole, Math.sin(a) * L1), foot = hipP.clone().addScaledVector(dir, d);
    const turn = euler([0, fy * s * 0.6, 0]), dl = toward(turn, S + 'UpLeg', S + 'Leg', knee.clone().sub(hipP).normalize()); setW(S + 'UpLeg', dl.clone().multiply(restQ.get(S + 'UpLeg')));
    setW(S + 'Leg', toward(dl, S + 'Leg', S + 'Foot', foot.sub(knee).normalize()).multiply(restQ.get(S + 'Leg')));
    setW(S + 'Foot', euler([fl * 190, fy * s, 0]).multiply(restQ.get(S + 'Foot'))); if (B(S + 'ToeBase')) setW(S + 'ToeBase', euler([0, fy * s, 0]).multiply(restQ.get(S + 'ToeBase')));
  }
}

// ---- motion: every number of the pose runs through its keys on a smooth curve; hands trail the arms a little
const flat = (p) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Array.isArray(v) ? [...v] : [v]]));
const LAG = { hip: -0.05, hy: -0.04, hr: -0.04, sp: 0, hd: -0.03, lu: 0, ru: 0, lf: 0.05, rf: 0.05, lh: 0.1, rh: 0.1, lr: 0.07, rr: 0.07, lt: 0, rt: 0 };
function curve(ts, ys, t) {
  const n = ts.length; if (t <= ts[0]) return ys[0]; if (t >= ts[n-1]) return ys[n-1]; let i = 0; while (ts[i+1] < t) i++;
  const m = (j) => { if (j === 0 || j === n - 1) return 0; const a = (ys[j]-ys[j-1])/(ts[j]-ts[j-1]), b = (ys[j+1]-ys[j])/(ts[j+1]-ts[j]); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  const h = ts[i+1]-ts[i], u = (t-ts[i])/h, u2 = u*u, u3 = u2*u; return (2*u3-3*u2+1)*ys[i] + (u3-2*u2+u)*h*m(i) + (-2*u3+3*u2)*ys[i+1] + (u3-u2)*h*m(i+1);
}
const stance = { ...BASE, ...STANCE[WHO] };
/** Breathing and a slow shift of weight, on top of any pose. Whole cycles in `dur`, so a loop has no seam. */
const live = (p, t, dur, w = 1) => { const q = flat(p), T = (n, ph = 0) => Math.sin((t / dur * n + ph) * Math.PI * 2) * w; const br = T(2);
  q.hip[0] += T(1) * 0.010; q.hip[1] += -0.002 + br * 0.002; q.hr[0] += T(1) * 0.8; q.sp[0] += -br * 1.1; q.sp[1] += T(1, 0.15) * 1.6; q.sp[2] -= T(1) * 0.7; q.hd[1] += T(1, 0.3) * 3.2; q.hd[0] += T(2, 0.2) * 0.8;
  for (const k of ['l', 'r']) { q[k+'u'][0] += br * 0.018; q[k+'f'][0] += T(2, -0.08) * 0.022; q[k+'f'][2] += T(1, 0.1) * 0.03; q[k+'h'][2] += T(2, -0.16) * 0.05; } return q; };
const unflat = (q) => Object.fromEntries(Object.entries(q).map(([k, v]) => [k, v.length === 1 ? v[0] : v]));
const FPS = 30, clips = { idle: { dur: 5, at: (t) => live(stance, t, 5) } };
{ const keys = [{ t: 0 }, ...POWER[WHO], ]; let cur = { ...stance }; const K = keys.map((k) => { const { t, back, ...p } = k; cur = back ? { ...stance } : { ...cur, ...p }; return { t, p: flat(cur) }; }), end = K.at(-1).t;
  clips.power = { dur: end, at: (t) => { const q = {}; for (const k in K[0].p) q[k] = K[0].p[k].map((_, i) => curve(K.map((x) => x.t), K.map((x) => x.p[k][i]), Math.max(0, Math.min(end, t - (LAG[k] ?? 0) * Math.min(1, t / 0.2, (end - t) / 0.2))))); return live(unflat(q), t, end, 1); } }; }

for (const a of root.listAnimations()) if (a.getName() === 'idle' || a.getName() === 'power') a.dispose();
for (const [name, c] of Object.entries(clips)) {
  const N = Math.round(c.dur * FPS) + 1, Q = joints.map(() => []), T = [];
  for (let f = 0; f < N; f++) { apply(unflat(c.at(c.dur * f / (N - 1)))); joints.forEach((_, i) => { const q = B(names[i]).quaternion.clone(); if (f && q.dot(Q[i][f-1]) < 0) q.set(-q.x, -q.y, -q.z, -q.w); Q[i].push(q); }); T.push(B('Hips').position.clone()); }
  const anim = doc.createAnimation(name), acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf), time = acc('SCALAR', Float32Array.from({ length: N }, (_, f) => c.dur * f / (N - 1)));
  const add = (node, path, type, arr) => { const s = doc.createAnimationSampler().setInput(time).setOutput(acc(type, arr)).setInterpolation('LINEAR'); anim.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(s)); };
  joints.forEach((j, i) => { if (names[i] !== 'head_end' && names[i] !== 'headfront') add(j, 'rotation', 'VEC4', Float32Array.from(Q[i].flatMap((q) => q.toArray()))); });
  add(joints[names.indexOf('Hips')], 'translation', 'VEC3', Float32Array.from(T.flatMap((h) => h.toArray())));
}
await doc.transform(resample({ tolerance: 2e-4 }), dedup(), prune({ keepLeaves: true }));
await io.write(OUT, doc); console.log(WHO, 'hip', H.toFixed(2), spine.join('>'), root.listAnimations().map((a) => a.getName()).join(' '));

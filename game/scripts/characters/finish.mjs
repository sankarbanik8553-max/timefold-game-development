// Finish a rigged character: weld the face to the head bone, add shared clips with a steady head, WebP textures.
// node finish.mjs CHAR.rigged.glb OUT.glb HEIGHT TEXDIR/NAME clip=file[:steady] ...   (file = any GLB on the same auto-rig skeleton; #name picks a clip)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { prune, dedup, resample, quantize } from '@gltf-transform/functions';
import * as THREE from 'three';
import sharp from 'sharp';
const [,, IN, OUT, HEIGHT, TEX, ...CLIPS] = process.argv;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(IN), root = doc.getRoot(), buf = root.listBuffers()[0];
root.listAnimations().forEach((a) => a.dispose());
const skin = root.listSkins()[0], joints = skin.listJoints(), names = joints.map((j) => j.getName()), ix = (n) => names.indexOf(n);
const byName = new Map(root.listNodes().map((n) => [n.getName(), n]));
const prim = root.listMeshes()[0].listPrimitives()[0];

const ibm = joints.map((_, i) => new THREE.Matrix4().fromArray(skin.getInverseBindMatrices().getElement(i, [])));
const bind = ibm.map((m) => new THREE.Vector3().setFromMatrixPosition(m.clone().invert()));
const { readFileSync, existsSync } = await import('node:fs');
if (existsSync(TEX + '.uv.bin')) { // the baked layout: which old vertex each new one copies, the triangles, and the new UVs
  const b = readFileSync(TEX + '.uv.bin'), u = new Uint32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), n = u[0], ni = u[1], from = u.subarray(2, 2 + n);
  for (const sem of prim.listSemantics()) { const a = prim.getAttribute(sem), src = a.getArray(), k = a.getElementSize(), out = new src.constructor(n * k); for (let i = 0; i < n; i++) for (let c = 0; c < k; c++) out[i*k+c] = src[from[i]*k+c]; a.setArray(out); }
  prim.getIndices().setArray(u.slice(2 + n, 2 + n + ni)); prim.getAttribute('TEXCOORD_0').setNormalized(false).setArray(new Float32Array(u.buffer, (2 + n + ni) * 4, n * 2).slice());
}
let maxY = 0; const v = []; const pos = prim.getAttribute('POSITION'), nV = pos.getCount(); for (let i = 0; i < nV; i++) maxY = Math.max(maxY, pos.getElement(i, v)[1]);
const unit = maxY / +HEIGHT; // mesh units per metre

// ---- 1. weld the face: everything from the jaw up that the auto-rig already tied (even partly) to the head moves only with it
const J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0'), head = ix('Head'), HEADS = [head, ix('head_end'), ix('headfront')];
const dense = [], js = [], ws = []; let welded = 0;
for (let i = 0; i < nV; i++) {
  J.getElement(i, js); W.getElement(i, ws); const w = new Map();
  for (let k = 0; k < 4; k++) { const j = HEADS.includes(js[k]) ? head : js[k]; w.set(j, (w.get(j) ?? 0) + ws[k]); }
  const h = w.get(head) ?? 0, y = (pos.getElement(i, v)[1] - bind[head].y) / unit;
  const goal = THREE.MathUtils.smoothstep(y, -0.055, -0.015) * THREE.MathUtils.smoothstep(h, 0.12, 0.35);
  if (h > 0 && h < 1) { const t = h + (1 - h) * goal; for (const [j, x] of w) w.set(j, j === head ? t : x * (1 - t) / (1 - h)); if (goal > 0.5) welded++; }
  const top = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4), s = top.reduce((a, b) => a + b[1], 0);
  dense.push(top.map(([j, x]) => [j, x / s]));
}
const ja = new Uint8Array(nV * 4), wa = new Uint8Array(nV * 4);
dense.forEach((t, i) => { let left = 255; t.forEach(([j, x], k) => { const q = Math.round(x * 255); ja[i*4+k] = j; wa[i*4+k] = q; left -= q; }); wa[i*4] += left; });
J.setArray(ja).setNormalized(false); W.setArray(wa).setNormalized(true);

// ---- 2. clips
const rest = new Map(joints.map((j) => [j.getName(), { q: new THREE.Quaternion(...j.getRotation()), t: new THREE.Vector3(...j.getTranslation()) }]));
const parent = joints.map((j) => { let p = -1; joints.forEach((o, k) => { if (o.listChildren().includes(j)) p = k; }); return p; });
const order = []; const visit = (k) => { order.push(k); parent.forEach((p, c) => p === k && visit(c)); }; parent.forEach((p, k) => p < 0 && visit(k));
const rootM = new THREE.Matrix4().fromArray((byName.get('Armature') ?? joints[order[0]].getParentNode()).getWorldMatrix()), rootQ = new THREE.Quaternion(), rs = new THREE.Vector3(); rootM.decompose(new THREE.Vector3(), rootQ, rs);
const worldQ = (local) => { const q = []; for (const k of order) q[k] = (parent[k] < 0 ? rootQ.clone() : q[parent[k]].clone()).multiply(local[k]); return q; };
const restW = worldQ(joints.map((j) => rest.get(j.getName()).q));
const feet = []; dense.forEach((t, i) => { if (/Foot|Toe/.test(names[t[0][0]]) && pos.getElement(i, v)[1] < 0.03 * unit) feet.push(i); }); const sole = feet.filter((_, k) => k % Math.ceil(feet.length / 250) === 0);
const cache = new Map(), report = {};
for (const spec of CLIPS) {
  if (/^\w+=@/.test(spec)) { await poses(spec); continue; }
  const [, name, file, pick, steady = '0'] = spec.match(/^(\w+)=([^#:]+)(?:#(\w+))?(?::([\d.]+))?$/);
  if (!cache.has(file)) cache.set(file, await io.read(file));
  const src = cache.get(file).getRoot(), anim0 = pick ? src.listAnimations().find((a) => a.getName() === pick) : src.listAnimations().at(-1);
  const srcHips = src.listNodes().find((n) => n.getName() === 'Hips'), dur = Math.max(...anim0.listSamplers().map((s) => s.getInput().getMax([])[0]));
  const fps = 30, N = Math.max(2, Math.round(dur * fps) + 1), tracks = new Map();
  const at = (s, t, quat) => { const T = s.getInput().getArray(), o = s.getOutput(); let i = 0; while (i < T.length - 2 && T[i+1] < t) i++; const a = o.getElement(i, []), b = o.getElement(Math.min(i+1, T.length-1), []), f = THREE.MathUtils.clamp((t - T[i]) / ((T[i+1] - T[i]) || 1), 0, 1); return quat ? new THREE.Quaternion(...a).slerp(new THREE.Quaternion(...b), f) : new THREE.Vector3(...a).lerp(new THREE.Vector3(...b), f); };
  for (const c of anim0.listChannels()) if (c.getTargetPath() !== 'scale') tracks.set(c.getTargetNode().getName() + '.' + c.getTargetPath(), c.getSampler());
  const srcRestY = bindY(src), k = bind[ix('Hips')].y / srcRestY; // leg-length ratio
  const Q = joints.map(() => []), T = [], hipsT0 = tracks.get('Hips.translation'), headDev = [];
  const t0 = hipsT0 && at(hipsT0, 0), t1 = hipsT0 && at(hipsT0, dur);
  for (let f = 0; f < N; f++) {
    const t = dur * f / (N - 1), L = joints.map((j) => { const s = tracks.get(j.getName() + '.rotation'); return s ? at(s, t, true) : rest.get(j.getName()).q.clone(); });
    // keep the head level and looking where the body goes
    const w = worldQ(L), want = restW[head], got = w[head]; headDev.push(THREE.MathUtils.radToDeg(got.angleTo(want)));
    if (+steady > 0) { const target = got.clone().slerp(want, +steady), nk = ix('neck'); // a third of the correction in the neck, the rest in the head
      const d = target.clone().multiply(got.clone().invert()), part = new THREE.Quaternion().slerp(d, 0.35);
      const nW = part.multiply(w[nk]); L[nk] = w[parent[nk]].clone().invert().multiply(nW); L[head] = nW.clone().invert().multiply(target); }
    L.forEach((q, i) => Q[i].push(q));
    const h = hipsT0 ? at(hipsT0, t) : rest.get('Hips').t.clone(); if (hipsT0) { h.x = (h.x - THREE.MathUtils.lerp(t0.x, t1.x, f/(N-1))) * k; h.z = name === 'jump' ? 0 : (h.z - THREE.MathUtils.lerp(t0.z, t1.z, f/(N-1))) * k; h.y *= k; } T.push(h);
  }
  // soles on the floor: lowest sole point over the clip sits at 0 (start of the clip only, for the jump)
  const low = (f) => { const M = []; for (const i of order) { const m = new THREE.Matrix4().compose(i === ix('Hips') ? T[f] : rest.get(names[i]).t, Q[i][f], new THREE.Vector3(1,1,1)); M[i] = (parent[i] < 0 ? rootM.clone() : M[parent[i]].clone()).multiply(m); }
    let y = 1e9; const p = new THREE.Vector3(), a = new THREE.Vector3(); for (const s of sole) { pos.getElement(s, v); let sy = 0; for (const [j, x] of dense[s]) { a.set(...v).applyMatrix4(ibm[j]).applyMatrix4(M[j]); sy += a.y * x; } y = Math.min(y, sy); } return y; };
  const lows = Array.from({ length: name === 'jump' ? 1 : N }, (_, f) => low(f)).sort((a, b) => a - b), drop = lows[Math.floor(lows.length * 0.1)]; T.forEach((h) => { h.y -= drop / rs.y; });
  const speed = hipsT0 ? (t1.z - t0.z) * k * rs.z / dur : 0;
  write(name, dur, N, Q, T);
  report[name] = `${dur.toFixed(2)}s ${speed.toFixed(1)}m/s head was off ${Math.max(...headDev).toFixed(0)}° floor ${(drop*100).toFixed(1)}cm`;
}
function write(name, dur, N, Q, T) {
  const anim = doc.createAnimation(name), acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf), time = acc('SCALAR', Float32Array.from({ length: N }, (_, f) => dur * f / (N - 1)));
  const add = (node, path, type, arr) => { const s = doc.createAnimationSampler().setInput(time).setOutput(acc(type, arr)).setInterpolation('LINEAR'); anim.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(s)); };
  joints.forEach((j, i) => { if (names[i] === 'head_end' || names[i] === 'headfront') return; for (let f = 1; f < N; f++) if (Q[i][f].dot(Q[i][f-1]) < 0) Q[i][f].set(-Q[i][f].x, -Q[i][f].y, -Q[i][f].z, -Q[i][f].w); add(j, 'rotation', 'VEC4', Float32Array.from(Q[i].flatMap((q) => [q.x, q.y, q.z, q.w]))); });
  add(joints[ix('Hips')], 'translation', 'VEC3', Float32Array.from(T.flatMap((h) => [h.x, h.y, h.z])));
}
/** A clip made of still poses taken from other clips: jump=@time~file~moment|time~file~moment... (moment 0..1 of that clip). Each pose stands with its lowest sole at the floor. */
async function poses(spec) {
  const name = spec.split('=@')[0], keys = [];
  for (const k of spec.split('=@')[1].split('|')) {
    const [t, file, m] = k.split('~'); if (!cache.has(file)) cache.set(file, await io.read(file));
    const src = cache.get(file).getRoot(), a = src.listAnimations().find((x) => x.getName() === name) ?? src.listAnimations().at(-1), q = new Map();
    for (const c of a.listChannels()) if (c.getTargetPath() === 'rotation') { const s = c.getSampler(), T = s.getInput().getArray(), o = s.getOutput(), want = +m * T[T.length-1]; let i = 0; while (i < T.length - 1 && T[i] < want) i++; q.set(c.getTargetNode().getName(), new THREE.Quaternion(...o.getElement(i, []))); }
    const L = joints.map((j) => q.get(j.getName()) ?? rest.get(j.getName()).q.clone()), w = worldQ(L); L[head] = w[parent[head]].clone().invert().multiply(w[head].clone().slerp(restW[head], 0.7));
    const h = rest.get('Hips').t.clone(); h.x = h.z = 0; keys.push({ t: +t, L, h });
  }
  const low = (K) => { const M = []; for (const i of order) { const m = new THREE.Matrix4().compose(i === ix('Hips') ? K.h : rest.get(names[i]).t, K.L[i], new THREE.Vector3(1,1,1)); M[i] = (parent[i] < 0 ? rootM.clone() : M[parent[i]].clone()).multiply(m); } let y = 1e9; const a = new THREE.Vector3(); for (const s of sole) { pos.getElement(s, v); let sy = 0; for (const [j, x] of dense[s]) sy += a.set(...v).applyMatrix4(ibm[j]).applyMatrix4(M[j]).y * x; y = Math.min(y, sy); } return y; };
  keys.forEach((K) => { K.h.y -= low(K) / rs.y; });
  const end = keys.at(-1).t, N = Math.round(end * 30) + 1, Q = joints.map(() => []), T = [];
  for (let f = 0; f < N; f++) { const t = end * f / (N - 1); let i = 0; while (i < keys.length - 2 && keys[i+1].t < t) i++; const A = keys[i], B = keys[i+1], u = THREE.MathUtils.smoothstep(t, A.t, B.t); joints.forEach((_, k) => Q[k].push(A.L[k].clone().slerp(B.L[k], u))); T.push(A.h.clone().lerp(B.h, u)); }
  write(name, end, N, Q, T); report[name] = keys.length + ' poses, ' + end + 's';
}
function bindY(r) { const s = r.listSkins()[0]; if (!s) return r.listNodes().find((n) => n.getName() === 'Hips').getWorldTranslation()[1]; const i = s.listJoints().findIndex((n) => n.getName() === 'Hips'); return new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(s.getInverseBindMatrices().getElement(i, [])).invert()).y; }

// ---- 3. textures and compression
doc.createExtension(EXTTextureWebP).setRequired(true);
const mat = root.listMaterials()[0], put = async (tex, f, size, quality) => tex.setImage(new Uint8Array(await sharp(f).resize(size, size).webp({ quality }).toBuffer())).setMimeType('image/webp');
await put(mat.getBaseColorTexture(), TEX + '.base.png', 2048, 84);
const mk = () => doc.createTexture(); mat.setNormalTexture(await put(mk(), TEX + '.nrm.png', 1024, 80)); mat.setMetallicRoughnessTexture(await put(mk(), TEX + '.mr.png', 1024, 75)); mat.setRoughnessFactor(1).setMetallicFactor(1).setEmissiveTexture(null).setEmissiveFactor([0,0,0]);
await doc.transform(resample({ tolerance: 2e-4 }), dedup(), prune({ keepLeaves: true }), quantize({ pattern: /^(NORMAL|TEXCOORD_0)$/ }));
await io.write(OUT, doc);
console.log(OUT.split('/').pop(), 'welded', welded, JSON.stringify(report));

// Shrink a raw image-to-3D character for real-time use: node slim.mjs IN.glb OUT.glb HEIGHT_M [headTris] [bodyTris]
// The head keeps far more triangles per area than the body. Output: metres, feet at 0, centred, JPEG 2048 textures (for auto-rigging).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, prune, dedup, textureCompress } from '@gltf-transform/functions';
import { MeshoptSimplifier as M } from 'meshoptimizer';
import sharp from 'sharp';
const [,, IN, OUT, H, HT = '11000', BT = '15000'] = process.argv;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(IN); await M.ready;
await doc.transform(dedup(), weld());
const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
const get = (n) => prim.getAttribute(n)?.getArray();
const P = Float32Array.from(get('POSITION')), N = Float32Array.from(get('NORMAL')), UV = Float32Array.from(get('TEXCOORD_0'));
const n = P.length / 3; let I = Uint32Array.from(prim.getIndices().getArray());
const lo = [1e9,1e9,1e9], hi = [-1e9,-1e9,-1e9];
for (let i = 0; i < P.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], P[i]); hi[k] = Math.max(hi[k], P[i]); }
const s = +H / (hi[1] - lo[1]);
for (let i = 0; i < n; i++) { P[i*3] = (P[i*3] - (lo[0]+hi[0])/2) * s; P[i*3+1] = (P[i*3+1] - lo[1]) * s; P[i*3+2] = (P[i*3+2] - (lo[2]+hi[2])/2) * s; }
const attr = new Float32Array(n * 5);
for (let i = 0; i < n; i++) { attr.set(N.subarray(i*3, i*3+3), i*5); attr.set(UV.subarray(i*2, i*2+2), i*5+3); }
const simp = (idx, tris, lock, w = [.5,.5,.5,1,1]) => { const [r, e] = M.simplifyWithAttributes(idx, P, 3, attr, 5, w, lock, tris*3, 0.05, []); return [r, e]; };
const before = I.length / 3;
[I] = simp(I, 160000, null);
const cut = +H * 0.855, head = [], body = [], hv = new Uint8Array(n), bv = new Uint8Array(n);
for (let t = 0; t < I.length; t += 3) { const y = (P[I[t]*3+1] + P[I[t+1]*3+1] + P[I[t+2]*3+1]) / 3; const h = y > cut; (h ? head : body).push(I[t], I[t+1], I[t+2]); for (let k = 0; k < 3; k++) (h ? hv : bv)[I[t+k]] = 1; }
// lock the ring shared by both parts (by position, so UV-split copies are locked too)
const key = (i) => `${P[i*3].toFixed(5)},${P[i*3+1].toFixed(5)},${P[i*3+2].toFixed(5)}`; const hk = new Set(), ring = new Set();
for (let i = 0; i < n; i++) if (hv[i]) hk.add(key(i)); for (let i = 0; i < n; i++) if (bv[i] && hk.has(key(i))) ring.add(key(i));
const lock = new Uint8Array(n); for (let i = 0; i < n; i++) if ((hv[i] || bv[i]) && ring.has(key(i))) lock[i] = 1;
const [h2, eh] = simp(Uint32Array.from(head), +HT, lock), [b2, eb] = simp(Uint32Array.from(body), +BT, lock);
const out = new Uint32Array(h2.length + b2.length); out.set(h2); out.set(b2, h2.length);
const map = new Int32Array(n).fill(-1); let c = 0; for (const i of out) if (map[i] < 0) map[i] = c++;
const p2 = new Float32Array(c*3), n2 = new Float32Array(c*3), u2 = new Float32Array(c*2);
for (let i = 0; i < n; i++) if (map[i] >= 0) { p2.set(P.subarray(i*3,i*3+3), map[i]*3); n2.set(N.subarray(i*3,i*3+3), map[i]*3); u2.set(UV.subarray(i*2,i*2+2), map[i]*2); }
prim.getAttribute('POSITION').setArray(p2).setNormalized(false); prim.getAttribute('NORMAL').setArray(n2).setNormalized(false); prim.getAttribute('TEXCOORD_0').setArray(u2).setNormalized(false);
prim.getIndices().setArray(out.map((i) => map[i]));
for (const sem of prim.listSemantics()) if (!['POSITION','NORMAL','TEXCOORD_0'].includes(sem)) prim.setAttribute(sem, null);
for (const nd of doc.getRoot().listNodes()) nd.setMatrix([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
await doc.transform(prune(), textureCompress({ encoder: sharp, targetFormat: 'jpeg', resize: [2048, 2048], quality: 90 }));
await io.write(OUT, doc);
console.log(OUT.split('/').pop(), before|0, '->', h2.length/3, '+', b2.length/3, 'verts', c, 'err', eh.toFixed(4), eb.toFixed(4), 'ring', ring.size);

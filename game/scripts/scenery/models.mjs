// Scanned rocks and plants → one small GLB (positions, normals, UVs) + small textures.
import {NodeIO,Document} from '@gltf-transform/core';import {KHRONOS_EXTENSIONS,KHRMeshQuantization} from '@gltf-transform/extensions';import {weld,simplify,quantize,dedup,prune,unpartition} from '@gltf-transform/functions';import {MeshoptSimplifier} from 'meshoptimizer';import sharp from 'sharp';
const [,,RAW,OUT]=process.argv;await MeshoptSimplifier.ready;
const io=new NodeIO().registerExtensions(KHRONOS_EXTENSIONS);const doc=new Document();doc.createBuffer();const scene=doc.createScene();
const PICK=[ // source, part, name, triangles, metres (longest side)
 ['rock_moss_set_01','rock01','rock0',520],['rock_moss_set_01','rock03','rock1',420],['rock_moss_set_01','rock04','rock2',520],['rock_moss_set_01','rock06','rock3',480],
 ['rock_moss_set_02','rock09','stone0',260],['rock_moss_set_02','rock11','stone1',300],['rock_moss_set_02','rock12','stone2',260],
 ['fern_02','fern_02_a','fern0',784],['fern_02','fern_02_d','fern1',816],['fern_02','fern_02_c','fern2',1100],
 ['weed_plant_02','_c_','weed0',420],['weed_plant_02','_a_','weed1',520],['dandelion_01','_c_','flower0',420],['dandelion_01','_e_','flower1',420],
 ['tree_stump_01','stump','stump',900],['dead_tree_trunk','trunk','log',700],['street_lamp_01','street_lamp_01','lamp',2200]];
const TEX={rock_moss_set_01:512,rock_moss_set_02:512,fern_02:512,weed_plant_02:512,dandelion_01:256,tree_stump_01:512,dead_tree_trunk:512,street_lamp_01:512};
for(const [src,part,name,tris] of PICK){
 const d=await io.read(`${RAW}/${src}/m.gltf`);const node=d.getRoot().listNodes().find(n=>n.getMesh()&&n.getName().includes(part));const prim=node.getMesh().listPrimitives()[0];
 for(const m of d.getRoot().listMeshes())if(m!==node.getMesh())m.dispose();for(const p of node.getMesh().listPrimitives())if(p!==prim)p.dispose();
 const leafy=/fern|weed|flower/.test(name);const n0=prim.getIndices().getCount()/3;
 if(leafy) await d.transform(weld()); else {await d.transform(weld());}
 if(n0>tris) await d.transform(simplify({simplifier:MeshoptSimplifier,ratio:tris/n0,error:leafy?.2:.08,lockBorder:false}));
 const P=prim.getAttribute('POSITION'),N=prim.getAttribute('NORMAL'),U=prim.getAttribute('TEXCOORD_0'),I=prim.getIndices();
 // stand it on the ground, centred
 const a=P.getArray().slice();let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(let i=0;i<a.length;i+=3)for(let k=0;k<3;k++){mn[k]=Math.min(mn[k],a[i+k]);mx[k]=Math.max(mx[k],a[i+k])}
 for(let i=0;i<a.length;i+=3){a[i]-=(mn[0]+mx[0])/2;a[i+1]-=mn[1];a[i+2]-=(mn[2]+mx[2])/2}
 const buf=doc.getRoot().listBuffers()[0];const acc=(t,x)=>doc.createAccessor().setType(t).setArray(x).setBuffer(buf);
 const p=doc.createPrimitive().setAttribute('POSITION',acc('VEC3',a)).setAttribute('NORMAL',acc('VEC3',new Float32Array(N.getArray()))).setAttribute('TEXCOORD_0',acc('VEC2',new Float32Array(U.getArray()))).setIndices(acc('SCALAR',new Uint16Array(I.getArray())));
 scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p)));
 console.log(name,n0,'→',I.getCount()/3,'size',mx.map((v,k)=>+(v-mn[k]).toFixed(2)).join('×'));
}
await doc.transform(dedup(),prune());doc.createExtension(KHRMeshQuantization).setRequired(true);await doc.transform(quantize({quantizePosition:14,quantizeNormal:8,quantizeTexcoord:12}),unpartition());
await io.write(`${OUT}/plants-rocks.glb`,doc);
for(const [k,s] of Object.entries(TEX)){const t=`${RAW}/${k}/textures/${k}_diff_1k.jpg`;const o=`${OUT}/${k.replace(/_0\d$/,m=>m[2])}`;
 const cut=['fern_02','weed_plant_02','dandelion_01'].includes(k);let im=sharp(t).resize(s,s);
 if(cut){const al=await sharp(`${RAW}/${k}/alpha.jpg`).resize(s,s).extractChannel(0).toBuffer();im=sharp(await im.toBuffer()).joinChannel(al)}
 await im.webp({quality:82,alphaQuality:90,exact:true}).toFile(o+'-color.webp');
 if(!cut) await sharp(t.replace('_diff_','_nor_gl_')).resize(s,s).webp({quality:85}).toFile(o+'-normal.webp');}

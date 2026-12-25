// Scanned cliffs and boulder of the Temporal Peaks → one small GLB + small textures (Poly Haven, CC0).
import {NodeIO,Document} from '@gltf-transform/core';import {KHRONOS_EXTENSIONS,KHRMeshQuantization} from '@gltf-transform/extensions';import {weld,simplify,quantize,dedup,prune,unpartition} from '@gltf-transform/functions';import {MeshoptSimplifier} from 'meshoptimizer';import sharp from 'sharp';
const [,,RAW,OUT]=process.argv;await MeshoptSimplifier.ready;
const io=new NodeIO().registerExtensions(KHRONOS_EXTENSIONS);const doc=new Document();doc.createBuffer();const scene=doc.createScene();
for(const [src,name,tris] of [['mountainside','cliff0',2600],['rock_face_02','cliff1',1900],['rock_face_01','cliff2',1900],['namaqualand_boulder_04','boulder0',900]]){
 const d=await io.read(`${RAW}/${src}/m.gltf`);const meshes=d.getRoot().listMeshes();const prim=meshes[0].listPrimitives()[0];
 console.log(src,meshes.length,meshes[0].listPrimitives().length,d.getRoot().listNodes().map(n=>n.getName()+n.getRotation().map(v=>v.toFixed(2))).slice(0,3).join('|'));
 for(const m of meshes.slice(1))m.dispose();
 await d.transform(weld());const n0=prim.getIndices().getCount()/3;
 await d.transform(simplify({simplifier:MeshoptSimplifier,ratio:tris/n0,error:.2,lockBorder:false}));
 const P=prim.getAttribute('POSITION'),N=prim.getAttribute('NORMAL'),U=prim.getAttribute('TEXCOORD_0'),I=prim.getIndices();
 const a=P.getArray().slice();let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(let i=0;i<a.length;i+=3)for(let k=0;k<3;k++){mn[k]=Math.min(mn[k],a[i+k]);mx[k]=Math.max(mx[k],a[i+k])}
 for(let i=0;i<a.length;i+=3){a[i]-=(mn[0]+mx[0])/2;a[i+1]-=mn[1];a[i+2]-=(mn[2]+mx[2])/2}
 const nn=N.getArray();let s=[0,0,0];for(let i=0;i<nn.length;i+=3)for(let k=0;k<3;k++)s[k]+=nn[i+k];
 const buf=doc.getRoot().listBuffers()[0];const acc=(t,x)=>doc.createAccessor().setType(t).setArray(x).setBuffer(buf);
 const p=doc.createPrimitive().setAttribute('POSITION',acc('VEC3',a)).setAttribute('NORMAL',acc('VEC3',new Float32Array(nn))).setAttribute('TEXCOORD_0',acc('VEC2',new Float32Array(U.getArray()))).setIndices(acc('SCALAR',new Uint16Array(I.getArray())));
 scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p)));
 console.log(name,n0,'→',I.getCount()/3,'size',mx.map((v,k)=>+(v-mn[k]).toFixed(2)).join('×'),'faces',s.map(v=>(v/(nn.length/3)).toFixed(2)).join());
 const t=`${RAW}/${src}/textures/${src}`;
 const o={cliff0:'cliffA',cliff1:'cliffB',cliff2:'cliffC',boulder0:'boulderA'}[name], px=name==='cliff0'?1024:512;
 // grey mountain stone in daylight, keeping a little of its own colour: the rock's own mean goes to 128
 const raw=await sharp(t+'_diff_1k.jpg').resize(64,64).greyscale().raw().toBuffer();const lit=[...raw].filter(v=>v>12);const gain=128/(lit.reduce((a,b)=>a+b,0)/lit.length);
 await sharp(t+'_diff_1k.jpg').resize(px,px).modulate({saturation:.22}).linear(gain*.85,18).webp({quality:82}).toFile(`${OUT}/${o}-color.webp`);
 // the empty part of the picture is black: fill it from the rock around, or the edges go dark
 {const f=`${OUT}/${o}-color.webp`;const {data,info}=await sharp(f).removeAlpha().raw().toBuffer({resolveWithObject:true});const n=info.width;const src=await sharp(t+'_diff_1k.jpg').resize(px,px).removeAlpha().raw().toBuffer();
  const ok=new Uint8Array(n*n);let c=0;for(let i=0;i<n*n;i++){ok[i]=src[i*3]+src[i*3+1]+src[i*3+2]>30?1:0;c+=ok[i]}
  for(let pass=0;pass<n&&c<n*n;pass++){const add=[];for(let i=0;i<n*n;i++)if(!ok[i]){const x=i%n,y=(i/n)|0;for(const [u,v] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(u>=0&&v>=0&&u<n&&v<n&&ok[v*n+u]){add.push([i,v*n+u]);break}}if(!add.length)break;for(const [i,j] of add){for(let k=0;k<3;k++)data[i*3+k]=data[j*3+k]}for(const [i] of add){ok[i]=1;c++}}
  await sharp(data,{raw:{width:n,height:n,channels:3}}).webp({quality:82}).toFile(f)}
 await sharp(t+'_nor_gl_1k.jpg').resize(px,px).webp({quality:85}).toFile(`${OUT}/${o}-normal.webp`);
}
await doc.transform(dedup(),prune());doc.createExtension(KHRMeshQuantization).setRequired(true);await doc.transform(quantize({quantizePosition:14,quantizeNormal:8,quantizeTexcoord:12}),unpartition());
await io.write(`${OUT}/peaks-rocks.glb`,doc);

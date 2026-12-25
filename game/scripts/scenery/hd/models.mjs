// Scanned trees, rocks and forest litter → GLBs for the HD scenery (see docs/ASSET_MANIFEST.md).
import {createRequire} from 'node:module';const rq=createRequire(process.cwd()+'/package.json');
let G;const imp=async n=>{try{return await import(rq.resolve(n))}catch{return import(n)}};
const {NodeIO,Document}=await imp('@gltf-transform/core');const {KHRONOS_EXTENSIONS,KHRMeshQuantization}=await imp('@gltf-transform/extensions');const {weld,simplify,quantize,prune,unpartition}=await imp('@gltf-transform/functions');const {MeshoptSimplifier}=await imp('meshoptimizer');
const [,,OUT,...which]=process.argv;await MeshoptSimplifier.ready;const io=new NodeIO().registerExtensions(KHRONOS_EXTENSIONS);
const SETS={
 trees:[['tree_small_02','LOD0','oakTrunk',5200,/trunk/,1],['tree_small_02','LOD0','oakLimbs',5200,/branch/,1],['island_tree_01','LOD0','oldTrunk',6000,/island_tree_01$/,1],['island_tree_01','LOD0','oldLimbs',5200,/branch/,1],['island_tree_02','LOD0','bentTrunk',6000,/island_tree_02$/,1],['island_tree_02','LOD0','bentLimbs',4600,/branch/,1]],
 land:[['rock_moss_set_01','rock01','rock0',2600],['rock_moss_set_01','rock03','rock1',2200],['rock_moss_set_01','rock04','rock2',2600],['rock_moss_set_01','rock06','rock3',2400],
  ['rock_moss_set_02','rock09','stone0',900],['rock_moss_set_02','rock11','stone1',900],['rock_moss_set_02','rock12','stone2',900],
  ['dry_branches_medium_01','01_a','branch0',900],['dry_branches_medium_01','01_b','branch1',900],['dry_branches_medium_01','01_c','branch2',900],['bark_debris_01','01_b','bark0',500],['bark_debris_01','01_d','bark1',500],
  ['tree_stump_02','stump','stump2',3000],['dead_tree_trunk_02','trunk','log2',3600],['tree_stump_01','stump','stump',2600],['dead_tree_trunk','trunk','log',2600],
  ['fern_02','fern_02_a','fern0',784],['fern_02','fern_02_d','fern1',816],['fern_02','fern_02_c','fern2',2248]]};
for(const set of which){const doc=new Document();doc.createBuffer();const scene=doc.createScene();
 for(const [src,part,name,tris,mat] of SETS[set]){
  const d=await io.read(`raw/${src}/m.gltf`);const node=d.getRoot().listNodes().find(n=>n.getMesh()&&n.getName().includes(part));let prims=node.getMesh().listPrimitives();
  const all=new Float32Array(0);let y0=0,cx=0,cz=0;
  const prim=mat?prims.find(p=>mat.test(p.getMaterial().getName())):prims[0];if(!prim){console.log(name,'?',prims.map(p=>p.getMaterial().getName()));continue}
  if(mat){const tr=prims.find(p=>/trunk|island_tree_0\d$/.test(p.getMaterial().getName())).getAttribute('POSITION').getArray();let mn=1e9;for(let i=1;i<tr.length;i+=3)mn=Math.min(mn,tr[i]);y0=mn;let n=0;for(let i=0;i<tr.length;i+=3)if(tr[i+1]<mn+.5){cx+=tr[i];cz+=tr[i+2];n++}cx/=n;cz/=n}
  for(const m of d.getRoot().listMeshes())if(m!==node.getMesh())m.dispose();for(const p of prims)if(p!==prim)p.dispose();
  const n0=prim.getIndices().getCount()/3;await d.transform(weld());if(n0>tris)await d.transform(simplify({simplifier:MeshoptSimplifier,ratio:tris/n0,error:/fern/.test(name)?.2:.05,lockBorder:false}));
  const a=prim.getAttribute('POSITION').getArray().slice();let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(let i=0;i<a.length;i+=3)for(let k=0;k<3;k++){mn[k]=Math.min(mn[k],a[i+k]);mx[k]=Math.max(mx[k],a[i+k])}
  const o=mat?[cx,y0,cz]:[(mn[0]+mx[0])/2,mn[1],(mn[2]+mx[2])/2];for(let i=0;i<a.length;i++)a[i]-=o[i%3];
  const buf=doc.getRoot().listBuffers()[0],acc=(t,x)=>doc.createAccessor().setType(t).setArray(x).setBuffer(buf),I=prim.getIndices().getArray();
  const p=doc.createPrimitive().setAttribute('POSITION',acc('VEC3',a)).setAttribute('NORMAL',acc('VEC3',new Float32Array(prim.getAttribute('NORMAL').getArray()))).setAttribute('TEXCOORD_0',acc('VEC2',new Float32Array(prim.getAttribute('TEXCOORD_0').getArray()))).setIndices(acc('SCALAR',a.length/3>65535?new Uint32Array(I):new Uint16Array(I)));
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p)));console.log(name,n0,'→',I.length/3,mx.map((v,k)=>+(v-mn[k]).toFixed(2)).join('×'),'origin',o.map(v=>+v.toFixed(2)).join());}
 await doc.transform(prune());doc.createExtension(KHRMeshQuantization).setRequired(true);await doc.transform(quantize({quantizePosition:16,quantizeNormal:10,quantizeTexcoord:14}),unpartition());await io.write(`${OUT}/${set}.glb`,doc);}

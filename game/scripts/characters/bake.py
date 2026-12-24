# Give a slim rigged character a fresh texture layout (more room for the face) and bake the full-detail model onto it.
# bake.py RAW.glb RIGGED.glb OUTPREFIX [REFERENCE.png]  -> OUTPREFIX.{base,nrm,mr}.png and OUTPREFIX.uv.bin
import sys,json; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from glb import G; import numpy as np, cv2, xatlas, open3d as o3d
from scipy.ndimage import distance_transform_edt as edt
RAW,RIG,OUT=sys.argv[1:4]; REF=sys.argv[4] if len(sys.argv)>4 else None; R=2048
unit=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def tangents(P,UV,F): # per triangle dP/du and -dP/dv (glTF: green is up)
    e1,e2=P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]; d1,d2=UV[F[:,1]]-UV[F[:,0]],UV[F[:,2]]-UV[F[:,0]]; r=d1[:,0]*d2[:,1]-d2[:,0]*d1[:,1]; s=np.where(r<0,-1,1)[:,None]
    return unit((e1*d2[:,1:2]-e2*d1[:,1:2])*s),-unit((e2*d1[:,0:1]-e1*d2[:,0:1])*s)
def tex(g,ref):
    j=g.j; v=j['bufferViews'][j['images'][j['textures'][ref['index']]['source']]['bufferView']]; return cv2.imdecode(np.frombuffer(g.b,np.uint8,v['byteLength'],v.get('byteOffset',0)),cv2.IMREAD_COLOR)
def samp(im,uv): return cv2.remap(im,(uv[:,0]*im.shape[1]-.5).astype(np.float32).reshape(-1,1)[None].reshape(-1,1),(uv[:,1]*im.shape[0]-.5).astype(np.float32).reshape(-1,1),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).reshape(-1,3) if len(uv)<32000 else np.concatenate([samp(im,uv[i:i+31000]) for i in range(0,len(uv),31000)])
# --- low mesh
g=G(RIG); j=g.j; p=j['meshes'][0]['primitives'][0]; A=p['attributes']; P=g.acc(A['POSITION']).astype(np.float64); N=unit(g.acc(A['NORMAL']).astype(np.float64)); F=g.acc(p['indices'])[:,0].astype(np.int64).reshape(-1,3)
sk=j['skins'][0]; nm=[j['nodes'][k]['name'] for k in sk['joints']]; hb=np.linalg.inv(g.acc(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)[nm.index('Head')])[:3,3]
_,first,inv=np.unique(np.round(P,5),axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); W=inv[F]; W=W[(W[:,0]!=W[:,1])&(W[:,1]!=W[:,2])&(W[:,0]!=W[:,2])]; wp,wn=P[first],N[first]
c=wp[W].mean(1); up=c[:,1]>hb[1]-.03; face=up&(c[:,2]>hb[2]+.035)&(abs(c[:,0]-hb[0])<.075)&(c[:,1]<hb[1]+.2)
at=xatlas.Atlas(); groups=[(face,2.1),(up&~face,1.15),(~up,1.0)]; parts=[]
for m,s in groups:
    f=W[m]; u,ii=np.unique(f,return_inverse=True); parts.append(u); at.add_mesh((wp[u]*s).astype(np.float32),ii.reshape(-1,3).astype(np.uint32))
po=xatlas.PackOptions(); po.resolution=R; po.padding=5; po.bilinear=True; po.create_image=False; co=xatlas.ChartOptions(); co.max_iterations=3
at.generate(co,po); vm,ix,uv=[],[],[]; grp=[]; n0=0
for k,u in enumerate(parts):
    a,b,t=at[k]; vm.append(first[u[a]]); ix.append(b.astype(np.int64)+n0); uv.append(t); grp+= [k]*len(b); n0+=len(a)
vm,ix,uv,grp=np.concatenate(vm),np.concatenate(ix),np.concatenate(uv).astype(np.float64),np.array(grp)
print(OUT.split('/')[-1],'charts',at.chart_count,'atlas',at.width,at.height,'use',round(at.utilization,2) if not isinstance(at.utilization,(list,np.ndarray)) else at.utilization,'verts',len(vm),flush=True)
# --- high mesh, normalised like slim.mjs
h=G(RAW); q=h.j['meshes'][0]['primitives'][0]; HA=q['attributes']; HP=h.acc(HA['POSITION']).astype(np.float64); lo,hi=HP.min(0),HP.max(0); s=P[:,1].max()/(hi[1]-lo[1]); HP=(HP-[(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2])*s
HN=unit(h.acc(HA['NORMAL']).astype(np.float64)); HUV=h.acc(HA['TEXCOORD_0']).astype(np.float64); HF=h.acc(q['indices'])[:,0].astype(np.int64).reshape(-1,3); HT,HB=tangents(HP,HUV,HF)
sc=o3d.t.geometry.RaycastingScene(nthreads=2); sc.add_triangles(o3d.core.Tensor(HP.astype(np.float32)),o3d.core.Tensor(HF.astype(np.uint32)))
# --- rasterise the new layout
tri=np.full((R,R),-1,np.int32); uvp=uv[ix]*R; 
for k in range(len(ix)): cv2.fillConvexPoly(tri,np.round(uvp[k]*16-8).astype(np.int32),int(k),cv2.LINE_8,4)
y,x=np.nonzero(tri>=0); t=tri[y,x]; pt=np.c_[x+.5,y+.5]; a,b,cc=uvp[t,0],uvp[t,1],uvp[t,2]; d=(b[:,0]-a[:,0])*(cc[:,1]-a[:,1])-(cc[:,0]-a[:,0])*(b[:,1]-a[:,1]); d=np.where(abs(d)<1e-9,1e-9,d)
v=((pt[:,0]-a[:,0])*(cc[:,1]-a[:,1])-(cc[:,0]-a[:,0])*(pt[:,1]-a[:,1]))/d; w=((b[:,0]-a[:,0])*(pt[:,1]-a[:,1])-(pt[:,0]-a[:,0])*(b[:,1]-a[:,1]))/d; bc=np.clip(np.c_[1-v-w,v,w],0,1); bc/=bc.sum(1,keepdims=True)
mix=lambda X,f:(X[f]*bc[:,:,None]).sum(1); LP=P[vm]; LN=N[vm]; LT,LB=tangents(LP,uv,ix); pp=mix(LP,ix[t]); pn=unit(mix(LN,ix[t]))
# look for the detailed surface along the normal first (both ways), then the nearest point
r=sc.cast_rays(o3d.core.Tensor(np.c_[pp+pn*.006,-pn].astype(np.float32))); dist=r['t_hit'].numpy()-.006; pid=r['primitive_ids'].numpy().astype(np.int64); puv=r['primitive_uvs'].numpy(); bad=~(abs(dist)<.008)
bad|=(np.einsum('ij,ij->i',unit(np.cross(HP[HF[np.where(bad,0,pid),1]]-HP[HF[np.where(bad,0,pid),0]],HP[HF[np.where(bad,0,pid),2]]-HP[HF[np.where(bad,0,pid),0]])),pn)<.1)
cl=sc.compute_closest_points(o3d.core.Tensor(pp[bad].astype(np.float32))); pid[bad]=cl['primitive_ids'].numpy(); puv[bad]=cl['primitive_uvs'].numpy()
hb3=np.c_[1-puv.sum(1),puv]; HM=lambda X:(X[HF[pid]]*hb3[:,:,None]).sum(1); hu=HM(HUV); mt=h.j['materials'][0]; pbr=mt['pbrMetallicRoughness']
base=samp(tex(h,pbr['baseColorTexture']),hu); mr=samp(tex(h,pbr['metallicRoughnessTexture']),hu); nt=samp(tex(h,mt['normalTexture']),hu)[:,::-1]/127.5-1
nw=unit(HT[pid]*nt[:,:1]+HB[pid]*nt[:,1:2]+unit(HM(HN))*nt[:,2:]); T=unit(LT[t]-pn*np.einsum('ij,ij->i',LT[t],pn)[:,None]); B=unit(LB[t]-pn*np.einsum('ij,ij->i',LB[t],pn)[:,None])
nl=np.c_[np.einsum('ij,ij->i',nw,T),np.einsum('ij,ij->i',nw,B),np.maximum(np.einsum('ij,ij->i',nw,pn),.15)]; nl=unit(nl)
# --- skin tone back to the reference picture (the 3D service bleaches it)
note=''
if REF:
    rf=cv2.imread(REF); mid=rf.shape[1]//2; bg=cv2.cvtColor(rf,cv2.COLOR_BGR2Lab).astype(int); m=(abs(bg-bg[5,5]).max(2)>14); m[:,:mid-400]=0; m[:,mid+400:]=0; top=np.nonzero(m.sum(1)>8)[0][0]
    lab=lambda a:cv2.cvtColor(a.astype(np.uint8).reshape(-1,1,3),cv2.COLOR_BGR2Lab).reshape(-1,3).astype(np.float64)
    q=lab(rf[top+170:top+330,mid-70:mid+70]); q=q[(q[:,1]>131)&(q[:,2]>131)&(q[:,0]>110)]; rs=np.median(q,0)+[30,2,4] # the picture is lit; a surface colour is lighter and a little warmer
    cheek=(grp[t]==0)&(pp[:,1]>hb[1]+.03)&(pp[:,1]<hb[1]+.07)&(abs(pp[:,0]-hb[0])<.045)&(pn[:,2]>.5); L=lab(base); bs=np.median(L[cheek],0)
    delta=rs-bs; dd=np.sqrt(((L[:,1:]-bs[1:])**2).sum(1)*1.0+((L[:,0]-bs[0])*.18)**2); k=np.clip(1.6-dd/9,0,1)[:,None]; k[grp[t]==0]=np.maximum(k[grp[t]==0],np.clip(1.5-abs(L[grp[t]==0][:,:1]-bs[0])/70,0,.75)*(L[grp[t]==0][:,1:2]>128))
    L2=np.clip(L+delta*k*.8,0,255); base=cv2.cvtColor(L2.astype(np.uint8).reshape(-1,1,3),cv2.COLOR_Lab2BGR).reshape(-1,3).astype(np.float64); note=f'skin {bs.round()} -> {rs.round()}'
def save(v,name,size):
    im=np.zeros((R,R,3),np.float32); im[y,x]=v; idx=edt(tri<0,return_distances=False,return_indices=True); im=im[idx[0],idx[1]]; cv2.imwrite(OUT+name,cv2.resize(im,(size,size),interpolation=cv2.INTER_AREA).clip(0,255).astype(np.uint8))
save(base,'.base.png',2048); save(mr,'.mr.png',1024); save(((nl+1)*127.5)[:,::-1],'.nrm.png',1024)
with open(OUT+'.uv.bin','wb') as f: np.array([len(vm),ix.size],np.uint32).tofile(f); vm.astype(np.uint32).tofile(f); ix.astype(np.uint32).ravel().tofile(f); uv.astype(np.float32).tofile(f)
print(OUT.split('/')[-1],'texels',len(t),'by nearest',round(bad.mean(),2),'median gap mm',round(float(np.median(abs(dist[~bad])))*1000,2),'normal z',nl[:,2].mean().round(2),note)

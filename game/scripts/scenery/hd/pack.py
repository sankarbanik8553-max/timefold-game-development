import sys,numpy as np
from PIL import Image
from scipy import ndimage as nd
from concurrent.futures import ProcessPoolExecutor
Image.MAX_IMAGE_PIXELS=None
B='./work/'; RAW=B+'raw/'; OUT=B+'png/'; C=B+'cards/'
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
srgb=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,0,None)**(1/2.4)-.055)
L=np.array([.2126,.7152,.0722],'f4')
K={'grass':('forrest_ground_01',.85,1),'soil':('forest_ground_04',.6,1),'moss':('rocky_terrain_02',.5,1),'rock':('mossy_rock',.6,1),'cliff':('rock_face_03',.45,1),'masonry':('medieval_blocks_03',.7,1),'paving':('monastery_stone_floor',.6,1),'bark':('bark_brown_02',.8,1),'metal':('rust_coarse_01',.7,1),'wood':('old_planks_02',.7,1),'snow':('snow_02',.3,.4),
 'litter':('leaves_forest_ground',.9,1),'path':('brown_mud_leaves_01',.9,1)}
def rd(p,m='RGB'): return np.asarray(Image.open(p).convert(m)).astype('f4')/255
def surf(k):
    s,keep,con=K[k]; d=lin(rd(f'{RAW}{s}/diffuse.jpg')); arm=rd(f'{RAW}{s}/arm.jpg'); d=d*(.35+.65*arm[...,0:1]); m=d.reshape(-1,3).mean(0)
    low=nd.gaussian_filter(d@L,180,mode='wrap')[...,None]; d=d/(low/low.mean())**.7
    rel=1+(d/m-1)*con; lum=1+(((d@L)/(m@L))[...,None]-1)*con
    out=np.clip((lum*(1-keep)+rel*keep)*.42,0,1)
    Image.fromarray((srgb(out)*255).round().astype('u1')).save(f'{OUT}{k}-color.png')
    Image.open(f'{RAW}{s}/nor_gl.jpg').convert('RGB').save(f'{OUT}{k}-normal.png')
    Image.fromarray((arm[...,1]*255).astype('u1')).convert('RGB').resize((1024,1024),Image.LANCZOS).save(f'{OUT}{k}-rough.png'); return k
def bleed(rgba,nor):
    a=np.asarray(rgba); solid=a[...,3]>140; i=nd.distance_transform_edt(~solid,return_distances=False,return_indices=True)
    c=np.where(solid[...,None],a[...,:3],a[...,:3][i[0],i[1]]); n=np.asarray(nor)[...,:3]; n=np.where(solid[...,None],n,n[i[0],i[1]])
    return np.dstack([c,a[...,3]]).astype('u1'),n.astype('u1')
def atlas(a):
    name,W,H,cells=a; c=Image.new('RGBA',(W,H)); n=Image.new('RGBA',(W,H))
    for f,x,y,w,h in cells:
        im,nm=[Image.open(f'{C}{f}_{s}.png').convert('RGBA') for s in 'cn']
        if f[0]=='l': b=im.getchannel('A').point(lambda v:255*(v>20)).getbbox(); im,nm=im.crop(b),nm.crop(b)
        if f[0]=='t': b=im.getchannel('A').point(lambda v:255*(v>20)).getbbox(); b=(b[0],b[1],b[2],im.height); im,nm=im.crop(b),nm.crop(b)
        if f[0] in 'lt':
            k=min((w-16)/im.width,(h-(16 if f[0]=='l' else 8))/im.height); z=(round(im.width*k),round(im.height*k)); im,nm=im.resize(z,Image.LANCZOS),nm.resize(z,Image.LANCZOS)
            px,py=x+(w-z[0])//2,(y+(h-z[1])//2 if f[0]=='l' else y+h-z[1]); print(f,z)
        else: im,nm=im.resize((w,h),Image.LANCZOS),nm.resize((w,h),Image.LANCZOS); px,py=x,y
        c.paste(im,(px,py)); n.paste(nm,(px,py))
    q,m=bleed(c,n); Image.fromarray(q,'RGBA').save(f'{OUT}{name}.png'); Image.fromarray(m).save(f'{OUT}{name}-normal.png'); return name
def skin(a):
    s,o,kind=a; d=lin(rd(f'{RAW}{s}/textures/{s}_diff_2k.jpg'))
    if kind=='rock' or kind=='log':
        m=d.reshape(-1,3).mean(0); lum=(d@L)[...,None]; keep,goal=(.45,.26) if kind=='rock' else (.8,.17); d=np.clip(lum/(m@L)*goal*np.array([1.03,1,.94])*(1-keep)+d/(m@L)*goal*keep,0,1)
    c=(srgb(np.clip(d*(1.5 if kind=='leaf' else 1),0,1))*255).round().astype('u1')
    if kind=='leaf':
        al=np.asarray(Image.open(f'{RAW}{s}/Alpha.png').convert('L').resize(c.shape[1::-1])); q,_=bleed(np.dstack([c,al]),c); Image.fromarray(q,'RGBA').save(f'{OUT}{o}-color.png')
    else: Image.fromarray(c).save(f'{OUT}{o}-color.png')
    Image.open(f'{RAW}{s}/textures/{s}_nor_gl_2k.jpg').convert('RGB').save(f'{OUT}{o}-normal.png'); return o
def limb(a):
    f,o=a; Image.open(f'{RAW}{f}_diff_2k.jpg').convert('RGB').save(f'{OUT}{o}-color.png'); Image.open(f'{RAW}{f}_nor_gl_2k.jpg').convert('RGB').save(f'{OUT}{o}-normal.png'); return o
if __name__=='__main__':
    A=[('leaves',2048,2048,[(f'l{i}',1024*(i%2),1024*(i//2),1024,1024) for i in range(4)]),('grass-cards',2048,2048,[(f'g{i}',0,512*i,2048,512) for i in range(4)]),('brush',2048,2048,[(f'b{i}',1024*(i%2),1024*(i//2),1024,1024) for i in range(4)]),('trees',4096,2048,[(f't{i}',0,0,0,0) for i in range(0)])]
    A[3]=('trees',4096,2048,[('t0',0,0,1024,2048),('t1',1024,0,1024,2048),('t2',2048,0,1024,2048),('t3',3072,0,1024,2048)])
    SK=[('rock_moss_set_01','rockA','rock'),('rock_moss_set_02','rockB','rock'),('fern_02','fern','leaf'),('tree_stump_01','stump','log'),('dead_tree_trunk','log','log'),('tree_stump_02','stump2','log'),('dead_tree_trunk_02','log2','log'),('dry_branches_medium_01','branch','log'),('bark_debris_01','barkbits','log')]
    LB=[('tree_small_02/textures/tree_small_02','oakTrunk'),('tree_small_02/textures/tree_small_02_branch','oakLimbs'),('island_tree_01/textures/island_tree_01','oldTrunk'),('island_tree_01/textures/island_tree_01_branches','oldLimbs'),('island_tree_02/textures/island_tree_02','bentTrunk'),('island_tree_02/textures/island_tree_02_branches','bentLimbs')]
    w=sys.argv[1]
    with ProcessPoolExecutor(3) as x:
        for f,l in {'s':[(surf,k) for k in K],'a':[(atlas,a) for a in A],'k':[(skin,a) for a in SK]+[(limb,a) for a in LB]}[w] and [(g,[v for h,v in {'s':[(surf,k) for k in K],'a':[(atlas,a) for a in A],'k':[(skin,a) for a in SK]+[(limb,a) for a in LB]}[w] if h is g]) for g in {'s':[surf],'a':[atlas],'k':[skin,limb]}[w]]: print(list(x.map(f,l)))

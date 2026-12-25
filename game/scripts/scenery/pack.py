import sys,numpy as np
from PIL import Image
from scipy import ndimage as nd
RAW,CARDS,OUT=sys.argv[1:4]
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
srgb=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,0,None)**(1/2.4)-.055)
L=np.array([.2126,.7152,.0722])
# kind: source, share of the scan's own colour kept, contrast
K={'grass':('forrest_ground_01',.8,1),'soil':('forest_ground_04',.6,1),'moss':('rocky_terrain_02',.5,1),'rock':('mossy_rock',.55,1),
   'cliff':('rock_face_03',.45,1),'masonry':('medieval_blocks_03',.7,1),'paving':('monastery_stone_floor',.6,1),'bark':('bark_brown_02',.8,1),
   'metal':('rust_coarse_01',.7,1),'wood':('old_planks_02',.7,1),'snow':('snow_02',.3,.4)}
def rd(p): return np.asarray(Image.open(p).convert('RGB')).astype(float)/255
for k,(s,keep,con) in K.items():
    d=lin(rd(f'{RAW}/{s}/diffuse.jpg')); ao=rd(f'{RAW}/{s}/arm.jpg')[...,0:1]
    d=d*(.35+.65*ao)                      # crevices darkened by the scan's own occlusion
    m=d.reshape(-1,3).mean(0)
    # even out slow light/dark drift so the repeat does not show
    low=nd.gaussian_filter((d@L),90,mode='wrap')[...,None]; d=d/(low/low.mean())**.7
    rel=d/m; lum=((d@L)/(m@L))[...,None]
    lum=1+(lum-1)*con; rel=1+(rel-1)*con
    out=np.clip((lum*(1-keep)+rel*keep)*.42,0,1)   # mean = .42 linear; the material colour gives the hue
    im=Image.fromarray((srgb(out)*255).round().astype('uint8')); im.save(f'{OUT}/{k}-color.webp',quality=80,method=6)
    n=Image.open(f'{RAW}/{s}/nor_gl.jpg').convert('RGB').resize((512,512),Image.LANCZOS); n.save(f'{OUT}/{k}-normal.webp',quality=88,method=6)
    r=Image.open(f'{RAW}/{s}/arm.jpg').convert('RGB').split()[1].resize((512,512),Image.LANCZOS); r.convert('RGB').save(f'{OUT}/{k}-rough.webp',quality=75,method=6)
    print(k,'mean colour #%02x%02x%02x'%tuple(int(v*255) for v in srgb(m)))
def bleed(im):
    a=np.asarray(im).astype(float); solid=a[...,3]>140
    i=nd.distance_transform_edt(~solid,return_distances=False,return_indices=True)
    rgb=a[...,:3][i[0],i[1]]; mix=(a[...,3:]/255); rgb=np.where(solid[...,None],a[...,:3],rgb)
    return Image.fromarray(np.dstack([rgb,a[...,3]]).astype('uint8'),'RGBA')
def crop(n):
    im=Image.open(f'{CARDS}/{n}.png').convert('RGBA'); return im.crop(im.getchannel('A').point(lambda v:255*(v>20)).getbbox())
def level(im,g):  # the plants' photographs are dark: lift them to daylight albedo
    a=np.asarray(im).astype(float); a[...,:3]=np.clip(a[...,:3]*g,0,255); return Image.fromarray(a.astype('uint8'),'RGBA')
at=Image.new('RGBA',(1024,1024))
for i in range(4):
    im=crop(f't{i}').resize((496,496),Image.LANCZOS); at.paste(im,(8+512*(i%2),8+512*(i//2)))
level(bleed(at),1.6).save(f'{OUT}/leaves.webp',quality=84,method=6,exact=True)
at=Image.new('RGBA',(1024,1024))
for i in range(2):
    im=Image.open(f'{CARDS}/g{i+1}.png').convert('RGBA').resize((1024,512),Image.LANCZOS); at.paste(im,(0,512*i))
level(bleed(at),2.1).save(f'{OUT}/grass-cards.webp',quality=84,method=6,exact=True)
at=Image.new('RGBA',(1024,704))
a=crop('tree'); a.thumbnail((440,698)); b=crop('jac'); b.thumbnail((504,698))
at.paste(a,(256-a.width//2,704-a.height)); at.paste(b,(768-b.width//2,704-b.height)); print('trees',a.size,b.size)
level(bleed(at),1.45).save(f'{OUT}/trees.webp',quality=82,method=6,exact=True)
# loose rocks: neutral daylight stone (the region tints it)
for a,b in (('rock_moss_set_01','rockA'),('rock_moss_set_02','rockB'),('tree_stump_01','stump'),('dead_tree_trunk','log')):
    d=lin(rd(f'{RAW}/{a}/textures/{a}_diff_1k.jpg')); m=d.reshape(-1,3).mean(0); lum=(d@L)[...,None]
    keep=.45 if b[0]=='r' else .8; goal=.26 if b[0]=='r' else .17
    grey=lum/(m@L)*goal*np.array([1.03,1.0,.94]); own=d/(m@L)*goal
    out=np.clip(grey*(1-keep)+own*keep,0,1)
    Image.fromarray((srgb(out)*255).round().astype('uint8')).resize((512,512),Image.LANCZOS).save(f'{OUT}/{b}-color.webp',quality=82,method=6)
for f,g in (('fern',1.55),('weed',1.5),('flower',1.35)):
    p={'fern':'fern_02','weed':'weed_plant_02','flower':'dandelion_01'}[f]
    im=Image.open(f'{RAW}/{p}/textures/{p}_diff_1k.jpg').convert('RGB'); im.putalpha(Image.open(f'{RAW}/{p}/alpha.jpg').convert('L').resize(im.size))
    level(bleed(im),g).resize((512,512),Image.LANCZOS).save(f'{OUT}/{f}-color.webp',quality=82,method=6,exact=True)

import json,subprocess,os,sys
from concurrent.futures import ThreadPoolExecutor
R='./work/raw/'
def get(u,o):
    os.makedirs(os.path.dirname(o),exist_ok=True)
    if not os.path.exists(o) or not os.path.getsize(o): subprocess.run(['curl','-sfL','--retry','3','-m','300','-A','asset-fetch','-o',o,u])
def files(k):
    get('https://api.polyhaven.com/files/'+k,R+k+'/_files.json'); return json.load(open(R+k+'/_files.json'))
res=sys.argv[1]; jobs=[]
for k in sys.argv[2].split():
    f=files(k)
    for want in (('Diffuse','diffuse','diff','diff_png','col_1','coll1'),('nor_gl',),('arm',),('Displacement',)):
        for w in want:
            if w in f:
                r=res if res in f[w] else '2k'; v=f[w][r]; e='jpg' if 'jpg' in v else 'png'
                jobs.append((v[e]['url'],R+k+'/'+want[0].lower()+'.'+e)); break
        else:
            if want[0]!='Displacement': print(k,'missing',want[0],list(f)[:14])
def model(k):
    f=files(k)['gltf']; r=res if res in f else '1k'; v=f[r]['gltf']; o=[(v['url'],R+k+'/m.gltf')]
    return o+[(x['url'],R+k+'/'+p) for p,x in v['include'].items()]
with ThreadPoolExecutor(8) as x: ms=list(x.map(model,sys.argv[3].split()))
for m in ms: jobs+=m
with ThreadPoolExecutor(12) as x: list(x.map(lambda j:get(*j),jobs))
print(len(jobs),'files')
for k in sys.argv[3].split():
    g=json.load(open(R+k+'/m.gltf')); a=g['accessors']
    print(k,[(n.get('name'),sum(a[p['indices']]['count']//3 for p in g['meshes'][n['mesh']]['primitives'])) for n in g['nodes'] if 'mesh' in n][:14],[m['name']+('/'+m.get('alphaMode','')) for m in g['materials']])

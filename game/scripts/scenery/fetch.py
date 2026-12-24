import json,subprocess,sys,os
from concurrent.futures import ThreadPoolExecutor
R=os.path.join(os.getcwd(),'raw','')  # downloads land in ./raw (work in an empty folder, not in the repo)
def get(u,o):
    os.makedirs(os.path.dirname(o),exist_ok=True)
    if not os.path.exists(o): subprocess.run(['curl','-sf','-m','180','-o',o,u],check=False)
def files(k):
    get('https://api.polyhaven.com/files/'+k,R+k+'/_files.json'); return json.load(open(R+k+'/_files.json'))
jobs=[]
for k in sys.argv[1].split():
    f=files(k)
    for want in (('Diffuse','diffuse','diff'),('nor_gl',),('Rough','rough'),('arm',)):
        for w in want:
            if w in f:
                res='1k'; v=f[w][res]; e='jpg' if 'jpg' in v else 'png'
                jobs.append((v[e]['url'],R+k+'/'+want[0].lower()+'.'+e)); break
for k in sys.argv[2].split():
    f=files(k)['gltf']['1k']['gltf']
    jobs.append((f['url'],R+k+'/m.gltf'))
    for p,v in f['include'].items(): jobs.append((v['url'],R+k+'/'+p))
with ThreadPoolExecutor(12) as x: list(x.map(lambda j:get(*j),jobs))

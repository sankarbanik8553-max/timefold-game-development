"""Turn the picked ElevenLabs takes into the game's audio files.

Usage: python3 -I scripts/audio/process-elevenlabs.py <out dir, e.g. public/audio>
Run from a folder holding the downloaded takes as takes/<name>-<n>-<generationId>.mp3
(music-<id>.mp3, amb-<id>.mp3, fieldOn-<id>.mp3, fieldOff-<id>.mp3).
Needs ffmpeg and numpy. See docs/ASSET_MANIFEST.md for the picks and edits.
"""
import subprocess,numpy as np,json,os,sys
SR=44100
OUT=sys.argv[1]
def load(f,ch):
    raw=subprocess.run(['ffmpeg','-v','error','-i',f,'-ac',str(ch),'-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
    x=np.frombuffer(raw,dtype=np.float32).copy()
    return x.reshape(-1,ch)
def enc(x,path,ch,br):
    os.makedirs(os.path.dirname(path),exist_ok=True)
    p=subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac',str(ch),'-i','-','-c:a','libmp3lame','-b:a',br,path],input=x.astype(np.float32).tobytes())
    assert p.returncode==0
picks={
 'jump':'jump-1-yFXG8qY5EeHRBHfQmAiH','land':'land-3-mZv8Mnmcmy6RppP545Tx',
 'shiftPast':'shiftPast-3-svenBrJEWV6lAHBLfZ8p','shiftPresent':'shiftPresent-1-HepOoVud9VjD7gkwZnaA',
 'deny':'deny-3-NgSdwfOzhdzkTZR9byYs','checkpoint':'checkpoint-2-NZqDBZsKYVNSNiGScHnk',
 'solve':'solve-3-QxckdAJfsuu1ROGYh09G','ui':'ui-2-oir9Nm8xpIefGQmhSO92',
 'echoOn':'echoOn-2-IDnrfIGE0WJohhOqM3Ps','echoOff':'echoOff-3-HRh3gylXCKu4YRFgkwVP',
 'awaken':'awaken-1-VAxNHFlu9oUHHXYG6kus','stone':'stone-1-QV7u38zHTtb7sY9MQrA9',
 'wrong':'wrong-2-00TDowUjUdPqtDrrGw6K','door':'door-1-rCftIKg3YazgzyME36q6',
 'collect':'collect-2-nXHU2XafY8vQuPKaKNaB','dormant':'dormant-3-SKGiGtLOo0FMBErNQPF1',
 'switch':'switch-2-r6sLyIKsr7mOvvuU6QVt','recruit':'recruit-1-c1ebzctcPwRXR8PNPzIk',
 'grow':'grow-2-ttI6OAFJLTUbUWjjuon6','power':'power-1-TaOV9EyS0P9k9i19aduW',
 'fieldOn':'fieldOn-59AlEy77BsT0eu9wbLL7','fieldOff':'fieldOff-d1zuoeMWD9l7Nk2wTNtm',
}
REVERSE={'shiftPast','shiftPresent'}
log={}
for name,stem in picks.items():
    x=load(f'takes/{stem}.mp3',1)[:,0]
    if name in REVERSE: x=x[::-1].copy()
    pk=np.abs(x).max()
    act=np.where(np.abs(x)>pk*0.02)[0]
    a=max(0,act[0]-int(0.004*SR)); b=min(len(x),act[-1]+int(0.06*SR))
    x=x[a:b]
    # loudness: RMS over active part -> -18 dBFS, then cap peak at -1 dBFS
    actv=x[np.abs(x)>np.abs(x).max()*0.05]
    rms=np.sqrt((actv**2).mean()); g=10**(-18/20)/rms
    g=min(g,0.891/np.abs(x).max()); x=x*g
    fi=int(0.003*SR); fo=int(min(0.05,len(x)/SR/4)*SR)
    x[:fi]*=np.linspace(0,1,fi); x[-fo:]*=np.linspace(1,0,fo)
    enc(x,f'{OUT}/sfx/{name}.mp3',1,'96k')
    log[name]=dict(source=stem.split('-')[-1],trim_start_s=round(a/SR,3),dur_s=round(len(x)/SR,2),gain_db=round(20*np.log10(g),1),reversed=name in REVERSE)
# music: stereo, peak -1 dBFS, untouched otherwise
# replaced on 2026-12-23 by adventure-theme.mp3 and battle-theme.mp3 (see ASSET_MANIFEST.md)
m=load('takes/music-a0MiNo7U7DP2lKdBdBVW.mp3',2); g=0.891/np.abs(m).max(); enc(m*g,f'{OUT}/music/forest-theme.mp3',2,'128k')
log['music']=dict(source='a0MiNo7U7DP2lKdBdBVW',dur_s=round(len(m)/SR,2),gain_db=round(20*np.log10(g),1))
am=load('takes/amb-0YV5ko0xSvfXdahKoAWU.mp3',2); r=np.sqrt((am**2).mean()); g=min(10**(-24/20)/r,0.891/np.abs(am).max()); enc(am*g,f'{OUT}/ambience/forest-loop.mp3',2,'96k')
log['ambience']=dict(source='0YV5ko0xSvfXdahKoAWU',dur_s=round(len(am)/SR,2),gain_db=round(20*np.log10(g),1))
json.dump(log,default=float,fp=open('process-log.json','w'),indent=1)
for k,v in log.items(): print(k.ljust(13),v)

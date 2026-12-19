"""Verify each composition and build a portable tagged edition."""
import json
import subprocess as sp
from pathlib import Path
import zipfile
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from render import OUT, RATE, BASE


def verify(i):
    m=json.loads((OUT/f'{i}.json').read_text())
    assert m['worst']*1.50 < .96
    assert {l['role'] for l in m['lines']}=={'low','high','names'}
    assert all(len(v)==1920 for v in m['amp'])
    for v in m['amp']:
        assert max(v)>0
    t=m['turn']
    path=next(l['path'] for l in m['lines'] if l['role']=='high' and l['start']<=t<=l['end'])
    u=next(j for j,(a,c) in enumerate(path) if abs(a-t)<.02 and abs(c-1310)<.1)
    v=next(j for j,(a,c) in enumerate(path) if j>u and abs(c-1200)<.1)
    x=np.memmap(OUT/f'{i}-high.raw','<f4','r').reshape(-1,2)
    def hz(a,b):
        y=x[int(a*RATE):int(b*RATE)].mean(axis=1)
        z=abs(np.fft.rfft(np.hanning(len(y))*y,RATE*20))
        return (8000+np.argmax(z[8000:10000]))/20
    high=hz(t,min(t+2.3,path[v-1][0]))
    home=hz(path[v][0],path[v][0]+2)
    assert abs(high-2*BASE*2**(110/1200))<.4 and abs(home-2*BASE)<.4
    print(i,m['title'],len(m['scenes']),len(m['lines']), high,home,round(1200*np.log2(high/home),2),'cents',flush=True)
    for ext in ['wav','m4a']:
        data=json.loads(sp.check_output(['ffprobe','-v','error','-show_streams','-of','json',OUT/f'{i}.{ext}']))
        s=data['streams'][0]
        assert (int(s['sample_rate']),s['channels'],float(s['duration']))==(48000,2,480)
    return m


def publish(i):
    m=json.loads((OUT/f'{i}.json').read_text())
    dest=OUT/f'{i}.m4a'
    if not dest.exists() or dest.stat().st_mtime<(OUT/f'{i}.json').stat().st_mtime or dest.stat().st_mtime<(OUT/f'{i}.wav').stat().st_mtime:
        sp.run(['ffmpeg','-y','-v','error','-i',OUT/f'{i}.wav','-c:a','aac','-b:a','256k',
                '-metadata','album=Conversations','-metadata','artist=Sonic Laboratory',
                '-metadata','title='+m['title'],'-metadata','track='+str(int(i))+'/8',
                '-metadata','comment='+m['story'],'-movflags','+faststart',dest],check=True)
    return verify(i)


if __name__=='__main__':
    with ThreadPoolExecutor(3) as pool:
        album=list(pool.map(publish,[f'{i:02}' for i in range(1,9)]))
    with zipfile.ZipFile(OUT/'Conversations.zip','w') as albumzip:
        for m in album:
            albumzip.write(OUT/(m['id']+'.m4a'),m['id']+' '+m['title']+'.m4a')
    print('Scenes',sum(len(m['scenes']) for m in album),'phrases',sum(len(m['lines']) for m in album))

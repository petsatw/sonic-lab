"""Mastering checks, short listening pairs and portable editions for Crossings."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import json
import subprocess as sp
import zipfile
import sys
import hashlib
from excerpts import run,times

def create(i):
    folder=run/f'{i:02}'
    dest=folder/'mix.m4a'
    score=folder/'score.json'
    src=folder/'mix.wav'
    if not (score.exists() and src.exists()):return
    m=json.loads(score.read_text())
    if dest.exists() and min(dest.stat().st_mtime,(folder/'track.json').stat().st_mtime if (folder/'track.json').exists() else 0)>max(score.stat().st_mtime,src.stat().st_mtime):
        cached=json.loads((folder/'track.json').read_text())
        if cached['cuts']!=list(times[i-1]):
            cached['cuts']=list(times[i-1])
            (folder/'track.json').write_text(json.dumps(cached,ensure_ascii=False))
        return cached
    assert m['id']==f'{i:02}' and len(m['scenes'])>1
    a=sp.check_output(['ffmpeg','-v','error','-i',src,'-f','f32le','-'])
    x=np.frombuffer(a,'<f4').reshape(480,48000,2)
    assert np.isfinite(x).all() and np.max(abs(x))<.915
    m['duration']=480
    m['hash']=hashlib.sha256(a).hexdigest()
    m['peak']=round(float(np.max(abs(x))),5)
    m['rms']=round(float(np.mean(x*x)**.5),6)
    m['amp']=np.round(np.mean(x.reshape(2400,-1)**2,axis=1,dtype=float)**.5,5).tolist()
    m['cuts']=list(times[i-1])
    print(m['id'],m['title'],len(m['scenes']),'peak',m['peak'],'rms',m['rms'],'end',np.max(abs(x[-1,-1])),flush=True)
    assert .01<m['rms']<.2
    del x,a
    sp.run(['ffmpeg','-y','-v','error','-i',src,'-metadata','album=Crossings','-metadata','artist=Sonic Laboratory',
            '-metadata','track='+str(i)+'/12','-metadata','title='+m['title'],'-metadata','comment='+m['theme'],
            '-c:a','aac','-b:a','288k','-movflags','+faststart',folder/'out.m4a'],check=True)
    for file in [src,folder/'out.m4a']:
        d=json.loads(sp.check_output(['ffprobe','-v','error','-show_streams','-of','json',file]))['streams'][0]
        assert (float(d['duration']),int(d['sample_rate']),d['channels'])==(480,48000,2)
    (folder/'out.m4a').replace(dest)
    (folder/'track.json').write_text(json.dumps(m,ensure_ascii=False))
    return m

if __name__=='__main__':
    indices=[int(x) for x in sys.argv[1:]] or range(1,13)
    with ThreadPoolExecutor(2) as pool:
        tracks=[m for m in pool.map(create,indices) if m]
    if len(sys.argv)>1:sys.exit()
    assert len(set(m['hash'] for m in tracks))==len(tracks)
    if len(tracks)!=12:
        sys.exit('Publish stopped. Missing scores or masters. Existing catalogue unchanged.')
    with zipfile.ZipFile(run/'album.tmp','w') as z:
        for m in tracks:
            z.write(run/m['id']/'mix.m4a',m['id']+' '+m['title'].replace('/',' ')+'.m4a')
    (run/'album.tmp').replace(run/'Crossings.zip')
    (run/'catalog.tmp').write_text(json.dumps(tracks,ensure_ascii=False))
    (run/'catalog.tmp').replace(run/'catalog.json')
    print(len(tracks),'works,',sum(len(m['scenes']) for m in tracks),'listening cues')

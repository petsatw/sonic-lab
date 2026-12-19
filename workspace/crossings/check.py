"""Validate the masters, cue sheets, archive and loopback feedback path."""
import json
import tempfile
import zipfile
from pathlib import Path
import subprocess
import urllib.request as req
import hashlib
import numpy as np
from ensemble import RUN
from excerpts import times

def test_notes():
    with tempfile.TemporaryDirectory() as d:
        root=Path(d)
        (root/'crossings').mkdir()
        (root/'runs/crossings').mkdir(parents=True)
        server=root/'crossings/server.mjs'
        server.write_text(Path(__file__).with_name('server.mjs').read_text().replace("port=8798","port=18798"))
        proc=subprocess.Popen(['node',str(server)],stdout=subprocess.PIPE)
        try:
            assert b'Crossings' in proc.stdout.readline()
            url='http://127.0.0.1:18798'
            def get():return json.loads(req.urlopen(url+'/notes').read())
            assert get()==[]
            for i in (1,8,9,12):
                data={'at':64.33,'piece':f'{i:02}','note':'Test','star':i==8}
                r=req.urlopen(req.Request(url+'/notes',data=json.dumps(data).encode(),headers={'Origin':url,'Content-Type':'application/json'}))
                assert get()[-1]==json.loads(r.read()) and get()[-1]['piece']==data['piece']
            print('Isolated note test passed')
        finally:
            proc.terminate()
            proc.wait()

def album():
    data=json.loads((RUN/'catalog.json').read_text())
    assert len(data)==12
    with zipfile.ZipFile(RUN/'Crossings.zip') as z:
        assert len(z.namelist())==12 and z.testzip() is None
        for i,m in enumerate(data,1):
            assert m['id']==f'{i:02}' and m['duration']==480
            assert z.read(z.namelist()[i-1])==(RUN/m['id']/'mix.m4a').read_bytes()
            for key in ('title','theme','colors','scenes'):
                assert m[key]==json.loads((RUN/m['id']/'score.json').read_text())[key]
            assert len(m['scenes'])>=2
            points=[s['at'] for s in m['scenes']]
            assert points==sorted(set(points)) and points[0]==0 and points[-1]<480
            assert all(s[k].strip() for s in m['scenes'] for k in ('title','cast','listen'))
            assert m['cuts']==list(times[i-1])
            assert all(0<=t<=465 for t in m['cuts'])
            x=subprocess.check_output(['ffmpeg','-v','error','-i',RUN/m['id']/'mix.wav','-f','f32le','-'])
            assert hashlib.sha256(x).hexdigest()==m['hash']
            y=np.frombuffer(x,'<f4').reshape(480,48000,2)
            amp=np.sqrt(np.mean(y*y,axis=(1,2)))
            print(m['id'],m['title'],int(sum(amp>.001)),'audible seconds, max 1s step',round(float(np.max(abs(np.diff(amp)))),3))
            assert np.max(abs(y[-1,-1]))<.01 and np.max(abs(y[0,0]))<.03
            assert all(amp[t:t+7].mean()>.002 for t in m['cuts'])
            assert all(np.max(part)>.005 for part in np.array_split(amp,16))
            del x,y
    print('Archive and audio verified')

if __name__=='__main__':
    test_notes()
    album()

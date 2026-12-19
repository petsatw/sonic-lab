"""Publish matched stems, the full PCM suite, individual prints and visual envelopes."""
from bed import out,sr,write,np,sp,Path
import json
src=Path(__file__).resolve().parent
titles=[]
def audio(name):
    a=np.fromfile(out/(name+'.raw'),'<f4').reshape(-1,2)
    assert a.shape==(80*sr,2) and np.isfinite(a).all()
    return a
def envelope(x):
    amps=np.mean(x.reshape(800,-1)**2,axis=1)**.5
    return np.round(amps,5).tolist()
def measure(x):return round(float(np.mean(x*x)**.5),4)
# Leave air around the more piercing timbres, judged against each chapter's actual bed.
gains=[1,1.10,1,.90,.92,1]
for i,g in enumerate(gains):
    n=f'{i+1:02}'
    chapter=json.loads((src/n/'story.json').read_text())
    a=audio(n+'-orbit')
    b=audio(n+'-silk')
    c=audio(n)*g
    assert not c[:8*sr].any() and not c[71*sr:].any()
    assert 8<chapter['turn']<71
    bed=a*.69+b*1.22
    mix=bed+c
    assert np.max(abs(mix))<.85
    # Test both polarities with only reinforcing stems at the slider limit.
    for sign in (-1,1):
        assert np.max(sum(np.maximum(sign*v,0) for v in (a,b,c)))*1.55<.96
    print(n,chapter['title'],chapter['cents'],measure(c[8*sr:71*sr]),round(float(np.max(abs(mix))),4),flush=True)
    chapter.update(amp=[envelope(s) for s in (a,b,c)],gain=g)
    titles.append(chapter)
    write(out/f'{n}.wav',mix)
    if i==0:
        prior=out.parent/'periapsis-riff/Periapsis.wav'
        old=np.frombuffer(sp.check_output(['ffmpeg','-v','error','-i',str(prior),'-t','54','-f','f32le','-']),'<f4')
        assert np.max(abs(old-a[:sr*54].ravel()))<3e-7
    assert np.array_equal(mix[:8*sr],bed[:8*sr]) and np.array_equal(mix[71*sr:],bed[71*sr:])
    if i:
        assert np.max(abs(mix[0]-last))<.015
    last=mix[-1]
(out/'suite.json').write_text(json.dumps(titles,ensure_ascii=False))
concat=''.join('file %02d.wav\n'%i for i in range(1,7))
(out/'order.txt').write_text(concat)
sp.run(['ffmpeg','-v','error','-y','-f','concat','-i','order.txt','-c:a','copy','Night-Sky.wav'],cwd=out,check=True)
sp.run(['ffmpeg','-v','error','-y','-i','Night-Sky.wav','-c:a','aac','-b:a','256k','-movflags','+faststart','Night-Sky.m4a'],cwd=out,check=True)

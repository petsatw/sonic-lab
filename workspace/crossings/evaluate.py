"""Cross-piece comparison from audio, independent of titles, metadata and score.

Train a simple nearest-centroid classifier on alternating sections of each work.
Predict the piece for held-out 20 s excerpts. No time, absolute gain or title.
A coarse diagnostic for audible differentiation, never a judgment of beauty.
"""
import subprocess as sp
from pathlib import Path
import numpy as np
from concurrent.futures import ThreadPoolExecutor

run=Path(__file__).resolve().parents[1]/'runs'
def features(path):
    cache=run/'crossings'/'analysis'/path.relative_to(run).with_suffix('.features.npy')
    cache.parent.mkdir(parents=True,exist_ok=True)
    if cache.exists() and cache.stat().st_mtime>path.stat().st_mtime:
        return np.load(cache)
    x=np.frombuffer(sp.check_output(['ffmpeg','-v','error','-i',path,'-ar','12000','-f','f32le','-']),'<f4').reshape(24,20*12000,2)
    blocks=[]
    for clip in x:
        center=clip.mean(axis=1)
        width=clip[:,0]-clip[:,1]
        # Use fixed broad-band spectral shape, note salience, pulse and stereo width.
        y=center.reshape(-1,1200)
        a=np.abs(np.fft.rfft(y*np.hanning(1200)))[:,1:]
        p=a**2
        power=p.sum(axis=1)+1e-16
        edge=[0,5,11,18,27,41,65,100,160,250,380,600]
        env=np.stack([p[:,lo:hi].sum(axis=1) for lo,hi in zip(edge,edge[1:])],1)
        spectrum=10*np.log10(np.maximum(1e-9,env/power[:,None]))
        flux=np.abs(np.diff(a/(a.sum(axis=1)[:,None]+1e-14),axis=0)).sum(axis=1)
        dynamics=10*np.log10(np.maximum(power,1e-12))
        crest=np.max(p,axis=1)/power
        stamp=np.r_[np.median(spectrum,axis=0),np.std(spectrum,axis=0),np.std(dynamics),
                    np.mean(flux),np.std(flux),np.mean(crest),np.std(crest),
                    np.log(np.std(width)/(np.std(center)+1e-8)+1e-5)]
        blocks.append(stamp)
    np.save(cache,np.stack(blocks))
    return np.stack(blocks)

def report(files):
    with ThreadPoolExecutor(2) as pool:
        matrix=np.stack(list(pool.map(features,files)))
    n=len(files)
    correct=np.zeros((n,24),bool)
    for offset in range(4):
        test=np.arange(24)%4==offset
        fit=matrix[:,~test]
        dif=matrix[:,test,None,:]-fit.mean(axis=1)[None,None,:,:]
        dist=np.mean((dif/(fit.std(axis=(0,1))+1e-8))**2,axis=-1)
        correct[:,test]=dist.argmin(axis=-1)==np.arange(n)[:,None]
    print('24 x 20 seconds per piece, nearest mean by work',correct.sum(axis=1), 'overall',round(correct.mean(),3))
    print('Variation within works, median spectral standard deviation in dB',
          np.round(np.median(matrix[:,:,:11].std(axis=1),axis=1),1))
    print('Between work variance / within',
          round(float(np.median(matrix.mean(axis=1).var(axis=0)/(matrix.var(axis=1).mean(axis=0)+1e-8))),3))
if __name__=='__main__':
    print('Conversations')
    report(sorted((run/'conversations').glob('0?.wav')))
    print('Crossings')
    files=sorted((run/'crossings').glob('??/mix.wav'))
    report(files[:8])
    if len(files)==12:report(files)

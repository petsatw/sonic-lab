"""Verify the reference artifacts and measure beating directly from decoded PCM."""
from pathlib import Path
import hashlib
import json
import wave
import numpy as np

root = Path(__file__).resolve().parent
manifest = json.loads((root/'reference.json').read_text())
assert hashlib.sha256((root/'render.py').read_bytes()).hexdigest() == manifest['source_sha256']
for record, shape in zip(manifest['outputs'], [(912000,1),(1728000,2)], strict=True):
    path = root / record['file']
    assert hashlib.sha256(path.read_bytes()).hexdigest() == record['sha256']
    with wave.open(str(path),'rb') as w:
        assert (w.getframerate(),w.getsampwidth(),w.getnframes(),w.getnchannels()) == (48000,3,*shape)
        b = np.frombuffer(w.readframes(w.getnframes()),dtype='u1').reshape(-1,3).astype('i4')
    v = b[:,0] | (b[:,1]<<8) | (b[:,2]<<16)
    x = (((v ^ 8388608)-8388608) / 8388608).reshape(shape)
    assert np.isfinite(x).all() and np.max(np.abs(x)) < .9
    print(path.name, shape, 'peak dBFS', round(float(20*np.log10(abs(x).max())),4))
    if shape[1]==1:
        for i, delta in enumerate([0,1,2,5]):
            a = 48000*5*i
            y = x[a+24000:a+168000,0]
            spec = 2*abs(np.fft.rfft(y))/len(y)
            peaks = np.flatnonzero(spec>.01)/3
            assert set(peaks)=={220,220+delta}
            assert abs(spec[660]-(.075 if delta else .15))<1e-6
            if delta:
                assert abs(spec[660+3*delta]-.075)<1e-6
            power = abs(np.fft.rfft(y*y))[:31]/len(y)
            observed = np.argmax(power[1:])/3+1/3 if power[1:].max()>1e-5 else 0
            assert abs(observed-delta)<1e-6
            assert not np.any(x[a+192000:a+240000])
            print('partials Hz',peaks,'power modulation Hz',round(float(observed),3))
    else:
        for phrase in np.split(x,3):
            assert abs(np.sqrt(np.mean(phrase**2))-.082)<1e-6
            assert np.max(abs(phrase))>.1
        assert np.array_equal(x[:576000,0],x[:576000,1])
        assert not np.array_equal(x[576000:,0],x[576000:,1])

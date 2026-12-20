"""Compare native grain synthesis to the isolated score, without writing a take."""
from pathlib import Path
import subprocess
import numpy as np
import sys
root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'crossings'))
import ensemble as e

code = """
import fs from 'node:fs'
import {bank,dry,particles,SR} from './engine.mjs'
import assert from 'node:assert/strict'
const b=bank(JSON.parse(fs.readFileSync('score.json')),fs.readFileSync('bank.wav').buffer,JSON.parse(fs.readFileSync('draws.json')))
assert.equal(b.groups.flatMap(g=>particles(g,b)).length,8807)
const test=b.groups[17],other=structuredClone(b.groups[16])
const base=particles(test,b)
other.rate=39
particles(other,b)
assert.deepEqual(particles(test,b),base)
for(let s=0;s<480;s+=12){
 const [l,r]=dry(b,b.groups,s*SR,12*SR),out=new Float32Array(l.length*2)
 for(let i=0;i<l.length;i++){out[2*i]=l[i];out[2*i+1]=r[i]}
 process.stdout.write(Buffer.from(out.buffer))
}
"""
x=np.frombuffer(subprocess.check_output(['node','--input-type=module','-e',code],cwd=root/'instruments/expeditions/flock'),'<f4').reshape(-1,2).copy()
e.IR(x,seconds=4.8,decay=1.26,delay=.092,cutoff=4180,wet=.7,width=.69,seed=162)
reference = root/'runs/montage/04/5.f32'
if not reference.exists():
    assert np.isfinite(x).all() and np.max(np.abs(x)) > 0
    print('Full Flock render passed. Original stem unavailable for comparison.')
    sys.exit(0)
y=np.memmap(reference,'<f4','r',shape=x.shape)
for s in range(0,480,4):
    t=np.arange(4*e.SR)/e.SR+s
    x[s*e.SR:(s+4)*e.SR]*=np.interp(t,[226.6,227.79,231,233],[1,.04,.04,1])[:,None]
diff=x-y
error=np.linalg.norm(diff)/np.linalg.norm(y)
print('Relative error',20*np.log10(error),'dB, peak residual',abs(diff).max(),'at',np.argmax(abs(diff)) / 96000)
assert error<1e-6

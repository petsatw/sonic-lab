// Slow continuous gestures on the original lab instruments, rendered in isolation.
import {readFileSync} from 'node:fs'
const [kind, duration, ...input]=JSON.parse(readFileSync(0,'utf-8'))
const harp=kind===31
const family=harp?'induction':'sediment'
const file=new URL('../../../ideation/'+family+'/voices/'+kind+'.js',import.meta.url)
let instrument
Function('register',readFileSync(file,'utf8'))(voice=>instrument=voice)
const sr=24000, n=120, L=new Float32Array(n), R=L.slice(), len=sr*duration
const lab=instrument.create(sr,197020+duration)
const x=new Float32Array(2*len)
const root=44*2**(-727/1200)*7.5
const s={
 pitch:root/instrument.root/(harp?1:4),
 wet:harp?.24:.95, damp:0,cloth:0,rate:harp?.25:.34,
 c:harp?[0,.7,.45,.16]:[.90,.64,.88,.94]
}
let j=1
for(let i=0;i<len;i+=n){
 const t=i/sr
 while(j<input.length-1 && t>=input[j][0])j++
 const before=input[j-1],after=input[j]
 const w=.5-.5*Math.cos(Math.PI*Math.min(1,(t-before[0])/(after[0]-before[0])))
 const mix=k=>before[k]+w*(after[k]-before[k])
 s.angle=2*Math.PI*(mix(1)/(harp?6:1)-.5)
 s.rub=mix(2);s.radius=mix(3)
 lab.process(L,R,n,s)
 for(let k=0;k<n;k++){
   x[2*(i+k)]=L[k];x[2*(i+k)+1]=R[k]
 }
}
process.stdout.write(Buffer.from(x.buffer))

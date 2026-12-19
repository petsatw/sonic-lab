// Particle wakes change height as the water rises. A room of tuned glass
// is excited by a finger on the lip, then by mallets on the ebb.
import fs from 'node:fs'
const [kind,key,str]=process.argv.slice(2), variant=+key, seconds=+str
const air=kind==='water', root=44*2**(-727/1200)*7.5
const path=air?'sediment/voices/25.js':'bowls/voices/04.js'
let model
Function('register',fs.readFileSync(new URL('../../../ideation/'+path,import.meta.url),'utf8'))(v=>model=v)
const sr=24000,voice=model.create(sr,34119+variant*217)
const s={c:[],radius:.92,pitch:1,rate:.52,rub:0,wet:1,damp:0,angle:.16,cloth:0}
const A=new Float32Array(128),B=A.slice(),out=new Float32Array(Math.round(seconds*sr)*2)
const range=x=>Math.min(1,Math.max(0,x)),tau=2*Math.PI
for(let j=0;j<out.length/2;j+=128){
 const t=j/sr,u=t/seconds,e=range(3.2*u)*range(2.8*(1-u))
 if(air){
   const swirl=.5+.47*Math.sin(.75*t+.17*Math.sin(t)+variant)
   s.c=[.74+.21*e,.01+.045*swirl,.65+.31*swirl,.74+.13*e]
   s.pitch=root/220;s.radius=.23+.59*swirl
   s.angle=2.34*Math.cos(t*.42+variant)
   s.rub=e**2*(.61+.24*Math.sin(.62*t+variant))
   s.rate=.31+.51*swirl
 }else{
   s.pitch=root/173.4*[.75,1,1.25,1.5][variant%4]
   s.angle=variant*.73+1.6*t+.28*Math.sin(t*1.3)
   s.c=[.5+.22*e,.26+.17*Math.cos(.2*t+variant),.5,.54+.15*e]
   s.wet=.92;s.rate=.68
   if(variant<4)s.rub=.64*e**2*(.66+.27*Math.sin(.59*t))
   else if(j===0)voice.hit(.56,.35,.85,1,s)
 }
 const n=Math.min(128,out.length/2-j)
 voice.process(A,B,n,s)
 for(let i=0;i<n;i++){out[(j+i)*2]=A[i];out[(j+i)*2+1]=B[i]}
}
process.stdout.write(Buffer.from(out.buffer))

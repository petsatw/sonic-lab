// Use the laboratory Arcwood voice unchanged. Each row of input is one bow,
// cut at the finger release. Two separate strings can speak simultaneously.
import fs from 'node:fs'
const read=name=>fs.readFileSync(new URL('../../../ideation/tension/'+name,import.meta.url),'utf8')
let arc
Function('register',read('iowa.js')+'\n'+read('voices/17.js'))(v=>arc=v)
const root=44*2**(-727/1200)*7.5
const sr=48000, L=new Float32Array(128),R=L.slice()
for(const [i,[start,duration,ratio,light]] of JSON.parse(fs.readFileSync(0,'utf8')).entries()){
 const voice=arc.create(sr,3213+i*24)
 const s={pitch:ratio*root/176,wet:.23+.16*light,c:[.5,.15+.34*light,.58,.14+.54*light],damp:0,cloth:1}
 const len=2*Math.round(duration*24000), out=new Float32Array(2*len)
 const curve=t=>.5-.5*Math.cos(Math.PI*Math.min(1,Math.max(0,t)))
 for(let j=0;j<len;j+=128){
   const n=Math.min(128,len-j),t=j/sr,u=t/duration
   const hand=curve(t/(duration*.38))*curve((duration-1-t)/(duration*.41))
   s.rub=hand*(.33+.21*light+.04*Math.sin(3.4*u+i))
   s.rate=.34+.17*light+.17*Math.sin(Math.PI*u)
   s.angle=.64-.8*hand+.27*Math.sin(7.2*u+i)
   s.radius=.13+.19*hand
   voice.process(L,R,n,s)
   for(let k=0;k<n;k++){
     out[2*(j+k)]=L[k]
     out[2*(j+k)+1]=R[k]
   }
 }
 process.stdout.write(Buffer.from(out.buffer))
}

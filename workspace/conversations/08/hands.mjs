// A felted cello string / a magnet drawing breath through a bank of wires.
// Use the same hand and wire gestures as in the laboratory.
import fs from 'node:fs'
const [kind,pitch,sec,side]=process.argv.slice(2)
const harp=kind==='harp', key=+pitch, F=44*2**(-727/1200)*7.5
const path=harp?'induction/voices/31.js':'tension/voices/17.js'
let instrument
const bank=harp?'':fs.readFileSync(new URL('../../../ideation/tension/iowa.js',import.meta.url),'utf8')+'\n'
Function('register',bank+fs.readFileSync(new URL('../../../ideation/'+path,import.meta.url),'utf8'))(v=>instrument=v)
const sr=24000,n=Math.round(+sec*sr),m=instrument.create(sr,817+Math.floor(key*201))
const s={c:harp?[1/3,.76,.57,.23]:[.49,.26,.3,.25],
 pitch:harp?F/176:key*F/176,radius:.74,angle:-1.24,rub:0,wet:harp?.43:.26,rate:.34,damp:0,cloth:0}
const L=new Float32Array(128),R=L.slice(),out=new Float32Array(2*n)
for(let j=0;j<n;j+=128){
 const u=j/n
 if(harp){
   s.angle=(key+(+side)*.22*Math.sin(u*Math.PI*2)-3)*Math.PI/3
   s.radius=.95-.42*Math.sin(Math.PI*u)**2
   s.rub=.47*Math.sin(Math.PI*u)**1.7*(.81+.15*Math.sin(u*Math.PI*5))
 }else if(j===0){
   m.hit(.48,-1.24,.73,0,s)
 }
 const k=Math.min(128,n-j)
 m.process(L,R,k,s)
 for(let i=0;i<k;i++){out[(j+i)*2]=L[i];out[(j+i)*2+1]=R[i]}
}
process.stdout.write(Buffer.from(out.buffer))

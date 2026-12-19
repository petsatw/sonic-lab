// Acoustic originals recorded for the two tape decks of A Copy of a Copy.
import {readFileSync} from 'node:fs'
const rate=48000, k=96, root=44*2**(-727/1200)*7.5
const dir=new URL('../../../ideation/',import.meta.url)
const voices={}
for(const [id,path] of [['11','tension'],['16','tension'],['06','bowls'],['38','induction']]){
 Function('register',readFileSync(new URL(path+'/voices/'+id+'.js',dir),'utf8'))(v=>voices[id]=v)
}
const {id,ratio,sec,shape,mode}=JSON.parse(process.argv[2])
const v=voices[id],c=v.scenes[mode].c.slice()
const m=v.create(rate,451,{wings:shape,partials:[1,2,3,4,4.5,6,8],weights:[.81,.73,.52,.63,.45,.28,.22],body:.55})
const s={pitch:root*ratio/v.root,c,rate:.5,rub:0,damp:0,cloth:0,wet:1,angle:0,radius:.5}
const x=new Float32Array(rate*sec*2),l=new Float32Array(k),r=l.slice()
for(let i=0;i<rate*sec;i+=k){
 const t=i/rate
 if(id==='11'){
   if(i===0||i===.88*rate||i===1.2*rate){
     s.angle=i===0?-2.5:i===.88*rate?1.23:-.42;s.radius=i===0?.93:.22
     m.hit(i===0?.68:.36,s.angle,s.radius,0,s)
   }
 }else if(id==='16'){
   s.angle=1.6*Math.cos(2*t)
   s.rub=.63*Math.sin(Math.PI*Math.min(t/8,1))**2
   s.rate=.3+.54*Math.sin(t*.63)**2
   if(i===0||i===rate*5)m.hit(.7,s.angle,.36,i===0?0:1,s)
 }else if(id==='06'){
   if(i===0||i===rate*1.8)m.hit(i===0?.69:.49,.7,.36,3,s)
   s.c[1]=.75-.5*Math.min(1,Math.max(0,(t-3)/5))
 }
 m.process(l,r,k,s)
 for(let n=0;n<k;n++){x[2*(i+n)]=l[n];x[2*(i+n)+1]=r[n]}
}
if(!x.every(Number.isFinite))throw Error('audio')
process.stdout.write(Buffer.from(x.buffer))

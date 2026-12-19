// One bridge tuning per line. Let the old vanes keep vibrating through changes.
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const out='../../runs/crossings/06/'
const code=fs.readFileSync('../../../ideation/tension/voices/11.js','utf8')
let instrument
Function('register',code)(voice=>instrument=voice)
const sr=48000, tonic=44*2**(-727/1200)*7.5, block=128
const print=new Float32Array(480*sr*2)
const a=1,b=9/8,c=5/4,d=4/3,e=3/2,f=5/3,g=15/8,u=7/4,h=11/8,n=2**(110/1200)
const tuning={
 A:[a/2,a,d,e,a*2,e,a*3,d*2],   // opening fourth and the little turn
 E:[e/2,e,2*b,2*c,2*b,3,2,3],
 L:[a/2,a,h,e,c,b,2,3],
 B:[b/2,b,e,u,e,2*b,2*d,2*b],
 D:[d/2,d,u,2,u,d*2,3,d*2],
 F:[d/2,d,f,2,f,2*d,2*f,2],
 G:[u/2,u,2,d*2,2*b,d*2,u,2*u],
 C:[c/2,c,e,g,2,c*2,2*e,g*2],
 N:[a/2,e,2*n,2*d,2*n,e,2*n,d],
 H:[a/2,a,e,2,3,2,4,3],
}
// Each strike is a time in seconds from the cue. Bow alongside a few passages.
const lines=[
 [2.9,'A',.51,[0,3.2,4,7.6,11.8]],
 [20,'E',.38,[0,.77,4.1,10.2]],
 [35,'L',.54,[0,1.8,3.1,4,4.68,8.31,12.2]],
 [53.1,'H',.43,[0,5.8,7.9,11.3]],
 [70.3,'C',.51,[0,2.4,4.62,7.1,10.2]],
 [84,'E',.46,[0,2.2,5.4,7.6,11.6]],
 [100,'F',.42,[0,4.1,8.5,11],.32],
 [116,'A',.39,[0,1.14,3.65,7.9,12.7,17.8],.47],
 [137.7,'D',.57,[0,2.4,5,5.55,6.16,7.3]],
 [149.6,'G',.47,[0,.78,2.3,5.8,6.58,9.14]],
 [162.8,'B',.49,[0,1.34,1.94,4.65,6.65,7.7,8.21,9.5]],
 [175.2,'D',.45,[0,.94,1.7,3.1,5.4,6.22,7.7,10.92]],
 [188,'A',.55,[0,1.4,3.6,5.2,9.6,14.52,16.6]],
 [209,'N',.4,[0,2.06,6,12]],
 [229,'E',.35,[0,8.7,14.42],.44],
 [255,'L',.49,[0,5.6,6.92,10]],
 [268.7,'C',.43,[0,3.14,6.75,8.6]],
 [280,'F',.37,[0,2.8,4.8,6.4,7.76,8.95,10.1]],
 [292.5,'D',.45,[0,1,.85+1,2.74,3.48,4.14,4.82,5.42,6.2]],
 [301,'A',.48,[0,.5,.97,1.44,1.83,2.24,2.6,3]],
 [311,'E',.41,[0,2.1,4.4,6.61,8.9,11.1]],
 [325,'L',.39,[0,2.5,5,8.3,9.4,13.1]],
 [342,'C',.45,[0,1,3,4.53,6.5,8.4]],
 [354,'E',.43,[0,2.1,4.4,6.8,10.2,11.6,13.5]],
 [372,'A',.4,[0,.67,2.1,3.4,4.1,4.55,5.4,6,8.1]],
 [383,'G',.49,[0,2.3,6,8.5]],
 [395.8,'D',.44,[0,3,7.7,11.8],.52],
 [411,'N',.4,[0,2.64,6,11.3],.29],
 [430,'F',.47,[0,2,4,8.7,10.21,14.61]],
 [448,'A',.49,[0,1.22,5.6,9.5]],
 [460.3,'H',.49,[0,3.65,5.21,8.2]],
]
for(const [index,[at,key,dynamic,notes,bow=0]] of lines.entries()){
 const row=tuning[key], root=row[0]
 const score={wings:row.map(x=>x/root),
   partials:[1,2,...row.slice(2).map((x,i)=>x*(i<1?1:i<3?1.5:2)/root)],
   weights:[.87,.73,.62,.56,.45,.31,.27],body:.53}
 const m=instrument.create(sr,index*431+271,score)
 const c=[.76,index>=16&&index<=19?.53:.98,.86,.94]
 const s={pitch:root*tonic/176,c,rate:.5,rub:0,damp:0,cloth:0,wet:1,angle:0,radius:.5}
 const l=new Float32Array(block),r=l.slice()
 let j=0
 const tail=notes.at(-1)+10.8
 for(let i=0;i<sr*tail;i+=block){
   const t=i/sr
   if(j<notes.length && notes[j]*sr<i+block){
     const theta=.68*index+2.3*j
     s.angle=Math.PI*Math.sin(theta)*.91
     s.radius=.5+.49*Math.cos(theta*.8)
     m.hit(dynamic*(1+.19*Math.sin(2*theta+1)),s.angle,s.radius,0,s)
     j++
   }
   s.rub=bow*(.5-.5*Math.cos(2*Math.PI*Math.min(1,t/notes.at(-1))))
   m.process(l,r,block,s)
   for(let k=0;k<block;k++){
     const dest=2*(Math.round(at*sr)+i+k)
     const level=Math.max(0,Math.min(1,(tail-(i+k)/sr)/2.68))
     print[dest]+=l[k]*level
     print[dest+1]+=r[k]*level
   }
 }
}
fs.writeFileSync(out+'silk.f32',Buffer.from(print.buffer))

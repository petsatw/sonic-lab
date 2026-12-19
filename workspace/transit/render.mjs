import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const out='../runs/periapsis-riff',sr=48000,block=128,seconds=64
const phrases=JSON.parse(fs.readFileSync(out+'/line.json'))
import './orbit.mjs'
let kamancha
Function('register',fs.readFileSync('../../ideation/tension/voices/20.js','utf8'))(v=>kamancha=v)
const clamp=t=>Math.max(0,Math.min(1,t)),sine=Math.sin
const ease=t=>.5-.5*Math.cos(Math.PI*clamp(t))
function bow(t,take){
 const i=phrases.findIndex(p=>p.timing.at(-1)[1]>=t)
 const p=phrases[i<0?3:i],timing=p.timing
 const segment=timing.findIndex(([src,at])=>t<at)
 const k=segment<0?timing.length-1:Math.max(1,segment)
 const [a,x]=timing[k-1],[b,y]=timing[k]
 const source=a+(b-a)*clamp((t-x)/(y-x))
 const u=clamp((source-p.start)/(p.end-p.start))
 const pts=p.points,pos=Math.max(0,(source-p.start)/.02),j=Math.min(pts.length-2,Math.floor(pos))
 const read=k=>pts[j][k]+clamp(pos-j)*(pts[j+1][k]-pts[j][k])
 const hz=read(take),rms=read(3),start=t-timing[0][1],remain=timing.at(-1)[1]-t
 const envelope=ease(start/(i===0?.98:.67))*ease(remain/(i===3?4.6:1.18))
 const level=Math.min(1,(rms/.265)**.36)
 const aperture=clamp(.08+.62*level**2+.20*sine(2*Math.PI*u-.65)
   +.085*ease(start/.6)+(i===1?.32*ease((start-4.5)/2.3)*ease(remain/4.5):0))
 return {aperture,pitch:hz/176,rub:envelope*(.075+.39*level),angle:-1.15,radius:.16,rate:.43,c:[.34,0,.28,.25],damp:0,wet:.19,cloth:0}
}
function voice(name,take){
 const m=kamancha.create(sr,177,{guided:true,cantabile:.9}),l=new Float32Array(block),r=l.slice()
 const data=new Float32Array(sr*seconds*2)
 let peak=0,power=0
 for(let n=0;n<sr*seconds;n+=block){
   const t=n/sr,s=bow(t,take)
   m.process(l,r,block,s)
   for(let j=0;j<block;j++){
     const fade=ease((seconds-(n+j)/sr)/4)
     data[2*(n+j)]=l[j]*fade;data[2*(n+j)+1]=r[j]*fade
     peak=Math.max(peak,Math.abs(l[j]),Math.abs(r[j]));power+=l[j]**2+r[j]**2
   }
 }
 if(!(peak>0&&peak<=1))throw Error(name)
 console.log(name,peak,Math.sqrt(power/data.length))
 fs.writeFileSync(out+'/'+name+'.raw',Buffer.from(data.buffer))
}
voice('Trace',1);voice('Resolve',2)

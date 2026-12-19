import {out} from './sources.mjs'
import {scores,sr,block} from './score.mjs'
import {make,advance} from '../runs/soundings/engine.mjs'
import fs from 'node:fs'
const k=process.argv[2],l=new Float32Array(block),r=l.slice()
for(const [v,S] of scores.entries()){
 const file=out+'/'+v+k+'.raw',fd=fs.openSync(file+'.tmp','w')
 fs.ftruncateSync(fd,600*sr*8)
 let power=0,max=0,n=0,active=0
 let end=0
 for(const {start,len,events} of S[k]){
   if(start<end||start+len>600)throw Error("Phrase boundary "+k+start)
   end=start+len
   const m=make(k),data=new Float32Array(len*sr*2)
   let ix=0
   for(let i=0;i<len*sr/block;i++){
     ix=advance(k,m,events,i,ix,l,r)
     for(let j=0;j<block;j++){
       const p=i*block+j,g=Math.min(1,(len*sr-p-1)/(sr*3))
       const a=data[2*p]=l[j]*g,b=data[2*p+1]=r[j]*g
       max=Math.max(max,Math.abs(a),Math.abs(b))
       power+=a*a+b*b;n+=2
       if(Math.abs(a)>.0001)active++
     }
   }
   fs.writeSync(fd,Buffer.from(data.buffer),0,data.byteLength,start*sr*8)
 }
 fs.closeSync(fd)
 if(!Number.isFinite(max)||!active)throw Error(k+v)
 console.log(v,k,max,Math.sqrt(power/n),active/sr)
 fs.renameSync(file+'.tmp',file)
}

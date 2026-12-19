import fs from 'node:fs'
import {out} from './sources.mjs'
import {sr,block} from './score.mjs'
import {sources,Mixer} from './mixer.mjs'
export const folder=process.env.TEST_SOUNDINGS||out+'/sessions'
fs.mkdirSync(folder,{recursive:true})
export const ident=/^[a-f0-9-]{36}$/
export function raw(key,a,b){
 const take=key.startsWith('take/'),id=key.slice(5)
 if(take?!ident.test(id):!/^(salt|[012](bow|glass|choir|ice|pearl))$/.test(key))throw Error('Invalid part')
 const result=Buffer.alloc((b-a)*sr*8)
 let offset=0,at=a
 if(take){
   const meta=JSON.parse(fs.readFileSync(folder+'/'+id+'.json'))
   offset=Math.max(0,meta.a-a);at=Math.max(0,a-meta.a)
   if(offset>=b-a||a>=meta.b)return result
 }
 const fd=fs.openSync(take?folder+'/'+id+'.raw':out+'/'+key+'.raw','r')
 try{
   const read=fs.readSync(fd,result,offset*sr*8,result.length-offset*sr*8,at*sr*8)
   if(!take&&read!==result.length)throw Error('Short stem')
 }finally{fs.closeSync(fd)}
 return result
}
export function render(v,m,from,to,write){
 const mix=new Mixer(v,m),l=new Float32Array(block),r=l.slice()
 for(let t=from;t<to;t+=8){
   const end=Math.min(to,t+8),data={}
   for(const key of sources(v,m,t,end)){
     const b=raw(key,t,end);data[key]=new Float32Array(b.buffer,b.byteOffset,b.length/4)
   }
   const pcm=new Float32Array(sr*2*(end-t))
   for(let i=0;i<pcm.length/2;i+=block){
     mix.run(data,i*2,t*sr+i,l,r)
     for(let j=0;j<block;j++){
       pcm[(i+j)*2]=l[j];pcm[(i+j)*2+1]=r[j]
     }
   }
   write(Buffer.from(pcm.buffer))
 }
}

import {folder,render} from './storage.mjs'
import {hash} from './sources.mjs'
import {make,advance,act,step} from '../runs/soundings/engine.mjs'
import {scores,sr,block} from './score.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const project=(await (await fetch("http://127.0.0.1:"+process.env.PORT+"/health")).json()).project
const url='http://127.0.0.1:'+process.env.PORT
const {hist}=await (await fetch(url+'/session')).json()
const m=hist[0].list[hist[0].pos].m
const e=m.edits.find(e=>e.take);assert(e,"Record and keep a take on A in the test session first")
const meta=JSON.parse(fs.readFileSync(folder+'/'+e.take+'.json'))
const {instrument:k,v,a,b,events}=meta;assert(a>=2&&b<=598,"Test needs two seconds of context")
const model=make(k),p=scores[v][k].find(p=>p.start<=a&&p.start+p.len>a)
const l=new Float32Array(128),r=l.slice(),result=new Float32Array(2*(b-a)*sr)
let index=0
if(p)for(let i=0;i<(a-p.start)*375;i++)index=advance(k,model,p.events,i,index,l,r)
index=0
for(let n=0;n<result.length/2;n+=block){
 while(index<events.length&&events[index][0]===n)act(k,model,events[index++][1])
 step(model,l,r)
 for(let j=0;j<128;j++){result[(n+j)*2]=l[j];result[(n+j)*2+1]=r[j]}
}
console.log('replayed',index,'actions',hash(Buffer.from(result.buffer)),meta.hash)
assert.equal(index,events.length)
const captured=fs.readFileSync(folder+"/"+e.take+".raw");let max=0,sq=0,pwr=0,firstDiff=-1;for(let n=0;n<result.length;n++){const diff=result[n]-captured.readFloatLE(n*4);if(diff&&firstDiff<0)firstDiff=n;max=Math.max(max,Math.abs(diff));sq+=diff*diff;pwr+=result[n]**2}console.log({max,rmsRatio:Math.sqrt(sq/pwr),firstDiff})
assert(max<1e-6,"Unexpected cross-runtime gesture drift")
const res=await fetch(url+'/bounce',{method:'POST',headers:{Origin:url},body:JSON.stringify({v,m,project,a:a-2,b:b+2})})
assert(res.ok)
const pcm=Buffer.from(await res.arrayBuffer()),first=pcm.indexOf('data')+8
assert.equal(pcm.length-first,(b-a+4)*sr*6)
let err=0,c=first
render(v,m,a-2,b+2,d=>{for(let i=0;i<d.length;i+=4){err=Math.max(err,Math.abs(d.readFloatLE(i)*8388608-pcm.readIntLE(c,3)));c+=3}})
console.log('max difference in 24-bit steps',err)
assert(err<=1)

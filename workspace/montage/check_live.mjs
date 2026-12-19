import {readFileSync} from 'node:fs'
import {Player} from './live.mjs'
import {SR,scores,mapRange,changes} from './voicing.mjs'
import assert from 'node:assert/strict'
const models={}
for(const [id,path] of [['11','tension'],['16','tension'],['06','bowls']]){
 Function('register',readFileSync(new URL('../../ideation/'+path+'/voices/'+id+'.js',import.meta.url),'utf8'))(v=>models[id]=v)
}
const notes=scores['07/1']
const row={clips:[{at:0,in:0,p:'07',i:1,len:480*SR}]}
assert.deepEqual(changes(mapRange(row,0,480*SR)).map(q=>q.at/SR),[0,55,116,134,214,226,296,308,408])
const moved=mapRange({clips:[{at:10*SR,in:221*SR,p:'07',i:1,len:21*SR}]},10*SR,31*SR)
assert.deepEqual(changes(moved).map(q=>[q.at/SR,q.key]),[[0,'open'],[5,'dark']])
const audio=new Float32Array(readFileSync(new URL('../runs/montage/07/1.f32',import.meta.url)).buffer)
const l=new Float32Array(128),r=l.slice()
const bank=new Map()
for(const q of notes){
 if(bank.has(q.key))continue
 const player=new Player(models,[q])
 player.event({type:'phrase',force:.68},0)
 const x=new Float32Array(SR*11*2)
 for(let i=0;i<11*SR;i+=128){
  l.fill(0);r.fill(0);player.render(l,r,0,128,i)
  for(let j=0;j<128;j++){x[2*(i+j)]=l[j]/(q.gain*Math.sqrt(1-q.pan));x[2*(i+j)+1]=r[j]/(q.gain*Math.sqrt(1+q.pan))}
 }
 bank.set(q.key,x)
}
const sum=new Float32Array(audio.length)
for(const q of notes){
 const x=bank.get(q.key),a=q.gain*Math.sqrt(1-q.pan),b=q.gain*Math.sqrt(1+q.pan)
 for(let i=0;i<x.length;i+=2){
  sum[2*q.at+i]+=x[i]*a;sum[2*q.at+i+1]+=x[i+1]*b
 }
}
let worst=0,err=0,peak=0,place=0
for(let i=0;i<sum.length;i++){
 const t=Math.floor(i/2),tail=Math.max(0,t-(480-6)*SR)/(6*SR-1)
 const d=Math.abs(sum[i]*(.5+.5*Math.cos(Math.PI*tail))-audio[i])
 if(d>worst){worst=d;place=t/SR}
 peak=Math.max(peak,Math.abs(audio[i]));err+=d*d
}
console.log({count:notes.length,worst,place,peak,rms:Math.sqrt(err/sum.length)})
assert(worst<.000001)

import './patches.mjs'
import {original,punch,copy,split,slide} from './edit.mjs'
import {openSync,readSync,closeSync} from 'node:fs'
const pr=original({id:'07',title:'Test',parts:[{name:'Periapsis'},{name:'Silk Moth'}],scenes:[]})
const range={row:1,a:220*SR,b:237*SR},key='f'.repeat(32)
const unchanged=structuredClone(pr.rows[0])
split(pr,{...range,a:224*SR})
const result=punch(pr,range,key,14*SR)
assert.equal(result.b,234*SR)
assert.deepEqual(pr.rows[0],unchanged)
assert.deepEqual(pr.rows[1].clips.filter(c=>c.take).map(c=>c.start),[0,4*SR])
const partial=copy(pr,{row:1,a:223*SR,b:230*SR})
assert.deepEqual(partial.rows[0].clips.map(c=>c.start),[3*SR,4*SR])
assert.equal(mapRange(partial.rows[0],0,7*SR).at(-1).key,'dark')
slide(pr,result,5*SR)
assert.deepEqual(changes(mapRange(pr.rows[1],5*SR,19*SR)).map(q=>q.at/SR),[0,6])
assert.equal(mapRange(pr.rows[1],220*SR,227*SR),null)
assert.equal(mapRange(pr.rows[0],0,SR),null)

// Reperform isolated passages and compare to the composer's own print.
for(const [id,index,at,seconds] of [['06',1,2.9,14],['08',1,3,9],['07',6,6,15],['07',7,51,18],['06',1,100,13]]){
 const start=Math.round(at*SR),frames=seconds*SR
 const cue=scores[id+'/'+index].find(q=>q.at===start)
 const player=new Player(models,[{...cue,source:id,at:0}])
 player.event({type:'phrase',force:.68},0)
 const fd=openSync(new URL('../runs/montage/'+id+'/'+index+'.f32',import.meta.url),'r')
 const samples=new Float32Array(frames*2)
 assert.equal(readSync(fd,samples,0,frames*8,start*8),frames*8);closeSync(fd)
 let max=0
 for(let f=0;f<frames;f+=128){
  l.fill(0);r.fill(0);player.render(l,r,0,128,f)
  for(let j=0;j<128;j++){
   let vol=1
   if(cue.level){
    const time=at+(f+j)/SR
    const hi=cue.level.findIndex(([t])=>t>time)
    const [a,x]=cue.level[hi-1],[b,y]=cue.level[hi]
    const u=(time-a)/(b-a)
    vol=x+(y-x)*(id==='06'?.5-.5*Math.cos(Math.PI*u):u)
   }
   // The previous E voicing in 06 rings out until 106.4.
   if(at===100&&f+j<7*SR)continue
   const i=(f+j)*2
   max=Math.max(max,Math.abs(l[j]*vol-samples[i]),Math.abs(r[j]*vol-samples[i+1]))
  }
 }
 console.log(id,index,at,'max difference',max)
 assert(max<.000001)
}

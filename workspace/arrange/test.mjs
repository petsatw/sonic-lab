import assert from 'node:assert/strict'
import fs from 'node:fs'
import {out} from './sources.mjs'
import {raw,render} from './storage.mjs'
import {sr,kinds,scores,block} from './score.mjs'
import {baseMix} from './mixer.mjs'
import {make,advance} from '../runs/soundings/engine.mjs'
const l=new Float32Array(128),r=l.slice()
for(const k of kinds.slice(2)){
 const p=scores[0][k][0],m=make(k),a=8
 let idx=0
 for(let j=0;j<a*375;j++)idx=advance(k,m,p.events,j,idx,l,r)
 const data=raw('0'+k,p.start+a,p.start+a+1)
 for(let j=0;j<375;j++){
   idx=advance(k,m,p.events,a*375+j,idx,l,r)
   for(let i=0;i<block;i++){
     assert.equal(l[i],data.readFloatLE(8*(j*128+i)))
     assert.equal(r[i],data.readFloatLE(8*(j*128+i)+4))
   }
 }
 console.log('matched restored',k,p.start+a)
}
function compare(m,a=222,b=239){
 const blocks=[];render(0,m,a,b,d=>blocks.push(d))
 return Buffer.concat(blocks)
}
const a=baseMix(),x=compare(a)
a.dynamics.forEach(d=>d.on=false)
const y=compare(a)
assert(!x.equals(y))
const z=fs.readFileSync(out+'/0mix.raw').subarray(222*sr*8,239*sr*8)
assert(y.equals(z))
a.edits.push({track:3,a:225,b:235,from:1})
const e=compare(a)
assert(e.subarray(0,3*sr*8).equals(y.subarray(0,3*sr*8)))
assert(!e.equals(y));assert(e.subarray(13*sr*8).equals(y.subarray(13*sr*8)))
console.log('dynamic bypass, exact region isolation with dynamics off')

// Run the real AudioWorklet class with synchronous local chunk replies.
let Player
globalThis.AudioWorkletProcessor=class{port={postMessage(){}}}
globalThis.registerProcessor=(_,cls)=>Player=cls
const code=fs.readFileSync('transport.mjs','utf8')
  .replace("'./engine.mjs'","'../runs/soundings/engine.mjs'")
  .replaceAll("from './","from '"+new URL('.',import.meta.url).href)
  .replace("from '../runs/soundings/engine.mjs'","from '"+new URL('../runs/soundings/engine.mjs',import.meta.url).href+"'")
await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
const player=new Player(),answers=[]
let captured
player.port.postMessage=d=>{
 if(d.op==='fetch'){
   const buf=raw(d.key,d.t,d.t+10)
   answers.push({op:'chunk',id:d.id,run:d.run,samples:new Float32Array(buf.buffer,buf.byteOffset,buf.length/4)})
 }
 if(d.op==='take')captured=d
}
function next(){
 while(answers.length)player.receive(answers.pop())
 player.process([],[[l,r]])
}
const m=baseMix(),reference=compare(m,227,235)
player.receive({op:'start',t:227,v:0,run:1,m,end:235,loop:null})
next()
for(let f=0;f<8*sr;f+=128){
 next()
 for(let j=0;j<128;j++){
   const i=f+j
   if(i>=480&&i<8*sr-480){
     assert.equal(reference.readFloatLE(i*8),l[j]);assert.equal(reference.readFloatLE(i*8+4),r[j])
   }
 }
}
assert(!player.running)
player.receive({op:'start',t:40,v:0,run:2,m,end:42,loop:null,record:{k:5,a:40,b:42}})
for(let n=0;n<2000&&player.running;n++){
 if(player.frame===41*sr)player.receive({op:'gesture',run:2,e:{hit:[.12,.04,2,.4]}})
 next()
}
assert.equal(captured.events[0][0],sr)
assert.equal(captured.samples.length,sr*4)
assert(captured.samples.some(x=>Math.abs(x)>.001))
console.log('worklet matches mixer across chunk boundary, timed punch-in OK')

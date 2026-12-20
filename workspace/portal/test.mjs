import assert from 'node:assert/strict'
import {original} from '../montage/edit.mjs'

const origin='http://127.0.0.1:'+(process.env.SONIC_PORT||8801)
const get=async(path,options={},status=200)=>{
 const r=await fetch(origin+'/'+path,options)
 assert.equal(r.status,status,path)
 return r
}
const post=async(path,data,status=200)=>get('montage/'+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(data)},status)
const json=async path=>(await get(path)).json()
for(const p of ['','library/','montage/','instruments/','expeditions/','expeditions/pearl/','expeditions/rime/','expeditions/tar/','plasma/','plasma/Perform.html']){
 const html=await (await get(p)).text()
 assert.ok(html.includes('<sonic-nav>'),p)
 assert.ok(!/href="http:\/\/127.0.0.1:\d+\//.test(html),p)
}
const catalog=await json('instruments/catalog.json')
assert.equal(catalog.length,40)
assert.ok(catalog.find(v=>v.id==='38').scenes.some(s=>s.toLowerCase()==='long transit'))
for(const file of ['library.mjs','models.mjs'])await get('instruments/'+file)
for(const p of ['instruments/api/results','instruments/api/induction','instruments/api/sediment','instruments/api/tension','plasma/api/results','plasma/api/performances','expeditions/api/listening','montage/melodies'])await json(p)
for(const p of ['expeditions/pearl/study.wav','expeditions/flock/bank.wav']){
 const r=await get(p,{headers:{Range:'bytes=0-15'}},206)
 assert.equal((await r.arrayBuffer()).byteLength,16)
}
await get('montage/session',{method:'POST',headers:{Origin:'https://untrusted.invalid','Content-Type':'application/json'},body:'{}'},403)
await get('expeditions/.private/listening.jsonl',{},404)
await get('instruments/api/private',{},404)
await get('montage/server.py',{},404)
await post('melody',{voice:2,seconds:1,notes:[]},400)
const before=await json('montage/session')
const {works}=await json('montage/catalog')
const piece=works.find(m=>m.id==='07')
if(piece){
 assert.ok(piece.verified,'Wait until 07 is verified')
 const project=original(piece),size=24000,start=2*48000
 const request={project,size,start}
 const block=await (await post('listen',request)).arrayBuffer()
 assert.equal(block.byteLength,8*size)
 assert.ok(new Float32Array(block).some(v=>v!==0))
 const backing=await (await post('backing',request)).arrayBuffer()
 assert.deepEqual(new Uint8Array(block),new Uint8Array(backing))
 const out=await (await post('export',request)).arrayBuffer()
 assert.equal(out.byteLength,44+6*size)
}
const line={voice:2,seconds:1,notes:[{at:0,dur:.75,hz:216.84,force:.7}]}
const jobs=Array.from({length:16},async(_,i)=>i%3?json('montage/status'):(await post('melody',line)).arrayBuffer())
for(const item of await Promise.all(jobs))assert.ok(item.total===works.length||item.byteLength===384000)
assert.deepEqual(await json('montage/session'),before)
console.log('Portal pages, local saves, audio seeking, concurrent renders and unchanged session verified.')

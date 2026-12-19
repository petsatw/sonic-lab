// Exercise the actual HTTP audio engine using existing scores. No project writes.
import {original,rate,copy,paste,replace,adjust,split,clone} from './edit.mjs'
import {readFileSync,openSync,readSync,closeSync} from 'node:fs'
import assert from 'node:assert/strict'
const endpoint='http://127.0.0.1:'+(process.env.MONTAGE_PORT||8800)
const {works}=await (await fetch(endpoint+'/catalog')).json()
const byId=p=>original(works.find(m=>m.id===p&&m.verified))
const start=133*rate+31, dest=206*rate+22581, n=8*rate+29
const ice=byId('02'), tape=byId('07')
const track=5
const master=(p,from,size)=>{
 const file=new URL('../runs/crossings/'+p+'/mix.wav',import.meta.url)
 const bytes=readFileSync(file)
 let i=12
 while(bytes.toString('ascii',i,i+4)!=='data'){
  const l=bytes.readUInt32LE(i+4);i+=8+l+(l%2)
 }
 return bytes.subarray(i+8+from*6,i+8+(from+size)*6)
}
const single=(p,i,from,size)=>{
 const fd=openSync(new URL('../runs/montage/'+p+'/'+i+'.pcm',import.meta.url),'r')
 const data=Buffer.alloc(size*8)
 assert.equal(readSync(fd,data,0,data.length,from*8),data.length)
 closeSync(fd)
 return data
}
async function render(project,start,size,action='export',status=200,reduce=false){
 const res=await fetch(endpoint+'/'+action,{method:'POST',headers:{'Content-Type':'application/json',Origin:endpoint},body:JSON.stringify({start,size,project,reduce})})
 if(res.status!==status)throw Error('HTTP '+res.status+' '+(await res.text()).slice(0,100))
 if(status!==200)return res.json()
 const data=Buffer.from(await res.arrayBuffer())
 if(action==='listen')return new Float32Array(data.buffer,data.byteOffset,size*2)
 assert.equal(data.length,44+6*size)
 assert.equal(data.readUInt32LE(24),48000)
 assert.equal(data.readUInt16LE(34),24)
 return data.subarray(44)
}
const pass=copy(tape,{a:start,b:start+n,row:-1})
const one=copy(tape,{a:start,b:start+n,row:track})
const whole=clone(ice)
paste(whole,pass,dest,true)
const result=await render(whole,dest-rate,n+2*rate)
assert(result.equals(Buffer.concat([master('02',dest-rate,rate),master('07',start,n),master('02',dest,rate)])))
console.log('Insert matched both masters including one second on each side of both joins.')
const isolated={length:0,rows:[],markers:[],base:null}
paste(isolated,one,0)
const source=single('07',track,start,n)
const stem=await render(isolated,0,n)
const preview=await render(isolated,0,rate*3,'listen')
for(let i=0;i<2*n;i++){
 const sample=source.readInt32LE(i*4)
 assert.equal(stem.readIntLE(i*3,3),sample)
 if(i<preview.length)assert.equal(preview[i]*8388608,sample)
}
console.log('Tape returns matched interleaved samples in WAV and preview.')
const layered=clone(ice)
paste(layered,one,dest)
const layer=await render(layered,dest,n)
const body=master('02',dest,n)
for(let i=0;i<2*n;i++)assert.equal(layer.readIntLE(i*3,3),body.readIntLE(i*3,3)+source.readInt32LE(i*4))
const replaced=clone(ice)
replace(replaced,one,{a:dest,b:dest+n,row:1})
const changed=await render(replaced,dest,n)
const removed=single('02',1,dest,n)
for(let i=0;i<2*n;i++)assert.equal(changed.readIntLE(i*3,3),layer.readIntLE(i*3,3)-removed.readInt32LE(i*4))
console.log('Layer and replacement matched exactly, including the unchanged voices.')
adjust(isolated,{a:0,b:n,row:-1},-2,2*rate,rate)
const baseline=await render(isolated,0,n)
split(isolated,{a:701,b:n-237,row:-1})
assert(baseline.equals(await render(isolated,0,n)))
isolated.rows[0].gain=24
adjust(isolated,{a:0,b:n,row:-1},24,null,null)
const warning=await render(isolated,0,n,'export',422)
assert(warning.db<0)
await render(isolated,0,n,'export',200,true)
console.log('Gain, fade continuity and clipping check passed.')
const {moveSection}=await import('./edit.mjs')
const rearranged=clone(ice)
moveSection(rearranged,{row:-1,a:start,b:start+n},dest)
const join1=await render(rearranged,start-rate,rate*2)
assert(join1.equals(Buffer.concat([master('02',start-rate,rate),master('02',start+n,rate)])))
const join2=await render(rearranged,dest-n-rate,rate*2+n)
assert(join2.equals(Buffer.concat([master('02',dest-rate,rate),master('02',start,n),master('02',dest,rate)])))
console.log('Both cuts and the entire reordered passage match the source PCM.')
const {preview:planPreview,slide}=await import('./edit.mjs')
const excerpt={a:156*rate+17,b:159*rate+18,row:[2,4,5]}
for(const kind of ['selection','context']){
 const plan=planPreview(tape,excerpt,0,kind)
 const len=plan.b-plan.a
 assert.deepEqual([plan.a,plan.b],[excerpt.a,excerpt.b])
 const heard=await render(plan.project,plan.a,len,'listen')
 const sources=excerpt.row.map(i=>single('07',i,plan.a,len))
 const mix=master('07',plan.a,len)
 for(let j=0;j<heard.length;j++){
  const expected=kind==='selection'?sources.reduce((n,data)=>n+data.readInt32LE(4*j),0):mix.readIntLE(j*3,3)
  assert.equal(heard[j]*8388608,expected)
 }
}
const swapped=clone(tape)
slide(swapped,{row:5,a:11*rate,b:51*rate},0)
slide(swapped,{row:2,a:0,b:40*rate},40*rate)
for(const i of [0,1,3,4,6,7])assert.deepEqual(swapped.rows[i],tape.rows[i])
assert.equal(swapped.length,tape.length)
const swappedMix=await render(swapped,0,80*rate)
const old=master('07',0,80*rate),pipe=single('07',2,0,80*rate),returns=single('07',5,0,80*rate)
for(let j=0;j<80*rate*2;j++){
 const original=old.readIntLE(j*3,3)-pipe.readInt32LE(4*j)-returns.readInt32LE(4*j)
 const cedar=j<80*rate?0:pipe.readInt32LE((j-80*rate)*4)
 const tapeSound=j<80*rate?returns.readInt32LE((j+22*rate)*4):j<102*rate?0:returns.readInt32LE(j*4)
 assert.equal(swappedMix.readIntLE(j*3,3),original+cedar+tapeSound)
}
console.log('Nonadjacent trio and full-mix previews match the same sample range. Tape-first opening verified over all 80 seconds.')

import {layer as addLayer,reorder} from './edit.mjs'
const reordered=clone(tape)
reorder(reordered,excerpt,1,6)
assert((await render(reordered,start,n)).equals(master('07',start,n)))
const duplicate=addLayer(reordered,one,dest)
assert.equal(duplicate.row,5)
const doubling=await render(reordered,dest,n)
const background=master('07',dest,n)
for(let j=0;j<n*2;j++)assert.equal(doubling.readIntLE(j*3,3),background.readIntLE(j*3,3)+source.readInt32LE(j*4))
console.log('Track reorder preserved the master and the new layer added exactly its copied audio.')

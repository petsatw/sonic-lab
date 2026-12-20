import assert from 'node:assert/strict'
import fs from 'node:fs'
import {bank,SR,particles,dry} from './engine.mjs'
import {passage,initial,revision} from './passage.mjs'
const read=file=>fs.readFileSync(new URL(file,import.meta.url))
const b=bank(JSON.parse(read('score.json')),read('bank.wav').buffer,JSON.parse(read('draws.json')))
const track={clips:[{at:0,len:480*SR,in:0,p:'04',i:5}]}
const range=passage(track,{a:0,b:0},0)
assert.equal(range.start,196*SR)
const cropped=passage(track,{a:199*SR,b:216*SR},0)
assert.equal(cropped.src,199*SR)
assert.equal(cropped.length,17*SR)
const copy={at:10*SR,start:4*SR,take:'saved',melodyVoice:'sky:flock',len:6*SR}
const selection=passage({clips:[copy]},{a:12*SR,b:14*SR},12*SR)
const source=initial(b,{flock:{version:1,origin:196*SR,original:true,groups:b.groups}},copy,selection.src)
assert.equal(source.origin,202*SR)
assert.throws(()=>passage({clips:[copy]},{a:12*SR,b:18*SR},12*SR))
const raw=new Float32Array([.12,.3,-.4,.123])
assert.deepEqual(await revision(b,source.groups,b.groups,raw,0,2,true),raw)
const cedar=b.groups.find(g=>g.at===202.7)
const [left,right]=dry(b,[cedar],202*SR,3*SR)
const second=dry(b,[cedar],203*SR,SR)
assert.deepEqual(left.slice(SR,2*SR),second[0])
assert.deepEqual(right.slice(SR,2*SR),second[1])
const hand={kind:'hand',source:'first',at:2,trace:[[0,1,-1],[.052,1.25,1]],rate:18,power:.03,size:.24,focus:.21,side:1,d:.052,seed:14}
assert.deepEqual(particles(hand,b,1)[0],particles(hand,b)[1])
for(const g of [hand,...b.groups]){
 const events=particles(g,b)
 assert.ok(events.every(p=>p.d>0&&p.f>0&&Math.abs(p.pan)<=1&&Number.isFinite(p.power)))
}
console.log('Original, clipped and moved scores, unchanged audio, grain continuity and recorded gestures verified.')

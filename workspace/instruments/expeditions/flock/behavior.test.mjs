import assert from 'node:assert/strict'
import fs from 'node:fs'
import library from '../../library.cjs'
import {renderLine,setting} from '../../../montage/live.mjs'
import {bank,SR,dry,particles} from './engine.mjs'
import {example,phrase,sketch,resolve,weave,kinds} from './behaviors.mjs'
import {prepare,key} from './players.mjs'
const read=file=>fs.readFileSync(new URL(file,import.meta.url))
const b=bank(JSON.parse(read('score.json')),read('bank.wav').buffer,JSON.parse(read('draws.json')))
const player=id=>({source:'lab',weight:1,patch:setting(library.byId(id))})
const g=example('flock',16)
g.players=library.voices.map(v=>player(v.id))
const second=player('04')
second.patch.c[0]=.23
g.players.push(second)
const play=doc=>renderLine(library.byId(doc.patch.id),doc)
await prepare(b,[g],play)
assert.notEqual(key(g.players[3]),key(second))
assert.notDeepEqual(b.cores[key(g.players[3])].wave,b.cores[key(second)].wave)
assert.equal(new Set(particles(g,b).map(p=>p.id)).size,41)
function stats(g){
 const [l,r]=dry(b,[g],0,16*SR)
 assert.ok(l.every(Number.isFinite)&&r.every(Number.isFinite))
 assert.deepEqual(l,dry(b,[JSON.parse(JSON.stringify(g))],0,16*SR)[0])
 const peak=l.reduce((s,x)=>Math.max(s,Math.abs(x)),0)
 const rms=Math.sqrt(l.reduce((s,x)=>s+x*x,0)/l.length)
 assert.ok(rms>.0001&&peak<1)
 assert.notDeepEqual(l,r)
 console.log(g.behavior,peak.toFixed(3),rms.toFixed(4))
}
stats(g)
const signatures=new Set()
for(const kind of kinds){
 const group=example(kind,16)
 stats(group)
 signatures.add(JSON.stringify(particles(group,b).map(p=>[p.hz,p.power,p.pan])))
}
assert.equal(signatures.size,kinds.length)
const first=example('flock',10),later=example('flock',10)
later.players=[{source:'earth',weight:1}];later.ratios.reverse()
weave([first,later],first,later)
const meet=resolve([first,later])
assert.ok(particles(meet[0],b).some(p=>p.id==='earth'))
assert.ok(particles(meet[1],b).some(p=>p.id==='ice'))
assert.deepEqual(resolve(meet),meet)
later.mute=true
assert.equal(resolve([first,later])[0].meeting,undefined)
const shape=sketch([[.1,1],[.7,1.5],[.5,1.25],[.8,1]],true)
assert.deepEqual(shape.ratios,[1,1.25,1])
const path=phrase([{at:1,dur:1,hz:216.84},{at:3,dur:2,hz:216.84*2**(110/1200)}],216.84)
assert.equal(path.at,1);assert.equal(path.d,4);assert.ok(Math.abs(path.ratios.at(-1)-2**(110/1200))<1e-9)
const solo=example('flock',4);solo.players=[{source:'ice',weight:0},{source:'head',weight:1,cents:1200}]
const events=particles(solo,b)
assert.ok(events.every(p=>p.id==='head'))
solo.players[1].cents=0
assert.equal(events[1].hz,2*particles(solo,b)[1].hz)
solo.players[1].mute=true
assert.deepEqual(particles(solo,b),[])
console.log('All 40 models, independent chambers, seven behaviors, crossing, drawing, pitch and mute passed.')

const bass=example('flock',5)
bass.players=[player('38')]
const normal=particles(bass,b)
bass.players[0].register='near'
assert.ok(particles(bass,b).every(p=>p.hz>30&&p.hz<63))
bass.players[0].register='home'
assert.ok(Math.abs(particles(bass,b)[2].hz/normal[2].hz-44/b.tonic)<1e-10)
const firstTake=example('flock',6)
firstTake.players=[player('04'),player('20'),player('11')]
const cache={cores:{},tonic:b.tonic}
let calls=0
const worker=async doc=>{calls++;return play(doc)}
await Promise.all([prepare(cache,[firstTake],worker),prepare(cache,[firstTake],worker)])
assert.equal(calls,3)
console.log('Pitch registers and shared preparation verified.')

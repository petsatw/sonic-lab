import assert from 'node:assert/strict'
import library from '../instruments/library.cjs'
import {setting,orbit,renderLine,gestures} from './live.mjs'
import {place,fromClips,instrumentRow} from './notes.mjs'
import {rate,copy,layer} from './edit.mjs'

assert.equal(library.voices.length,40)
let checks=0
for(const v of library.voices){
 const patch=setting(v)
 for(let method=0;method<gestures(v).length;method++){
  const play=hz=>renderLine(v,{patch,seconds:1,notes:[{at:0,hz,dur:.85,method,force:.7}]})
  const a=play(v.root),b=play(v.root*2**(110/1200))
  assert.ok(a.every(Number.isFinite)&&b.every(Number.isFinite),v.name)
  assert.ok(a.some((x,i)=>Math.abs(x-b[i])>1e-6),v.name+' '+method)
  checks++
 }
}
console.log(checks+' gestures across 40 models responded to a 110 cent change.')

const v=library.byId('38'),patch=orbit(v)
assert.deepEqual(patch.c,[.67,.39,.93,.9])
const note={at:0,hz:patch.home,dur:2,force:.7}
const doc={voice:'lab:38',patch,notes:[note],seconds:2,a:0,row:0}
const actual=renderLine(v,doc)
const player=new library.Player('38',rate)
player.apply({c:patch.c,angle:.94*Math.PI,radius:.5,rate:.5,pitch:2**(-727/1200),rub:.7})
const l=new Float32Array(2*rate),r=l.slice()
let worst=0
for(let t=0;t+128<l.length-576;t+=128){
 player.mix(l,r,t,128,t)
 for(let i=t;i<t+128;i++)worst=Math.max(worst,Math.abs(l[i]-actual[i*2]),Math.abs(r[i]-actual[i*2+1]))
}
assert.ok(worst<1e-6,'Periapsis differs from the library by '+worst)
console.log('Periapsis Long Transit max error before the end fade',worst)
note.hand=[[0,.25,.1],[1,.75,.9]]
const pr={rows:[instrumentRow(doc.voice,patch,v.name)],length:0,markers:[]}
place(pr,doc,'take1','ff',false,v.name)
const target={rows:[],length:0,markers:[]}
layer(target,copy(pr,{a:rate/2,b:rate*1.5,row:0}),0)
const restored=await fromClips(target.rows[0],0,rate,{},async()=>doc)
assert.deepEqual(restored.patch,patch)
assert.equal(restored.voice,doc.voice)
assert.equal(restored.notes[0].dur,1)
assert.deepEqual(restored.notes[0].hand.map(([t,x])=>[t,x]),[[0,.375],[1,.625]])
console.log('A partial copy preserved tuning, gesture and touch path in a new arrangement.')

import {scoredPlucks} from './notes.mjs'
import {scores} from './voicing.mjs'
import './patches.mjs'
const moth=library.byId('11')
const selection=[{p:'07',i:1,at:rate,in:54*rate,len:18*rate}]
const plucks=scoredPlucks(selection,rate,rate*19,scores,moth)
assert.equal(plucks.length,6)
assert.deepEqual(plucks.map(n=>n.at),[1,1.88,2.2,12,12.88,13.2])
assert.deepEqual(plucks[0].voicing.score,scores['07/1'].find(q=>q.at===55*rate).score)
assert.equal(scoredPlucks([{...selection[0],take:'own'}],rate,19*rate,scores,moth).length,0)
renderLine(moth,{notes:plucks,patch:setting(moth),seconds:18})
console.log('Silk Moth plucks retain the score tuning and the offset after a move.')

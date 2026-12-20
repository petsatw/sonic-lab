import assert from 'node:assert/strict'
import {original,rate,copy,layer,zoomWindow,extendScore} from './edit.mjs'
import {sourceKey,crop,fromClips,place,move,shift,insert,phraseLimit} from './notes.mjs'
const first={at:0,dur:2,force:.8,hz:216.84,curve:[[0,0,1],[.5,110,1],[1,0,.5]]}
const second={at:2,dur:1,force:.75,hz:231}
const line=[first,second]
const pr=original({id:'07',parts:['bass','moth','cedar'].map(name=>({name})),scenes:[],title:'Test'})
const src=pr.rows[2]
assert.equal(sourceKey(src.clips[0]),2)
const cut=crop(line,.5,1.5)
assert.deepEqual(cut[0].curve,[[0,55,1],[.5,110,1],[1,55,.75]])
assert.equal((await fromClips(src,rate,3*rate,{2:line})).notes[0].curve[0][1],110)
const edit=insert(line,{...second,at:.75,dur:.5})
assert.equal(edit.length,4)
assert.deepEqual(edit.map(n=>n.at),[0,.75,1.25,2])
shift(edit,1200)
assert.equal(first.hz,216.84)
assert.equal(edit[0].hz,2*first.hz)
move(edit,edit[0],2,400,3,true)
assert.equal(edit[0].dur,.75)
const doc={a:rate,row:2,voice:2,seconds:3}
place(pr,doc,'one','ff',true,'new melody')
assert.equal(pr.rows[3].clips[0].take,'one')
const piece=copy(pr,{row:3,a:rate*1.5,b:rate*2.5})
const other={rows:[],markers:[],length:0}
layer(other,piece,0)
const load=async key=>{assert.equal(key,'one');return {notes:line}}
assert.deepEqual((await fromClips(other.rows[0],0,rate,{},load)).notes,cut)
place(pr,doc,'two','ff',false,'replacement')
assert.equal(src.clips.length,3)
assert.equal(src.clips[1].take,'two')
assert.equal(src.clips[2].in,4*rate)
console.log('Pitch curves, drawing, movement, layer, cross-piece copy and replacement passed.')

const frames=16*rate
const zoomed=zoomWindow(0,frames,frames,.5,12*rate)
assert.deepEqual(zoomed,{view:6*rate,span:8*rate})
assert.deepEqual(zoomWindow(zoomed.view,zoomed.span,frames,Infinity,12*rate),{view:0,span:frames})
assert.deepEqual(zoomWindow(0,frames,frames,.001,frames),{view:frames-rate/10,span:rate/10})
assert.deepEqual(zoomWindow(0,1200,1200,.5,600),{view:0,span:1200})
const track={clips:[{at:0,len:frames},{at:34*rate,len:frames}]}
const score={length:50*rate,rows:[structuredClone(track)]}
assert.deepEqual(extendScore(score,16),{row:-1,a:50*rate,b:66*rate})
assert.deepEqual(extendScore(score,180),{row:-1,a:66*rate,b:186*rate})
assert.deepEqual(score.rows,[track])
for(const invalid of [0,-1,NaN,3600])assert.throws(()=>extendScore(score,invalid))
assert.equal(score.length,246*rate)
assert.equal(phraseLimit(track,0,frames),34)
assert.equal(phraseLimit(track,rate,2*rate),1)
assert.equal(phraseLimit(track,34*rate,50*rate),120)
assert.equal(phraseLimit(track,3590*rate,3599*rate),10)
console.log('Score zoom, time extension, clip boundaries and length limits passed.')

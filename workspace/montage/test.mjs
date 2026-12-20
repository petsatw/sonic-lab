import assert from 'node:assert/strict'
import {original,copy,paste,remove,move,split,adjust,rate,round,parse,time,clone} from './edit.mjs'
const work=id=>original({id,title:'test',parts:['a','b','c'].map(name=>({name})),scenes:[{at:0,title:'A'},{at:3,title:'B'},{at:40,title:'C'}]})
const a=work('01'), b=work('02')
const range={a:rate,b:rate*5,row:-1}
const clip=copy(a,range)
const s=paste(b,clip,rate*2,true)
assert.equal(b.length,484*rate)
for(const r of b.rows)assert.deepEqual(r.clips.map(c=>[c.p,c.at/rate,c.in/rate]),[['02',0,0],['01',2,1],['02',6,2]])
assert.deepEqual(b.markers.map(m=>m.at/rate),[0,2,4,6,7,44])
remove(b,s,true)
assert.equal(b.length,480*rate)
assert.deepEqual(b.markers.map(m=>m.at/rate),[0,3,40])
const pair=copy(a,{...range,row:[0,2]})
assert.equal(pair.rows.length,2)
paste(b,pair,12*rate)
assert.equal(b.rows.length,5)
const one=copy(a,{...range,row:1})
const sel=paste(b,one,rate*4,false)
assert.equal(b.rows[sel.row].clips[0].i,1)
assert.equal(b.rows.length,6)
move(b,sel.row,0,rate*2)
assert.equal(b.rows[5].clips[0].at,2*rate)
assert.equal(b.rows[0].clips[0].at,0)
adjust(a,range,-3,rate,rate)
split(a,{row:1,a:3*rate,b:3*rate})
assert.equal(a.rows[1].clips[2].offset,2*rate)
assert.equal(a.rows[1].clips[2].gain,-3)
assert.equal(clip.rows[1].clips[0].gain,0)
assert.equal(parse(time(round(61.735))),round(61.735))
console.log('Cross-piece splice, layer, movement, ranges, split envelopes and time checks passed')
import {expand} from './edit.mjs'
const stereo=original({id:'03',title:'Stereo',scenes:[],parts:[{name:'Stereo',master:true}]})
adjust(stereo,range,-6,12,17)
expand(stereo,new Map([['03',{id:'03',verified:true,parts:[{name:'a'},{name:'b'}]}]]))
assert.equal(stereo.rows.length,2)
assert.equal(stereo.rows[1].clips[1].i,1)
assert.equal(stereo.rows[1].clips[1].head,12)
assert.equal(stereo.rows[1].clips[1].gain,-6)
assert.equal(stereo.rows[1].clips[1].in,rate)
console.log('Stereo expansion retained source offsets, gain and fades.')
import {replace} from './edit.mjs'
const target=work('03'), replacement=copy(work('08'),{a:17*rate,b:20*rate,row:-1})
replace(target,replacement,{a:7*rate,b:9*rate,row:-1})
assert.equal(target.length,481*rate)
assert.deepEqual(target.rows[1].clips.map(c=>[c.p,c.at/rate,c.in/rate]),[['03',0,0],['08',7,17],['03',10,9]])
const before=clone(target.rows[0])
replace(target,one,{a:rate,b:rate*6,row:1})
assert.deepEqual(target.rows[0],before)
assert.equal(target.length,481*rate)
assert.equal(target.rows[1].clips[1].p,'01')
assert.equal(target.rows[1].clips[2].at,rate*6)
console.log('Whole passage and individual instrument replacement passed')
const mix=work('11')
mix.rows[1].solo=true
assert.deepEqual(copy(mix,range).rows.map(r=>r.mute),[true,false,true])
assert.equal(copy(mix,{...range,row:2}).rows[0].mute,false)
import {moveSection} from './edit.mjs'
const scene=work('09')
scene.rows[1].solo=true
const sel2=moveSection(scene,{row:-1,a:3*rate,b:40*rate},60*rate)
assert.equal(scene.length,rate*480)
assert.deepEqual(sel2,{row:-1,a:23*rate,b:60*rate})
assert.deepEqual(scene.rows[1].clips.map(c=>c.in/rate),[0,40,3,60])
assert.equal(scene.rows[1].solo,true)
assert.deepEqual(scene.markers.map(m=>[m.at/rate,m.title]),[[0,'A'],[3,'C'],[23,'B'],[60,'C']])
moveSection(scene,sel2,3*rate)
assert.equal(scene.length,rate*480)
for(const r of scene.rows)for(const c of r.clips)assert.equal(c.in,c.at)
console.log('Whole scene moves preserve source frames, channel controls and duration.')
import {preview} from './edit.mjs'
const trial=work('07')
trial.rows[1].mute=true
trial.rows[2].solo=true
const windowed={row:1,a:2*rate,b:13*rate}
const isolated=preview(trial,windowed,0,'selection')
assert.equal(isolated.scope,'b')
assert.deepEqual([isolated.a,isolated.b,isolated.project.rows.length,isolated.project.rows[0].mute],[2*rate,13*rate,1,false])
const surrounding=preview(trial,windowed,42,'context')
assert.deepEqual([surrounding.a,surrounding.b,surrounding.project.rows],[2*rate,13*rate,trial.rows.map(r=>({...r,solo:false}))])
assert.equal(trial.rows[1].mute,true)
assert.equal(preview(trial,{...windowed,b:478*rate},0,'context').b,478*rate)
assert.equal(preview(trial,windowed,52,'play').a,52)
assert.equal(preview(trial,windowed,52,'play',true).a,windowed.a)
assert.throws(()=>preview(trial,{row:0,a:0,b:0},0,'selection'))
console.log('Selection, mix, identical intervals, looping and mute/solo routing passed.')
import {rowRange,toggleRow,slide} from './edit.mjs'
assert.deepEqual(rowRange(4,1),[1,2,3,4])
assert.deepEqual(rowRange(1,4),[1,2,3,4])
assert.deepEqual(toggleRow(toggleRow(0,2),1),[0,1,2])
assert.deepEqual(toggleRow([0,1,2],1),[0,2])
assert.equal(toggleRow([0,2],0),2)
assert.equal(toggleRow(2,2),null)
const exchange=work('07'),prior=clone(exchange)
const opening=slide(exchange,{row:2,a:11*rate,b:51*rate},0)
slide(exchange,{row:0,a:0,b:36*rate},opening.b)
assert.equal(exchange.rows[0].clips.find(c=>c.at===40*rate).in,0)
assert.equal(exchange.rows[2].clips[0].in,11*rate)
assert.equal(exchange.rows[2].clips[1].at,51*rate)
assert.deepEqual(exchange.rows[1],prior.rows[1])
assert.deepEqual(exchange.markers,prior.markers)
assert.equal(exchange.length,prior.length)
const cluster=work('07')
cluster.rows[2].name=cluster.rows[0].name
const excerpt={row:[0,2],a:5*rate,b:10*rate}
adjust(cluster,excerpt,2,rate,rate)
split(cluster,{...excerpt,a:6*rate,b:6*rate})
const moved=slide(cluster,excerpt,5*rate+1)
const repeated=slide(cluster,moved,moved.b,true)
for(const i of [0,2]){
 const clips=cluster.rows[i].clips
 assert(clips.every((c,j)=>!j||clips[j-1].at+clips[j-1].len<=c.at))
 assert.equal(clips.find(c=>c.at===repeated.a+rate).offset,rate)
 assert.equal(clips.find(c=>c.at===moved.a).in,excerpt.a)
 assert.equal(clips.find(c=>c.at===repeated.a).i,i)
}
assert.deepEqual(cluster.rows[1],prior.rows[1])
console.log('Tape first, cedar second, rectangle, Shift toggles and multi-track moves and repeats passed.')

import {reorder,layer} from './edit.mjs'
const stack=work('07')
stack.rows[0].name=stack.rows[2].name
stack.rows[0].gain=-3
stack.rows[2].solo=true
const originalStack=clone(stack)
const two=copy(stack,{...range,row:[0,2]})
const selected=reorder(stack,{...range,row:[0,2]},2,1)
assert.deepEqual(selected,{...range,row:[0,1]})
assert.deepEqual(stack.rows,[originalStack.rows[0],originalStack.rows[2],originalStack.rows[1]])
assert.equal(reorder(stack,{...range,row:0},0,2).row,2)
assert.equal(reorder(stack,range,2,0).row,-1)
const layeredSelection=layer(stack,two,20*rate)
assert.deepEqual(layeredSelection,{a:20*rate,b:24*rate,row:[1,3]})
assert.deepEqual(stack.rows.map(r=>r.clips[0].i),[0,0,2,2,1])
assert.equal(new Set(stack.rows.map(r=>r.trackId)).size,5)
const fromLayer=copy(stack,{...layeredSelection,row:3})
reorder(stack,layeredSelection,3,0)
assert.equal(layer(stack,fromLayer,45*rate).row,1)
assert.equal(stack.rows[1].clips[0].at,45*rate)
assert.equal(stack.rows[0].clips[0].at,20*rate)
assert.equal(stack.rows[1].clips[0].in,rate)
assert.deepEqual(stack.markers,originalStack.markers)
assert.deepEqual(stack.rows[2],originalStack.rows[0])
assert.deepEqual(stack.rows[4],originalStack.rows[2])
const foreign=work('02')
assert.equal(layer(foreign,one,rate).row,2)
foreign.rows[1].name='unrelated'
foreign.rows[2].name='other'
assert.equal(layer(foreign,one,rate).row,4)
console.log('Track moves, repeated names, source-relative layers and selection remapping passed.')

import {numberTakes,takeAt,canSplit,deleteTracks} from './edit.mjs'
{
 const pr=work('01')
 const row=pr.rows[1]
 row.clips=[{...row.clips[0],take:'same-file',start:0,len:10*rate}]
 numberTakes(pr)
 const inside={row:1,a:rate,b:6*rate}
 assert.ok(canSplit(pr,inside))
 assert.deepEqual(takeAt(pr,1,rate),{row:1,a:0,b:10*rate})
 split(pr,inside)
 numberTakes(pr)
 assert.deepEqual(row.clips.map(c=>[c.takeNumber,c.start/rate]),[[1,0],[2,1],[3,6]])
 assert.deepEqual(takeAt(pr,1,rate),inside)
 assert.equal(canSplit(pr,inside),false)
 assert.deepEqual(takeAt(pr,1,6*rate),{row:1,a:6*rate,b:10*rate})
 assert.equal(takeAt(pr,1,10*rate),null)
 move(pr,1,1,13*rate)
 numberTakes(pr)
 assert.deepEqual(row.clips.map(c=>c.takeNumber),[1,3,2])
 assert.equal(takeAt(pr,1,rate),null)
 const other=clone(pr.rows[2])
 slide(pr,{row:1,a:7*rate,b:8*rate},20*rate)
 numberTakes(pr)
 assert.deepEqual(row.clips.map(c=>[c.at/rate,c.start/rate,c.len/rate]),[[0,0,1],[6,6,1],[8,8,2],[13,1,5],[20,7,1]])
 assert.equal(new Set(row.clips.map(c=>c.takeNumber)).size,5)
 assert.deepEqual(pr.rows[2],other)
 const markers=clone(pr.markers),duration=pr.length
 assert.throws(()=>deleteTracks(pr,-1,0))
 assert.throws(()=>deleteTracks(pr,[1,9],0))
 assert.equal(pr.rows.length,3)
 pr.rows[0].clips=[]
 assert.deepEqual(deleteTracks(pr,[0,1],rate),{row:-1,a:rate,b:rate})
 assert.deepEqual(pr.rows,[other])
 deleteTracks(pr,0,0)
 assert.deepEqual(pr.rows,[])
 assert.equal(pr.length,duration)
 assert.deepEqual(pr.markers,markers)
 console.log('Numbered takes, shared recordings, boundary clicks, partial moves and track deletion passed.')
}

import {trashEntry,restoreEntry} from './edit.mjs'
{
 const originalWork=work('01')
 const stem={origin:'first',title:'test',project:copy(originalWork,{row:0,a:0,b:rate})}
 const archive={projects:{first:originalWork,second:work('02')},passages:{excerpt:stem},favorites:{'01':true}}
 const initial=clone(archive)
 assert.throws(()=>trashEntry(archive,'01'))
 trashEntry(archive,'first')
 assert.deepEqual(Object.keys(archive.projects),['second'])
 assert.deepEqual(archive.passages.excerpt,initial.passages.excerpt)
 assert.throws(()=>trashEntry(archive,'first'))
 trashEntry(archive,'excerpt')
 const reopened=JSON.parse(JSON.stringify(archive))
 restoreEntry(reopened,'excerpt')
 assert.deepEqual(reopened.passages,initial.passages)
 assert.throws(()=>restoreEntry(reopened,'excerpt'))
 restoreEntry(reopened,'first')
 assert.deepEqual(reopened.projects,initial.projects)
 assert.deepEqual(reopened.favorites,initial.favorites)
 assert.deepEqual(reopened.trash,{})
 console.log('Trash preserves same-name arrangements, independent passage snapshots and exact links after reopening.')
}

import {setTakeSettings,takeSettings,fadeAt,moveSelection} from './edit.mjs'
{
 const pr=work('07')
 const c=pr.rows[0].clips[0]
 Object.assign(c,{take:'pearl',start:13,len:1600,span:1600,gain:8,head:1000,tail:400})
 const original=clone(c)
 split(pr,{row:0,a:400,b:1400})
 const [left,middle,right]=pr.rows[0].clips
 assert.deepEqual([left,middle,right].map(takeSettings),[
  {gain:8,head:400,tail:0},{gain:8,head:600,tail:200},{gain:8,head:0,tail:200}
 ])
 for(const piece of [left,middle,right]){
  for(let f=0;f<piece.len;f++)assert.equal(fadeAt(piece,f),fadeAt(original,piece.at+f))
 }
 setTakeSettings(middle,{head:0,gain:-4})
 setTakeSettings(middle,{gain:-4})
 assert.deepEqual(takeSettings(middle),{gain:-4,head:0,tail:200})
 for(let f=800;f<1000;f++)assert.equal(fadeAt(middle,f),fadeAt(original,400+f))
 setTakeSettings(left,{tail:25})
 assert.equal(fadeAt(left,399),0)
 assert.equal(fadeAt(left,100),fadeAt(original,100))
 setTakeSettings(right,{head:70})
 assert.equal(fadeAt(right,0),0)
 assert.equal(fadeAt(right,100),fadeAt(original,1500))
 setTakeSettings(right,{tail:0})
 assert.equal(fadeAt(right,199),1)
 assert.deepEqual(takeSettings(left),{gain:8,head:400,tail:25})
 console.log('Split curves are sample-identical and each piece has independent gain and fade resets.')
}
{
 const pr=work('07')
 const row=pr.rows[1]
 const c=row.clips[0]
 Object.assign(c,{take:'same',start:88,len:1600,span:1600,gain:-4,head:700,tail:500})
 numberTakes(pr)
 const slot=moveSelection(pr,{a:200,b:500,row:1},1100)
 numberTakes(pr)
 assert.deepEqual(slot,{a:1100,b:1400,row:2})
 assert.equal(pr.rows.length,4)
 assert.deepEqual(row.clips.map(c=>[c.at,c.len,c.start]),[[0,200,88],[500,1100,588]])
 const part=pr.rows[2].clips[0]
 assert.equal(part.start,288)
 assert.equal(part.gain,-4)
 assert.notEqual(part.takeNumber,c.takeNumber)
 assert.ok(!row.clips.some(piece=>piece.takeNumber===part.takeNumber))
 assert.notEqual(pr.rows[2].trackId,row.trackId)
 assert.equal(fadeAt(part,203),fadeAt(c,403))
 const originalRight=clone(row.clips[1])
 const next=move(pr,1,0,600)
 assert.equal(next.row,2)
 assert.deepEqual(row.clips,[originalRight])
 assert.equal(pr.rows[2].clips[0].takeNumber,1)
 assert.equal(pr.rows[2].clips[0].at,600)
 assert.equal(pr.rows[3].clips[0].at,1100)
 const group=work('07')
 const groupResult=moveSelection(group,{row:[0,2],a:100,b:400},150)
 assert.deepEqual(groupResult.row,[1,4])
 assert.equal(group.rows[2].name,'b')
 assert.equal(group.rows[2].clips.length,1)
 console.log('Moving an excerpt, a full take and a group over existing music retains all source audio.')
}

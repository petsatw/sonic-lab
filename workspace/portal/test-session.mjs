// Run the production audio engine in a temporary project over its inherited pipe.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import library from '../instruments/library.cjs'
import {setting,renderLine} from '../montage/live.mjs'
import {place,fromClips} from '../montage/notes.mjs'
import {rate,copy,layer,split,setTakeSettings,moveSelection} from '../montage/edit.mjs'
const root=fileURLToPath(new URL('../',import.meta.url))
const dir=mkdtempSync(join(tmpdir(),'montage-check-'))
let child,pipe,reader
function start(empty=false){
 child=spawn(join(root,'.venv/bin/python'),['-u','montage/server.py'],{cwd:root,
  env:{...process.env,SONIC_CHANNELS:'1',MONTAGE_SAVE:empty?join(dir,'standalone'):dir,...(empty?{MONTAGE_HOME:dir}:{}),MONTAGE_PORT:'8801'},
  stdio:['pipe','ignore','inherit','pipe']})
 pipe=child.stdio[3]
 reader=pipe[Symbol.asyncIterator]()
}
async function stop(){
 const exit=once(child,'exit')
 child.stdin.end()
 await exit
}
async function request(path,data){
 const binary=Buffer.isBuffer(data)
 const body=binary?data:Buffer.from(data?JSON.stringify(data):'')
 const headers={host:'127.0.0.1:8801','content-type':binary?'application/octet-stream':'application/json','content-length':String(body.length)}
 pipe.write(JSON.stringify({method:data?'POST':'GET',path,headers})+'\n')
 if(body.length)pipe.write(body)
 const next=async()=>{const {value,done}=await reader.next();assert.ok(!done);return value}
 let chunk=await next()
 while(!chunk.includes(10))chunk=Buffer.concat([chunk,await next()])
 const i=chunk.indexOf(10),[status,type,size]=JSON.parse(chunk.subarray(0,i))
 let result=chunk.subarray(i+1)
 while(result.length<size)result=Buffer.concat([result,await next()])
 assert.equal(status,200,result.subarray(0,200).toString())
 return type==='application/json'?JSON.parse(result):result
}
try{
 start()
 assert.equal((await request('/montage-health')).partialFades,true)
 const draft={name:'A small slide',voice:2,at:1,seconds:2,trackId:null,piece:'take',notes:[{at:.2,hz:231.065,dur:1.25,force:.8,curve:[[0,0,1],[.75,-110,.7],[1,-110,.6]]}]}
 const item=await request('/melody-draft',draft)
 assert.deepEqual(await request('/session'),{rev:0,projects:{}})
 const raw=await request('/melody',item)
 assert.equal(raw.length,rate*2*8)
 const header=Buffer.from(JSON.stringify({piece:'take',instrument:'Cedar pipe',rate,frames:rate*2,melody:item,events:[{frame:9600,hz:231.065}]}))
 const n=Buffer.alloc(4);n.writeUInt32LE(header.length)
 const {key}=await request('/take',Buffer.concat([n,header,raw]))
 const project={rows:[],markers:[],length:0,title:'Draft check'}
 const selection=place(project,{...item,a:rate,row:-1},key,'ff',true,'Cedar pipe')
 const clip=copy(project,selection)
 layer(project,clip,4*rate)
 assert.equal((await request('/session',{rev:0,projects:{'test-project':project}})).rev,1)
 await stop()
 start()
 const saved=(await request('/session')).projects['test-project']
 assert.deepEqual(saved,project)
 assert.deepEqual((await request('/melodies'))[0],item)
 const reopened=await fromClips(saved.rows[1],4*rate,6*rate,{},id=>request('/melody-source',{key:id}))
 assert.deepEqual(reopened.notes,item.notes)
 assert.equal(reopened.voice,item.voice)
 // Exercise the same split, mix and export code used by the web editor.
 const test=structuredClone(saved)
 const c=test.rows[0].clips[0]
 setTakeSettings(c,{gain:-6,head:rate,tail:rate/2})
 const mix=(project,path='/listen')=>request(path,{project,start:rate,size:rate*2})
 const baseline=await mix(test)
 const exported=await mix(test,'/export')
 split(test,{row:0,a:rate+rate/2,b:rate*3-100})
 assert.deepEqual(await mix(test),baseline)
 assert.deepEqual(await mix(test,'/export'),exported)
 setTakeSettings(test.rows[0].clips[0],{tail:100})
 const changed=await mix(test)
 assert.deepEqual(changed.subarray(0,(rate/2-100)*8),baseline.subarray(0,(rate/2-100)*8))
 assert.deepEqual(changed.subarray(rate/2*8),baseline.subarray(rate/2*8))
 const target=moveSelection(test,{row:0,a:rate,b:rate+rate/2},2*rate)
 assert.equal(target.row,1)
 const over=await mix(test)
 const read=(buf,frame)=>buf.readFloatLE(frame*8)
 let nonzero=false
 for(let i=0;i<rate/2;i++){
  const first=read(changed,i),second=read(changed,rate+i)
  if(first&&second)nonzero=true
  assert.ok(Math.abs(read(over,rate+i)-first-second)<1e-6)
 }
 assert.ok(nonzero)
 assert.ok(over.subarray(0,rate/2*8).every(x=>x===0))
 console.log('Sample-identical split in preview and WAV, independent edge edits and additive overlap verified.')
 // A blank arrangement should still work when there are no rendered Crossings files.
 await stop()
 const v=library.byId('04'),patch=setting(v)
 const phrase={...draft,piece:'blank-test',voice:'lab:04',patch,notes:[{at:0,dur:1,hz:v.root,force:.6,hand:[[0,.51,.5],[1,.44,.89]]}]}
 start(true)
 const emptyItem=await request('/melody-draft',phrase)
 assert.deepEqual(emptyItem.patch,patch)
 const samples=Buffer.from(renderLine(v,phrase).buffer)
 const meta=Buffer.from(JSON.stringify({piece:'take',frames:rate*2,melody:emptyItem,events:[{frame:0}]}))
 n.writeUInt32LE(meta.length)
 const take=await request('/take',Buffer.concat([n,meta,samples]))
 const blank={title:'Blank',rows:[],markers:[],length:0}
 place(blank,{...phrase,a:0,row:-1},take.key,'ff',true,v.name)
 await request('/session',{rev:0,projects:{'blank-test':blank}})
 await stop()
 start(true)
 const restored=(await request('/session')).projects['blank-test']
 const audio=await request('/listen',{project:restored,start:0,size:rate*2})
 assert.deepEqual(audio,samples)
 const line=await fromClips(restored.rows[0],0,2*rate,{},key=>request('/melody-source',{key}))
 assert.deepEqual(line.patch,patch)
 assert.deepEqual(line.notes,phrase.notes)
 console.log('Blank project with no archive reopened its instrument, gestures and exact rendered audio.')
 console.log('Saved draft and take, copied to a new track, restarted the engine and reopened the exact notes and contours.')
}finally{
 if(child?.exitCode===null)await stop()
 rmSync(dir,{recursive:true,force:true})
}

import assert from 'node:assert/strict'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,rmSync,existsSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {applyField,validateFields} from '../montage/fields.mjs'

import {mergeAdditions} from '../montage/transport.mjs'
const fields={gravity:[[0,0],[1,1],[2,0]]}
validateFields(fields)
assert.throws(()=>validateFields({x:[[1,0],[1,1]]}))
const test=[{at:0,dur:2,curve:[[0,1,1],[1,3,1]]}]
applyField(test,fields,{field:'gravity',cents:50,force:.5},0)
assert.deepEqual(test[0].curve,[[0,1,1],[.5,52,.5],[1,3,1]])

const dir=mkdtempSync(join(tmpdir(),'sonic-commands-'))
const port=String(20000+process.pid%20000),origin='http://127.0.0.1:'+port
const env={...process.env,MONTAGE_SAVE:dir,SONIC_PORT:port}
let child
async function start(){
 child=spawn(process.execPath,['portal/server.mjs'],{env,stdio:['pipe','pipe','inherit']})
 await once(child.stdout,'data')
 child.stdout.resume()
}
async function stop(){
 const done=once(child,'exit')
 child.kill()
 await done
}
async function call(data,status=200,url='/api/commands'){
 const r=await fetch(origin+url,data?{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
 if(r.status!==status)assert.fail(r.status+' '+JSON.stringify(data)+' '+await r.text())
 return r.headers.get('content-type')==='audio/wav'?Buffer.from(await r.arrayBuffer()):r.json()
}
try{
 await start()
 await call(null,200,'/montage/revision')
 const catalog=await call(null,200,'/api')
 assert.equal(catalog.instruments.length,40)
 assert.deepEqual(Object.keys(catalog.commands).sort(),Object.keys(catalog.schemas).sort())
 await call({command:'fork_arrangement',project:'new',title:'Missing rev'},400)
 await call({command:'inspect_selection',typo:1},400)
 assert.equal((await call({command:'inspect_selection'})).rev,0)
 const phrase={seconds:2,notes:[{at:0,hz:220,force:.7,dur:1.7}]}
 const lab=catalog.instruments[0]
 const fork={command:'fork_arrangement',rev:0,title:'Isolated control',project:'new',fields,
  steps:[{type:'perform_phrase',phrase,at:0,voice:2,bind:{field:'gravity',cents:12}},
   {type:'perform_phrase',phrase,at:0,voice:lab.voice,cents:1200*Math.log2(lab.root/220),bind:{field:'gravity',control:0,target:.2}}]}
 await call({...fork,steps:[...fork.steps,{type:'no'}]},400)
 const silent={type:'perform_phrase',phrase:{seconds:1,notes:[{at:0,dur:.5,hz:220,force:0,vol:0}]},at:0,voice:2}
 await call({...fork,steps:[fork.steps[0],silent]},400)
 assert.equal(existsSync(join(dir,'takes')),false)
 const {project,rev,takes}=await call(fork)
 const browser={rev:0,projects:{mine:{title:'Unsaved'}}}
 assert.ok(mergeAdditions(browser,await call(null,200,'/montage/session')))
 assert.equal(browser.projects.mine.title,'Unsaved')
 assert.ok(browser.projects[project])
 assert.ok(!mergeAdditions(browser,{rev:2,projects:{}}))
 assert.equal(browser.rev,1)
 assert.equal(rev,1)
 assert.equal(takes.length,2)
 await call(fork,409)
 const range={project,start:0,end:2}
 await call({...range,rev,rows:[0]},200,'/api/editor')
 assert.equal((await call({command:'inspect_selection'})).selection.rows.length,1)
 const inventory=await call({command:'inventory'})
 assert.equal(inventory.projects[0].id,project)
 const source=await call({command:'extract_phrase',...range,row:0})
 assert.equal(source.phrase.notes[0].curve[1][1],12)
 const m=await call({command:'analyze_passage',...range,rows:[0],otherRows:[1]})
 assert.ok(m.jointWindows>0&&m.roughness.length===41)
 assert.ok(m.windows[0].peaksHz.some(f=>Math.abs(f-220)<4))
 const variation=await call({...fork,rev,project,title:'Soft',steps:[{type:'adjust',start:0,end:2,db:-6}]})
 const match=await call({command:'compare_variations',a:range,b:{...range,project:variation.project}})
 assert.ok(Math.abs(match.a.gainDb+6)<.001)
 const a=await call(match.a),b=await call(match.b)
 assert.equal(a.length,44+6*96000)
 assert.ok(a.equals(b))
 const entry=await call({command:'record_observation',...range,rev:2,note:'test only',tags:['tuning']})
 assert.equal(entry.rev,3)
 await call({...fork,rev:3,steps:[{type:'layer',...range,at:0},{type:'mix',row:0,gainDb:-3},{type:'remove',start:1,end:2,rows:[1]}]})
 assert.equal((await call({command:'inspect_selection',project})).tracks[0].gain,0)
 await stop()
 await start()
 assert.equal((await call({command:'recall',query:'tuning'})).observations[0].note,'test only')
 assert.equal((await call({command:'lineage',project})).recipe.takes[0].sha256,takes[0].sha256)
 assert.ok((await call(match.a)).equals(a))
 const observed=await call({command:'render_passage',project:entry.id,start:0,end:2})
 assert.ok(observed.equals(await call({command:'render_passage',...range})))
 const replay=await call({command:'perform_phrase',rev:4,project:'new',title:'Repeat',at:0,borrowFields:project,
  phrase,voice:2,bind:{field:'gravity',cents:12}})
 assert.equal(replay.takes[0].sha256,takes[0].sha256)
 const reordered=await call({...fork,rev:5,steps:[...fork.steps].reverse()})
 assert.deepEqual(reordered.takes.map(t=>t.sha256).reverse(),takes.map(t=>t.sha256))
 const rpc=execFileSync(process.execPath,['portal/agent.mjs','--mcp'],{env,input:[
  {id:1,method:'initialize'},{id:2,method:'tools/list'},{id:3,method:'tools/call',params:{name:'recall'}}].map(x=>JSON.stringify({jsonrpc:'2.0',...x})).join('\n')+'\n'})
 assert.ok(rpc.toString().includes('test only'))
 if((await call(null,200,'/montage/catalog')).works.some(w=>w.id==='07')){
  for(let i=0;i<100;i++){
   if((await call(null,200,'/montage/status')).ready.includes('07'))break
   await wait(250)
  }
  const plucks=await call({command:'extract_phrase',project:'07',start:54,end:72,row:1})
  assert.equal(plucks.phrase.notes.length,6)
  const line=await call({command:'extract_phrase',project:'07',start:0,end:20,row:2})
  assert.ok(line.phrase.notes.length)
  const extracted=await call({command:'perform_phrase',rev:6,project:'new',title:'Moved',at:0,
   phrase:{project:'07',row:1,start:54,end:72}})
  const saved=await call({command:'lineage',project:extracted.project})
  assert.equal(saved.recipe.steps[0].phrase.notes.length,6)
}
 const example=JSON.parse(readFileSync('examples/shared-breath.json','utf8'))
 const demo=await call({...example,rev:(await call({command:'inspect_selection'})).rev})
 assert.equal(demo.takes.length,2)
 const measured=await call({command:'analyze_passage',project:demo.project,start:0,end:4})
 assert.ok(measured.peak>0&&measured.peak<1)
 execFileSync(process.execPath,['portal/test.mjs'],{env,stdio:'inherit'})
 console.log('Commands, fields, fork isolation, matched WAV, hearing, history, restart and MCP passed.')
}finally{
 if(child?.exitCode===null&&child.signalCode===null)await stop()
 rmSync(dir,{recursive:true,force:true})
}

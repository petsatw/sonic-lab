import {schemas} from './schemas.mjs'
import {randomUUID,createHash} from 'node:crypto'
import {Worker} from 'node:worker_threads'
import {once} from 'node:events'
import library from '../instruments/library.cjs'
import {original,copy,layer,adjust,remove,round,rate} from '../montage/edit.mjs'
import {scores,mapRange} from '../montage/voicing.mjs'
import '../montage/patches.mjs'
import {fromClips,place,shift,scoredPlucks} from '../montage/notes.mjs'
import {setting,gestures} from '../montage/live.mjs'
import {applyField,validateFields,number} from '../montage/fields.mjs'

const catalog={
 schemas,version:1,units:'Seconds, hertz, cents, dB. Zero-based row indexes. Ranges exclude end.',
 commands:{
  inventory:'List project IDs, passages, saved drafts, source readiness and current revision.',
  inspect_selection:'Optional project (ID), start, end, rows. Omit project for last active editor selection. Without a selection returns inventory.',
  extract_phrase:'project, row, start, end OR draft (melody inbox ID). Returns editable notes.',
  fork_arrangement:'rev, project (ID or "new"), title, optional fields, borrowFields (project ID), steps. Always creates a new version.',
  perform_phrase:'Create a named fork with one perform_phrase step. Use project new for a blank arrangement.',
  render_passage:'project, start, end, optional rows, gainDb (-80 to 0). Returns stereo 48 kHz PCM24 WAV.',
  analyze_passage:'project, start, end (4096 frames to 30s), optional rows and otherRows for spectral interaction.',
  compare_variations:'a and b each specify project, start, end, optional rows. Equal lengths up to 30s. Returns RMS-matched render commands.',
  record_observation:'rev, project, start, end, note, optional rows, tags, hypothesis and evidence.',
  recall:'Optional query. Search observations, hypotheses, tags and evidence.',
  lineage:'project. Retrieve saved fork recipe and parent.',
 },
 steps:{
  perform_phrase:'at, voice (2,3,4 or lab:01…lab:40), phrase ({notes,seconds}, {draft} or {project,row,start,end}), optional cents, patch, bind, name. Adds a track.',
  layer:'project, start, end, optional rows, at. Copy printed audio onto separate lanes.',
  adjust:'start, end, optional rows, db, fadeIn, fadeOut.',
  remove:'start, end, optional rows. Leaves a gap.',
  mix:'row, optional gainDb, mute, solo.'
 },
 fields:'{name:[[seconds,0..1],...]}. bind:{field:name,cents?,force?,control?,target?}. Control index sampled at attack. Pitch and force follow contours.',
 instruments:library.voices.map(v=>({voice:'lab:'+v.id,name:v.name,root:v.root,controls:v.controls.map(c=>c.name),gestures:gestures(v)})),
 libraryDigest:library.digest
}
function text(value,max=120){
 if(typeof value!=='string'||!value.trim()||value.length>max)throw Error('Expected text of 1–'+max+' characters')
 return value.trim()
}
function rowIndex(pr,i){
 if(!Number.isInteger(i)||!pr.rows[i])throw Error('Unknown track '+i)
 return i
}
function interval(pr,{start,end,rows}){
 const a=round(number(start,0,3600,'Start')),b=round(number(end,0,3600,'End'))
 if(a>=b||b>pr.length)throw Error('Choose a nonempty interval inside the arrangement')
 if(rows!==undefined){
  if(!Array.isArray(rows)||!rows.length||new Set(rows).size!==rows.length)throw Error('Expected distinct track indexes')
  rows.forEach(i=>rowIndex(pr,i))
 }
 return {a,b,row:rows??-1}
}
function selectionDetails(pr,d){
 const range=interval(pr,d)
 // Preserve empty selections and original lane numbers when inspecting rests.
 return {start:d.start,end:d.end,rows:pr.rows.flatMap((r,row)=>{
  if(d.rows&&!d.rows.includes(row))return []
  const clips=r.clips.filter(c=>c.at<range.b&&c.at+c.len>range.a)
  return [{row,name:r.name,clips:clips.map(({wave,...clip})=>clip)}]
 })}
}
function audition(pr,d){
 const {a,b}=interval(pr,d)
 if(d.rows)pr={...pr,rows:d.rows.map(i=>({...pr.rows[i],mute:false,solo:false}))}
 return {project:pr,start:a,size:b-a}
}
function physical(doc){
 const worker=new Worker(new URL('./perform.mjs',import.meta.url),{workerData:doc})
 return once(worker,'message').then(([x])=>x)
}
function waveform(x){
 const peaks=[]
 for(let i=0;i<x.length;i+=4800){
  let peak=0
  for(let j=i;j<Math.min(x.length,i+4800);j++)peak=Math.max(peak,Math.abs(x[j]))
  peaks.push(peak)
 }
 const high=Math.max(...peaks)||1
 return peaks.map(v=>Math.round(255*(v/high)**.57).toString(16).padStart(2,'0')).join('')
}
function checkPatch(v,p){
 if(p.id!==v.id||!Array.isArray(p.c)||p.c.length!==v.controls.length)throw Error('Patch does not match instrument')
 for(const k of ['wet','rate','depth','position'])number(p[k],0,1,k)
 p.c.forEach(x=>number(x,0,1,'Control'))
 number(p.home,1,24000,'Home pitch')
 if(!Number.isInteger(p.method)||!gestures(v)[p.method])throw Error('Unknown gesture')
}
function conflict(){throw Object.assign(Error('Session changed. Inspect the current revision before trying again.'),{status:409})}

export function studio(origin){
 let cursor=null,busy=false
 async function request(path,data){
  const raw=Buffer.isBuffer(data)
  const r=await fetch(origin+'/montage/'+path,data===undefined?{}:{
   method:'POST',headers:{Origin:origin,'Content-Type':raw?'application/octet-stream':'application/json'},
   body:raw?data:JSON.stringify(data)})
  if(!r.ok)throw Object.assign(Error((await r.json()).error),{status:r.status})
  return r
 }
 const json=async(...args)=>(await request(...args)).json()
 async function run(input){
  if(input.command==='perform_phrase'){
   const {rev,project,title,fields,borrowFields,command,...step}=input
   input={rev,project,title,fields,borrowFields,command:'fork_arrangement',steps:[{...step,type:command}]}
  }
  const session=await json('session'),rev=session.rev
  const history=session.studioHistory??[]
  let sources
  async function project(id){
   if(typeof id!=='string')throw Error('Choose a project ID')
   if(Object.hasOwn(session.projects,id))return session.projects[id]
   if(Object.hasOwn(session.passages??{},id))return session.passages[id].project
   const snapshot=history.find(h=>h.id===id&&h.command==='record_observation')?.snapshot
   if(snapshot)return snapshot
   if(id==='new')return {rows:[],markers:[],length:0,base:null}
   sources??=await json('catalog')
   const work=sources.works.find(w=>w.id===id)
   if(!work)throw Error('Unknown project '+id)
   return original(work)
  }
  const drafts=async()=>[...(session.sketches??[]),...await json('melodies')]
  async function phrase(d){
   if(d.draft){
    const item=(await drafts()).find(m=>m.id===d.draft)
    if(!item)throw Error('Unknown melody draft')
    return structuredClone(item)
   }
   if(d.notes)return structuredClone(d)
   const pr=await project(d.project),{a,b}=interval(pr,d)
   const row=pr.rows[rowIndex(pr,d.row)]
   const cue=mapRange(row,a,b)?.[0]
   if(cue?.id==='11'){
    const v=library.byId('11')
    const notes=scoredPlucks(row.clips.filter(c=>c.at<b&&c.at+c.len>a),a,b,scores,v)
    if(notes.length)return {voice:'lab:11',notes,seconds:(b-a)/rate,patch:{...setting(v),home:cue.hz,c:cue.c,seed:cue.seed,score:cue.score}}
   }
   const line=await fromClips(row,a,b,(await json('phrases')).notes,key=>json('melody-source',{key}))
   if(!line.notes.length)throw Error('No scored notes in selection')
   return {...line,seconds:(b-a)/rate}
  }
  const recent=cursor&&Date.now()-cursor.time<900000?cursor:null
  const d=input.command==='inspect_selection'&&!input.project&&recent?.rev===rev&&!recent.dirty?
   {...recent,command:input.command}:input
  if(d.command==='inspect_selection'||d.command==='inventory'){
   const pr=d.project&&d.command!=='inventory'?await project(d.project):null
   const summary=items=>Object.entries(items??{}).map(([id,m])=>({id,title:m.title,seconds:(m.project??m).length/rate}))
   const inventory=pr?{}:{
    sources:(await json('catalog')).works.map(w=>({id:w.id,title:w.title,verified:w.verified})),
    projects:summary(session.projects),passages:summary(session.passages),
    drafts:(await drafts()).map(({id,name,seconds,voice})=>({id,name,seconds,voice}))}
   return {rev,editor:recent,...inventory,...(pr?{project:d.project,title:pr.title,seconds:pr.length/rate,
    tracks:pr.rows.map(({name,trackId,gain,mute,solo},row)=>({row,name,trackId,gain,mute,solo})),
    ...(d.end>d.start?{selection:selectionDetails(pr,d)}:{})}:{})}
  }
  if(d.command==='recall'){
   const q=String(d.query??'').toLowerCase()
   return {rev,observations:history.filter(h=>h.command==='record_observation'&&JSON.stringify([h.project,h.note,h.kind,h.tags,h.hypothesis,h.evidence,h.snapshot?.rows.map(r=>r.name)]).toLowerCase().includes(q))}
  }
  if(d.command==='lineage')return {rev,recipe:history.find(h=>h.created===d.project)??null}
  if(d.command==='extract_phrase')return {rev,phrase:await phrase(d)}
  if(d.command==='render_passage'){
   const params=audition(await project(d.project),d)
   if(params.size>120*rate)throw Error('Render up to 120 seconds per passage')
   return request('export',{...params,gainDb:number(d.gainDb??0,-80,0,'Gain')})
  }
  async function analyze(part){
   const pr=await project(part.project)
   const params=audition(pr,part)
   if(part.otherRows)params.other=audition(pr,{...part,rows:part.otherRows}).project
   return json('analysis',params)
  }
  if(d.command==='analyze_passage')return {rev,...await analyze(d)}
  if(d.command==='compare_variations'){
   const [a,b]=await Promise.all([analyze(d.a),analyze(d.b)])
   if(round(d.a.end)-round(d.a.start)!==round(d.b.end)-round(d.b.start)||!a.rms||!b.rms)throw Error('Use equal, audible ranges')
   const rms=Math.min(a.rms,b.rms,.98*a.rms/a.peak,.98*b.rms/b.peak)
   const match=(p,m)=>{
    const gainDb=20*Math.log10(rms/m.rms)
    if(gainDb < -80)throw Error('Levels differ by more than the available attenuation')
    return {...p,command:'render_passage',gainDb}
   }
   return {rev,rms,a:match(d.a,a),b:match(d.b,b)}
  }
  if(!['fork_arrangement','record_observation'].includes(d.command))throw Error('Unknown command')
  if(d.rev!==rev)conflict()
  const parent=await project(d.project)
  const batch=[]
  const entry={...d,id:randomUUID(),date:new Date().toISOString()}
  delete entry.created
  if(d.command==='record_observation'){
   interval(parent,d)
   text(d.note,4000)
   entry.kind=d.kind??'agent'
   if(!schemas.record_observation.properties.kind.enum.includes(entry.kind))throw Error('Unknown observation kind')
   for(const k of ['hypothesis','evidence'])if(d[k]!==undefined)text(d[k],4000)
   if(d.tags!==undefined){
    if(!Array.isArray(d.tags)||d.tags.length>32)throw Error('Use up to 32 tags')
    d.tags.forEach(t=>text(t,64))
   }
   entry.snapshot=copy(parent,interval(parent,d))
  }else{
   const pr=structuredClone(parent)
   pr.title=text(d.title)
   validateFields(d.fields??{})
   const fields={...d.fields}
   if(d.borrowFields){
    const recipe=history.find(h=>h.created===d.borrowFields)
    if(!recipe)throw Error('No field recipe for source')
    Object.assign(fields,recipe.fields,d.fields)
    entry.fields=fields
   }
   validateFields(fields)
   const steps=d.steps??[]
   if(!Array.isArray(steps)||steps.length>64)throw Error('Use up to 64 steps')
   const pending=[]
   for(const s of steps){
    if(s.type==='mix'){
     const r=pr.rows[rowIndex(pr,s.row)]
     if(s.gainDb!==undefined)r.gain=number(s.gainDb,-80,24,'Gain')
     for(const k of ['mute','solo'])if(s[k]!==undefined){
      if(typeof s[k]!=='boolean')throw Error('Expected boolean '+k)
      r[k]=s[k]
     }
    }else if(s.type==='layer'){
     const src=await project(s.project)
     layer(pr,copy(src,interval(src,s)),round(number(s.at,0,3600,'Placement')))
    }else if(s.type==='adjust'){
     const fade=t=>t==null?null:round(number(t,0,480,'Fade'))
     adjust(pr,interval(pr,s),number(s.db??0,-80,24,'Gain'),fade(s.fadeIn),fade(s.fadeOut))
    }else if(s.type==='remove')remove(pr,interval(pr,s))
    else if(s.type==='perform_phrase'){
     const line=await phrase(s.phrase)
     if(!s.phrase.notes){
      s.source=s.phrase
      s.phrase=structuredClone(line)
     }
     const {notes,seconds}=line,voice=s.voice??line.voice
     await json('validate-line',{notes,seconds})
     const v=library.voices.find(v=>'lab:'+v.id===voice)
     const name=text(s.name??v?.name??({2:'Cedar pipe',3:'Upper voice',4:'Lower voice'})[voice])
     if(!v&&![2,3,4].includes(voice))throw Error('Unknown voice')
     const patch=v?{...setting(v),...(s.patch??(voice===line.voice?line.patch:{}))}:undefined
     if(v)checkPatch(v,patch)
     else if(s.patch)throw Error('Only lab voices accept an instrument patch')
     if(line.voice!=null&&voice!==line.voice)for(const n of notes){delete n.voicing;delete n.method}
     shift(notes,number(s.cents??0,-9600,9600,'Transpose'))
     const at=number(s.at,0,3600-seconds,'Placement')
     applyField(notes,fields,s.bind,at,patch)
     await json('validate-line',{notes,seconds})
     if(v)for(const n of notes){
      checkPatch(v,{...patch,...n.voicing,method:n.method??n.voicing?.method??patch.method})
      for(const [,bend] of n.curve??[[0,0]])number(n.hz*2**(bend/1200),v.root*.5-1e-5,v.root*2+1e-5,'Performed Hz')
     }
     const doc={notes,seconds,voice,patch,a:round(at),row:-1}
     const token=randomUUID()
     place(pr,doc,token,'',true,name)
     pending.push({doc,name,token})
    }else throw Error('Unknown step '+s.type)
    if(pr.length>3600*rate||pr.rows.length>180)throw Error('Arrangement exceeds Montage limits')
   }
   if(pending.reduce((n,p)=>n+p.doc.seconds,0)>240)throw Error('Render at most 240 seconds of new takes per fork')
   entry.created=randomUUID()
   entry.libraryDigest=library.digest
   entry.takes=[]
   for(const {doc,name,token} of pending){
    const clips=pr.rows.flatMap(r=>r.clips.filter(c=>c.take===token))
    if(!clips.length)continue
    const x=doc.patch?await physical(doc):new Float32Array(await (await request('melody',doc)).arrayBuffer())
    const meta={piece:'take',project:entry.created,instrument:name,rate,frames:x.length/2,melody:doc,
     events:doc.notes.map(n=>({frame:round(n.at),hz:n.hz}))}
    const header=Buffer.from(JSON.stringify(meta)),size=Buffer.alloc(4)
    size.writeUInt32LE(header.length)
    const audio=Buffer.from(x.buffer)
    const length=Buffer.alloc(4)
    length.writeUInt32LE(4+header.length+audio.length)
    batch.push(length,size,header,audio)
    const wave=waveform(x)
    for(const c of clips)c.wave=wave
    entry.takes.push({key:token,sha256:createHash('sha256').update(audio).digest('hex')})
   }
   session.projects[entry.created]=pr
  }
  session.studioHistory=[...history,entry]
  const header=Buffer.from(JSON.stringify(session))
  if(header.length>32*1024**2)throw Error('Session would exceed 32 MiB')
  const size=Buffer.alloc(4)
  size.writeUInt32LE(header.length)
  const saved=batch.length?await json('publish',Buffer.concat([size,header,...batch])):await json('session',session)
  return {rev:saved.rev,id:entry.id,project:entry.created??d.project,takes:saved.takes??entry.takes}
 }
 return async(req,res)=>{
  const send=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
  try{
   if(req.method==='GET'&&req.url==='/api')return send(catalog)
   if(!['/api/commands','/api/editor'].includes(req.url)||req.method!=='POST')return send({error:'Use GET /api or POST /api/commands'},405)
   const limit=req.url==='/api/editor'?2048:2**20
   if(req.headers['content-type']?.split(';')[0]!=='application/json'||!(Number(req.headers['content-length'])<=limit))throw Error('Expected a bounded JSON POST')
   const chunks=[]
   for await(const chunk of req)chunks.push(chunk)
   const input=JSON.parse(Buffer.concat(chunks))
   if(req.url==='/api/editor'){
    const {project,rev,dirty,start,end,rows,position}=input
    cursor={project,rev,dirty,start,end,rows,position,time:Date.now()}
    return send(await json('revision'))
   }
   if(typeof input.command!=='string'||!Object.hasOwn(schemas,input.command))throw Error('Unknown command. Read GET /api')
   const schema=schemas[input.command]
   for(const name of schema.required)if(!Object.hasOwn(input,name))throw Error('Missing '+name)
   for(const name of Object.keys(input))if(name!=='command'&&!Object.hasOwn(schema.properties,name))throw Error('Unknown argument '+name)
   const write=['perform_phrase','fork_arrangement','record_observation'].includes(input.command)
   if(write&&busy)return send({error:'Another command is saving. Retry after inspection.'},409)
   if(write)busy=true
   try{
    const result=await run(input)
    if(result instanceof Response){
     res.writeHead(200,{'Content-Type':'audio/wav'})
     for await(const chunk of result.body)res.write(chunk)
     res.end()
    }else send(result)
   }finally{if(write)busy=false}
  }catch(e){
   if(res.headersSent)return res.destroy()
   send({error:e.message},e.status??400)
  }
 }
}

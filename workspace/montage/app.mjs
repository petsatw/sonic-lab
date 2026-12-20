import {takeSettings,setTakeSettings,fadeAt,moveSelection,trashEntry,restoreEntry,numberTakes,takeAt,canSplit,deleteTracks,zoomWindow,extendScore,reorder,layer,punch,rate,round,time,parse,clone,clamp,original,split,copy,remove,paste,adjust,move,expand,replace,moveSection,preview,slide,toggleRow,rowRange} from './edit.mjs'
import {Transport,post,mergeAdditions} from './transport.mjs'
const $=id=>document.getElementById(id)
const el=(tag,parent,text='',cls='')=>{
 const item=document.createElement(tag)
 item.className=cls;item.textContent=text;parent.append(item);return item
}
const pressed=(b,v)=>b.setAttribute('aria-pressed',String(v))
const color=['#86b5ec','#a5d8c4','#f2c889','#d2acf3','#e692aa','#83d9d9','#e59f7e','#a4afee','#cad480','#dc96e3','#97b8d5','#eccb9f','#c3b8ac','#e7abc2']
const msg=(s,error=false)=>{$('message').textContent=s;$('message').classList.toggle('error',error)}
let disconnected=false
function offline(){
 disconnected=true;$('offline').hidden=false
 $('ready').textContent='Server disconnected'
}
window.addEventListener('montage-offline',offline)
$('reconnect').onclick=()=>location.reload()
const health=await fetch('./montage-health').then(r=>r.json()).catch(e=>{offline();throw e})
const liveServer=health.perform
const performanceUI=liveServer?await import('./perform.mjs'):null
const [catalog,session]=await Promise.all(['catalog','session'].map(async k=>{
 const r=await fetch(k)
 const data=await r.json()
 if(!r.ok)throw Error(data.error)
 return data
})).catch(e=>{
 $('name').textContent='Could not load the session'
 if(e instanceof TypeError)offline()
 else msg(e.message,true)
 throw e
})
window.addEventListener('focus',async()=>{
 try{
  const response=await fetch('./marks')
  if(response.ok){catalog.marks=await response.json();showList()}
 }catch{}
})
session.passages??={}
session.favorites??={}
// Older arrangements predate track IDs. Assign once, before copies and undo snapshots.
for(const pr of [...Object.values(session.projects),...Object.values(session.passages).map(item=>item.project)]){
 for(const r of pr.rows)r.trackId??=crypto.randomUUID()
}
const passage=k=>Object.hasOwn(session.passages,k)
const fixed=k=>sources.has(k)||passage(k)
const starred=p=>session.favorites[p]??catalog.marks.some(m=>m.star&&m.piece===p)
const sources=new Map(catalog.works.map(m=>[m.id,m]))
function decode(m){
 for(const x of [...m.parts,m.master])x.wave=Uint8Array.from(x.peaks.match(/../g),v=>parseInt(v,16))
}
for(const m of catalog.works)decode(m)
let project,id,sel,pos=0,view=0,span=0,buffer=null,loop=false,moving=false,favorites=false
let undo=[],redo=[],saving=false,dirty=false,drag=null,lanes=[],soloPreview=false
let cancelOrder=null
let full=false,compact=true,inPoint=null,contextPreview=false
function fitTracks(){
 $('rows').classList.toggle('compact',compact)
 pressed($('compact'),compact)
 const n=Math.max(1,project.rows.length)
 const h=full?$('rows').clientHeight:Math.max(260,innerHeight-437-(document.querySelector('sonic-nav')?.offsetHeight||0))
 $('rows').style.setProperty('--small',clamp(Math.floor(h/n),20,full?220:43)+'px')
}
let report=catalog,activePreview=null,melodies=null
let pendingFlock=false
function openRequestedFlock(){
 if(!pendingFlock||!melodies||id!=='04')return
 const row=project.rows.findIndex(r=>r.clips.some(c=>c.p==='04'&&c.i===5&&!c.take))
 if(row<0)return
 pendingFlock=false
 if(!document.querySelector('dialog[open]'))melodies.edit(row)
}
function progress(){
 const n=report.ready.length
 $('ready').textContent=n+'/'+report.total+' multitrack · '+report.status
}
async function poll(){
 try{
  const r=await fetch('./status')
  report=await r.json()
  if(disconnected){
   disconnected=false;$('offline').hidden=true
   msg('Reconnected. You can play again.')
   if(dirty&&!saving)save()
  }
  if(report.ready.some(p=>!sources.get(p)?.verified)){
   const fresh=await (await fetch('./catalog')).json()
   for(const m of fresh.works){
    if(m.verified&&!sources.get(m.id)?.verified){
     decode(m);sources.set(m.id,m)
     if(id===m.id){
      drag=null
      project=original(m)
      melodies?.reconnect()
      sel.row=-1
      render()
      openRequestedFlock()
      msg('Verified instruments are now available. The original stereo mix and these tracks match exactly.')
     }
    }
   }
   paint()
  }
  progress()
 }catch{offline()}
}
progress()
$('reconnect').onclick=poll
setInterval(poll,3000)
$('ready').onclick=()=>{
 const body=$('body')
 body.replaceChildren()
 el('h2',body,'Instrument preparation')
 el('p',body,'Each track set is summed and compared with the original stereo WAV, sample for sample. Verified tracks open automatically in Pieces. A stereo passage already in an arrangement stays stereo.')
 for(const [p,m] of sources)el('div',body,p+' · '+m.title+' · '+(m.verified?m.parts.length+' verified tracks':'Stereo only'))
 for(const [p,reason] of Object.entries(report.issues))el('p',body,p+' · '+reason)
 $('modal').showModal()
}
const transport=new Transport((t,peak)=>{
 pos=t;cursor()
 const v=Math.min(100,100*Math.sqrt(peak))
 $('peak').style.background='linear-gradient(90deg,'+(peak>=1?'#ee816c':'#87d7b1')+' '+v+'%,#29303d '+v+'%)'
 if(!transport.running)controls()
 if(t>=view+span||t<view){view=clamp(t-span*.12,0,Math.max(0,project.length-span));paint()}
},err=>{msg(err,true);controls()})
const status=(s,err=false)=>{$('saved').textContent=s;$('saved').classList.toggle('error',err)}
async function save(){
 dirty=true
 if(saving)return
 saving=true
 try{
  while(dirty){
   dirty=false;status('Saving…')
   const r=await post('./session',session).catch(async e=>{
    if(e.status!==409||!await mergeForks())throw e
    return post('./session',session)
   })
   session.rev=(await r.json()).rev
  }
  status('Saved locally')
 }catch(e){dirty=true;status('Unsaved · Retry',true);msg(e.message,true)}
 finally{saving=false}
}
$('saved').onclick=()=>{if(dirty)save()}
window.onbeforeunload=e=>{if(dirty||saving||document.querySelector('dialog[open][data-unsaved]')){e.preventDefault();e.returnValue=true}}
function stop(){transport.stop();controls()}
function start(audition=false,context=false,resume=false){
 if(transport.running&&soloPreview===audition&&contextPreview===context){stop();return}
 if(!project.length)return
 soloPreview=audition;contextPreview=context
 const kind=audition?'selection':context?'context':'play'
 if(kind!=='play'&&sel.b===sel.a)return
 const plan=preview(project,sel,pos,kind,loop)
 if(plan.silent){stop();msg('No audible tracks. Unmute a track or change Solo.',true);return}
 activePreview=plan
 pos=resume&&pos>=plan.a&&pos<plan.b?pos:plan.a
 transport.start(plan.project,plan.a,plan.b,loop,pos).catch(e=>{stop();msg(e.message,true)})
 controls();cursor()
}
function controls(){
 if(!sel||!project)return
 const active=transport.running?activePreview:null
 const range=sel&&sel.a!==sel.b
 for(const [key,kind,label] of [['play','play','Play'],['hear','selection','Audition'],['context','context','In context']]){
  const on=active?.kind===kind
  $(key).textContent=key==='play'?(on?'Ⅱ Pause':'▶ Play'):(on?'Ⅱ ':'')+label
  pressed($(key),on)
  $(key).disabled=key==='play'?!project?.length:!range
 }
 const info=$('preview')
 const bounds=(a,b)=>time(a)+' – '+time(b)
 const isolated=range?preview(project,sel,pos,'selection'):null
 const full=range?preview(project,sel,pos,'context'):null
 $('hear').title=range?'Only '+isolated.scope+' · '+bounds(sel.a,sel.b):'Select a time range first'
 $('context').title=range?full.scope+' · '+bounds(sel.a,sel.b)+' · Solo ignored':'Select a time range first'
 const detail=active?(loop?'Looping ':'Playing ')+active.scope+'  ·  '+bounds(active.a,active.b)
  :range?'Audition · '+isolated.scope+'     /     In context · '+full.scope
  :'Drag across one or more tracks to compare the selection with the mix.'
 if(info.textContent!==detail)info.textContent=detail
 info.title=detail;info.classList.toggle('active',!!active)
 $('gesture').textContent=soundDraft?'Release to save and hear the change':drag?.slide?'Move to '+time(drag.to)+' · Overlaps play together'
  :drag?.move!=null?'Move take to '+time(drag.to)
  :moving?'Drag to move · Option-drag to select'
  :range&&sel.row!==-1&&wholeIndex()<0?'Drag inside to move · Option-drag to reselect'
  :range&&sel.row!==-1?'Drag the number to move · Drag waveform to select'
  :'Click a take · Drag waveform to select · Drag number to move'
 $('deleteTracks').hidden=sel.row===-1
 $('deleteTracks').textContent=Array.isArray(sel.row)?'Delete '+sel.row.length+' tracks':'Delete track'
 $('deleteTracks').title='Remove the entire selected track or tracks from this arrangement'
 $('split').disabled=!canSplit(project,sel)
 $('split').title=range?'Split at both selection edges':'Split at the playhead'
 $('repeat').disabled=!range
 const available=range&&performanceUI?performanceUI.options(project,sel):[]
 $('takeover').disabled=!!performanceUI&&!available.length
 $('takeover').textContent=performanceUI?'Take over':'Open live editor ↗'
 $('takeover').title=available.length?'Play '+available.map(x=>x.row.name).join(' or '):'Select Silk Moth in 06, 07 or 08, or Oxide Atlas or Wax Archive in 07.'

 $('repeat').title=sel?.row===-1?'Insert a second copy on the full timeline':'Copy to the next interval, replacing audio only on the selected tracks'
 pressed($('loop'),loop)
 $('expand').hidden=!project?.rows.some(r=>r.clips.some(c=>c.i===-1&&sources.get(c.p)?.verified))
 $('replace').disabled=!buffer||!sel||sel.a===sel.b
 $('in').disabled=!project?.length||span<=Math.min(round(.1),project.length)
 $('out').disabled=$('fit').disabled=!project?.length||span>=project.length
 $('extendScore').disabled=project?.length>=3600*rate
 $('focus').disabled=!sel||sel.a===sel.b
 $('wav').disabled=!project?.length
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length
 for(const name of ['seed','insert','layer'])$(name).disabled=!buffer
 for(const name of ['copy','cut','clear','apply','download','remember'])$(name).disabled=sel?.a===sel?.b
 $('clip').textContent=buffer?'Copied · '+(buffer.rows.length===1?buffer.rows[0].name:buffer.rows.length+' tracks')+' · '+time(buffer.length):''
}
function showList(){
 pressed($('works'),!favorites);pressed($('stars'),favorites)
 $('sources').replaceChildren();$('versions').replaceChildren()
 function link(parent,key,label,n){
  const b=el('button',parent,'','piece'+(key===id?' active':''))
  el('span',b,n,'index');el('span',b,label)
  b.onclick=()=>open(key)
 }
 $('favorite').hidden=!sources.has(id)
 pressed($('favorite'),starred(id))
 $('favorite').textContent=starred(id)?'★ Favorite piece':'☆ Favorite piece'
 for(const m of catalog.works){
  if(favorites&&!starred(m.id))continue
  if(!favorites&&(m.id==='01'||m.id==='09'))el('small',$('sources'),m.id==='01'?'I / Eight crossings':'II / Four replies')
  link($('sources'),m.id,m.title,m.id)
  if(starred(m.id))el('span',$('sources').lastElementChild,'★','gold')
 }
 if(!$('sources').children.length)el('div',$('sources'),'Star a whole piece with Favorite piece.','quiet')
 const shelf=$('passages')
 shelf.replaceChildren()
 const entries=Object.entries(session.passages)
 $('count').textContent=entries.length
 if(!entries.length)el('div',shelf,'Choose a scene or drag a range, then Save passage.','quiet')
 for(const [key,item] of entries.reverse()){
  const card=el('div',shelf,'','fragment'+(id===key?' current':''))
  const heading=el('div',card,'','savedItem')
  const name=el('button',heading,item.title,'fragment-title')
  trashButton(heading,key,'passage',item.title)
  name.onclick=()=>open(key)
  const sub=el('div',card,item.sourceTitle+' · '+time(item.a).slice(0,-4)+' – '+time(item.b).slice(0,-4),'quiet')
  sub.title=time(item.a)+' – '+time(item.b)
  if(item.note)el('div',card,item.note,'remark')
  const line=el('div',card,'','fragment-actions')
  el('span',line,item.scope)
  const locate=el('button',line,'Find')
  locate.disabled=!fixed(item.origin)&&!Object.hasOwn(session.projects,item.origin)
  locate.title=locate.disabled?'Restore the source from Trash to find this passage in context.':'Show the original selection in context'
  locate.onclick=()=>{
   const src=sources.get(item.origin)
   const target=src?original(src):session.projects[item.origin]??session.passages[item.origin]?.project
   if(!target||item.b>target.length){msg('The source timeline has changed. The saved passage is still available.',true);return}
   open(item.origin)
   const indexes=target.rows.map((r,i)=>item.project.rows.some(x=>x.name===r.name&&x.clips.some(c=>r.clips.some(y=>c.p===y.p&&c.i===y.i&&c.in-c.at-item.a===y.in-y.at)))?i:-1).filter(i=>i>=0)
   sel={a:item.a,b:item.b,row:item.whole||!indexes.length?-1:indexes.length===1?indexes[0]:indexes}
   pos=sel.a;paint()
   msg('Original time range · '+(src?'Select Focus for a closer view.':'The current arrangement may have changed since you saved this.'))
  }
  const copyBtn=el('button',line,'Copy')
  copyBtn.title='Copy '+item.title+' without moving the playhead'
  copyBtn.onclick=()=>{
   buffer=copy(item.project,{row:-1,a:0,b:item.project.length})
   buffer.title=item.title;buffer.whole=item.whole
   controls();msg('Copied “'+item.title+'”. Insert time, Layer or choose New from copy.')
  }
  const more=el('button',line,'…')
  more.title='Edit passage name or note'
  more.onclick=()=>editPassage(key,item)
 }
 for(const [key,pr] of Object.entries(session.projects).reverse()){
  const line=el('div',$('versions'),'','savedItem')
  link(line,key,pr.title,'◇')
  trashButton(line,key,'arrangement',pr.title)
 }
 const count=Object.keys(session.trash??{}).length
 $('trash').hidden=!count
 $('trash').textContent='Trash · '+count
}
function trashButton(parent,key,kind,title){
 const button=el('button',parent,'','toTrash')
 button.title='Delete '+kind+' “'+title+'”'
 button.setAttribute('aria-label',button.title)
 button.onclick=()=>confirmRemoval(key)
}
function describeItem(kind,item){
 const pr=kind==='passages'?item.project:item
 const count=pr.rows.length
 const scope=kind==='passages'?item.sourceTitle+' · '+time(item.a)+' – '+time(item.b):time(pr.length)+' · '+count+(count===1?' track':' tracks')
 return scope+(count?' · '+pr.rows.slice(0,3).map(r=>r.name).join(', ')+(count>3?'…':''):'')
}
function confirmRemoval(key){
 const kind=passage(key)?'passages':'projects'
 const item=session[kind][key]
 if(!item)return
 const body=$('body')
 body.replaceChildren()
 el('h2',body,kind==='passages'?'Delete saved passage?':'Delete arrangement?')
 el('h3',body,item.title)
 el('p',body,describeItem(kind,item))
 const linked=Object.values(session.passages).filter(p=>p.origin===key).length
 el('p',body,'You can restore this from Trash.'+(linked?' Saved passages from it will still play. Restore this source to use Find again.':''))
 confirmDelete('Move to Trash',()=>{
  const active=id===key
  trashEntry(session,key)
  if(active){
   const origin=kind==='passages'?item.origin:null
   if(origin&&(fixed(origin)||Object.hasOwn(session.projects,origin)))open(origin,item.a)
   else open('new')
  }else{
   try{if(localStorage.getItem('sonic.montage.last')===key)localStorage.setItem('sonic.montage.last',id)}catch{}
   showList();paint()
  }
  msg('“'+item.title+'” moved to Trash. Restore it below My arrangements.')
  save()
 })
}
function showTrash(){
 const body=$('body')
 body.replaceChildren()
 el('h2',body,'Trash')
 const list=el('div',body,'','trashList')
 for(const [key,{kind,item}] of Object.entries(session.trash).reverse()){
  const row=el('div',list,'','savedItem')
  const info=el('div',row)
  el('small',info,kind==='passages'?'Saved passage':'Arrangement')
  el('div',info,item.title)
  el('div',info,describeItem(kind,item),'quiet')
  const restore=el('button',row,'Restore')
  restore.setAttribute('aria-label','Restore “'+item.title+'”')
  restore.onclick=()=>{
   restoreEntry(session,key)
   $('modal').close()
   showList();paint();save()
   $(kind==='projects'?'versions':'passages').firstElementChild?.scrollIntoView({block:'nearest'})
   msg('Restored “'+item.title+'”.')
  }
 }
 $('modal').showModal()
}
$('trash').onclick=showTrash
function open(key,at){
 pendingFlock=false
 stop();id=key;inPoint=null
 project=key==='new'?{title:'Untitled arrangement',length:0,base:null,markers:[],rows:[]}
  :sources.has(id)?original(sources.get(id)):passage(id)?session.passages[id].project:session.projects[id]
 pos=clamp(at??0,0,project.length);sel={row:-1,a:pos,b:pos}
 if(passage(id))sel.b=project.length
 view=0;span=project.length||rate;undo=[];redo=[]
 loop=false;moving=false
 $('rows').scrollTop=0
 history.replaceState(null,'','#'+key)
 try{localStorage.setItem('sonic.montage.last',key)}catch{}
 msg(!project.rows.length?'Choose an instrument to start your arrangement.':passage(id)?'From '+session.passages[id].sourceTitle+' at '+time(session.passages[id].a)+' · '+(session.passages[id].note||'Edit to create a new arrangement.'):'Click a take to select it. Drag its number to move it, or drag the waveform to select part of it.')
 render()
}
function newVersion(pr,title){
 const key=crypto.randomUUID()
 session.projects[key]={...pr,title}
 open(key);save()
}
const needsPartialFades=pr=>pr.rows.some(r=>r.clips.some(c=>c.head>c.span||c.tail>c.span))
function commit(fn,notice,live=false){
 const orderOnly=live==='order'
 const was=transport.running&&live&&!orderOnly
 const pr=clone(project),before=clone(sel)
 let selection
 try{
  numberTakes(pr)
  selection=fn(pr)
  numberTakes(pr)
  if(!health.partialFades&&needsPartialFades(pr)&&!needsPartialFades(project))
   throw Error('Restart Sonic Laboratory and refresh before adding a second fade across this split. No changes saved.')
  if(pr.length>3600*rate||pr.rows.length>180||pr.rows.reduce((s,r)=>s+r.clips.length,0)>6000)throw Error('Arrangement exceeds one hour, 180 tracks or 6000 clips.')
 }catch(e){msg(e.message,true);return}
 // A newly selected track may exist only in pr. Refresh controls once, in
 // render(), after installing the project and its selection together.
 if(!orderOnly)transport.stop()
 if(fixed(id)||id==='new'){
  const isCopy=fixed(id)
  id=crypto.randomUUID()
  if(isCopy)pr.title+=' · Edit'
  history.replaceState(null,'','#'+id)
  try{localStorage.setItem('sonic.montage.last',id)}catch{}
 }
 undo.push({pr:project,sel:before,pos});if(undo.length>60)undo.shift()
 redo=[];project=pr;session.projects[id]=pr
 if(selection)sel=selection
 if(!orderOnly)inPoint=null
 if(!live)pos=sel.a
 if(sel.b>pr.length)sel.b=pr.length
 pos=clamp(pos,0,pr.length)
 if(span>=undo.at(-1).pr.length||span>pr.length){span=pr.length||rate;view=0}
 else if(!live&&(pos<view||pos>=view+span))view=Math.round(pos-span*.15)
 view=clamp(view,0,Math.max(0,pr.length-span))
 msg(notice);render();save()
 if(!live&&typeof sel.row==='number'&&sel.row>=0)lanes[sel.row]?.track.scrollIntoView({block:'nearest'})
 if(was)start(soloPreview,contextPreview,true)
 return true
}
function recall(from,to){
 if(!from.length)return
 stop()
 to.push({pr:project,sel:clone(sel),pos})
 const prev=from.pop()
 project=session.projects[id]={...prev.pr,title:project.title};pos=prev.pos;sel=prev.sel
 view=0;span=project.length||rate;render();save();msg('Restored this version.')
}
function picked(i){return sel.row===-1||sel.row===i||Array.isArray(sel.row)&&sel.row.includes(i)}
function choose(i,multi=false){
 if(transport.running&&(soloPreview||contextPreview))stop()
 const row=multi&&i>=0?toggleRow(sel.row,i):i
 if(row===null)sel={row:-1,a:pos,b:pos}
 else sel.row=row
 paint()
}
$('deleteTracks').onclick=()=>{
 if(sel.row===-1||drag)return
 const source=project,rows=clone(sel.row),tracks=project.rows.filter((_,i)=>picked(i))
 const label=$('deleteTracks').textContent
 const removeSelected=()=>{
  if(project!==source)return
  commit(pr=>deleteTracks(pr,rows,pos),(tracks.length===1?tracks[0].name:tracks.length+' tracks')+' removed. Undo to restore.')
 }
 if(!tracks.some(r=>r.clips.length))return removeSelected()
 const body=$('body')
 body.replaceChildren()
 el('h2',body,tracks.length===1?'Delete the entire track?':'Delete '+tracks.length+' entire tracks?')
 el('p',body,'This removes all takes on these tracks from this arrangement, including anything outside the selected time.')
 const list=el('ul',body,'','deletionList')
 for(const r of tracks)el('li',list,(project.rows.indexOf(r)+1)+'. '+r.name+' · '+r.clips.length+(r.clips.length===1?' take':' takes'))
 confirmDelete(label,removeSelected)
}
function confirmDelete(label,confirm){
 const buttons=el('div',$('body'),'','line')
 const cancel=el('button',buttons,'Cancel')
 cancel.onclick=()=>$('modal').close()
 el('button',buttons,label,'confirmDelete').onclick=()=>{$('modal').close();confirm()}
 $('modal').showModal();cancel.focus()
}
function trackHandle(button,index,name){
 const rows=$('rows')
 button.title='Drag '+name+' up or down · Click to select · Shift-click to select several'
 button.setAttribute('aria-keyshortcuts','Alt+ArrowUp Alt+ArrowDown')
 let moved=false
 const place=to=>{
  if(to===index||!lanes[to])return
  const top=rows.scrollTop
  if(commit(pr=>reorder(pr,sel,index,to),name+' moved to track '+(to+1)+'.','order')){
   rows.scrollTop=top
   const track=lanes[to].track
   track.querySelector('.pick').focus({preventScroll:true})
   track.scrollIntoView({block:'nearest'})
  }
 }
 button.onclick=e=>{if(!moved||!e.detail)choose(index,e.shiftKey)}
 button.onkeydown=e=>{
  if(!e.altKey||!['ArrowUp','ArrowDown'].includes(e.key))return
  e.preventDefault()
  place(index+(e.key==='ArrowUp'?-1:1))
 }
 button.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary||cancelOrder||drag)return
  moved=false
  if(lanes.length===1)return
  const start=e.clientY,origin=lanes[index].track
  let y=start,to=index,raf,mark
  button.setPointerCapture(e.pointerId)
  function update(){
   const rect=rows.getBoundingClientRect()
   const local=y-rect.top+rows.scrollTop
   const target=lanes.findIndex(({track})=>local<track.offsetTop+track.offsetHeight)
   to=target<0?lanes.length-1:target
   mark?.classList.remove('putAbove','putBelow')
   mark=lanes[to].track
   if(to!==index)mark.classList.add(to<index?'putAbove':'putBelow')
   if(y<rect.top+16)rows.scrollTop-=8
   else if(y>rect.bottom-16)rows.scrollTop+=8
  }
  function tick(){update();raf=requestAnimationFrame(tick)}
  function finish(){
   cancelAnimationFrame(raf)
   origin.classList.remove('lifting')
   mark?.classList.remove('putAbove','putBelow')
   button.onpointermove=button.onpointerup=button.onlostpointercapture=button.onpointercancel=null
   window.removeEventListener('blur',finish)
   if(button.hasPointerCapture(e.pointerId))button.releasePointerCapture(e.pointerId)
   cancelOrder=null
  }
  cancelOrder=finish
  window.addEventListener('blur',finish)
  button.onpointermove=ev=>{
   y=ev.clientY
   if(!moved&&Math.abs(y-start)>4){
    moved=true;origin.classList.add('lifting');tick()
   }
  }
  button.onpointercancel=button.onlostpointercapture=finish
  button.onpointerup=ev=>{
   if(moved){y=ev.clientY;update()}
   finish()
   if(moved)place(to)
  }
 }
}
function render(){
 showList()
 $('edition').textContent=sources.has(id)?'Crossings   /   '+id+'   ·   Original   ·   48 kHz   /   24 bit':passage(id)?'Saved passage   ·   48 kHz   /   24 bit':'Arrangement   ·   48 kHz   /   24 bit'
 $('stereo').hidden=!(sources.has(id)&&!sources.get(id).verified)
 $('name').textContent=project.title
 $('total').textContent='/ '+time(project.length).slice(0,-4)
 $('tracks').textContent=project.rows.length+(project.rows.length===1?' track':' tracks')
 $('empty').hidden=project.rows.length>0
 document.querySelector('.tools').hidden=!project.rows.length&&!buffer
 $('preview').parentElement.hidden=!project.rows.length
 $('empty').closest('.board').classList.toggle('noTracks',!project.rows.length)
 fitTracks()
 cancelOrder?.()
 $('rows').replaceChildren();lanes=[]
 const any=project.rows.some(r=>r.solo)
 project.rows.forEach((r,i)=>{
  const tint=color[Math.max(0,r.instrument?i:r.clips[0]?.i??i)%color.length]
  const track=el('div',$('rows'),'','track')
  const channel=el('div',track,'','channel');channel.style.setProperty('--color',tint)
  const pick=el('button',channel,r.name,'pick')
  trackHandle(pick,i,r.name)
  channel.onclick=e=>{if(e.target===channel||e.target===toggles)choose(i,e.shiftKey)}
  const toggles=el('div',channel,'','toggles')
  if(melodies?.has(r)){
   const edit=el('button',toggles,'Play / edit','goLive')
   edit.title='Play or reshape '+r.name
   edit.onclick=()=>melodies.edit(i)
  }
  if(performanceUI?.playable(r)&&!melodies?.has(r)){
   const live=el('button',toggles,'Live','goLive')
   live.title='Play '+r.name+' in the selected time or current scene'
   live.setAttribute('aria-label',live.title)
   live.onclick=()=>{
    const a=sel.a===sel.b?project.markers.findLast(m=>m.at<=pos)?.at??0:sel.a
    const b=sel.a===sel.b?project.markers.find(m=>m.at>pos)?.at??project.length:sel.b
    const range={a,b,row:i}
    if(!performanceUI.options(project,range).length){
     msg('Drag across a continuous passage of '+r.name+' with a single instrument and no gaps, up to eight minutes.',true)
     return
    }
    perform(range)
   }
  }
  for(const key of ['mute','solo']){
   const b=el('button',toggles,key[0].toUpperCase())
   b.title=key+' '+r.name;b.setAttribute('aria-label',b.title);pressed(b,r[key])
   b.onclick=()=>commit(pr=>{pr.rows[i][key]=!r[key]},r.name+' · '+key+(r[key]?' off':' on'),true)
  }
  const label=el('label',channel);label.title='Gain in dB'
  const gain=el('input',label);gain.type='number';gain.step=.5;gain.value=r.gain;gain.min=-80;gain.max=24;gain.setAttribute('aria-label',r.name+' gain in dB')
  label.append(' dB')
  gain.onchange=()=>commit(pr=>{pr.rows[i].gain=clamp(Number(gain.value),-80,24)},'Track level updated',true)
  const lane=el('div',track,'','lane'),canvas=el('canvas',lane)
  canvas.setAttribute('aria-label',r.name+' waveform')
  canvas.style.opacity=r.mute||any&&!r.solo?.32:1
  listen(canvas,i)
  lanes.push({track,canvas,tint})
 })
 el('div',$('rows')).id='cursor'
 paint()
}
const takeWaves=new Map()
const fraction=t=>(t-view)/span
function cursor(){
 $('time').textContent=time(pos)
 const c=$('cursor')
 if(!c)return
 const w=lanes[0]?.canvas.clientWidth??$('ruler').clientWidth;c.style.height=(lanes.at(-1)?.track.offsetTop+lanes.at(-1)?.track.offsetHeight||0)+'px'
 c.hidden=pos<view||pos>view+span
 c.style.left=($('rows').clientWidth-w+fraction(pos)*w)+'px'
 const sc=project.markers.findLast(m=>m.at<=pos)
 $('scene').textContent=sc?.title||''
 $('hint').textContent=sc?sc.cast+' · '+sc.listen:''
}
function surface(canvas){
 const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio,2)
 if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=w*d;canvas.height=h*d}
 const c=canvas.getContext('2d')
 c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h)
 return [c,w,h]
}
function highlights(c,w,h){
 c.fillStyle=sel.row===-1?'#f4e6bb21':'#f9cd7145';c.fillRect(w*fraction(sel.a),0,w*(sel.b-sel.a)/span,h)
 c.fillStyle='#fff1c5';for(const t of [sel.a,sel.b])c.fillRect(w*fraction(t),0,1,h)
}
function takeLabel(clip,index){
 return 'Take '+(clip.takeNumber??index+1)
}
function badge(clip,index,left,right,w,h){
 const x=Math.max(0,left)+1,room=Math.min(right,w)-x-1
 if(room<10)return null
 const label=takeLabel(clip,index)
 const short=String(clip.takeNumber??index+1)
 const gain=clip.gain?' '+clip.gain+'dB':''
 const text=room<6*label.length+8?short:room<6*(label+gain).length+8?label:label+gain
 return {x,y:2,width:Math.min(room,6*text.length+8),height:Math.min(13,Math.floor(h*.43)),text}
}
let soundDraft=null,rangeKey=''
const soundFields=[]
for(const [key,name,unit] of [['gain','Volume','dB'],['head','Fade in','s'],['tail','Fade out','s']]){
 const box=el('div',$('takeControls'),'','takeField')
 const label=el('label',box,name)
 const slider=el('input',box)
 slider.type='range';slider.id='take-'+key;label.htmlFor=slider.id
 const value=el('input',box)
 value.type='number';value.step='any';value.setAttribute('aria-label',name+' ('+(unit==='s'?'seconds':'dB')+')')
 el('span',box,unit)
 const reset=el('button',box,'↺')
 reset.title=key==='gain'?'Reset volume to 0 dB':'Remove '+name.toLowerCase()
 reset.setAttribute('aria-label',reset.title)
 soundFields.push({key,slider,value,reset,box,unit})
 function edit(raw,finish){
  const index=wholeIndex()
  if(index<0)return
  const source=project.rows[sel.row].clips[index]
  const n=key==='gain'?clamp(raw,-80,24):clamp(round(raw),0,source.len)
  const patch={[key]:n}
  const clip={...source}
  setTakeSettings(clip,patch)
  if(!finish){
   soundDraft={source,clip}
   paint()
   return
  }
  soundDraft=null
  if(takeSettings(source)[key]===n){paint();return}
  const notice=takeLabel(source,index)+' · '+name+' '+(key==='gain'?n+' dB':n?soundSeconds(n)+' s':'off')
  if(!commit(pr=>{setTakeSettings(pr.rows[sel.row].clips[index],patch)},notice,true))paint()
 }
 slider.oninput=()=>edit(slider.valueAsNumber,false)
 slider.onchange=()=>edit(slider.valueAsNumber,true)
 slider.onpointercancel=()=>{soundDraft=null;paint()}
 value.onchange=()=>{
  if(Number.isFinite(value.valueAsNumber)){edit(value.valueAsNumber,true);value.value=value.defaultValue}
  else {value.value=value.defaultValue;paint()}
 }
 value.onkeydown=e=>{
  if(e.key==='Enter')value.blur()
  if(e.key==='Escape'){value.value=value.defaultValue;value.blur();paint()}
 }
 reset.onclick=()=>edit(0,true)
}
function soundSeconds(frames){
 return Number((frames/rate).toFixed(frames<rate/100?5:3))
}
function showSound(index){
 const single=index>=0,range=sel.a!==sel.b
 $('takeControls').hidden=!single
 $('rangeControls').hidden=single||!range
 $('soundTip').hidden=range
 const stamp=[id,sel.row,sel.a,sel.b].join('/')
 if(stamp!==rangeKey){
  rangeKey=stamp
  $('db').value=0;$('fi').value=$('fo').value=''
 }
 const source=single?project.rows[sel.row].clips[index]:null
 if(soundDraft?.source!==source)soundDraft=null
 if(!single)return
 const c=soundDraft?.clip??source,settings=takeSettings(c)
 for(const {key,slider,value,reset,box,unit} of soundFields){
  const volume=key==='gain',amount=volume?settings.gain:soundSeconds(settings[key])
  const partial=!volume&&settings[key]&&(settings[key]!==c[key]||c[key]>c.len)
  const description=partial?'Part of a '+soundSeconds(c[key])+' s fade. Change the duration to start a new fade from this edge.':''
  box.title=description
  box.classList.toggle('partial',!!partial)
  slider.min=value.min=volume?-80:0
  slider.max=value.max=volume?24:soundSeconds(c.len)
  slider.step=volume?'0.5':'any'
  if(soundDraft?.source!==source||document.activeElement!==slider)slider.value=amount
  slider.setAttribute('aria-valuetext',amount+' '+unit+(partial?' remaining from original fade':''))
  if(document.activeElement!==value||value.defaultValue!==String(amount)){
   value.defaultValue=amount;value.value=amount
  }
  reset.disabled=!settings[key]
 }
}
function wholeIndex(){
 if(!Number.isInteger(sel.row)||sel.row<0||sel.a===sel.b)return -1
 return project.rows[sel.row]?.clips.findIndex(c=>c.at===sel.a&&c.at+c.len===sel.b)??-1
}
function grip(w){
 if(sel.row===-1||sel.a===sel.b||!selectionHasAudio())return null
 const left=Math.max(0,w*fraction(sel.a)),right=Math.min(w,w*fraction(sel.b))
 if(right<=left||w<32)return null
 const width=clamp(right-left-16,20,32)
 return {x:clamp((left+right-width)/2,0,w-width),width}
}
function paint(){
 if(!project)return
 controls()
 for(const k of ['a','b'])if(document.activeElement!==$(k))$(k).value=time(sel[k])
 $('scope').textContent=sel.row===-1?'All tracks':Array.isArray(sel.row)?sel.row.length+' instruments':project.rows[sel.row]?.name||''
 const selected=wholeIndex()
 showSound(selected)
 $('takeName').textContent=selected<0?'':'· '+takeLabel(project.rows[sel.row].clips[selected],selected)
 $('length').textContent=time(sel.b-sel.a)+' selected'
 pressed($('all'),sel.row===-1);pressed($('mode'),moving)
 $('mode').textContent=moving?'Move ⇄':'Select ⇄'
 $('rows').classList.toggle('moving',moving)
 $('ruler').title='Click to set the playhead · Drag to select all tracks · Drag a gold edge to trim the selection · Drag the gold grip to move it'
 const [r,w,h]=surface($('ruler'))
 r.font='10px Menlo, monospace';r.fillStyle='#bac7d7'
 const step=round([.01,.02,.05,.1,.2,.5,1,2,5,10,15,30,60,120,300,600,1200].find(s=>s*w*rate/span>=62)??1800)
 for(let t=Math.ceil(view/step)*step;t<view+span;t+=step){
  const x=w*fraction(t)
  r.fillRect(x,h-5,1,5);r.fillText(time(t).slice(0,step>=rate?-4:-1),x+3,15)
 }
 highlights(r,w,h)
 if(sel.a!==sel.b){
  for(const [t,sign] of [[sel.a,1],[sel.b,-1]]){
   const x=fraction(t)*w
   r.beginPath();r.moveTo(x,0);r.lineTo(x+sign*9,0);r.lineTo(x,10);r.closePath()
   r.fillStyle='#ffdc96';r.fill()
  }
 }
 const handle=grip(w)
 if(handle){
  const center=handle.x+handle.width/2
  r.fillStyle='#ffdc96';r.fillRect(handle.x,h-12,handle.width,12)
  r.fillStyle='#463522'
  for(const delta of [-4,0,4])r.fillRect(center+delta-1,h-9,2,6)
 }
 if(drag?.section){
  const x=fraction(drag.to)*w
  r.fillStyle='#a4e4d2';r.fillRect(x-1,0,3,h)
 }
 $('cues').replaceChildren()
 project.markers.forEach((m,i)=>{
  const b=project.markers[i+1]?.at??project.length
  if(b<=view||m.at>=view+span)return
  const x=Math.max(0,fraction(m.at))
  const node=el('button',$('cues'),m.title)
  node.style.left=x*100+'%';node.style.width=Math.max(0,Math.min(1,fraction(b))-x)*100+'%'
  node.title=time(m.at)+' · '+m.title+' · '+m.cast
  node.onclick=()=>{stop();inPoint=null;sel={row:-1,a:m.at,b};pos=m.at;view=Math.min(view,pos);paint()}
 })
 lanes.forEach(({canvas,track,tint},i)=>{
  const [c,w,h]=surface(canvas),row=project.rows[i]
  track.classList.toggle('picked',picked(i)&&sel.row!==-1)
  pressed(track.querySelector('.pick'),picked(i)&&sel.row!==-1)
  c.fillStyle='#344150';c.fillRect(0,h/2,w,1)
  row.clips.forEach((original,j)=>{
   const active=sel.row===i&&selected===j
   const clip=active&&soundDraft?.source===original?soundDraft.clip:original
   const at=drag?.track===i&&drag.move===j?drag.to:clip.at
   const left=w*fraction(at),right=w*fraction(at+clip.len)
   if(right<0||left>w)return
   const srcWork=sources.get(clip.p)
   const part=clip.take?{wave:takeWaves.get(clip.take)}:clip.i===-1?srcWork.master:srcWork?.verified?srcWork.parts[clip.i]:null
   if(clip.take&&!part.wave&&clip.wave){
    part.wave=Uint8Array.from(clip.wave.match(/../g),x=>parseInt(x,16));takeWaves.set(clip.take,part.wave)
   }
   if(!part?.wave){c.fillStyle='#ebb474';c.fillText('Waiting for '+clip.p,Math.max(0,left)+4,17);return}
   c.fillStyle=tint+'17';c.fillRect(left,2,right-left-1,h-4)
   c.fillStyle=tint+'99';c.fillRect(left,2,1,h-4)
   c.fillStyle=tint
   const g=10**((clip.gain+row.gain)*.025)
   for(let px=Math.max(0,Math.floor(left));px<Math.min(w,right);px++){
    const k=clamp((px-left)*span/w,0,clip.len-1)
    const base=clip.take?clip.start:clip.in
    const src=(base+k)/2400
    const last=Math.min(part.wave.length,Math.ceil(Math.min(base+clip.len,base+k+span/w)/2400))
    let v=0
    for(let n=Math.floor(src);n<last;n++)v=Math.max(v,part.wave[n])
    const fade=fadeAt(clip,k)
    const amp=Math.min(h/2-3,v/255*g*(h/2-3)*fade)
    c.fillRect(px,h/2-amp,1,2*amp)
   }
   if(active&&(clip.head||clip.tail)){
    c.beginPath()
    for(let x=Math.max(0,left);x<=Math.min(w,right);x++){
     const f=fadeAt(clip,clamp((x-left)*span/w,0,clip.len-1))
     c.lineTo(x,h-3-(h-6)*f)
    }
    c.strokeStyle='#ffe2a6';c.lineWidth=1.5;c.stroke();c.lineWidth=1
   }
   c.fillStyle='#101823';c.fillRect(left,0,1,h)
   c.fillStyle=tint;c.fillRect(left+1,1,1,h-2)
   const tag=badge(clip,j,left,right,w,h)
   if(tag){
    c.fillStyle=active?'#ffdc96':'#14212bf5';c.fillRect(tag.x,tag.y,tag.width,tag.height)
    c.fillStyle=active?'#282118':'#edf3f9';c.font=Math.min(10,tag.height-1)+'px Menlo, monospace'
    c.fillText(tag.text,tag.x+2,tag.y+tag.height-2,tag.width-4)
   }
  })
  c.fillStyle='#adbacc24';for(const m of project.markers)c.fillRect(fraction(m.at)*w,0,1,h)
  if(picked(i)){
   highlights(c,w,h)
   if(sel.row!==-1&&sel.a!==sel.b){
    c.strokeStyle='#f8d480';c.strokeRect(fraction(sel.a)*w+.5,.5,(sel.b-sel.a)/span*w-1,h-1)
   }
   if(drag?.slide){
    const x=fraction(drag.to)*w,size=(sel.b-sel.a)*w/span
    c.fillStyle='#83fce451';c.fillRect(x,0,size,h)
    c.strokeStyle='#b5ffe3';c.strokeRect(x+.5,1,size-1,h-2)
   }
  }
 })
 const [nav,width,height]=surface($('nav'))
 const full=Math.max(1,project.length)
 nav.fillStyle='#8494aa'
 for(const r of project.rows)for(const c of r.clips)nav.fillRect(c.at/full*width,10,c.len/full*width,3)
 nav.fillStyle='#9ed5de39';nav.fillRect(view/full*width,2,span/full*width,height-4)
 nav.strokeStyle='#a1b4cb';nav.strokeRect(view/full*width+.5,2.5,Math.min(width,span/full*width)-1,height-5)
 nav.fillStyle='#ffce83'
 for(const m of Object.values(session.passages))if(m.origin===id){
  nav.fillRect(m.a/full*width,2,Math.max(2,(m.b-m.a)/full*width),3)
 }
 cursor()
}

function frame(e,node,nav=false){
 const r=node.getBoundingClientRect(),f=clamp((e.clientX-r.left)/r.width,0,1)
 return clamp(Math.round(nav?project.length*f:view+span*f),0,project.length)
}
function edgeAt(t,width){
 if(sel.b<=sel.a)return null
 const da=Math.abs(t-sel.a),db=Math.abs(t-sel.b)
 if(Math.min(da,db)*width/span>7)return null
 return da<db?'a':'b'
}
function selectionHasAudio(){
 return project.rows.some((r,i)=>picked(i)&&r.clips.some(c=>c.at<sel.b&&c.at+c.len>sel.a))
}
function actionAt(canvas,row,e,t){
 const w=canvas.clientWidth
 if(row===-1){
  const handle=grip(w)
  if(handle&&e.offsetY>=canvas.clientHeight-12&&e.offsetX>=handle.x&&e.offsetX<handle.x+handle.width){
   const idx=wholeIndex()
   return idx>=0?{move:idx,track:sel.row,to:sel.a}:{slide:true,to:sel.a}
  }
  if(moving&&sel.row===-1&&sel.b>sel.a&&t>=sel.a&&t<=sel.b)return {section:true,to:t}
  const edge=edgeAt(t,w)
  return edge?{edge}:{}
 }
 if(e.altKey||e.shiftKey)return {}
 const clips=project.rows[row].clips
 if(sel.row!==-1&&picked(row)&&sel.a<=t&&t<sel.b&&wholeIndex()<0&&selectionHasAudio())return {slide:true,to:sel.a}
 const idx=clips.findIndex(c=>c.at<=t&&t<c.at+c.len)
 if(idx>=0){
  const c=clips[idx]
  const tag=badge(c,idx,w*fraction(c.at),w*fraction(c.at+c.len),w,canvas.clientHeight)
  if(tag&&e.offsetY>=tag.y&&e.offsetY<tag.y+tag.height&&e.offsetX>=tag.x&&e.offsetX<tag.x+tag.width)
   return {move:idx,track:row,to:c.at}
 }
 if(moving){
  if(idx>=0)return {move:idx,track:row,to:clips[idx].at}
 }
 return {}
}
function listen(canvas,row){
 canvas.onpointerdown=e=>{
  if(e.button!==0||drag||!e.isPrimary)return
  if(row>=0&&e.shiftKey){choose(row,true);return}
  stop();inPoint=null;canvas.setPointerCapture(e.pointerId)
  const t=frame(e,canvas)
  drag={row,t,x:e.clientX,y:e.clientY,previous:clone(sel),pos,...actionAt(canvas,row,e,t)}
 }
 canvas.onpointermove=e=>{
  if(!drag){
   const action=actionAt(canvas,row,e,frame(e,canvas))
   canvas.style.cursor=action.edge?'ew-resize':action.move!=null||action.slide||action.section?'grab':'crosshair'
   return
  }
  if(!canvas.hasPointerCapture(e.pointerId))return
  if(!drag.started&&Math.abs(e.clientX-drag.x)<3&&(row<0||drag.move!=null||drag.slide||Math.abs(e.clientY-drag.y)<3))return
  drag.started=true
  if(drag.slide||drag.move!=null||drag.section)canvas.style.cursor='grabbing'
  const t=frame(e,canvas)
  if(drag.slide){
   drag.to=clamp(sel.a+t-drag.t,0,3600*rate-(sel.b-sel.a))
   if(drag.to*canvas.clientWidth/span<5)drag.to=0
   pos=drag.to
  }else if(drag.section){
   const near=project.markers.find(m=>Math.abs(m.at-t)*canvas.clientWidth/span<=6)
   drag.to=near?.at??t
   pos=drag.to
   msg('Drop at '+time(pos)+(near?' · Before '+near.title:'')+' · The surrounding music will close the gap.')
  }else if(drag.edge){
   if(drag.edge==='a')sel.a=Math.min(sel.b-1,t)
   else sel.b=Math.max(sel.a+1,t)
   pos=sel[drag.edge]
  }else if(drag.move!=null){
   const c=project.rows[drag.track].clips[drag.move]
   drag.to=Math.max(0,c.at+t-drag.t)
   pos=drag.to
  }else{
   if(row>=0){
    const box=$('rows').getBoundingClientRect()
    const y=clamp(e.clientY,box.top,box.bottom-1)
    if(e.clientY>box.bottom)$('rows').scrollTop+=16
    if(e.clientY<box.top)$('rows').scrollTop-=16
    const last=lanes.findIndex(l=>l.track.getBoundingClientRect().bottom>y)
    sel.row=rowRange(row,last<0?lanes.length-1:last)
   }
   else sel.row=-1
   sel.a=Math.min(drag.t,t);sel.b=Math.max(drag.t,t);pos=sel.a
  }
  paint()
 }
 canvas.onpointerup=e=>{
  if(!drag||!canvas.hasPointerCapture(e.pointerId))return
  if(drag.started||e.clientX!==drag.x||e.clientY!==drag.y)canvas.onpointermove(e)
  const {move:idx,track,t,to,edge,section,slide:sliding,pos:before,started}=drag
  drag=null;canvas.style.cursor=''
  if(!started){
   const take=row>=0?takeAt(project,row,t):null
   sel=take??{row:row<0?sel.row:row,a:t,b:t}
   pos=sel.a
   msg(take?'Drag the number to move this take. Drag the waveform to select a smaller part.':'Playhead at '+time(t)+'.')
  }else if(sliding||section||idx!=null){
   pos=before
   const count=project.rows.length
   if(sliding&&to!==sel.a)commit(pr=>moveSelection(pr,sel,to),'Selected music moved to its own take.')
   if(section)commit(pr=>moveSection(pr,sel,to),'Moved the entire passage. The piece keeps its duration.')
   if(idx!=null&&to!==project.rows[track].clips[idx].at)commit(pr=>move(pr,track,idx,to),'Take moved.')
   if(project.rows.length>count)msg('Both takes play together. The moved music is on a layer below its source.')
  }else if(edge)pos=sel.a
  else if(sel.row===-1)msg('Select Move to reorder this passage on the ruler.')
  else msg('Drag inside the selection to move it. Option-drag to select again.')
  paint()
 }
 canvas.onlostpointercapture=canvas.onpointercancel=()=>{
  if(drag&&drag.row===row){pos=drag.pos;sel=drag.previous;drag=null;canvas.style.cursor='';paint()}
 }
}
listen($('ruler'),-1)
function pan(e){view=clamp(Math.round(frame(e,$('nav'),true)-span/2),0,Math.max(0,project.length-span));paint()}
$('nav').onpointerdown=e=>{$('nav').setPointerCapture(e.pointerId);pan(e)}
$('nav').onpointermove=e=>{if($('nav').hasPointerCapture(e.pointerId))pan(e)}
function zoom(factor,anchor){
 if(!project?.length||drag)return
 const here=pos>=view&&pos<=view+span?pos:view+span/2
 ;({view,span}=zoomWindow(view,span,project.length,factor,anchor??here))
 paint()
}
document.querySelector('.board').addEventListener('wheel',e=>{
 if(!e.ctrlKey||!project?.length||!e.target.matches('.lane canvas,#ruler'))return
 e.preventDefault()
 zoom(Math.exp(clamp(e.deltaY,-60,60)*.012),frame(e,e.target))
},{passive:false})
function expandScore(on){
 full=on
 document.body.classList.toggle('fullScore',full)
 pressed($('fullScore'),full)
 $('fullScore').textContent=full?'↙ Restore score':'⛶ Expand score'
 $('fullScore').title=full?'Restore the previous view (Esc)':'Use the full window for tracks'
 fitTracks();paint()
}
$('fullScore').onclick=()=>expandScore(!full)
$('extendScore').onclick=()=>{
 const left=3600-project.length/rate
 modal('Add time at the end','Add time',text=>{
  const extra=parse(text)/rate
  const notice=extra>120?'Time added. The first two minutes are selected for editing.':'Empty time selected. Use Play / edit on a track to continue.'
  if(commit(pr=>extendScore(pr,extra),notice)){
   if(sel.a<view||sel.b>view+span)$('focus').click()
  }
 },String(Math.min(16,left)),'Duration in seconds or minutes and seconds')
}
function setRange(){
 const read=k=>$(k).value===time(sel[k])?sel[k]:parse($(k).value)
 let a=read('a'),b=read('b')
 if(!Number.isFinite(a+b)||b<a||b>project.length){msg('Check the times. Enter seconds or minutes and seconds.',true);return}
 stop();inPoint=null;sel.a=a;sel.b=b;pos=a
 view=clamp(a-span*.2,0,Math.max(0,project.length-span));paint()
}
for(const name of ['a','b']){
 $(name).onchange=()=>{if(parse($('a').value)<=parse($('b').value))setRange()}
 $(name).onkeydown=e=>{if(e.key==='Enter')setRange()}
}
$('favorite').onclick=()=>{
 if(!sources.has(id))return
 session.favorites[id]=!starred(id);showList();save()
 msg(starred(id)?'Saved the whole piece as a favorite.':'Removed this piece from Montage favorites.')
}
function mark(which){
 if(transport.running&&(contextPreview||soloPreview))stop()
 if(!project.length)return
 if(which==='in'){
  inPoint=pos
  sel.a=sel.b=pos
  msg('Start marked at '+time(pos)+'. Press O at the end of the passage.')
 }else{
  const a=inPoint??sel.a
  if(pos<=a){msg('Choose an end after '+time(a)+'.',true);return}
  sel.a=a;sel.b=pos;inPoint=null
  msg('Marked '+time(sel.b-sel.a)+'. Choose instruments, Audition or Save passage.')
 }
 paint()
}
$('markIn').onclick=()=>mark('in')
$('markOut').onclick=()=>mark('out')
function editPassage(key,item){
 const body=$('body');body.replaceChildren()
 el('h2',body,'Save passage')
 el('p',body,item.sourceTitle+' · '+time(item.a)+' – '+time(item.b)+' · '+item.scope)
 const form=el('form',body)
 const input=el('input',form)
 input.value=item.title;input.maxLength=120;input.required=true
 input.setAttribute('aria-label','Passage name')
 const note=el('textarea',form)
 note.value=item.note;note.placeholder='What caught your ear? (optional)';note.maxLength=2000
 note.setAttribute('aria-label','Listening note')
 const submit=el('button',form,'Save passage');submit.id='confirm'
 form.onsubmit=e=>{
  e.preventDefault()
  if(!input.value.trim()){input.focus();return}
  item.title=item.project.title=input.value.trim()
  item.note=note.value.trim()
  session.passages[key]=item
  $('modal').close();showList();paint();save()
  $('passages').firstElementChild?.scrollIntoView({block:'nearest'})
  if(id===key)$('name').textContent=item.title
  msg('Saved “'+item.title+'” in Saved passages.')
 }
 $('modal').showModal();input.select()
}
$('remember').onclick=()=>{
 try{
  const buf=copy(project,sel)
  const title=(project.markers.findLast(m=>m.at<=sel.a)?.title||project.title).slice(0,120)
  const snapshot={title,rows:buf.rows,markers:buf.markers,length:buf.length,base:project.base}
  editPassage(crypto.randomUUID(),{origin:id,sourceTitle:project.title,title,note:'',a:sel.a,b:sel.b,scope:$('scope').textContent,whole:buf.whole,project:snapshot})
 }catch(e){msg(e.message,true)}
}
$('works').onclick=()=>{favorites=false;showList()}
$('stars').onclick=()=>{favorites=true;showList()}
$('all').onclick=()=>choose(-1)
$('mode').onclick=()=>{moving=!moving;paint();msg(moving?'Drag a take or a selection to move it. Overlaps play together. Drag an all-track range on the ruler to reorder.':'Drag the waveform to select a range or a take number to move the whole take.')}
$('play').onclick=()=>start(false)
$('hear').onclick=()=>start(true)
$('context').onclick=()=>start(false,true)
$('back').onclick=()=>{stop();pos=0;view=0;paint()}
$('loop').onclick=()=>{loop=!loop;const active=transport.running,old=soloPreview;stop();if(active)start(old,contextPreview)}
$('undo').onclick=()=>recall(undo,redo)
$('redo').onclick=()=>recall(redo,undo)
$('compact').onclick=()=>{compact=!compact;fitTracks();paint()}
$('focus').onclick=()=>{
 span=clamp(Math.round((sel.b-sel.a)*1.15),Math.min(round(.1),project.length),project.length)
 view=clamp(Math.round((sel.a+sel.b-span)/2),0,Math.max(0,project.length-span))
 paint()
}
$('fit').onclick=()=>zoom(Infinity)
$('in').onclick=()=>zoom(.5)
$('out').onclick=()=>zoom(2)
function grab(){
 try{buffer=copy(project,sel);controls();msg('Copied from '+buffer.title+'. Choose a destination or start a new arrangement.');return true}
 catch(e){msg(e.message,true);return false}
}
$('takeover').onclick=()=>perform(clone(sel))
function perform(range){
 if(!performanceUI){location.href='http://127.0.0.1:8800/'+location.hash;return}
 stop()
 performanceUI.stage(project,range,(row,key,n,wave)=>{
  return commit(pr=>{
   const result=punch(pr,{...range,row},key,n)
   for(const c of pr.rows[row].clips)if(c.take===key)c.wave=wave
   return result
  },'Kept your performance. Undo restores the original passage.')
 }).catch(e=>msg(e.message,true))
}
$('copy').onclick=grab
$('repeat').onclick=()=>commit(pr=>sel.row===-1?paste(pr,copy(pr,sel),sel.b,true):slide(pr,sel,sel.b,true),
 sel.row===-1?'Inserted a repeat across the timeline.':'Repeated on the selected tracks only. Undo to restore the previous audio.')
$('cut').onclick=()=>{if(grab())commit(pr=>{remove(pr,sel,true);return {...sel,b:sel.a}},'Cut to clipboard.')}
$('clear').onclick=()=>commit(pr=>remove(pr,sel),'Selection silenced.')
$('split').onclick=()=>commit(pr=>split(pr,sel),'Takes split. Drag a number to move a take.')
$('apply').onclick=()=>{
 const field=k=>$(k).value===''?null:round(clamp(Number($(k).value),0,(sel.b-sel.a)/rate))
 if(!Number($('db').value)&&!$('fi').value&&!$('fo').value)return msg('Enter a volume change or fade before applying.')
 commit(pr=>adjust(pr,sel,Number($('db').value),field('fi'),field('fo')),'Range adjusted.')
 $('fi').value=$('fo').value='';$('db').value='0'
}
$('expand').onclick=()=>commit(pr=>{expand(pr,sources);return {...sel,row:-1}},'Opened verified stereo clips as instrument tracks.')
$('replace').onclick=()=>commit(pr=>replace(pr,buffer,sel),sel.row===-1?'Replaced the passage and shifted the following music.':'Replaced only the selected lanes. Other voices kept their timing.')
$('insert').onclick=()=>commit(pr=>paste(pr,buffer,pos,true),'Inserted and moved later material to the right.')
$('layer').onclick=()=>commit(pr=>layer(pr,buffer,pos),'Added a new layer at the playhead.')
function modal(title,action,callback,suggestion,label='Arrangement name'){
 const body=$('body');body.replaceChildren()
 el('h2',body,title)
 const form=el('form',body)
 let input
 if(suggestion){
  if(label!=='Arrangement name')el('p',form,'Enter seconds or minutes and seconds (1:30).')
  input=el('input',form);input.value=suggestion;input.maxLength=120;input.required=true;input.setAttribute('aria-label',label)
 }
 const btn=el('button',form,action);btn.id='confirm'
 form.onsubmit=e=>{e.preventDefault();$('modal').close();callback(input?.value.trim()||suggestion)}
 $('modal').showModal();input?.select()
}
$('newScore').onclick=()=>create('blank')
$('firstInstrument').onclick=()=>$('compose').click()
function create(kind){
 const pr=kind==='fork'?clone(project):{rows:[],length:0,markers:[],base:null}
 if(kind==='seed')paste(pr,buffer,0)
 if(pr.length>3600*rate||pr.rows.length>180){msg('This exceeds the arrangement limits.',true);return}
 const name=kind==='fork'?project.title+' · Variation':kind==='seed'?buffer.title+' · Passage':'Untitled arrangement'
 modal('Name this arrangement','Save arrangement',title=>newVersion(pr,title),name)
}
for(const key of ['fork','seed','blank'])$(key).onclick=()=>create(key)
$('help').onclick=()=>{$('body').replaceChildren($('guide').content.cloneNode(true));$('modal').showModal()}
async function download(data,title){
 msg('Rendering a stereo WAV at 48 kHz and 24 bits…')
 try{
  const r=await post('./export',data)
  const a=el('a',document.body)
  a.href=URL.createObjectURL(await r.blob());a.download=title.replaceAll('/','-')+'.wav'
  a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
  msg('WAV rendered · '+title)
 }catch(err){
  if(err.db!=null)modal('This mix would clip. Lower this export by '+Math.abs(err.db)+' dB?','Lower and export',()=>download({...data,reduce:true},title))
  else msg(err.message,true)
 }
}
$('wav').onclick=()=>download({project,start:0,size:project.length},project.title)
$('download').onclick=()=>{
 const pr={...project,rows:project.rows.filter((r,i)=>picked(i))}
 if(sel.row!==-1)pr.rows=pr.rows.map(r=>({...r,mute:false,solo:false}))
 download({project:pr,start:sel.a,size:sel.b-sel.a},project.title+' · '+$('scope').textContent+' '+time(sel.a).replace(':','-'))
}
window.onkeydown=e=>{
 if(document.querySelector('#melody[open],#pearlRoom[open],#flockRoom[open]')||e.target.closest('input,textarea')||$('modal').open||$('library').open||$('chooser').open||$('stage').open||!project)return
 const key=e.key.toLowerCase()
 if(cancelOrder){if(e.key==='Escape')cancelOrder();return}
 if(e.key==='Escape'&&drag){pos=drag.pos;sel=drag.previous;drag=null;paint();return}
 if(e.key==='Escape'&&full){expandScore(false);return}
 if(e.code==='Space'&&!e.repeat){e.preventDefault();if(transport.running)stop();else start();return}
 if(!e.ctrlKey&&!e.metaKey){
  if(!e.repeat&&!e.altKey&&(key==='i'||key==='o'))mark(key==='i'?'in':'out')
  return
 }
 const id={c:'copy',v:e.shiftKey?'layer':'insert',x:'cut',z:e.shiftKey?'redo':'undo'}[key]
 if(id){e.preventDefault();$(id).click()}
}
window.addEventListener('resize',()=>{if(project){fitTracks();paint()}})
new ResizeObserver(()=>paint()).observe($('ruler'))
new ResizeObserver(()=>{if(full&&project){fitTracks();paint()}}).observe($('rows'))
const [initial,delivery]=location.hash.slice(1).split('~')
melodies=health.melody?await (await import('./melody.mjs')).studio({
 current:()=>({project,id,sel,pos}),stop,commit,msg,open,perform,
 hasLibrary:health.library,session,save,
 exists:key=>sources.has(key)||!!session.projects[key]||passage(key)
}):null
if(!performanceUI&&location.port==='8799'&&JSON.stringify(session).includes('"take":')){
 location.replace('http://127.0.0.1:8800/'+location.hash)
}else{
 const [key,seconds]=initial.split('@')
 const at=sources.has(key)&&Number(seconds)>=0&&Number(seconds)<480?round(Number(seconds)):undefined
 if(key==='new'||(!catalog.works.length&&!fixed(key)&&!Object.hasOwn(session.projects,key))||/^new-(0[1-9]|[1-3]\d|40)$/.test(key)){
  open('new');msg('Choose your first instrument. Your arrangement saves when you add a track.')
  if(/^new-\d\d$/.test(key))melodies?.add('lab:'+key.slice(4))
 }else open(fixed(key)||Object.hasOwn(session.projects,key)?key:catalog.works[0].id,at)
 status('Local · Ready')
}

pendingFlock=delivery==='flock'&&id==='04'&&!!document.querySelector('sonic-nav')
const browse=delivery==='behaviors'&&!!document.querySelector('sonic-nav')
if(melodies)melodies.start(pendingFlock||browse?undefined:delivery)
if(browse)$('behaviors').click()
openRequestedFlock()

// Agent writes are additive. Only merge a contiguous sequence of those writes.
// A save by a different editor must still trigger the normal revision conflict.
async function mergeForks(){
 const before=session.rev
 const response=await fetch('./session')
 if(!response.ok)return false
 const remote=await response.json()
 if(before!==session.rev||remote.rev<=before)return false
 if(!mergeAdditions(session,remote))return false
 showList()
 return true
}
async function shareSelection(){
 try{
  if(document.hasFocus()&&id&&sel){
   const rows=sel.row===-1?undefined:[].concat(sel.row)
   const response=await post('/api/editor',{project:id,rev:session.rev,dirty:dirty||saving||!!drag||!!document.querySelector('dialog[open][data-unsaved]'),
    start:sel.a/rate,end:sel.b/rate,rows,position:pos/rate})
   if((await response.json()).rev>session.rev&&!dirty&&!saving&&!drag)await mergeForks()
  }
 }catch{}finally{setTimeout(shareSelection,1800)}
}
if(health.studioCommands&&location.pathname.startsWith('/montage/'))shareSelection()

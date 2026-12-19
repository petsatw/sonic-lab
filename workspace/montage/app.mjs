import {reorder,layer,punch,rate,round,time,parse,clone,clamp,original,split,copy,remove,paste,adjust,move,expand,replace,moveSection,preview,slide,toggleRow,rowRange} from './edit.mjs'
import {Transport,post} from './transport.mjs'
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
const liveServer=await fetch('/montage-health').then(r=>r.json()).then(data=>data.perform).catch(e=>{offline();throw e})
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
  const response=await fetch('/marks')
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
let compact=true,inPoint=null,contextPreview=false
function fitTracks(){
 $('rows').classList.toggle('compact',compact)
 pressed($('compact'),compact)
 const n=Math.max(1,project.rows.length)
 const h=Math.floor(Math.max(280,innerHeight-437)/n)
 $('rows').style.setProperty('--small',clamp(h,20,43)+'px')
}
let report=catalog,activePreview=null
function progress(){
 const n=report.ready.length
 $('ready').textContent=n+'/'+report.total+' multitrack · '+report.status
}
async function poll(){
 try{
  const r=await fetch('/status')
  report=await r.json()
  if(disconnected){
   disconnected=false;$('offline').hidden=true
   msg('Reconnected. You can play again.')
   if(dirty&&!saving)save()
  }
  if(report.ready.some(p=>!sources.get(p)?.verified)){
   const fresh=await (await fetch('/catalog')).json()
   for(const m of fresh.works){
    if(m.verified&&!sources.get(m.id)?.verified){
     decode(m);sources.set(m.id,m)
     if(id===m.id){
      drag=null
      project=original(m)
      sel.row=-1
      render()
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
   const r=await post('/session',session)
   session.rev=(await r.json()).rev
  }
  status('Saved locally')
 }catch(e){dirty=true;status('Unsaved · Retry',true);msg(e.message,true)}
 finally{saving=false}
}
$('saved').onclick=()=>{if(dirty)save()}
window.onbeforeunload=e=>{if(dirty||saving){e.preventDefault();e.returnValue=true}}
function stop(){transport.stop();controls()}
function start(audition=false,context=false){
 if(transport.running&&soloPreview===audition&&contextPreview===context){stop();return}
 if(!project.length)return
 soloPreview=audition;contextPreview=context
 const kind=audition?'selection':context?'context':'play'
 if(kind!=='play'&&sel.b===sel.a)return
 const plan=preview(project,sel,pos,kind,loop)
 if(plan.silent){stop();msg('No audible tracks. Unmute a track or change Solo.',true);return}
 activePreview=plan
 pos=plan.a
 transport.start(plan.project,plan.a,plan.b,loop).catch(e=>{stop();msg(e.message,true)})
 controls();cursor()
}
function controls(){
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
 $('gesture').textContent=drag?.slide?'Move to '+time(drag.to)+' · Replaces this range':range&&sel.row!==-1?'Drag inside to move · Shift-click to add or remove tracks':range?'Shift-click a waveform to pick tracks':'I / O to mark a passage'
 $('repeat').disabled=!range
 const available=range&&performanceUI?performanceUI.options(project,sel):[]
 $('takeover').disabled=!!performanceUI&&!available.length
 $('takeover').hidden=!performanceUI
 $('takeover').title=available.length?'Play '+available.map(x=>x.row.name).join(' or '):'Select Silk Moth in 06, 07 or 08, or Oxide Atlas or Wax Archive in 07.'

 $('repeat').title=sel?.row===-1?'Insert a second copy on the full timeline':'Copy to the next interval, replacing audio only on the selected tracks'
 pressed($('loop'),loop)
 $('expand').hidden=!project?.rows.some(r=>r.clips.some(c=>c.i===-1&&sources.get(c.p)?.verified))
 $('replace').disabled=!buffer||!sel||sel.a===sel.b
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
  const b=el('button',$(parent),'','piece'+(key===id?' active':''))
  el('span',b,n,'index');el('span',b,label)
  b.onclick=()=>open(key)
 }
 $('favorite').hidden=!sources.has(id)
 pressed($('favorite'),starred(id))
 $('favorite').textContent=starred(id)?'★ Favorite piece':'☆ Favorite piece'
 for(const m of catalog.works){
  if(favorites&&!starred(m.id))continue
  if(!favorites&&(m.id==='01'||m.id==='09'))el('small',$('sources'),m.id==='01'?'I / Eight crossings':'II / Four replies')
  link('sources',m.id,m.title,m.id)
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
  const name=el('button',card,item.title,'fragment-title')
  name.onclick=()=>open(key)
  const sub=el('div',card,item.sourceTitle+' · '+time(item.a).slice(0,-4)+' – '+time(item.b).slice(0,-4),'quiet')
  sub.title=time(item.a)+' – '+time(item.b)
  if(item.note)el('div',card,item.note,'remark')
  const line=el('div',card,'','fragment-actions')
  el('span',line,item.scope)
  const locate=el('button',line,'Find')
  locate.title='Show the original selection in context'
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
 for(const [key,pr] of Object.entries(session.projects).reverse())link('versions',key,pr.title,'◇')
}
function open(key,at){
 stop();id=key;inPoint=null
 project=sources.has(id)?original(sources.get(id)):passage(id)?session.passages[id].project:session.projects[id]
 pos=at??0;sel={row:-1,a:pos,b:pos}
 if(passage(id))sel.b=project.length
 view=0;span=Math.max(project.length,rate);undo=[];redo=[]
 loop=false;moving=false
 $('rows').scrollTop=0
 history.replaceState(null,'','#'+key)
 msg(passage(id)?'From '+session.passages[id].sourceTitle+' at '+time(session.passages[id].a)+' · '+(session.passages[id].note||'Edit to create a new arrangement.'):'Click a scene, drag across a waveform or use I and O while listening to mark a passage.')
 render()
}
function newVersion(pr,title){
 const key=crypto.randomUUID()
 session.projects[key]={...pr,title}
 open(key);save()
}
function commit(fn,notice,live=false){
 const orderOnly=live==='order'
 const was=transport.running&&live&&!orderOnly
 const pr=clone(project),before=clone(sel)
 try{
  const selection=fn(pr)
  if(pr.length>3600*rate||pr.rows.length>180||pr.rows.reduce((s,r)=>s+r.clips.length,0)>6000)throw Error('Arrangement exceeds one hour, 180 tracks or 6000 clips.')
  if(selection)sel=selection
 }catch(e){msg(e.message,true);return}
 if(!orderOnly)stop()
 if(fixed(id)){
  id=crypto.randomUUID()
  pr.title+=' · Edit'
  history.replaceState(null,'','#'+id)
 }
 undo.push({pr:project,sel:before,pos});if(undo.length>60)undo.shift()
 redo=[];project=pr;session.projects[id]=pr
 if(!orderOnly)inPoint=null
 if(!live)pos=sel.a
 if(sel.b>pr.length)sel.b=pr.length
 pos=clamp(pos,0,pr.length)
 if(span>=undo.at(-1).pr.length){span=Math.max(rate,pr.length);view=0}
 view=clamp(view,0,Math.max(0,pr.length-span))
 msg(notice);render();save()
 if(!live&&typeof sel.row==='number'&&sel.row>=0)lanes[sel.row]?.track.scrollIntoView({block:'nearest'})
 if(was)start(soloPreview,contextPreview)
 return true
}
function recall(from,to){
 if(!from.length)return
 stop()
 to.push({pr:project,sel:clone(sel),pos})
 const prev=from.pop()
 project=session.projects[id]={...prev.pr,title:project.title};pos=prev.pos;sel=prev.sel
 view=0;span=Math.max(project.length,rate);render();save();msg('Restored this version.')
}
function picked(i){return sel.row===-1||sel.row===i||Array.isArray(sel.row)&&sel.row.includes(i)}
function choose(i,multi=false){
 if(transport.running&&(soloPreview||contextPreview))stop()
 const row=multi&&i>=0?toggleRow(sel.row,i):i
 if(row===null)sel={row:-1,a:pos,b:pos}
 else sel.row=row
 paint()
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
 fitTracks()
 $('tracks').textContent=project.rows.length+(project.rows.length===1?' track':' tracks')
 $('empty').hidden=project.rows.length>0
 cancelOrder?.()
 $('rows').replaceChildren();lanes=[]
 const any=project.rows.some(r=>r.solo)
 project.rows.forEach((r,i)=>{
  const tint=color[Math.max(0,r.clips[0]?.i??i)%color.length]
  const track=el('div',$('rows'),'','track')
  const channel=el('div',track,'','channel');channel.style.setProperty('--color',tint)
  const pick=el('button',channel,r.name,'pick')
  trackHandle(pick,i,r.name)
  const toggles=el('div',channel,'','toggles')
  if(performanceUI?.playable(r)){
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
function paint(){
 if(!project)return
 controls()
 for(const k of ['a','b'])if(document.activeElement!==$(k))$(k).value=time(sel[k])
 $('scope').textContent=sel.row===-1?'All tracks':Array.isArray(sel.row)?sel.row.length+' instruments':project.rows[sel.row]?.name||''
 $('length').textContent=time(sel.b-sel.a)+' selected'
 pressed($('all'),sel.row===-1);pressed($('mode'),moving)
 $('mode').textContent=moving?'Move ⇄':'Select ⇄'
 $('rows').classList.toggle('moving',moving)
 $('ruler').title=moving?'Drag the selected all-track range on this ruler to reorder the piece.':'Drag a range for all tracks. Drag a gold handle to adjust either edge.'
 const [r,w,h]=surface($('ruler'))
 r.font='10px Menlo, monospace';r.fillStyle='#bac7d7'
 const step=round([.05,.1,.2,.5,1,2,5,10,15,30,60,120,300,600,1200].find(s=>s*w*rate/span>=62)??1800)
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
  c.fillStyle='#344150';c.fillRect(0,h/2,w,1)
  row.clips.forEach((clip,j)=>{
   const at=drag?.row===i&&drag.move===j?drag.to:clip.at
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
    const u=clip.offset+k
    const fade=Math.min(1,clip.head?u/clip.head:1,clip.tail?(clip.span-u)/clip.tail:1)
    const amp=Math.min(h/2-3,v/255*g*(h/2-3)*fade)
    c.fillRect(px,h/2-amp,1,2*amp)
   }
   if((clip.take||clip.p!==project.base||clip.gain)&&right-left>38){
    c.fillStyle='#14212bec';c.fillRect(Math.max(0,left)+1,2,Math.min(right-left-2,66),12)
    c.fillStyle='#fff';c.font='10px Menlo';c.fillText((clip.take?'My take':clip.p)+(clip.gain?' '+clip.gain+'dB':''),Math.max(0,left)+3,12,Math.min(63,right-left-4))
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
function canSlide(row,t){
 return row>=0&&picked(row)&&sel.row!==-1&&sel.a<sel.b&&t>=sel.a&&t<sel.b
}
function listen(canvas,row){
 canvas.onpointerdown=e=>{
  if(e.button!==0||drag)return
  if(row>=0&&e.shiftKey){choose(row,true);return}
  stop();inPoint=null;canvas.setPointerCapture(e.pointerId)
  const t=frame(e,canvas)
  const idx=row<0?-1:project.rows[row].clips.findIndex(c=>c.at<=t&&t<c.at+c.len)
  drag={row,t,x:e.clientX,previous:clone(sel),pos}
  if(!e.altKey&&canSlide(row,t)){
   drag.slide=true;drag.to=sel.a;canvas.style.cursor='grabbing'
   return
  }
  const edge=row===-1&&edgeAt(t,canvas.clientWidth)
  if(row===-1&&moving&&sel.row===-1&&sel.b>sel.a&&t>=sel.a&&t<=sel.b){
   drag.section=true;drag.to=t;return
  }
  if(edge){drag.edge=edge;return}
  if(row>=0&&moving&&idx>=0&&!e.altKey){
   drag.move=idx;drag.to=project.rows[row].clips[idx].at
  }else{
   sel={row,a:t,b:t};pos=t
   if(idx>=0){
    const c=project.rows[row].clips[idx]
    msg(project.rows[row].name+' · '+sources.get(c.p).title+' · Source '+time(c.in+t-c.at)+' · '+c.gain+' dB')
   }
  }
  paint()
 }
 canvas.onpointermove=e=>{
  if(!drag&&row>=0)canvas.style.cursor=!e.altKey&&!e.shiftKey&&(canSlide(row,frame(e,canvas))||moving)?'grab':'crosshair'
  if(!drag&&row===-1){
   const t=frame(e,canvas)
   canvas.style.cursor=moving&&sel.row===-1&&t>=sel.a&&t<=sel.b?'grab':edgeAt(t,canvas.clientWidth)?'ew-resize':'crosshair'
  }
  if(!drag||!canvas.hasPointerCapture(e.pointerId))return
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
   const c=project.rows[row].clips[drag.move]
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
   sel.a=Math.min(drag.t,t);sel.b=Math.max(drag.t,t);pos=sel.a
  }
  paint()
 }
 canvas.onpointerup=e=>{
  if(!drag)return
  const {move:idx,t,x,to,edge,section,slide:sliding,pos:before}=drag;drag=null
  if(sliding){
   canvas.style.cursor='grab';pos=before
   if(Math.abs(e.clientX-x)>2&&to!==sel.a){
    commit(pr=>slide(pr,sel,to),'Moved on the selected tracks only. Undo to restore the previous audio.')
   }else pos=t
   paint();return
  }
  if(section){
   pos=sel.a
   if(Math.abs(e.clientX-x)>2)commit(pr=>moveSection(pr,sel,to),'Moved the entire passage. The piece keeps its duration.')
   paint();return
  }
  if(edge){pos=Math.abs(e.clientX-x)>1?sel.a:sel[edge];paint();return}
  if(idx!=null&&Math.abs(e.clientX-x)>2){
   commit(pr=>move(pr,row,idx,to),'Clip moved.');pos=sel.a
  }else if(Math.abs(e.clientX-x)<3){
   sel={row,a:t,b:t};pos=t
  }
  paint()
 }
 canvas.onpointercancel=()=>{if(drag){pos=drag.pos;sel=drag.previous;drag=null;paint()}}
 canvas.ondblclick=e=>{
  if(row<0||e.shiftKey)return
  const t=frame(e,canvas)
  const c=project.rows[row].clips.find(c=>c.at<=t&&t<c.at+c.len)
  if(c){sel={row,a:c.at,b:c.at+c.len};pos=sel.a;paint()}
 }
}
listen($('ruler'),-1)
function pan(e){view=clamp(Math.round(frame(e,$('nav'),true)-span/2),0,Math.max(0,project.length-span));paint()}
$('nav').onpointerdown=e=>{$('nav').setPointerCapture(e.pointerId);pan(e)}
$('nav').onpointermove=e=>{if($('nav').hasPointerCapture(e.pointerId))pan(e)}
function zoom(x){
 const total=Math.max(rate,project.length)
 span=clamp(Math.round(span*x),rate,total)
 view=clamp(Math.round(pos-span*.35),0,total-span)
 paint()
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
$('mode').onclick=()=>{moving=!moving;paint();msg(moving?'Drag the selected whole passage on the time ruler to reorder it, or drag a split clip in its lane.':'Drag to select a time range.')}
$('play').onclick=()=>start(false)
$('hear').onclick=()=>start(true)
$('context').onclick=()=>start(false,true)
$('back').onclick=()=>{stop();pos=0;view=0;paint()}
$('loop').onclick=()=>{loop=!loop;const active=transport.running,old=soloPreview;stop();if(active)start(old,contextPreview)}
$('undo').onclick=()=>recall(undo,redo)
$('redo').onclick=()=>recall(redo,undo)
$('compact').onclick=()=>{compact=!compact;fitTracks();paint()}
$('focus').onclick=()=>{
 span=clamp(Math.round((sel.b-sel.a)*1.15),rate,Math.max(rate,project.length))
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
 if(!performanceUI)return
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
$('split').onclick=()=>commit(pr=>split(pr,sel),'Clip edges split. Use Move to reposition individual clips.')
$('apply').onclick=()=>{
 const field=k=>$(k).value===''?null:round(clamp(Number($(k).value),0,sel.b-sel.a>0?(sel.b-sel.a)/rate:0))
 commit(pr=>adjust(pr,sel,Number($('db').value),field('fi'),field('fo')),'Range adjusted.')
 $('fi').value=$('fo').value='';$('db').value='0'
}
$('expand').onclick=()=>commit(pr=>{expand(pr,sources);return {...sel,row:-1}},'Opened verified stereo clips as instrument tracks.')
$('replace').onclick=()=>commit(pr=>replace(pr,buffer,sel),sel.row===-1?'Replaced the passage and shifted the following music.':'Replaced only the selected lanes. Other voices kept their timing.')
$('insert').onclick=()=>commit(pr=>paste(pr,buffer,pos,true),'Inserted and moved later material to the right.')
$('layer').onclick=()=>commit(pr=>layer(pr,buffer,pos),'Added a new layer at the playhead.')
function modal(title,action,callback,suggestion){
 const body=$('body');body.replaceChildren()
 el('h2',body,title)
 const form=el('form',body)
 let input
 if(suggestion){input=el('input',form);input.value=suggestion;input.maxLength=120;input.required=true;input.setAttribute('aria-label','Arrangement name')}
 const btn=el('button',form,action);btn.id='confirm'
 form.onsubmit=e=>{e.preventDefault();$('modal').close();callback(input?.value.trim()||suggestion)}
 $('modal').showModal();input?.select()
}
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
  const r=await post('/export',data)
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
 if(e.target.closest('input,textarea')||$('modal').open||$('stage').open||!project)return
 const key=e.key.toLowerCase()
 if(cancelOrder){if(e.key==='Escape')cancelOrder();return}
 if(e.key==='Escape'&&drag){pos=drag.pos;sel=drag.previous;drag=null;paint();return}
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
const initial=location.hash.slice(1)
if(catalog.works.length){
 const [key,seconds]=initial.split('@')
 const at=sources.has(key)&&Number(seconds)>=0&&Number(seconds)<480?round(Number(seconds)):undefined
 open(fixed(key)||Object.hasOwn(session.projects,key)?key:catalog.works[0].id,at)
 status('Local · Ready')
}else msg('No verified tracks available yet. Reload after rendering.',true)

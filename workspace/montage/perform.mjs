import {mapRange,changes,cueAt,SR,scores} from './voicing.mjs'
import './patches.mjs'
import {models} from './models.mjs'
import {clamp,time} from './edit.mjs'
import {post} from './transport.mjs'
const $=id=>document.getElementById(id)
const clock=f=>time(f).slice(0,-4)
const send=(node,type,extra={})=>node.port.postMessage({type,...extra})
const tones=['#eec386','#96dcca','#bca9e5','#ec9d91']
const sampleLimit=480*SR
const label=t=>t.frames<SR*10?time(t.frames):clock(t.frames)
let context,moduleReady
export const playable=row=>row.clips.some(c=>scores[c.p+'/'+c.i])
export function options(pr,sel){
 if(!pr||!sel||sel.a>=sel.b||sel.b-sel.a>sampleLimit)return []
 return pr.rows.flatMap((row,i)=>{
  if(sel.row!==-1&&![sel.row].flat().includes(i))return []
  const cues=mapRange(row,sel.a,sel.b)
  return cues?[{i,row,cues}]:[]
 })
}
export async function stage(pr,sel,keep){
 const choices=options(pr,sel)
 if(!choices.length)return
 const d=$('stage'),pad=$('instrument'),g=pad.getContext('2d'),bar=$('scorebar')
 let chosen=choices[0],cues,model,lead=0,bed,old,mode='pluck',node,playing,run=false,busy=false,closed=false
 let anchor=0,where=0,frame=0,energy=0,down=false,lastCue,pass=0,chunks=[],takes=[],take,level=0,serial=0
 const length=sel.b-sel.a
 const capacity=Math.min(6,Math.max(1,Math.floor(sampleLimit/length)))
 const status=(s,bad=false)=>{ $('liveStatus').textContent=s;$('liveStatus').classList.toggle('error',bad) }
 const gain=()=>10**(chosen.row.gain/20)
 const active=(id,on)=>$(id).setAttribute('aria-pressed',String(on))
 const stopReview=()=>{
  if(playing){playing.src.onended=null;playing.src.stop();playing=null;where=anchor;status('Ready to play.')}
  for(const k of ['before','after','alone'])active(k,false)
 }
 function controls(){
  $('performer').disabled=busy||run||choices.length===1
  for(const k of ['lead','laps'])$(k).disabled=busy||run
  if(sel.a===0||length===sampleLimit)$('lead').disabled=true
  $('jam').disabled=busy||!node
  $('jam').textContent=run?'■ Stop':'● Play along'
  $('jam').classList.toggle('running',run)
  for(const item of bar.querySelectorAll('button'))item.disabled=run||busy
  $('leave').disabled=busy
  $('review').hidden=!take
  for(const k of ['before','after','alone','keep','passes'])$(k).disabled=busy||run

 }
 function chooseMode(next){
  mode=next
  for(const k of ['pluck','slap','bow','phrase'])active(k,mode===k)
  $('how').textContent=mode==='phrase'?phraseHelp(cueAt(cues,Math.max(0,where))):
   mode==='bow'?'Hold and move to shape the stroke. Release to let it ring.':
   model.id==='06'?'Tap the bowl at the center or near the rim for a different tone.':
   'Tap anywhere. Move left or right for contact position, up for a deeper touch.'
 }
 function phraseHelp(q){
  const how=q.source==='07'&&q.id==='11'?'the three plucks':q.id==='06'?'two strikes with a moving pickup':q.id==='16'?'the tape bow and slap':q.pattern.hits.length+' scored attacks'
  return 'Tap for '+how+'. '+(q.reverse?'Live plays forward. The original print runs backward.':'Strength changes their emphasis.')
 }
 function drawCue(q){
  if(mode==='phrase')$('how').textContent=phraseHelp(q)
  lastCue=q
  $('livePatch').textContent=q.scene+(q.name===q.scene?'':' · '+q.name)
  $('liveHz').textContent=q.hz.toFixed(2)+' Hz'+(q.reverse?' · Forward before tape reversal':'')
  for(const button of bar.querySelectorAll('button')){
   const on=Number(button.dataset.start)<=q.at&&q.at<Number(button.dataset.end)
   button.setAttribute('aria-current',String(on))
  }
  $('wingNotes').classList.toggle('chamber',!q.score)
  $('wingNotes').replaceChildren()
  for(const [i,v] of (q.score?.wings??q.c).entries()){
   const b=document.createElement('span')
   b.textContent=q.score?(q.hz*v).toFixed(1):model.controls[i].name+' '+Math.round(v*100)+'%'
   $('wingNotes').append(b)
  }
  $('wingTitle').textContent=q.score?'Eight echo pitches · Hz':'Chamber'
  if(q.id==='06')$('wingNotes').children[1].textContent='Orbit 75 → 25%'
 }
 function draw(){
  if(closed)return
  frame=requestAnimationFrame(draw)
  if(!cues)return
  if(playing)where=clamp(Math.round((context.currentTime-playing.start)*SR),0,playing.length)
  const q=cueAt(cues,Math.max(0,where))
  if(q!==lastCue)drawCue(q)
  $('liveTime').textContent=(where<0?'In '+(-where/SR).toFixed(1)+' s':time(sel.a+where))
  $('needle').style.left=(100*Math.max(0,where)/length)+'%'
  g.clearRect(0,0,800,600)
  g.save()
  model.draw(g,{c:q.c,angle:touch.angle,radius:touch.depth,rub:down&&mode==='bow'?touch.force:0,wet:1,rate:touch.speed,damp:0},performance.now()/1000,energy)
  g.restore()
  energy*=.94
  if(down){
   g.strokeStyle='#fff1ce';g.lineWidth=3;g.beginPath();g.arc(touch.x,touch.y,13+level*18,0,Math.PI*2);g.stroke()
  }
 }
 function paintMap(){
  const sections=changes(cues)
  bar.replaceChildren()
  for(const [i,q] of sections.entries()){
   const item=document.createElement('button')
   item.style.width=100*((sections[i+1]?.at??length)-q.at)/length+'%'
   item.style.borderColor=tones[i%4]
   item.dataset.start=q.at;item.dataset.end=sections[i+1]?.at??length
   item.textContent=q.name
   item.title='Try '+q.name+' · '+time(sel.a+q.at)
   item.onclick=()=>{
    if(run||busy)return
    stopReview();where=anchor=q.at;send(node,'anchor',{at:anchor})
    status('Playing freely at '+clock(sel.a+where)+'. Play along follows the score from the beginning of your selection.')
   }
   bar.append(item)
  }
  const needle=document.createElement('i');needle.id='needle';bar.append(needle)
 }
 const touch={angle:-2.5,depth:.93,force:.68,speed:.5,x:80,y:45}
 function point(e){
  const rect=pad.getBoundingClientRect()
  touch.x=clamp((e.clientX-rect.left)/rect.width,0,1)*800
  touch.y=clamp((e.clientY-rect.top)/rect.height,0,1)*600
  touch.angle=(touch.x/400-1)*Math.PI;touch.depth=1-touch.y/600
  if(model.id==='06'){
   touch.angle=Math.atan2(touch.y-300,touch.x-400)
   touch.depth=clamp(Math.hypot(touch.x-400,touch.y-300)/250,0,1)
  }
  touch.speed=.14+.8*touch.depth
 }
 function gesture(type){
  if(!node||busy||playing)return
  if(context.state!=='running')context.resume()
  touch.force=Number($('force').value)/100
  send(node,type,{...touch,mallet:model.id==='06'?3:0})
 }
 function release(){
  if(!down)return
  if(mode==='bow')gesture('release')
  down=false
 }
 pad.onpointerdown=e=>{
  if(down||busy||!node)return
  stopReview();pad.setPointerCapture(e.pointerId);down=true;point(e);gesture(mode)
 }
 pad.onpointermove=e=>{
  if(!model||busy||playing)return
  if(!down||pad.hasPointerCapture(e.pointerId)||e.buttons===0){
   point(e)
   if(down&&mode==='bow')gesture('bow')
  }
 }
 pad.onpointercancel=pad.onpointerup=pad.onlostpointercapture=release
 for(const k of ['pluck','slap','bow','phrase'])$(k).onclick=()=>{release();chooseMode(k)}
 $('damp').onclick=()=>{release();gesture('damp')}
 $('force').oninput=()=>{$('strength').textContent=$('force').value+'%';if(down&&mode==='bow')gesture('bow')}
 function key(e){
  if(e.metaKey||e.ctrlKey||e.altKey)return
  if(e.target.tagName==='SELECT'&&e.code==='Space'&&!down)return
  if(e.type==='keydown'&&['ArrowUp','ArrowDown'].includes(e.code)&&e.target.tagName!=='SELECT'){
   e.preventDefault()
   $('force').value=Number($('force').value)+(e.code==='ArrowUp'?3:-3)
   $('force').oninput()
  }
  const shortcut={KeyA:'pluck',KeyS:'slap',KeyF:'bow',KeyG:'phrase'}[e.code]
  if(shortcut&&e.type==='keydown'&&!e.repeat&&!$(shortcut).hidden)$(shortcut).click()
  if(e.code==='Space'){e.preventDefault();if(e.type==='keyup')release();else if(!e.repeat&&!down&&!busy){stopReview();down=true;gesture(mode)}}
  if(e.type==='keydown'&&!e.repeat&&e.code==='KeyD')$('damp').click()
  if(e.type==='keydown'&&!e.repeat&&e.code==='KeyR')$('jam').click()
 }
 function selectTake(t){
  take=t;stopReview()
  $('passes').replaceChildren(...takes.map((x,i)=>new Option('Take '+x.no+' · '+label(x),i,false,x===take)))
  controls()
 }
 $('passes').onchange=()=>{selectTake(takes[Number($('passes').value)]);$('passes').blur()}
 function finish(data){
  const frames=data.frames
  const hasNotes=data.events.some(e=>['pluck','slap','phrase','bow'].includes(e.type))
  if(hasNotes&&frames){
   const audio=new Float32Array(frames*2)
   let j=0
   for(const block of chunks){audio.set(block,j);j+=block.length}
   let peak=0
   for(let i=0;i<audio.length;i++)peak=Math.max(peak,Math.abs(audio[i]))
   if(peak>1e-7&&Number.isFinite(peak)){
    const t={no:++serial,frames,audio,events:data.events}
    takes.unshift(t)
    takes=takes.slice(0,capacity)
    selectTake(t)
   }
  }
  chunks=[]
  if(data.stopped||!$('laps').checked){
   busy=false;pass=0;down=false
   run=false;where=anchor;controls()
   status(take?'Compare with Original. Keep replaces the track from the selection start through the end of this take.':'No gesture captured. Play along and touch the instrument.')
  }
 }
 function receive({data}){
  if(data.ready){busy=false;controls();status('Play freely. Try a tuning above, or choose Play along to record with the other tracks.')}
  else if(data.chunk)chunks.push(data.chunk.subarray(0,data.n))
  else if(data.finished)finish(data)
  else if(data.time!==undefined){
   level=Math.min(1,data.level*4);energy=Math.max(energy,level)
   if(run){
    where=data.time
    if(data.pass!==pass||where<0){
     pass=where<0?-1:data.pass
     status(where<0?'Listen for the entrance…':('Playing · Pass '+pass+' · '+takes.length+' of '+capacity+' recent takes'))
    }
   }
  }
 }
 function dispose(){
  if(node){node.port.onmessage=null;send(node,'close');node.disconnect();node=null}
 }
 function mount(){
  dispose();stopReview()
  busy=true;where=anchor=0;lastCue=null;bed=old=null;chunks=[];serial=0;takes=[];take=null
  cues=chosen.cues;model=models[cues[0].id]
  $('pluck').textContent=model.id==='06'?'Strike':'Pluck'
  $('slap').hidden=model.id==='06'
  $('bow').textContent=model.id==='06'?'Rub':'Bow'

  $('keys').textContent=(model.id==='06'?'A strike · F rub':'A pluck · S slap · F bow')+' · G original · D damp · Space plays · ↑ ↓ strength · R records'
  chooseMode('pluck');paintMap()
  node=new AudioWorkletNode(context,'montage-stage',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2]})
  node.port.onmessage=receive
  node.onprocessorerror=()=>{run=busy=false;controls();status('Instrument interrupted. Close and reopen Take over.',true)}
  send(node,'setup',{cues,length,gain:gain()});node.connect(context.destination)
  controls()
 }
 async function fetchAudio(rows,start,size){
  const res=await post('./backing',{project:{...pr,rows},start,size})
  const data=new Float32Array(await res.arrayBuffer())
  if(data.length!==2*size)throw Error('Incomplete backing audio.')
  return data
 }
 async function loadBed(){
  const pre=$('lead').checked?Math.min(sel.a,SR*3,480*SR-length):0
  if(pre===lead&&bed)return
  status('Preparing the other players…')
  const rows=pr.rows.map((r,i)=>({...r,solo:false,mute:r.mute||i===chosen.i}))
  const data=await fetchAudio(rows,sel.a-pre,length+pre)
  if(pre){
   const entry=await fetchAudio([{...chosen.row,solo:false}],sel.a-pre,pre)
   for(let i=0;i<entry.length;i++)data[i]+=entry[i]
  }
  bed=data;lead=pre
 }
 function stop(){
  release();busy=true;send(node,'stop');controls()
 }
 $('jam').onclick=async()=>{
  if(run){stop();return}
  release();stopReview();send(node,'anchor',{at:anchor});busy=true;controls()
  try{
   await context.resume();await loadBed()
   if(closed)return
   const backing=bed.slice()
   node.port.postMessage({type:'bed',bed:backing,lead,loop:$('laps').checked},[backing.buffer])
   chunks=[];pass=-1;run=true;send(node,'start')
  }catch(e){status(e.message,true)}
  finally{busy=false;controls()}
 }
 async function source(){
  if(!old)old=await fetchAudio([{...chosen.row,solo:false,mute:false,gain:0}],sel.a,length)
  return old
 }
 async function joined(t){
  if(t.joined)return t.joined
  const raw=await source()
  const x=t.audio.slice()
  const width=Math.min(Math.floor(t.frames/2),Math.round(.012*SR))
  for(let i=0;i<width;i++){
   const w=.5-.5*Math.cos(Math.PI*i/width)
   for(const idx of [i,t.frames-1-i]){
    for(const k of [2*idx,2*idx+1])x[k]=raw[k]*(1-w)+x[k]*w
   }
  }
  t.joined=x
  return x
 }
 async function review(kind){
  const same=playing?.kind===kind
  stopReview()
  if(same)return
  release();send(node,'anchor',{at:anchor});busy=true;controls()
  try{
   await context.resume()
   const frames=kind==='before'?(take?.frames??length):take.frames
   const data=kind==='before'?await source():await joined(take)
   if(kind!=='alone')await loadBed()
   const b=context.createBuffer(2,frames,SR)
   for(let j=0;j<2;j++){
    const c=b.getChannelData(j)
    for(let i=0;i<frames;i++)c[i]=data[i*2+j]*gain()+(kind==='alone'?0:bed[2*(lead+i)+j])
   }
   const src=context.createBufferSource()
   src.buffer=b;src.connect(context.destination)
   playing={kind,src,start:context.currentTime,length:frames}
   src.onended=()=>{if(playing?.src===src){playing=null;active(kind,false);where=anchor;status('Ready to play.')}}
   active(kind,true);src.start()
   status(kind==='before'?'Original in the mix':kind==='alone'?'Your instrument alone':'Your take in the mix')
  }catch(e){status(e.message,true)}
  finally{busy=false;controls()}
 }
 for(const k of ['before','after','alone'])$(k).onclick=()=>review(k)
 $('keep').onclick=async()=>{
  stopReview();busy=true;controls();status('Saving the performance and your gestures…')
  try{
   const rendered=await joined(take)
   const meta={piece:cues[0].source,instrument:model.id,rate:SR,frames:take.frames,at:sel.a,
    cues,events:take.events,title:pr.title,pass:take.no}
   const header=new TextEncoder().encode(JSON.stringify(meta)),n=new Uint8Array(4)
   new DataView(n.buffer).setUint32(0,header.length,true)
   const res=await fetch('./take',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:new Blob([n,header,rendered])})
   const out=await res.json()
   if(!res.ok)throw Error(out.error)
   const peaks=[]
   for(let i=0;i<rendered.length;i+=4800){
    let m=0
    for(let j=i;j<Math.min(rendered.length,i+4800);j++)m=Math.max(m,Math.abs(rendered[j]))
    peaks.push(m)
   }
   const max=peaks.reduce((v,x)=>Math.max(v,x),.000001)
   const wave=peaks.map(x=>Math.round(255*Math.sqrt(x/max)).toString(16).padStart(2,'0')).join('')
   if(!keep(chosen.i,out.key,take.frames,wave))throw Error('Could not insert into this arrangement. Try a shorter range.')
   close()
  }catch(e){status('Could not keep this take. '+e.message,true)}
  finally{busy=false;controls()}
 }
 function protect(e){
  if(run||takes.length){e.preventDefault();e.returnValue=true}
 }
 function close(){
  window.removeEventListener('beforeunload',protect)
  closed=true;stopReview();dispose();cancelAnimationFrame(frame)
  window.removeEventListener('keydown',key);window.removeEventListener('keyup',key);window.removeEventListener('blur',release)
  d.close()
 }
 function leave(){
  if(busy)return
  if(run){stop();return}
  if(!takes.length||confirm('Discard the takes in this window and return to the arrangement?'))close()
 }
 $('leave').onclick=leave
 d.oncancel=e=>{e.preventDefault();leave()}
 $('performer').replaceChildren(...choices.map((o,i)=>new Option(o.row.name,i)))
 $('performer').onchange=e=>{
  if(takes.length&&!confirm('Discard these takes and change instrument?')){e.target.value=choices.indexOf(chosen);return}
  chosen=choices[Number(e.target.value)];e.target.blur();mount()
 }
 $('liveRange').textContent=pr.title+'   ·   '+time(sel.a)+' – '+time(sel.b)
 $('lead').disabled=sel.a===0
 $('lead').checked=sel.a>0&&length<sampleLimit
 $('laps').checked=true
 $('force').value=68;$('force').oninput()
 d.showModal();busy=true;controls();status('Opening the instrument…')
 try{
  context??=new AudioContext({sampleRate:SR,latencyHint:'interactive'})
  await context.resume()
  moduleReady??=context.audioWorklet.addModule('./worklet.mjs')
  await moduleReady
  mount()
  window.addEventListener('beforeunload',protect)
  window.addEventListener('keydown',key);window.addEventListener('keyup',key);window.addEventListener('blur',release)
  draw()
 }catch(e){
  moduleReady=null;busy=false;controls()
  status('Could not start the live instrument. '+e.message,true)
 }
}

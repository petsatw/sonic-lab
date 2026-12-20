import {behavior,behaviors,ensemble,example,phrase,resolve,sketch,snap,times,tint,weave} from './behaviors.mjs'
import {key,prepare} from './players.mjs'
import {panel} from './ensemble.mjs'
import {load,SR,names,labels,clamp,particles,synth,room,stereo,render} from './engine.mjs'
import {initial,passage,revision} from './passage.mjs'
import {slice,fadeAt} from '/montage/edit.mjs'

const frame=s=>Math.round(SR*s)
const clock=s=>{
 const n=Math.round(s*100)
 return (n<0?'−':'')+Math.floor(Math.abs(n)/6000)+':'+(Math.abs(n)%6000/100).toFixed(2).padStart(5,'0')
}
const fmt=n=>Number(n.toFixed(3))
const clone=structuredClone
const uid=()=>crypto.randomUUID()
const rad=Math.PI*2
const family=g=>g.kind==='call'?'Call':g.kind==='hand'?'Hand':behaviors[behavior(g)][0]
const color=g=>tint(ensemble(g)[0],0)
let resources
async function assets(){
 const res=await fetch(new URL('room.html',import.meta.url))
 if(!res.ok)throw Error('Flock editor unavailable.')
 return [await load(),await res.text()]
}
export async function openFlock(host){
 if(document.getElementById('flockRoom'))return
 const {project,row,sel,pos,post}=host,track=project.rows[row]??{clips:[],gain:0}
 const range=passage(track,sel,pos),{clip,frames,a,src}=range
 const dialog=document.createElement('dialog')
 dialog.id='flockRoom';dialog.setAttribute('aria-label','Musical behavior editor')
 dialog.style.cssText='width:100vw;height:100dvh;max-width:none;max-height:none;padding:0;border:0;margin:0;border-radius:0;background:#101722;color:#e9eef2;overflow:auto'
 const root=dialog.appendChild(document.createElement('div')).attachShadow({mode:'open'})
 const $=id=>root.getElementById(id)
 const shell=document.createElement('div')
 shell.className='shell';shell.textContent='Opening the paths…'
 const link=document.createElement('link')
 link.rel='stylesheet';link.href=new URL('style.css',import.meta.url)
 root.append(link,shell);document.body.append(dialog);dialog.showModal()
 let bank,html,score
 try{
  const prev=clip?.take?await (await post('./melody-source',{key:clip.take})).json():null
  ;[bank,html]=await (resources??=assets())
  bank={...bank,cores:{...bank.cores}}
  score=initial(bank,prev,clip,src)
 }catch(err){resources=null;dialog.remove();throw err}
 if(!dialog.open){dialog.remove();return}
 shell.innerHTML=html
 const {origin,original,groups:base}=score
 let groups=clone(base),start=range.start,length=range.length,head=0,selected
 if(host.seed){
  const {kind,notes,players,blank}=host.seed
  if(!blank){
   const g=example(kind,length/SR)
   if(notes?.length)Object.assign(g,phrase(notes,bank.tonic))
   if(players?.length)g.players=clone(players)
   groups.push(g)
  }
 }
 let busy=false,history=[],future=[],drag,loop=false,guided=true,armed=false
 let ac,output,liveBus,run,serial=0,pad,raf,glints=[],listenCache={},version=0
 let drawing=false,stroke,conduct=true,audition,loading=false
 const map=$('map'),plot=$('plot'),field=$('pad')
 const from=()=>origin+start,lo=()=>from()/SR,hi=()=>lo()+length/SR
 const current=()=>groups.find(g=>g.id===selected)
 const changed=()=>JSON.stringify(base)!==JSON.stringify(groups)
 const visible=()=>groups.filter(g=>g.at<hi()&&g.at+g.d+.6>lo()).sort((x,y)=>x.at-y.at)
 const tell=(s,bad=false)=>{$('status').textContent=s;$('status').className=bad?'bad':''}
 const guard=fn=>async(...args)=>{try{await fn(...args)}catch(err){stop();tell(err.message,true)}}
 const stamp=t=>clock((a-origin)/SR+t)
 const snapshot=()=>({groups:clone(groups),selected})
 const title=g=>{
  const list=ensemble(g),p=list[0]
  return family(g)+' · '+(p.patch?host.models[p.patch.id].name:labels[p.source])+(list.length>1?' + '+(list.length-1):'')
 }
 const arrange=panel({host,root,current,visible,title,edit,preview:guard(preview),stamp,tell})
 const prepareAll=async list=>{
  const missing=list.some(g=>ensemble(g).some(p=>p.patch&&!bank.cores[key(p)]))
  if(missing)tell('Playing the configured instruments to prepare their stereo fragments…')
  await prepare(bank,list,host.perform)
 }
 let warm=0
 function warmPad(){
  const g=current(),id=++warm
  const keep=new Set([...groups,...base].flatMap(x=>ensemble(x).map(key)))
  for(const id of Object.keys(bank.cores))if(id.startsWith('lab:')&&!keep.has(id))delete bank.cores[id]
  const needs=g&&conduct&&ensemble(g).some(p=>p.patch&&!bank.cores[key(p)])
  if(!needs){field.removeAttribute('aria-busy');return}
  field.setAttribute('aria-busy','true')
  prepare(bank,[g],host.perform).then(()=>{
   if(warm===id&&dialog.open){field.removeAttribute('aria-busy');drawPad()}
  }).catch(e=>{if(warm===id&&dialog.open){field.removeAttribute('aria-busy');tell(e.message,true)}})
 }
 function stopSource(){
  if(audition){audition.stop();audition=null}
 }
 async function preview(p){
  stop();audio()
  const token=serial
  await prepareAll([{players:[p]}])
  if(token!==serial||!dialog.open)return
  const core=bank.cores[key(p)]
  audition=ac.createBufferSource()
  audition.buffer=stereo(ac,[core.wave,core.right??core.wave])
  audition.playbackRate.value=2**((p.cents??0)/1200)
  const gain=ac.createGain();gain.gain.value=.08*(p.gain??1)
  audition.connect(gain);gain.connect(output);audition.start()
  tell('Hearing '+(p.patch?host.models[p.patch.id].name+' · '+p.patch.scene:labels[p.source])+' alone, with the player tuning.')
 }
 function drawMode(on){
  drawing=on
  $('select').setAttribute('aria-pressed',!on);$('draw').setAttribute('aria-pressed',on)
  plot.classList.toggle('draw',on);plot.style.cursor=on?'crosshair':'default'
  tell(on?'Draw left to right. Height sets pitch. The new path inherits the selected players.':'Drag points to tune or move a whole path. Click empty space to set the playhead.')
 }
 $('draw').onclick=()=>drawMode(true)
 $('select').onclick=()=>drawMode(false)
 function tab(details){
  $('ensemble').hidden=details;$('inspector').hidden=!details
  $('simple').setAttribute('aria-pressed',!details);$('advanced').setAttribute('aria-pressed',details)
 }
 $('simple').onclick=()=>tab(false);$('advanced').onclick=()=>tab(true)
 $('conduct').onclick=()=>{
  conduct=!conduct;warmPad();$('conduct').setAttribute('aria-pressed',conduct)
  $('voice').hidden=conduct&&!!current()
  tell(conduct?'Hold the pad to play the selected ensemble.':'Choose one of the five original voices for the pad.')
 }
 $('clearPaths').onclick=()=>edit(()=>{
  const ids=new Set(visible().map(g=>g.id))
  groups=groups.filter(g=>!ids.has(g.id))
  for(const g of groups)if(ids.has(g.link))delete g.link
  selected=null;head=0;drawMode(true)
 })
 function remember(){
  history.push(snapshot());if(history.length>45)history.shift()
  future=[]
 }
 function rewind(src,dest){
  if(!src.length||busy||pad)return
  stop();dest.push(snapshot())
  ;({groups,selected}=src.pop())
  refresh()
 }
 function refresh(){
  version++;listenCache.after=null
  dialog.toggleAttribute('data-unsaved',changed())
  $('undo').disabled=!history.length;$('redo').disabled=!future.length
  $('keep').disabled=!changed()||busy
  $('keep').textContent=clip?'Replace passage':'Keep passage'
  $('layer').disabled=busy||!groups.length;$('layer').hidden=!clip
  $('earlier').disabled=start===0;$('later').disabled=start+length>=frames
  $('start').value=fmt((a+start)/SR);$('duration').value=fmt(length/SR)
  $('start').min=a/SR;$('start').max=(a+frames-length)/SR
  $('duration').min=.025;$('duration').max=Math.min(120,frames/SR)
  const list=visible()
  $('count').textContent=list.length+' in view · '+groups.length+' total'
  if(!list.some(g=>g.id===selected))selected=list.find(g=>g.at+g.d>lo())?.id??list[0]?.id
  $('groups').replaceChildren(...list.map(g=>new Option(stamp(g.at)+'  '+title(g)+(g.mute?' · muted':''),g.id)))
  $('groups').disabled=!selected
  if(selected)$('groups').value=selected
  for(const id of ['copy','remove','mute'])$(id).disabled=!selected
  $('mute').textContent=current()?.mute?'Unmute':'Mute'
  $('listen').querySelector('[value=solo]').disabled=!selected
  if(!selected&&$('listen').value==='solo')$('listen').value='all'
  $('listen').querySelector('[value=ref]').disabled=!clip
  $('heading').textContent=behaviors[behavior(current()??{behavior:host.seed?.kind})][0]
  $('listen').options[0].textContent='All paths'
  $('voice').hidden=conduct&&!!current()
  $('clearPaths').disabled=!list.length
  arrange();inspect();warmPad();draw()
 }
 function focus(g){
  selected=g?.id
  if(g)$('voice').value=g.source
  refresh()
 }
 function view(offset,size=length){
  if(busy||pad)return
  if(changed()){tell('Keep or undo your changes before moving the passage window.',true);refresh();return}
  stop();length=clamp(size,Math.min(frames,1200),Math.min(frames,120*SR))
  start=clamp(offset,0,frames-length);head=0;listenCache={};history=[];future=[]
  selected=undefined;refresh()
  tell('Editing '+stamp(lo())+' – '+stamp(hi())+'. Drag a pitch point or play by hand.')
 }
 function edit(fn){
  if(pad||busy)return
  const resume=!!run||loading
  stop();remember();fn();refresh()
  if($('listen').value==='ref')$('listen').value='all'
  if(resume)guard(play)()
  else tell(clip?'Play to hear the edit. Choose Original to compare.':'Play to hear the edit. Keep passage adds a new layer.')
 }
 function make(kind){
  const where=lo()+head/SR
  const d=Math.min(kind==='call'?1:7,hi()-where)
  const g={id:uid(),kind,at:where,d:Math.max(.025,d),ratios:[1,1.5,2,2**(110/1200),1],
   source:$('voice').value,seed:crypto.getRandomValues(new Uint32Array(1))[0],side:-1,power:.035,
   rate:18,size:.255,bend:1,focus:.22}
  const previous=current()
  if(kind==='flight'){
   g.behavior=behavior(previous??{behavior:host.seed?.kind})
   g.amount=previous?.amount??.54
  }
  if(previous&&conduct){
   g.source=previous.source;g.players=clone(ensemble(previous))
  }else if(!previous&&host.seed?.players?.length)g.players=clone(host.seed.players)
  return g
 }
 function inspect(){
  const panel=$('inspector'),g=current()
  panel.replaceChildren()
  if(!g){panel.innerHTML='<p>Start a flight at the playhead, add a short call, or press Record and trace a path on the surface below.</p>';return}
  const hand=g.kind==='hand'
  const block=(tag,text,parent=panel)=>{
   const el=document.createElement(tag);el.textContent=text;parent.append(el);return el
  }
  if(!g.players){
   const source=block('select','')
   source.setAttribute('aria-label','Flight source')
   source.replaceChildren(...names.map(k=>new Option(labels[k],k)))
   source.value=g.source
   source.onchange=()=>edit(()=>{g.source=source.value;$('voice').value=g.source})
  }
  function control(label,key,min,max,step,unit,factor=1,def=0){
   const line=block('label','');line.className='row'
   block('span',label,line)
   const slider=block('input','',line),n=block('input','',line)
   block('i',unit,line)
   slider.type='range';n.type='number'
   const amount=key==='at'?g.at+(a-origin)/SR:(g[key]??def)*factor
   for(const input of [slider,n]){
    input.min=Math.min(min,amount);input.max=Math.max(max,amount);input.step=input===slider?step:'any'
    input.value=fmt(amount)
    input.setAttribute('aria-label',label+(input===n?' value':''))
   }
   slider.oninput=()=>n.value=slider.value
   slider.onchange=n.onchange=()=>{
    if(!Number.isFinite(n.valueAsNumber)){n.value=fmt(amount);return}
    const next=clamp(n.valueAsNumber,+n.min,+n.max)
    edit(()=>{g[key]=key==='at'?next-(a-origin)/SR:next/factor})
   }
  }
  control('Start','at',(a+start)/SR,(a+start+length-1)/SR,.01,'s')
  if(!hand)control('Duration','d',.025,Math.min(120,length/SR),.01,'s')
  control('Pitch','cents',-2400,2400,1,'¢')
  control('Strength','power',0,120,1,'% ',1000)
  control('Direction','side',-1,1,.01,'↔')
  if(g.kind!=='call'){
   if(!hand)control('Density','rate',2,45,1,'/s')
   control('Grain','size',40,800,5,'ms',1000)
   control('Scatter','focus',0,90,1,'%',100)
   if(!hand)control('Momentum','bend',.35,2.5,.01,'×')
   control('Reverse','reverse',0,100,1,'%',100,.46)
  }
  if(!hand){
   block('h3','Pitch path · Hz')
   const path=block('div','');path.className='pitch'
   g.ratios.forEach((ratio,i)=>{
    const n=block('input','',path);n.type='number';n.min=35;n.max=2600;n.step='any'
    n.value=fmt(ratio*bank.tonic*2**((g.cents??0)/1200))
    n.setAttribute('aria-label','Pitch '+(i+1)+' in Hz')
    n.onchange=()=>{if(n.validity.valid&&n.value)edit(()=>{g.ratios[i]=n.valueAsNumber/bank.tonic/2**((g.cents??0)/1200)});else inspect()}
   })
   const more=block('button','＋ Pitch',path),less=block('button','− Pitch',path)
   more.disabled=g.ratios.length>=256;less.disabled=g.ratios.length<=2
   more.onclick=()=>edit(()=>{if(g.times)g.times.splice(-1,0,(1+g.times.at(-2))/2);g.ratios.push(g.ratios.at(-1))})
   less.onclick=()=>edit(()=>{g.ratios.pop();if(g.times)g.times.splice(-2,1)})
  }
  const reset=block('button','Reset this '+(hand?'gesture':g.kind))
  reset.disabled=!base.some(x=>x.id===g.id)
  reset.onclick=()=>edit(()=>{weave(groups,g);const prior=clone(base.find(x=>x.id===g.id));groups[groups.indexOf(g)]=prior;if(prior.link)weave(groups,prior,groups.find(x=>x.id===prior.link))})
 }
 function canvas(c){
  const w=c.clientWidth,h=c.clientHeight,k=Math.min(devicePixelRatio,2)
  if(!w||!h)return
  if(c.width!==Math.round(w*k)||c.height!==Math.round(h*k)){c.width=w*k;c.height=h*k}
  const ctx=c.getContext('2d');ctx.setTransform(k,0,0,k,0,0)
  ctx.fillStyle='#0d151f';ctx.fillRect(0,0,w,h)
  ctx.font='10px ui-monospace,monospace'
  return {ctx,w,h}
 }
 function line(c,x,y,x2,y2,color,width=1){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke()
 }
 function circle(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,rad);c.fill()
 }
 function overview(){
  if(!map.clientHeight||!map.clientWidth)return
  const {ctx:c,w,h}=canvas(map)
  for(const g of groups){
   const x=(g.at*SR-origin)/frames*w,dx=g.d*SR/frames*w
   const y=5+names.indexOf(g.source)*(h-10)/5
   c.fillStyle=color(g);c.globalAlpha=g.mute?.12:.76
   c.fillRect(x,y,Math.max(2,dx),Math.max(2,(h-13)/5))
  }
  c.globalAlpha=1;c.fillStyle='#ffdd9824';c.strokeStyle='#efcc91'
  c.fillRect(start/frames*w,0,length/frames*w,h)
  c.strokeRect(start/frames*w,.5,length/frames*w,h-1)
  line(c,(start+head)/frames*w,0,(start+head)/frames*w,h,'#fff')
 }
 let picture,anchors=[]
 function draw(){
  if(!dialog.open||!plot.clientWidth||!plot.clientHeight)return
  overview()
  const {ctx:c,w,h}=canvas(plot),x=t=>48+(t-lo())*SR/length*(w-56)
  const y=r=>clamp(20+(Math.log2(6/r)/4)*(h-32),20,h-10)
  const tStep=[.01,.05,.1,.2,.5,1,2,5,10,20,30,60].find(z=>z*SR/length*(w-56)>59)??120
  for(let s=0;s<length/SR;s+=tStep){
   const k=x(lo()+s);line(c,k,18,k,h,'#202d39');c.fillStyle='#8294a4';c.fillText(stamp(lo()+s),k+2,12)
  }
  for(const r of [.5,.75,1,1.5,2,3,4]){
   const k=y(r);line(c,46,k,w,k,r===1?'#4a756c':'#253340')
   c.fillStyle=r===1?'#a8e8d5':'#8ca0ae';c.fillText(Math.round(r*bank.tonic)+' Hz',3,k+3)
  }
  anchors=[]
  c.save();c.beginPath();c.rect(46,17,w-46,h-17);c.clip()
  const compiled=new Map(resolve(groups).map(g=>[g.id,g]))
  const list=visible().sort((a,b)=>(a.id===selected)-(b.id===selected))
  for(const g of list){
   const active=g.id===selected,col=color(g)
   const part=compiled.get(g.id),seq=particles(part,bank)
   if(active){
    c.fillStyle=col
    c.fillText(title(g),clamp(x(g.at),49,Math.max(49,w-151)),h-6)
   }
   if(part.meeting){const px=x(part.meeting.center);line(c,px,18,px,h,'#9bdebd70');c.fillStyle='#a7dec7';c.fillText('meet',px+3,30)}
   c.globalAlpha=g.mute?.08:active?.77:.37
   for(const p of seq)if(p.at>=lo()&&p.at<=hi()){
    const px=x(p.at),py=y(p.hz/bank.tonic)
    circle(c,px,py,g.kind==='call'?3:active?2:1.4,p.color)
    anchors.push({px,py,g,color:p.color})
   }
   const tList=g.kind==='hand'?[]:times(g)
   const knots=g.kind==='hand'?g.trace.map(([dt,r])=>[g.at+dt,r]):g.ratios.map((r,i)=>[g.at+g.d*tList[i],r])
   c.globalAlpha=g.mute?.22:active?1:.56
   let last
   knots.forEach(([t,r],i)=>{
    const px=x(t),py=y(r*2**((g.cents??0)/1200))
    if(last){
     line(c,...last,px,py,col,active?2:1)
     const steps=Math.min(w,Math.ceil(Math.abs(px-last[0])/6))
     for(let j=1;j<steps;j++)anchors.push({px:last[0]+(px-last[0])*j/steps,py:last[1]+(py-last[1])*j/steps,g,guide:true})
    }
    last=[px,py]
    if(px>=47&&px<=w&&g.kind!=='hand'){
     circle(c,px,py,active?5:3,col)
     if(active)circle(c,px,py,2,'#132032')
    }
    anchors.push({px,py,g,i:g.kind==='hand'?undefined:i})
   })
   c.globalAlpha=1
  }
  if(!list.length){c.fillStyle='#bbcad6';c.fillText('Draw a path or play below.',70,h/2-12)}
  c.restore()
  picture={img:c.getImageData(0,0,plot.width,plot.height),w,h}
  cursor();drawPad()
 }
 function cursor(){
  if(!picture||!dialog.open)return
  const {img,w,h}=picture,c=plot.getContext('2d')
  c.putImageData(img,0,0)
  const px=48+head/length*(w-56)
  line(c,px,16,px,h,'#ffe3a4',1.3)
  if(run){
   for(const dot of anchors){
    if(dot.guide||dot.i!=null||dot.px<px-18||dot.px>px+1||dot.g.mute)continue
    if($('listen').value==='solo'&&dot.g.id!==selected)continue
    c.globalAlpha=clamp(1-(px-dot.px)/18,0,1)
    circle(c,dot.px,dot.py,3.5,dot.color??color(dot.g))
   }
   c.globalAlpha=1
  }
  $('clock').textContent=clock((a+start+head)/SR)
 }
 function drawPad(){
  if(!dialog.open||!field.clientWidth)return
  const {ctx:c,w,h}=canvas(field)
  for(const r of [.5,1,2,4]){
   const y=(2-Math.log2(r))/3*h
   line(c,0,y,w,y,'#273947')
   c.fillStyle='#7e9aac';c.fillText(Math.round(bank.tonic*r)+' Hz',6,clamp(y-3,11,h-5))
  }
  const t=performance.now()/1000
  glints=glints.filter(v=>t-v.t<1.4)
  for(const p of glints){
   const age=t-p.t
   c.globalAlpha=(1-age/1.4)**2
   circle(c,p.x*w+age*p.dx,p.y*h+age*p.dy,2+p.size*age,p.col)
  }
  c.globalAlpha=1
  if(pad){
   const x=pad.x*w,y=pad.y*h
   circle(c,x,y,5,'#f5cf91')
   c.fillStyle='#fff';c.fillText(fmt(pad.pitch*bank.tonic)+' Hz',clamp(x+9,7,w-76),clamp(y-8,14,h-4))
  }else if(!glints.length){
   c.font='13px system-ui';c.fillStyle='#bcced9';c.textAlign='center'
   c.fillText(field.hasAttribute('aria-busy')?'Preparing players…':armed?'Hold and move to record a flight':'Hold and move · Up for pitch, across for stereo',w/2,h/2)
   c.textAlign='left'
  }
 }
 function audio(){
  if(!ac){
   ac=new AudioContext({sampleRate:SR,latencyHint:'interactive'})
   output=ac.createGain();output.connect(ac.destination)
   liveBus=room(ac,bank,output)
  }
  if(ac.state==='suspended')ac.resume()
 }
 function stop(){
  serial++;loading=false;stopSource()
  if(run){run.source.onended=null;run.source.stop();run=null}
  $('play').textContent='▶ Play'
 }
 const edge=()=>({left:start>0||!!clip&&a>clip.at,right:start+length<frames||!!clip&&a+frames<clip.at+clip.len})
 async function reference(){
  const cache=listenCache
  if(!cache.before){
   if(!clip)cache.before=new Float32Array(length*2)
   else{
    const raw={...clip,gain:0,head:0,tail:0}
    const pr={...project,rows:[{...track,gain:0,mute:false,solo:false,clips:[raw]}]}
    cache.before=new Float32Array(await (await post('./backing',{project:pr,start:a+start,size:length})).arrayBuffer())
   }
  }
  return cache.before
 }
 async function revised(){
  if(listenCache.after)return listenCache.after
  const key=version,before=await reference()
  if(key!==version)return null
  await prepareAll([...base,...groups])
  if(key!==version)return null
  const x=await revision(bank,base,groups,before,from(),length,original,edge())
  if(key===version)listenCache.after=x
  return x
 }
 function envelope(){
  if(!clip)return
  const [{gain,head,tail,offset,span}]=slice(clip,a+start,a+start+length)
  return {gain,head,tail,offset,span}
 }
 async function play(){
  if(busy||pad)return
  if(run||loading){stop();return}
  stop();audio();loading=true
  const id=serial,kind=$('listen').value
  $('play').textContent='Loading…'
  const solo=kind==='solo'?resolve(groups).find(g=>g.id===selected):null
  if(solo)await prepareAll([solo,...(solo.meeting?[solo.meeting.other]:[])])
  if(id!==serial)return
  const x=solo?await render(bank,[{...solo,mute:false}],from(),length,original)
   :kind==='ref'?await reference():await revised()
  if(id!==serial||!dialog.open||!x)return
  const cache=listenCache
  const band=kind==='mix'?(cache.band??=await host.backing(a+start,length)):null
  if(id!==serial||!dialog.open)return
  loading=false
  const e=envelope(),gain=10**((track.gain+(e?.gain??0))/20)
  const source=ac.createBufferSource()
  source.buffer=ac.createBuffer(2,length,SR)
  for(let ch=0;ch<2;ch++){
   const data=source.buffer.getChannelData(ch)
   for(let i=0;i<length;i++)data[i]=clamp(x[i*2+ch]*gain*(e?fadeAt(e,i):1)+(band?.[2*i+ch]??0),-1,1)
  }
  if(head>=length-1)head=0
  if(kind==='solo'&&current()){
   const g=current()
   if(head<frame(g.at-lo()-.4)||head>frame(g.at+g.d+.7-lo()))head=clamp(frame(g.at-lo()-.15),0,length-1)
  }
  source.connect(output);source.loop=loop
  if(solo){
   source.loopStart=clamp(solo.at-lo()-.15,0,(length-1)/SR)
   source.loopEnd=clamp(solo.at+solo.d-lo()+.7,source.loopStart+1/SR,length/SR)
  }
  const at=ac.currentTime+.025
  run={source,at,head}
  source.onended=()=>{if(run?.source===source){stop();head=0;cursor()}}
  source.start(at,head/SR)
  $('play').textContent='Ⅱ Pause'
  tell(kind==='ref'?'Original take as opened.':kind==='solo'?'Hearing only '+title(current())+'.':kind==='mix'?'Hearing the paths with the arrangement.':'Hearing all unmuted paths.')
  animate()
 }
 function animate(){
  if(raf)return
  const step=()=>{
   raf=null
   if(!dialog.open)return
   if(run){
    head=run.head+frame(Math.max(0,ac.currentTime-run.at))
    const start=frame(run.source.loopStart),end=frame(run.source.loopEnd)||length
    if(loop&&head>=end)head=start+(head-start)%Math.max(1,end-start)
    else head=Math.min(head,length-1)
    cursor()
   }
   if(pad||glints.length)drawPad()
   if(run||pad||glints.length)raf=requestAnimationFrame(step)
  }
  raf=requestAnimationFrame(step)
 }
 function point(e,canvas){
  const r=canvas.getBoundingClientRect()
  return [clamp((e.clientX-r.x)/r.width,0,1),clamp((e.clientY-r.y)/r.height,0,1)]
 }
 function aim(e){
  const [x,y]=point(e,field),raw=2**(2-3*y)
  const pitch=guided?snap(raw):raw
  Object.assign(pad,{x,y,pitch})
 }
 function grain(){
  if(!pad)return
  const {g,pitch,x,y}=pad
  const dt=ac.currentTime-pad.at
  if(pad.record&&dt+g.at>=hi()){finishPad();return}
  g.trace.push([dt,pitch,2*x-1]);g.d=Math.max(dt,.01)
  const index=g.trace.length-1
  const access=particles(g,bank,index)[0]
  if(!access)return
  if(!bank.cores[access.id]){
   const capture=pad
   capture.ready.then(()=>{
    if(!dialog.open||!bank.cores[access.id])return
    const p=particles(g,bank,index)[0]
    capture.delay??=ac.currentTime
    soundGrain(p,capture.delay+dt)
   }).catch(()=>{})
  }else soundGrain(access,ac.currentTime)
  for(let i=0;i<8;i++)glints.push({x,y,dx:(Math.random()-.5)*130,dy:(Math.random()-.5)*55,t:performance.now()/1000,size:Math.random()*2,col:access.color})
  if(pad.record){head=clamp(frame(g.at+dt-lo()),0,length);cursor()}
 }
 function soundGrain(p,at){
  if(!p)return
  const count=Math.max(1,Math.round(p.d*SR)),l=new Float32Array(count),r=new Float32Array(count)
  const core=bank.cores[p.id]
  synth(core.wave,p,l,r,0,core.right)
  const source=ac.createBufferSource()
  source.buffer=stereo(ac,[l,r]);source.connect(liveBus);source.start(at)
 }
 function finishPad(){
  if(!pad)return
  const {g,record,timer}=pad
  pad=null;clearInterval(timer)
  if(record&&g.trace.length){
   stop();remember();groups.push(g);head=frame(g.at-lo());selected=g.id
   armed=false;$('arm').setAttribute('aria-pressed','false')
   if(['solo','ref'].includes($('listen').value))$('listen').value='all'
   refresh();tell('Recorded '+g.trace.length+' fragments. Play to review, then keep your passage.')
  }
  drawPad()
 }
 field.onpointerdown=guard(async e=>{
  if(pad||!e.isPrimary||e.button!==0||busy)return
  field.setPointerCapture(e.pointerId);audio()
  if(head>=length-100)head=0
  const g=make('hand')
  g.side=1;g.trace=[];g.d=.01
  const model=current()
  if(model?.kind==='flight'||model?.kind==='hand'){
   for(const k of ['rate','power','size','focus','reverse'])g[k]=model[k]
  }
  if(!ensemble(g).some(p=>!p.mute&&p.weight>0&&p.gain!==0))return tell('Turn on a player before performing.',true)
  const ready=prepare(bank,[g],host.perform)
  ready.catch(err=>{if(dialog.open)tell(err.message,true)})
  if(!armed)g.at=lo()
  else g.at=lo()+head/SR
  pad={g,at:ac.currentTime,record:armed,ready}
  aim(e);pad.timer=setInterval(grain,1000/g.rate);grain();animate()
 })
 field.onpointermove=e=>{if(pad&&field.hasPointerCapture(e.pointerId))aim(e)}
 field.onpointerup=field.onpointercancel=field.onlostpointercapture=finishPad
 function nearest(e){
  const p=point(e,plot),x=p[0]*plot.clientWidth,y=p[1]*plot.clientHeight
  let result=null,dist=13
  for(const a of anchors){
   const d=Math.hypot(a.px-x,a.py-y)-(a.i!=null?4:0)-(a.g.id===selected?2:0)
   if(d<dist){dist=d;result=a}
  }
  return {x,y,result}
 }
 plot.onpointerdown=e=>{
  if(busy||pad||e.button!==0||!e.isPrimary)return
  if(drawing&&nearest(e).y>=18){
   stroke={points:[],resume:!!run};stop();plot.setPointerCapture(e.pointerId);trace(e);return
  }
  const resume=!!run
  stop()
  const {x,y,result}=nearest(e)
  if(!result||y<18){
   head=clamp(Math.round((x-48)/(plot.clientWidth-56)*length),0,length-1);cursor()
   tell('Playhead at '+stamp(lo()+head/SR)+'.');if(resume)guard(play)();return
  }
  const {g,i}=result
  focus(g);plot.setPointerCapture(e.pointerId)
  drag={g,i,x,y,old:clone(g),resume}
  tell(title(g)+' · Drag a pitch point vertically or drag the cloud to move it.')
 }
 function trace(e){
  const {x,y}=nearest(e),w=plot.clientWidth,h=plot.clientHeight
  const time=clamp((x-48)/(w-56),0,1),ratio=6*2**(-4*clamp((y-20)/(h-32),0,1))
  while(stroke.points.length&&stroke.points.at(-1)[0]>=time)stroke.points.pop()
  stroke.points.push([time,ratio])
  cursor()
  const c=plot.getContext('2d')
  c.strokeStyle='#aaffdf';c.lineWidth=2;c.beginPath()
  for(const [t,r] of stroke.points)c.lineTo(48+t*(w-56),20+Math.log2(6/r)*(h-32)/4)
  c.stroke();tell(stamp(lo()+length/SR*time)+' · '+fmt((guided?snap(ratio):ratio)*bank.tonic)+' Hz')
 }
 plot.onpointermove=e=>{
  if(stroke){trace(e);return}if(drawing)return
  if(!drag){plot.style.cursor=nearest(e).result?'grab':'crosshair';return}
  const {g,i,x,y,old}=drag,dx=e.clientX-plot.getBoundingClientRect().x-x,dy=e.clientY-plot.getBoundingClientRect().y-y
  if(!drag.moved&&Math.hypot(dx,dy)<3)return
  if(!drag.moved){remember();drag.moved=true;dialog.setAttribute('data-unsaved','')}
  const cents=-dy*4800/(plot.clientHeight-32)
  if(i!=null)g.ratios[i]=clamp(old.ratios[i]*2**(cents/1200),.16,12)
  else{
   g.at=clamp(old.at+dx*length/SR/(plot.clientWidth-56),lo()-g.d+.025,hi()-.025)
   g.cents=clamp((old.cents??0)+cents,-2400,2400)
  }
  draw()
 }
 plot.onpointerup=plot.onlostpointercapture=plot.onpointercancel=e=>{
  if(stroke){
   if(e.type==='pointerup')trace(e)
   const shape=sketch(stroke.points,guided),resume=stroke.resume
   stroke=null;cursor()
   if(!shape||(shape.end-shape.start)*length<1200)return tell('Draw a longer path from left to right.')
   edit(()=>{
    const g=make('flight')
    Object.assign(g,{at:lo()+shape.start*length/SR,d:(shape.end-shape.start)*length/SR,ratios:shape.ratios,times:shape.times})
    groups.push(g);selected=g.id;head=frame(g.at-lo())
   })
   drawMode(false)
   tell('Path added. Draw another to cross it, or choose Play to hear this one.')
   if(resume)guard(play)()
   return
  }
  if(drag?.moved){refresh();if($('listen').value==='ref')$('listen').value='all'}
  const resume=drag?.resume;drag=null
  if(resume)guard(play)()
 }
 map.onclick=e=>view(Math.round(point(e,map)[0]*frames-length/2))
 $('earlier').onclick=()=>view(start-length)
 $('later').onclick=()=>view(start+length)
 $('start').onchange=e=>view(frame(+e.target.value)-a)
 $('duration').onchange=e=>view(start,frame(+e.target.value))
 $('groups').onchange=e=>{const resume=!!run||loading;stop();focus(groups.find(g=>g.id===e.target.value));if(resume)guard(play)()}
 $('undo').onclick=()=>rewind(history,future)
 $('redo').onclick=()=>rewind(future,history)
 $('play').onclick=guard(play)
 $('loop').onclick=()=>{
  loop=!loop;$('loop').setAttribute('aria-pressed',loop)
  if(run)run.source.loop=loop
 }
 $('listen').onchange=guard(()=>{if(run||loading){stop();return play()}})
 $('guide').onclick=()=>{guided=!guided;$('guide').setAttribute('aria-pressed',guided)}
 $('arm').onclick=()=>{
  armed=!armed;$('arm').setAttribute('aria-pressed',armed);drawPad()
  tell(armed?'Hold and move on the pad to record at the playhead. Release to finish.':'Playing freely without recording.')
 }
 $('add').onclick=$('call').onclick=e=>edit(()=>{
  const g=make(e.target.id==='call'?'call':'flight');groups.push(g);selected=g.id
 })
 $('copy').onclick=()=>edit(()=>{
  const g=clone(current());g.id=uid();delete g.link;g.at=Math.min(hi()-.025,g.at+Math.min(1.5,length/SR*.15));groups.push(g);selected=g.id
 })
 $('remove').onclick=()=>edit(()=>{weave(groups,current());groups=groups.filter(g=>g.id!==selected);selected=null})
 $('mute').onclick=()=>edit(()=>{const g=current();g.mute=!g.mute})
 async function save(layer){
  if(busy||pad)return
  stop();busy=true;shell.inert=true;tell('Rendering the editable paths…')
  try{
   const x=await revised()
   if(!x.some(v=>Math.abs(v)>1e-7))throw Error('This passage is silent. Add a flight or record a gesture first.')
   await host.save(a+start,{version:1,origin:from(),original,groups},x,layer,envelope(),$('heading').textContent)
   dialog.close()
  }finally{busy=false;shell.inert=false}
 }
 $('keep').onclick=guard(()=>save(false))
 $('layer').onclick=guard(()=>save(true))
 function leave(){
  if(busy)return
  finishPad()
  if(!changed()||confirm('Discard your path edits and return to the arrangement?'))dialog.close()
 }
 $('exit').onclick=leave
 dialog.oncancel=e=>{e.preventDefault();leave()}
 dialog.onkeydown=e=>{
  if(!['INPUT','SELECT'].includes(e.composedPath()[0].tagName)){
   if(e.code==='Space'&&!e.repeat){e.preventDefault();$('play').click()}
  }
 }
 const observer=new ResizeObserver(draw)
 observer.observe(plot);observer.observe(field)
 dialog.onclose=()=>{
  observer.disconnect();if(pad)clearInterval(pad.timer)
  stop();cancelAnimationFrame(raf);ac?.close();dialog.remove()
 }
 $('piece').textContent=project.title+'  /  '+stamp(origin/SR)+' – '+stamp((origin+frames)/SR)
 for(const name of names){
  $('voice').append(new Option(labels[name],name))
 }
 const initialFocus=pos<=a&&start?lo()+7:clamp((pos-a)/SR+origin/SR,lo(),hi())
 const chosen=visible().findLast(g=>g.at<=initialFocus&&g.at+g.d>initialFocus)??visible()[0]
 focus(chosen)
 if(!groups.length)drawMode(true)
 else tell(clip?'Pick a path. Change how it moves or add a player. Details opens the original controls.':'Press Play, then try a different behavior on this path or draw another one.')
}

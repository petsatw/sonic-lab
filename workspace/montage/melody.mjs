import {models} from './models.mjs'
import {defaults} from '../instruments/models.mjs'
import {contourAt as sample,setting,voiceID,gestures,orbit} from './live.mjs'
import {mapRange,scores as performanceScores} from './voicing.mjs'
import './patches.mjs'
import {rate,round,clamp,time,clone,zoomWindow} from './edit.mjs'
import {post} from './transport.mjs'
import {phraseLimit,sourceKey,fromClips,place,shift,move,insert,instrumentRow,scoredPlucks} from './notes.mjs'

const $=id=>document.getElementById(id)
const dialog=$('melody'),plot=$('mPlot'),ribbon=$('mRibbon')
const pressed=(el,on)=>el.setAttribute('aria-pressed',String(on))
const status=s=>$('mStatus').textContent=s
const get=async path=>{const r=await fetch(path);if(!r.ok)throw Error('Cannot reach the melody library.');return r.json()}
const modalKeys='asdfghjk'
const modalLabels=['4th ↓','Home','+110¢','Minor 3','Major 3','4th','5th','Octave']
const modalRatios=[.75,1,2**(110/1200),1.2,1.25,4/3,1.5,2]
const tools={Select:'Drag notes to move them. Drag the right edge to change length.',Draw:'Drag across the score to write a note. Overlapping notes are trimmed.',Bend:'Trace pitch over a note. The untouched part keeps its curve.',Shape:'Trace loudness over a note. Higher is stronger.'}
const fmt=n=>Number(n.toFixed(3))
const guard=f=>async(...args)=>{try{await f(...args)}catch(e){status(e.message)}}
const near=(a,x)=>a.reduce((v,p)=>Math.abs(p-x)<Math.abs(v-x)?p:v)
function surface(c){
 const w=c.clientWidth,h=c.clientHeight,d=Math.min(2,devicePixelRatio)
 if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
 const g=c.getContext('2d')
 g.setTransform(d,0,0,d,0,0);g.fillStyle='#0e1620';g.fillRect(0,0,w,h)
 g.font='11px ui-monospace, Menlo, monospace'
 return {g,w,h}
}
function line(g,x,y,u,v,c,width=1){g.beginPath();g.strokeStyle=c;g.lineWidth=width;g.moveTo(x,y);g.lineTo(u,v);g.stroke()}
const unit=x=>clamp(x,0,1)
export async function studio(host){
 const {tonic:originalHome,voices,notes:scores}=await get('./phrases')
 let tonic=originalHome
 const cents=hz=>1200*Math.log2(hz/tonic),freq=c=>tonic*2**(c/1200)
 let keys=modalKeys,ratios=modalRatios,labels=modalLabels
 let pitches=ratios.map(v=>1200*Math.log2(v))
 $('keyMap').onchange=()=>{
  const chromatic=$('keyMap').value==='chromatic'
  keys=chromatic?'awsedftgyhujk':modalKeys
  labels=chromatic?['Home','m2','M2','m3','M3','4th','Tritone','5th','m6','M6','m7','M7','Octave']:modalLabels
  ratios=chromatic?Array.from(keys,(_,i)=>2**(i/12)):modalRatios
  pitches=ratios.map(v=>1200*Math.log2(v))
  $('mHow').textContent=keys.toUpperCase().split('').join(' ')+' · Slide up for more force.'
  paint();drawRibbon()
 }
 let doc,idx,source,baseline,tool='Select',undo,redo,drag,lo,hi,dirty,items=[],busy=false
 let ac,player,playing,backingPlayer,head=0,token=0,recording=false,active,live,cache,armed,historyKey
 const flock='sky:flock'
 const flockClip=c=>c.melodyVoice===flock||(!c.take&&c.p==='04'&&c.i===5)
 const has=r=>!!r.instrument||r.clips.some(c=>inPortal&&flockClip(c)||sourceKey(c)||performanceScores[c.p+'/'+c.i])||catalog.some(v=>v.name===r.name)
 const current=()=>doc.notes[idx]
 const serialize=()=>JSON.stringify({seconds:doc.seconds,voice:doc.voice,patch:doc.patch,notes:doc.notes})
 const snap=c=>{
   if($('mSnap').value==='Free')return c
   const aim=near(pitches.flatMap(x=>[-3600,-2400,-1200,0,1200,2400,3600].map(o=>x+o)),c)
   return $('mSnap').value==='Guided'?aim:c+(aim-c)*Math.exp(-((c-aim)**2)/1300)
 }
 const catalog=await get('../instruments/catalog.json').catch(()=>Object.values(models).sort((a,b)=>a.id.localeCompare(b.id)).map((v,i)=>({
  id:v.id,name:v.name,family:['vessels','tension','sediment','induction'][Math.floor(i/10)],scenes:v.scenes.map(s=>s.name)
 })))
 const basin='pearl:basin'
 const inPortal=!!document.querySelector('sonic-nav')
 const families=[...new Set(catalog.map(v=>v.family))]
 const group=(name)=>{
  const g=document.createElement('optgroup');g.label=name;$('mVoice').append(g);return g
 }
 const originalGroup=group('Crossings')
 for(const [v,name] of Object.entries(voices))originalGroup.append(new Option(name,v))
 const choices=new Map()
 for(const family of families){
  const g=group(family[0].toUpperCase()+family.slice(1))
  for(const item of catalog.filter(v=>v.family===family)){
   const v=models[item.id],key='lab:'+v.id
   voices[key]=inPortal&&v.id==='21'?'Pearl Tide · Original':v.name
   g.append(new Option(voices[key],key))
   const list=[setting(v),...v.scenes.map(s=>setting(v,s))]
   if(item.discovery)list.push(setting(v,{name:'Discovery',c:item.discovery}))
   if(v.id==='38')list.push(orbit(v))
   choices.set(key,list)
  }
 }
 const mixList=[]
 async function loadMixes(){
  const results=await Promise.allSettled(families.map(f=>get('../instruments/api/'+(f==='vessels'?'results':f))))
  mixList.length=0
  for(const res of results)for(const mix of res.value?.mixes??[]){
   const v=models[mix.patch.id]
   if(!v||v.pluck&&mix.patch.edition!==2)continue
   mixList.push({voice:'lab:'+v.id,patch:setting(v,null,mix)})
  }
  if(chooser.open)displayList()
 }
 const lab=()=>models[voiceID(doc?.voice)]
 const presets=key=>[...choices.get(key)??[],...mixList.filter(x=>x.voice===key).map(x=>x.patch)]
 const chooser=$('chooser'),find=$('findSound')
 let filter='All'
 const categories=['All',...families.map(f=>f[0].toUpperCase()+f.slice(1)),'Crossings','My mixes']
 for(const label of categories){
  const b=document.createElement('button');b.textContent=label
  b.onclick=()=>{filter=label;displayList()}
  $('families').append(b)
 }
 function displayList(){
  for(const btn of $('families').children)pressed(btn,btn.textContent===filter)
  const list=$('soundList');list.replaceChildren()
  const query=find.value.toLowerCase().trim()
  function entry(voice,family,patch){
   const pearl=voice===basin
   const v=models[voiceID(voice)],name=pearl?'Pearl Tide':voice===flock?'Flock':voices[voice]
   if(filter!=='All'&&filter.toLowerCase()!==family)return
   const available=v?presets(voice):[]
   const title=patch?.scene??name
   const description=voice===flock?'Behavior · Original flights and calls':pearl?'Sediment · Marbles / Pour / Tilt / Mallet':patch?name:family+' · '+(v?gestures(v).join(' / '):'Voice')
   const matched=query&&!patch&&available.find(p=>p.scene.toLowerCase().includes(query))
   if(query&&![name,title,description].some(x=>x.toLowerCase().includes(query))&&!matched)return
   const picked=patch||matched
   const b=document.createElement('button'),text=document.createElement('span'),h=document.createElement('strong')
   b.type='button'
   if(pearl){
    const canvas=document.createElement('canvas')
    canvas.style.width=canvas.style.height='60px';b.append(canvas)
    import('/expeditions/pearl/face.mjs').then(m=>{if(canvas.isConnected)m.preview(canvas)}).catch(()=>{})
   }else if(v){
    const canvas=document.createElement('canvas');canvas.width=200;canvas.height=150
    const g=canvas.getContext('2d');g.scale(.25,.25)
    v.draw(g,{...defaults(v),c:picked?.c??defaults(v).c},0,.3);b.append(canvas)
   }
   h.textContent=title;text.append(h,matched&&!patch?matched.scene:description)
   b.append(text);b.onclick=()=>add(voice,picked,voice==='lab:21')
   list.append(b)
  }
  if(filter==='My mixes')for(const m of mixList)entry(m.voice,'my mixes',m.patch)
  else{
   for(const v of catalog){
    if(inPortal&&v.id==='21')entry(basin,v.family)
    entry('lab:'+v.id,v.family)
   }
   if(inPortal)entry(flock,'crossings')
   for(const voice of [2,3,4])entry(voice,'crossings')
  }
  $('pickerInfo').textContent=list.children.length?'Choose an instrument to add a track and start playing.':'No matches in this group.'
 }
 function add(voice,patch,original=false){
  if(inPortal&&voice==='lab:21'&&!patch&&!original)voice=basin
  const {project,sel,pos}=host.current(),v=models[voiceID(voice)]
  const seconds=chooser.open?$('phraseLength').valueAsNumber:16
  if(!Number.isFinite(seconds)||seconds<.025||seconds>120){$('pickerInfo').textContent='Enter a length between 0.025 and 120 seconds.';return}
  const a=sel.a===sel.b?pos:sel.a
  if(a+round(seconds)>3600*rate){host.msg('The phrase would extend past one hour.',true);return}
  const row=project.rows.length,name=voice===basin?'Pearl Tide':voice===flock?'Flock':voices[voice]
  patch=clone(patch??(v?setting(v):undefined))
  if(!host.commit(pr=>{
   pr.rows.push(instrumentRow(voice,patch,name))
   pr.length=Math.max(pr.length,a+round(seconds))
   return {row,a,b:a+round(seconds)}
  },name+(voice===basin?' added. Play the basin and record a take.':' added. Play or draw notes, then keep the phrase.')))return
  chooser.close()
  if(voice===basin||voice===flock)return edit(row)
  show({row,a,seconds,voice,patch,name,notes:[]},true)
 }
 $('compose').hidden=false
 $('compose').onclick=()=>{
  host.stop()
  const {sel}=host.current(),duration=(sel.b-sel.a)/rate
  $('phraseLength').value=duration>=.025&&duration<=120?duration:16
  filter='All';find.value='';chooser.showModal();displayList();find.focus()
  loadMixes()
 }
 find.oninput=displayList
 $('cancelInstrument').onclick=()=>chooser.close()
 for(const id of ['20','11','04','38']){
  const b=document.createElement('button');b.textContent=models[id].name
  b.onclick=()=>add('lab:'+id);$('starters').append(b)
 }
 for(const control of dialog.querySelectorAll('select,input[type=number]')){
  control.addEventListener('change',()=>control.blur())
 }
 const pad=$('pad')
 let displayed,sliders=[],hold=false
 function picture(){
  const v=lab()
  if(!v||!dialog.open)return
  const p=doc.patch,g=pad.getContext('2d')
  const s={...defaults(v),c:p.c,wet:p.wet,pitch:(live?.hz??p.home)/v.root,
   angle:((live?.position??p.position)*2-1)*Math.PI,radius:live?.depth??p.depth,rate:p.rate,rub:live?.force??0}
  g.save();g.scale(.5,.5);v.draw(g,s,performance.now()/1000,live?.force??.25);g.restore()
 }
 function settings(){
  const v=lab(),p=doc.patch
  $('mLab').hidden=$('noteTouch').hidden=!v
  if(!v)return
  const options=gestures(v),axes=v.axes??['Force','Speed','Contact','Depth']
  if(displayed!==v){
   displayed=v
   const box=$('parameters');box.replaceChildren()
   sliders=[...v.controls.map(x=>x.name),'Chamber',axes[1],axes[2],axes[3]].map((name,i)=>{
    const label=document.createElement('label'),out=document.createElement('output'),input=document.createElement('input')
    input.type='range';input.min=0;input.max=100;input.step=1;input.setAttribute('aria-label',name)
    label.append(name,out,input);box.append(label)
    const key=['wet','rate','position','depth'][i-4]
    let moving=false
    input.oninput=()=>{
     if(!moving){remember();moving=true}
     const value=input.valueAsNumber/100
     if(i<4){
      doc.patch.c[i]=value
      for(const n of doc.notes)if(n.voicing?.c)n.voicing.c[i]=value
     }
     else doc.patch[key]=value
     doc.patch.scene='Custom'
     if(live)sendLive({type:'move',patch:doc.patch,position:doc.patch.position,depth:doc.patch.depth})
     refresh()
    }
    input.onchange=input.onblur=()=>{moving=false}
    return {input,out,key}
   })
   $('mMethod').replaceChildren(...options.map((x,i)=>new Option(x,i)))
   $('noteTouch').replaceChildren(new Option('Use phrase',''),...options.map((x,i)=>new Option(x,i)))
  }
  const scenes=presets(doc.voice)
  if(p.scene&&!scenes.some(x=>x.scene===p.scene))scenes.push(p)
  $('mScene').replaceChildren(...scenes.map((x,i)=>new Option(x.scene,i)))
  $('mScene').value=scenes.findIndex(x=>x.scene===p.scene)
  $('mMethod').value=p.method
  $('noteTouch').value=current()?.method??''
  $('noteTouch').disabled=recording||!current()
  $('mRoot').value=fmt(p.home)
  $('mRoot').min=v.root/2;$('mRoot').max=v.root*2
  $('mHold').textContent=hold?'Release':'Hold home'
  pressed($('mHold'),hold)
  for(const e of $('mLab').querySelectorAll('input,button,select'))e.disabled=recording
  sliders.forEach(({input,out,key},i)=>{
   input.value=Math.round(100*(key?p[key]:p.c[i]));out.value=input.value+'%'
  })
  const nominal=v.root
  const scored=current()?.voicing
  if(scored?.c)sliders.slice(0,4).forEach(({input,out},i)=>{
   input.value=Math.round(scored.c[i]*100);out.value=input.value+'%'
  })
  $('toneHint').textContent=(scored?'Selected pluck · '+scored.name+' · ':'')+'Core '+fmt(nominal/2)+'–'+fmt(nominal*2)+' Hz · '+(v.actions?'Overtones and motion follow the core. ':'')+'Play the image at the selected pitch or use the ribbon.'
  picture()
 }
 function retune(hz){
  if(!Number.isFinite(hz)||hz<lab().root/2||hz>lab().root*2)throw Error('Choose a home inside the core range.')
  doc.patch.home=hz
 }
 $('mRoot').onchange=e=>{const hz=e.target.valueAsNumber;change(()=>retune(hz),true)}
 $('mScene').onchange=e=>{
  const p=presets(doc.voice)[+e.target.value]
  if(p)change(()=>{
   const scene=choices.get(doc.voice).includes(p)&&p.home===lab().root
   for(const n of doc.notes)delete n.voicing
   doc.patch=scene?{...doc.patch,c:p.c.slice(),scene:p.scene,score:undefined,seed:undefined}:clone(p)
  },true)
 }
 $('mMethod').onchange=e=>{
  const m=+e.target.value
  change(()=>{doc.patch.method=m})
 }
 $('noteTouch').onchange=e=>{
  const m=e.target.value
  change(()=>{if(m==='')delete current().method;else current().method=+m})
 }
 $('mHold').onclick=()=>{
  if(hold){release();return}
  stop();hold=true;monitor(doc.patch.home,doc.patch.force??.7);settings()
 }
 $('mFill').onclick=()=>change(()=>{
  if(doc.notes.length&&!confirm('Replace these notes with one held note?'))return
  doc.notes=[{at:0,hz:doc.patch.home,dur:doc.seconds,force:doc.patch.force??.7}];idx=0;mode('Select')
 },true)
 function hand(e){
  const r=pad.getBoundingClientRect(),x=unit((e.clientX-r.left)/r.width),y=unit((e.clientY-r.top)/r.height)
  if(lab().pluck||lab().actions)return [unit(.5+(x-.5)*4/3),unit(.5+(y-.5)*3)]
  return [.5+Math.atan2(y-.5,x-.5)/(2*Math.PI),unit(Math.hypot((x-.5)*4/3,y-.5)*2.35)]
 }
 pad.onpointerdown=e=>{
  if(e.button!==0||busy)return
  pad.setPointerCapture(e.pointerId)
  beginNote(current()?.hz??doc.patch.home,doc.patch.force??.7,hand(e))
 }
 pad.onpointermove=e=>{
  if(!pad.hasPointerCapture(e.pointerId)||!live)return
  const point=hand(e)
  monitor(live.hz,live.force,point)
  if(active?.hand){
   const t=ac.currentTime-armed-active.at
   if(t>active.hand.at(-1)[0]+.012)active.hand.push([t,...point])
  }
 }
 pad.onlostpointercapture=pad.onpointercancel=pad.onpointerup=endNote
 let native,loading,queue=[],worker,renderID=0
 function sendLive(e){
  if(native){native.port.postMessage(e);return}
  queue.push(clone(e));prepareLive()
 }
 function prepareLive(){
  ensureAudio()
  loading??=ac.audioWorklet.addModule('./worklet.mjs').then(()=>{
   native=new AudioWorkletNode(ac,'montage-sketch',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2]})
   native.connect(ac.destination)
   for(const event of queue)native.port.postMessage(event)
   queue=[]
  }).catch(e=>{queue=[];loading=null;status('Audio unavailable. '+e.message)})
 }
 const jobs=new Map()
 function renderInstrument(docToRender=doc){
  return new Promise((resolve,reject)=>{
   if(!worker){
    worker=new Worker('./models.mjs',{type:'module'})
    worker.onmessage=({data:{id,error,audio}})=>{
     const job=jobs.get(id);jobs.delete(id)
     if(error)job.reject(Error(error));else job.resolve(audio)
    }
    worker.onerror=()=>{for(const job of jobs.values())job.reject(Error('Could not load the instrument. Reload Montage.'));jobs.clear();worker.terminate();worker=null}
   }
   const id=++renderID;jobs.set(id,{resolve,reject});worker.postMessage({id,doc:docToRender})
  })
 }

 function fit(){
  tonic=doc.patch?.home??originalHome
  let bottom=-500,top=1200
  for(const n of doc.notes){
   const c=cents(n.hz)
   bottom=Math.min(bottom,c);top=Math.max(top,c)
   for(const [,bend] of n.curve??[]){bottom=Math.min(bottom,c+bend);top=Math.max(top,c+bend)}
  }
  lo=bottom-155;hi=top+155
  if(lab()){
   lo=Math.max(lo,cents(lab().root/2)-65)
   hi=Math.min(hi,cents(lab().root*2)+65)
  }
 }
 let view=0,span=rate,openedEnd=0
 const nav=$('mNav')
 let panning=false
 function fullScore(on){
  dialog.classList.toggle('enlarged',on)
  $('mFull').textContent=on?'↙ Restore score':'⛶ Expand score'
  $('mFull').title=on?'Show instrument controls (Esc)':'Use the full window for notes'
  pressed($('mFull'),on)
  if(dialog.open){dialog.scrollTop=0;paint();drawRibbon()}
 }
 $('mFull').onclick=()=>fullScore(!dialog.classList.contains('enlarged'))
 function zoom(factor,anchor){
  if(drag)return
  const n=current()
  const target=player?round(head):n?round(n.at+n.dur/2):view+span/2
  const centre=target>=view&&target<=view+span?target:view+span/2
  const result=zoomWindow(view,span,round(doc.seconds),factor,anchor??centre)
  view=result.view;span=result.span
  paint()
 }
 $('mIn').onclick=()=>zoom(.5)
 $('mOut').onclick=()=>zoom(2)
 $('mFit').onclick=()=>zoom(Infinity)
 plot.addEventListener('wheel',e=>{
  if(!e.ctrlKey)return
  e.preventDefault()
  zoom(Math.exp(clamp(e.deltaY,-60,60)*.012),round(atEvent(e).t))
 },{passive:false})
 function pan(e){
  const r=nav.getBoundingClientRect(),length=round(doc.seconds)
  view=clamp(Math.round((e.clientX-r.left)*length/r.width-span/2),0,length-span)
  paint()
 }
 nav.onpointerdown=e=>{panning=true;nav.setPointerCapture(e.pointerId);pan(e)}
 nav.onlostpointercapture=()=>{panning=false}
 nav.onpointermove=e=>{if(nav.hasPointerCapture(e.pointerId))pan(e)}
 function overview(){
  const {g,w,h}=surface(nav),length=round(doc.seconds)
  const x=t=>w*t/length
  for(const n of doc.notes){
   g.fillStyle=n===current()?'#ffce84':'#8eabae'
   const y=clamp(h-(cents(n.hz)-lo)*h/(hi-lo),3,h-3)
   g.fillRect(x(round(n.at)),y-1,Math.max(1,x(round(n.dur))),3)
  }
  g.fillStyle='#8fe4ce29';g.fillRect(x(view),0,x(span),h)
  g.strokeStyle='#8fd2c2';g.strokeRect(x(view)+.5,.5,Math.max(1,x(span)-1),h-1)
  if(player)line(g,x(round(head)),0,x(round(head)),h,'#ffc989',2)
  $('mOut').disabled=$('mFit').disabled=busy||span>=length
  $('mIn').disabled=busy||span<=Math.min(round(.1),length)
  $('mTime').textContent=player?time(round(head))+' / '+time(length):time(doc.a+view)+' – '+time(doc.a+view+span)
 }
 function axis(){
  const w=plot.clientWidth,h=plot.clientHeight
  const x=t=>58+(t*rate-view)/span*(w-70),y=c=>25+(hi-c)/(hi-lo)*(h-48)
  return {x,y,at:px=>(view+unit((px-58)/(w-70))*span)/rate,pitch:py=>hi-(py-25)/(h-48)*(hi-lo)}
 }
 function paint(){
  if(!dialog.open)return
  const {g,w,h}=surface(plot),{x,y}=axis()
  const step=[.01,.02,.05,.1,.25,.5,1,2,5,10,20,30,60].find(t=>x(t)-x(0)>62)??60
  for(let i=Math.ceil(view/round(step))*step;i<(view+span)/rate;i+=step){
   line(g,x(i),22,x(i),h-5,'#212f40')
   g.fillStyle='#8194aa';g.fillText(time(doc.a+round(i)).replace(/\.000$/,''),x(i)+2,14)
  }
  const grid=[...new Set([0,...pitches.map(Math.round),-1200,1902,2400])].sort((a,b)=>a-b)
  let last=Infinity
  for(const c of grid){
   const py=y(c)
   if(py<22||py>h-4)continue
   line(g,56,py,w-8,py,c===0?'#48857d':c===110?'#806441':'#233043')
   if(last-py<13&&c!==0&&c!==110)continue
   g.fillStyle=c===0?'#9ee5cf':c===110?'#ffce84':'#869bb2'
   g.fillText(c===0?'Home':c===110?'+110¢':freq(c).toFixed(1),3,py+4)
   last=py
  }
  g.save();g.beginPath();g.rect(56,20,w-66,h-20);g.clip()
  for(const [i,n] of doc.notes.entries()){
   const a=x(n.at),b=x(n.at+n.dur),py=y(cents(n.hz)),next=doc.notes[i+1]
   const color=i===idx?'#ffce84':n.confidence<.8?'#db9caa':'#91deca'
   if(a>w)break
   if(b<56&&(!n.join||!next||x(next.at)<56))continue
   const width=Math.max(2,Math.ceil(b-a))
   const first=Math.max(0,Math.floor(55-a)),lastPixel=Math.min(width,Math.ceil(w-a))
   if(n.join&&next&&next.at-n.at-n.dur<=3){
    const end=x(next.at),ey=y(cents(next.hz))
    g.beginPath();g.moveTo(b,py);g.bezierCurveTo((b+end)/2,py,(b+end)/2,ey,end,ey);g.strokeStyle=color+'99';g.lineWidth=2;g.stroke()
   }
   if(b<56)continue
   g.fillStyle=color+'1f';g.fillRect(a,py-11,b-a,22)
   g.beginPath()
   for(let j=first;j<=lastPixel;j++){
    const u=j/width,[bend,v]=sample(n,u)
    const cy=y(cents(n.hz)+bend+(n.vibrato||0)*Math.sin(2*Math.PI*5.1*u*n.dur)*Math.min(1,u/.32))
    const cx=a+(b-a)*u
    const amp=Math.min(16,1+v*n.force*9)
    g.fillStyle=color+'65';g.fillRect(cx,cy-amp,1.2,2*amp)
    g.lineTo(cx,cy)
   }
   g.strokeStyle=color;g.lineWidth=2;g.stroke()
   if(tool==='Shape'){
    g.beginPath()
    for(let k=first;k<=lastPixel;k++){
     const u=k/width
     g.lineTo(a+(b-a)*u,h-Math.min(1,sample(n,u)[1]*n.force/1.3)*(h-22))
    }
    g.strokeStyle='#ffe4ae';g.lineWidth=2;g.stroke()
    g.lineTo(Math.min(w,b),h);g.lineTo(Math.max(56,a),h);g.fillStyle='#f6c0771f';g.fill()
   }
   g.fillStyle=color;g.fillRect(a-1,py-8,2,16);g.fillRect(b-2,py-6,3,12)
   if(b-Math.max(56,a)>62)g.fillText(n.hz.toFixed(1)+' Hz',Math.max(56,a)+3,Math.max(29,py-16))
  }
  if(recording&&active){
   const x1=x(head)
   g.beginPath()
   for(const [dt,bend] of active.points)g.lineTo(x(active.at+dt),y(cents(active.hz)+bend))
   g.lineTo(x1,y(cents(live?.hz??active.hz)));g.strokeStyle='#ff917d';g.lineWidth=4;g.stroke()
  }
  if(player||head>0)line(g,x(head),19,x(head),h,recording?'#ff917d':'#fff6db',2)
  g.restore();overview()
 }
 function ribbonRange(){
  const v=lab()
  const left=keys===modalKeys?-600:-50,right=keys===modalKeys?1380:1250
  return v?[Math.max(left,cents(v.root/2)),Math.min(right,cents(v.root*2))]:[left,right]
 }
 function validHz(hz){
  const v=lab()
  return v?clamp(hz,v.root/2,v.root*2):clamp(hz,35,2400)
 }
 function drawRibbon(){
  const {g,w,h}=surface(ribbon)
  const [left,right]=ribbonRange()
  const x=c=>w*(c-left)/(right-left)
  g.textAlign='center'
  for(const [i,c] of pitches.entries()){
   const a=i&&pitches[i-1]>=left?x((c+pitches[i-1])/2):0,b=i+1<keys.length&&pitches[i+1]<=right?x((c+pitches[i+1])/2):w
   if(c<left-1e-6||c>right+1e-6)continue
   const start=Math.max(0,a),end=Math.min(w,b),mid=(start+end)/2
   const centre=end-start<84?mid:clamp(x(c),start+40,end-40)
   g.fillStyle=i===1?'#20534e':i===2?'#5d4834':i%2?'#24374e':'#1c2b3e'
   g.fillRect(a+1,0,b-a-2,h)
   g.fillStyle='#f5ecd8';g.font='bold 13px system-ui';g.fillText(keys[i].toUpperCase(),centre,19)
   g.font='11px system-ui';g.fillText(labels[i],centre,39,Math.max(18,end-start-6))
   if(end-start>52)g.fillText(freq(c).toFixed(1),centre,57,end-start-6)
  }
  if(live)line(g,x(cents(live.hz)),0,x(cents(live.hz)),h,'#fff0bd',4)
 }
 function maximum(){
  return phraseLimit(host.current().project.rows[doc.row],doc.a,openedEnd)
 }
 function lengthen(seconds){
  const limit=maximum()
  if(!Number.isFinite(seconds)||round(seconds)<round(doc.seconds)||round(seconds)>round(limit)){
   $('mDuration').value=doc.seconds
   status('Extend this phrase from '+fmt(doc.seconds)+' to '+fmt(limit)+' s. Existing notes and later clips stay in place.')
   return
  }
  if(round(seconds)===round(doc.seconds))return
  change(()=>{
   doc.seconds=round(seconds)/rate
   view=0;span=round(doc.seconds)
  })
  status('Added empty time. Draw or record in the longer phrase, then keep it.')
 }
 $('mDuration').onchange=e=>lengthen(e.target.valueAsNumber)
 $('mDuration').onkeydown=e=>{if(e.key==='Enter')e.target.blur()}
 $('mExtend').onclick=()=>lengthen(Math.min(maximum(),doc.seconds+16))
 function refresh(){
  const n=current()
  const limit=maximum()
  $('mDuration').min=doc.seconds;$('mDuration').max=limit
  if(document.activeElement!==$('mDuration'))$('mDuration').value=Number(doc.seconds.toFixed(6))
  $('mDuration').disabled=$('mExtend').disabled=busy||recording||round(doc.seconds)>=round(limit)
  $('mExtend').title=round(doc.seconds)>=round(limit)?'No space before the next clip or phrase limit':'Extend by up to 16 s · Maximum '+fmt(limit)+' s'
  $('mVoice').value=doc.voice
  settings()
  $('mPitch').value=n?fmt(n.hz):''
  $('mCents').value=n?fmt(cents(n.hz)):''
  $('mAt').value=n?fmt(n.at):''
  $('mDur').value=n?fmt(n.dur):''
  $('mForce').value=n?.force??.8
  $('mVib').value=n?.vibrato??0
  $('mJoin').checked=n?.join??false
  for(const k of $('mInspector').querySelectorAll('input,button'))k.disabled=!n||recording
  $('mUndo').disabled=!undo.length||recording;$('mRedo').disabled=!redo.length||recording
  const text=serialize()
  dirty=source!==text
  dialog.toggleAttribute('data-unsaved',text!==baseline&&doc.notes.length>0)
  if(!lab())prepareTone(doc.voice)
  $('mKeep').textContent=doc.row>=0&&!host.current().project.rows[doc.row]?.clips.length?'Keep phrase':'Replace passage'
  $('mLayer').textContent=doc.row<0?'Keep track':'Add as layer'
  $('mLayer').hidden=doc.row>=0&&!host.current().project.rows[doc.row]?.clips.length
  $('mHands').hidden=doc.row<0||!doc.fromAudio||!mapRange(host.current().project.rows[doc.row],doc.a,doc.a+round(doc.seconds))
  $('mKeep').hidden=doc.row<0
  $('mKeep').title=doc.row<0?'':'Replace only '+host.current().project.rows[doc.row].name+' in this time range'
  $('mMix').title=doc.row<0?'Listen with all unmuted tracks':'Hear your new line instead of '+host.current().project.rows[doc.row].name
  $('mOriginal').title='Hear the original arrangement in this range'
  $('mOriginal').hidden=doc.row<0||!host.current().project.rows[doc.row].clips.some(c=>c.at<doc.a+round(doc.seconds)&&c.at+c.len>doc.a)
  for(const id of ['mLayer','mKeep','mSolo','mMix','mFile','mDraft'])$(id).disabled=recording||!doc.notes.length
  for(const id of ['mOriginal','mClear','mUp','mDown','mVoice'])$(id).disabled=recording||(id==='mOriginal'&&doc.row<0)
  $('mKeep').disabled||=!dirty
  $('mRecord').textContent=recording?'■ End pass':'● Record'
  pressed($('mRecord'),recording)
  $('mPiece').textContent=host.current().project.title+'   /   '+time(doc.a)+' – '+time(doc.a+round(doc.seconds))
  $('mName').textContent=doc.name
  paint();drawRibbon()
 }
 function snapshot(){return {seconds:doc.seconds,notes:clone(doc.notes),voice:doc.voice,patch:clone(doc.patch),name:doc.name,idx}}
 function remember(){
  undo.push(snapshot());if(undo.length>40)undo.shift()
  redo=[];cache=null
 }
 function rewind(a,b){
  if(!a.length||recording)return
  stop();b.push(snapshot());const s=a.pop()
  if(s.seconds!==doc.seconds){doc.seconds=s.seconds;view=0;span=round(s.seconds)}
  doc.notes=s.notes;doc.voice=s.voice;doc.patch=s.patch;doc.name=s.name;idx=s.idx;fit();refresh()
 }
 function mode(k){
  tool=k;$('mTip').textContent=$('mTip').title=tools[k];paint()
  for(const name in tools)pressed($('m'+name),name===k)
 }
 for(const k in tools)$('m'+k).onclick=()=>mode(k)
 $('mUndo').onclick=()=>rewind(undo,redo)
 $('mRedo').onclick=()=>rewind(redo,undo)
 function show(line,isNew){
  host.stop();doc=clone(line)
  view=0;span=round(doc.seconds);openedEnd=doc.a+span
  fullScore(false)
  if(lab()&&!doc.patch)doc.patch=setting(lab())
  if(lab())prepareLive()
  undo=[];redo=[];idx=line.notes.length?0:-1
  cache=null;head=0;baseline=serialize();source=isNew?'':baseline
  dialog.showModal();mode(line.notes.length?'Select':'Draw');fit();refresh()
  status(line.imported?'Draft · Listen before keeping. Pink notes have less certain pitch.':line.notes.length?'Choose a note to hear it. Space plays with the band.':'Draw a note or record a pass on the ribbon.')
 }
 async function behaviorEditor(row,sel,seed){
  const {project,pos}=host.current()
  host.stop()
  const {openFlock}=await import('/expeditions/flock/room.mjs')
  await openFlock({project,row,sel,pos,post,seed,models,presets,gestures,catalog,perform:renderInstrument,
   backing:(a,frames)=>backing(true,false,{a,row,seconds:frames/rate}),
   async save(a,flockScore,x,layer,envelope,name){
    if(project!==host.current().project)throw Error('The arrangement changed. Reopen your passage.')
    const line={voice:flock,row,a,seconds:x.length/(2*rate),notes:[],flock:flockScore}
    const title=row>=0&&!layer?project.rows[row].name:name
    if(seed?.below!==undefined){line.row=seed.below;layer=true}
    await storeTake(line,x,layer,title,[{frame:0,op:'flock'}],title+' kept · Play / edit reopens the paths.',envelope)
   }})
 }
 if(inPortal){
  const library=$('library'),start=$('behaviorStart'),seconds=$('behaviorSeconds')
  $('behaviors').hidden=$('firstBehavior').hidden=false
  $('closeLibrary').onclick=()=>library.close()
  $('firstBehavior').onclick=()=>$('behaviors').click()
  $('behaviors').onclick=async()=>{
   host.stop()
   const {project,pos,sel}=host.current()
   const row=project.rows[sel.row],a=sel.b>sel.a?sel.a:pos
   const clip=row?.clips.find(c=>c.at<=a&&a<c.at+c.len)
   const end=sel.b>a?sel.b:clip?Math.min(clip.at+clip.len,a+round(16)):a+round(16)
   const b=Math.min(end,a+round(120))
   const duration=(b-a)/rate
   const players=[]
   const selected=sel.row===-1?[]:[].concat(sel.row)
   for(const i of selected){
    const lane=project.rows[i],inst=lane.instrument
    let patch=inst?.patch
    if(!patch){
     try{patch=forPassage(lane,lane.clips.filter(c=>c.at<b&&c.at+c.len>a),a,b)?.patch}
     catch{continue}
    }
    const source=sourceKey(lane.clips.find(c=>c.at<b&&c.at+c.len>a)??{})??inst?.voice
    if(patch)players.push({source:'lab',patch:clone(patch),weight:1})
    else if([2,3,4].includes(+source))players.push({source:({2:'first',3:'head',4:'foot'})[source],weight:1})
   }
   const choices=[new Option('Glass Orrery, Kamancha and Silk Moth','trio'),new Option('Original Flock voices','example'),new Option('Draw from scratch','blank')]
   if(players.length)choices.unshift(new Option('Selected instruments ('+players.length+')','players'))
   if(row&&row.clips.some(c=>c.at<b&&c.at+c.len>a&&(sourceKey(c)&&!flockClip(c)&&c.melodyVoice!==basin||performanceScores[c.p+'/'+c.i]?.some(q=>q.id==='11'))))
    choices.unshift(new Option('Selected melody · '+row.name,'notes'))
   start.replaceChildren(...choices)
   start.onchange=()=>{
    seconds.disabled=start.value==='notes'
    if(seconds.disabled)seconds.value=duration
   }
   seconds.value=duration>=.025?duration:16;start.onchange()
   $('behaviorInfo').textContent='Start at '+time(a)+'. Try a path, change the players, then keep it on a new track.'
   const tip=$('behaviorTip')
   tip.textContent=sel.b-a>round(120)?'Using the first two minutes.':'Nothing is saved until you keep the passage.'
   const cards=$('behaviorCards')
   cards.replaceChildren();library.showModal()
   try{
    const {behaviors}=await import('/expeditions/flock/behaviors.mjs')
    for(const [kind,[name,about]] of Object.entries(behaviors)){
     const card=document.createElement('button')
     card.className='mItem'
     const title=document.createElement('strong'),detail=document.createElement('span')
     title.textContent=name;detail.textContent=about;card.append(title,detail);cards.append(card)
     card.onclick=async()=>{
      const size=seconds.valueAsNumber
      if(!Number.isFinite(size)||size<.025||size>120||a+round(size)>3600*rate){tip.textContent='Choose 0.025 to 120 seconds inside the first hour.';return}
      const seed={kind,blank:start.value==='blank',below:selected.length?Math.max(...selected):undefined}
      if(start.value==='players')seed.players=players
      if(start.value==='trio'){
       seed.players=[['04','Secret door',3,.75],['20','Earth choir',2,1],['11','Swallowtail',0,.85]].map(([id,scene,method,weight])=>{
        const source=presets('lab:'+id).find(p=>p.scene===scene)??setting(models[id])
        return {source:'lab',weight,patch:{...clone(source),method}}
       })
      }
      library.inert=true
      try{
       if(start.value==='notes'){
        const clips=row.clips.filter(c=>c.at<b&&c.at+c.len>a)
        if(clips.some(c=>!sourceKey(c))){
         const setup=forPassage(row,clips,a,b)
         seed.notes=setup?scoredPlucks(clips,a,b,performanceScores,models[setup.patch.id]):[]
         seed.players=players
        }else{
         const line=await fromClips(row,a,b,scores,async key=>(await post('./melody-source',{key})).json())
         seed.notes=line.notes
         if(line.patch)seed.players=[{source:'lab',patch:clone(line.patch),weight:1}]
         else seed.players=[{source:({2:'first',3:'head',4:'foot'})[line.voice]??'first',weight:1}]
        }
        if(!seed.notes.length)throw Error('No editable pitches here. Choose Example path or select a melody take.')
       }
       if(project!==host.current().project)throw Error('Reopen Behaviors for this arrangement.')
       await behaviorEditor(-1,{row:-1,a,b:a+round(size)},seed)
       library.close()
      }catch(e){tip.textContent=e.message}finally{library.inert=false}
     }
    }
   }catch(e){tip.textContent=e.message}
  }
 }
 async function edit(row){
  try{
   const {project,sel,pos}=host.current()
   const r=project.rows[row]
   if(inPortal&&(r.instrument?.voice===flock||r.clips.some(flockClip))){
    await behaviorEditor(row,sel)
    return
   }
   let a=sel.a,b=sel.b
   const clip=r.clips.find(c=>c.at<=pos&&pos<c.at+c.len)??r.clips.find(c=>c.at>=pos)??r.clips.at(-1)
   if(a===b){
    if(clip?.take&&clip.melodyVoice&&pos>=clip.at&&pos<clip.at+clip.len){a=clip.at;b=a+clip.len}
    else if(clip&&!clip.take&&sourceKey(clip)){
     const offset=clip.at-clip.in
     const notes=scores[clip.i]
     let k=notes.findIndex(n=>offset+round(n.at+n.dur)>Math.max(pos,clip.at))
     if(k<0||offset+round(notes[k].at)>=clip.at+clip.len)k=notes.findIndex(n=>offset+round(n.at)>=clip.at)
     if(k<0)throw Error('Select a time range to write a new phrase.')
     while(k>0&&notes[k-1].join)k--
     let end=k
     while(notes[end].join)end++
     a=Math.max(clip.at,offset+round(notes[k].at-.5))
     b=Math.min(clip.at+clip.len,offset+round(notes[end].at+notes[end].dur+1.2))
    }else{
     a=pos;b=pos+16*rate
     if(clip&&clip.at>pos)b=Math.min(b,clip.at)
     if(!r.instrument&&clip&&pos<clip.at+clip.len)b=Math.min(b,project.length)
    }
   }
   if(b>3600*rate)throw Error('Select a passage within the first hour.')
   if(b-a<.025*rate||b-a>120*rate)throw Error('Select between 25 milliseconds and two minutes.')
   const overlap=r.clips.filter(c=>c.at<b&&c.at+c.len>a)
   if(overlap.some(c=>c.melodyVoice===basin)||(!overlap.length&&r.instrument?.voice===basin)){
    if(overlap.some(c=>c.melodyVoice!==basin))throw Error('Select only the Pearl Tide performance.')
    host.stop()
    const {openPearl}=await import('/expeditions/pearl/room.mjs')
    const frames=b-a
    const session={
     rate,frames,replacing:!!overlap.length,
     backing:()=>backing(true,false,{row,a,seconds:frames/rate}),
     save:async({samples,events})=>{
      if(project!==host.current().project)throw Error('The arrangement changed. Reopen the passage.')
      const count=samples.length/2
      const line={voice:basin,row,a,seconds:count/rate,notes:[],performance:'basin'}
      if(!events.length)events.push({frame:0,op:'ring'})
      await storeTake(line,samples,false,'Pearl Tide',events,'Pearl Tide kept · Play / edit opens the basin for a new take.')
     }
    }
    await openPearl(session)
    return
   }
   if(overlap.some(c=>!sourceKey(c))){
    const setup=forPassage(r,overlap,a,b)
    if(!setup)throw Error('Select a single instrument or editable phrase.')
    const notes=scoredPlucks(overlap,a,b,performanceScores,models[setup.patch.id])
    show({row,a,seconds:(b-a)/rate,...setup,notes,name:r.name,fromAudio:true},!notes.length)
    status(notes.length?'Scored plucks · Edits resynthesize this passage. Original plays the recorded mix.':'Write a new line here. Original plays the recording. Replace changes only this passage.')
    return
   }
   const line=await fromClips(r,a,b,scores,async key=>(await post('./melody-source',{key})).json())
   const instrument=line.voice?line:r.instrument??forPassage(r,[],a,b)??{voice:sourceKey(r.clips.find(sourceKey)??{})}
   if(!instrument.voice)throw Error('Choose an instrument to write in this gap.')
   show({row,a,seconds:(b-a)/rate,...clone(instrument),notes:line.notes,name:r.name},!line.notes.length)
  }catch(e){host.msg(e.message,true)}
 }
 function forPassage(row,clips,a,b){
  const cue=mapRange(row,a,b)?.[0]
  const id=cue?.id??catalog.find(v=>v.name===row.name)?.id
  if(!id||clips.some(c=>c.melodyVoice))return null
  const v=models[id],patch=id==='38'?orbit(v):setting(v)
  if(cue&&(cue.hz<v.root/2||cue.hz>v.root*2))throw Error('This tuning exceeds the keyboard range. Use Take over to play it in the original register.')
  if(cue)Object.assign(patch,{home:cue.hz,c:cue.c.slice(),scene:cue.scene+' · '+cue.name,score:cue.score,seed:cue.seed})
  return {voice:'lab:'+id,patch}
 }
 function ensureAudio(){
  ac??=new AudioContext({sampleRate:rate,latencyHint:'interactive'})
  if(ac.state==='suspended')ac.resume()
 }
 function release(){
  if(!live)return
  if(live.native){
   sendLive({type:'off'});live=null;hold=false;pressed($('mHold'),false);$('mHold').textContent='Hold home'
   drawRibbon();picture();return
  }
  const now=ac.currentTime
  live.gain.gain.setTargetAtTime(0,now,.027);live.osc.stop(now+.2);live=null
  drawRibbon()
 }
 // Cache a short native tone for the ribbon. Full playback renders the complete phrase.
 const tones=new Map()
 async function prepareTone(voice){
  if(tones.has(voice))return
  tones.set(voice,null)
  try{
   const r=await post('./melody',{voice,seconds:2,notes:[{at:0,dur:2,hz:tonic,force:1}]})
   const samples=new Float32Array(await r.arrayBuffer())
   // Crossfade the sustain into itself for arbitrary finger holds.
   const a=round(.52),b=round(1.52),fade=round(.15)
   let peak=0
   for(let j=0;j<b-a;j++)for(let k=0;k<2;k++){
    const i=2*(a+j)+k
    const w=Math.min(1,j/fade)
    if(j<fade)samples[i]=samples[i]*w+samples[i+2*(b-a)]*(1-w)
    peak=Math.max(peak,Math.abs(samples[i]))
   }
   tones.set(voice,{samples:samples.slice(2*a,2*b),level:.13/Math.max(peak,.01)})
  }catch{tones.delete(voice)}
 }
 function monitor(hz,force,hand,method,voicing){
  ensureAudio()
  if(lab()){
   hz=validHz(hz)
   const event={type:live?'move':'on',hz,force,method,patch:voicing?{...doc.patch,...voicing}:doc.patch}
   if(hand){event.position=hand[0];event.depth=hand[1]}
   sendLive(event)
   live={native:true,...event}
   picture();drawRibbon();return
  }
  const now=ac.currentTime
  if(!live){
   const tone=tones.get(doc.voice),gain=ac.createGain()
   const osc=tone?ac.createBufferSource():ac.createOscillator()
   if(tone){
    tone.buffer??=playBuffer(tone.samples,1)
    osc.buffer=tone.buffer;osc.loop=true;osc.playbackRate.value=hz/tonic
   }else osc.frequency.value=hz
   gain.gain.value=0;osc.connect(gain).connect(ac.destination);osc.start()
   live={osc,gain,tone}
  }
  live.hz=hz
  if(live.tone)live.osc.playbackRate.setTargetAtTime(hz/tonic,now,.008)
  else live.osc.frequency.setTargetAtTime(hz,now,.008)
  live.gain.gain.setTargetAtTime(force*(live.tone?.level??.10),now,.014)
  drawRibbon()
 }
 function playBuffer(samples,seconds){
  const size=round(seconds)
  const buf=ac.createBuffer(2,size,rate)
  for(let i=0;i<2;i++){
   const ch=buf.getChannelData(i)
   for(let j=0;j<size;j++)ch[j]=samples[2*j+i]||0
  }
  return buf
 }
 async function backing(exclude,solo=false,passage=doc){
  const pr=host.current().project
  const frames=round(passage.seconds),size=Math.min(frames,pr.length-passage.a)
  if(size<=0)return new Float32Array(frames*2)
  const rows=pr.rows.map((r,i)=>({...r,solo:false,mute:solo?i!==passage.row:r.mute||exclude&&i===passage.row}))
  if(!rows.some(r=>!r.mute&&r.clips.some(c=>c.at<passage.a+size&&c.at+c.len>passage.a)))return null
  const res=await post('./backing',{project:{...pr,rows},start:passage.a,size})
  return new Float32Array(await res.arrayBuffer())
 }
 async function rendered(){
  const key=serialize()
  if(cache?.key===key)return cache.audio.slice()
  const audio=lab()?await renderInstrument():new Float32Array(await (await post('./melody',doc)).arrayBuffer())
  if(dialog.open&&key===serialize())cache={key,audio}
  return audio.slice()
 }
 function stop(){
  token++
  status('Stopped')
  if(recording){endNote();recording=false;if(historyKey)mode('Select');status('Pass complete. Listen in context or undo to restore the previous line.')}
  if(player){player.onended=null;player.stop();player=null}
  if(backingPlayer){backingPlayer.stop();backingPlayer=null}
  release();if(native||loading)sendLive({type:'stop'});head=0;refresh()
 }
 async function listen(kind){
  if(busy)return
  if(player){const toggle=playing===kind||recording;stop();if(toggle)return}
  ensureAudio();release();if(native||loading)sendLive({type:'stop'})
  const seq=++token
  status(kind==='record'?'Preparing a pass…':'Preparing playback…')
  const withBand=kind!=='solo'
  const original=kind==='original'||(!dirty&&kind!=='record'&&doc.row>=0)
  // Arm on the click. A slow backing render must never eat the first note.
  let bed,dry
  if(kind!=='record'){
   [bed,dry]=await Promise.all([withBand||original?backing(!original,!withBand):null,original?null:rendered()])
  }
  if(seq!==token||!dialog.open)return
  const audio=kind==='record'?null:new Float32Array(round(doc.seconds)*2)
  const gain=doc.row>=0?10**(host.current().project.rows[doc.row].gain/20):1
  if(audio)for(let i=0;i<audio.length;i++)audio[i]=(bed?.[i]||0)+(dry?.[i]||0)*gain
  const src=ac.createBufferSource()
  src.buffer=audio?playBuffer(audio,doc.seconds):ac.createBuffer(1,round(doc.seconds),rate)
  src.loop=kind!=='record'&&$('mLoop').checked;src.connect(ac.destination)
  const t0=ac.currentTime+.025
  player=src;playing=kind
  if(kind==='record'){remember();recording=true;historyKey=false;armed=t0;active=null;refresh()}
  src.onended=()=>{if(player===src)stop()}
  src.start(t0)
  if(kind==='record'){
   backing(true).then(samples=>{
    if(player!==src||!samples)return
    const track=ac.createBufferSource()
    track.buffer=playBuffer(samples,doc.seconds)
    const when=Math.max(t0,ac.currentTime+.005)
    if(when-t0>=doc.seconds)return
    backingPlayer=track
    track.connect(ac.destination)
    track.start(when,when-t0)
   }).catch(e=>{if(player===src)status('Recording without backing. '+e.message)})
  }
  status(kind==='record'?'Play now. Your first note starts a fresh pass.':'Playing '+({original:'the original',solo:'the melody alone',mix:'with the other tracks'})[kind])
  function tick(){
   if(player!==src)return
   head=Math.max(0,ac.currentTime-t0)%doc.seconds
   const frame=round(head)
   if(!drag&&!panning&&(frame<view||frame>=view+span)){
    view=clamp(Math.round(frame-.08*span),0,round(doc.seconds)-span)
   }
   paint();requestAnimationFrame(tick)
  }
  tick()
 }
 for(const k of ['Original','Solo','Mix','Record'])$('m'+k).onclick=guard(()=>listen(k.toLowerCase()))
 $('mStop').onclick=stop
 $('mLoop').onchange=()=>{if(player&&!recording)player.loop=$('mLoop').checked}
 function beginNote(hz,force,hand){
  if(busy)return
  endNote();hz=validHz(hz);monitor(hz,force,hand)
  status(fmt(hz)+' Hz · '+fmt(cents(hz))+'¢   /   '+(recording?'Recording':'Pitch preview'))
  if(!recording)return
  const at=Math.max(0,ac.currentTime-armed)
  if(at>doc.seconds-.025)return
  if(!historyKey){doc.notes=[];historyKey=true}
  active={at,dur:.01,hz,force,points:[[0,0,1]],...(hand?{hand:[[0,...hand]]}:{})}
 }
 function endNote(){
  release()
  if(!active)return
  const {points,...n}=active
  n.dur=clamp(ac.currentTime-armed-n.at,.01,doc.seconds-n.at)
  if(n.hand)n.hand=n.hand.filter(p=>p[0]<n.dur).map(([t,x,y])=>[t/n.dur,x,y])
  if(points.length>1)n.curve=points.filter(p=>p[0]<n.dur).map(([t,c,v])=>[t/n.dur,c,v])
  if(doc.notes.length&&doc.notes.at(-1).at+doc.notes.at(-1).dur>n.at)doc.notes.at(-1).dur=n.at-doc.notes.at(-1).at
  doc.notes=doc.notes.filter(n=>n.dur>=.005)
  doc.notes.push(n);idx=doc.notes.length-1;active=null;fit();refresh()
 }
 function touch(e){
  const r=ribbon.getBoundingClientRect()
  const [left,right]=ribbonRange()
  const c=clamp((e.clientX-r.left)/r.width,0,1)*(right-left)+left
  return [validHz(freq(snap(c))),clamp((r.bottom-e.clientY)/r.height+.22,.25,1.15)]
 }
 ribbon.onpointerdown=e=>{ribbon.setPointerCapture(e.pointerId);beginNote(...touch(e))}
 ribbon.onpointermove=e=>{
  if(!ribbon.hasPointerCapture(e.pointerId)||!live)return
  const [hz,v]=touch(e);monitor(hz,v)
  if(active){
   const dt=ac.currentTime-armed-active.at
   if(dt>active.points.at(-1)[0]+.012)active.points.push([dt,1200*Math.log2(hz/active.hz),Math.min(4,v/active.force)])
  }
  status(fmt(hz)+' Hz · '+fmt(cents(hz))+'¢')
 }
 ribbon.onpointerup=ribbon.onlostpointercapture=ribbon.onpointercancel=endNote
 let keyHeld=''
 dialog.onkeydown=e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.target.closest('input:not([type=range]),select'))return
  const key=e.key.toLowerCase(),k=keys.indexOf(key)
  if(k>=0&&key.length===1){
   e.preventDefault()
   const hz=tonic*ratios[k]
   if(Math.abs(validHz(hz)-hz)>.001)return status('Key outside the instrument range. Choose a key shown on the ribbon.')
   if(!e.repeat){keyHeld=key;beginNote(hz,doc.patch?.force??.76)}
  }
  else if(e.code==='Space'){e.preventDefault();if(!e.repeat)$('mMix').click()}
  else if(key==='backspace'||key==='delete'){e.preventDefault();$('mDelete').click()}
 }
 dialog.onkeyup=e=>{if(e.key.toLowerCase()===keyHeld){keyHeld='';endNote()}}
 window.addEventListener('blur',()=>{if(dialog.open)endNote()})
 function atEvent(e){
  const r=plot.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top
  const a=axis()
  return {x,y,t:a.at(x),c:a.pitch(y)}
 }
 function trace(v){
  const n=current(),u=clamp((v.t-n.at)/n.dur,0,1)
  const k=clamp(Math.round(u*drag.size),0,drag.size)
  const axisId=tool==='Bend'?1:2
  const value=tool==='Bend'?clamp(cents(validHz(freq(v.c)))-cents(n.hz),-2400,2400):clamp((plot.clientHeight-v.y)/(plot.clientHeight-22)*1.3/Math.max(.05,n.force),0,4)
  const old=drag.last??k
  const v0=n.curve[old][axisId]
  for(let j=Math.min(k,old);j<=Math.max(k,old);j++)n.curve[j][axisId]=old===k?value:v0+(value-v0)*(j-old)/(k-old)
  drag.last=k
  monitor(n.hz*2**(n.curve[k][1]/1200),Math.min(1.3,n.force*n.curve[k][2]),n.hand?.[0]?.slice(1),n.method,n.voicing)
 }
 plot.onpointerdown=e=>{
  if(busy||recording||e.button!==0||drag)return
  stop()
  const v=atEvent(e),a=axis()
  if(v.x<50)return
  let hit=doc.notes.findIndex(n=>v.t>=n.at&&v.t<n.at+n.dur)
  if(hit<0)hit=doc.notes.findIndex(n=>v.x>=a.x(n.at)-2&&v.x<=a.x(n.at+n.dur)+3)
  if(hit<0&&tool!=='Draw'){idx=-1;refresh();status('Choose Draw to add a note in this gap.');return}
  plot.setPointerCapture(e.pointerId)
  remember()
  if(tool==='Draw'){
   drag={v,before:doc.notes,hz:freq(snap(v.c))}
   plot.onpointermove(e);return
  }
  idx=hit;const n=current()
  drag={v,t:n.at,hz:n.hz,resize:Math.abs(v.x-a.x(n.at+n.dur))<8}
  if(tool==='Bend'||tool==='Shape'){
   drag.size=clamp(Math.round(n.dur*70),20,800)
   n.curve=Array.from({length:drag.size+1},(_,i)=>[i/drag.size,...sample(n,i/drag.size)])
   trace(v)
  }else monitor(n.hz,n.force,n.hand?.[0]?.slice(1),n.method,n.voicing)
  refresh();status(fmt(n.hz)+' Hz · '+fmt(cents(n.hz))+'¢')
 }
 plot.onpointermove=e=>{
  if(!drag)return
  const v=atEvent(e)
  if(tool==='Draw'){
   const at=Math.min(doc.seconds-.02,Math.min(v.t,drag.v.t))
   const n={at,dur:Math.min(doc.seconds-at,Math.max(.02,Math.abs(v.t-drag.v.t),Math.abs(v.x-drag.v.x)<3?Math.min(.25,span/rate/4):0)),hz:validHz(drag.hz),force:doc.patch?.force??.8,join:false}
   doc.notes=insert(drag.before,n);idx=doc.notes.indexOf(n);monitor(n.hz,n.force,n.hand?.[0]?.slice(1),n.method,n.voicing)
  }else if(tool==='Select'){
   const n=current(),dt=v.t-drag.v.t
   const hz=Math.abs(v.y-drag.v.y)<2?drag.hz:freq(snap(cents(drag.hz)+v.c-drag.v.c))
   move(doc.notes,n,drag.resize?v.t:drag.t+dt,validHz(hz),doc.seconds,drag.resize)
   monitor(n.hz,n.force,n.hand?.[0]?.slice(1),n.method,n.voicing)
  }else trace(v)
  refresh();status(fmt(current().hz)+' Hz · '+fmt(current().dur)+' s')
 }
 plot.onpointerup=plot.onlostpointercapture=plot.onpointercancel=()=>{
  if(!drag)return
  drag=null;release();refresh()
 }
 function change(fn,refit=false){
  if(recording||busy)return
  stop();remember()
  try{fn();if(doc.notes.some(n=>!Number.isFinite(n.hz)||Math.abs(validHz(n.hz)-n.hz)>.001))throw Error('Outside this instrument’s range. Change the pitch of individual notes.');if(refit)fit();refresh();status('Changed · Space to hear it with the other tracks.')}
  catch(err){rewind(undo,redo);redo=[];refresh();status(err.message)}
 }
 for(const [id,fn] of Object.entries({
   Pitch:(n,v)=>n.hz=v,Cents:(n,v)=>n.hz=freq(v),
   At:(n,v)=>move(doc.notes,n,v,n.hz,doc.seconds,false),
   Dur:(n,v)=>move(doc.notes,n,n.at+v,n.hz,doc.seconds,true),
   Force:(n,v)=>n.force=v,Vib:(n,v)=>n.vibrato=v,Join:(n,v)=>n.join=!!v
 })){
   const el=$('m'+id)
   el.onchange=()=>{
    const val=id==='Join'?el.checked:el.valueAsNumber
    if(id!=='Join'&&!Number.isFinite(val))return refresh()
    change(()=>fn(current(),val),['Pitch','Cents'].includes(id))
   }
 }
 $('mVoice').onchange=e=>{
  const key=e.target.value,v=models[voiceID(key)]
  let factor=1
  change(()=>{
   doc.voice=v?key:+key;doc.patch=v?setting(v):undefined
   doc.name=voices[key]+' · Variation'
   const low=v?v.root/2:35,high=v?v.root*2:2400
   if(doc.notes.length){
    const min=Math.min(...doc.notes.map(n=>n.hz)),max=Math.max(...doc.notes.map(n=>n.hz))
    if(!(min>0&&Number.isFinite(max)))throw Error('Invalid pitch.')
    if(min<low)factor=2**Math.ceil(Math.log2(low/min))
    if(max*factor>high)factor=2**Math.floor(Math.log2(high/max))
    if(min*factor<low)throw Error('This line spans more than the available register.')
   }
   for(const n of doc.notes){n.hz*=factor;delete n.method;delete n.hand;delete n.voicing}
  },true)
  if(factor!==1&&String(doc.voice)===key)status('Moved the line by '+Math.log2(factor)+' octave(s) to fit this instrument.')
 }
 $('mDelete').onclick=()=>change(()=>{doc.notes.splice(idx,1);idx=Math.min(doc.notes.length-1,idx)})
 $('mClear').onclick=()=>change(()=>{doc.notes=[];idx=-1;mode('Draw')})
 $('mUp').onclick=()=>change(()=>shift(doc.notes,1200),true)
 $('mDown').onclick=()=>change(()=>shift(doc.notes,-1200),true)
 $('mFile').onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify({...doc,format:'montage.melody.1',at:doc.a/rate},null,2)],{type:'application/json'}))
  a.download='Montage-melody.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 }
 function close(){
  if(busy)return
  stop()
  if(dialog.hasAttribute('data-unsaved')&&!confirm('Leave this melody without keeping it? Save draft keeps it in Melodies.'))return
  dialog.close()
 }
 dialog.oncancel=e=>{
  e.preventDefault()
  if(dialog.classList.contains('enlarged'))fullScore(false)
  else close()
 }
 $('mExit').onclick=close
 $('mHands').onclick=()=>{
  const {a,row,seconds}=doc
  close()
  if(!dialog.open)host.perform({a,row,b:a+round(seconds)})
 }
 $('mDraft').onclick=guard(async()=>{
  stop()
  const {id,project}=host.current()
  const name=prompt('Save a melody draft',doc.name)
  if(!name?.trim())return
  const data={...doc,name:name.trim(),piece:id,at:doc.a/rate,trackId:project.rows[doc.row]?.trackId??null}
  if(lab()&&!host.hasLibrary){
   // A running pre-library server validates only the three original voice IDs.
   // Save a full editable document in the local project until it is restarted.
   host.session.sketches??=[]
   host.session.sketches.unshift({...clone(data),id:crypto.randomUUID().replaceAll('-',''),source:'Montage'})
   await host.save()
  }else await post('./melody-draft',data)
  dirty=false;dialog.close();await update()
  host.msg('Draft saved in Melodies. Arrangement unchanged.')
 })
 async function storeTake(line,x,asLayer,name,events,notice,envelope){
   const frames=x.length/2
   const piece=host.hasLibrary?'take':'07'
   const meta={piece,project:host.current().id,instrument:name,rate,frames,melody:line,events}
   const data=new TextEncoder().encode(JSON.stringify(meta)),h=new Uint8Array(4)
   new DataView(h.buffer).setUint32(0,data.length,true)
   const r=await fetch('./take',{method:'POST',headers:{'content-type':'application/octet-stream'},body:new Blob([h,data,x])})
   const result=await r.json()
   if(!r.ok)throw Error(result.error)
   const peaks=[]
   for(let i=0;i<x.length;i+=4800){
    let peak=0
    for(let j=i;j<Math.min(x.length,i+4800);j++)peak=Math.max(peak,Math.abs(x[j]))
    peaks.push(peak)
   }
   const high=Math.max(...peaks)||1
   const wave=peaks.map(v=>Math.round(255*(v/high)**.57).toString(16).padStart(2,'0')).join('')
   if(!host.commit(pr=>{
    const range=place(pr,line,result.key,wave,asLayer,name,piece)
    if(envelope&&!asLayer){
     const kept=pr.rows[range.row].clips.find(c=>c.take===result.key)
     Object.assign(kept,envelope)
    }
    return range
   },notice))throw Error('Could not insert the take.')
 }
 async function keep(asLayer){
  if(busy)return
  if(!asLayer&&round(doc.seconds)>round(maximum()))throw Error('The next clip is in the way. Keep this as a layer instead.')
  stop();busy=true
  const controls=Array.from(dialog.querySelectorAll('input,button,select'))
  try{
   controls.forEach(el=>el.disabled=true)
   status('Rendering the instrument and saving the editable notes…')
   const x=await rendered()
   const frames=x.length/2
   if(!asLayer&&host.current().project.rows[doc.row].clips.length){
    const pr=host.current().project
    const row={...pr.rows[doc.row],gain:0,solo:false,mute:false}
    const size=Math.min(frames,pr.length-doc.a)
    const raw=size>0?new Float32Array(await (await post('./backing',{project:{...pr,rows:[row]},start:doc.a,size})).arrayBuffer()):[]
    const width=Math.min(Math.floor(frames/2),576)
    for(let i=0;i<width;i++){
     const w=.5-.5*Math.cos(Math.PI*i/width)
     for(const j of [i,frames-1-i])for(const k of [2*j,2*j+1])x[k]=x[k]*w+(raw[k]||0)*(1-w)
    }
   }
   const events=doc.notes.map(n=>({frame:Math.min(frames-1,round(n.at)),hz:n.hz}))
   await storeTake(doc,x,asLayer,voices[doc.voice],events,'Melody kept · Use Play / edit on its track to reopen the notes.')
   dialog.close()
  }finally{busy=false;controls.forEach(el=>el.disabled=false);refresh()}
 }
 $('mKeep').onclick=guard(()=>keep(false))
 $('mLayer').onclick=guard(()=>keep(true))
 const sizeObserver=new ResizeObserver(()=>{if(dialog.open){paint();drawRibbon()}})
 sizeObserver.observe(plot);sizeObserver.observe(ribbon)
 function target(item,a){
  const rows=host.current().project.rows
  if(Object.hasOwn(item,'trackId'))return item.trackId?rows.findIndex(r=>r.trackId===item.trackId):-1
  return rows.findIndex(r=>r.clips.some(c=>sourceKey(c)===item.voice&&c.at<=a&&a<c.at+c.len))
 }
 function reconnect(){
  if(!dialog.open||!doc.imported)return
  stop();doc.row=target(doc,doc.a);refresh()
 }
 function receive(item){
  if(!host.exists(item.piece))return host.msg('This draft belongs to an unavailable arrangement.',true)
  if(host.current().id!==item.piece)host.open(item.piece)
  const a=round(item.at)
  const row=target(item,a)
  show({...item,row,a,imported:true},true)
 }
 async function update(){
  items=[...(host.session.sketches??[]),...await get('./melodies')]
  $('deliveries').textContent='Melodies'+(items.length?' · '+items.length:'')
  $('deliveries').hidden=false
 }
 $('deliveries').onclick=async()=>{
  await update()
  const box=$('body')
  box.replaceChildren()
  const h=document.createElement('h2');h.textContent='Melodies';box.append(h)
  const info=document.createElement('p')
  info.textContent='Drafts from chat and Montage. Open one to hear it in its piece before deciding what to keep.'
  box.append(info)
  for(const item of items){
   const b=document.createElement('button');b.className='mItem'
   const name=document.createElement('strong');name.textContent=item.name
   const detail=document.createElement('span');detail.textContent=[voices[item.voice],item.source,time(round(item.at)),item.notes.length+' notes'].join('  ·  ')
   b.append(name,detail);box.append(b)
   b.onclick=()=>{$('modal').close();receive(item)}
  }
  $('modal').showModal()
 }
 return {edit,add,has,reconnect,async start(delivery){
  loadMixes()
  await update()
  const item=items.find(x=>x.id===delivery)
  if(item)receive(item)
  else if(delivery)host.msg('Draft not found. Open Melodies to see available drafts.',true)
  window.addEventListener('focus',()=>update().catch(()=>{}))
 }}
}

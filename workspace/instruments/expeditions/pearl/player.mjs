import {dial} from './face.mjs'
export function mount(root,{context,onAudio,onStop,worklet=new URL('./worklet.mjs',import.meta.url)}={}){
const $=id=>root.getElementById(id)
const body=root.querySelector('.basin')||document.body
const listeners=new AbortController()
const listen=(target,name,fn)=>target.addEventListener(name,fn,{signal:listeners.signal})
const canvas=$('bowl'),paint=dial(canvas)
let ctx=context,node,loading,waiting,queue=[],serial=0,drag=null,stream=null,study=false
const holdMs=280
let mallet=false
const aim={x:0,y:0,kind:0,hit:null,hover:false}
const heads=[...root.querySelectorAll('.heads button')]
let frame=null,state,tx=0,ty=0
const initial=()=>{state=new Float32Array(32);state.set([0,0,-.16,-.2,0,-1]);tx=ty=0;draw()}
function draw(){
  if(frame!=null)return
  frame=requestAnimationFrame(()=>{
    frame=null
    paint(state,!node,mallet?aim:null)
    const [x,y,,,flow,t]=state,n=(state.length-32)/4
    const tilt=Math.hypot(x,y)
    $('count').textContent=n+(n===1?' pearl':' pearls')
    $('slope').textContent=(Math.atan(tilt*.41)*180/Math.PI).toFixed(1)+'° tilt'
    $('bearing').textContent=tilt<.003?'Level':['East','SE','South','SW','West','NW','North','NE'][(8+Math.round(Math.atan2(y,x)*4/Math.PI))%8]
    $('pour').classList.toggle('active',flow>0)
    $('time').textContent=t<0?'16 s':Math.ceil(16-t)+' s'
    $('studyText').textContent=t<0?'Play marble study':'Stop study'
    $('study').style.setProperty('--progress',Math.max(0,100*t/16)+'%')
    study=t>=0
    if(node){
      const message=study?'Study':mallet?'Live':n===242?'Cup empty':flow?'Pouring':'Live'
      if($('status').textContent!==message)$('status').textContent=message
    }
  })
}
initial()
listen(window,'resize',draw)
function stop(){
  if(onStop?.())return
  cancelGestures()
  serial++;queue=[]
  if(node){node.disconnect();node.port.postMessage({op:'stop'});node.port.onmessage=null;node=null}
  study=false;aim.hit=null
  $('status').textContent='At rest'
  body.classList.remove('playing')
  initial()
}
async function send(data){
  if(waiting&&data.op!=='prepare'&&data.op!=='record'){waiting.push(data);return}
  if(node){node.port.postMessage(data);if(ctx.state!=='running')ctx.resume();return}
  queue.push(data)
  if(queue.length>1)return
  const id=serial
  try{
    if(!ctx)ctx=new AudioContext({latencyHint:'interactive'})
    loading??=ctx.audioWorklet.addModule(worklet)
    $('status').textContent='Opening'
    await Promise.all([ctx.resume(),loading])
    if(id!==serial)return
    node=new AudioWorkletNode(ctx,'basin',{numberOfInputs:0,outputChannelCount:[2]})
    node.port.onmessage=e=>{
      if(e.data.op==='audio'||e.data.op==='event'){onAudio?.(e.data);return}
      state=e.data;draw()
    }
    node.onprocessorerror=()=>{onAudio?.({op:'error'});stop();$('status').textContent='Audio reset'}
    node.connect(ctx.destination)
    body.classList.add('playing')
    for(const cmd of queue)node.port.postMessage(cmd)
    queue=[]
  }catch(e){
    if(id!==serial)return
    console.error(e);stop();loading=null
    $('status').textContent='Use localhost for audio'
  }
}
const height=()=>.008+.75*(+$('height').value/100)
function adjust(){
  for(const id of ['height','rate','force']){
    const el=$(id)
    el.style.setProperty('--fill',100*(el.value-el.min)/(el.max-el.min)+'%')
  }
  $('showForce').textContent=$('force').value+'%'
  $('showHeight').textContent=$('height').value+'%'
  $('showRate').textContent=$('rate').value+' / s'
  if(stream?.active)updateStream()
}
$('force').oninput=$('rate').oninput=$('height').oninput=adjust
adjust()
function updateStream(){
  send({op:'pour',flow:+$('rate').value,height:height()})
}
function startStream(owner,active=false){
  if(mallet||stream)return
  stream={owner,active}
  if(active){updateStream();return}
  drop()
  stream.timer=setTimeout(()=>{
    stream.active=true
    updateStream()
  },holdMs)
}
function endStream(owner){
  if(!stream||stream.owner!==owner)return
  clearTimeout(stream.timer)
  if(stream.active)send({op:'pour',flow:0,height:height()})
  stream=null
}
function cancelDrag(){
  if(!drag)return
  clearTimeout(drag.timer)
  endStream(drag)
  drag=null
}
function cancelGestures(){
  cancelDrag()
  endStream(stream?.owner)
}
function tilt(x,y){
  const s=Math.max(1,Math.hypot(x,y))
  tx=x/s;ty=y/s
  send({op:'tilt',x:tx,y:ty})
}
function drop(x,y){
  send({op:'tap',x,y,height:height()})
}
function lift(){
  cancelGestures()
  if(node||queue.length)send({op:'empty'})
}
function setMode(value){
  if(mallet===value)return
  cancelGestures()
  mallet=value
  $('marbles').setAttribute('aria-pressed',!value)
  $('mallet').setAttribute('aria-pressed',value)
  for(const id of ['feed','how','pour'])$(id).hidden=value
  for(const id of ['strikers','strike','strikeHow'])$(id).hidden=!value
  canvas.setAttribute('aria-describedby',value?'strikeHow keys':'how keys')
  canvas.setAttribute('aria-label',value?'Click the bronze or press Space to strike. Drag the outer ring to tilt.':'Bronze basin. Tap to drop, hold to pour, drag to tilt.')
  canvas.classList.toggle('mallet',value)
  canvas.classList.toggle('aiming',value&&aim.hover)
  aim.hit=null
  draw()
}
function choose(kind){
  aim.kind=kind
  heads.forEach((b,i)=>b.setAttribute('aria-pressed',i===kind))
  draw()
}
let flashTimer
function strike(){
  const {x,y,kind}=aim,force=Number($('force').value)/100
  send({op:'hit',x,y,kind,force})
  aim.hit={x,y,force,start:performance.now()}
  $('strike').classList.add('active')
  clearTimeout(flashTimer)
  flashTimer=setTimeout(()=>$('strike').classList.remove('active'),100)
  draw()
}
$('marbles').onclick=()=>setMode(false)
$('mallet').onclick=()=>setMode(true)
heads.forEach((b,i)=>b.onclick=()=>choose(i))
$('strike').onclick=strike
$('stop').onclick=stop
$('study').onclick=()=>{
  if(study){stop();return}
  stop()
  setMode(false)
  send({op:'study'})
}
$('level').onclick=()=>tilt(0,0)
$('lift').onclick=lift
const hold=$('pour')
hold.onpointerdown=e=>{
  if(e.button!==0)return
  e.preventDefault()
  hold.setPointerCapture(e.pointerId)
  startStream(e.pointerId)
}
hold.onlostpointercapture=hold.onpointerup=hold.onpointercancel=e=>endStream(e.pointerId)
hold.oncontextmenu=canvas.oncontextmenu=e=>e.preventDefault()
function point(e){
  const rect=canvas.getBoundingClientRect()
  return [(e.clientX-rect.left-rect.width/2)*960/(339*rect.width),(e.clientY-rect.top-rect.height/2)*960/(339*rect.width)]
}
function inlet(x,y){
  const s=Math.max(1,Math.hypot(x,y)/.94)
  return {x:x/s,y:y/s}
}
function aimAt(x,y){
  const d=Math.hypot(x,y)
  aim.hover=d<=1
  if(aim.hover){
    aim.x=x/Math.max(1,d);aim.y=y/Math.max(1,d)
  }
  canvas.classList.toggle('aiming',mallet&&aim.hover&&!drag)
  if(mallet)draw()
  return aim.hover
}
canvas.onpointerleave=()=>{aim.hover=false;canvas.classList.remove('aiming');draw()}
canvas.onpointerdown=e=>{
  if(e.button!==0)return
  const [x,y]=point(e)
  if(mallet){
    e.preventDefault()
    canvas.focus({preventScroll:true})
    if(aimAt(x,y)){strike();return}
  }
  // A drag that starts outside the bronze owns the tilt until release.
  // A second finger can still strike the bronze while the first steers.
  if(drag||(!mallet&&Math.hypot(x,y)>1.4))return
  canvas.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,x,y,moved:false,tx:study?state[6]:tx,ty:study?state[7]:ty}
  if(!mallet&&!stream&&Math.hypot(x,y)<=1){
    const press=drag
    press.timer=setTimeout(()=>{
      if(drag!==press||stream||press.moved)return
      const pos=inlet(press.x,press.y)
      drop(pos.x,pos.y)
      startStream(press,true)
    },holdMs)
  }
}
canvas.onpointermove=e=>{
  const [x,y]=point(e)
  aimAt(x,y)
  if(drag?.id!==e.pointerId)return
  if(stream?.owner===drag){
    send({op:'inlet',...inlet(x,y)})
    return
  }
  const dx=x-drag.x,dy=y-drag.y
  if(!drag.moved&&Math.hypot(dx,dy)<.037)return
  clearTimeout(drag.timer)
  drag.moved=true
  tilt(drag.tx+dx*1.4,drag.ty+dy*1.4)
}
canvas.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return
  if(!mallet&&!drag.moved&&stream?.owner!==drag){
    const pos=inlet(drag.x,drag.y)
    drop(pos.x,pos.y)
  }
  cancelDrag()
  if(mallet)aimAt(...point(e))
}
canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(e.pointerId===drag?.id)cancelDrag()}
listen(window,'blur',cancelGestures)
listen(document,'visibilitychange',()=>{if(document.hidden)cancelGestures()})
listen(window,'keydown',e=>{
  if(e.metaKey||e.altKey||e.ctrlKey)return
  if(e.key==='Escape'){if(root===document)stop();return}
  if(e.code==='KeyM'){
    if(!e.repeat)setMode(!mallet)
    return
  }
  if(mallet&&/^[1-4]$/.test(e.key)){choose(Number(e.key)-1);return}
  if(e.code==='Space'&&mallet){
    e.preventDefault()
    if(!e.repeat)strike()
    return
  }
  if(e.code==='Space'||(e.key==='Enter'&&e.target===hold)){
    e.preventDefault();if(!e.repeat)startStream(e.code);return
  }
  if(e.key.startsWith('Arrow')&&e.target.tagName!=='INPUT'){
    e.preventDefault()
    const dx=(e.key==='ArrowRight')-(e.key==='ArrowLeft')
    const dy=(e.key==='ArrowDown')-(e.key==='ArrowUp')
    tilt((study?state[6]:tx)+dx*.07,(study?state[7]:ty)+dy*.07)
  }
  if(!e.repeat){
    if(e.code==='KeyD'&&!mallet)drop()
    if(e.code==='KeyL')tilt(0,0)
    if(e.code==='KeyX')lift()
  }
})
listen(window,'keyup',e=>endStream(e.code))
listen(window,'pagehide',stop)
return {
  send, cancelGestures, stop, ready:()=>!!node,
  arm(){waiting=[]},
  release(){
    const pending=waiting
    waiting=null
    for(const gesture of pending||[])send(gesture)
  },
  destroy(){
    listeners.abort()
    stop()
    clearTimeout(flashTimer)
    if(frame!=null)cancelAnimationFrame(frame)
    if(!context)ctx?.close()
  }
}
}

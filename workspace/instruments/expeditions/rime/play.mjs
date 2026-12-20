import {floes} from './floes.mjs'

const by=id=>document.getElementById(id)
const canvas=by('ice'),draw=floes(canvas)
let ctx,node,ready,pending=[],pointer=null,held=false,travel=false,studying=false
let x=.28,y=.36,keys='',view={},last=0,dirty=true,problem=''
const clamp=v=>Math.max(0,Math.min(1,v))
const mark=(name,on)=>by(name).setAttribute('aria-pressed',String(on))
const through=()=>by('through').valueAsNumber/100
const water=()=>by('water').valueAsNumber/100
function paint() {
  mark('hold',held)
  mark('drift',travel)
  mark('demo',studying)
  by('load').style.top=(4+y*92)+'%'
  by('load').textContent=Math.round(y*100)+'%'
  by('status').textContent=problem||(studying?'Study · '+Math.min(16,Math.floor(view.time||0))+' / 16 s':
    travel&&held?'Pinned · Drifting':travel?'Drifting · Tap Drift to release':held?'Pinned · Tap Pin to release':
    pointer!==null||keys?'Hold steady to build stress':'Touch the ice · Drag down for pressure')
  draw({...view,tide:view.tide??water(),x,y,down:pointer!==null||keys||held||travel||studying&&view.down})
}
function animate(t) {
  if(dirty&&t-last>26) {
    paint()
    dirty=false
    last=t
  }
  requestAnimationFrame(animate)
}
new ResizeObserver(()=>dirty=true).observe(canvas)
requestAnimationFrame(animate)
function stop() {
  if(node){node.port.onmessage=null;node.disconnect();node.port.close()}
  if(ctx)ctx.close().catch(()=>{})
  ctx=node=ready=null
  held=travel=studying=false
  pointer=null;keys='';view={};pending=[];dirty=true
}
function failure() {
  stop()
  problem='Audio unavailable · Open via localhost and retry'
}
function start() {
  if(ctx) {
    if(ctx.state==='suspended')ctx.resume().catch(failure)
    return
  }
  problem=''
  try {
    const ac=ctx=new AudioContext({latencyHint:'interactive'})
    ready=Promise.all([ac.resume(),ac.audioWorklet.addModule('./processor.mjs')]).then(()=>{
      if(ctx!==ac)return
      node=new AudioWorkletNode(ac,'shelf',{outputChannelCount:[2],processorOptions:{playStudy:studying,dive:water(),through:through()}})
      node.onprocessorerror=()=>{if(ctx===ac)failure()}
      node.port.onmessage=({data})=>{
        if(ctx!==ac)return
        view=data
        if(studying) {
          by('water').value=Math.round(data.dive*100)
          studying=data.study
        }
        if((travel||studying)&&pointer===null&&!keys){x=data.x;y=data.y}
        dirty=true
      }
      node.connect(ac.destination)
      for(const e of pending)node.port.postMessage(e)
      pending=[]
    }).catch(()=>{if(ctx===ac)failure()})
  } catch {failure()}
}
function send(e) {
  dirty=true
  studying=false
  if(node)node.port.postMessage(e)
  else if(ready)pending.push(e)
}
function finger() {
  const down=pointer!==null||!!keys||held||travel
  if(down)start()
  send({type:'finger',x,y,down,drift:travel&&pointer===null&&!keys})
}
function move(e) {
  if(pointer!==e.pointerId)return
  const r=canvas.getBoundingClientRect()
  x=clamp((e.clientX-r.left)/r.width)
  y=clamp((e.clientY-r.top)/r.height)
  finger()
}
canvas.onpointerdown=e=>{
  if(e.button!==0||pointer!==null)return
  pointer=e.pointerId
  canvas.setPointerCapture(pointer)
  move(e)
}
canvas.onpointermove=move
canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{
  if(e.pointerId!==pointer)return
  pointer=null
  finger()
}
by('hold').onclick=()=>{held=!held;finger()}
by('drift').onclick=()=>{travel=!travel;finger()}
by('calve').onclick=()=>{start();send({type:'break',x})}
by('demo').onclick=()=>{
  const play=!studying
  stop()
  if(play){studying=true;start()}
}
by('stop').onclick=stop
by('water').oninput=()=>{
  if(studying)finger()
  send({type:'water',dive:water()})
}
by('through').oninput=()=>{
  by('amount').value=by('through').value+'%'
  node?.port.postMessage({type:'through',amount:through()})
}
by('help').onclick=()=>by('guide').showModal()
by('close').onclick=()=>by('guide').close()
const notes='asdfghjkl'
window.onkeydown=e=>{
  if(e.metaKey||e.ctrlKey||e.altKey)return
  if(e.key==='Escape'){stop();return}
  if(by('guide').open)return
  const k=e.key.toLowerCase()
  if(k==='arrowdown'||k==='arrowup') {
    if(e.target.tagName==='INPUT')return
    e.preventDefault();y=clamp(y+(k==='arrowdown'?.05:-.05));finger()
  }
  if(e.repeat)return
  if(notes.includes(k)){
    keys=k;x=(notes.indexOf(k)+.5)/notes.length;finger()
  }
  if(k==='p')by('hold').click()
  if(k==='t')by('drift').click()
  if(k===' '){e.preventDefault();by('calve').click()}
}
window.onkeyup=e=>{if(e.key.toLowerCase()===keys){keys='';finger()}}
window.onblur=()=>{if(keys||pointer!==null){keys='';pointer=null;finger()}}
document.onvisibilitychange=()=>{if(document.hidden)stop()}

import { apparatus } from './scene.mjs'
const canvas=document.querySelector('canvas')
const output=document.querySelector('output')
const progress=document.querySelector('progress')
const tune=document.querySelector('input')
const amount=document.querySelector('#amount')
const demo=document.querySelector('#study')
let session,contact,keyboard=false,pos=[.5,.26],last={},aim=false
let pending=false
function paint(){
  pending=false
  apparatus(canvas,last,aim&&!contact&&!last.elapsed?pos:null)
  progress.value=last.elapsed||0
}
function schedule(){
  if(!pending)requestAnimationFrame(paint)
  pending=true
}
new ResizeObserver(schedule).observe(canvas)
function stop(text='Touch the oil to begin'){
  const s=session
  session=null
  if(s){
    s.node?.disconnect()
    s.context.close().catch(()=>{})
  }
  contact=null
  keyboard=false
  output.textContent=text
  last={}
  schedule()
}
function send(data){
  try{
    if(!session){
      const context=new AudioContext({latencyHint:'interactive'})
      const s=session={context}
      s.ready=Promise.all([context.resume(),context.audioWorklet.addModule('./processor.mjs')]).then(()=>{
        if(s!==session)return
        const node=s.node=new AudioWorkletNode(context,'induction',{numberOfInputs:0,outputChannelCount:[2]})
        node.onprocessorerror=()=>{if(s===session)stop('Audio interrupted · tap to restart')}
        node.port.onmessage=({data})=>{
          if(s!==session)return
          last=data
          output.textContent=data.elapsed?'Study · '+data.elapsed.toFixed(1)+' s · touch to take over':
            data.on?(data.charge>.5?'Singing crest':data.energy>.65?'Shear':'Contact'):
            data.energy>.02?'Drifting':'Touch the oil to begin'
          schedule()
        }
        node.connect(context.destination)
        node.port.postMessage(+tune.value)
      }).catch(()=>{if(s===session)stop('Use a recent browser on localhost or HTTPS')})
    }
    const s=session
    if(s.context.state==='suspended')s.context.resume()
    s.ready.then(()=>{if(s===session)s.node.port.postMessage(data)})
  }catch{stop('Audio unavailable · use localhost or HTTPS')}
}
const clamp=x=>Math.min(1,Math.max(0,x))
function locate(ev){
  const {left,top,width,height}=canvas.getBoundingClientRect()
  pos=[clamp(((ev.clientX-left)/width-.11)/.78),clamp((.895-(ev.clientY-top)/height)/.77)]
}
canvas.onpointerdown=e=>{
  if(contact!=null||keyboard||e.button!==0)return
  contact=e.pointerId
  canvas.setPointerCapture(contact)
  canvas.focus({preventScroll:true})
  locate(e)
  send(pos)
}
canvas.onpointermove=e=>{
  if(e.pointerId===contact){
    locate(e);send(pos)
  }else if(contact==null&&!keyboard&&e.pointerType==='mouse'){
    locate(e);aim=true;schedule()
  }
}
canvas.onpointerleave=()=>{aim=false;schedule()}
canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{
  if(e.pointerId===contact){contact=null;aim=false;send([])}
}
canvas.onkeydown=e=>{
  if(contact!=null)return
  if(e.code==='Space'){
    e.preventDefault()
    if(!keyboard){keyboard=true;aim=false;send(pos)}
  }else if(e.key.startsWith('Arrow')){
    e.preventDefault()
    let [x,y]=pos, d=e.shiftKey?.12:.033
    pos=[clamp(x+(e.key==='ArrowRight'?d:e.key==='ArrowLeft'?-d:0)),
         clamp(y+(e.key==='ArrowUp'?d:e.key==='ArrowDown'?-d:0))]
    if(keyboard)send(pos)
    else{aim=true;schedule()}
  }
}
function lift(){if(keyboard){keyboard=false;send([])}}
canvas.onkeyup=e=>{if(e.code==='Space')lift()}
canvas.onblur=lift
function shift(x){
  tune.value=x
  const n=+tune.value
  amount.textContent=(n>0?'+':'')+n+' st'
  if(session)send(n)
}
tune.oninput=()=>shift(tune.value)
tune.ondblclick=()=>shift(0)
canvas.onwheel=e=>{
  if(contact!=null||keyboard||last.elapsed){
    e.preventDefault()
    shift(+tune.value-Math.sign(e.deltaY)*.25)
  }
}
demo.onclick=()=>{stop();shift(0);send('study')}
document.querySelector('#stop').onclick=()=>stop()
window.onkeydown=e=>{
  if(e.key==='Escape')stop()
  if(e.key==='['||e.key===']')shift(+tune.value+(e.key==='['?-1:1))
  if(e.key==='0')shift(0)
}
window.onpagehide=stop.bind(null,'Touch the oil to begin')
window.onblur=()=>{if(contact!=null||keyboard)stop()}
document.onvisibilitychange=()=>{if(document.hidden)stop()}

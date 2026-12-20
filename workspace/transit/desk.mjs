const $=id=>document.getElementById(id)
const cv=$('chart'),g=cv.getContext('2d'),buttons=[...$('phrases').children]
const trio=location.pathname.startsWith('/transit/')||location.port==='8795'
const ctx=new AudioContext({sampleRate:48000}),leads=['Trace','Resolve','Guide'],ids=['Periapsis',...leads,...(trio?['Silk-Trace','Silk-Resolve']:[])],buffers={},gains={}
const fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const clamp=(v,l,h)=>Math.min(h,Math.max(l,v))
const explanations={Guide:'Your original recording over Periapsis. Lower the instruments to hear the voice alone.',Trace:'Your sung pitches, with longer holds. The amber line follows Kamancha.',Resolve:'The whole melody moves up 50 cents together. The dotted line shows the sung pitches at the new pace.'}
let mode='Trace',plucks=[],phrases,active=[],origin=0,paused=0,loop=false,part=0,ready=false,width,height,bounds,stamp=null
async function get(url){
 const res=await fetch(url)
 if(!res.ok)throw Error(url)
 return res
}
function phraseBounds(){
 const guide=mode==='Guide'
 const starts=phrases.map(p=>(guide?6+p.start:p.timing[0][1])-.2)
 return starts.map((t,i)=>[t,starts[i+1]??(guide?54.9:60)])
}
function playedAt(p,u){
 if(mode==='Guide')return u+6
 const i=p.timing.findIndex(([src])=>src>=u)
 if(i===0)return p.timing[0][1]
 const [a,x]=p.timing[i-1],[b,y]=p.timing[i]
 return x+(y-x)*(u-a)/(b-a)
}
function selectMode(next){
 if(!ready||next===mode){mode=next;mix();return}
 const retime=(mode==='Guide')!==(next==='Guide')
 const wasPlaying=active.length>0
 const t=time()
 if(retime&&wasPlaying)stop()
 const old=bounds[part]
 mode=next
 bounds=phraseBounds()
 if(retime){
   const [a,b]=bounds[part]
   paused=t<old[0]?t*a/old[0]:t>old[1]?b+(64-b)*(t-old[1])/(64-old[1]):a+(b-a)*(t-old[0])/(old[1]-old[0])
   if(wasPlaying)play(paused)
 }
 mix()
}
function time(){
 if(!active.length)return paused
 const t=Math.max(active[0].offset,ctx.currentTime-origin)
 if(!loop)return clamp(t,0,64)
 const [a,b]=bounds[part]
 return t<b?t:a+(t-a)%(b-a)
}
let wings=trio,solo=location.hash==='#periapsis',leadOnly=location.hash==='#melody'
function mix(){
 $('solo').setAttribute('aria-pressed',solo)
 $('soloLead').setAttribute('aria-pressed',leadOnly)
 $('soloLead').textContent=mode==='Guide'?'Solo voice':'Solo Kamancha'
 const silkMode=mode==='Resolve'?'Resolve':'Trace'
 if(trio){
 $('wings').setAttribute('aria-pressed',wings)
 $('ss').value=$('silk').value+'%'
 $('silkDownload').href='Swallowtail-'+silkMode+'.wav'
 $('silkDownload').textContent='Trio · '+silkMode+'.wav ↓'
 $('silkInfo').textContent= wings ? 'Swallowtail · '+silkMode+' tuning' : 'Duet · tap Silk Moth to add the plucks'
 }
 for(const id of ids){
   let value=0
   if(id==='Periapsis'&&!leadOnly)value=+$('drone').value/100
   if(id===mode&&!solo)value=+$('melody').value/100
   if(id==='Silk-'+silkMode&&wings&&!solo&&!leadOnly)value=+$('silk').value/100
   if(gains[id]){
     if(active.length)gains[id].gain.setTargetAtTime(value,ctx.currentTime,.021)
     else {gains[id].gain.cancelScheduledValues(ctx.currentTime);gains[id].gain.value=value}
   }
 }
 $('lead').firstElementChild.textContent=mode==='Guide'?'Voice':'Kamancha'
 $('ds').value=$('drone').value+'%';$('ms').value=$('melody').value+'%'
 for(const id of leads)$(id).setAttribute('aria-pressed',id===mode)
 if(ready)$('info').textContent=solo?'Periapsis alone · tap Solo Periapsis again to hear the arrangement.':explanations[mode]
 paint()
}
function stop(){
 paused=time()
 for(const {node,fade} of active){
   fade.gain.cancelScheduledValues(ctx.currentTime)
   fade.gain.setTargetAtTime(0,ctx.currentTime,.004)
   node.stop(ctx.currentTime+.035)
 }
 active=[];$('play').textContent='▶ Play';paint()
}
function play(t){
 if(!ready)return
 ctx.resume().catch(()=>$('info').textContent='Audio unavailable. Try reopening the page.')
 if(active.length)stop()
 const [a,b]=bounds[part]
 if(t>=64)t=0
 if(loop&&(t<a||t>=b))t=a
 const start=ctx.currentTime+.024
 origin=start-t
 for(const id of ids){
   const node=ctx.createBufferSource(),fade=ctx.createGain()
   if(loop){
     const buffer=buffers[id],n=Math.round((b-a)*ctx.sampleRate),from=Math.round(a*ctx.sampleRate)
     const segment=ctx.createBuffer(buffer.numberOfChannels,n,ctx.sampleRate)
     for(let ch=0;ch<buffer.numberOfChannels;ch++){
       const dst=segment.getChannelData(ch)
       dst.set(buffer.getChannelData(ch).subarray(from,from+n))
       for(let i=0;i<960;i++){
         const ramp=.5-.5*Math.cos(Math.PI*i/960)
         dst[i]*=ramp;dst[n-1-i]*=ramp
       }
     }
     node.buffer=segment;node.loop=true
   }else node.buffer=buffers[id]
   fade.gain.value=t===0?1:0;if(t!==0)fade.gain.setTargetAtTime(1,start,.006)
   node.connect(fade).connect(gains[id]);node.start(start,loop?t-a:t)
   active.push({node,fade,offset:t})
 }
 $('play').textContent='Ⅱ Pause'
}
function seek(t,autoplay=false){
 if(!ready)return
 const playing=active.length>0
 if(playing)stop()
 part=clamp(bounds.findLastIndex(([a])=>a<=t),0,3)
 paused=t
 if(playing||autoplay)play(t)
 paint()
}
function drawLine(x,y,X,Y,col){
 g.strokeStyle=col;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()
}
function paint(){
 if(!phrases||!width)return
 const t=time(),X=t=>46+(width-60)*t/64,Y=f=>height-66-(f-155)*(height-108)/202
 if(!loop)part=clamp(bounds.findLastIndex(([a])=>a<=t),0,3)
 buttons.forEach((b,i)=>b.setAttribute('aria-pressed',part===i))
 $('clock').textContent=fmt(t)
 $('loop').setAttribute('aria-pressed',loop)
 g.clearRect(0,0,width,height);g.font='11px Menlo, monospace';g.textBaseline='middle'
 const [a,b]=bounds[part]
 g.fillStyle=loop?'#90d8b912':'#c8eff908';g.fillRect(X(a),0,X(b)-X(a),height-25)
 g.lineWidth=1
 for(let f of [176,220,264,308,352]){
   drawLine(42,Y(f),width-14,Y(f),'#2a3c49')
   g.fillStyle='#95aab8';g.fillText(f,9,Y(f))
 }
 for(let p=0;p<=64;p+=width<580?16:8){
   drawLine(X(p),34,X(p),height-27,'#31404d88')
   g.fillStyle='#92aaba';g.fillText(fmt(p),X(p)-13,height-14)
 }
 g.fillStyle='#a3c0cd';g.fillText('Hz',10,17)
 g.fillStyle='#ffca93';g.fillText(mode==='Guide'?'Voice':mode+' · Kamancha',48,17)
 if(mode==='Resolve'){g.fillStyle='#96b7c8';g.fillText('··· Voice',201,17)}
 for(const p of phrases){
   const points=p.points
   g.fillStyle='#9cded880'
   for(const [u,,,r] of points){
     const h=21*Math.sqrt(r)
     g.fillRect(X(playedAt(p,u)),height-43-h,Math.max(.7,(width-60)/3200),2*h)
   }
   for(const k of mode==='Resolve'?[1,2]:[1]){
     const dotted=mode==='Resolve'&&k===1
     g.lineWidth=dotted?1.5:2.1;g.setLineDash(dotted?[2,3]:[])
     g.strokeStyle=dotted?'#9abbd2':'#ffca93';g.beginPath()
     for(const pt of points)g.lineTo(X(playedAt(p,pt[0])),Y(pt[k]))
     g.stroke();g.setLineDash([])
   }
 }
 if(wings&&!solo&&!leadOnly){
   g.fillStyle='#e0bbfe'
   for(const [at,,depth,force] of plucks){
     const x=X(at),y=height-63
     g.globalAlpha=.45+.55*depth
     g.fillRect(x-1,y-10*force,2,12*force+2)
   }
   g.globalAlpha=1
 }
 g.lineWidth=1;drawLine(X(t),0,X(t),height-26,'#fff8dc')
 g.fillStyle='#fff8dc';g.beginPath();g.arc(X(t),4,4,0,Math.PI*2);g.fill()
}
function resize(){
 const scale=Math.min(2,devicePixelRatio)
 width=cv.clientWidth;height=cv.clientHeight
 cv.width=width*scale;cv.height=height*scale
 g.setTransform(scale,0,0,scale,0,0);paint()
}
new ResizeObserver(resize).observe(cv)
$('solo').onclick=()=>{leadOnly=false;solo=!solo;mix()}
$('soloLead').onclick=()=>{solo=false;leadOnly=!leadOnly;mix()}
for(const id of leads)$(id).onclick=()=>{solo=false;selectMode(id)}
$('wings').onclick=()=>{solo=false;leadOnly=false;wings=!wings;if(wings&&!+$('silk').value)$('silk').value=122;mix()}
$('silk').oninput=()=>{solo=false;leadOnly=false;wings=+$('silk').value>0;mix()}
$('drone').oninput=$('melody').oninput=mix
$('play').onclick=()=>active.length?stop():play(paused)
$('reset').onclick=()=>{loop=false;seek(0)}
$('loop').onclick=()=>{if(!ready)return;loop=!loop;seek(loop?bounds[part][0]:time(),loop)}
buttons.forEach((el,i)=>el.onclick=()=>{if(ready)seek(bounds[i][0],true)})
let drag=false
cv.onpointerdown=e=>{if(!ready)return;drag=!!active.length;if(drag)stop();cv.setPointerCapture(e.pointerId);cv.onpointermove(e)}
cv.onpointermove=e=>{if(cv.hasPointerCapture(e.pointerId))seek(clamp((e.clientX-cv.getBoundingClientRect().left-46)/(width-60)*64,0,63.99))}
cv.onpointerup=cv.onpointercancel=()=>{if(drag)play(paused);drag=false}
window.onkeydown=e=>{
 if(e.code==='Space'&&!e.repeat&&!['TEXTAREA','INPUT'].includes(e.target.tagName)){e.preventDefault();$('play').click()}
}
function add(row){
 const b=document.createElement('button')
 b.textContent=fmt(row.at)+' · '+row.mode+(row.silk?' + Silk Moth':'')+'   '+row.note
 b.onclick=()=>{solo=false;leadOnly=false;mode=row.mode;bounds=phraseBounds();wings=trio&&!!row.silk;if(trio)$('silk').value=row.silk||122;$('drone').value=row.drone;$('melody').value=row.melody;mix();seek(row.at,true)}
 $('notes').prepend(b)
}
$('note').oninput=()=>{
 if(!$('note').value.trim())stamp=null
 else stamp??={mode,at:time(),drone:leadOnly?0:+$('drone').value,melody:solo?0:+$('melody').value,phrase:part,silk:!solo&&!leadOnly&&wings?+$('silk').value:0}
 $('saved').textContent=stamp?fmt(stamp.at)+' · '+stamp.mode:''
}
$('save').onclick=async()=>{
 if(!stamp)return $('note').focus()
 $('save').disabled=true
 try{
   const res=await fetch('listening',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...stamp,note:$('note').value})})
   if(!res.ok)throw Error()
   add(await res.json());$('saved').textContent='Saved locally';$('note').value='';stamp=null
 }catch{$('saved').textContent='Unsaved · retry'}
 finally{$('save').disabled=false}
}
let last=0
function animate(now){
 if(active.length&&now-last>40){last=now;if(time()>=64)stop();else paint()}
 requestAnimationFrame(animate)
}
if(!trio){
 const a=document.createElement('a')
 a.href='http://127.0.0.1:8795/'
 a.textContent='Open the Silk Moth accompaniment ↗'
 $('silkRow').replaceChildren(a)
}
mix();animate(0)
try{
 await Promise.all(ids.map(async id=>{
   buffers[id]=await ctx.decodeAudioData(await (await get(id+'.wav')).arrayBuffer())
   gains[id]=ctx.createGain();gains[id].gain.value=0;gains[id].connect(ctx.destination)
 }))
 if(trio)plucks=await (await get('plucks.json')).json()
 phrases=await (await get('line.json')).json()
 bounds=phraseBounds()
 ready=true
 const cue=['#opening','#ascent','#turn','#return'].indexOf(location.hash)
 if(cue>=0)seek(bounds[cue][0])
 mix();resize()
 for(const row of await (await get('listening')).json())if(trio||!row.silk)add(row)
}catch(e){$('info').textContent='Could not load '+e.message+'. Check the local server and reload.'}

const $=id=>document.getElementById(id)
const tracks=await fetch('catalog.json').then(r=>r.json())
const audio=$('audio'), sample=$('sample')
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const tones=['#87e5d5','#b1def9','#ffba93','#e0bafe','#ffd293','#c3e3a6','#ffb2a5','#f0e2a5','#f0b6df','#f5b071','#99cdd4','#c0bcff']
let current=-1,track,cue=-1,loop,notes=[],draft
const button=(parent,text,fn,style='')=>{
 const b=document.createElement('button')
 b.textContent=text;b.className=style;b.onclick=fn;$(parent).append(b)
 return b
}
const span=(el,text,style)=>{
 const s=document.createElement('span')
 s.textContent=text;s.className=style;el.append(s)
}
$('duration').textContent=tracks.length+' pieces   /   '+8*tracks.length+' minutes'
$('album').hidden=tracks.length!==12
const menu=tracks.map((m,i)=>{
 if(i===0||i===8){
   const h=document.createElement('small')
   h.textContent=i?'II   /   Four replies':'I   /   Eight crossings'
   $('list').append(h)
 }
 const b=button('list','',()=>select(i,true),'track')
 span(b,m.id,'index')
 b.style.setProperty('--tone',tones[i])
 const name=document.createElement('b');name.textContent=m.title;b.append(name)
 return b
})
function openLink(){
 const [id,at]=location.hash.slice(1).split('@')
 const i=tracks.findIndex(m=>m.id===id)
 const t=Number(at)
 select(Math.max(0,i),false,i>=0&&t>=0&&t<480?t:0)
}
function anchor(t){return '#'+track.id+(t>0?'@'+Math.floor(t*1000)/1000:'')}
const section=(tr,t)=>Math.max(0,tr.scenes.findLastIndex(sc=>sc.at<=t+.001))
function unloop(){loop=null;$('loop').setAttribute('aria-pressed',false)}
function select(i,autoplay=false,t=0){
 audio.pause();unloop()
 current=i;track=tracks[i];cue=-1
 history.replaceState(null,'',anchor(t))
 $('number').textContent=(i<8?'Crossing ':'Reply ')+track.id+'   /   8:00'
 $('theme').textContent=track.theme
 $('title').textContent=track.title
 $('colors').textContent=track.colors.join('  ·  ')
 $('state').textContent=''
 document.documentElement.style.setProperty('--accent',tones[i])
 menu.forEach((b,j)=>b.setAttribute('aria-current',j===i))
 for(const [id,ext] of [['aac','m4a'],['wav','wav']]){
   $(id).href=track.id+'/mix.'+ext
   $(id).download=track.id+' '+track.title+'.'+ext
 }
 $('scenes').replaceChildren()
 for(const sc of track.scenes){
   const b=button('scenes',clock(sc.at),()=>jump(sc.at,true),'cue')
   b.title=sc.title
   b.setAttribute('aria-label',clock(sc.at)+' '+sc.title)
 }
 audio.src=track.id+'/mix.wav'
 audio.currentTime=t
 update(t);paint()
 if(autoplay)play()
}
window.onhashchange=()=>{if(test.open)test.close();openLink()}
function play(){
 if(audio.ended)audio.currentTime=0
 audio.play().catch(err=>{if(err.name!=='AbortError')$('state').textContent='Press play to retry'})
}
function jump(t,playNow=false){
 unloop();t=Math.max(0,Math.min(479.95,t))
 audio.currentTime=t;update(t);history.replaceState(null,'',anchor(t))
 if(playNow)play()
}
$('play').onclick=()=>audio.paused?play():audio.pause()
$('loop').onclick=()=>{
 if(loop)return unloop()
 loop=[track.scenes[cue].at,track.scenes[cue+1]?.at??480]
 $('loop').setAttribute('aria-pressed',true)
 audio.currentTime=loop[0];play()
}
audio.onplay=()=>{$('play').textContent='Ⅱ Pause'}
audio.onpause=()=>{$('play').textContent='▶ Play'}
audio.onwaiting=()=>{$('state').textContent='Loading…'}
audio.onplaying=audio.oncanplay=()=>{$('state').textContent=''}
audio.onerror=()=>{$('state').textContent='Audio unavailable'}
audio.onended=()=>{
 if(loop){audio.currentTime=loop[0];play()}
 else if(current+1<tracks.length)select(current+1,true)
}
$('prev').onclick=()=>select((current+tracks.length-1)%tracks.length,true)
$('next').onclick=()=>select((current+1)%tracks.length,true)
$('line').onclick=e=>jump(e.offsetX/$('line').clientWidth*480)
$('line').onkeydown=e=>{
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();jump(audio.currentTime+(e.key==='ArrowLeft'?-5:5))}
}
document.onkeydown=e=>{
 if(e.code==='Space'&&!e.repeat&&!$('test').open&&!e.target.closest('button,input,textarea,a')){
   e.preventDefault();$('play').click()
 }
}
function surface(name){
 const el=$(name),w=el.clientWidth,h=el.clientHeight,d=Math.min(devicePixelRatio,2)
 if(el.width!==Math.round(w*d)||el.height!==Math.round(h*d)){
   el.width=Math.round(w*d);el.height=Math.round(h*d)
 }
 const c=el.getContext('2d')
 c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h)
 return [c,w,h]
}
// Relief contours made from the actual dynamics of each score.
function paint(){
 const [c,w,h]=surface('cover')
 const tone=tones[current],u=current+1
 let seed=917+u*126
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const glow=c.createRadialGradient(.84*w,.33*h,0,.84*w,.33*h,.7*w)
 glow.addColorStop(0,tone+'58');glow.addColorStop(.78,'#162536');glow.addColorStop(1,'#181f2f')
 c.fillStyle=glow;c.fillRect(0,0,w,h)
 c.fillStyle=tone
 for(let j=0;j<380;j++){
   const x=rand()
   c.globalAlpha=.78*x*x*rand()
   c.beginPath();c.arc(x*w,rand()*h,rand()**4*1.3+.25,0,2*Math.PI);c.fill()
 }
 const x0=.83*w,y0=h*.39,r=Math.min(w*.145,h*.47)
 c.translate(x0,y0);c.rotate(.49*u)
 c.lineWidth=.65
 for(let k=0;k<94;k++){
   const depth=k/93
   c.globalAlpha=(.18+.27*Math.sin(depth*Math.PI))*(w<600?.28:1)
   c.strokeStyle=k%7?tone:'#fff3cd'
   c.beginPath()
   for(let j=0;j<=480;j++){
     const phase=2*Math.PI*j/480
     const index=(Math.floor(2400*((.31*Math.sin(phase)+.5)+.13*Math.cos(phase*2)))+u*137)%2400
     const amp=(track.amp[index]+track.amp[(index+3)%2400]+track.amp[(index+5)%2400])/3
     const factor=1+.16*Math.sin((u%6+2)*phase+depth*3)+.09*Math.sin((u%4+4)*phase-depth*5)+amp*.6
     const rad=r*(.18+depth*.88)*factor
     c.lineTo(rad*Math.cos(phase)+r*.13*Math.sin(phase*2+depth*4),rad*Math.sin(phase))
   }
   c.stroke()
 }
 c.globalAlpha=.85;c.beginPath();c.arc(0,0,3,0,2*Math.PI);c.fill()
}
function draw(t){
 const [c,w,h]=surface('line'),x=t*w/480
 c.fillStyle=tones[current]+'14'
 const sc=track.scenes[cue]
 c.fillRect(w*sc.at/480,3,w*((track.scenes[cue+1]?.at??480)-sc.at)/480,70)
 for(let j=0;j<w;j+=2){
   const v=Math.min(32,Math.sqrt(track.amp[Math.floor(j*2400/w)])*70)
   c.fillStyle=j<=x?tones[current]:'#788696'
   c.fillRect(j,38-v,1.4,v*2)
 }
 for(const s of track.scenes){
   c.fillStyle='#fdd6a9';c.fillRect(w*s.at/480,3,1,10)
 }
 c.fillStyle='#b4c1ce';c.font='10px Menlo,monospace'
 for(let i=0;i<=480;i+=w<480?120:60){
   c.textAlign=i===0?'left':i===480?'right':'center'
   c.fillText(clock(i),w*i/480,h-5)
 }
 c.fillStyle='white';c.fillRect(x,2,1,71);c.beginPath();c.arc(x,5,3.2,0,2*Math.PI);c.fill()
 $('line').setAttribute('aria-valuenow',Math.floor(t))
 $('line').setAttribute('aria-valuetext',clock(t))
}
function update(t){
 if(loop&&t>=loop[1]&&!audio.paused){audio.currentTime=loop[0];t=loop[0]}
 $('clock').textContent=clock(t)
 const i=section(track,t)
 if(i!==cue){
   cue=i
   const sc=track.scenes[i]
   $('scene').textContent=sc.title
   $('cast').textContent=sc.cast
   $('listen').textContent=sc.listen
   Array.from($('scenes').children).forEach((b,j)=>b.setAttribute('aria-current',i===j))
   favorite()
 }
 draw(t)
}
audio.ontimeupdate=()=>update(audio.currentTime)
function favorite(){
 const liked=notes.some(n=>n.star&&n.piece===track.id)
 $('star').textContent=liked?'★ Favorite piece':'☆ Favorite piece'
 $('star').disabled=liked
}
function showNotes(){
 $('notes').replaceChildren()
 const seen=new Set()
 for(const n of [...notes].reverse()){
   const i=tracks.findIndex(m=>m.id===n.piece),m=tracks[i]
   if(!m)continue
   if(n.star){
    if(!seen.has(n.piece))button('notes','★ Whole piece · '+n.piece+' · '+m.title,()=>select(i,false,0))
    seen.add(n.piece)
    if(!n.note)continue
   }
   const label=n.piece+' · '+m.title+' · '+clock(n.at)+' · '+m.scenes[section(m,n.at)].title+(n.note?' · '+n.note:'')
   button('notes',label,()=>select(i,true,n.at))
 }
 favorite()
}
function stamp(){return {piece:track.id,at:Math.min(audio.currentTime,479.99)}}
$('note').oninput=()=>{
 draft=$('note').value?(draft||stamp()):null
 $('status').textContent=draft?'Piece '+draft.piece+' · '+clock(draft.at):''
}
async function save(star){
 const data=star?stamp():draft||stamp()
 const note=star?'':$('note').value.trim()
 if(!note&&!star){$('note').focus();return}
 const b=$(star?'star':'save')
 b.disabled=true
 if(!star)$('note').readOnly=true
 try{
   const r=await fetch('notes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,star,note})})
   if(!r.ok)throw Error()
   notes.push(await r.json())
   if(!star){$('note').value='';draft=null}
   $('status').textContent=star?'Saved whole piece · '+data.piece:'Saved note · '+data.piece+' · '+clock(data.at)
   showNotes()
 }catch{$('status').textContent='Could not save. Check the server and retry.'}
 finally{if(!star){$('note').readOnly=false;b.disabled=false}else favorite()}
}
$('arrange').onclick=()=>{
 audio.pause()
 location.assign((location.pathname.startsWith('/crossings/')?'/montage/':'http://127.0.0.1:8801/montage/')+anchor(audio.currentTime))
}
$('save').onclick=()=>save(false)
$('star').onclick=()=>save(true)

// Two blind excerpts per piece. The main performance keeps its place.
let order=[],trial=-1,part=0,offset=0
const test=$('test')
function nextTrial(){
 sample.pause()
 if(++trial>=order.length){
   trial=0;order=tracks.map((_,i)=>i)
   for(let i=order.length-1;i>0;i--){
     const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]]
   }
 }
 const m=tracks[order[trial]]
 $('count').textContent=(trial+1)+' of '+order.length
 $('mystery').textContent='Two moments'
 $('question').textContent='Two passages from the same piece. What changes between them? What gives them away?'
 $('reveal').hidden=false
 $('keep').hidden=true
 sample.src=m.id+'/mix.m4a'
 audition(0)
}
function audition(k){
 part=k;offset=tracks[order[trial]].cuts[k]
 sample.pause()
 sample.volume=0
 sample.currentTime=offset
 $('meter').value=0
 sample.play().catch(err=>{if(err.name!=='AbortError')$('question').textContent='Select A or B to play.'})
}
function pulse(){
 const dt=sample.currentTime-offset
 if(sample.paused)return
 $('meter').value=Math.max(0,dt/15)
 sample.volume=Math.max(0,Math.min(1,dt*5,(15-dt)*2))
 if(dt>=15)sample.pause()
}
for(const [j,id] of ['first','second'].entries())$(id).onclick=()=>{if(j===part&&!sample.paused)sample.pause();else audition(j)}
function labelClips(){
 for(const [j,id] of ['first','second'].entries())$(id).textContent=((j===part&&!sample.paused)?'Ⅱ ':'▶ ')+(j?'B':'A')
}
sample.onplay=sample.onpause=labelClips
sample.ontimeupdate=pulse
setInterval(()=>{if(test.open)pulse();else if(!audio.paused&&!document.hidden)update(audio.currentTime)},50)
$('blind').onclick=()=>{audio.pause();test.showModal();nextTrial()}
$('reveal').onclick=()=>{
 const m=tracks[order[trial]]
 $('mystery').textContent=m.title
 $('question').textContent=m.theme
 $('reveal').hidden=true;$('keep').hidden=false
}
$('keep').onclick=()=>{test.close();select(order[trial],true,offset)}
$('shuffle').onclick=nextTrial
test.onclose=()=>sample.pause()
openLink()
new ResizeObserver(()=>{paint();draw(audio.currentTime)}).observe($('cover'))
$('play').disabled=false
fetch('notes').then(r=>r.json()).then(records=>{notes=records;showNotes()}).catch(()=>$('status').textContent='Local notes unavailable')

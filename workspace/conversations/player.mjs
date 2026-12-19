const $=id=>document.getElementById(id)
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const ids=Array.from({length:8},(_,i)=>'0'+(i+1))
const tracks=await Promise.all(ids.map(id=>fetch(id+'.json').then(r=>r.json())))
const colors=['#91a9db','#8ed7bd','#ffd397','#9bdfff','#f4a7ba','#c1abd7']
const labels=['Periapsis','Silk Moth','Bell · high','Bell · low','Names choir','Color']
const voices=['high','low','names','color']
const levels=labels.map(()=>100)
let index=Math.max(0,ids.indexOf(location.hash.slice(1))),piece=tracks[index]
let ctx,run,pos=0,loop=null,current=-2,draft,notes=[]
const button=(parent,label,fn)=>{
 const el=document.createElement('button')
 el.textContent=label;el.onclick=fn;$(parent).append(el)
 return el
}
const menu=tracks.map((m,i)=>{
 const b=button('list','',()=>select(i,true))
 b.className='track'
 b.innerHTML='<span class="index">'+m.id+'</span><div><b>'+m.title+'</b><i>'+m.extras.join(' · ')+'</i></div>'
 return b
})
const sliders=labels.map((name,i)=>{
 const el=document.createElement('label')
 el.style.setProperty('--tone',colors[i])
 el.innerHTML=name+'<output>100%</output><input aria-label="'+name+'" type="range" min="0" max="150" value="100">'
 $('sliders').append(el)
 const input=el.querySelector('input')
 input.oninput=()=>{
   levels[i]=Number(input.value)
   el.querySelector('output').value=input.value+'%'
   run?.buses[i].gain.setTargetAtTime(levels[i]/100,ctx.currentTime,.015)
   draw()
 }
 input.ondblclick=()=>{input.value=100;input.oninput()}
 return input
})
for(const i of [2,3,4,5,0,1]){
 const item=document.createElement('span')
 item.style.setProperty('--tone',colors[i]);item.textContent=labels[i]
 $('legend').append(item)
}
function restore(values){
 sliders.forEach((s,i)=>{s.value=values[i];s.oninput()})
}
$('reset').onclick=()=>restore(labels.map(()=>100))
$('mix').onclick=()=>{
 $('mixer').hidden=!$('mixer').hidden
 $('mix').setAttribute('aria-expanded',!$('mixer').hidden)
 $('mix').textContent=($('mixer').hidden?'＋':'−')+' Mix voices & fabric'
}
function select(i,play=false,t=0){
 stop()
 index=i;piece=tracks[i];pos=t;current=-2;clearLoop()
 history.replaceState(null,'','#'+piece.id)
 $('title').textContent=piece.title
 $('number').textContent='No. '+piece.id+'   /   '+piece.scenes.length+' conversations'
 $('story').textContent=piece.story
 for(const [key,type] of [['aac','m4a'],['wav','wav']]){
   $(key).href=piece.id+'.'+type
   $(key).download=piece.id+' '+piece.title+'.'+type
 }
 menu.forEach((m,j)=>m.setAttribute('aria-current',i===j))
 $('scenes').replaceChildren()
 piece.scenes.forEach((sc,j)=>{
   const b=button('scenes',clock(sc.start),()=>{clearLoop();start(sc.start)})
   b.title=sc.title
   b.setAttribute('aria-label',clock(sc.start)+' '+sc.title)
 })
 paint();update()
 if(play)start(t)
}
const scene=t=>piece.scenes.findIndex(s=>t>=s.start&&t<s.end)
function near(t){
 const i=piece.scenes.findIndex(s=>s.end>t)
 return i<0?piece.scenes.length-1:i
}
function clearLoop(){loop=null;$('loop').setAttribute('aria-pressed','false')}
function time(){
 if(!run||run.anchor===undefined)return pos
 const t=Math.max(run.from,ctx.currentTime-run.anchor)
 return run.loop&&t>=run.loop.end?run.loop.start+(t-run.loop.start)%(run.loop.end-run.loop.start):Math.min(480,t)
}
function update(){
 const t=time(), i=scene(t)
 $('clock').textContent=clock(t)
 if(i!==current){
   current=i
   const s=piece.scenes[i],next=piece.scenes.find(s=>s.start>t)
   $('scene').textContent=s?s.title:'Periapsis & Silk Moth'
   $('desc').textContent=s?s.description:next?'Up next · '+next.title+' at '+clock(next.start):'The voices have gone. The last orbit fades.'
   Array.from($('scenes').children).forEach((b,j)=>b.setAttribute('aria-current',j===i))
   favorite()
 }
 draw()
}
function stop(){
 if(!run)return
 pos=time()
 const r=run,t=ctx.currentTime
 run=null;r.abort.abort()
 r.master.gain.cancelScheduledValues(t)
 r.master.gain.setTargetAtTime(0,t,.009)
 for(const src of r.nodes)src.stop(t+.055)
 setTimeout(()=>r.master.disconnect(),160)
 $('play').textContent='▶ Play';$('state').textContent=''
 update()
}
async function start(t){
 stop()
 pos=t>=480?0:Math.max(0,Math.round(t*48000)/48000)
 ctx??=new AudioContext({sampleRate:48000})
 const master=ctx.createGain()
 master.connect(ctx.destination)
 const buses=levels.map(v=>{const b=ctx.createGain();b.gain.value=v/100;b.connect(master);return b})
 const r=run={from:pos,piece,loop,at:pos,buses,master,nodes:new Set(),count:0,abort:new AbortController()}
 $('play').textContent='Ⅱ Pause';$('state').textContent='Loading…';update()
 try{await ctx.resume();fill(r)}catch{if(run===r){stop();$('state').textContent='Press play to retry'}}
}
// The two original stems span six 80-second files. Other stems span one piece.
// Restrict each read to a single file and scale by the score at sample time.
const sr=48000
function controls(m,start,n){
 const gain=[new Float32Array(n),new Float32Array(n),new Float32Array(n)]
 let j=0
 const scenes=m.scenes.filter(s=>s.start<start+n/sr&&s.end>start)
 const ease=x=>x>=1?1:x<0?0:.5-.5*Math.cos(Math.PI*x)
 for(let k=0;k<n;k++){
   const t=start+k/sr
   let env=0
   for(const s of scenes)if(t>=s.start&&t<s.end)env=ease((t-s.start)/1.6)*ease((s.end-t)/4)
   while(j<m.curve.length-2&&t>=m.curve[j+1][0])j++
   const a=m.curve[j],b=m.curve[j+1],u=Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0])))
   gain[0][k]=.69*(1+env*(a[1]+u*(b[1]-a[1])-1))
   gain[1][k]=1.22*(1+env*(a[2]+u*(b[2]-a[2])-1))
   gain[2][k]=m.gain*env
 }
 return gain
}
async function stem(r,start,n,i,scale){
 const file=i<2?ids[Math.floor(start/80)]+['-orbit','-silk'][i]:r.piece.id+'-'+voices[i-2]
 const lo=Math.round((i<2?start%80:start)*sr)*8
 const response=await fetch(file+'.raw',{headers:{Range:'bytes='+lo+'-'+(lo+n*8-1)},signal:r.abort.signal})
 if(response.status!==206)throw Error(file)
 const data=new Float32Array(await response.arrayBuffer())
 if(data.length!==2*n)throw Error(file)
 const audio=ctx.createBuffer(2,n,sr)
 const l=audio.getChannelData(0),right=audio.getChannelData(1)
 for(let k=0;k<n;k++){l[k]=data[2*k]*scale[k];right[k]=data[2*k+1]*scale[k]}
 return audio
}
async function fill(r){
 if(r.busy)return
 r.busy=true
 try{
   while(run===r&&r.count<4&&r.at<480){
     const at=r.at, end=Math.min(10*(1+Math.floor(at/10)),r.loop?.end??480)
     const n=Math.round((end-at)*sr)
     const scales=controls(r.piece,at,n)
     const buffers=await Promise.all(levels.map((_,i)=>stem(r,at,n,i,scales[Math.min(2,i)])))
     if(run!==r)return
     if(r.anchor===undefined){
       r.next=ctx.currentTime+.12
       r.anchor=r.next-at
       r.master.gain.setValueAtTime(0,r.next)
       r.master.gain.linearRampToValueAtTime(1,r.next+.055)
       $('state').textContent=''
     }
     const when=r.next
     if(when<ctx.currentTime)throw Error('Buffer underrun')
     const wrap=end===r.loop?.end
     r.next+=n/sr
     if(wrap){
       if(n>sr*.2)r.master.gain.setValueAtTime(1,r.next-.12)
       r.master.gain.linearRampToValueAtTime(0,r.next)
       r.master.gain.linearRampToValueAtTime(1,r.next+.12)
     }
     buffers.forEach((audio,j)=>{
       const source=ctx.createBufferSource()
       source.buffer=audio;source.connect(r.buses[j])
       r.nodes.add(source)
       source.onended=()=>{
         r.nodes.delete(source)
         if(run!==r||j!==0)return
         r.count--
         if(!r.count&&r.at===480){
           stop()
           if(index<7)select(index+1,true)
           else{pos=480;update()}
         }else fill(r)
       }
       source.start(when)
     })
     r.at=wrap?r.loop.start:end;r.count++
   }
 }catch(e){
   if(r===run){stop();$('state').textContent='Press play to retry';console.error(e)}
 }finally{r.busy=false}
}
$('play').onclick=()=>run?stop():start(pos)
$('turn').onclick=()=>{clearLoop();start(piece.turn-5)}
$('loop').onclick=()=>{
 const t=time()
 if(loop){clearLoop();if(run)start(t)}
 else{
   loop=piece.scenes[near(t)]
   $('loop').setAttribute('aria-pressed',true)
   start(loop.start)
 }
}
function seek(t){
 clearLoop();t=Math.max(0,Math.min(479.99,t))
 if(run)start(t)
 else{pos=t;update()}
}
$('lines').onclick=e=>seek(e.offsetX/$('lines').clientWidth*480)
$('lines').onkeydown=e=>{
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();seek(time()+(e.key==='ArrowLeft'?-5:5))}
}
document.onkeydown=e=>{
 if(e.code==='Space'&&!e.repeat&&!e.target.closest('button,input,textarea,a')){
   e.preventDefault();$('play').click()
 }
}

function canvas(name){
 const el=$(name), w=el.clientWidth,h=el.clientHeight,d=Math.min(devicePixelRatio,2)
 if(el.width!==Math.round(w*d)||el.height!==Math.round(h*d)){
   el.width=Math.round(w*d);el.height=Math.round(h*d)
 }
 const c=el.getContext('2d')
 c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h)
 return [c,w,h]
}
function paint(){
 const [c,w,h]=canvas('mist')
 const glow=c.createRadialGradient(.85*w,.4*h,1,.85*w,.4*h,w*.79)
 glow.addColorStop(0,['#8f5b52','#2e7779','#86512f','#586e8c','#805c6b','#496e8d','#555c89','#82705d'][index])
 glow.addColorStop(.67,'#262737')
 glow.addColorStop(1,'#1b2131')
 c.fillStyle=glow;c.fillRect(0,0,w,h)
 let seed=index+42
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<w*.56;i++){
   const x=random(),y=random()
   c.fillStyle='#fff6d9';c.globalAlpha=random()*x*x
   c.beginPath();c.arc(w*x,h*y,.22+random()**6*1.25,0,2*Math.PI);c.fill()
 }
 c.lineWidth=.73
 for(let j=0;j<3;j++){
   const hue=colors[j+2], f=index*.8+j*1.42
   const grad=c.createLinearGradient(0,0,w,0)
   grad.addColorStop(0,hue+'00');grad.addColorStop(.52,hue+'12');grad.addColorStop(.73,hue+'d0');grad.addColorStop(1,hue)
   c.strokeStyle=grad
   for(let k=0;k<43;k++){
     const r=k/42
     c.globalAlpha=(.1+.18*(1-r))*(w<570?.35:1)
     c.beginPath()
     for(let x=0;x<=w;x+=2){
       const u=x/w
       const y=.78-.46*u+.13*r+(.20*Math.sin(u*9+f+.65*r)+.082*Math.cos(u*20-f-1.2*r))*u+.09*Math.cos(5*u+j*2+index)
       c.lineTo(x,h*y)
     }
     c.stroke()
   }
 }
}
function draw(){
 const [c,w,h]=canvas('lines')
 const t=time(),x=s=>s*w/480,y=v=>56-v*.022
 for(const sc of piece.scenes){
   c.fillStyle=sc===piece.scenes[current]?'#2e3548':'#212839'
   c.fillRect(x(sc.start),1,x(sc.end-sc.start),114)
 }
 for(const i of [0,1,5]){
   c.fillStyle=colors[i];c.globalAlpha=.73
   for(let k=0;k<w;k++){
     const v=piece.amp[i][Math.floor(1920*k/w)]*levels[i]/100
     c.fillRect(k,114-11*(i===5?2:i),1,-Math.min(10,36*Math.sqrt(v)))
   }
 }
 c.lineJoin='round';c.lineCap='round';c.lineWidth=1.8
 for(const l of piece.lines){
   const i=2+voices.indexOf(l.role)
   c.strokeStyle=colors[i];c.globalAlpha=Math.min(1,levels[i]/105)
   c.beginPath();c.moveTo(x(l.start),y(l.path[0][1]))
   for(let j=0;j<l.path.length;j++){
     const [at,p]=l.path[j]
     if(j===0)c.lineTo(x(at),y(p))
     else{
       const [prev,q]=l.path[j-1],m=x((prev+at)/2)
       c.bezierCurveTo(m,y(q),m,y(p),x(at),y(p))
     }
   }
   c.lineTo(x(l.end),y(l.path.at(-1)[1]));c.stroke()
 }
 c.globalAlpha=1
 c.save();c.translate(x(piece.turn),7);c.rotate(Math.PI/4);c.fillStyle=colors[2];c.fillRect(-3,-3,6,6);c.restore()
 c.fillStyle='#afb7cc';c.font='10px Menlo,monospace'
 for(let i=0;i<=480;i+=w<480?120:60){
   c.textAlign=i===0?'left':i===480?'right':'center'
   c.fillText(clock(i),x(i),130)
 }
 c.fillStyle='#fff';c.fillRect(x(t),1,1,114)
 c.beginPath();c.arc(x(t),4,3,0,Math.PI*2);c.fill()
 $('lines').setAttribute('aria-valuenow',Math.floor(t))
 $('lines').setAttribute('aria-valuetext',clock(t))
}
function favorite(){
 const has=notes.some(n=>n.piece===piece.id&&n.star&&scene(n.at)===current)
 $('star').textContent=has?'★ Favorited':'☆ Favorite'
 $('star').disabled=has
}
function showNotes(){
 $('notes').replaceChildren()
 for(const n of [...notes].reverse()){
   const i=ids.indexOf(n.piece),m=tracks[i]
   const sc=m.scenes.find(s=>s.start<=n.at&&n.at<s.end)
   const label=(n.star?'★ ':'')+n.piece+' · '+m.title+' · '+clock(n.at)+' · '+(sc?.title||'Fabric')+(n.note?' · '+n.note:'')
   button('notes',label,()=>{restore(n.levels);select(i,true,n.at)})
 }
 favorite()
}
function stamp(){return {piece:piece.id,at:Math.min(time(),479.99),levels:[...levels]}}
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
   $('status').textContent='Saved locally · '+data.piece+' · '+clock(data.at)
   showNotes()
 }catch{$('status').textContent='Could not save. Check the server and retry.'}
 finally{if(!star){$('note').readOnly=false;b.disabled=false}else favorite()}
}
$('save').onclick=()=>save(false)
$('star').onclick=()=>save(true)
select(index)
window.addEventListener("hashchange",()=>{const i=ids.indexOf(location.hash.slice(1));if(i>=0&&i!==index)select(i)})
$('play').disabled=false
new ResizeObserver(()=>{paint();draw()}).observe($('mist'))
setInterval(()=>{if(run&&!document.hidden)update()},90)
document.addEventListener('visibilitychange',update)
fetch('notes').then(r=>r.json()).then(records=>{notes=records;showNotes()}).catch(()=>$('status').textContent='Local notes unavailable')

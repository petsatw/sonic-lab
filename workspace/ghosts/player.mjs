const $=id=>document.getElementById(id)
const suite=await fetch('suite.json').then(r=>r.json())
const id=i=>'0'+(i+1), clock=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
const chapter=s=>Math.min(5,Math.floor(s/80))
const colors=['#94b9ef','#93e0d5','#ffcf88']
const defaults=[69,122,100], levels=defaults.slice()
let ctx, run, loop=false, current=-1, pos=0, notes=[], draft, sample
const hash=location.hash.slice(1)
if(/^0[1-6]$/.test(hash))pos=(Number(hash)-1)*80
const button=(parent,label,fn)=>{
 const b=document.createElement('button')
 b.textContent=label;b.onclick=fn;$(parent).append(b);return b
}
const tracks=suite.map((s,i)=>{
 const b=button('chapters','',()=>start(80*i))
 b.className='track'
 b.innerHTML='<span class="num">'+id(i)+'</span><span><b>'+s.title+'</b><i>'+s.voices[0]+' · '+Math.round(s.cents)+'¢</i></span><span class="time">'+clock(i*80)+'</span>'
 return b
})
function change(i){
 if(i===current)return
 current=i
 const s=suite[i]
 tracks.forEach((t,j)=>t.setAttribute('aria-current',j===i))
 $('title').textContent=s.title
 $('ordinal').textContent='Story '+id(i)+'   /   +'+s.cents+' cents'
 $('voices').textContent=s.voices.join('   ·   ')
 $('story').textContent=s.story
 $('print').href=id(i)+'.wav'
 history.replaceState(null,'','#'+id(i))
 favorite()
 sky()
}
const sliders=['Periapsis','Silk Moth','Ghosts'].map((label,i)=>{
 const el=document.createElement('label')
 el.style.setProperty('--tone',colors[i])
 el.innerHTML=label+'<output></output><input aria-label="'+label+'" type="range" min="0" max="155">'
 $('levels').append(el)
 const input=el.querySelector('input')
 input.value=levels[i]
 input.oninput=()=>{
   levels[i]=Number(input.value)
   el.querySelector('output').value=input.value+'%'
   run?.buses[i].gain.setTargetAtTime(levels[i]/100,ctx.currentTime,.016)
   draw()
 }
 input.ondblclick=()=>{input.value=defaults[i];input.oninput()}
 return input
})

// Each run schedules aligned stereo stems on a single clock. Keep three
// ten-second buffers ahead so the suite can play in a background tab.
const sr=48000, frames=10*sr
async function stem(r,k,lane){
 const i=Math.floor(k/8),start=k%8*frames*8
 const path=id(i)+['-orbit','-silk',''][lane]+'.raw'
 const response=await fetch(path,{headers:{Range:'bytes='+start+'-'+(start+frames*8-1)},signal:r.abort.signal})
 if(response.status!==206)throw Error(path)
 const data=new Float32Array(await response.arrayBuffer())
 if(data.length!==frames*2)throw Error(path)
 const audio=ctx.createBuffer(2,frames,sr)
 const scale=lane===2?suite[i].gain:1
 for(let ch=0;ch<2;ch++){
   const a=audio.getChannelData(ch)
   for(let j=0;j<frames;j++)a[j]=data[2*j+ch]*scale
 }
 return audio
}
async function fill(r){
 if(r.busy)return
 r.busy=true
 try{
   while(run===r && r.count<4 && r.k<48){
     const k=r.k, offset=r.offset
     const buffers=await Promise.all([0,1,2].map(lane=>stem(r,k,lane)))
     if(r!==run)return
     if(r.anchor===undefined){
       r.next=ctx.currentTime+.065
       r.anchor=r.next-r.from
       r.master.gain.setValueAtTime(0,r.next)
       r.master.gain.linearRampToValueAtTime(1,r.next+.055)
       $('state').textContent=''
     }
     const when=r.next
     if(when<ctx.currentTime)throw Error('Buffer underrun')
     const wrap=loop && k%8===7
     const end=when+10-offset
     if(wrap){
       r.master.gain.setValueAtTime(1,end-.12)
       r.master.gain.linearRampToValueAtTime(0,end)
       r.master.gain.linearRampToValueAtTime(1,end+.12)
     }
     buffers.forEach((audio,j)=>{
       const source=ctx.createBufferSource()
       source.buffer=audio;source.connect(r.buses[j])
       r.nodes.add(source)
       source.onended=()=>{
         r.nodes.delete(source)
         if(run!==r||j!==0)return
         r.count--
         if(!r.count&&r.k===48){stop();pos=480;update()}
         else fill(r)
       }
       source.start(when,offset)
     })
     r.next=end;r.k=wrap?k-7:k+1;r.offset=0;r.count++
   }
 }catch(e){
   if(r===run){stop();$('state').textContent='Audio interrupted. Press play to retry.';console.error(e)}
 }finally{r.busy=false}
}
function time(){
 if(run?.anchor===undefined)return pos
 const t=Math.max(run.from,ctx.currentTime-run.anchor)
 return loop?chapter(run.from)*80+t%80:Math.min(t,480)
}
function stop(){
 if(!run)return
 pos=time()
 const r=run, t=ctx.currentTime
 run=null;r.abort.abort()
 r.master.gain.cancelAndHoldAtTime?.(t)
 r.master.gain.cancelScheduledValues(t)
 r.master.gain.setTargetAtTime(0,t,.008)
 for(const node of r.nodes)node.stop(t+.05)
 setTimeout(()=>r.master.disconnect(),150)
 $('play').textContent='▶  Play';$('state').textContent=''
 update()
}
async function start(at){
 stopSample();stop()
 pos=at>=480?0:Math.max(0,Math.round(at*sr)/sr)
 ctx??=new AudioContext({sampleRate:sr})
 const master=ctx.createGain()
 master.connect(ctx.destination)
 const buses=levels.map(v=>{const b=ctx.createGain();b.gain.value=v/100;b.connect(master);return b})
 const r=run={from:pos,k:Math.floor(pos/10),offset:pos%10,next:0,buses,master,abort:new AbortController(),nodes:new Set(),count:0}
 $('play').textContent='Ⅱ  Pause';$('state').textContent='Loading…';update()
 try{await ctx.resume();fill(r)}catch{if(run===r){stop();$('state').textContent='Press play to retry'}}
}
$('play').onclick=()=>run?stop():start(pos)
$('turn').onclick=()=>start(current*80+suite[current].turn-3)
$('loop').onclick=()=>{
 loop=!loop;$('loop').setAttribute('aria-pressed',loop)
 if(run)start(time())
}
function seek(t){
 t=Math.max(0,Math.min(479.99,t))
 if(run)start(t)
 else{stopSample();pos=t;update()}
}
$('line').onclick=e=>seek(e.offsetX/$('line').clientWidth*480)
$('line').onkeydown=e=>{
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();seek(time()+(e.key==='ArrowLeft'?-5:5))}
}
document.onkeydown=e=>{
 if(e.code==='Space' && !e.repeat && !e.target.closest('button,input,summary,textarea,a')){
   e.preventDefault()
   if(sample)stopSample()
   else $('play').click()
 }
}

function surface(name){
 const canvas=$(name), w=canvas.clientWidth,h=canvas.clientHeight, d=Math.min(devicePixelRatio,2)
 if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
   canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
 }
 const c=canvas.getContext('2d')
 c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h)
 return [c,w,h]
}
function sky(){
 const [c,w,h]=surface('sky')
 let seed=current+97
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const X=w*.808,Y=h*.28
 const glow=c.createRadialGradient(X,Y,1,X,Y,w*.48)
 glow.addColorStop(0,['#4c838f','#377c95','#58649b','#54669c','#7f6579','#537a93'][current])
 glow.addColorStop(1,'#14213b00')
 c.fillStyle=glow;c.fillRect(0,0,w,h)
 for(let i=0;i<w*.74;i++){
   const x=w*rand(),y=h*rand()
   c.globalAlpha=(.07+.85*rand())*(x<w*.55?.17:1)
   c.fillStyle=rand()>.24?'#fff':'#ffdea2'
   c.beginPath();c.arc(x,y,.18+rand()**4*1.05,0,2*Math.PI);c.fill()
 }
 c.globalAlpha=w<600?.35:.95
 c.fillStyle='#ffe5b7'
 c.save()
 c.beginPath();c.arc(X,Y,18,0,Math.PI*2);c.clip()
 c.beginPath();c.rect(X-19,Y-19,38,38);c.arc(X+7,Y-5,17,0,Math.PI*2,true);c.fill('evenodd')
 c.restore()
 c.strokeStyle='#f5dec0';c.lineWidth=.55
 for(let j=1;j<=3;j++){
   c.globalAlpha=.26/j
   c.beginPath();c.arc(X,Y,22+16*j,0,Math.PI*2);c.stroke()
 }
 for(let j=0;j<64;j++){
   const u=j/64
   c.strokeStyle=j%5?'#b3ebfb':'#ffedbe'
   c.globalAlpha=(.07+.14*Math.sin(u*Math.PI))*(w<600?.52:1)
   c.beginPath()
   for(let x=0;x<w;x+=2){
     const f=x/w,phase=current*.67
     const y=h*(.89+.21*u-.31*f + f*f*(.19*Math.sin(12*f+u*4+phase)+.07*Math.cos(21*f-u*6)+.04*Math.sin(u*7)))
     c.lineTo(x,y)
   }
   c.stroke()
 }
}
function draw(){
 const [c,w,h]=surface('line'), t=time(), x=w*t/480
 c.fillStyle='#21324a';c.fillRect(current*w/6,7,w/6,h-16)
 suite.forEach((s,i)=>{
   const left=i*w/6
   c.fillStyle='#4b5c72';c.fillRect(left,7,1,h-16)
   for(let lane=0;lane<3;lane++){
     const y=23+lane*29
     c.fillStyle=colors[lane];c.globalAlpha=.75
     for(let j=0;j<w/6;j++){
       const v=s.amp[lane][Math.floor(j*4800/w)]*levels[lane]/100
       const size=Math.min(13,Math.sqrt(v)*36)
       c.fillRect(left+j,y-size,1,2*size)
     }
     c.globalAlpha=1
   }
   c.save();c.translate(left+s.turn*w/480,8);c.rotate(Math.PI/4);c.fillRect(-2.4,-2.4,4.8,4.8);c.restore()
 })
 c.fillStyle='#fff';c.fillRect(x,3,1,h-9);c.beginPath();c.arc(x,5,3,0,Math.PI*2);c.fill()
 $('line').setAttribute('aria-valuenow',Math.floor(t))
 $('line').setAttribute('aria-valuetext',clock(t))
}
function update(){
 const t=time()
 change(chapter(t))
 $('clock').textContent=clock(t)
 draw()
}
new ResizeObserver(()=>{sky();draw()}).observe($('sky'))
setInterval(()=>{if(run&&!document.hidden)update()},100)
document.addEventListener('visibilitychange',update)

function stopSample(){
 if(!sample)return
 sample.audio.pause();sample.b.setAttribute('aria-pressed','false')
 sample=null;$('audition').textContent=''
}
for(let cents=60;cents<=110;cents+=10){
 const hz=(44*2**(-727/1200)*7.5*2**(cents/1200)).toFixed(2)
 const b=button('choices',cents+'¢',()=>{
   const same=sample?.b===b
   stop();stopSample()
   if(same)return
   const audio=new Audio('lean-'+cents+'.wav')
   sample={audio,b,cents}
   b.setAttribute('aria-pressed','true')
   $('audition').textContent=hz+' Hz → 216.84 Hz   ·   Click again to stop'
   audio.onended=()=>{if(sample?.audio===audio)stopSample()}
   audio.play().catch(()=>{if(sample?.audio===audio){stopSample();$('audition').textContent='Could not play this comparison.'}})
 })
 b.innerHTML+='<span>'+hz+' Hz</span>'
}
function favorite(){
 const liked=notes.some(n=>n.star&&n.story===current+1)
 $('star').textContent=liked?'★ Favorited':'☆ Favorite'
 $('star').setAttribute('aria-pressed',liked)
 $('star').disabled=liked
}
function showNotes(){
 $('notes').replaceChildren()
 for(const n of [...notes].reverse()){
   const label=(n.star?'★ ':'')+clock(n.at)+' · '+suite[n.story-1].title+(n.note?' · '+n.note:'')
   button('notes',label,()=>{
     sliders.forEach((s,i)=>{s.value=n.levels[i];s.oninput()})
     start(n.at)
   })
 }
 favorite()
}
function stamp(){return {at:Math.min(time(),479.99),levels:[...levels],comparison:sample?.cents}}
$('note').oninput=()=>{
 draft=$('note').value?(draft||stamp()):null
 $('status').textContent=draft?'At '+clock(draft.at)+(draft.comparison?' · '+draft.comparison+'¢ comparison':''):''
}
async function save(star){
 const {at,levels,comparison}=star?stamp():draft||stamp()
 const note=star?'':$('note').value.trim()
 if(!note&&!star){$('note').focus();return}
 const b=$(star?'star':'save')
 b.disabled=true
 if(!star)$('note').readOnly=true
 try{
   const r=await fetch('notes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({star,at,levels,note:comparison&&!star?'['+comparison+'¢ comparison] '+note:note})})
   if(!r.ok)throw Error()
   notes.push(await r.json())
   if(!star){$('note').value='';draft=null}
   $('status').textContent='Saved locally at '+clock(at)
   showNotes()
 }catch{$('status').textContent='Could not save. Check the server and retry.'}
 finally{if(!star){$('note').readOnly=false;b.disabled=false}else favorite()}
}
$('save').onclick=()=>save(false)
$('star').onclick=()=>save(true)
update()
sliders.forEach(el=>el.oninput())
$('play').disabled=false
fetch('notes').then(r=>r.json()).then(records=>{notes=records;showNotes()}).catch(()=>$('status').textContent='Local notes unavailable')

const el=id=>document.getElementById(id),copy=x=>JSON.parse(JSON.stringify(x));
const localProject=location.origin==='http://127.0.0.1:8786';
const portableKey='sonic.plasma.performance.1';
const fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const msg=t=>el('status').textContent=t;
let take,original,index=0,lane='pressure',selected=0,drag=false,undoStack=[],takes=[],drafts={};
let audio,node,monitor,clip,playing=false,offset=0,started=0,serial=0,pending=false;
const context=el('graph').getContext('2d');
const player=()=>node?Math.min(clip.duration,Math.max(0,audio.currentTime-started)):offset;
function stop(){
 offset=player();playing=false;
 if(node){
  const t=audio.currentTime;
  monitor.gain.cancelScheduledValues(t);monitor.gain.setValueAtTime(monitor.gain.value,t);
  monitor.gain.linearRampToValueAtTime(0,t+.025);
  node.onended=null;node.stop(t+.03);node=null;
 }
 el('play').textContent='▶ Play';
}
function start(){
 if(!audio)audio=new AudioContext();
 audio.resume().catch(()=>msg('Press Play to resume audio.'));
 playing=true;el('play').textContent='Pause';
 if(!clip||pending)return;
 if(offset>=clip.duration-.002)offset=0;
 node=audio.createBufferSource();node.buffer=clip;
 monitor=audio.createGain();monitor.gain.setValueAtTime(0,audio.currentTime);
 monitor.gain.linearRampToValueAtTime(.56,audio.currentTime+.025);
 node.connect(monitor);monitor.connect(audio.destination);started=audio.currentTime-offset;
 node.onended=()=>{node=null;stop();offset=0;draw()};node.start(0,offset);
}
function seek(t){
 const active=playing;stop();offset=t;if(active)start();draw()
}
el('seek').oninput=()=>seek(+el('seek').value);
el('begin').onclick=()=>seek(0);
el('play').onclick=()=>playing?stop():start();
document.addEventListener('keydown',e=>{
 if(e.code==='Space'&&!['INPUT','TEXTAREA','BUTTON'].includes(e.target.tagName)){e.preventDefault();el('play').click()}
});
function voice(){
 const event=performanceScore(take).events[0];return {...event,frames:take.duration*48000}
}
const renderSource=engineSource+'\nfunction synth(e){const field=new Field(e),l=new Float32Array(e.frames),r=new Float32Array(e.frames);field.render(l,r);return [l,r]}';
let worker;
function render(){
 const ticket=++serial,active=playing;
 stop();clip=null;pending=true;el('wav').disabled=true;el('playState').textContent='Rendering…';
 if(active)start();
 const v=voice();
 const finish=([l,r])=>{
  if(ticket!==serial)return;
  clip=new AudioBuffer({length:l.length,numberOfChannels:2,sampleRate:48000});
  clip.copyToChannel(l,0);clip.copyToChannel(r,1);
  el('wav').disabled=false;el('playState').textContent='48 kHz · stereo';pending=false;
  if(playing)start()
 };
 if(worker)worker.terminate();
 const fallback=()=>setTimeout(()=>{if(serial===ticket)finish(new Function(renderSource+';return synth')()(v))},10);
 try{
  const src=URL.createObjectURL(new Blob([renderSource,'\nonmessage=e=>{const a=synth(e.data);postMessage(a,a.map(x=>x.buffer))}'],{type:'text/javascript'}));
  worker=new Worker(src);URL.revokeObjectURL(src);
  worker.onerror=e=>{e.preventDefault();fallback()};
  worker.onmessage=e=>finish(e.data);worker.postMessage(v);
 }catch{fallback()}
}
function choose(i,auto=false){
 if(take)drafts[index]={take:copy(take),undoStack};
 stop();offset=0;index=i;
 original=copy(i<examples.length?examples[i]:takes[i-examples.length]);
 original.root??=22;original.plasma.speed??=2;original.note??='';
 take=copy(drafts[i]?.take||original);undoStack=drafts[i]?.undoStack||[];
 selected=0;lane=take.bend?'bend':Object.keys(take.plasma).find(k=>k!=='speed')||'pressure';
 msg('');el('title').textContent=original.name;
 el('cue').textContent=original.cue||'Saved performance · Salt Embers 3';
 el('name').value=take.name;el('note').value=take.note;
 list();refresh();render();if(auto)start()
}
function list(){
 for(const [key,collection,base] of [['examples',examples,0],['savedList',takes,examples.length]]){
  const container=el(key);container.replaceChildren();
  collection.forEach((g,i)=>{
   const b=document.createElement('button'),label=document.createElement('span'),clock=document.createElement('span');
   b.classList.toggle('active',index===i+base);label.textContent=g.name;clock.className='time';clock.textContent=fmt(g.duration);
   b.append(label,clock);b.onclick=()=>choose(i+base,true);container.append(b);
  })
 }
 el('info').textContent=localProject?'Each take saves the gesture and notes to the local project. Your original mix stays intact.':'This file saves to this browser. Export the score to keep a portable copy.';
}
function points(){
 const v=lanes[lane][3];
 return (lane==='bend'?take.bend:take.plasma[lane])||[[0,v],[1,v]];
}
function put(arr){
 const target=lane==='bend'?take:take.plasma;
 if(arr)target[lane]=arr;else delete target[lane]
}
function remember(){undoStack.push({lane,bend:copy(take.bend||null),plasma:copy(take.plasma),root:take.root,duration:take.duration});if(undoStack.length>50)undoStack.shift()}
function edited(){
 const t=player();offset=Math.min(offset,take.duration);
 if(t>take.duration){stop();offset=0}
 refresh();render();msg('Edited')
}
function refresh(){
 el('root').value=take.root;el('speed').value=take.plasma.speed;el('duration').value=take.duration;
 el('seek').max=take.duration;el('pos').max=take.duration;
 el('undo').disabled=!undoStack.length;
 el('controls').replaceChildren();
 for(const [key,v] of Object.entries(lanes)){
  const b=document.createElement('button');b.textContent=v[0];b.classList.toggle('chosen',key===lane);
  b.classList.toggle('written',!!(key==='bend'?take.bend:take.plasma[key]));
  b.onclick=()=>{lane=key;selected=0;refresh()};el('controls').append(b)
 }
 el('detail').textContent=lanes[lane][4];numbers();draw()
}
function numbers(){
 const pts=points(),[t,y]=pts[selected];
 el('pos').value=+(take.duration*t).toFixed(3);el('value').value=+y.toFixed(3);
 el('value').min=lanes[lane][1];el('value').max=lanes[lane][2];
 el('unit').textContent=lane==='pressure'?'×':lane==='bend'?'¢':'%';
 el('pos').disabled=el('remove').disabled=!selected||selected===pts.length-1;
}
function geometry(){
 const g=el('graph'),w=g.clientWidth,h=g.clientHeight;
 const left=52,top=18,width=w-72,height=h-49;
 const [,lo,hi]=lanes[lane];
 return {w,h,left,top,width,height,x:t=>left+t*width,y:v=>top+height*(hi-v)/(hi-lo)}
}
function draw(){
 if(!take)return;
 const g=el('graph'),c=context,d=Math.min(devicePixelRatio,2);
 const {w,h,x,y,left,top,width,height}=geometry();
 if(g.width!==Math.round(w*d)||g.height!==Math.round(h*d)){g.width=Math.round(w*d);g.height=Math.round(h*d)}
 c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);
 const [,lo,hi]=lanes[lane],pts=points();
 c.font='11px monospace';c.lineWidth=1;c.strokeStyle='#30343e';c.fillStyle='#a3aab4';
 for(let i=0;i<=4;i++){
  c.textAlign='right';const v=lo+(hi-lo)*i/4;c.fillText(v,left-9,y(v)+4);
  c.beginPath();c.moveTo(left,y(v));c.lineTo(left+width,y(v));c.stroke();
  c.textAlign='center';c.fillText(fmt(take.duration*i/4),x(i/4),h-9);
  c.beginPath();c.moveTo(x(i/4),top);c.lineTo(x(i/4),top+height);c.stroke()
 }
 const grad=c.createLinearGradient(0,top,0,top+height);grad.addColorStop(0,'#ff996344');grad.addColorStop(1,'#ff996304');
 c.beginPath();pts.forEach(([t,v])=>c.lineTo(x(t),y(v)));c.strokeStyle='#ffb281';c.lineWidth=2;c.stroke();
 c.lineTo(x(1),y(lo));c.lineTo(x(0),y(lo));c.closePath();c.fillStyle=grad;c.fill();
 pts.forEach(([t,v],i)=>{c.fillStyle=i===selected?'#fff':'#ffb281';c.beginPath();c.arc(x(t),y(v),i===selected?6:4,0,Math.PI*2);c.fill()});
 const pos=player();c.fillStyle='#8ed5c2';c.fillRect(x(pos/take.duration)-.7,top-6,1.4,height+12);
 el('time').textContent=fmt(pos)+' / '+fmt(take.duration);el('seek').value=pos;
}
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
function bounds(){
 const [,lo,hi]=lanes[lane];
 return lane==='bend'?[Math.max(lo,Math.ceil(1200*Math.log2(12/take.root))),Math.min(hi,Math.floor(1200*Math.log2(96/take.root)))]:[lo,hi]
}
function move(t,v){
 const a=points(),[lo,hi]=bounds();
 if(selected>0&&selected<a.length-1){
  const eps=Math.min(.0001,(a[selected+1][0]-a[selected-1][0])/3);
  a[selected][0]=clamp(t,a[selected-1][0]+eps,a[selected+1][0]-eps)
 }
 a[selected][1]=clamp(+v.toFixed(3),lo,hi);put(a);numbers();draw()
}
function insert(t,v){
 const a=points();
 selected=a.findIndex(([x])=>Math.abs(t-x)<.0001);
 if(selected===-1){
  if(a.length>=256){selected=0;msg('256 points per lane');return}
  selected=a.findIndex(([x])=>x>t);
  a.splice(selected,0,[t,v]);put(a)
 }
 move(t,v)
}
function coords(e){
 const rect=el('graph').getBoundingClientRect(),g=geometry(),[,lo,hi]=lanes[lane];
 const px=e.clientX-rect.left,py=e.clientY-rect.top;
 return {px,py,t:clamp((px-g.left)/g.width,0,1),v:hi-(py-g.top)/g.height*(hi-lo)}
}
const graph=el('graph');
graph.onpointerdown=e=>{
 const {px,py,t,v}=coords(e),{x,y}=geometry();
 const i=points().findIndex(([a,b])=>Math.hypot(px-x(a),py-y(b))<11);
 remember();drag=true;graph.setPointerCapture(e.pointerId);
 if(i<0)insert(t,v);else selected=i;numbers();draw()
};
graph.onpointermove=e=>{if(drag){const {t,v}=coords(e);move(t,v)}};
graph.onpointerup=graph.onpointercancel=()=>{if(drag){drag=false;edited()}};
el('remove').onclick=()=>{remember();const a=points();a.splice(selected,1);put(a);selected--;edited()};
el('insert').onclick=()=>{
 const t=clamp(player()/take.duration,0,1),a=points();let i=1;
 while(a[i][0]<t)i++;
 const [u,b]=a[i-1],[v,c]=a[i];
 remember();insert(t,b+(c-b)*(t-u)/(v-u));edited()
};
el('pos').onchange=el('value').onchange=()=>{remember();move(+el('pos').value/take.duration,+el('value').value);edited()};
el('reset').onclick=()=>{remember();put(null);selected=0;edited()};
el('restore').onclick=()=>{remember();take={...copy(original),name:take.name,note:take.note};selected=0;edited()};
el('undo').onclick=()=>{if(!undoStack.length)return;const prev=undoStack.pop();lane=prev.lane;delete prev.lane;Object.assign(take,prev);selected=0;edited()};
for(const k of ['duration','root','speed'])el(k).onchange=()=>{
 const target=k==='speed'?take.plasma:take,old=target[k];remember();target[k]=+el(k).value;
 try{performanceScore(take)}catch{target[k]=old;undoStack.pop();refresh();msg('Check the range. Pitch including bends must stay between 12 and 96 Hz.');return}
 edited()
};
el('name').oninput=()=>take.name=el('name').value.trim()||original.name;
el('note').oninput=()=>take.note=el('note').value;
function download(blob,ext){
 const link=document.createElement('a');link.href=URL.createObjectURL(blob);
 link.download='Plasma-'+take.name.replace(/[^a-zA-Z0-9]+/g,'-')+'.'+ext;
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
el('score').onclick=()=>download(new Blob([JSON.stringify(performanceScore(take),null,2)],{type:'application/json'}),'json');
el('wav').onclick=()=>{
 const l=clip.getChannelData(0),r=clip.getChannelData(1),b=new DataView(new ArrayBuffer(44+l.length*6));
 function word(i,s){for(let j=0;j<s.length;j++)b.setUint8(i+j,s.charCodeAt(j))}
 function u(i,x){b.setUint32(i,x,true)}
 word(0,'RIFF');u(4,36+l.length*6);word(8,'WAVEfmt ');u(16,16);u(20,131073);u(24,48000);u(28,288000);u(32,1572870);word(36,'data');u(40,l.length*6);
 let p=44;
 for(let i=0;i<l.length;i++)for(let j=0;j<2;j++){
  const n=Math.round((j?r[i]:l[i])*8388607);b.setUint8(p++,n);b.setUint8(p++,n>>8);b.setUint8(p++,n>>16)
 }
 download(new Blob([b.buffer],{type:'audio/wav'}),'wav')
};
el('save').onclick=async()=>{
 const snapshot=copy(take);el('save').disabled=true;
 try{
  const score=performanceScore(snapshot);
  if(localProject){
   const r=await fetch('/api/performances',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(snapshot)});
   if(!r.ok)throw Error('Server unavailable');
  }else localStorage.setItem(portableKey,JSON.stringify([...takes.map(performanceScore),score]));
  takes.push(fromScore(score));list();msg(localProject?'Saved to project':'Saved to this browser');
 }catch{msg('Save failed. Export the score to keep this take.')}
 finally{el('save').disabled=false}
};
async function loadTakes(){
 try{
  const scores=localProject?await (await fetch('/api/performances')).json():JSON.parse(localStorage.getItem(portableKey)||'[]');
  takes=scores.map(fromScore);list()
 }catch{msg('Could not read saved takes. Check the local server.')}
}
window.addEventListener('resize',draw);
function tick(){if(playing&&!pending)draw();requestAnimationFrame(tick)}
choose(0);loadTakes();tick();

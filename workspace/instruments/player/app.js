'use strict';
const $=id=>document.getElementById(id);
const el=(tag,txt)=>{const e=document.createElement(tag);e.textContent=txt;return e};
const on=(id,fn)=>$(id).onclick=fn;
const active=(id,yes)=>{$(id).classList.toggle('on',!!yes);$(id).setAttribute('aria-pressed',!!yes)};
const notice=x=>$('notice').textContent=x;
const copy=x=>JSON.parse(JSON.stringify(x));
const fmt=t=>t.toFixed(1);
const playSurface=$('instrument'), nav=document.querySelector('nav');
const family=v=>v.actions?(+v.id<=30?'sediment':'induction'):v.pluck?'tension':'vessels';
const members=key=>voices.filter(v=>family(v)===key);
const lastVoice={vessels:byId('01'),tension:byId('11'),sediment:byId('21'),induction:byId('31')};
function linkedVoice(){
  const key=location.hash.slice(1);
  return Object.hasOwn(lastVoice,key)?lastVoice[key]:byId(key);
}
const startOptions=new URLSearchParams(location.search);
let current=linkedVoice()||lastVoice.tension,s=defaults(current),m=0,force=.7,speed=.5,orbit=0,latched=0,press=null;
let analyser,bins,xy=false;
let ctx,port,gain,init,peak=0,queue=[],playState,playing=false,showDemo=false,recording='',score,loop=false,elapsed=0,prior,replaceFn;
let savedId='',lastHit=null,loaded=false,downKey='',dampingKey='',buttons=[],chamber=[],remember=new Map();
const linear=()=>family(current)!=='vessels';
const snap=()=>({id:slot(current),c:s.c.slice(),pitch:s.pitch,wet:s.wet,m,force,speed,
  ...(linear()?{...(current.pluck?{edition:editions.has(current.id)?1:2}:{}),position:clamp(.5+s.angle/(2*Math.PI)),depth:s.radius}:{})});
const urlFor=code=>URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
function send(d){
  if(port)port.postMessage(d);
  else if(init)queue.push(copy(d));
}
function ready(){
  if(ctx?.state==='suspended')ctx.resume();
  if(init)return;
  init=true;
  const id=current.id,state=copy(s);
  startAudio(id,state).catch(e=>{
    console.error(e);notice('Audio unavailable · retry'); init=false;port=null;queue=[];
    ctx?.close();ctx=null;recording='';playing=false;refresh();
  });
}
async function startAudio(id,state){
  ctx=new AudioContext({latencyHint:'interactive'});
  const resume=ctx.resume();
  gain=ctx.createGain(); gain.gain.value=$('level').value/100;
  gain.connect(ctx.destination);
  let node;
  const url=urlFor(coreSource+processorSource);
  try{
    await ctx.audioWorklet.addModule(url);
    node=new AudioWorkletNode(ctx,'vessels',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2]});
    node.onprocessorerror=()=>{notice('Audio interrupted · reload page')};
    port=node.port;port.onmessage=e=>message(e.data);
  }catch(err){
    console.warn('Using browser fallback',err);
    const host={postMessage:d=>message(copy(d))};
    const P=new Function('AudioWorkletProcessor','sampleRate','registerProcessor',processorSource+'\nreturn VesselProcessor;');
    const Processor=P(class{constructor(){this.port=host}},ctx.sampleRate,()=>{});
    const p=new Processor();
    port={postMessage:d=>host.onmessage({data:copy(d)})};
    node=ctx.createScriptProcessor(1024,0,2);
    node.onaudioprocess=e=>{
      const l=e.outputBuffer.getChannelData(0),r=e.outputBuffer.getChannelData(1);
      for(let i=0;i<l.length;i+=128)p.process([],[[l.subarray(i,i+128),r.subarray(i,i+128)]]);
    };
  }finally{URL.revokeObjectURL(url)}
  analyser=ctx.createAnalyser();analyser.fftSize=4096;analyser.smoothingTimeConstant=.65;bins=new Float32Array(analyser.frequencyBinCount);node.connect(analyser);analyser.connect(gain);send({type:'select',id,s:state});
  for(const d of queue)send(d);
  queue=[];await resume;notice('Live · '+ctx.sampleRate/1000+' kHz');
}
$('level').oninput=()=>{if(gain)gain.gain.setTargetAtTime($('level').value/100,ctx.currentTime,.015)};
function gesture(p){
  Object.assign(s,p);delete s.hit;send({type:'gesture',p});
  if(playing&&showDemo==='housed'&&(p.c||p.wet!==undefined)){
    const patch={c:s.c,wet:s.wet};
    Object.assign(demoScore.tracks[0].events[0][1],patch);
    send({type:'preview',patch});
  }
}
function hit(a=-.72,r=.95,v=force,tool=m){
  ready();a=Math.atan2(Math.sin(a),Math.cos(a));gesture({hit:[v,a,r,tool]});lastHit={a,r,time:performance.now()};
}
function slider(parent,name,value,min,max,step,change,hint='',format=x=>Math.round(x*100)+'%'){
  const label=el('label',''),head=el('div',''),out=el('output',''),input=el('input','');
  label.className='slider';head.className='spread';head.append(el('span',name),out);
  input.type='range';input.min=min;input.max=max;input.step=step;input.setAttribute('aria-label',name);
  const set=x=>{input.value=x;out.textContent=format(+input.value)};
  input.oninput=()=>{set(+input.value);change(+input.value)};
  input.ondblclick=()=>{set(value);input.oninput()};
  label.append(head,input);if(hint)label.append(el('small',hint));$(parent).append(label);
  set(value);return set;
}
function updatePitch(){$('hz').textContent=fmt(current.root*s.pitch)+' Hz nominal'}
function mallet(i){
  m=i;[...$('mallets').children].forEach((b,k)=>b.classList.toggle('on',k===m));
  if(linear())['light','heavy','friction'].forEach((id,k)=>active(id,k===i));
}
['light','heavy','friction'].forEach((id,i)=>on(id,()=>mallet(i)));
for(const [i,name] of ['Felt','Leather','Wood','Metal'].entries()){
  const b=el('button',name);b.onclick=()=>mallet(i);$('mallets').append(b);
}
const setWet=slider('influence','Chamber influence',1,0,1,.01,x=>{if(x)amount=x;gesture({wet:x});active('dry',x===0)});
const setForce=slider('sliders','Force',.7,.02,1,.01,x=>{force=x;if(orbit||press?.bowing)gesture({rub:x})});
const setSpeed=slider('sliders','Speed',.5,.02,1,.01,x=>{speed=x;gesture({rate:x})});
const setTune=slider('sliders','Tuning',0,-1200,1200,1,cents=>{gesture({pitch:2**(cents/1200)});updatePitch()},'',x=>(x>0?'+':'')+x+' ¢');
const setContact=slider('sliders','Contact position',.37,0,1,.001,x=>gesture({angle:(2*x-1)*Math.PI}));
const setDepth=slider('sliders','Depth',.64,0,1,.001,x=>gesture({radius:x}));
for(const i of [3,4])$('sliders').children[i].querySelector('input').addEventListener('input',()=>trace(false));
const depthControl=$('sliders').children[4];
const tuneControl=$('sliders').children[2],contactControl=$('sliders').children[3];
function contact(a,r){
  gesture({angle:a,radius:r});setDepth(r);setContact(.5+a/(2*Math.PI));
}
function position(p){
  return {a:Math.PI*clamp(p.x/300,-1,1),r:clamp(.5+p.y/200)};
}
let amount=1;
on('dry',()=>{if(s.wet>0)amount=s.wet;gesture({wet:s.wet?0:amount});setWet(s.wet);active('dry',!s.wet)});
function change(v,patch,key=''){
  if(recording)return;
  if(playing&&showDemo)stop();
  if(loaded)remember.set(current.id,{patch:snap(),key:savedId});
  release(); current=v; s=defaults(v); savedId=key; amount=1;
  const flat=linear(),group=family(v);lastVoice[group]=v;
  for(const key of Object.keys(lastVoice))active(key,group===key);
  if(loaded||location.hash!=='#'+v.id)history.replaceState(null,'',location.pathname+'#'+v.id);
  const verbs=v.actions||[v.pluck||'Strike','Slap','Bow','Hand','Cloth'];
  const axes=v.axes||['Force','Speed','Contact position','Depth'];
  for(const [j,i] of [0,1,3,4].entries()){
    const label=$('sliders').children[i];
    label.querySelector('span').textContent=axes[j];
    label.querySelector('input').setAttribute('aria-label',axes[j]);
  }
  ['light','heavy','friction'].forEach((id,i)=>{$(id).textContent=verbs[i]});
  ['strike','slap','bow','hand','cloth'].forEach((id,i)=>{
    $(id).textContent=i===2?(v.actions?'Hold · '+verbs[i]:'Hold bow'):verbs[i];
    $(id).title=i<2?verbs[i]:i===2?'Toggle sustain · B':'Hold to damp · '+(i===3?'Space':'C');
  });
  $('travel').hidden=!v.actions;
  $('bare').title=verbs[0]+', sustained '+verbs[2].toLowerCase()+' and '+verbs[1].toLowerCase()+' without chamber';
  $('edition').hidden=!v.pluck;
  m=flat?0:1;
  if(patch){s.c=patch.c.slice();s.pitch=patch.pitch;s.wet=patch.wet;force=patch.force;speed=patch.speed;m=patch.m}
  if(flat){
    if(v.pluck)s.pitch=1;
    s.angle=((patch?.position??.37)*2-1)*Math.PI;s.radius=patch?.depth??.64;
    setContact(.5+s.angle/(2*Math.PI));setDepth(s.radius);
  }
  tuneControl.hidden=!!v.pluck;contactControl.hidden=depthControl.hidden=!flat;
  for(const id of ['mallets','rim','side'])$(id).hidden=flat;
  $('compare').hidden=!flat;
  if(v.pluck){
    const latest=byId(slot(v)),old=firstEdition(v);
    $('edition').replaceChildren(new Option('Revised',latest.id),new Option(old.name===latest.name?'First edition':old.name,old.id));
    $('edition').value=v.id;
  }
  $('tools').hidden=$('bow').hidden=!flat;
  $('toolLabel').textContent=flat?'Touch mode':'Playing';
  $('slap').hidden=!flat;
  playSurface.setAttribute('aria-label',flat?'Play along the instrument. Select '+verbs[2]+' to sustain.':'Play the bowl. Strike or drag around the rim.');
  $('total').textContent=members(group).length;
  buttons.forEach((b,i)=>b.hidden=family(voices[i])!==group);
  results=books[group].data;
  showStatus();
  s.rate=speed;mallet(m);lastHit=null;
  send({type:'select',id:v.id,s});loaded=true;
  document.documentElement.style.setProperty('--hot',v.color);
  $('title').textContent=pearlAvailable&&v.id==='21'?'Pearl Tide · Original':v.name;
  $('openBasin').hidden=!pearlAvailable||v.id!=='21';$('description').textContent=v.description;$('cue').textContent=v.cue;
  buttons.forEach((b,i)=>b.classList.toggle('selected',voices[i].id===slot(v)));
  $('scene').replaceChildren(new Option('Original',''),...v.scenes.map((sc,i)=>new Option(sc.name,''+i)),new Option('Custom','x'));
  $('scene').lastChild.disabled=true;
  if(v.id==='13')$('scene').add(new Option('Heat mirage · original','heat'),$('scene').lastChild);
  if(patch){
    const i=v.scenes.findIndex(sc=>sc.c.every((x,j)=>x===s.c[j]));
    $('scene').value=i>=0?String(i):defaults(v).c.every((x,j)=>x===s.c[j])?'':'x';
  }
  for(const id of ['horizontal','vertical'])$(id).replaceChildren(...v.controls.map((c,i)=>new Option(c.name,i)));
  $('vertical').value='1';xy=false;active('xy',false);
  $('controls').replaceChildren();
  chamber=v.controls.map((k,i)=>slider('controls',k.name,k.value,0,1,.01,x=>{
    const c=s.c.slice();c[i]=x;gesture({c});$('scene').value='x';
  },k.hint));
  chamber.forEach((set,i)=>set(s.c[i]));
  active('dry',!s.wet);setWet(s.wet);setSpeed(speed);setForce(force);setTune(Math.round(1200*Math.log2(s.pitch)));updatePitch();refresh();
}
const pearlAvailable=location.pathname.startsWith('/instruments/')&&!!document.querySelector('sonic-nav');
let openingBasin=false;
async function openBasin(){
  if(!pearlAvailable||openingBasin||recording)return;
  silence();openingBasin=true;
  try{
    const {openPearl}=await import('/expeditions/pearl/room.mjs');
    if(current.id==='21'&&!recording)await openPearl();
  }catch(e){console.error(e);notice('Could not load the bronze basin. Try again.')}
  finally{openingBasin=false}
}
on('openBasin',openBasin);
function selectVoice(v,play=true){
  if(recording)return;
  const remembered=remember.get(v.id);
  if(current!==v){
    change(v,remembered?.patch,remembered?.key);
  }
  if(play&&v.id==='21')openBasin();
  if(innerWidth<=940)buttons[voices.indexOf(byId(slot(v)))].scrollIntoView({block:'nearest',inline:'center'});
}
function switchEdition(v,scene){
  if(recording)return;
  const held=latched===3,previous=amount,same=slot(v)===slot(current)&&v.name===current.name;
  const remembered=remember.get(v.id);
  const state=same?{...snap(),c:scene?scene.c.slice():s.c.slice()}:remembered?.patch;
  change(v,state,scene||same?'':remembered?.key);
  if(same)amount=previous;
  if(scene)$('scene').value=String(v.scenes.indexOf(scene));
  if(held)hold(3);
}
$('edition').onchange=()=>switchEdition(byId($('edition').value));
$('scene').onchange=()=>{
  if($('scene').value==='heat'){
    const old=firstEdition(current);
    return switchEdition(old,old.scenes.find(x=>x.name==='Heat mirage'));
  }
  const c=$('scene').value===''?defaults(current).c:current.scenes[+$('scene').value].c.slice();
  gesture({c});chamber.forEach((set,i)=>set(c[i]));
};
on('reset',()=>{const d=defaults(current);gesture({c:d.c,pitch:1,wet:1});setWet(1);setTune(0);active('dry',false);updatePitch();$('scene').value='';$('scene').onchange()});
function stepVoice(n){
  const list=members(family(current));selectVoice(list[(list.indexOf(byId(slot(current)))+n+list.length)%list.length]);
}
for(const key of Object.keys(lastVoice))on(key,()=>{
  if(recording)return;
  selectVoice(lastVoice[key]);
});
window.addEventListener('hashchange',()=>{
  const voice=linkedVoice();
  if(voice&&!recording)selectVoice(voice);
});
on('prev',()=>stepVoice(-1));on('next',()=>stepVoice(1));
$('total').textContent=voices.length;
voices.forEach(v=>{
  const b=el('button',''),icon=el('canvas','');icon.width=100;icon.height=100;
  const g=icon.getContext('2d');g.scale(1/6,1/6);g.translate(-100,0);v.draw(g,defaults(v),0,.3);
  b.append(el('span',String(members(family(v)).indexOf(v)+1).padStart(2,'0')),icon,el('span',v.name),el('b',''));b.firstChild.className='num';
  b.onclick=()=>selectVoice(v);buttons.push(b);nav.append(b);
});
function rotate(mode){
  if(mode)ready();orbit=mode;
  active('rim',mode===1);active('side',mode===2);active('bow',mode===3);
  if(mode===3){gesture({rub:force,rate:speed});return}
  gesture(mode?{rub:force,rate:speed,radius:mode===1?.997:.65}:{rub:0});
}
let tracing=false,traceTime=0,lastTrace=0;
function trace(enable){
  tracing=enable;active('trace',enable);
  $('trace').textContent=enable?'Ⅱ Pause path':'▷ Trace path';
  if(enable){lastTrace=performance.now();if(!latched)hold(3)}
}
on('trace',()=>trace(!tracing));
function advanceTrace(t){
  if(!tracing||t-lastTrace<40)return;
  traceTime+=Math.min(.12,(t-lastTrace)/1000)/Number($('period').value);
  lastTrace=t;
  const u=traceTime%2,p=fieldPath(current,u>1?2-u:u);
  contact(p.angle,p.radius);
}
function hold(mode){latched=latched===mode?0:mode;if(!latched)trace(false);rotate(latched)}
function mute(type){
  if(type)ready();
  gesture({damp:type?1:0,cloth:type===2?1:0});active('hand',type===1);active('cloth',type===2);
}
function release(){trace(false);traceTime=0;press=null;downKey='';dampingKey='';latched=0;rotate(0);mute(0)}
on('strike',()=>linear()?hit(s.angle,s.radius,force,0):hit());
on('slap',()=>hit(s.angle,s.radius,force,1));on('bow',()=>hold(3));on('rim',()=>hold(1));on('side',()=>hold(2));
for(const [i,id] of ['hand','cloth'].entries()){
  const b=$(id);b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);mute(i+1)};
  b.onlostpointercapture=()=>mute(0);
  b.onclick=e=>{if(!e.detail){mute(i+1);setTimeout(()=>mute(0),400)}};
}
function point(e){
  const rect=playSurface.getBoundingClientRect(),scale=Math.min(rect.width/800,rect.height/600);
  const x=(e.clientX-rect.left-rect.width/2)/scale,y=(e.clientY-rect.top-rect.height/2)/scale;
  return {a:Math.atan2(y,x),r:Math.hypot(x,y)/178,x,y,t:e.timeStamp};
}
on('xy',()=>{xy=!xy;active('xy',xy)});
for(const id of ['horizontal','vertical'])$(id).onchange=()=>{
  const other=$(id==='horizontal'?'vertical':'horizontal');
  if(other.value===$(id).value)other.value=(+other.value+1)%4;
};
function moveXY(p){
  const c=s.c.slice(),x=+$('horizontal').value,y=+$('vertical').value;
  c[x]=clamp(.5+p.x/356);c[y]=clamp(.5-p.y/356);
  chamber[x](c[x]);chamber[y](c[y]);gesture({c});$('scene').value='x';
}
playSurface.onpointerdown=e=>{
  if(press||e.button!==0)return;
  ready();playSurface.setPointerCapture(e.pointerId);
  const p=point(e);press={...p,id:e.pointerId,drag:false,xy:xy||e.shiftKey};
  if(press.xy)return moveXY(p);
  if(tracing)trace(false);
  if(linear()){
    const {a,r}=position(p);contact(a,r);
    const v=e.pointerType==='pen'?clamp(force*e.pressure*1.6,.06):force;
    if(m===2){press.bowing=true;gesture({rub:v,rate:speed})}
    else hit(a,r,v);
    return;
  }
  if(p.r<=1.12)hit(p.a,clamp(p.r),e.pointerType==='pen'?clamp(force*e.pressure*1.6,.06):force);
};
playSurface.onpointermove=e=>{
  if(!press||press.id!==e.pointerId)return;
  const p=point(e),dist=Math.hypot(p.x-press.x,p.y-press.y);
  if(press.xy)return moveXY(p);
  if(tracing)trace(false);
  if(linear()){
    const {a,r}=position(p);contact(a,r);
    if(press.bowing)gesture({rub:force*(e.pointerType==='pen'?clamp(e.pressure*1.6):1)});
    return;
  }
  if(!press.drag&&(dist<6||p.r>1.15))return;
  const rate=clamp(dist/Math.max(1,p.t-press.t)*1.15,.04);
  press={...p,id:e.pointerId,drag:true};orbit=0;
  gesture({angle:p.a,radius:clamp(p.r),rate:.7*s.rate+.3*rate,rub:force*(e.pointerType==='pen'?clamp(e.pressure*1.6):1)});
};
playSurface.onlostpointercapture=e=>{if(press?.id===e.pointerId){if(press.drag||press.bowing)rotate(latched);press=null}};
window.onblur=()=>{if(press||downKey||dampingKey||s.damp)release()};
window.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||document.querySelector('dialog[open]'))return;
  const k=e.key.toLowerCase(),i='asdfghjk'.indexOf(k);
  if(k==='escape')return silence();
  if(e.target.matches('select,textarea,input:not([type=range])')||e.target.matches('input')&&k.startsWith('arrow'))return;
  if(e.repeat){if(k===' ')e.preventDefault();return}
  if(linear()&&i>=0){
    if(tracing)trace(false);
    const a=Math.PI*(2*(i+.5)/8-1);ready();contact(a,s.radius);
    if(m===2){downKey=k;rotate(3)}else hit(a,s.radius);
  }
  else if(linear()&&k==='b'){downKey=k;rotate(3)}
  else if(linear()&&/^[1-3]$/.test(k))mallet(+k-1);
  else if(linear()&&['4','r','e'].includes(k))return;
  else if(i>=0)hit(i*Math.PI/4-.5,i%2?.73:.98);
  else if(/^[1-4]$/.test(k))mallet(+k-1);
  else if(k==='r'||k==='e'){downKey=k;rotate(k==='r'?1:2)}
  else if(k===' '||k==='c'){dampingKey=k;mute(k===' '?1:2)}
  else if(k==='arrowleft'||k==='arrowright')stepVoice(k==='arrowleft'?-1:1);
  else return;
  e.preventDefault();
});
window.addEventListener('keyup',e=>{
  const k=e.key.toLowerCase();if(k!==downKey&&k!==dampingKey)return;
  if(linear()&&k===downKey&&orbit===3&&k!==' '&&k!=='c')rotate(latched);
  if(!linear()&&(k==='r'||k==='e'))rotate(latched);
  if(k===dampingKey){dampingKey='';mute(0)}if(downKey===k)downKey='';
});
function canvasSize(c){
  const w=c.clientWidth,h=c.clientHeight,d=Math.min(2,devicePixelRatio||1);
  if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
  const g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);return {g,w,h};
}
function spectrum(){
  const {g,w,h}=canvasSize($('spectrum'));
  g.font='10px ui-monospace,monospace';
  for(let i=0;i<=8;i+=2){
    const x=12+(w-32)*i/8;
    g.fillStyle='#8795a2';g.fillText(['50','200','800','3.2k','12.8k'][i/2],x-9,h-1);
    g.fillStyle='#38434d';g.fillRect(x,2,1,h-16);
  }
  if(!analyser)return;
  analyser.getFloatFrequencyData(bins);g.fillStyle=current.color;
  for(let a=0;a<w-32;a+=3){
    const pos=x=>Math.round(50*2**(8*x/(w-32))*analyser.fftSize/ctx.sampleRate);
    let db=-110;
    for(let i=pos(a);i<=pos(a+3);i++)db=Math.max(db,bins[i]||-110);
    const bar=clamp((db+83)/72)*(h-15);
    g.fillRect(12+a,h-14-bar,2,bar);
  }
}
let last=0;
function frame(t){
  requestAnimationFrame(frame);
  const dt=Math.min(.1,(t-last)/1000);last=t;advanceTrace(t);
  if(!linear()&&orbit){const a=s.angle+dt*(.4+speed*4.7);gesture({angle:a>Math.PI?a-2*Math.PI:a})}
  if(press?.drag&&t-press.t>95&&s.rub>0)gesture({rub:0});
  const {g,w,h}=canvasSize(playSurface),k=Math.min(w/800,h/600);
  g.translate(w/2,h/2);g.scale(k,k);g.translate(-400,-300);
  const shown=showDemo&&playing&&playState?playState:s;
  current.draw(g,shown,t/1000,clamp(peak*2));
  if(tracing&&!xy&&!press?.xy){
    g.save();g.beginPath();g.strokeStyle=current.color;g.globalAlpha=.68;g.lineWidth=1.8;
    g.setLineDash([4,6]);
    for(let j=0;j<=120;j++){
      const p=fieldPath(current,j/120);
      g.lineTo(400+300*p.angle/Math.PI,200+200*p.radius);
    }
    g.stroke();g.restore();
  }
  peak*=Math.exp(-dt*5);
  function marker(a,r,size,alpha){
    const x=linear()?400+300*a/Math.PI:400+178*r*Math.cos(a),y=linear()?300+(r-.5)*200:300+178*r*Math.sin(a);
    g.beginPath();g.arc(x,y,size,0,Math.PI*2);g.globalAlpha=alpha;g.strokeStyle='#fff';g.lineWidth=2.5;g.stroke();
    g.beginPath();g.arc(x,y,5,0,Math.PI*2);g.fillStyle='#fff';g.fill();g.globalAlpha=1;
  }
  if(linear()&&!xy&&!shown.rub)marker(shown.angle,shown.radius,10,.48);
  if(shown.rub)marker(shown.angle,shown.radius,10+8*shown.rub,.95);
  if(lastHit&&t>=lastHit.time&&t-lastHit.time<500)marker(lastHit.a,lastHit.r,8+(t-lastHit.time)/6,clamp(1-(t-lastHit.time)/500));
  if(xy||press?.xy){
    const x=222+356*s.c[+$('horizontal').value],y=478-356*s.c[+$('vertical').value];
    g.strokeStyle='#ffffffa0';g.lineWidth=2;g.strokeRect(222,122,356,356);
    g.beginPath();g.moveTo(x,122);g.lineTo(x,478);g.moveTo(222,y);g.lineTo(578,y);g.stroke();
    g.fillStyle=current.color;g.beginPath();g.arc(x,y,9,0,Math.PI*2);g.fill();
  }
  spectrum();if(playing||recording||t%500<24)drawStrip();
}
function message(d){
  if(d.track){
    release();
    if(recording==='layer')score.tracks.push(d.track);
    else score={duration:d.duration,tracks:[d.track]};
    recording='';playing=false;elapsed=0;refresh();drawStrip();return;
  }
  peak=Math.max(peak,d.peak);playState=d.state;
  if(playing||recording)elapsed=d.time;
  if(playing&&showDemo==='demo'&&linear()){
    const i=Math.min(2,Math.floor((elapsed-7.28)/(current.actions?10:6)));
    const part=i<0?'Dry body':current.scenes[i].name;
    if($('pass').textContent!==part)$('pass').textContent=part;
  }
  if(playing&&!d.playing){playing=false;showDemo=false;elapsed=0;refresh()}
}
function stop(){
  if(recording){release();send({type:'end'})}
  send({type:'stop'});playing=false;showDemo=false;elapsed=0;refresh();
}
function silence(){
  drone.pause();release();stop();send({type:'select',id:current.id,s});peak=0;
}
on('silence',silence);
function drawStrip(){
  const {g,w,h}=canvasSize($('strip')),view=showDemo?demoScore:score;
  const duration=recording==='new'?Math.max(10,Math.ceil(elapsed/10)*10):view?.duration||0;
  $('clock').textContent=fmt(elapsed)+' / '+fmt(duration)+' s';
  g.font='11px ui-monospace,monospace';g.fillStyle='#99a7b6';
  if(!view&&!recording){g.fillText('Record a phrase, then layer any instrument over it.',14,32);return}
  const tracks=recording==='new'?[]:view.tracks;
  const start=w>560?150:32,space=w-start-4;
  const row=h/(tracks.length+(recording?1:0));
  for(let i=0;i<=16;i++){g.fillStyle='#ffffff10';g.fillRect(start+i*space/16,0,1,h)}
  function line(i,v){
    const y=(i+.5)*row;
    g.fillStyle=v.color;g.fillText(w>560?v.name:v.id,10,y+3);
    g.fillRect(start,y,space,.5);return y;
  }
  tracks.forEach((tr,i)=>{
    const y=line(i,byId(tr.id));let rub=0,from=0;
    for(const [time,p] of tr.events){
      const x=start+time/duration*space;
      if(p.hit){const size=p.hit[0]*row*.8;g.fillRect(x,y-size/2,2,size)}
      if(rub){g.globalAlpha=.52;g.fillRect(from,y-row*rub*.35,x-from,row*rub*.7);g.globalAlpha=1}
      if(p.rub!==undefined)rub=p.rub;from=x;
    }
    if(rub)g.fillRect(from,y-row*rub*.35,w-from,row*rub*.7);
  });
  const x=start+space*clamp(elapsed/duration);
  if(recording){const y=line(tracks.length,current);g.fillStyle='#ffaaa4';g.fillRect(start,y-3,x-start,6)}
  g.fillStyle='#fff';g.fillRect(x,0,1.5,h);
}
function replace(fn){
  if(!score)return fn();
  replaceFn=fn;$('replace').showModal();
}
on('confirm',()=>{$('replace').close();replaceFn()});
function record(layer){
  ready();release();stop();recording=layer?'layer':'new';prior=copy(score||null);
  send({type:'record',id:current.id,s,score:layer?score:null});refresh();
}
on('rec',()=>recording?stop():replace(()=>record(false)));
on('layer',()=>record(true));
on('undo',()=>{stop();score=prior;prior=null;refresh()});
let demoScore;
function play(demo){
  if(playing&&demo&&showDemo===demo)return stop();
  ready();stop();showDemo=demo;playing=true;
  if(demo==='bare'||demo==='housed'){
    release();
    send({type:'select',id:current.id,s});
    demoScore=audition(current,s,force,demo==='bare'?0:s.wet||amount);
  }else if(demo){
    release();send({type:'select',id:current.id,s});
    demoScore=current.actions?fieldStudy(current):linear()?tensionStudy(current):example(current);
  }
  send({type:'play',score:demo?demoScore:score,loop});refresh();
}
on('play',()=>play(false));on('demo',()=>play('demo'));on('bare',()=>play('bare'));on('housed',()=>play('housed'));on('stop',stop);
on('loop',()=>{loop=!loop;active('loop',loop);send({type:'loop',loop})});
function download(name,obj){
  const a=el('a','');a.href=URL.createObjectURL(obj instanceof Blob?obj:new Blob([JSON.stringify(obj)],{type:'application/json'}));
  a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
on('saveScore',()=>download('Sonic-score.json',{format:score.tracks.some(tr=>family(byId(tr.id))!=='vessels')?'sonic/2':'vessels/1',score}));
on('drift',()=>replace(()=>{stop();prior=score;score=driftScore();refresh();notice('Slow Passage · 3 parts')}));
on('duet',()=>replace(()=>{stop();prior=score;score=confluence();refresh();notice('Confluence · 3 parts')}));
on('trio',()=>replace(()=>{stop();prior=score;score=trio();refresh();notice('Still Water · 3 parts')}));
on('load',()=>$('loadFile').click());
$('loadFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  try{
    if(file.size>24000000)throw Error();
    const loadedScore=readScore(JSON.parse(await file.text()));replace(()=>{stop();prior=score;score=loadedScore;refresh()});
  }catch{notice('Invalid Sonic score')}
};
let rendering=false;
on('wav',()=>{
  rendering=true;refresh();
  const url=urlFor(coreSource+waveSource+'\nonmessage=e=>{const b=wav(e.data);postMessage(b,[b])}');
  const worker=new Worker(url);
  function done(){worker.terminate();URL.revokeObjectURL(url);rendering=false;refresh()}
  worker.onmessage=e=>{download('Sonic.wav',new Blob([e.data],{type:'audio/wav'}));done()};
  worker.onerror=()=>{done();notice('Render failed')};worker.postMessage(score);
});
on('help',()=>$('instructions').showModal());
for(const b of document.querySelectorAll('.close'))b.onclick=()=>b.closest('dialog').close();
const drone=new Audio();
drone.preload='none';
function droneTime(t){return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')}
function droneGain(){drone.volume=$('droneLevel').value*$('level').value/10000}
$('droneLevel').oninput=droneGain;
$('level').addEventListener('input',droneGain);
drone.ontimeupdate=()=>{$('seek').value=drone.currentTime;$('droneClock').textContent=droneTime(drone.currentTime)};
$('seek').oninput=()=>{drone.currentTime=+$('seek').value};
drone.onplay=()=>{$('salt').textContent='Ⅱ Under the Salt';active('salt',true)};
drone.onpause=()=>{$('salt').textContent='▷ Under the Salt';active('salt',false)};
on('salt',async()=>{
  if(!drone.paused)return drone.pause();
  droneGain();try{await drone.play()}catch{notice('Drone unavailable')}
});
function refresh(){
  for(const b of [...buttons,...Object.keys(lastVoice).map($),$('drift'),$('duet'),$('prev'),$('next'),$('trio'),$('load'),$('demo'),$('bare'),$('housed'),$('edition'),$('saved')])b.disabled=!!recording;
  for(const id of ['play','wav','saveScore','layer'])$(id).disabled=!score||!!recording;
  $('layer').disabled||=score?.tracks.length>=4;
  $('wav').disabled||=rendering;$('wav').textContent=rendering?'Rendering…':'WAV ↓';
  $('undo').disabled=!prior||!!recording;
  $('play').textContent=playing&&!showDemo?'↺ Restart':'▶ Play';
  $('rec').textContent=recording?'■ Finish':'● Record';active('rec',recording);
  const heat=$('scene').querySelector('option[value="heat"]');
  if(heat)heat.disabled=!!recording;
  for(const id of ['bare','housed']){
    const selected=playing&&showDemo===id;
    active(id,selected);$(id).textContent=(selected?'■ ':'▷ ')+(id==='bare'?'Dry':'Chamber');
  }
  if(!playing||showDemo!=='demo')$('pass').textContent='Same phrase';
  $('demo').textContent=playing&&showDemo==='demo'?'■ Stop étude':'▷  Play étude';
  $('saved').replaceChildren(new Option('Saved mixes · '+results.mixes.length,''),...results.mixes.map(x=>new Option(x.name+' · '+storedVoice(x.patch).name,x.key)));
  $('saved').value=savedId;
  $('save').options[2].disabled=!savedId;
  buttons.forEach((b,i)=>{
    const r=results.reviews.filter(x=>storedVoice(x.patch)===voices[i]).at(-1);
    b.lastChild.textContent=r?.rating===3?'★':r?.rating===2?'♥':'';
  });
  drawStrip();
}
const remote=location.protocol==='http:'||location.protocol==='https:';
const books={};
for(const key of ['vessels','tension','sediment','induction']){
  const format=key+'.results.1';
  books[key]={key,format,url:key==='vessels'?'/api/results':'/api/'+key,
    data:{format,revision:0,mixes:[],reviews:[]},status:'Connecting…',busy:true,pending:false};
}
let results=books[family(current)].data,rating=1;
function showStatus(){
  const b=books[family(current)];
  $('storage').textContent=b.status;
  for(const id of ['submit','save','review','import'])$(id).disabled=b.busy;
  $('retry').hidden=!remote||!b.pending;$('retry').disabled=b.busy;
}
function publish(b){
  if(family(current)!==b.key)return;
  results=b.data;showStatus();refresh();
}
function cache(b){
  try{
    localStorage.setItem(b.format,JSON.stringify(b.data));
    if(b.pending)localStorage.setItem(b.format+'.pending',JSON.stringify({base:b.base,data:b.data}));
    else localStorage.removeItem(b.format+'.pending');
    return true;
  }catch{return false}
}
async function requestBook(b,body){
  const r=await fetch(b.url,{cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
  if(!r.ok)throw Error('Save error '+r.status);
  const data=await r.json();
  if(data.format!==b.format)throw Error('Unexpected project format');
  return data;
}
async function write(b=books[family(current)]){
  if(b.busy)return;
  b.busy=true;b.pending=remote;
  const cached=cache(b);
  if(remote){
    b.status='Syncing…';publish(b);
    try{
      const latest=await requestBook(b);
      const merged=latest.revision===b.base?.revision&&JSON.stringify(latest)===JSON.stringify(b.base)?b.data:mergeResults(latest,b.data,b.base);
      const updated=JSON.stringify(merged)===JSON.stringify(latest)?latest:await requestBook(b,merged);
      b.base=copy(updated);b.data=updated;b.pending=false;b.status='Saved to project';cache(b);
    }catch{b.status=cached?'Saved in browser · sync pending':'Session only · download Results'}
  }else b.status=cached?'Saved in browser · export Results to share':'Session only · download Results';
  b.busy=false;publish(b);
}
async function restore(b){
  let cached,pending;
  try{cached=JSON.parse(localStorage.getItem(b.format));pending=JSON.parse(localStorage.getItem(b.format+'.pending'))}catch{}
  try{
    if(remote){
      const data=await requestBook(b);
      b.base=copy(data);b.data=data;b.status='Project connected';
      if(pending){
        b.data=mergeResults(data,pending.data,pending.base);b.pending=true;
      }else if(!data.revision&&cached?.mixes&&cached.format===b.format&&(cached.mixes.length||cached.reviews.length)){
        b.data=mergeResults(data,cached);b.pending=true;
      }
      if(b.pending)b.status='Browser changes · sync pending';
      else cache(b);
    }else{
      if(cached)b.data=mergeResults(b.data,cached);
      b.status='Browser only · export Results to share';
    }
  }catch{
    if(cached?.format===b.format)b.data=cached;
    b.base=pending?.base;b.pending=remote;
    b.status='Project offline · browser copy';
  }
  b.busy=false;publish(b);
}
on('retry',()=>write());
function retryChanges(){
  for(const b of Object.values(books))if(b.pending&&!b.busy)write(b);
}
window.addEventListener('online',retryChanges);
if(remote)setInterval(retryChanges,20000);
on('import',()=>$('importFile').click());
$('importFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  try{
    if(file.size>4000000)throw Error();
    const data=JSON.parse(await file.text()),b=Object.values(books).find(b=>b.format===data.format);
    if(!b||b.busy||recording)throw Error();
    const merged=mergeResults(b.data,data);
    if(family(current)!==b.key)selectVoice(lastVoice[b.key],false);
    b.data=merged;await write(b);notice('Results imported · '+b.key);
  }catch{notice('Invalid results or busy player')}
};
$('saved').onchange=()=>{
  const x=results.mixes.find(x=>x.key===$('saved').value);
  if(x)change(storedVoice(x.patch),x.patch,x.key);else{savedId='';refresh()}
};
$('save').onchange=()=>{
  const action=$('save').value;$('save').value='';
  if(action==='new'){$('mixName').value='';$('naming').showModal()}
  if(action==='update'&&savedId){
    const currentMix=results.mixes.find(x=>x.key===savedId);
    currentMix.patch=snap();currentMix.updated=new Date().toISOString();write();
  }
};
$('newForm').onsubmit=e=>{
  e.preventDefault();const name=$('mixName').value.trim();if(!name)return;
  savedId=crypto.randomUUID();results.mixes.unshift({name,key:savedId,patch:snap(),updated:new Date().toISOString()});
  $('naming').close();write();
};
function choose(i){rating=i;[...$('rating').children].forEach((b,j)=>b.classList.toggle('on',i===j))}
[...$('rating').children].forEach((b,i)=>b.onclick=()=>choose(i));
on('review',()=>{$('subject').textContent=current.name;$('comment').value='';choose(1);$('feedback').showModal()});
on('submit',()=>{
  results.reviews.push({rating,patch:snap(),comment:$('comment').value.trim(),at:new Date().toISOString()});
  $('feedback').close();write();
});
on('backup',()=>download($(family(current)).textContent+'-results.json',results));
if(remote){
  fetch('/under-the-salt.wav',{method:'HEAD'}).then(r=>{
    if(r.ok){drone.src='/under-the-salt.wav';$('drone').hidden=false}
  }).catch(()=>{});
}
change(current);
if(current.id==='21'&&!['scene','mix','original'].some(k=>startOptions.has(k)))openBasin();
if(startOptions.has('scene')){
  const index=startOptions.get('scene');
  if(current.scenes[index] && /^\d+$/.test(index)){
    $('scene').value=index;
    $('scene').onchange();
  }
}
const startVoice=current,startState=s;
for(const b of Object.values(books))restore(b).then(()=>{
  if(startOptions.has('mix')&&family(startVoice)===b.key&&current===startVoice&&s===startState&&!recording){
    const mix=b.data.mixes.find(x=>x.key===startOptions.get('mix')&&x.patch.id===slot(current));
    if(mix)change(storedVoice(mix.patch),mix.patch,mix.key);
    else notice('Saved mix unavailable · playing original');
  }
});
requestAnimationFrame(frame);

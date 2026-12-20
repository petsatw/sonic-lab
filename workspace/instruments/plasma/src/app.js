const $=id=>document.getElementById(id);
const icons={
 play:'M6 4L20 12L6 20Z',pause:'M6 4H10V20H6ZM14 4H18V20H14Z',
 next:'M5 5L16 12L5 19ZM19 5V19',prev:'M19 5L8 12L19 19ZM5 5V19',
 heart:'M20.8 5.8C18.4 3.3 14.6 3.5 12 6.4C9.4 3.5 5.6 3.3 3.2 5.8C.5 8.7 2 12.5 4.2 14.6L12 21L19.8 14.6C22 12.5 23.5 8.7 20.8 5.8Z',
 help:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12ZM9.4 9A2.7 2.7 0 1 1 13 11.5Q12 12 12 14M12 17h.01',
 compare:'M4 4H10V20H4ZM14 4H20V20H14Z',save:'M6 3H18V21L12 17L6 21Z',
 down:'M12 3V15M7 10L12 15L17 10M4 15V20H20V15',upload:'M12 15V3M7 8L12 3L17 8M4 15V20H20V15',
 close:'M6 6L18 18M6 18L18 6',repeat:'M17 2L21 6L17 10M21 6H7Q3 6 3 10M7 22L3 18L7 14M3 18H17Q21 18 21 14',
 volume:'M3 9H7L12 4V20L7 15H3ZM16 8Q19 12 16 16M19 5Q25 12 19 19',mute:'M3 9H7L12 4V20L7 15H3ZM16 9L22 15M22 9L16 15',
 reset:'M3 4V10H9M3 10A9 9 0 1 1 5 18',undo:'M9 5L3 11L9 17M3 11H14Q21 11 21 19',
 chevron:'M6 10L12 16L18 10',trash:'M4 6H20M9 6V3H15V6M6 6L7 21H17L18 6M10 10V17M14 10V17',
 body:'M2 12L12 17L22 12M2 17L12 22L22 17M2 7L12 2L22 7L12 12Z',
 motion:'M1 12C6 -9 9 33 14 12S20 8 23 12',surface:'M3 10V14M7 6V18M12 2V22M17 8V16M21 5V19',
 space:'M4 15C-1 10 12 1 19 5S14 24 5 19S15 -1 20 10S3 24 4 15Z',
 eq:'M4 8V16M9 4V20M14 10V14M19 6V18'
};
function icon(name,size=17){return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+(['play','pause','prev','next'].includes(name)?'currentColor':'none')+'" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"><path d="'+icons[name]+'"/></svg>'}
document.querySelectorAll('[data-icon]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon)));
const parts=['Body','Motion','Surface','Space'],colors=['#ffae87','#98d6ca','#c2afff','#97cafe'];
const clone=p=>JSON.parse(JSON.stringify(p)), code=p=>JSON.stringify(p), pad=n=>String(n).padStart(2,'0');
const key='sonic.plasma.field02.v1',ids=voices.map((v,i)=>i),dur=30;
let store={liked:[],top:[],saved:[]},local=true;
try{let s=JSON.parse(localStorage.getItem(key));if(s)store=readChoices(s)}catch{local=false}
let message;
function toast(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(message);message=setTimeout(()=>$('toast').hidden=true,3300)}
let p=patchFor(1), savedId=null,tab='All', comparing=false,undo=[],drafts={},playing=false,looping=true;
let ctx,main,source,origin=0,position=0,bufferKey='',activeBuffer=null,bars=stats[1].bars,volume=55;
const current=()=>comparing?patchFor(0):p;
const saved=()=>store.saved.find(s=>s.key===savedId);
const title=()=>comparing?'Plasma 25':saved()?.name||voices[p.id][0];
const dirty=()=>code(p)!==code(saved()?.patch||patchFor(p.id));
const choice=()=>savedId??p.id;
function view(){
 if(tab==='Saved')return store.saved.map(s=>s.key);
 if(tab==='Liked')return [...store.top,...ids.filter(i=>store.liked.includes(i)&&!store.top.includes(i))];
 return ids.filter(i=>i&&(tab!=='Picks'||voices[i][7]));
}
function tiny(i){
 let lines='';
 const peaks=stats[i].bars;
 for(let j=0;j<15;j++){
  const n=peaks[4+j*6],h=1+9*(n/100)**2;
  lines+='M'+(1+j*2.65)+' '+(12-h)+'v'+(h*2);
 }
 return '<svg viewBox="0 0 40 24" class="mini" aria-hidden="true"><path d="'+lines+'" stroke="currentColor" stroke-width="1.65" stroke-linecap="round"/></svg>';
}
function like(i){change({type:'like',study:i,on:!store.liked.includes(i)});library();heart()}
function heart(){
 $('like').classList.toggle('on',store.liked.includes(current().id));
 $('like').setAttribute('aria-pressed',store.liked.includes(current().id));
 $('like').title='Like the base sound';
}
function library(scroll=false){
 const list=$('list'),items=view();list.replaceChildren();
 $('count').textContent=items.length+(items.length===1?' SOUND':' SOUNDS');
 document.querySelectorAll('[data-tab]').forEach(b=>{b.classList.toggle('active',b.dataset.tab===tab);b.setAttribute('aria-pressed',b.dataset.tab===tab)});
 if(!items.length)list.innerHTML='<div class="empty">'+(tab==='Saved'?'Save a mix to keep its exact settings here.':'Click a heart to shortlist a sound.')+'</div>';
 for(const k of items){
  const s=store.saved.find(a=>a.key===k), i=s?s.patch.id:k;
  const entry=document.createElement('div'),base=voices[i],active=k===choice();
  entry.className='entry'+(active?' selected':'');entry.style.setProperty('--c',base[2]);
  const b=document.createElement('button');b.className='open';b.title=base[1];
  b.innerHTML='<span class="num">'+(active&&playing?icon('eq',15):pad(i))+'</span>'+tiny(i)+'<span class="text"></span>';
  b.querySelector('.text').textContent=s?s.name:base[0];b.setAttribute('aria-label','Play '+(s?s.name:base[0]));
  b.onclick=()=>choose(k);entry.append(b);
  if(tab==='Liked'){
   const star=document.createElement('button'),marked=store.top.includes(i);
   star.className='favorite'+(marked?' on':'');star.textContent=marked?'★':'☆';
   star.title=marked?'Remove from top picks':'Mark as a top pick';
   star.setAttribute('aria-label',star.title+' · '+base[0]);star.setAttribute('aria-pressed',marked);
   star.onclick=()=>{change({type:'top',study:i,on:!marked});library();update()};
   entry.append(star);
  }
  const h=document.createElement('button'); h.className='heart'+(!s&&store.liked.includes(i)?' on':'');h.innerHTML=icon(s?'trash':'heart',15);
  h.title=s?'Delete saved mix':store.liked.includes(i)?'Unlike':'Like';h.setAttribute('aria-label',h.title+' '+(s?s.name:base[0]));
  h.onclick=s?()=>remove(s):()=>like(i);entry.append(h);list.append(entry);
 }
 if(scroll)list.querySelector('.selected')?.scrollIntoView({block:'nearest',inline:'nearest'});
}
$('filters').onclick=e=>{if(e.target.dataset.tab){tab=e.target.dataset.tab;library();$('list').scrollTop=0;$('list').scrollLeft=0}};
function choose(k){
 const s=store.saved.find(a=>a.key===k);
 if(!savedId)drafts[choice()]=clone(p);
 savedId=s?k:null;p=clone(s?.patch||drafts[k]||patchFor(k));undo=[];comparing=false;
 update();playAt(0);library(true);
}
function step(d){const v=view();if(!v.length){toast('Choose All or Picks to browse sounds.');return}let i=v.indexOf(choice());choose(v[i===-1?(d>0?0:v.length-1):(i+d+v.length)%v.length])}
$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);
$('refOpen').onclick=()=>choose(0);
$('like').onclick=()=>like(current().id);
$('ab').onclick=()=>{
 comparing=!comparing;update(); const t=now();playAt(t);library();
};
function fill(el,suffix='%'){
 el.style.setProperty('--pct',100*(el.value-el.min)/(el.max-el.min)+'%');
 if(el.nextElementSibling?.tagName==='OUTPUT')el.nextElementSibling.textContent=el.value+suffix;
}
function remember(){undo.push(clone(p));if(undo.length>60)undo.shift()}
function edited(){comparing=false;update();requestRender()}
function slider(el,fn){
 let pending=false;
 el.oninput=()=>{if(!pending){remember();pending=true}fn(+el.value);edited()};
 el.onchange=el.onblur=()=>pending=false;
}
const tips=['Amplitude of the bass and lower harmonics','Strength of the energy and pitch gesture','Amplitude of the upper partials','Stereo spread, panning and delayed returns'];
parts.forEach((name,i)=>{
 const node=document.createElement('div');
 node.className='part grid';node.style.setProperty('--part',colors[i]);
 node.innerHTML='<div class="parttitle">'+icon(name.toLowerCase())+'<div><strong>'+name+'</strong><small id="base'+i+'"></small></div></div>'+
 '<div class="select"><select id="donor'+i+'" aria-label="Borrow '+name+' from"></select>'+icon('chevron',16)+'</div>'+
 '<div class="slider"><input aria-label="'+name+' influence" id="mix'+i+'" type="range" min="0" max="100"><output></output></div>'+
 '<div class="slider" title="'+tips[i]+'"><input aria-label="'+name+' level or depth" id="depth'+i+'" type="range" min="0" max="150"><output></output></div>';
 $('parts').append(node);
 const sel=$('donor'+i);
 sel.onchange=()=>{remember();p.source[i]=+sel.value;p.amount[i]=p.source[i]===p.id?0:p.amount[i]||50;edited()};
 slider($('mix'+i),v=>{p.amount[i]=v;if(v&&p.source[i]===p.id)p.source[i]=suggest(i)});
 slider($('depth'+i),v=>p.depth[i]=v);
});
function suggest(i){const id=[3,11,4,2][i];return p.id===id?1:id}
slider($('odd'),v=>p.odd=v);slider($('speed'),v=>p.speed=v);
$('reset').onclick=()=>{remember();p=patchFor(p.id);edited()};
$('undo').onclick=()=>{if(undo.length){p=undo.pop();edited()}};
function update(){
 const id=current().id, base=voices[id],c=base[2];document.documentElement.style.setProperty('--tint',c);
 $('serial').textContent=id?'Study '+pad(id):'Reference';$('name').textContent=title();
 $('pick').textContent=store.top.includes(id)?'★  Your top pick':base[7]?'✦  Pick':'';
 $('edited').textContent=comparing?'Comparing':dirty()?'Edited':saved()?'Saved':'';
 $('cue').textContent=base[1];$('ab').classList.toggle('on',comparing);
 $('ab').setAttribute('aria-pressed',comparing);$('ab').innerHTML=icon('compare')+(comparing?'Back to mix':'Reference');
 const target=saved();
 $('saveChanges').disabled=!target||!dirty();
 $('saveTarget').textContent=target?target.name+(dirty()?'':' · Up to date'):'Select a saved mix first';
 $('undo').disabled=!undo.length;$('reset').disabled=code(p)===code(patchFor(p.id));
 $('hint').textContent=comparing?'Hearing Plasma 25. Your mix is intact. Edit a control or press R to return.':'Influence blends in the borrowed part. At 0% you hear the base, at 100% the borrowed part.';
 heart();
 for(let i=0;i<4;i++){
  const sel=$('donor'+i);
  if(sel.dataset.base!==String(p.id)){
    sel.dataset.base=p.id;sel.replaceChildren();
    for(const k of [p.id,...ids.filter(k=>k!==p.id)]){
      const label=k===p.id?'Choose sound…':voices[k][0]+' · '+voices[k][i+3];
      sel.add(new Option(label,k));
    }
  }
  sel.value=p.source[i];sel.title=sel.selectedOptions[0].text;
  $('base'+i).textContent=voices[p.id][i+3];
  for(const group of ['mix','depth']){
   const el=$(group+i);el.value=(group==='mix'?p.amount:p.depth)[i];fill(el)
  }
  $('mix'+i).title=p.source[i]===p.id?'Drag to try '+voices[suggest(i)][0]+' or choose a source':voices[p.source[i]][i+3]+' influence';
 }
 for(const k of ['odd','speed']){$(k).value=p[k];fill($(k),k==='odd'?'%':'×')}
 bars=stats[id].bars;drawField(0);drawWave();
}
// Schedule only the newest request. An edit keeps the transport running during synthesis.
let worker,rendering=false,ticket=0,wanted=0,epoch=0,command='idle',debounce;
const cache=new Map();
function report(s){$('state').textContent=s}
function now(){
 if(!source||!playing)return position;
 const t=Math.max(0,ctx.currentTime-origin);
 return looping?t%dur:Math.min(dur,t);
}
function stopSource(){
 if(!source)return;
 const t=ctx.currentTime, {amp,node}=source;
 amp.gain.cancelScheduledValues(t);amp.gain.setValueAtTime(amp.gain.value,t);amp.gain.linearRampToValueAtTime(0,t+.046);
 node.onended=null;node.stop(t+.05);source=null;
}
function startSource(at){
 if(!playing||!activeBuffer)return;
 stopSource();
 const amp=ctx.createGain(),node=ctx.createBufferSource(),t=ctx.currentTime;
 node.buffer=activeBuffer;node.loop=looping;node.connect(amp);amp.connect(main);
 amp.gain.setValueAtTime(0,t);amp.gain.linearRampToValueAtTime(1,t+.046);
 node.onended=()=>{if(source?.node===node){playing=false;source=null;position=0;transport();library()}};
 origin=t-at;source={node,amp};node.start(t,at);
}
function transport(){
 $('play').innerHTML=icon(playing?'pause':'play');$('play').setAttribute('aria-label',playing?'Pause':'Play');
 $('loop').classList.toggle('on',looping);$('loop').setAttribute('aria-pressed',looping);
 if(command!=='waiting')report((playing?'Playing':'Ready')+'  ·  48 kHz  /  Stereo  ·  '+(comparing?'25% reference':dirty()?'Custom mix':'Level matched'));
 drawWave()
}
function fail(error){rendering=false;playing=false;stopSource();transport();report('Playback unavailable');toast('Audio error. '+error.message);console.error(error)}
function init(){
 if(!ctx){
   ctx=new (window.AudioContext||window.webkitAudioContext)();
   main=ctx.createGain();main.gain.value=volume*.01;main.connect(ctx.destination);
 }
 if(ctx.state!=='running')ctx.resume().catch(fail);
}
function playAt(at){
 try{
  init();position=at>=dur?0:at;playing=true;
  stopSource();transport();requestRender(true);
 }catch(err){fail(err)}
}
function toggle(){
 if(playing){position=now();playing=false;stopSource();transport()}else playAt(position);
 library()
}
$('play').onclick=toggle;
$('loop').onclick=()=>{const t=now();looping=!looping;if(source)startSource(t);transport()};
function setVolume(v){
 $('volume').value=v;fill($('volume'));$('mute').innerHTML=icon(v?'volume':'mute');
 $('mute').setAttribute('aria-label',v?'Mute':'Unmute');
 if(main)main.gain.setTargetAtTime(v*.01,ctx.currentTime,.018);
}
$('mute').onclick=()=>setVolume(+$('volume').value?0:volume);
$('volume').oninput=()=>{const v=+$('volume').value;volume=v||volume;setVolume(v)};
$('seek').oninput=()=>{position=+$('seek').value;if(source)startSource(position);drawWave()};
function requestRender(immediate=false){
 ++wanted; if(immediate)epoch++;
 command='waiting';report('Rendering '+title()+'…');
 if(immediate){clearTimeout(debounce);debounce=null;dispatch()}
 else if(!debounce&&!rendering)debounce=setTimeout(()=>{debounce=null;dispatch()},32);
}
function dispatch(){
 if(rendering||command!=='waiting')return;
 const patch=clone(current()),k=code(patch),group=epoch;
 if(cache.has(k)){receive(cache.get(k),k);return}
 rendering=true;ticket=wanted;
 const gain=10**(stats[patch.id].trim/20);
 const accept=data=>{
  rendering=false;
  if(!data||!data.L){fail(Error('No sound. Raise Body or Surface.'));return}
  if(ticket!==wanted){
   if(group===epoch&&playing&&patch.id===current().id) {receive(data,k);command='waiting'}
   dispatch();return
  }
  cache.set(k,data);
  while(cache.size>6)cache.delete(cache.keys().next().value);
  receive(data,k);
 };
 if(!worker&&!useMain){
   try{
    const url=URL.createObjectURL(new Blob([engine,'\nonmessage=e=>{const a=audition(e.data.patch,e.data.gain);postMessage(a,[a.L.buffer,a.R.buffer])}'],{type:'text/javascript'}));
    worker=new Worker(url);URL.revokeObjectURL(url);
    worker.onerror=e=>{e.preventDefault();worker.terminate();worker=false;rendering=false;useMain=true;dispatch()};
   }catch{useMain=true}
 }
 if(useMain){setTimeout(()=>{try{accept(fallback(patch,gain))}catch(e){fail(e)}},0)}
 else {worker.onmessage=e=>accept(e.data);worker.postMessage({patch,gain})}
}
let useMain=false;
const fallback=(p,gain)=>new Function(engine+'\nreturn audition')()(p,gain);
function receive(data,k){
 command='idle';bars=data.bars;
 if(ctx){
  if(k!==bufferKey){
   activeBuffer=ctx.createBuffer(2,data.L.length,48000);
   activeBuffer.copyToChannel(data.L,0);activeBuffer.copyToChannel(data.R,1);bufferKey=k;
  }
  if(playing)startSource(now());
 }
 transport()
}
function modal(title,html){
 $('modalTitle').textContent=title;$('body').innerHTML=html;$('modal').showModal();
}
$('close').onclick=()=>$('modal').close();
$('help').onclick=()=>{
 modal('Playing Plasma','<p><strong>Listen.</strong> Click a sound or use the arrow keys. Picks are five suggestions for a gentler pulse. The heart shortlists a base sound. Under Liked, star your top choices. Each study loops a 30-second window.</p><p><strong>Borrow.</strong> Each row blends one part from a second study. Choosing a source starts at 50%. Dragging an empty influence slider suggests a source. Levels change the bass and upper layers. Depth changes the energy gesture and spatial effects. Double-click any slider to restore its default.</p><p><strong>Compare.</strong> Press R for the 25% reference at the same point, then R again to return. Level matching uses a fixed trim for each base sound. Edits can change loudness.</p><p><strong>Keep it.</strong> Edits to studies stay with them while you browse. Selecting a saved mix recalls its settings. Save changes updates it in place. Save as new mix makes a separate copy. The local workshop writes hearts and saved mixes to the project. In the file edition, Copy results collects all your choices for chat. Export a mix file for a portable copy or a 24-bit WAV to listen elsewhere.</p><div class="actions"><button id="mobileImport">Import mix</button></div>');
 $('mobileImport').onclick=()=>{$('modal').close();$('file').click()}
};
function add(name,patch){
 drafts[choice()]=clone(p);
 const s={key:'mix-'+uid(),name,patch:clone(patch)};
 change({type:'save',mix:s});savedId=s.key;tab='Saved';p=clone(patch);undo=[];comparing=false;library(true);update();requestRender();
 if(!hosted)toast(local?'Saved to this browser':'Session only. Copy results before closing.')
}
function showSaveOptions(open){
 $('saveOptions').hidden=!open;
 $('save').setAttribute('aria-expanded',String(open));
}
$('save').onclick=()=>showSaveOptions($('saveOptions').hidden);
function dismissSaveOptions(e){
 if(!$('saveOptions').hidden&&!$('saveBox').contains(e.target))showSaveOptions(false);
}
document.addEventListener('click',dismissSaveOptions);
document.addEventListener('focusin',dismissSaveOptions);
$('saveBox').onkeydown=e=>{
 if(e.key==='Escape'){
  showSaveOptions(false);$('save').focus();
 }else if(e.key==='ArrowDown'||e.key==='ArrowUp'){
  e.preventDefault();
  const items=[$('saveChanges'),$('saveAs')].filter(b=>!b.disabled);
  const index=items.indexOf(e.target),step=e.key==='ArrowDown'?1:-1;
  showSaveOptions(true);
  items[index<0?(step>0?0:items.length-1):(index+step+items.length)%items.length].focus();
 }
 if(['Escape','ArrowDown','ArrowUp',' '].includes(e.key))e.stopPropagation();
};
$('saveChanges').onclick=()=>{
 showSaveOptions(false);
 const target=saved();
 if(!target||!dirty())return;
 change({type:'update',key:target.key,patch:clone(p)});
 update();
 $('save').focus();
 if(!hosted)toast(local?'Changes saved to this browser':'Session only. Copy results before closing.');
};
$('saveAs').onclick=()=>{
 showSaveOptions(false);
 const patch=clone(p);
 modal('Save as new mix','<form><input id="mixName" aria-label="Mix name" maxlength="38" required><div class="actions"><button class="solid">Save new mix</button></div></form>');
 const el=$('mixName'),base=saved()?.name||voices[p.id][0];
 let number=store.saved.length+1;
 do{
  const suffix=' '+number++;
  el.value=base.slice(0,38-suffix.length)+suffix;
 }while(store.saved.some(s=>s.name===el.value));
 el.select();
 el.form.onsubmit=e=>{e.preventDefault();if(!el.value.trim())return;$('modal').close();add(el.value.trim(),patch)};
};
function remove(s){
 modal('Delete saved mix?','<p id="deleteName"></p><div class="actions"><button id="cancel">Cancel</button><button class="solid" id="remove">Delete</button></div>');
 $('deleteName').textContent=s.name;$('cancel').onclick=()=>$('modal').close();
 $('remove').onclick=()=>{change({type:'delete',key:s.key});delete drafts[s.key];if(savedId===s.key)savedId=null;library();update();$('modal').close()}
}
function download(value,type,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([value],{type}));a.download=name;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
$('export').onclick=()=>{
 const patch=clone(p),name=saved()?.name||voices[p.id][0],file='Plasma-'+name.replace(/[^a-z0-9]+/gi,'-');
 modal('Export','<p id="fileName"></p><p>The WAV uses your mix settings and the base study’s listening trim. Monitor volume and the reference switch have no effect on exports.</p><div class="actions"><button id="allJson">All results · JSON</button><button id="json">Mix file · JSON</button><button class="solid" id="wav">Audio · WAV</button></div>');
 $('fileName').textContent=name+' · 30 s · Stereo · 48 kHz / 24-bit';
 $('allJson').onclick=()=>{download(JSON.stringify(describe(store),null,2),'application/json','Plasma-results.json');$('modal').close()};
 $('json').onclick=()=>{download(JSON.stringify({format:key,name,patch},null,2),'application/json',file+'.json');$('modal').close()};
 $('wav').onclick=()=>{
  $('wav').textContent='Rendering…';$('wav').disabled=true;
  setTimeout(()=>{try{
   const result=new Function(engine+'\nreturn renderWave')()(patch,10**(stats[patch.id].trim/20));
   download(result.bytes,'audio/wav',file+'.wav');$('modal').close()
  }catch{$('wav').disabled=false;$('wav').textContent='Audio · WAV';$('fileName').textContent='The mix is silent. Turn up Body or Surface before exporting.'}},30)
 };
};
$('load').onclick=()=>$('file').click();
$('file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;e.target.value='';
 try{
  const data=JSON.parse(await file.text());
  if(data.format===resultsFormat)return confirmImport(data);
  const {format,name,patch:a}=data;
  const four=(v,fn)=>Array.isArray(v)&&v.length===4&&v.every(fn);
  if(format!==key||typeof name!=='string'||!ids.includes(a.id)||!four(a.source,x=>ids.includes(x))||
   !four(a.amount,x=>Number.isInteger(x)&&x>=0&&x<=100)||!four(a.depth,x=>Number.isInteger(x)&&x>=0&&x<=150)||
   !Number.isInteger(a.odd)||a.odd<0||a.odd>100||!Number.isFinite(a.speed)||a.speed<1||a.speed>12)throw Error();
  add(name.slice(0,38),{id:a.id,source:a.source,amount:a.amount,depth:a.depth,odd:a.odd,speed:a.speed});
 }catch{toast('Choose a Plasma mix or results JSON from this version.')}
};
document.addEventListener('dblclick',e=>{
 const el=e.target;if(el.type!=='range'||el.id==='seek')return;
 el.value=el.id==='volume'?55:el.id==='speed'?6:el.id==='odd'?25:el.id.startsWith('mix')?0:100;
 el.dispatchEvent(new Event('input'));el.dispatchEvent(new Event('change'))
});
document.addEventListener('keydown',e=>{
 if($('modal').open||e.metaKey||e.ctrlKey||e.altKey||e.target.tagName==='SELECT')return;
 if(e.key===' '){e.preventDefault();toggle()}
 if(e.key.toLowerCase()==='r')$('ab').click();
 if(e.target.type==='range')return;
 if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();step(e.key==='ArrowLeft'?-1:1)}
});
function canvas(id){
 const c=$(id),w=c.clientWidth,h=c.clientHeight,k=Math.min(devicePixelRatio||1,2);
 if(c.width!==Math.round(w*k)||c.height!==Math.round(h*k)){c.width=Math.round(w*k);c.height=Math.round(h*k)}
 const g=c.getContext('2d');g.setTransform(k,0,0,k,0,0);g.clearRect(0,0,w,h);
 return [g,w,h]
}
function drawWave(){
 const [g,w,h]=canvas('wave'),t=now(),n=Math.max(2,Math.floor(w/4)),color=voices[current().id][2];
 $('seek').value=t;$('clock').textContent='0:'+pad(Math.floor(t));
 for(let i=0;i<n;i++){
  const height=2+(h-3)*(bars[Math.floor(i*bars.length/n)]||0)/100;
  g.fillStyle=i/n<t/dur?color:'#6b707d';g.fillRect(i*w/n,(h-height)*.5,2.3,height);
 }
}
function drawField(time){
 const [g,w,h]=canvas('field'),v=current(),id=v.id,c=voices[id][2];
 if(!w||!h)return;
 const a=time*.19*v.speed/6+id*.65,top=h*.40,base=w*.743;
 const glow=g.createRadialGradient(base,top,0,base,top,w*.415);
 glow.addColorStop(0,c+'37');glow.addColorStop(.48,'#6d579526');glow.addColorStop(1,'#15172000');
 g.fillStyle=glow;g.fillRect(0,0,w,h);
 const grad=g.createLinearGradient(w*.27,h*.4,w,h*.6);
 grad.addColorStop(0,'#635484');grad.addColorStop(.30,'#9789ec');grad.addColorStop(.49,c);grad.addColorStop(.67,'#ffe9ca');grad.addColorStop(.8,c);grad.addColorStop(1,'#b575cc');
 g.strokeStyle=grad;g.globalCompositeOperation='lighter';
 const warp=v.amount[1]*.009, lift=v.depth[2]/100,shift=.11*v.amount[2]/100*v.source[2];
 const N=104,M=195,sp=Math.sin(a*.7),curls=3+(id%4)*.56;
 for(let i=0;i<N;i++){
  const r=i/(N-1),s=r*2-1,phase=r*4.7+.51*a+shift;
  g.beginPath();
  for(let j=0;j<=M;j++){
    const u=j/M, x=(u-.5)*2.65,env=Math.exp(-x*x*1.62);
    const z=x*curls+.62*sp+phase;
    const bend=.19*Math.sin(3.5*x+a*.75+2.2*r)+.18*Math.cos(6.1*x-2.9*r+a*.4);
    const pinch=env*(.85+.15*Math.cos(z));
    const xx=base+w*(x*.36+.058*pinch*Math.sin(z+2.85*r)+.027*Math.cos(x*5+phase));
    const yy=top+h*(pinch*(bend*(.9+.24*lift)+.28*s*Math.cos(x*3.7+phase*.51)+(.060+.045*warp)*Math.sin(9*x+phase*2))+.07*Math.sin(5*x+phase)-.055*x);
    if(!j)g.moveTo(xx,yy);else g.lineTo(xx,yy);
  }
  g.globalAlpha=.105+.26*(1-Math.abs(s))**2;g.lineWidth=i%11===0?1.28:.65;g.stroke()
 }
 g.globalAlpha=.58;g.fillStyle=c;
 for(let i=0;i<265;i++){
  const x=w*(.33+.71*(.5+.5*Math.sin(i*78.911))), y=h*(.40+.34*Math.cos(i*84.375+a*.12));
  g.fillRect(x,y,i%9?.7:1.4,i%9?.7:1.4)
 }
 g.globalAlpha=1;g.globalCompositeOperation='source-over';
}
let last=0;
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
function animate(t){
 if(playing&&t-last>55){drawWave();if(!reduce.matches)drawField(now());last=t}
 requestAnimationFrame(animate)
}
window.addEventListener('resize',()=>{drawWave();drawField(now())});
setVolume(55);update();library();transport();requestAnimationFrame(animate);

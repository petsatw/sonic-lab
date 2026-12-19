import {sr,versions,names,kinds,scenes} from './score.mjs'
import {baseMix} from './mixer.mjs'
import {timeline,$,fmt,clamp,sceneOf} from './timeline.mjs'
import {harmony} from './harmony.mjs'
import {stage} from './perform.mjs'
async function api(path,body,raw=false){
 const res=await fetch(path,body?{method:'POST',body:body instanceof Blob?body:JSON.stringify(body)}:{})
 if(!res.ok)throw Error(await res.json().catch(()=>res.statusText))
 return raw?res:res.json()
}
const [{peaks,notes,id:project},session]=await Promise.all([api('wave.json'),api('session')])
let hist=session.hist||versions.map(()=>({list:[{label:'Original score',m:baseMix()}],pos:0}))
const s={v:session.v??0,j:5,a:34,b:55,time:0,playing:false,loop:false,get h(){return hist[this.v]},get mix(){return this.h.list[this.h.pos].m}}
let plot,analyzer
let rev=session.rev,changed=false,saving=false,conflict=false,tab=0,rule=0,draft='',ctx,node,out,ready,run=0,record=null,starting=false
const msg=t=>$('message').textContent=t
function fail(e){$('saved').textContent=e.message;$('saved').classList.add('bad')}
async function save(){
 changed=true
 if(saving||conflict)return
 saving=true;$('saved').textContent='Saving…'
 try{
   while(changed){
     changed=false
     const res=await api('session',{project,rev,v:s.v,hist})
     rev=res.rev
   }
   $('saved').textContent='Saved locally';$('saved').classList.remove('bad')
 }catch(e){changed=true;conflict=e.message.includes('another tab');fail(e)}
 finally{saving=false}
}
window.onbeforeunload=e=>{if(draft||changed||saving||record||performer.unsaved){e.preventDefault();e.returnValue=true}}
function update(label,fn){
 const h=s.h,m=structuredClone(s.mix)
 fn(m)
 h.list.splice(h.pos+1)
 h.list.push({label,m});if(h.list.length>65)h.list.splice(1,1)
 h.pos=h.list.length-1;refresh();save()
}
function refresh(){node?.port.postMessage({op:'mix',run,m:s.mix});panel();map.draw()}
function toggle(key,j){update(key+' · '+names[j],m=>{const arr=m[key];if(arr.includes(j))arr.splice(arr.indexOf(j),1);else arr.push(j)})}
function select(j,a,b){
 s.j=j;s.a=a;s.b=b
 if(s.loop&&s.playing)start(a)
 panel();map.draw()
}
function seek(t){
 s.time=clamp(t,0,599)
 if(s.playing){
   if(s.loop&&(s.time<s.a||s.time>=s.b))s.loop=false
   $('loop').setAttribute('aria-pressed',s.loop)
   start(s.time)
 }
 position()
}
const map=timeline(s,peaks,select,seek,toggle)
function loop(x){
 s.loop=x;$('loop').setAttribute('aria-pressed',x)
 if(s.playing)start(x?s.a:s.time)
}
function stop(){
 node?.port.postMessage({op:'stop',run});run++;record=null;starting=false;s.playing=false;msg('');position()
}
function position(){
 $('clock').textContent=fmt(s.time)
 $('play').textContent=s.playing?'Ⅱ':'▶';$('play').setAttribute('aria-label',s.playing?'Pause':'Play')
 map.cursor(s.time)
 plot?.(analyzer)
 const chord=notes[s.v].findLast(([time])=>time<=s.time)
 if($('chord'))$('chord').textContent=chord[2].slice().sort((a,b)=>a-b).map(hz=>+hz.toFixed(1)).join(' · ')+' Hz'
}
const post=e=>node?.port.postMessage({...e,run})
async function start(t,end=600,rec=null,mix=s.mix){
 stop()
 const id=run
 record=rec;starting=true;s.time=t;msg('Loading…')
 try{
   if(!ctx){
     ctx=new AudioContext({sampleRate:sr,latencyHint:'interactive'})
     out=ctx.createGain();out.gain.value=+$('volume').value/100;out.connect(ctx.destination)
     ready=ctx.audioWorklet.addModule('./transport.mjs').then(()=>{
       node=new AudioWorkletNode(ctx,'soundings',{numberOfInputs:0,outputChannelCount:[2]})
       node.port.onmessage=receive;node.onprocessorerror=()=>{stop();fail(Error('Audio error. Reload this page.'))}
       analyzer=ctx.createAnalyser();analyzer.fftSize=32768;analyzer.smoothingTimeConstant=.79
       node.connect(analyzer);analyzer.connect(out)
     })
   }
   await Promise.all([ctx.resume(),ready])
   if(id!==run)return
   const looping=s.loop&&!rec
   s.playing=true;starting=false;position()
   post({op:'start',v:s.v,m:mix,t:Math.min(600-1/375,Math.round(t*375)/375),end:looping?s.b:end,loop:looping?s.a:null,record:rec})
 }catch(e){stop();fail(e);performer.error(e)}
}
async function receive({data:e}){
 if(e.run!==run)return
 if(e.op==='fetch'){
   try{
     const res=await api('chunk?t='+e.t+'&key='+encodeURIComponent(e.key),null,true)
     const samples=new Float32Array(await res.arrayBuffer())
     if(run===e.run)node.port.postMessage({op:'chunk',id:e.id,samples,run},[samples.buffer])
   }catch(err){if(e.run===run){stop();fail(err);performer.error(err)}}
 }
 if(e.op==='waiting')msg('Buffering…')
 if(e.op==='preparing')performer.prepare(e.progress)
 if(e.op==='position'){
   s.time=e.t;position();msg('')
   if($('meter'))$('meter').textContent='−'+(e.gr[rule]||0).toFixed(1)+' dB'
   if(record)performer.position(e)
 }
 if(e.op==='take'){record=null;performer.finish(e)}
 if(e.op==='end'){s.time=e.t;s.playing=false;msg('');position()}
}
$('volume').oninput=e=>{if(out)out.gain.setTargetAtTime(+e.target.value/100,ctx.currentTime,.02)}
function play(){if(s.playing||starting)stop();else start(s.loop&&(s.time<s.a||s.time>=s.b)?s.a:s.time>=599.99?0:s.time)}
$('play').onclick=play
$('home').onclick=()=>{stop();s.time=0;loop(false);position()}
$('loop').onclick=()=>loop(!s.loop)
$('listen').onclick=()=>start(s.a,s.b)
$('all').onclick=()=>select(s.j,0,600)
$('guide').onclick=()=>$('help').showModal()
$('help').querySelector('button').onclick=()=>$('help').close()
window.onkeydown=e=>{
 if(document.querySelector('dialog[open]')||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)play()}
 if(e.key==='Escape')stop()
 if((e.ctrlKey||e.metaKey)&&e.key==='z'){e.preventDefault();move(s.h.pos+(e.shiftKey?1:-1))}
}
const options=(list,v)=>list.map((n,i)=>'<option value="'+i+'" '+(i===v?'selected':'')+'>'+n+'</option>').join('')
$('track').innerHTML=options(names,s.j)
$('track').onchange=e=>select(+e.target.value,s.a,s.b)
for(const key of ['start','end'])$(key).onchange=e=>{
 const parts=e.target.value.trim().split(':')
 const x=parts.length===1?+parts[0]:+parts[0]*60+ +parts[1]
 if(Number.isInteger(x)&&x>=0&&x<=600&&(key==='start'?x<s.b:x>s.a))select(s.j,key==='start'?x:s.a,key==='end'?x:s.b)
 else panel()
}
function button(parent,label,fn,active){
 const b=document.createElement('button');b.textContent=label;b.onclick=fn;parent.append(b)
 if(active!=null)b.setAttribute('aria-pressed',active)
 return b
}
versions.forEach(([name],i)=>{
 const b=button($('versions'),name,()=>{
   if(i===s.v)return
   const go=s.playing,t=s.time
   stop();s.v=i;rule=0;panel();map.draw();save();if(go)start(t)
 })
 b.innerHTML='<b>'+'ABC'[i]+'</b>'+name
})
const tabs=['Direction','Harmony','Mix','Dynamics','History']
tabs.forEach((name,i)=>button($('tabs'),name,()=>{tab=i;panel();$('panel').scrollIntoView({block:'nearest',behavior:'smooth'})}))
function move(i){
 if(i<0||i>=s.h.list.length)return
 s.h.pos=i;refresh();save()
}
function slider(root,name,value,min,max,step,unit,fn,preview){
 const el=document.createElement('label')
 el.innerHTML=name+'<output>'+value+unit+'</output><input type="range" aria-label="'+name+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'">'
 root.append(el)
 const input=el.lastChild
 input.oninput=()=>{el.firstElementChild.value=input.value+unit;preview?.(+input.value)}
 input.onchange=()=>fn(+input.value)
}
function edit(label,opts){update(label+' · '+names[s.j]+' '+fmt(s.a)+'–'+fmt(s.b),m=>m.edits.push({track:s.j,a:s.a,b:s.b,...opts}))}
function panel(){
 plot=null
 const m=s.mix,j=s.j,root=$('panel')
 $('track').value=j;$('start').value=fmt(s.a);$('end').value=fmt(s.b)
 $('perform').disabled=j<2;$('perform').title=j<2?'Choose a playable instrument in rows 3–6':'Play this section yourself'
 $('description').textContent=versions[s.v][1]
 for(const [i,b] of [...$('versions').children].entries())b.setAttribute('aria-pressed',i===s.v)
 for(const [i,b] of [...$('tabs').children].entries())b.setAttribute('aria-pressed',i===tab)
 const scene=scenes[sceneOf(s.a)]
 if(tab===0){
   root.innerHTML='<div class="split"><div class="stack"><div class="tag">Movement '+(sceneOf(s.a)+1)+' / 6</div><h3>'+scene[1]+'</h3><p>'+scene[2]+'</p><div class="tag">Harmonic veil · now</div><p id="chord"></p></div><div class="stack"><textarea id="note" maxlength="4000" aria-label="Direction" placeholder="Leave direction for the next session. What should change here?"></textarea><div class="row" id="actions"></div><div class="row" id="swap"></div><div id="notes"></div></div></div>'
   $('note').value=draft;$('note').oninput=e=>draft=e.target.value
   button($('actions'),'Save note',()=>{
     if(!draft.trim())return $('note').focus()
     const text=draft;draft=''
     update('Direction · '+names[j],a=>a.notes.push({a:s.a,b:s.b,track:j,text}))
   }).className='accent'
   for(const [title,db] of [['Soften −4 dB',-4],['Lift +3 dB',3],['Silence',-90]])button($('actions'),title,()=>edit(title,{db,fade:1.1}))
   if(j)versions.forEach(([name],i)=>{if(i!==s.v)button($('swap'),'Use '+name+' here',()=>edit('From '+name,{from:i,fade:1.4}))})
   for(const n of m.notes.slice().reverse())button($('notes'),fmt(n.a)+' · '+names[n.track]+' · '+n.text,()=>{select(n.track,n.a,n.b);seek(n.a)})
 }else if(tab===1){
   plot=harmony(root,s,notes,seek)
 }else if(tab===2){
   root.innerHTML='<div class="controls"></div><div class="row" id="reset"></div>'
   names.forEach((name,i)=>slider(root.firstChild,name,m.levels[i],-36,9,.5,' dB',v=>update('Level · '+name,a=>a.levels[i]=v),v=>{const a=structuredClone(m);a.levels[i]=v;post({op:'mix',m:a})}))
   button($('reset'),'Clear mute & solo',()=>update('All voices',a=>{a.mute=[];a.solo=[]}))
   button($('reset'),'Reset levels',()=>update('Original levels',a=>a.levels.fill(0)))
 }else if(tab===3){
   rule=Math.min(rule,m.dynamics.length-1)
   const d=m.dynamics[rule]
   root.innerHTML='<div class="stack"><div class="row" id="rules"></div><div class="row">When <select aria-label="Trigger" id="key">'+options(names,d.key)+'</select> plays, soften <select aria-label="Target" id="target">'+options(names,d.target)+'</select><span class="spacer"></span><span class="tag">Band reduction</span><output id="meter">−0.0 dB</output></div><div class="controls" id="params"></div><div id="scope" class="row"></div><p>Only the chosen frequency band ducks. Higher Q narrows it. The trigger listens before mute, solo and level changes.</p></div>'
   m.dynamics.forEach((x,i)=>button($('rules'),(i+1)+' · '+names[x.target]+(x.on?'':' (off)'),()=>{rule=i;panel()},i===rule))
   if(m.dynamics.length<8)button($('rules'),'+ Band',()=>{rule=m.dynamics.length;update('Add band',a=>a.dynamics.push({...d,target:j,on:false}))})
   const set=(key,val)=>update('Dynamics · '+key,a=>a.dynamics[rule][key]=val)
   for(const key of ['key','target'])$(key).onchange=e=>set(key,+e.target.value)
   for(const [key,title,min,max,step,unit] of [['hz','Frequency',30,8000,1,' Hz'],['q','Q',.2,6,.01,''],['threshold','Threshold',-80,-12,1,' dB'],['depth','Max cut',0,18,.5,' dB'],['attack','Attack',1,1000,1,' ms'],['release','Release',50,5000,10,' ms']]){
     slider($('params'),title,d[key],min,max,step,unit,v=>set(key,v),v=>{const a=structuredClone(m);a.dynamics[rule][key]=v;post({op:'mix',m:a})})
   }
   button($('scope'),d.on?'Active · bypass':'Bypassed · enable',()=>set('on',!d.on),d.on)
   button($('scope'),'Whole piece',()=>update('Whole piece',a=>{delete a.dynamics[rule].a;delete a.dynamics[rule].b}),d.a==null)
   button($('scope'),'Selection only',()=>update('Limit band',a=>Object.assign(a.dynamics[rule],{a:s.a,b:s.b})),d.a!=null)
   if(d.a!=null)$('scope').append(fmt(d.a)+' – '+fmt(d.b))
 }else{
   root.innerHTML='<div class="row" id="history"></div><p class="card">Each version retains up to 64 recent steps and the original. Editing from an earlier step replaces its redo path. Saved takes stay on disk.</p>'
   const h=s.h
   button($('history'),'Undo',()=>move(h.pos-1)).disabled=h.pos===0
   button($('history'),'Redo',()=>move(h.pos+1)).disabled=h.pos===h.list.length-1
   h.list.forEach(({label},i)=>button($('history'),i+' · '+label,()=>move(i),i===h.pos))
 }
 position()
}
const performer=stage({s,api,project,start,post,stop,edit,select,loop})
$('perform').onclick=performer.open
$('export').onclick=()=>{
 const d=$('bounce')
 d.innerHTML='<h2>Export mix</h2><p>48 kHz stereo · 24-bit WAV · includes mute, solo, edits and dynamics</p><div class="row"></div><p id="progress"></p>'
 d.showModal()
 const bounce=async(a,b)=>{
   const req={m:s.mix,v:s.v,project,a,b}
   $('progress').textContent='Rendering locally…'
   d.querySelectorAll('button').forEach(el=>el.disabled=true)
   try{
     const res=await api('bounce',req,true),url=URL.createObjectURL(await res.blob())
     const el=document.createElement('a');el.href=url;el.download='Under-the-Salt-'+versions[req.v][0].replace(' ','-')+'-'+a+'-'+b+'.wav';el.click()
     setTimeout(()=>URL.revokeObjectURL(url),60000);d.close()
   }catch(e){$('progress').textContent=e.message;d.querySelectorAll('button').forEach(el=>el.disabled=false)}
 }
 const row=d.querySelector('.row')
 button(row,'Full 10 min',()=>bounce(0,600));button(row,fmt(s.a)+' – '+fmt(s.b),()=>bounce(s.a,s.b));button(row,'Cancel',()=>d.close())
}
$('saved').textContent=rev?'Saved locally':'Local session'
panel();map.draw()

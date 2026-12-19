import {fmt,$,clamp} from './timeline.mjs'
import {kinds,names,sr,gains,scores} from './score.mjs'
import {dial} from './pearl/face.mjs'
import {floes} from './rime/floes.mjs'
import {voices} from './voices.mjs'

export function stage({s,api,project,start,post,stop,edit,select,loop}){
 const d=$('stage')
 let key,draw,active=false,take=null,context,pending=false,saveError=false,gesture=null,mode=0,pointer=null,timer,onRelease,now=0
 let original=null,soft=null,worker=null
 const status=text=>$('recstatus').textContent=text
 function lock(x){
   for(const b of d.querySelectorAll('[data-idle]'))b.disabled=x
 }
 function error(e){
   if(!d.open)return
   active=false;pending=false;lock(false);status('Could not complete take. '+e.message)
 }
 function showReview(){
   $('review').hidden=false;lock(false)
   $('rec').disabled=true;$('practice').disabled=true
   $('use').disabled=saveError;$('retry').hidden=!saveError
   $('keepname').value=(take===soft?'Gentle ':'')+names[s.j]+' '+fmt(s.a)
   $('after').disabled=saveError
   $('lighter').disabled=saveError||!take.events.length
   $('lighter').setAttribute('aria-pressed',take===soft)
   $('after').setAttribute('aria-pressed',take===original)
   $('use').textContent=take===soft?'Keep gentle':'Keep my take'
 }
 async function persist(){
   pending=true;lock(true);status('Saving take…')
   try{
     const meta=new TextEncoder().encode(JSON.stringify({...context,derivedFrom:take===soft?original?.id:null,events:take.events,rate:sr,units:'frames',instrument:key}))
     const size=new Uint8Array(4);new DataView(size.buffer).setUint32(0,meta.length,true)
     const {id}=await api('take',new Blob([size,meta,take.samples]))
     take.id=id;saveError=false;status('Take saved · Compare before keeping')
   }catch(e){saveError=true;status('Take is still in memory. Retry saving.')}
   pending=false;showReview()
   if(!saveError&&take===soft)$('lighter').click()
 }
 function finish(e){
   active=false;release()
   if(!context.recording){status('Rehearsal finished');lock(false);return}
   take=original=e;soft=null
   measure(e);persist()
 }
 function measure(e){
   const peaks=[]
   for(let i=0;i<e.samples.length;i+=9600){
     let peak=0,p=0
     for(let j=i;j<i+9600;j++){const x=e.samples[j]*gains[key];peak=Math.max(peak,Math.abs(x));p+=x*x}
     peaks.push(Math.round(500*(.72*Math.sqrt(p/9600)+.28*peak)**.43))
   }
   e.peaks=peaks
 }
 function position(e){
   if(!active)return
   now=e.t
   status(now<s.a?'Lead-in · '+(s.a-now).toFixed(1)+' s':(context.recording?'● Recording':'Rehearsing')+' · '+fmt(now)+' / '+fmt(s.b))
   $('where').value=Math.max(0,now-s.a)
   if(e.view)draw(e.view)
 }
 function release(){
   clearTimeout(timer);onRelease?.();onRelease=null;pointer=null
 }
 function open(){
   stop();loop(false)
   key=kinds[s.j];active=pending=saveError=false;take=original=soft=null;mode=0
   let accepted=false;const pearl=key==='pearl',ice=key==='ice',glass=key==='glass'
   const labels=pearl?['Marbles','Felt','Rubber','Wood','Metal']:ice?['Press','Calve']:glass?['Rub','Felt','Rubber','Wood','Metal']:['Bow','Pluck','Slap']
   const cue=pearl?'Tap to drop or hold to pour. Drag on the outer ring to tilt. In mallet mode, strike anywhere on the bronze.':ice?'Drag down to build pressure, right for heavier ice. Calve splits the plate at your touch.':glass?'Trace the rim to sustain the glass or choose a mallet and tap.':'Hold to bow. Move sideways for a scoop and down for vibrato. Change pitch for a melodic line.'
   d.innerHTML='<button class="close" aria-label="Close">×</button><div class="tag">Take over · '+fmt(s.a)+' — '+fmt(s.b)+'</div><h2>'+names[s.j]+'</h2><div class="split"><canvas id="pad" width="800" height="600"></canvas><div class="stack"><div class="row" id="modes"></div><p>'+cue+'</p><div class="controls" id="hand"></div><div class="row"><label>Lead-in <select id="lead"><option>3</option><option>0</option><option>5</option><option>10</option></select> s</label></div><div class="row"><button data-idle id="practice">Rehearse</button><button data-idle id="rec">● Record</button><button id="cut">Stop</button></div><progress id="where" max="'+(s.b-s.a)+'" value="0"></progress><div id="recstatus" role="status"></div></div></div><div id="review" hidden><div class="row"><input id="keepname" aria-label="Take name" maxlength="70"><button data-idle id="before">Before</button><button data-idle id="after">My take</button><button data-idle id="lighter">Gentle</button><button data-idle id="use" class="accent">Keep my take</button><button data-idle id="again">Try again</button><button data-idle id="retry">Retry save</button></div></div>'
   d.showModal()
   const pad=$('pad')
   let aim={kind:0,x:0,y:0,hover:false,hit:null},latest
   if(pearl){
     const paint=dial(pad)
     draw=z=>{latest=z;paint(z,false,mode?aim:null)}
     draw(new Float32Array(32))
   }else if(ice){
     pad.className='ridge';draw=floes(pad);draw({x:.5,y:.4})
   }else{
     pad.className='wide'
     const ctx=pad.getContext('2d')
     draw=z=>{ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,800,600);ctx.save();voices[key].draw(ctx,z,performance.now()/1000,z.rub||.15);ctx.restore()}
     draw({c:voices[key].controls.map(x=>x.value),angle:0,rub:0,radius:.5,damp:0,rate:.5})
   }
   const play=e=>{if(active&&now>=s.a&&now<s.b)post({op:'gesture',e})}
   labels.forEach((name,i)=>{
     const b=document.createElement('button');b.textContent=name;b.setAttribute('aria-pressed',!i)
     b.onclick=()=>{release();mode=i;for(const el of $('modes').children)el.setAttribute('aria-pressed',el===b)
       if(pearl){aim.kind=i-1;draw(latest)}}
     $('modes').append(b)
   })
   function control(id,label,v,min,max){
     const el=document.createElement('label')
     el.innerHTML=label+' <output>'+v+'</output><input aria-label="'+label+'" id="'+id+'" type="range" min="'+min+'" max="'+max+'" value="'+v+'">'
     $('hand').append(el);el.lastChild.oninput=()=>{el.firstElementChild.value=el.lastChild.value
       if(key==='bow')play({pitch:pitch()})
       if(ice)play({water:force()})
     }
   }
   control('force',ice?'Water %':pearl?'Height / force %':'Pressure %',ice?89:53,1,100)
   if(pearl)control('rate','Pearls / sec',6,1,40)
   if(key==='bow')control('tune','Pitch · cents',0,-900,1200)
   const force=()=>+$('force').value/100,pitch=()=>2**(+$('tune').value/1200)
   function hand(e,first){
     const r=pad.getBoundingClientRect(),u=clamp((e.clientX-r.left)/r.width,0,1),v=clamp((e.clientY-r.top)/r.height,0,1)
     const x=(u-.5)*960/339,y=(v-.5)*960/339,h=Math.hypot(x,y)
     if(pearl&&mode){aim.hover=h<=1;aim.x=x;aim.y=y;draw(latest)}
     if(!active||pointer!==e.pointerId||now<s.a)return
     if(pearl){
       if(first)gesture=h>1?'tilt':mode?'strike':'drop'
       if(gesture==='tilt'){const z=Math.max(1,h);play({tilt:[x/z,y/z]})}
       if(!first)return
       if(gesture==='strike'){aim.hit={x,y,force:force(),start:performance.now()};play({hit:[x,y,mode-1,force()]})}
       if(gesture==='drop'){
         play({drop:[x,y,.008+.75*force()]})
         timer=setTimeout(()=>{play({pour:[+$('rate').value,.008+.75*force(),x,y]});onRelease=()=>play({pour:[0,.3,x,y]})},280)
       }
     }else if(ice){
       if(mode){if(first)play({calve:u})}
       else{play({touch:[u,v,true],water:force()});onRelease=()=>play({touch:[u,v,false]})}
     }else{
       const angle=glass?Math.atan2(y,x):(u-.5)*6.28,radius=glass?Math.min(1,Math.hypot(x*1.3,y)):v
       const cmd={angle,radius,rate:.31+.41*u,...(glass?{}:{pitch:pitch()})}
       if(mode){if(first)play({...cmd,hit:[force(),angle,radius,mode-1]})}
       else{play({...cmd,rub:force()});onRelease=()=>play({rub:0})}
     }
   }
   pad.onpointerdown=e=>{
     if(!active){status('Choose Rehearse or Record first.');return}
     if(pointer!==null||now<s.a)return
     pointer=e.pointerId;pad.setPointerCapture(pointer);hand(e,true)
   }
   pad.onpointermove=e=>hand(e,false)
   pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{if(e.pointerId===pointer)release()}
   function begin(recording){
     const lead=Math.max(0,s.a- +$('lead').value)
     context={v:s.v,track:s.j,a:s.a,b:s.b,recording,project,parent:s.h.pos}
     now=-1;active=true;lock(true);status('Preparing the instrument…')
     start(lead,Math.min(600,s.b+2),{k:s.j,a:s.a,b:s.b})
   }
   $('practice').onclick=()=>begin(false);$('rec').onclick=()=>begin(true)
   $('cut').onclick=()=>{
     stop();release();if(active){active=false;lock(false);status('Stopped · Incomplete pass discarded')}
   }
   function compare(withTake){
     const m=structuredClone(s.mix)
     if(withTake)m.edits.push({a:s.a,b:s.b,track:s.j,take:take.id,fade:.18})
     start(Math.max(0,s.a-2),Math.min(600,s.b+2),null,m)
   }
   $('before').onclick=()=>{status('Listening · Before this take');compare(false)}
   $('after').onclick=()=>{take=original;showReview();status('Listening · Your exact take');compare(true)}
   $('lighter').onclick=()=>{
     if(soft){take=soft;showReview();status('Gentle · Less force and more space near the middle');compare(true);return}
     stop();pending=true;lock(true);status('Replaying your gestures with a lighter touch…')
     worker=new Worker('./interpret.mjs',{type:'module'})
     worker.onmessage=({data})=>{worker.terminate();worker=null;soft=take=data;measure(take);persist()}
     worker.onerror=()=>{pending=false;showReview();status('Could not render. Your original is safe.')}
     worker.postMessage({v:s.v,k:s.j,a:s.a,b:s.b,events:original.events})
   }
   $('retry').onclick=persist
   $('use').onclick=()=>{
     if(!take?.id)return
     stop();edit($('keepname').value||'My take',{take:take.id,peaks:take.peaks,fade:.18})
     accepted=true;take=null;d.close();start(Math.max(0,s.a-2),Math.min(600,s.b+2))
   }
   $('again').onclick=()=>{if(saveError&&!confirm('Discard the unsaved recording?'))return;stop();take=original=soft=null;saveError=false;$('review').hidden=true;lock(false);status('Ready for another pass')}
   const inPhrase=scores[s.v][key].some(p=>p.start<=s.a&&p.start+p.len>s.a)
   status(inPhrase?'Entering the scored phrase in progress.':'Starting from rest.')
   if(s.mix.edits.some(e=>e.track===s.j&&e.a<=s.a&&e.b>s.a&&(e.take||e.from!=null)))status('Starts from the original score, before swaps or overdubs.')
   if(s.b-s.a>120){lock(true);status('Select two minutes or less to perform.')}
   if(s.mix.mute.includes(s.j)||s.mix.solo.length&&!s.mix.solo.includes(s.j)){lock(true);status('This part is muted. Unmute or clear solo in Mix first.')}
   d.querySelector('.close').onclick=()=>{if(!pending&&!saveError)d.close()}
   d.oncancel=e=>{if(pending||saveError)e.preventDefault()}
   d.onclose=()=>{worker?.terminate();worker=null;release();active=false;if(!accepted)stop();take=null}
 }
 return {open,error,finish,position,prepare:n=>status('Restoring phrase · '+Math.round(100*n)+'%'),get unsaved(){return pending||saveError}}
}

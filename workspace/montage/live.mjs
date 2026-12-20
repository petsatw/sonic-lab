// Live physical models. Old resonators finish at their original pitch.
// An articulated stroke in 07 is its own instance with the score's 96-frame clock.
import {SR,cueAt} from './voicing.mjs'
const pi=Math.PI
const samePatch=(a,b)=>a.source===b.source&&a.key===b.key
// Recreate the composer's hand motion in the native DSP block size.
function articulate(v){
 const {state:s,age,q}=v,t=age/SR,{hits,bow}=q.pattern
 if(q.id==='16'){
  s.angle=1.6*Math.cos(2*t)
  s.rub=.63*v.force*Math.sin(pi*Math.min(1,t/8))**2
  s.rate=.3+.54*Math.sin(t*.63)**2
 }else if(q.id==='06')s.c[1]=waxOrbit(t)
 else if(q.source==='08'){s.angle=-.48*pi;s.radius=.6}
 else if(bow)s.rub=v.force*bow*(.5-.5*Math.cos(2*pi*Math.min(1,t/hits.at(-1)[0])))
 while(v.next<hits.length&&hits[v.next][0]*SR<age+q.block){
  const [,strength,a,depth,mallet=0]=hits[v.next++]
  if(q.id==='11'&&q.source!=='08'){s.angle=a;s.radius=depth}
  v.model.hit(Math.min(1,strength*v.force),a,depth,mallet,s)
 }
}
const waxOrbit=t=>.75-.5*Math.min(1,Math.max(0,(t-3)/5))
function endLevel(v){
 const left=v.duration-1-v.age
 if(v.q.source==='06')return Math.min(1,(left+1)/(2.68*SR))
 if(v.q.source==='08'){
  const x=Math.min(1,left/(1.1*SR))
  return x*x*(3-2*x)
 }
 return left>=2*SR?1:.5-.5*Math.cos(pi*left/(2*SR))
}
export class Player{
 constructor(models,cues){this.models=models;this.cues=cues;this.voices=[]}
 create(q,pattern){
  const v=this.models[q.id]
  const state={pitch:q.hz/v.root,c:q.c.slice(),rate:.5,rub:0,damp:0,cloth:0,wet:1,angle:0,radius:.5}
  const voice={q,state,pattern,model:v.create(SR,q.seed,q.score),age:0,rest:0,next:0,
    duration:Math.round(q.pattern.duration*SR),
    left:new Float32Array(q.block),right:new Float32Array(q.block),read:q.block,
    l:Math.sqrt(1-q.pan)*q.gain,r:Math.sqrt(1+q.pan)*q.gain}
  this.voices.push(voice)
  if(this.voices.length>8)this.voices.shift()
  return voice
 }
 event(e,frame){
  const q=cueAt(this.cues,frame)
  if(e.type==='damp'||e.type==='release'){
   for(const v of this.voices){
    if(!v.pattern||e.type==='damp')v.state.rub=0
    if(e.type==='damp'){v.state.damp=1;v.pattern=false;v.stop=v.age+SR*.12}
   }
   return
  }
  if(e.type==='phrase'){
   const v=this.create(q,true)
   v.force=e.force/.68
   return
  }
  let v=this.voices.findLast(v=>!v.pattern&&!v.stop&&(v.q===q||e.type==='bow'&&v.state.rub>0&&samePatch(v.q,q)))
  if(e.type==='bow')for(const old of this.voices)if(old!==v&&!old.pattern)old.state.rub=0
  if(!v)v=this.create(q,false)
  const s=v.state
  s.angle=e.angle;s.radius=e.depth;s.rate=e.speed;v.rest=0
  if(e.type==='bow')s.rub=e.force
  else v.model.hit(e.force,s.angle,e.depth,e.type==='slap'?1:e.mallet??0,s)
 }
 render(l,r,from,n,frame){
  const q=cueAt(this.cues,frame)
  const prior=this.voices.findLast(v=>!v.pattern&&v.state.rub>0)
  if(prior&&!samePatch(prior.q,q)){
   const {angle,radius,rate,rub}=prior.state
   prior.state.rub=0
   this.event({type:'bow',angle,depth:radius,speed:rate,force:rub},frame)
  }
  for(let j=this.voices.length-1;j>=0;j--){
   const v=this.voices[j],b=v.q.block,s=v.state
   for(let i=from;i<from+n;i++){
    if(v.age>=(v.stop??Infinity)||(v.pattern?v.age>=v.duration:v.rest>18*SR)){
     this.voices.splice(j,1);break
    }
    if(v.read===b){
     if(v.pattern)articulate(v)
     else if(v.q.id==='06')s.c[1]=waxOrbit(v.age/SR)
     v.model.process(v.left,v.right,b,s);v.read=0
    }
    let amp=v.pattern?endLevel(v):1
    if(v.stop)amp*=Math.min(1,(v.stop-v.age)/1200)
    l[i]+=v.l*v.left[v.read]*amp;r[i]+=v.r*v.right[v.read]*amp
    v.read++;v.age++;if(!s.rub)v.rest++
   }
  }
 }
}

// A hand plays one resonator at a time. A released note keeps its own
// tuning while it rings underneath the next attack.
const unit=x=>Math.max(0,Math.min(1,x))
const limit=x=>!Number.isFinite(x)?0:Math.abs(x)<.72?x:Math.sign(x)*(.72+.26*Math.tanh((Math.abs(x)-.72)/.26))
export const voiceID=key=>typeof key==='string'&&key.startsWith('lab:')?key.slice(4):null
export function gestures(v){
 return v.actions?.slice(0,3)??(v.pluck?[v.pluck,'Slap','Bow']:['Felt','Leather','Wood','Metal','Rim','Side'])
}
export function setting(v,scene,mix){
 const vessel=!v.actions&&!v.pluck
 const p={id:v.id,scene:scene?.name??'Original',c:(scene?.c??v.controls.map(k=>k.value)).slice(),
  wet:1,position:vessel?.385:.37,depth:vessel?.95:.64,rate:.5,method:vessel?1:['17','20','38'].includes(v.id)?2:0,home:v.root}
 if(mix){
  const s=mix.patch
  Object.assign(p,{scene:mix.name,c:s.c.slice(),wet:s.wet,home:v.root*s.pitch,method:s.m,
   force:s.force,rate:s.speed,position:s.position??p.position,depth:s.depth??p.depth})
 }
 return p
}
export function orbit(v){
 return {...setting(v,v.scenes.find(s=>s.name.toLowerCase()==='long transit')),
  scene:'Long Transit · −727¢',home:v.root*2**(-727/1200),method:2,position:.97,depth:.5}
}
export function contourAt(n,u){
 const p=n.curve
 if(!p?.length)return [0,1]
 let a=0,b=p.length-1
 if(u<=p[0][0])return p[0].slice(1)
 if(u>=p[b][0])return p[b].slice(1)
 while(b-a>1){const k=(a+b)>>1;if(p[k][0]<u)a=k;else b=k}
 const t=(u-p[a][0])/(p[b][0]-p[a][0])
 return [1,2].map(k=>p[a][k]+t*(p[b][k]-p[a][k]))
}
export class Instrument {
 constructor(voice){
  this.v=voice
  this.voices=[]
  this.l=new Float32Array(128)
  this.r=new Float32Array(128)
 }
 event(e){
  if(e.type==='stop'){this.voices=[];this.held=null;return}
  if(e.type==='off'||e.type==='on'){
   if(this.held){this.held.s.rub=0;this.held.left=SR*5;this.held=null}
   if(e.type==='off')return
  }
  if(e.type==='on'){
   const v=this.v,p=e.patch,m=e.method??p.method
   const bowl=!v.pluck&&!v.actions
   const sustain=bowl?m>=4:m===2
   const s={pitch:Math.max(.5,Math.min(2,e.hz/v.root)),c:p.c.slice(),rate:p.rate,rub:0,damp:0,cloth:0,wet:p.wet,
    angle:(p.position*2-1)*pi,radius:bowl&&sustain?(m===4?.997:.65):p.depth}
   const score=v.id==='20'?{guided:true,cantabile:.928}:p.score
   if(e.position!=null){s.angle=(e.position*2-1)*pi;s.radius=e.depth}
   const model=v.create(SR,p.seed??177,score)
   this.held={model,s,sustain,orbit:bowl&&sustain,age:0,level:1,left:Infinity}
   this.voices.push(this.held)
   if(this.voices.length>5)Object.assign(this.voices[this.voices.length-6],{left:480,fade:480})
   if(!sustain)model.hit(unit(e.force),s.angle,s.radius,m,s)
  }
  const h=this.held
  if(!h)return
  if(e.patch){h.s.c=e.patch.c;h.s.wet=e.patch.wet;h.s.rate=e.patch.rate}
  if(e.position!=null)h.s.angle=(2*e.position-1)*pi
  if(e.depth!=null)h.s.radius=e.depth
  if(e.hz!=null)h.s.pitch=Math.max(.5,Math.min(2,e.hz/this.v.root))
  if(e.force!=null){
   if(h.sustain)h.s.rub=unit(e.force)
   else h.level=e.level??1
  }
 }
 process(l,r,n){
  l.fill(0);r.fill(0)
  for(let j=this.voices.length-1;j>=0;j--){
   const h=this.voices[j]
   if(h.left<=0){this.voices.splice(j,1);continue}
   if(h.orbit&&h.s.rub){
    h.s.angle+=n/SR*(.4+h.s.rate*4.7)
    if(h.s.angle>pi)h.s.angle-=2*pi
   }
   h.model.process(this.l,this.r,n,h.s)
   for(let i=0;i<n;i++){
    const gain=h.level*unit((h.left-i)/(h.fade??(SR*.35)))
    l[i]+=gain*this.l[i];r[i]+=gain*this.r[i]
   }
   h.left-=n;h.age+=n
  }
  for(let i=0;i<n;i++){
   l[i]=limit(l[i]);r[i]=limit(r[i])
  }
 }
}
function expression(n,t){
 const u=unit((t-n.at)/n.dur),[bend,level]=contourAt(n,u)
 const vib=(n.vibrato||0)*Math.sin(2*pi*5.1*u*n.dur)*Math.min(1,u/.32)
 const hand=n.hand?.length?contourAt({curve:n.hand},u):null
 return {hz:n.hz*2**((bend+vib)/1200),force:n.force*level,level,
  ...(hand?{position:hand[0],depth:hand[1]}:{})}
}
export function renderLine(voice,doc){
 const engine=new Instrument(voice),{notes,patch,seconds}=doc
 if(!notes.length||!(seconds>0&&seconds<=120))throw Error('Choose a phrase up to two minutes.')
 const frames=Math.round(seconds*SR),out=new Float32Array(frames*2)
 const l=new Float32Array(128),r=l.slice()
 let i=0,playing=false,peak=0,linked=false
 const frame=t=>Math.round(t*SR)
 for(let f=0;f<frames;){
  let end=Math.min(frames,f+128)
  const note=notes[i],next=notes[i+1]
  if(note){
   if(f<frame(note.at))end=Math.min(end,frame(note.at))
   else{
    const patchHere=note.voicing?{...patch,...note.voicing}:patch
    const value=expression(note,f/SR)
    if(!playing){
     if(note.hz<voice.root*.5-1e-5||note.hz>voice.root*2+1e-5)throw Error('Note outside the instrument range. Move it or transpose the phrase.')
     engine.event({type:linked?'move':'on',patch:patchHere,method:note.method,...value})
     playing=true
    }
    const release=frame(note.at+note.dur)
    const join=note.join&&next&&next.at-note.at-note.dur<=3
    const until=join?frame(next.at):release
    if(f>=until){
     linked=!!join
     if(!linked)engine.event({type:'off'})
     i++;playing=false;continue
    }
    if(join&&f>=release){
     const w=.5-.5*Math.cos(pi*(f-release)/(until-release))
     const dest=expression(next,next.at)
     value.hz*=(dest.hz/value.hz)**w
     value.force+=w*(dest.force-value.force)
    }
    engine.event({type:'move',...value})
    end=Math.min(end,until)
   }
  }
  const n=end-f
  engine.process(l,r,n)
  for(let j=0;j<n;j++){
   const g=unit((frames-1-f-j)/576)
   out[2*(f+j)]=l[j]*g;out[2*(f+j)+1]=r[j]*g
   peak=Math.max(peak,Math.abs(l[j]),Math.abs(r[j]))
  }
  f=end
 }
 if(!Number.isFinite(peak)||peak<1e-8)throw Error('No sound from this gesture. Try a longer note or another touch.')
 return out
}

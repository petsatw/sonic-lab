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

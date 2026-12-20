import {models} from './models.mjs'
import {Player} from './live.mjs'
import {SR} from './voicing.mjs'

// Backing, gestures and recording all share this audio clock. The UI only draws.
class Stage extends AudioWorkletProcessor{
 constructor(){
  super()
  this.t=0;this.lead=0;this.pass=0;this.anchor=0;this.level=0;this.events=[]
  this.port.onmessage=({data:d})=>{
   if(d.type==='setup'){
    Object.assign(this,d)
    this.reset()
    this.port.postMessage({ready:true})
   }else if(d.type==='bed'){
    this.bed=d.bed;this.lead=d.lead;this.loop=d.loop
   }else if(d.type==='anchor'){
    this.anchor=d.at;this.held=null;this.reset()
   }else if(d.type==='start'){
    this.reset();this.pass=1;this.t=-this.lead
   }else if(d.type==='stop'){
    this.finish(true);this.pass=0;this.held=null;this.reset()
   }else if(d.type==='close'){
    this.done=true
   }else if(this.player){
    if(d.type==='bow')this.held=d
    if(d.type==='release'||d.type==='damp')this.held=null
    if(this.t>=0)this.apply(d)
   }
  }
 }
 apply(d){
  this.player.event(d,this.pass?this.t:this.anchor)
  if(this.pass)this.events.push({...d,frame:this.t})
 }
 reset(){
  this.player=new Player(models,this.cues);this.events=[];this.t=0;this.filled=0
  this.chunk=new Float32Array(2*12000)
 }
 flush(){
  if(!this.filled)return
  const chunk=this.chunk
  this.port.postMessage({chunk,n:this.filled},[chunk.buffer])
  this.chunk=new Float32Array(2*12000);this.filled=0
 }
 finish(stopped=false){
  if(!this.pass)return
  this.flush()
  this.port.postMessage({stopped,finished:this.pass,events:this.events,frames:Math.max(0,this.t)})
 }
 process(inputs,outputs){
  if(this.done)return false
  if(!this.player)return true
  const [l,r]=outputs[0]
  let i=0
  while(i<l.length){
   let n=Math.min(l.length-i,this.t<0?-this.t:this.length-this.t)
   if(this.pass&&this.t>=0){
    const next=this.cues.find(q=>q.at>this.t)
    if(next)n=Math.min(n,next.at-this.t)
   }
   if(this.pass&&this.t===0&&this.held&&!this.events.length)this.apply(this.held)
   if(this.pass&&this.t>=0){
    const cue=this.cues.findLast(c=>c.at<=this.t)
    const seconds=(this.t+cue.clock)/SR
    let scale=10**(cue.trim/20)
    if(cue.level){
     const last=cue.level.findIndex(item=>item[0]>seconds)
     if(last<1)scale*=cue.level.at(last)[1]
     else{
      const [a,x]=cue.level[last-1],[b,y]=cue.level[last]
      const u=(seconds-a)/(b-a)
      scale*=x+(y-x)*(cue.curve==='cos'?.5-.5*Math.cos(Math.PI*u):u)
     }
    }
    if(cue.source==='07'&&seconds>474)scale*=.5+.5*Math.cos(Math.PI*(seconds-474)/6)
    if(cue.source==='06'&&seconds>473.3)scale*=.5+.5*Math.cos(Math.PI*(seconds-473.3)/6.7)
    this.mixScale=scale;this.currentCue=cue
   }
   if(this.t>=0)this.player.render(l,r,i,n,this.pass?this.t:this.anchor)
   for(let j=i;j<i+n;j++){
    const f=this.t++,k=2*(f+this.lead)
    if(this.pass&&f>=0){
     let scale=this.mixScale
     const q=this.currentCue
     if(q.head||q.tail){
      const u=f+q.offset
      if(q.head&&u<q.head)scale*=.5-.5*Math.cos(Math.PI*u/q.head)
      if(q.tail&&q.span-1-u<q.tail)scale*=.5-.5*Math.cos(Math.PI*(q.span-1-u)/q.tail)
     }
     l[j]*=scale;r[j]*=scale
    }
    const level=Math.max(Math.abs(l[j]),Math.abs(r[j]))
    this.level=Math.max(this.level,level)
    if(this.pass){
     if(f>=0){
      this.chunk[this.filled++]=l[j];this.chunk[this.filled++]=r[j]
      if(this.filled===this.chunk.length)this.flush()
     }
     l[j]=this.bed[k]+l[j]*this.gain;r[j]=this.bed[k+1]+r[j]*this.gain
    }else{
     l[j]*=this.gain;r[j]*=this.gain
    }
   }
   i+=n
   if(this.t===this.length){
    if(this.pass){
     this.finish();this.pass=this.loop?this.pass+1:0;this.reset()
     if(!this.pass)this.held=null
    }else this.t=0
   }
  }
  if(currentFrame%1536===0){
   this.port.postMessage({time:this.t,level:this.level,pass:this.pass})
   this.level=0
  }
  return true
 }
}
registerProcessor('montage-stage',Stage)

import {Instrument} from './live.mjs'
class Sketch extends AudioWorkletProcessor{
 constructor(){
  super()
  this.port.onmessage=({data:e})=>{
   if(e.type==='on'&&this.engine?.v.id!==e.patch.id)this.engine=new Instrument(models[e.patch.id])
   this.engine?.event(e)
  }
 }
 process(_,outputs){
  const [l,r]=outputs[0]
  if(this.engine)this.engine.process(l,r,l.length)
  return true
 }
}
registerProcessor('montage-sketch',Sketch)

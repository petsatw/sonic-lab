import {sr,block,kinds,scores} from './score.mjs'
import {Mixer,sources} from './mixer.mjs'
import {make,advance,act,step} from './engine.mjs'
// One transport clock for the six stereo channels. A phrase begins with a
// fresh instrument. Rebuild the exact state at the pickup before rolling.
class Transport extends AudioWorkletProcessor{
 constructor(){
   super()
   this.port.onmessage=({data:e})=>this.receive(e)
   this.running=false;this.cache={};this.frame=0;this.tick=0
 }
 receive(e){
   if(e.op==='start'){
     this.frame=e.t*sr;this.v=e.v;this.limit=e.end*sr;this.loop=e.loop;this.run=e.run
     this.data=null;this.cache={};this.need={};this.mix=new Mixer(e.v,e.m);this.plan=null;this.live=null
     this.running=true;this.waiting=false;this.inPoint=this.frame;this.tick=0
     if(e.record){
       const {k,a,b}=e.record,key=kinds[k]
       const phrase=scores[e.v][key].find(p=>p.start<=a&&p.start+p.len>a)
       const m=make(key),L=new Float32Array(block),R=L.slice()
       this.plan={k,key,m,a,b,L,R,at:0,idx:0,phrase,events:[],target:phrase?(a-phrase.start)*sr/block:0,audio:new Float32Array((b-a)*sr*2)}
     }
   }else if(e.run===this.run){
     if(e.op==='chunk'){this.cache[e.id]=e.samples;delete this.need[e.id]}
     if(e.op==='stop'){this.running=false;this.plan=this.live=null;this.cache={}}
     if(e.op==='mix'){this.mix.set(e.m);this.changed=true}
     if(e.op==='gesture'&&this.plan&&this.frame>=this.plan.a*sr&&this.frame<this.plan.b*sr){
       const p=this.plan
       act(p.key,p.m,e.e);p.events.push([this.frame-p.a*sr,e.e])
     }
   }
 }
 send(e,transfer=[]){this.port.postMessage({...e,run:this.run},transfer)}
 load(t){
   const row={}
   let ready=true
   for(const key of sources(this.v,this.mix.m,t,t+10)){
     const id=t+':'+key
     if(!this.cache[id]){
       ready=false
       if(!this.need[id]){this.need[id]=true;this.send({op:'fetch',t,key,id})}
     }
     row[key]=this.cache[id]
   }
   return ready?row:null
 }
 view(p){
   const m=p.m
   if(p.key==='pearl'){
     const s=new Float32Array(32+4*m.pearl.length)
     s.set([m.x,m.y,m.atX,m.atY,m.flow,-1,m.tx,m.ty])
     m.gates.forEach((g,i)=>s.set([Math.tanh(g.q),Math.tanh(Math.abs(g.m.u[0])+Math.abs(g.m.v[0]))],8+i*2))
     m.pearl.forEach((b,i)=>s.set([b.x,b.y,b.z,b.flash],32+i*4))
     return s
   }
   if(p.key==='ice')return {x:m.x,y:m.y,down:m.down,tide:m.tide,scar:m.scar,weight:m.weight,load:m.load,flash:m.flash,stress:m.stress.map((x,i)=>Math.min(1,x/m.strength(i)))}
   return m.s
 }
 process(_,[[l,r]]){
   if(!this.running)return true
   const t=Math.floor(this.frame/(sr*10))*10,p=this.plan
   if(this.tick++%12===0||!this.data||this.part!==t||this.changed){
     this.part=t;this.data=this.load(t);this.changed=false
     if((t+10)*sr<this.limit)this.load(t+10)
     if(this.loop!=null)this.load(Math.floor(this.loop/10)*10)
     for(const id in this.cache){
       const time=parseInt(id)
       if(time!==t&&time!==t+10&&(this.loop==null||time!==Math.floor(this.loop/10)*10))delete this.cache[id]
     }
   }
   if(p&&p.at<p.target){
     for(let i=0;i<7&&p.at<p.target;i++)p.idx=advance(p.key,p.m,p.phrase.events,p.at++,p.idx,p.L,p.R)
     if(this.tick%40===1)this.send({op:'preparing',progress:p.at/p.target})
     return true
   }
   if(!this.data){if(!this.waiting)this.send({op:'waiting'});this.waiting=true;return true}
   this.waiting=false
   if(p&&this.frame>=p.a*sr&&this.frame<p.b*sr){
     this.live=p
     step(p.m,p.L,p.R)
     const offset=(this.frame-p.a*sr)*2
     for(let j=0;j<block;j++){p.audio[offset+j*2]=p.L[j];p.audio[offset+j*2+1]=p.R[j]}
   }
   this.mix.run(this.data,(this.frame-t*sr)*2,this.frame,l,r,this.live)
   for(let j=0;j<block;j++){
     const gain=Math.min(1,(this.frame-this.inPoint+j)/480,(this.limit-this.frame-j)/480)
     l[j]*=gain;r[j]*=gain
   }
   if(this.tick%12===1||p&&this.frame===p.a*sr)this.send({op:'position',t:this.frame/sr,gr:this.mix.bands.map(b=>b.reduction),power:this.mix.power,view:p?this.view(p):null})
   this.frame+=block
   if(p&&this.frame===p.b*sr){
     this.send({op:'take',events:p.events,samples:p.audio},[p.audio.buffer])
     this.plan=this.live=null
   }
   if(this.frame>=this.limit){
     if(this.loop!=null){this.frame=this.inPoint=this.loop*sr;this.data=null;this.mix=new Mixer(this.v,this.mix.m)}
     else{this.running=false;this.send({op:'end',t:this.limit/sr})}
   }
   return true
 }
}
registerProcessor('soundings',Transport)

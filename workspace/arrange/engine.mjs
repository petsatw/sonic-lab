import {Tide} from './pearl/tide.mjs'
import {Rift} from './rime/ice.mjs'
import {voices} from './voices.mjs'
import {glass,sr,block} from './score.mjs'
export function make(k){
 if(k==='pearl')return new Tide(sr)
 if(k==='ice'){const m=new Rift(sr);m.dive=.89;m.through(.85,true);return m}
 const s={pitch:1,wet:.48,angle:-.8,radius:.65,rate:.39,damp:0,cloth:0,rub:0,c:[.15,.47,.39,.49],...(k==='glass'?glass:{})}
 return {voice:voices[k].create(sr,177),s}
}
export function act(k,m,e){
 if(k==='pearl'){
   if(e.hit)m.hit(...e.hit)
   if(e.drop)m.drop(...e.drop)
   if(e.tilt)[m.tx,m.ty]=e.tilt
   if(e.pour){if(!m.flow)m.stream=0;[m.flow,m.height,m.atX,m.atY]=e.pour}
   if(e.empty)m.pearl.length=0
 }else if(k==='ice'){
   if(e.touch)m.touch(...e.touch)
   if(e.calve!=null)m.break(e.calve)
   if(e.water!=null)m.dive=e.water
 }else{
   const {hit,...s}=e
   Object.assign(m.s,s)
   if(hit)m.voice.hit(...hit,m.s)
 }
}
export function step(m,l,r){
 if(m.voice)m.voice.process(l,r,l.length,m.s)
 else m.render(l,r)
}
export function advance(k,m,events,t,index,l,r){
 while(index<events.length && Math.round(events[index][0]*sr/block)<=t)act(k,m,events[index++][1])
 step(m,l,r)
 return index
}

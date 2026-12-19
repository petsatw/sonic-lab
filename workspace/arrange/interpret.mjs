// A reversible interpretation of an actual performance. Preserve the order,
// widen the central pause and scale the physical input before re-synthesis.
import {scores,kinds,sr,block} from './score.mjs'
import {make,advance,act,step} from './engine.mjs'
export function interpret({v,k,a,b,events}){
 const key=kinds[k],m=make(key),l=new Float32Array(block),r=l.slice()
 const p=scores[v][key].find(p=>p.start<=a&&p.start+p.len>a)
 let index=0
 if(p)for(let t=0;t<(a-p.start)*375;t++)index=advance(key,m,p.events,t,index,l,r)
 const frames=(b-a)*sr,samples=new Float32Array(frames*2)
 const score=events.map(([f,input])=>{
   const e=structuredClone(input)
   if(e.hit)e.hit[key==='pearl'?3:0]*=.72
   if(e.tilt)e.tilt=e.tilt.map(z=>z*.65)
   if(e.pour){e.pour[0]*=.65;e.pour[1]*=.62}
   if(e.drop)e.drop[2]*=.58
   if(e.touch)e.touch[1]*=.72
   if(e.rub)e.rub*=.77
   if(e.calve!=null)return [f,{touch:[e.calve,.35,true]}]
   return [f,e]
 })
 const mapped=[]
 for(const [idx,[f,e]] of score.entries()){
   const u=f/frames,t=Math.min(frames-block,Math.round((u-.034*Math.sin(2*Math.PI*u))*frames/block)*block)
   mapped.push([t,e])
   if(key==='ice'&&events[idx]?.[1]?.calve!=null)mapped.push([Math.min(frames-block,t+36*block),{touch:[e.touch[0],.35,false]}])
 }
 mapped.sort((a,b)=>a[0]-b[0])
 index=0
 for(let t=0;t<frames;t+=block){
   while(index<mapped.length&&mapped[index][0]===t)act(key,m,mapped[index++][1])
   step(m,l,r)
   for(let j=0;j<block;j++){samples[(t+j)*2]=l[j];samples[(t+j)*2+1]=r[j]}
 }
 return {events:mapped,samples}
}
if(typeof self!=='undefined')self.onmessage=({data})=>{
 const take=interpret(data)
 self.postMessage(take,[take.samples.buffer])
}

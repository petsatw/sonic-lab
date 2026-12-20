import {ensemble} from './behaviors.mjs'
export const key=p=>p.patch?'lab:'+JSON.stringify(p.patch):p.source
export function capture(x,root){
 const wave=new Float32Array(x.length/2),right=new Float32Array(wave.length)
 let energy=0,peak=0
 for(const v of x){energy+=v*v;peak=Math.max(peak,Math.abs(v))}
 if(!Number.isFinite(energy)||peak<1e-8)throw Error('This player was silent. Try a different gesture.')
 const gain=Math.min(1/Math.sqrt(energy/x.length),6/peak)
 for(let i=0;i<wave.length;i++){wave[i]=gain*x[2*i];right[i]=gain*x[2*i+1]}
 return {wave,right,root}
}
export function performance(p){
 const patch=p.patch
 return {patch,seconds:3.6,notes:[{at:0,hz:patch.home,dur:3.15,force:patch.force??.72,method:patch.method}]}
}
export async function prepare(b,groups,perform){
 for(const g of groups)for(const p of ensemble(g)){
  const id=key(p)
  if(b.cores[id]||!p.patch)continue
  b.pending??=new Map()
  if(!b.pending.has(id)){
   const task=Promise.resolve(perform(performance(p))).then(x=>capture(x,p.patch.home/b.tonic))
   b.pending.set(id,task)
  }
  try{b.cores[id]=await b.pending.get(id)}
  finally{b.pending.delete(id)}
 }
}

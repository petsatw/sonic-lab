// Absolute score seconds. Endpoints hold outside the curve. Bake the result into
// Montage contours so a kept line remains playable without the field engine.
import {contourAt} from './live.mjs'

export function number(value,min,max,name){
 if(!Number.isFinite(value)||value<min||value>max)throw Error(name+' must be in '+min+'…'+max)
 return value
}
export function validateFields(fields){
 if(!fields||typeof fields!=='object'||Array.isArray(fields)||Object.keys(fields).length>32)throw Error('Expected up to 32 named fields')
 for(const [name,points] of Object.entries(fields)){
  if(!/^[a-zA-Z][\w-]{0,63}$/.test(name)||!Array.isArray(points)||!points.length||points.length>512)throw Error('Invalid field '+name)
  let last=-1
  for(const pair of points){
   if(!Array.isArray(pair)||pair.length!==2||pair[0]<=last)throw Error('Use increasing [seconds,value] pairs')
   last=number(pair[0],0,3600,'Field time')
   number(pair[1],0,1,'Field value')
  }
 }
}
export function applyField(notes,fields,binding,at,patch){
 if(!binding)return
 const {field,cents=0,force=1,control,target}=binding
 if(!Object.hasOwn(fields,field))throw Error('Unknown field '+field)
 const curve=fields[field]
 number(cents,-2400,2400,'Pitch change')
 number(force,0,4,'Force multiplier')
 if(control!==undefined){
  if(!patch||!Number.isInteger(control)||control<0||control>=patch.c.length)throw Error('Unknown instrument control')
  number(target,0,1,'Control target')
 }
 const amount=t=>contourAt({curve},t)[0]
 let total=0
 for(const n of notes){
  const start=at+n.at
  const knots=new Set([0,1,...(n.curve??[]).map(p=>p[0])])
  for(const [t] of curve)if(t>start&&t<start+n.dur)knots.add((t-start)/n.dur)
  total+=knots.size
  if(total>14000)throw Error('Field creates too many contour points')
  n.curve=[...knots].sort((a,b)=>a-b).map(u=>{
   const [bend,level]=contourAt(n,u),a=amount(start+u*n.dur)
   return [u,bend+cents*a,level*(1+(force-1)*a)]
  })
  if(control!==undefined){
   const c=(n.voicing?.c??patch.c).slice()
   c[control]+=(target-c[control])*amount(start)
   n.voicing={...n.voicing,c}
  }
 }
}

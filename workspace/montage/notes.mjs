import {rate,round,remove,clamp} from './edit.mjs'

export function crop(notes,start,end){
 const out=[]
 for(const n of notes){
  const a=Math.max(start,n.at),b=Math.min(end,n.at+n.dur)
  if(b-a<.005)continue
  const copy={...n,at:a-start,dur:b-a}
  for(const field of ['curve','hand'])if(n[field]?.length && (a>n.at+1e-7||b<n.at+n.dur-1e-7)){
   const lo=(a-n.at)/n.dur,hi=(b-n.at)/n.dur
   const value=u=>{
    const k=n[field].findIndex(x=>x[0]>=u)
    if(k<=0)return n[field][k===0?0:n[field].length-1].slice(1)
    const [t,c,v]=n[field][k-1],[t2,c2,v2]=n[field][k],w=(u-t)/(t2-t)
    return [c+(c2-c)*w,v+(v2-v)*w]
   }
   copy[field]=[[0,...value(lo)],...n[field].filter(x=>x[0]>lo&&x[0]<hi).map(([u,c,v])=>[(u-lo)/(hi-lo),c,v]),[1,...value(hi)]]
  }
  out.push(copy)
 }
 return out
}
export function sourceKey(c){return c.melodyVoice??(c.p==='07'&&[2,3,4].includes(c.i)&&!c.take?c.i:null)}
export async function fromClips(row,a,b,scores,read){
 const notes=[]
 let voice,patch
 for(const c of row.clips){
  const lo=Math.max(a,c.at),hi=Math.min(b,c.at+c.len)
  if(hi<=lo)continue
  const k=sourceKey(c)
  if(!k||voice&&k!==voice)throw Error('Select a passage from one melodic instrument.')
  voice=k
  const offset=((c.take?c.start:c.in)+lo-c.at)/rate
  const take=c.take?await read(c.take):null
  if(take?.patch){
   if(patch&&JSON.stringify(patch)!==JSON.stringify(take.patch))throw Error('These clips use different settings. Open one at a time.')
   patch=take.patch
  }
  const line=take?take.notes:scores[k]
  const part=crop(line,offset,offset+(hi-lo)/rate)
  for(const n of part)notes.push({...n,at:n.at+(lo-a)/rate})
 }
 return {voice,notes,...(patch?{patch}:{})}
}
export function place(pr,{a,row,voice,seconds,patch},take,wave,layer,title,piece='take'){
 const len=round(seconds),b=a+len
 const clip={at:a,len,in:0,start:0,p:piece,i:typeof voice==='number'?voice:0,span:len,offset:0,gain:0,head:0,tail:0,take,wave,melodyVoice:voice}
 const instrument={voice,...(patch?{patch}:{})}
 if(layer||row<0){
  row=row<0?pr.rows.length:row+1
  pr.rows.splice(row,0,{trackId:crypto.randomUUID(),name:title,instrument,gain:0,mute:false,solo:false,clips:[clip]})
 }else{
  remove(pr,{row,a,b})
  const r=pr.rows[row]
  if(!r.clips.length&&r.instrument){r.instrument=instrument;r.name=title}
  r.clips.push(clip)
  r.clips.sort((a,b)=>a.at-b.at)
  r.mute=false
 }
 pr.length=Math.max(pr.length,b)
 return {row,a,b}
}
export function shift(notes,cents){
 const factor=2**(cents/1200)
 if(notes.some(n=>n.hz*factor<16||n.hz*factor>2400))throw Error('Outside the pitch range.')
 for(const n of notes)n.hz*=factor
}
export function move(notes,n,t,hz,length,resize){
 const i=notes.indexOf(n)
 const prev=notes[i-1],next=notes[i+1]
 const l=prev?prev.at+prev.dur:0,r=next?.at??length
 if(resize)n.dur=clamp(t-n.at,Math.min(.025,r-n.at),r-n.at)
 else{n.at=clamp(t,l,r-n.dur);n.hz=clamp(hz,16,2400)}
}
export function insert(notes,n){
 const end=n.at+n.dur
 const keep=crop(notes,0,n.at)
 if(keep.length)keep.at(-1).join=false
 const rest=crop(notes,end,Infinity).map(v=>({...v,at:v.at+end}))
 return [...keep,n,...rest]
}

// A take owns the patch it was played with, even after a copy to another piece.
export function instrumentRow(voice,patch,name){
 return {trackId:crypto.randomUUID(),name,instrument:{voice,...(patch?{patch}:{})},clips:[],gain:0,mute:false,solo:false}
}

// Copy actual scored attacks in source time, even after cutting or moving a clip.
// A live take supersedes those events. Never invent a transcription for it.
export function scoredPlucks(clips,a,b,scores,voice){
 if(voice.id!=='11'||clips.some(c=>c.take))return []
 const notes=[]
 for(const clip of clips){
  const lo=Math.max(a,clip.at),hi=Math.min(b,clip.at+clip.len)
  for(const cue of scores[clip.p+'/'+clip.i]??[]){
   if(cue.id!==voice.id||cue.reverse)continue
   for(const [t,force,angle,depth] of cue.pattern.hits){
    const frame=clip.at-clip.in+cue.at+round(t)
    if(frame<lo||frame+round(.005)>hi)continue
    if(cue.hz<voice.root/2||cue.hz>voice.root*2)return []
    const voicing={score:cue.score,seed:cue.seed,c:cue.c.slice(),name:cue.name}
    notes.push({at:(frame-a)/rate,dur:Math.min(.45,(hi-frame)/rate),hz:cue.hz,force,
     hand:[[0,.5+angle/(2*Math.PI),depth]],voicing})
   }
  }
 }
 notes.sort((a,b)=>a.at-b.at)
 for(let i=1;i<notes.length;i++){
  const prev=notes[i-1]
  prev.dur=Math.min(prev.dur,notes[i].at-prev.at)
 }
 return notes.filter(n=>n.dur>=.005)
}

// Only the passage originally opened for editing may be replaced. A longer
// take can use the following empty space, but must stop at the next clip.
export function phraseLimit(row,start,end){
 let limit=Math.min(start+120*rate,3600*rate)
 for(const clip of row?.clips??[]){
  if(clip.at+clip.len>end)limit=Math.min(limit,Math.max(end,clip.at))
 }
 return (limit-start)/rate
}

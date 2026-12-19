export const rate=48000, duration=rate*480
export const round=t=>Math.round(t*rate)
export const clone=structuredClone
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export function time(t){
 const ms=Math.round(t*1000/rate)
 return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')
}
export function parse(s){
 const a=s.trim().split(':')
 if(!a.every(x=>/^\d+(\.\d*)?$/.test(x))||a.length>2)return NaN
 return round(a.length===1?Number(s):Number(a[0])*60+Number(a[1]))
}
export function original(m){
 const n=m.length??duration
 return {title:m.title,base:m.id,length:n,rows:m.parts.map((part,i)=>({
  trackId:m.id+'/'+(part.master?-1:i),name:part.name,gain:0,mute:false,solo:false,
  clips:[{p:m.id,i:part.master?-1:i,at:0,in:0,len:n,head:0,tail:0,span:n,offset:0,gain:0}]
 })),markers:m.scenes.map(s=>({...s,p:m.id,at:round(s.at)}))}
}
export function slice(c,a,b){
 const start=Math.max(a,c.at),end=Math.min(b,c.at+c.len)
 if(end<=start)return []
 const n=start-c.at
 return [{...c,...(c.take?{start:c.start+n}:{}),at:start,in:c.in+n,offset:c.offset+n,len:end-start}]
}
const inRows=(sel,i)=>sel.row===-1||sel.row===i||(Array.isArray(sel.row)&&sel.row.includes(i))
export function split(pr,s){
 pr.rows.forEach((r,i)=>{
  if(inRows(s,i)) r.clips=r.clips.flatMap(c=>[...slice(c,0,s.a),...slice(c,s.a,s.b),...slice(c,s.b,pr.length)])
 })
}
export function copy(pr,s){
 const rows=[]
 const solo=pr.rows.some(r=>r.solo)
 pr.rows.forEach((r,i)=>{
  if(!inRows(s,i))return
  const clips=r.clips.flatMap(c=>slice(c,s.a,s.b)).map(c=>({...c,at:c.at-s.a}))
  if(clips.length)rows.push({...r,solo:false,mute:s.row===-1&&(r.mute||solo&&!r.solo),clips})
 })
 if(!rows.length||s.a===s.b)throw Error('Drag across music to select a passage first.')
 const markers=s.row===-1?pr.markers.filter(m=>m.at>=s.a&&m.at<s.b).map(m=>({...m,at:m.at-s.a})):[]
 const active=pr.markers.findLast(m=>m.at<=s.a)
 if(s.row===-1&&active&&markers[0]?.at!==0)markers.unshift({...active,at:0,continued:true})
 return {title:pr.title,rows,markers,length:s.b-s.a,source:s.a,whole:s.row===-1}
}
export function remove(pr,s,ripple=false){
 if(s.a===s.b)throw Error('Select an interval first.')
 const shift=ripple&&s.row===-1?s.b-s.a:0
 pr.rows.forEach((r,i)=>{
  if(!inRows(s,i))return
  r.clips=r.clips.flatMap(c=>[...slice(c,0,s.a),...slice(c,s.b,pr.length).map(x=>({...x,at:x.at-shift}))])
 })
 if(shift){
  const next=s.b<pr.length?pr.markers.findLast(m=>m.at<=s.b):null
  pr.markers=pr.markers.filter(m=>m.at<s.a||m.at>=s.b).map(m=>({...m,at:m.at>=s.b?m.at-shift:m.at}))
  if(next&&next.at<s.b&&next.at>=s.a)pr.markers.push({...next,at:s.a,continued:true})
  pr.markers.sort((a,b)=>a.at-b.at)
  pr.markers=pr.markers.filter((m,i,ms)=>!i||!m.continued||m.title!==ms[i-1].title||m.p!==ms[i-1].p)
  pr.length-=shift
 }
}
export function paste(pr,buffer,t,insert=false){
 if(!buffer)throw Error('Copy a passage first.')
 const n=buffer.length,end=t+n
 if(insert){
  pr.rows.forEach(r=>{r.clips=r.clips.flatMap(c=>[...slice(c,0,t),...slice(c,t,pr.length).map(x=>({...x,at:x.at+n}))])})
  const resume=t<pr.length?pr.markers.findLast(m=>m.at<=t):null
  if(resume&&resume.at<t&&buffer.markers.length)pr.markers.push({...resume,at:t,continued:true})
  pr.markers.forEach(m=>{if(m.at>=t)m.at+=n})
  pr.length+=n
 }
 pr.length=Math.max(end,pr.length)
 const used=new Set()
 for(const row of buffer.rows){
  let i=pr.rows.findIndex((r,i)=>!used.has(i)&&r.name===row.name&&r.gain===row.gain&&r.mute===row.mute&&!r.solo&&!r.clips.some(c=>c.at<end&&c.at+c.len>t))
  if(i<0)i=pr.rows.push({...row,trackId:crypto.randomUUID(),clips:[]})-1
  used.add(i)
  const r=pr.rows[i]
  r.clips.push(...row.clips.map(c=>({...c,at:t+c.at})))
  r.clips.sort((a,b)=>a.at-b.at)
 }
 if(insert||pr.markers.length===0){
  pr.markers.push(...buffer.markers.map(m=>({...m,at:t+m.at})))
  pr.markers.sort((a,b)=>a.at-b.at)
 }
 return {row:used.size===1?[...used][0]:insert&&buffer.whole?-1:[...used],a:t,b:end}
}
// Keep the selection attached to its tracks even when names repeat.
export function reorder(pr,s,from,to){
 const rows=pr.rows
 if(!rows[from]||!rows[to])throw Error('Unknown track.')
 const selected=rows.filter((_,i)=>inRows(s,i))
 rows.splice(to,0,rows.splice(from,1)[0])
 if(s.row===-1)return s
 const indexes=selected.map(r=>rows.indexOf(r)).sort((a,b)=>a-b)
 return {...s,row:indexes.length===1?indexes[0]:indexes}
}

// Layer always creates independently adjustable tracks. Resolve all parents
// against the pre-edit order, including when copying more than one layer.
export function layer(pr,buffer,t){
 if(!buffer)throw Error('Copy a passage first.')
 const below=new Map(),added=[]
 for(const row of buffer.rows){
  const source=pr.rows.find(r=>r.trackId&&r.trackId===row.trackId)
   ??pr.rows.find(r=>r.name===row.name&&r.clips.some(c=>c.p===row.clips[0].p&&c.i===row.clips[0].i))
   ??pr.rows.find(r=>r.name===row.name)
  const track={...row,trackId:crypto.randomUUID(),clips:row.clips.map(c=>({...c,at:t+c.at}))}
  if(!below.has(source))below.set(source,[])
  below.get(source).push(track)
  added.push(track)
 }
 pr.rows=pr.rows.flatMap(r=>[r,...(below.get(r)??[])]).concat(below.get(undefined)??[])
 const indexes=added.map(r=>pr.rows.indexOf(r)).sort((a,b)=>a-b)
 const end=t+buffer.length
 pr.length=Math.max(pr.length,end)
 if(!pr.markers.length)pr.markers=buffer.markers.map(m=>({...m,at:t+m.at}))
 return {row:indexes.length===1?indexes[0]:indexes,a:t,b:end}
}

export function adjust(pr,s,db,fadeIn,fadeOut){
 split(pr,s)
 let hits=0
 pr.rows.forEach((r,i)=>{
  if(!inRows(s,i))return
  for(const c of r.clips){
   if(c.at<s.a||c.at+c.len>s.b)continue
   c.gain=clamp(c.gain+db,-80,24)
   if(fadeIn!=null||fadeOut!=null){
    c.offset=0;c.span=c.len
    c.head=Math.min(c.len,fadeIn??0);c.tail=Math.min(c.len,fadeOut??0)
   }
   hits++
  }
 })
 if(!hits)throw Error('Select music first.')
}
export function move(pr,row,index,to){
 const r=pr.rows[row],c=r.clips[index]
 if(r.clips.some(d=>d!==c&&d.at<to+c.len&&d.at+d.len>to))throw Error('Clips would overlap. Use Layer to add a separate track.')
 c.at=to;r.clips.sort((a,b)=>a.at-b.at)
 pr.length=Math.max(pr.length,to+c.len)
 return {row,a:to,b:to+c.len}
}

// A stereo edit can be expanded after its source finishes verification.
// Preserve every clip boundary, envelope and channel control.
export function expand(pr,sources){
 let count=0
 pr.rows=pr.rows.flatMap(r=>{
  const expanded=new Map(),remaining=[]
  for(const c of r.clips){
   const m=sources.get(c.p)
   if(c.i!==-1||!m?.verified){remaining.push(c);continue}
   count++
   m.parts.forEach((part,i)=>{
    const key=m.id+'-'+i
    if(!expanded.has(key))expanded.set(key,{...r,trackId:crypto.randomUUID(),name:part.name,clips:[]})
    expanded.get(key).clips.push({...c,i})
   })
  }
  if(!expanded.size)return [r]
  return [...(remaining.length?[{...r,clips:remaining}]:[]),...expanded.values()]
 })
 if(!count)throw Error('No verified stereo clips to expand yet.')
}

export function replace(pr,buffer,s){
 if(!buffer)throw Error('Copy a passage first.')
 if(s.b<=s.a)throw Error('Choose a range to replace.')
 const all=s.row===-1
 remove(pr,s,all)
 return paste(pr,buffer,s.a,all)
}

// Move a whole exchange along the timeline without changing the running time.
export function moveSection(pr,s,t){
 if(s.row!==-1||s.b<=s.a)throw Error('Choose a scene or an all-track range first.')
 if(t>=s.a&&t<=s.b)throw Error('Drop the section before or after its current position.')
 const block=copy(pr,s)
 // Preserve solo and mute as channel controls during a move, including silent lanes.
 const moved=pr.rows.map(r=>r.clips.flatMap(c=>slice(c,s.a,s.b)).map(c=>({...c,at:c.at-s.a})))
 remove(pr,s,true)
 const at=t>s.b?t-block.length:t
 const n=block.length
 paste(pr,{...block,rows:[]},at,true)
 pr.rows.forEach((r,i)=>{
  r.clips.push(...moved[i].map(c=>({...c,at:at+c.at})))
  r.clips.sort((a,b)=>a.at-b.at)
 })
 return {row:-1,a:at,b:at+n}
}

// Use the same frame bounds and channel routing for the preview and its readout.
export function preview(pr,s,pos,kind,loop=false){
 const ranged=s.b>s.a
 const isolated=kind==='selection',context=kind==='context'
 if(!ranged&&(isolated||context))throw Error('Select a scene or drag across a waveform first.')
 const useRange=isolated||context||(loop&&ranged)
 const a=useRange?s.a:pos>=pr.length?0:pos
 const b=useRange?s.b:pr.length
 const rows=isolated
  ?pr.rows.filter((r,i)=>inRows(s,i)).map(r=>({...r,solo:false,mute:false}))
  :context?pr.rows.map(r=>({...r,solo:false})):pr.rows
 const solo=rows.some(r=>r.solo)
 const audible=rows.filter(r=>!r.mute&&(!solo||r.solo))
 const scope=isolated&&s.row!==-1
  ?audible.map(r=>r.name).join(' + ')
  :audible.length===pr.rows.length?'Full mix':'Current mix · '+audible.length+' of '+pr.rows.length+' tracks'
 return {a,b,scope,kind,project:{...pr,rows},silent:!audible.length}
}

export function rowRange(from,to){
 if(from===to)return from
 return Array.from({length:Math.abs(to-from)+1},(_,i)=>Math.min(from,to)+i)
}
export function toggleRow(selection,index){
 if(selection===-1)return index
 const set=new Set([selection].flat())
 if(set.has(index))set.delete(index);else set.add(index)
 return set.size>1?[...set].sort((a,b)=>a-b):[...set][0]??null
}

// Lift before clearing either region, so even a one-frame overlap is safe.
// Use row indexes, never names. Two returns may share the same instrument name.
export function slide(pr,s,to,duplicate=false){
 if(s.row===-1||s.b<=s.a||!Number.isInteger(to)||to<0)throw Error('Select a range on one or more instruments.')
 const end=to+s.b-s.a
 const target={row:s.row,a:to,b:end}
 const takes=pr.rows.map((r,i)=>inRows(s,i)?r.clips.flatMap(c=>slice(c,s.a,s.b)).map(c=>({...c,at:to+(c.at-s.a)})):[])
 if(!takes.some(cs=>cs.length))throw Error('No music in that selection.')
 if(!duplicate)remove(pr,s)
 remove(pr,target)
 pr.rows.forEach((r,i)=>{
  if(takes[i].length)r.clips=[...r.clips,...takes[i]].sort((a,b)=>a.at-b.at)
 })
 pr.length=Math.max(pr.length,end)
 return target
}

// A take keeps each source clip's tuning coordinates. Its own audio is indexed
// independently so splitting, copying and moving it remain lossless.
export function punch(pr,s,take,frames){
 if(!Number.isInteger(s.row)||s.row<0||frames<1||frames>s.b-s.a)throw Error('Invalid take range')
 const r=pr.rows[s.row],b=s.a+frames
 const clips=r.clips.flatMap(c=>slice(c,s.a,b)).map(c=>({
  ...c,take,start:c.at-s.a,span:c.len,offset:0,head:0,tail:0,gain:0
 }))
 if(clips.reduce((n,c)=>n+c.len,0)!==frames)throw Error('Selection contains an unmapped gap.')
 remove(pr,{...s,b})
 r.clips.push(...clips);r.clips.sort((a,b)=>a.at-b.at)
 r.mute=false
 return {...s,b}
}

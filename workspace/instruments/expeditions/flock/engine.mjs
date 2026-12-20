// Crossings 04 · flight() and chirrup(). All positions in the score are seconds.
import {cast,tint,participant,movement,pathAt,resolve} from './behaviors.mjs'
import {key} from './players.mjs'
export const SR=48000, TAU=Math.PI*2
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export const labels={first:'Cedar pipe',foot:'Lower voice',head:'Upper voice',earth:'Deep voice',ice:'Ice pipe'}
export const names=Object.keys(labels)
const ease=x=>.5-.5*Math.cos(Math.PI*clamp(x,0,1))
const even=x=>x%1===.5?Math.round(x/2)*2:Math.round(x)
export function bank(score,buffer,draws){
 const samples=new Float32Array(buffer,44)
 const slice=([a,n])=>samples.subarray(a,a+n)
 return {...score,samples:new Float64Array(draws),cores:Object.fromEntries(Object.entries(score.cores).map(([name,c])=>[name,{root:c.root,wave:slice(c.audio)}])),room:score.room.map(slice)}
}
export async function load(){
 const read=async file=>{
  const r=await fetch(new URL(file,import.meta.url))
  if(!r.ok)throw Error('Unable to load the Flock sound bank.')
  return r
 }
 return bank(...await Promise.all([read('score.json').then(r=>r.json()),read('bank.wav').then(r=>r.arrayBuffer()),read('draws.json').then(r=>r.json())]))
}
function random(seed){
 let state=seed|0
 return ()=>{
  state=(state+0x6d2b79f5)|0
  let n=Math.imul(state^state>>>15,1|state)
  n^=n+Math.imul(n^n>>>7,61|n)
  return ((n^n>>>14)>>>0)/4294967296
 }
}
export function draws(g,i,b){
 const count=g.kind==='call'?2:9
 if(g.draws&&i*count<g.draws[1]){
  const a=g.draws[0]+i*count
  return b.samples.subarray(a,a+count)
 }
 const u=random((g.seed??g.draws?.[0]??1)^Math.imul(i+1,0x45d9f3b))
 const z=()=>Math.sqrt(-2*Math.log(1-u()))*Math.cos(u()*TAU)
 return g.kind==='call'?[u(),u()]:[u(),z(),z(),u(),u(),u(),u(),z(),u()]
}
export function particles(g,b,first=0){
 const call=g.kind==='call',hand=g.kind==='hand'
 const n=call?g.ratios.length:hand?g.trace.length:Math.max(4,even(g.rate*g.d))
 const out=[],list=cast(g),partner=g.meeting?cast(g.meeting.other):[]
 if(!list.length)return out
 const custom=g.times||g.meeting||g.behavior&&g.behavior!=='flock'
 const sources=new Map([...list,...partner].map(p=>[p,{id:key(p),color:tint(p,p.number)}]))
 const pitch=2**((g.cents||0)/1200)
 for(let i=first;i<n;i++){
  const r=draws(g,i,b)
  const point=hand?g.trace[i]:null
  const v=call?i/(n-1):hand?point[0]/g.d:((i+.08+.84*r[0])/n)**g.bend
  const move=call||hand?null:movement(g,i,v,r,list)
  const where=g.at+v*g.d
  const meet=g.meeting
  const mix=meet&&partner.length?ease(1-Math.abs(where-meet.center)/meet.width):0
  const pick=move?.pick??(i*.61803398875+.13)%1
  const player=participant(mix&&r[5]<mix?partner:list,pick),{id,color}=sources.get(player)
  const {wave}=b.cores[id]??b.cores.first
  const root=player.patch?player.patch.home/b.tonic:b.cores[id].root
  const tuning=2**((player.cents||0)/1200)
  const tune=pitch*tuning
  // The path is in concert pitch unless this player follows it from its own home.
  const register=f=>player.register==='home'?f*root:player.register==='near'?f*2**(-Math.round(Math.log2(f/tuning))):f
  let at,f,d,pan,power,loc,width=0,reverse=false
  if(call){
   const u=i/(n-1),step=g.d/(n-1)/1.14
   at=g.at+i*step*(1+.14*u)
   f=g.ratios[i]*tune/root
   loc=(wave.length-1)*.09
   f=register(f)
   d=Math.min(step*(1.24+.88*r[0]),(wave.length-loc-2)/SR/f)
   power=g.power*(.68+.48*r[1])*(.45+.55*Math.sin(Math.PI*u))
   pan=g.side*(.78-1.56*u)
  }else{
   at=g.at+(hand?point[0]:v*g.d)
   const span=hand?1:Math.sin(Math.PI*v),scatter=(move?.drift??g.focus)*span
   const ix=hand?i:clamp(even((g.ratios.length-1)*(ease(v)+r[1]*.54*scatter)),0,g.ratios.length-1)
   let ratio=hand?point[1]:custom?pathAt(g,clamp(move.phase+r[1]*.35*scatter,0,1)):g.ratios[ix]
   if(mix){
    const o=meet.other
    const target=pathAt(o,(at-o.at)/o.d)*2**(((o.cents||0)-(g.cents||0))/1200)
    ratio*= (target/ratio)**(.5*mix)
   }
   if(move?.offset)ratio*=2**(move.offset/1200)
   f=ratio*tune/root*2**(r[2]*span*(6+29*scatter)/1200)
   f=register(f)
   d=Math.min((move?.span??1)*g.size*(.52+.96*r[3]),.96*(wave.length-2)/SR/f)
   width=(r[4]-.5)*1.5*(scatter+.05)*.13
   loc=r[5]*(wave.length-d*SR*f-2)
   reverse=r[6]<(g.reverse??.46)
   const swing=hand?point[2]:move.pan??(.73*Math.cos(v*Math.PI)+.18*Math.sin(v*3*TAU))
   pan=clamp(g.side*swing+r[7]*(.13+scatter),-.95,.95)
   power=g.power*span**.64*(.54+.58*r[8])*Math.sqrt(3/(g.rate*g.size))*(hand?1:1+.27*Math.sin(v*6*TAU+.15))
  }
  if(move)power*=move.level/Math.sqrt(move.span)
  power*=player.gain??1
  pan=clamp(pan+(player.pan??0),-.95,.95)
  out.push({at,f,d,loc,width,reverse,pan,power,call,hz:f*root*b.tonic,id,color})
 }
 return out
}
export function synth(wave,p,left,right,offset,stereo){
 const n=even(p.d*SR),l=p.power*Math.sqrt(1-p.pan),r=p.power*Math.sqrt(1+p.pan)
 for(let j=Math.max(0,-offset);j<Math.min(n,left.length-offset);j++){
  const k=p.reverse?n-1-j:j,u=k/(SR*p.d)
  const x=p.loc+p.f*k*(p.call?1-.052*(1-u)**2:1+p.width*(1-u))
  const a=Math.floor(x),sample=wave[a]+(wave[a+1]-wave[a])*(x-a)
  const env=(p.call?ease(u/.31)*ease((1-u)/.68):Math.sin(Math.PI*j/(SR*p.d))**1.73)
  const other=stereo?stereo[a]+(stereo[a+1]-stereo[a])*(x-a):sample
  left[offset+j]+=sample*env*l;right[offset+j]+=other*env*r
 }
}
export function dry(b,groups,from,frames){
 const left=new Float32Array(frames),right=new Float32Array(frames)
 for(const g of resolve(groups)){
  if(g.mute||g.at+g.d+4<from/SR||g.at>=(from+frames)/SR)continue
  for(const p of particles(g,b)){
   const offset=even(p.at*SR)-from
   if(offset<frames&&offset+p.d*SR>0){
    const core=b.cores[p.id]
    if(!core)throw Error('An instrument is still preparing.')
    synth(core.wave,p,left,right,offset,core.right)
   }
  }
 }
 return [left,right]
}
// The score briefly closes the room before Motionless.
export function stopGain(s){
 return 1-.96*clamp(Math.min((s-226.6)/1.19,(233-s)/2),0,1)
}
export function stereo(context,channels){
 const buffer=context.createBuffer(2,channels[0].length,SR)
 channels.forEach((x,i)=>buffer.copyToChannel(x,i))
 return buffer
}
export function room(ac,bank,out){
 const reverb=ac.createConvolver()
 reverb.normalize=false;reverb.buffer=stereo(ac,bank.room)
 reverb.connect(out)
 // Use the original mid/side matrix, with no normalization
 const input=ac.createGain(),split=ac.createChannelSplitter(2),join=ac.createChannelMerger(2)
 input.connect(out);input.connect(split)
 for(let i=0;i<2;i++)for(let j=0;j<2;j++){
  const send=ac.createGain();send.gain.value=i===j?.845:.155
  split.connect(send,i);send.connect(join,0,j)
 }
 join.connect(reverb)
 return input
}
export async function render(bank,groups,from,frames,original){
 // Include the preceding room response and all grains already in motion.
 const pad=bank.room[0].length
 const ctx=new OfflineAudioContext(2,frames+pad,SR)
 const src=ctx.createBufferSource()
 src.buffer=stereo(ctx,dry(bank,groups,from-pad,frames+pad))
 src.connect(room(ctx,bank,ctx.destination));src.start()
 const wet=await ctx.startRendering()
 const x=new Float32Array(frames*2)
 for(let c=0;c<2;c++){
  const row=wet.getChannelData(c)
  for(let i=0;i<frames;i++)x[i*2+c]=row[i+pad]*(original?stopGain((from+i)/SR):1)
 }
 return x
}

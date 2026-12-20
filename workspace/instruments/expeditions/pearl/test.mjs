import {strict as assert} from 'node:assert'
import fs from 'node:fs'
import {Tide} from './tide.mjs'
import {render,pile} from './render.mjs'

const sr=48000
const {out,m,costs}=render()
const wav=fs.readFileSync(new URL('study.wav',import.meta.url))
let peak=0,err=0,sum=0
for(let i=0;i<out.length;i++){
  err=Math.max(err,Math.abs(wav.readIntLE(44+i*3,3)/8388607-out[i]))
  peak=Math.max(peak,Math.abs(out[i]))
  sum+=out[i]**2
}
assert(err<1e-6,'reference WAV differs from engine')
assert(peak<.83&&peak>.3)
console.log('Study at 48 kHz',Math.round(costs.reduce((a,b)=>a+b))+' ms',m.events+' impacts',peak.toFixed(4)+' peak',(10*Math.log10(sum/out.length)).toFixed(2)+' dBFS RMS','PCM max error',err.toExponential(3))

// Exercise the actual module and its processor interface on the same JS runtime.
// This checks block boundaries and control paths, not browser scheduling.
let Basin
globalThis.AudioWorkletProcessor=class{port={postMessage(){}}}
globalThis.sampleRate=sr
globalThis.registerProcessor=(_,constructor)=>{Basin=constructor}
await import('./worklet.mjs')
const p=new Basin()
const send=(op,props)=>p.port.onmessage({data:{op,...props}})
const l=new Float32Array(128),r=l.slice()
const run=()=>p.process([],[[l,r]])
run()
assert(l.every(x=>x===0)&&r.every(x=>x===0))
send('study')
let diff=0
for(let frame=0;frame<16*sr;frame+=l.length){
  assert(run())
  for(let i=0;i<l.length;i++){
    diff=Math.max(diff,Math.abs(l[i]-out[2*(i+frame)]),Math.abs(r[i]-out[2*(i+frame)+1]))
  }
}
assert.equal(diff,0)
send('study')
for(let j=0;j<1400;j++)run()
assert(p.sim.flow>0)
send('tilt',{x:-.3,y:.6});run()
assert.equal(p.sim.score,null);assert.equal(p.sim.flow,0)
send('empty');run();assert.equal(p.sim.pearl.length,0)
send('tap',{x:0,y:0,height:.2});run();assert.equal(p.sim.pearl.length,1)
send('stop');assert.equal(run(),false)
console.log('Worklet vs render max difference',diff,'· interruption, lift, restart and stop passed')

// A packed bed at a fixed angle should go quiet, then move as a front.
const b=new Tide(sr)
let pair=0,rim=0,roll=0
const contact=b.contact.bind(b)
b.contact=(bead,energy,kind)=>{
  if(kind===3)pair++
  if(kind===2)rim++
  if(kind===0)roll++
  contact(bead,energy,kind)
}
b.score=pile
const moments={}
for(let sec=1;sec<=26;sec++){
  pair=rim=roll=0
  let energy=0
  for(let j=0;j<sr/128;j++){
    b.render(l,r)
    for(let i=0;i<128;i++)energy+=l[i]**2+r[i]**2
  }
  const mean=b.pearl.reduce((s,q)=>s+q.x,0)/b.pearl.length
  moments[sec]={mean,pair,rim,roll,db:10*Math.log10(energy/(2*sr))}
}
assert.equal(b.pearl.length,242)
assert(moments[14].mean>.55&&moments[18].mean<-.55)
assert.equal(moments[13].pair+moments[13].rim,0)
assert(moments[16].pair>200&&moments[16].rim>20)
assert(moments[16].db>moments[13].db+26&&moments[26].db<moments[16].db-26)
for(const n of [13,16,18,26]){
  const {mean,pair,rim,roll,db}=moments[n]
  console.log('Pile second ending at',n,mean.toFixed(3)+' mean x',pair+' pair hits',rim+' rim hits',roll+' groove strokes',db.toFixed(1)+' dBFS')
}

// Slow turns followed by alternating impulses, repeated loads and a full decay.
for(const rate of [44100,48000,96000]){
  const v=new Tide(rate)
  let high=0,last=0
  v.score=(s,t)=>{
    if(t===0||t===10){s.flow=96;s.height=.758}
    if(t===4||t===15)s.flow=0
    if(t===10||t===18)s.pearl.length=0
    const a=t<8?t*.32:Math.floor(t*4)*Math.PI
    s.tx=Math.cos(a);s.ty=Math.sin(a)
  }
  for(let f=0;f<rate*33;f+=128){
    v.render(l,r)
    for(let i=0;i<128;i++){
      const amp=Math.max(Math.abs(l[i]),Math.abs(r[i]))
      high=Math.max(high,amp)
      if(f>=rate*32)last=Math.max(last,amp)
    }
    for(const bead of v.pearl)assert(bead.x**2+bead.y**2<1&&Number.isFinite(bead.vz+bead.vx+bead.vy))
  }
  assert(high<.831&&last<.001)
  console.log(rate+' Hz stress peak',high.toFixed(5),'last second peak',last.toExponential(2))
}

// The mallet has its own excitation, but the pile, tilt and plate survive.
function hitProbe(kind,force,x,loaded=false){
  const model=new Tide(sr)
  if(loaded){
    model.drop(0,0)
    Object.assign(model.pearl[0],{z:0,vx:0,vy:0})
  }
  model.hit(x,0,kind,force)
  let power=0,bright=0,prev=0,bounce=0
  for(let j=0;j<260;j++){
    model.render(l,r)
    if(loaded)bounce=Math.max(bounce,model.pearl[0].z)
    for(const v of l){
      power+=v*v
      bright+=(v-prev)**2
      prev=v
    }
  }
  if(loaded){
    assert.equal(model.pearl.length,1)
    assert.equal(model.pearl[0].z,0)
    assert.equal(model.pearl[0].x,0)
    assert.equal(model.pearl[0].y,0)
    assert(model.events>0)
  }
  return {power,bright:bright/power,bounce}
}
let prevBright=0
for(const k of [0,1,2,3]){
  const center=hitProbe(k,.85,0),edge=hitProbe(k,.85,.76)
  const soft=hitProbe(k,.35,0,true),hard=hitProbe(k,1,0,true)
  assert(edge.bright>prevBright&&edge.bright!==center.bright)
  assert(hard.power>soft.power&&hard.bounce>soft.bounce&&soft.bounce>0)
  prevBright=edge.bright
  console.log('Head',k,'relative high frequency energy',edge.bright.toFixed(5),'soft and hard bounce',soft.bounce.toFixed(4),hard.bounce.toFixed(4))
}
for(const rate of [44100,48000,96000]){
  globalThis.sampleRate=rate
  const basin=new Basin()
  const push=data=>basin.port.onmessage({data})
  const block=()=>basin.process([],[[l,r]])
  push({op:'tilt',x:.75,y:0})
  push({op:'pour',flow:96,height:.1})
  for(let i=0;i<rate*3;i+=128)block()
  push({op:'pour',flow:0,height:.1})
  const beads=basin.sim.pearl.slice()
  assert.equal(beads.length,242)
  let high=0,tail=0
  for(let j=0;j<rate*15;j+=128){
    if(j<rate*3&&j%(128*23)===0)push({op:'hit',x:Math.sin(j),y:.5,kind:(j/128)%4,force:1})
    block()
    for(let k=0;k<128;k++){
      high=Math.max(high,Math.abs(l[k]),Math.abs(r[k]))
      if(j>rate*14)tail=Math.max(tail,Math.abs(l[k]),Math.abs(r[k]))
    }
  }
  assert.equal(basin.sim.tx,.75)
  assert(beads.every((b,i)=>b===basin.sim.pearl[i]&&b.z===0))
  assert(high<.831&&tail<.001)
  console.log('Rapid strikes',rate,'peak',high.toFixed(4),'tail',tail.toExponential(3))
}

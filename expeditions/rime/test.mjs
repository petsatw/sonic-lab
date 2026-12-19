// Run from this directory. No browser or additional libraries needed.
import {Rift} from './ice.mjs'
import {study} from './study.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const block=()=>new Float32Array(128)
const L=block(), R=block(), left=block(), right=block()
function peak(l=L,r=R) {
  let m=0
  for(let j=0;j<128;j++)m=Math.max(m,Math.abs(l[j]),Math.abs(r[j]))
  assert(m<=.860001,'nonfinite or exceeded soft ceiling')
  return m
}

// Exercise the real process() entry point with a minimal port stand-in.
let Shelf
globalThis.sampleRate=48000
globalThis.AudioWorkletProcessor=class {port={postMessage(){}}}
globalThis.registerProcessor=(_,C)=>Shelf=C
await import('./processor.mjs')
const player=new Shelf({processorOptions:{playStudy:true,dive:.4}})
const live=[[left,right]]
const active=new Rift(48000), passive=new Rift(48000,14761,0)
const wav=fs.readFileSync('study.wav')
assert.equal(wav.length,44+16*48000*4)
let maxError=0
for(let t=0;t<6000;t++) {
  study(active,t)
  study(passive,t)
  active.render(L,R)
  player.process([],live)
  for(let j=0;j<128;j++) {
    assert.equal(L[j],left[j]);assert.equal(R[j],right[j])
    const n=t*128+j,fade=Math.min(1,(16*48000-1-n)/(.4*48000))
    maxError=Math.max(maxError, Math.abs(L[j]*32767*fade-wav.readInt16LE(44+n*4)),
      Math.abs(R[j]*32767*fade-wav.readInt16LE(46+n*4)))
  }
  passive.render(left,right)
  if(t===374)assert.equal(active.falls,0)
}
assert(maxError<1,'rebuild study.wav on this machine if the math library differs')
assert(active.falls>passive.falls)
console.log('matched both worklet channels, WAV error in LSB',maxError,'active / passive',active.falls,passive.falls)

// Exact twins after the same calving and same rest. Erase only the scar in one.
const worn=new Rift(48000), fresh=new Rift(48000)
for(const a of [worn,fresh]) {
  a.break(18/23)
  for(let t=0;t<3750;t++)a.render(L,R)
}
assert(worn.scar[18]>.4 && !worn.scar[3])
fresh.scar.fill(0)
assert(worn.strength(18)<fresh.strength(18))
assert.equal(worn.strength(3),fresh.strength(3))
assert.equal(worn.seed,fresh.seed)
let difference=0,power=0
for(let t=0;t<375;t++) {
  worn.touch(18/23,.51,t<124)
  fresh.touch(18/23,.51,t<124)
  worn.render(L,R)
  fresh.render(left,right)
  for(let k=0;k<L.length;k++) {
    difference+=(L[k]-left[k])**2
    power+=left[k]**2
  }
}
assert(difference>.05*power)
console.log('same touch after damage, difference / erased RMS',Math.sqrt(difference/power))

for(const sr of [44100,48000,96000]) {
  const a=new Rift(sr)
  a.dive=1
  a.through(1,true)
  let max=0,tail=0,held=0,repeat=0
  const start=performance.now()
  for(let n=0;n<sr*39/128;n++){
    const t=n*128/sr
    if(t<1)a.touch(.89,.94,false)
    else if(t<5){a.touch(.89,.94);held=a.falls}
    else if(t<8) {
      a.touch(.89-(t-5)*.18,.38,(t*3)%1<.65)
    } else if(t<12) {
      a.touch(.5+.47*Math.sin(t*8),1)
      if(n%29===0)a.break()
      repeat=a.falls
    } else a.touch(.89,1,false)
    a.render(L,R)
    const level=peak()
    max=Math.max(max,level)
    if(t>38)tail=Math.max(tail,level)
    if(t<1)assert.equal(level,0)
  }
  assert(held>0 && repeat>held && tail<.0001)
  console.log({sr,ms:Math.round(performance.now()-start),held,repeat,max,tail})
}

// Compare an identical performance with and without the submerged pickup.
const pickup=new Shelf({processorOptions:{playStudy:true,dive:.78,through:.85}})
const submerged=new Rift(48000)
submerged.through(.85,true)
const mix=fs.readFileSync('hydrophone.wav')
assert.equal(mix.length,wav.length)
let wetError=0,delta=0
for(let t=0;t<6000;t++) {
  study(submerged,t)
  submerged.render(L,R)
  pickup.process([],live)
  peak()
  for(let j=0;j<128;j++){
    assert.equal(L[j],left[j]);assert.equal(R[j],right[j])
    const n=t*128+j,fade=Math.min(1,(16*48000-1-n)/(.4*48000))
    wetError=Math.max(wetError,Math.abs(L[j]*32767*fade-mix.readInt16LE(44+n*4)),
      Math.abs(R[j]*32767*fade-mix.readInt16LE(46+n*4)))
    if(t<150)delta+=(L[j]-wav.readInt16LE(44+n*4)/32767)**2
  }
}
assert(wetError<1 && delta>1)
assert.equal(submerged.falls,active.falls)
assert.equal(submerged.seed,active.seed)
assert.deepEqual(submerged.scar,active.scar)
assert(!submerged.path.active)
console.log('submerged WAV error',wetError,'same fracture history',submerged.falls)

const changing=new Shelf({processorOptions:{playStudy:true,dive:.78,through:1}})
for(let t=0;t<665;t++){
  if(t===10||t===600)changing.port.onmessage({data:{type:'through',amount:t===10?0:1}})
  changing.process([],live)
  assert(changing.studying)
  if(t===599){
    assert.equal(changing.ice.carry,0)
    assert.equal(changing.ice.path.active,false)
  }
}
assert(changing.ice.carry>.99)

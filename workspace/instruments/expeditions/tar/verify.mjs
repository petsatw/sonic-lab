import assert from 'node:assert/strict'
import fs from 'node:fs'
import {Mirror,study} from './engine.mjs'
import {render} from './render.mjs'

const sr=48000
const {wav,metrics}=render()
console.log('Study',metrics)
assert(wav.equals(fs.readFileSync(new URL('./study.wav',import.meta.url))))
const left=new Float32Array(128),right=left.slice()
let Worklet
globalThis.AudioWorkletProcessor=class {port={postMessage(){}}}
globalThis.registerProcessor=(_,cls)=>{Worklet=cls}
globalThis.sampleRate=sr
await import('./processor.mjs')
const w=new Worklet()
w.process([],[[left,right]])
assert(left.every(x=>x===0)&&right.every(x=>x===0))
w.port.onmessage({data:'study'})
for(let i=0;i<16*sr;i+=128){
  w.process([],[[left,right]])
  for(let j=0;j<128;j++){
    assert.equal(Math.round(left[j]*32767)||0,wav.readInt16LE(44+4*(i+j)))
    assert.equal(Math.round(right[j]*32767)||0,wav.readInt16LE(46+4*(i+j)))
  }
}
console.log('Study PCM matches worklet at 48 kHz')
w.port.onmessage({data:'study'})
w.process([],[[left,right]])
w.port.onmessage({data:[.45,.05]})
w.port.onmessage({data:7})
w.process([],[[left,right]])
assert(!w.playing&&w.m.tx===.45&&w.m.shift===7&&w.m.on)
w.port.onmessage({data:[]})
assert(!w.m.on)
for(let j=0;j<sr*18;j+=128)w.process([],[[left,right]])
assert(!w.active)

function test(name,score,seconds,rate=sr,extreme=false){
  const m=new Mirror(rate)
  m.play(score)
  let peak=0,diff=0,last=0,silence=0,beads=0,oilError=0
  const start=performance.now()
  for(let i=0;i<seconds*rate;i+=128){
    if(extreme)m.shift=Math.sin(i/rate*9)*12
    m.block(left,right)
    beads=Math.max(beads,m.drops.length)
    let oil=0
    for(let j=0;j<41;j++){
      const d=m.depth[j]
      assert(d>0&&d<=3.4&&Math.abs(m.h[j])<3)
      oil+=d
    }
    oilError=Math.max(oilError,Math.abs(oil-41))
    for(let j=0;j<128;j++){
      peak=Math.max(peak,Math.abs(left[j]),Math.abs(right[j]))
      if(i+j>(seconds-1)*rate)silence=Math.max(silence,Math.abs(left[j]),Math.abs(right[j]))
      diff=Math.max(diff,Math.abs(left[j]-last))
      last=left[j]
    }
  }
  console.log(name,rate,{ms:Math.round(performance.now()-start),peak,diff,silence,beads,oilError})
  assert(peak>0&&peak<.871&&silence<.00012&&oilError<1e-8)
}
test('slow',[[0,.36,0],[3,.36,.035],[12,.62,.97],[28,.62,.97],[31,.57,.4],[32]],49)
const rush=Array.from({length:144},(_,j)=>[.085*j,j%2,(j>>1)%2])
const taps=Array.from({length:180},(_,j)=>j%2===1?[j*.049]:[j*.049,((j+1)*.23)%1,.08+(j%6)*.18])
for(const rate of [44100,48000,96000])test('extremes',[...rush,[12.35]],29,rate,true)
test('repeat',[...taps,[9,.25,.71],[9.04],[9.07,.7,1],[9.09]],26)
test('touch',[[0,.5,0],[.05]],15)

for(let side of [.08,.92]){
  const m=new Mirror()
  m.play([[0,side,.96],[1.3,side,.96],[1.77,.5,.9],[5.5,.5,.9],[5.7]])
  for(let i=0;i<5*sr;i+=128)m.block(left,right)
  console.log('Approach',side,{x:m.x,y:m.y,depth10:m.depth[10],depth30:m.depth[30],levelA:m.a.level,levelB:m.b.level})
  assert(Math.abs(m.x-.5)<1e-6&&Math.abs(m.y-.9)<1e-6)
  assert((m.depth[10]-m.depth[30])*(side<.5?-1:1)>.2)
  assert((side<.5?m.b.level/m.a.level:m.a.level/m.b.level)>2)
}

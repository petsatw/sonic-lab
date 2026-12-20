// Exercise the player handlers with a virtual clock and the real audio processor.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
let Basin
globalThis.sampleRate=48000
globalThis.AudioWorkletProcessor=class{port={postMessage(){}}}
globalThis.registerProcessor=(_,ctor)=>{Basin=ctor}
await import('./worklet.mjs')
const el=()=>({value:50,style:{setProperty(){}},classList:{toggle(){},add(){},remove(){}},
  setAttribute(){},setPointerCapture(){},focus(){},getBoundingClientRect(){return {left:0,top:0,width:960,height:960}}})
const controls=new Map()
const $=key=>{if(!controls.has(key))controls.set(key,el());return controls.get(key)}
const window={addEventListener(k,f){this['on'+k]=f}},document={addEventListener(){},querySelector:()=>null,body:el(),getElementById:$,querySelectorAll:()=>[]}
let current,now=0,events=[],timers=new Map(),id=0
const run=vm.createContext({window,document,console,URL,AbortController,performance,requestAnimationFrame:()=>1,dial:()=>()=>{},
  setTimeout(fn,time){timers.set(++id,{fn,due:now+time});return id},
  clearTimeout(i){timers.delete(i)},
  AudioContext:class{audioWorklet={addModule(){}};resume(){};state='running'},
  AudioWorkletNode:class{
    constructor(){current=new Basin()}
    connect(){}
    disconnect(){}
    port={postMessage(data){events.push(data.op);current.port.onmessage({data})}}
  }})
vm.runInContext(fs.readFileSync(new URL('player.mjs',import.meta.url),'utf8').replace(/^import .*$/m,'').replace('export function mount','function mount').replace('import.meta.url',JSON.stringify(import.meta.url))+'\nmount(document)',run)
const canvas=$('bowl'),left=new Float32Array(128),right=left.slice()
const point=(x,y)=>({pointerId:5,clientX:x,clientY:y,button:0,preventDefault(){}})
const down=(x=480,y=480)=>canvas.onpointerdown(point(x,y))
const up=(x=480,y=480)=>canvas.onpointerup(point(x,y))
const move=(x,y)=>canvas.onpointermove(point(x,y))
function wait(ms){
  now+=ms
  for(const [key,{fn,due}] of timers)if(due<=now){timers.delete(key);fn()}
}
function render(seconds){
  for(let i=0;i<seconds*48000;i+=128)current.process([],[[left,right]])
}
const count=()=>current.sim.pearl.length
down();wait(80);up();await new Promise(setImmediate)
assert.equal(count(),1)
wait(500);render(1);assert.equal(count(),1)
down();move(570,600);wait(400);up()
assert.equal(count(),1);assert(current.sim.tx>0)
for(const rate of [2,16,52,96]){
  $('lift').onclick()
  $('rate').value=rate
  down(550,500);wait(300)
  assert.equal(count(),1)
  const tx=current.sim.tx
  move(370,560)
  assert(current.sim.atX<0&&current.sim.atY>0)
  assert.equal(current.sim.tx,tx)
  render(1.01)
  up();const total=count()
  assert(Math.abs(total-(rate*1.01+1))<1.01)
  render(.4);assert.equal(count(),total)
  assert.equal(current.sim.flow,0)
  console.log(rate,'per second, released with',total,'pearls including the first one')
}
$('lift').onclick()
down();wait(310);canvas.onpointercancel(point());assert.equal(current.sim.flow,0)
down();window.onblur();wait(400);assert.equal(current.sim.flow,0)
down();$('mallet').onclick();wait(450);up();assert.equal(current.sim.flow,0)
events=[];down(880,480);move(440,380);wait(400);up()
assert.deepEqual(events,['tilt'])
down();wait(500);up();assert.deepEqual(events,['tilt','hit'])
$('marbles').onclick()
const key={code:'Space',key:' ',preventDefault(){}}
const start=count()
window.onkeydown(key);window.onkeyup(key);wait(400);assert.equal(count(),start+1)
window.onkeydown(key);wait(310);assert.equal(current.sim.flow,96)
window.onkeyup(key);assert.equal(current.sim.flow,0)
$('pour').onpointerdown(point());wait(320);assert.equal(current.sim.flow,96)
$('mallet').onclick();assert.equal(current.sim.flow,0)
console.log('Tap, drag, hold, movement, release, cancellation, mode switches, button and keyboard passed')

// Record a window that starts and ends inside blocks and contains a change
// of gesture. The stereo take must be identical to the monitored samples.
const processor=new Basin(),audio=[],captured=[],gestures=[]
processor.port.postMessage=(data,transfer)=>{
  if(data.op==='event')gestures.push(data)
  if(data.op!=='audio')return
  const message=structuredClone(data,{transfer})
  captured.push(...message.block.subarray(0,message.used))
}
const command=data=>processor.port.onmessage({data})
globalThis.currentFrame=0
command({op:'tap',height:.5,x:.3,y:.1})
command({op:'record',start:101,frames:20003})
for(;currentFrame<21000;currentFrame+=128){
  if(currentFrame===1024)command({op:'hit',kind:3,x:.6,y:.1,force:.9})
  processor.process([],[[left,right]])
  for(let i=0;i<left.length;i++)audio.push(left[i],right[i])
}
assert.deepEqual(captured,audio.slice(202,202+40006))
assert.ok(captured.some(x=>Math.abs(x)>.001))
assert.equal(gestures[0].frame,923)
assert.equal(processor.capture,null)
captured.length=0
command({op:'record',start:currentFrame,frames:48000})
processor.process([],[[left,right]])
command({op:'end'})
assert.equal(captured.length,256)
console.log('Pearl Tide stereo recording, early finish and gesture timestamps passed')

// A strike during the brief backing pre-roll belongs at the first sample.
captured.length=0
const hit={op:'hit',kind:2,x:.4,y:-.2,force:.6}
command({op:'record',start:currentFrame+128,frames:128})
command(hit)
processor.process([],[[left,right]])
assert.equal(captured.length,0)
globalThis.currentFrame+=128
processor.process([],[[left,right]])
assert.equal(gestures.at(-1).frame,0)
assert.deepEqual(gestures.at(-1).gesture,hit)
assert.equal(captured.length,256)

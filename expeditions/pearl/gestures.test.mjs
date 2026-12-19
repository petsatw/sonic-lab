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
const window={addEventListener(){}},document={body:el(),getElementById:$,querySelectorAll:()=>[]}
let current,now=0,events=[],timers=new Map(),id=0
const run=vm.createContext({window,document,console,performance,requestAnimationFrame:()=>1,dial:()=>()=>{},
  setTimeout(fn,time){timers.set(++id,{fn,due:now+time});return id},
  clearTimeout(i){timers.delete(i)},
  AudioContext:class{audioWorklet={addModule(){}};resume(){};state='running'},
  AudioWorkletNode:class{
    constructor(){current=new Basin()}
    connect(){}
    disconnect(){}
    port={postMessage(data){events.push(data.op);current.port.onmessage({data})}}
  }})
vm.runInContext(fs.readFileSync(new URL('player.mjs',import.meta.url),'utf8').replace(/^import .*$/m,''),run)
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

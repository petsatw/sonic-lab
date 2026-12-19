// Verify that the selected lab score has the same sound through the
// browser worklet as in the exported WAV, before the monitor volume knob.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const dir='../runs/periapsis-riff/compare/'
const page=fs.readFileSync('../../ideation/bowls/Bowls.html','utf8')
const core=JSON.parse(page.split('const coreSource=')[1].split(',processorSource=')[0])
const processor=JSON.parse(page.split(',processorSource=')[1].split(',waveSource=')[0])
const rate=48000
let Worklet
Function('AudioWorkletProcessor','sampleRate','registerProcessor',core+processor)(
 class{constructor(){this.port={postMessage(){}}}},rate,(_,model)=>Worklet=model)
const take='Orbit'
{
 const w=new Worklet(),post=data=>w.port.onmessage({data})
 const {score}=JSON.parse(fs.readFileSync(dir+take+'.json'))
 const {id,events}=score.tracks[0]
 const wav=fs.readFileSync(dir+take+'.wav')
 assert.deepEqual(wav,fs.readFileSync(dir+'../Periapsis.wav'))
 assert.deepEqual(events,[[0,{c:[.67,.39,.93,.9],pitch:2**(-727/1200),rub:.7,rate:.5,
   angle:(2*.97-1)*Math.PI,radius:.5,wet:1,damp:0,cloth:0}],[54,{rub:0}]])
 const stereo=[new Float32Array(128),new Float32Array(128)]
 post({type:'select',id,s:{...events[0][1],rub:0}})
 post({type:'gesture',p:{rub:.7,rate:.5}})
 let k=1,err=0
 for(let n=0;n<rate*(score.duration+8);n+=128){
   if(k<events.length&&Math.round(events[k][0]*rate)===n)post({type:'gesture',p:events[k++][1]})
   w.process([], [stereo])
   for(let j=0;j<128;j++)for(let ch=0;ch<2;ch++){
     const sample=wav.readIntLE(44+6*(n+j)+3*ch,3)
     err=Math.max(err,Math.abs(sample-Math.round(stereo[ch][j]*(8388607*Math.min(1,(64*rate-n-j-1)/rate)))))
   }
 }
 assert.equal(k,events.length)
 assert.equal(err,0)
 console.log(take,'matches the live worklet at 24 bits through release')
}

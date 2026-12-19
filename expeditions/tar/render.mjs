import { Mirror,study } from './engine.mjs'
import { Mirror as Reference } from './trials/resonant.mjs'
import { Mirror as Initial } from './trials/first.mjs'
import { pathToFileURL } from 'node:url'
import fs from 'node:fs'
export function render(events=study,seconds=16,options={},sr=48000){
  const Synth=options.first?Initial:options.reference?Reference:Mirror
  const m=new Synth(sr,options)
  m.play(events)
  const samples=Math.round(sr*seconds)
  const wav=Buffer.alloc(44+samples*4)
  wav.write('RIFF')
  wav.writeUInt32LE(wav.length-8,4)
  wav.write('WAVEfmt ',8)
  wav.writeUInt32LE(16,16)
  wav.writeUInt16LE(1,20)
  wav.writeUInt16LE(2,22)
  wav.writeUInt32LE(sr,24)
  wav.writeUInt32LE(sr*4,28)
  wav.writeUInt16LE(4,32)
  wav.writeUInt16LE(16,34)
  wav.write('data',36)
  wav.writeUInt32LE(samples*4,40)
  const l=new Float32Array(128),r=l.slice()
  let peak=0,energy=0,last=0,diff=0,levels=[],maxDrops=0
  let start=performance.now()
  for(let j=0;j<samples;j+=128){
    if(options.sweep)m.shift=10*Math.sin(j/sr*1.09)
    m.block(l,r)
    maxDrops=Math.max(maxDrops,m.drops.length)
    for(let i=0;i<128&&j+i<samples;i++){
      for(let k=0;k<2;k++){
        let x=k?r[i]:l[i]
        if(options.pedal)x+=.135*Math.sin((i+j)*Math.PI*44/sr)
        if(!Number.isFinite(x))throw Error('Bad output')
        peak=Math.max(peak,Math.abs(x))
        energy+=x*x
        wav.writeInt16LE(Math.round(x*32767),44+(i+j)*4+k*2)
        if(!k){
          diff=Math.max(diff,Math.abs(x-last))
          last=x
        }
      }
      if((i+j+1)%sr===0){levels.push(Math.round(10*Math.log10(energy/(2*sr))));energy=0}
    }
  }
  return {wav,metrics:{peak,diff,maxDrops,levels,ms:Math.round(performance.now()-start)}}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const flags=Object.fromEntries(process.argv.slice(3).map(v=>[v,true]))
  const hand=flags.left?.08:.92
  const score=flags.left||flags.right?[[0,hand,.96],[1.3,hand,.96],[1.77,.5,.9],[5.5,.5,.9],[5.7]]:study
  const {wav,metrics}=render(score,score===study?16:8,flags)
  fs.writeFileSync(process.argv[2]||'study.wav',wav)
  console.log(metrics)
}

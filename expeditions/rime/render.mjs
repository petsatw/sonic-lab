// Rebuild the reference directly in Node, with no packages or transcoder.
import {Rift} from './ice.mjs'
import {study} from './study.mjs'
import fs from 'node:fs'
const sr=48000, frames=16*sr, rate=4*sr
const a=new Rift(sr,14761,process.argv.includes('--passive')?0:1)
const hydrophone=process.argv.includes('--hydrophone')
if(hydrophone) {
  if(!a.back)throw Error('Use one listening comparison at a time')
  a.through(.85,true)
}
const l=new Float32Array(128), r=l.slice()
const buf=Buffer.alloc(44+frames*4)
buf.write('RIFF')
buf.writeUInt32LE(buf.length-8,4)
buf.write('WAVEfmt ',8)
buf.writeUInt32LE(16,16)
buf.writeUInt16LE(1,20)
buf.writeUInt16LE(2,22)
buf.writeUInt32LE(sr,24)
buf.writeUInt32LE(rate,28)
buf.writeUInt16LE(4,32)
buf.writeUInt16LE(16,34)
buf.write('data',36)
buf.writeUInt32LE(frames*4,40)
let peak=0,sum=0
const start=performance.now()
for(let t=0;t<frames/128;t++) {
  study(a,t)
  a.render(l,r)
  for(let j=0;j<128;j++){
    const n=128*t+j, fade=Math.min(1,(frames-1-n)/(.4*sr))
    buf.writeInt16LE(Math.round(l[j]*32767*fade),44+4*n)
    buf.writeInt16LE(Math.round(r[j]*32767*fade),46+4*n)
    peak=Math.max(peak,Math.abs(l[j]),Math.abs(r[j]))
    sum+=l[j]**2+r[j]**2
  }
}
console.log({ms:performance.now()-start,breaks:a.falls,peak,rms:Math.sqrt(sum/(2*frames))})
fs.writeFileSync(hydrophone?'hydrophone.wav':a.back?'study.wav':'passive.wav',buf)

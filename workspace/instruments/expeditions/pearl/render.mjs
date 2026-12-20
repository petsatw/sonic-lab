// node render.mjs [swing|still|bare|ghost|dry|canon|floor|single|pile ...]
import {Tide} from './tide.mjs'
import {study} from './study.mjs'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
export function pile(m,t){
  if(!t){m.tx=1;m.flow=96}
  if(t===3)m.flow=0
  if(t===14)m.tx=-1
}
function single(m,t){
  if(t===0)m.drop(-.61,.56,.018)
  if(t===2)m.tx=.7
  if(t===4)m.ty=-.61
}
export function render(take='swing',sr=48000,block=128){
  const score=({single,pile})[take]||study
  const frames=(take==='pile'?26:take==='single'?10:16)*sr
  const out=new Float32Array(2*frames)
  const m=new Tide(sr,take)
  const l=new Float32Array(block),r=l.slice()
  m.score=score
  const costs=[]
  for(let frame=0;frame<frames;frame+=block){
    const s=performance.now()
    m.render(l,r)
    costs.push(performance.now()-s)
    for(let i=0;i<block;i++){
      const t=(frame+i)/sr
      const sub=take==='floor'?.14*Math.sin(2*Math.PI*22*t)*Math.min(1,t,16-t):0
      out[(i+frame)*2]=l[i]+sub
      out[(i+frame)*2+1]=r[i]+sub
    }
  }
  return {m,out,costs}
}
function write(take){
  const sr=48000
  const {m,out,costs}=render(take,sr)
  const dst=Buffer.alloc(44+out.length*3)
  dst.write('RIFF');dst.writeUInt32LE(dst.length-8,4);dst.write('WAVEfmt ',8)
  dst.writeUInt32LE(16,16);dst.writeUInt16LE(1,20);dst.writeUInt16LE(2,22)
  dst.writeUInt32LE(sr,24);dst.writeUInt32LE(sr*6,28)
  dst.writeUInt16LE(6,32);dst.writeUInt16LE(24,34)
  dst.write('data',36);dst.writeUInt32LE(out.length*3,40)
  let peak=0,sum=0
  out.forEach((x,i)=>{
    if(!Number.isFinite(x)||Math.abs(x)>1)throw Error('Unsafe sample at '+i)
    dst.writeIntLE(Math.round(x*8388607),44+i*3,3)
    peak=Math.max(peak,Math.abs(x));sum+=x*x
  })
  const file=take==='swing'?'study.wav':take+'.wav'
  fs.writeFileSync(file,dst)
  const ms=costs.reduce((a,b)=>a+b)
  costs.sort((a,b)=>a-b)
  console.log(file,Math.round(ms)+' ms, 99th percentile '+costs[Math.floor(.99*costs.length)].toFixed(3)+' ms/block, peak '+peak.toFixed(4)+', RMS '+(10*Math.log10(sum/out.length)).toFixed(2)+' dBFS, '+m.events+' impacts')
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2)
  for(const take of args.length?args:['swing']){
    if(!['swing','still','bare','ghost','dry','canon','floor','single','pile'].includes(take))throw Error('Unknown take')
    write(take)
  }
}

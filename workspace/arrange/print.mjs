import {render} from './storage.mjs'
import {out,hash} from './sources.mjs'
import {baseMix} from './mixer.mjs'
import {versions} from './score.mjs'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
const v=+process.argv[2],name=out+'/'+versions[v][0].replace(' ','-')
const file=fs.openSync(name+'.pcm','w'),m=baseMix()
let peak=0,power=0
render(v,m,0,600,d=>{
 for(let i=0;i<d.length;i+=4){
   const x=d.readFloatLE(i);peak=Math.max(peak,Math.abs(x));power+=x*x
 }
 fs.writeSync(file,d)
})
fs.closeSync(file)
if(!(peak>0&&peak<.8&&power>0))throw Error('Audio failed audit')
execFileSync('ffmpeg',['-loglevel','error','-y','-f','f32le','-ar','48000','-ac','2','-i',name+'.pcm','-c:a','pcm_s24le',name+'.wav'])
fs.unlinkSync(name+'.pcm')
const report={peak,rms:Math.sqrt(power/57600000),hash:hash(fs.readFileSync(name+'.wav')),v,m,project:JSON.parse(fs.readFileSync(out+'/wave.json')).id}
fs.writeFileSync(name+'.json',JSON.stringify(report,null,2))
console.log(v,report.peak,report.rms)

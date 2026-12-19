import {out,salt,files,hash} from './sources.mjs'
import {kinds,sr,gains} from './score.mjs'
import fs from 'node:fs'
const peaks={},audit=[]
for(let v=0;v<3;v++){
 const keys=kinds.map(k=>k==='salt'?k:v+k)
 const fd=keys.map(key=>fs.openSync(out+'/'+key+'.raw','r'))
 const mix=fs.openSync(out+'/'+v+'mix.raw','w')
 let peak=0,sq=0,tail=0
 for(let t=0;t<600;t++){
  const a=new Float32Array(sr*2)
  for(const [j,f] of fd.entries()){
    const data=new Float32Array(sr*2),key=keys[j]
    if(fs.readSync(f,data)!==data.byteLength)throw Error(key)
    const env=peaks[key]??=[]
    for(let z=0;z<10;z++){
      let p=0,rms=0
      for(let i=z*9600;i<(z+1)*9600;i++){
        const x=Math.fround(data[i]*gains[kinds[j]])
        a[i]+=x
        p=Math.max(p,Math.abs(x));rms+=x*x
      }
      env[t*10+z]=Math.round(Math.min(255,500*(.72*Math.sqrt(rms/9600)+.28*p)**.43))
    }
  }
  fs.writeSync(mix,a)
  for(const x of a){peak=Math.max(peak,Math.abs(x));sq+=x*x;if(t===599)tail=Math.max(tail,Math.abs(x))}
 }
 fd.forEach(f=>fs.closeSync(f));fs.closeSync(mix)
 if(!(peak>0&&peak<.95&&tail<.02))throw Error([v,peak,tail])
 audit.push({v,peak,tail,rms:Math.sqrt(sq/(600*sr*2)),sha:hash(fs.readFileSync(out+'/'+v+'mix.raw'))})
}
console.log(audit)
const digest=Object.fromEntries([salt,...['score.mjs','harmony.py','engine.mjs','render.mjs','audit.mjs','build.sh'],...['voices.mjs',...files].map(f=>out+'/'+f)].map(f=>[f,hash(fs.readFileSync(f))]))
fs.writeFileSync(out+'/audit.json',JSON.stringify({audit,digest},null,2))
fs.writeFileSync(out+'/wave.json',JSON.stringify({peaks,notes:audit.map(({v})=>JSON.parse(fs.readFileSync(out+'/'+v+'notes.json'))),id:hash(JSON.stringify(audit))}))

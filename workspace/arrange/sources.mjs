import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
export const root=fileURLToPath(new URL('.',import.meta.url))
process.chdir(root)
export const out='../runs/soundings'
export const salt='../runs/plasma-v1/Under-the-Salt.wav'
export const files=['pearl/face.mjs','pearl/tide.mjs','rime/floes.mjs','rime/ice.mjs','rime/propagation.mjs']
export const hash=x=>createHash('sha256').update(x).digest('hex')
export function freeze(){
 fs.mkdirSync(out,{recursive:true})
 for(const path of files){
   fs.mkdirSync(out+'/'+path.split('/')[0],{recursive:true})
   fs.copyFileSync('../../expeditions/'+path,out+'/'+path)
 }
 const code=['bowls/voices/04','tension/voices/20'].map(p=>fs.readFileSync('../../ideation/'+p+'.js','utf8')).join('\n')
 fs.writeFileSync(out+'/voices.mjs',"export const voices={}\nfunction register(v){voices[v.id==='04'?'glass':'bow']=v}\n"+code)
 for(const f of ['score.mjs','engine.mjs'])fs.copyFileSync(f,out+'/'+f)
}

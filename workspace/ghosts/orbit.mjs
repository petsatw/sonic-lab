// One uninterrupted Hold Orbit through all six movements.
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const out='../runs/ghosts/'
fs.mkdirSync(out,{recursive:true})
const html=fs.readFileSync('../../ideation/bowls/Bowls.html','utf8')
const core=JSON.parse(html.split('const coreSource=')[1].split(',processorSource=')[0])
assert.equal(createHash('sha256').update(core).digest('hex'),JSON.parse(fs.readFileSync('../../ideation/workshop/survey.json')).digest)
const {Rack,byId,defaults}=Function(core+';return {Rack,byId,defaults}')()
const v=byId('38'), c=v.scenes.find(s=>s.name.toLowerCase()==='long transit').c
assert.deepEqual(c,[.67,.39,.93,.9])
const rack=new Rack(48000)
rack.select('38',{...defaults(v),c,pitch:2**(-727/1200),rub:.7,rate:.5,angle:(2*.97-1)*Math.PI,radius:.5,wet:1})
const data=new Float32Array(48000*2*80),L=new Float32Array(128),R=L.slice()
for(let i=1;i<=6;i++){
 for(let n=0;n<48000*80;n+=128){
   if(i===6 && n===72*48000)rack.live.apply({rub:0})
   rack.process(L,R)
   for(let j=0;j<128;j++){
     const fade=i===6?Math.min(1,(80*48000-n-j-1)/96000):1
     data[2*(n+j)]=L[j]*fade;data[2*(n+j)+1]=R[j]*fade
   }
 }
 fs.writeFileSync(out+'0'+i+'-orbit.raw',Buffer.from(data.buffer))
}

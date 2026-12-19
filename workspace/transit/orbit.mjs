// Audition the published lab instruments. Only use the checked local engine
// and require a match to the worklet bundled in the actual lab page.
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const out='../runs/periapsis-riff/',dest=out+'compare/'
fs.mkdirSync(dest,{recursive:true})
const html=fs.readFileSync('../../ideation/bowls/Bowls.html','utf8')
const core=JSON.parse(html.split('const coreSource=')[1].split(',processorSource=')[0])
const hash=createHash('sha256').update(core).digest('hex')
assert.equal(hash,JSON.parse(fs.readFileSync('../../ideation/workshop/survey.json')).digest)
const wave=fs.readFileSync('../../ideation/bowls/wav.js','utf8')
assert(html.includes('waveSource='+JSON.stringify(wave)))
const lab=Function(core+wave+';return {byId,defaults,readScore,wav}')()
const v=lab.byId('38')
const transit=v.scenes.find(s=>s.name.toLowerCase()==='long transit')
assert.deepEqual(transit.c,[.67,.39,.93,.9])
// Store an ordinary Sonic score, playable unmodified in the instrument lab.
// Hold Orbit is the first action. Only the release changes state.
const state={...lab.defaults(v),c:transit.c,pitch:2**(-727/1200),wet:1,
  rub:.70,rate:.50,angle:(2*.97-1)*Math.PI,radius:.50}
const score={duration:56,tracks:[{id:v.id,events:[[0,state],[54,{rub:0}]]}]}
const input={format:'sonic/2',score}
fs.writeFileSync(dest+'Orbit.json',JSON.stringify(input,null,2))
const data=Buffer.from(lab.wav(lab.readScore(input),48000))
fs.writeFileSync(dest+'Orbit.wav',data)
console.log('Published lab engine',hash)

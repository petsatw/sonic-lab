import library from '../instruments/library.cjs'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const out='../runs/periapsis-riff/',dest=out+'compare/'
fs.mkdirSync(dest,{recursive:true})
const lab=library, hash=lab.digest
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

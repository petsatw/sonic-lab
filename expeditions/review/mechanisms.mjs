// Short demonstration pairs use the frozen models. Equal fixed gains within each pair
// preserve changes in energy as well as timbre.
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {render as pearl} from '../pearl/render.mjs'
import {render as oil} from '../tar/render.mjs'
import {Rift} from '../rime/ice.mjs'
import {study} from '../rime/study.mjs'
const rate=48000
function save(name,src,pcm=false){
  const path=fileURLToPath(new URL(name+'.wav',import.meta.url))
  const args=pcm?[]:['-f','f32le','-ar',rate,'-ac',2]
  const end=(pcm?8:16)-.2
  const x=spawnSync('ffmpeg',['-v','error','-y',...args,'-i','-','-af','volume=0.62,afade=t=out:st='+end+':d=0.2','-c:a','pcm_s16le',path],{input:Buffer.from(src)})
  if(x.status)throw Error(x.stderr.toString())
}
for(const i of [0,1]){
  const hand=i?.92:.08
  save('approach'+i,oil([[0,hand,.96],[1.3,hand,.96],[1.77,.5,.9],[5.5,.5,.9],[5.7]],8).wav,true)
  const ice=new Rift(rate,14761,i),l=new Float32Array(128),r=l.slice(),out=new Float32Array(rate*32)
  for(let j=0;j<6000;j++){
    study(ice,j);ice.render(l,r)
    for(let f=0;f<128;f++){out[256*j+2*f]=l[f];out[256*j+2*f+1]=r[f]}
  }
  console.log('Water return',i,'fractures',ice.falls)
  save('water'+i,out.buffer)
  const beads=pearl(i?'swing':'ghost')
  console.log('Interaction',i,'contacts',beads.m.events)
  save('contact'+i,beads.out.buffer)
}

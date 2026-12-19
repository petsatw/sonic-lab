// Soundings. A 72 second trio played directly through the independent engines.
import {Tide} from '../pearl/tide.mjs'
import {Rift} from '../rime/ice.mjs'
import {Mirror} from '../tar/engine.mjs'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const sr=48000,seconds=72,frames=sr*seconds
const pearl=new Tide(sr),rime=new Rift(sr),tar=new Mirror(sr)
const track=()=>[new Float32Array(128),new Float32Array(128)]
const p=track(),r=track(),o=track(),out=new Float32Array(frames*2)
const {sin,cos,PI}=Math
const smooth=x=>x<0?0:x>1?1:x*x*(3-2*x)
tar.play([
 [0,.29,.13],[3,.32,.29],[9,.39,.42],[14,.43,.66],[17,.38,.63],[23,.27,.33],[24],
 [28,.71,.17],[34,.68,.47],[39,.61,.75],[43,.66,.77],[47,.69,.52],[51,.51,.43],[53,.26,.32],[55],
 [58,.26,.16],[62,.39,.48],[65,.41,.32],[67]
])
pearl.score=(m,t)=>{
 if(t===6)m.drop(.52,.13,.18)
 if(t===11.5)m.drop(-.64,.24,.23)
 if(t===18)m.flow=5
 if(t===20)m.flow=0
 if(t===32)m.flow=11
 if(t===35)m.flow=0
 if(t===50)m.flow=16
 if(t===51.5)m.flow=0
 const theta=.24*t+1.8*smooth((t-36)/6)-2.5*smooth((t-49)/2)
 const d=(.57+.28*sin(.3*t))*smooth((t-6)/6)*(1-smooth((t-54)/5))
 m.tx=cos(theta)*d;m.ty=sin(theta)*d
 if(t===60)m.pearl.length=0
 if(t===66)m.drop(.15,.03,.12)
}
let peak=0, sq=[0,0,0],before=-1
for(let f=0;f<frames;f+=128){
 const t=f/sr
 const x=.16+.67*smooth((t-14)/20)-.36*smooth((t-45)/10)
 const y=.21+.52*smooth((t-12)/14)-.26*smooth((t-25)/4)+.34*smooth((t-33)/13)-.64*smooth((t-48)/10)
 rime.touch(x,y,t>=12&&t<26||t>=31&&t<57||t>=61&&t<61.25)
 rime.dive=.21+.65*smooth((t-12)/24)-.44*smooth((t-46)/14)
 if(before<43&&t>=43)rime.break(.62)
 before=t
 pearl.render(...p);rime.render(...r);tar.block(...o)
 for(let j=0;j<128;j++){
   const u=(f+j)/sr
   for(let k=0;k<2;k++){
     const a=(.32-.11*smooth((u-28)/5)+.16*smooth((u-58)/5))*p[k][j],b=.38*r[k][j],c=.51*o[k][j]
     const sample=(a+b+c)*smooth((72-u)/3)
     peak=Math.max(peak,Math.abs(sample))
     out[2*(f+j)+k]=sample
     sq[0]+=a*a;sq[1]+=b*b;sq[2]+=c*c
   }
 }
}
console.log({peak,rms:sq.map(q=>Math.sqrt(q/out.length))})
assert(peak>0&&peak<1)
const dest=fileURLToPath(new URL('soundings.wav',import.meta.url))
const done=spawnSync('ffmpeg',['-v','error','-y','-ar',sr,'-ac','2','-f','f32le','-i','-','-af','volume='+Math.min(1.55,.79/peak),'-c:a','pcm_s16le',dest],{input:Buffer.from(out.buffer)})
assert.equal(done.status,0,done.stderr.toString())

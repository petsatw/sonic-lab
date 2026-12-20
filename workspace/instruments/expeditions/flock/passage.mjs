import {resolve} from './behaviors.mjs'
import {SR,clamp,render} from './engine.mjs'

export const voice='sky:flock'
export const isFlock=c=>c.melodyVoice===voice||(!c.take&&c.p==='04'&&c.i===5)
export function passage(track,sel,pos){
 const focus=sel.b>sel.a?sel.a:pos
 const clip=track.clips.find(c=>c.at<=focus&&focus<c.at+c.len)
 const selected=sel.b>sel.a
 const a=selected?sel.a:clip?.at??pos
 const b=selected?sel.b:clip?clip.at+clip.len:Math.min(pos+16*SR,track.clips.find(c=>c.at>pos)?.at??3600*SR)
 if(b-a<.025*SR||b>3600*SR)throw Error('Choose at least 25 ms within the arrangement.')
 if(clip&&(!isFlock(clip)||b>clip.at+clip.len)||!clip&&track.clips.some(c=>c.at<b&&c.at+c.len>a))
  throw Error('Choose one Flock take or a range inside it.')
 const frames=b-a
 const src=clip?(clip.take?clip.start:clip.in)+a-clip.at:0
 let start=0
 if(frames>120*SR){
  const point=pos>a&&pos<b?pos-a:!clip?.take&&src<=196*SR&&src+frames>219*SR?203*SR-src:0
  start=clamp(point-7*SR,0,frames-40*SR)
 }
 return {a,frames,src,clip,start,length:frames>120*SR?40*SR:frames}
}
export function initial(b,previous,clip,src){
 if(clip?.take&&previous?.flock?.version!==1)throw Error('This Flock take is missing its editable score.')
 const score=previous?.flock
 return {origin:src+(score?.origin??0),original:score?.original??!!clip,
  groups:structuredClone(score?.groups??(clip?b.groups:[]))}
}
// Only synthesize the difference. Keep the master mix's exact residuals,
// room tails, and any previous passage-edge blends that were already printed.
export async function revision(b,base,groups,ref,from,frames,original,edges){
 // Resolve interactions on each side separately before subtracting the prior sound.
 base=resolve(base);groups=resolve(groups)
 const changed=g=>!groups.some(x=>x.id===g.id&&JSON.stringify(x)===JSON.stringify(g))
 const removed=base.filter(changed)
 const added=groups.filter(g=>!base.some(x=>x.id===g.id&&JSON.stringify(x)===JSON.stringify(g)))
 const result=ref.slice()
 if(!removed.length&&!added.length)return result
 const contributions=[...added,...removed.map(g=>({...g,power:-g.power}))]
 const delta=await render(b,contributions,from,frames,original)
 const fade=Math.min(576,Math.floor(frames/2))
 for(let i=0;i<frames;i++){
  const blend=edges?.left&&i<fade?i:edges?.right&&i>=frames-fade?frames-1-i:fade
  const scale=blend===fade?1:.5-.5*Math.cos(Math.PI*blend/fade)
  result[2*i]+=delta[2*i]*scale;result[2*i+1]+=delta[2*i+1]*scale
 }
 return result
}

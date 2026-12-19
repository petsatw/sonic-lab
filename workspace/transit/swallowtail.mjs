import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const out='../runs/periapsis-riff/',sr=48000,block=128
let moth
Function('register',fs.readFileSync('../../ideation/tension/voices/11.js','utf8'))(v=>moth=v)
const c=moth.scenes.find(s=>s.name==='Swallowtail').c
// Source time, contact (%), depth. Read from slider changes at 25 fps.
const gestures=[
 [.80,10,1],[1.88,12,0],[3.04,11,1],[4.20,63,0],[5.36,13,1],[6.52,90,0],
 [7.72,12,1],[8.92,96,1],[10.20,8,1],[12.64,92,0],[13.72,3,1],[14.92,95,0],
 [16.04,4,1],[17.20,63,0],[18.32,0,1],[19.52,42,0],[20.60,6,1],[21.64,15,0]
]
function render(name,seconds,parts){
 const data=new Float32Array(sr*seconds*2)
 for(const {notes,hz,score} of parts){
   const m=moth.create(sr,177,score),l=new Float32Array(block),r=l.slice()
   const s={pitch:hz/176,c,rate:.5,rub:0,damp:0,cloth:0,wet:1,angle:0,radius:.5}
   let j=0
   for(let n=Math.floor(notes[0][0]*sr/block)*block;n<Math.min(sr*seconds,(notes.at(-1)[0]+11)*sr);n+=block){
     if(j<notes.length && notes[j][0]*sr<n+block){
       const [,pos,depth,v=.7]=notes[j++]
       s.angle=(pos/50-1)*Math.PI;s.radius=depth
       m.hit(v,s.angle,depth,0,s)
     }
     m.process(l,r,block,s)
     for(let i=0;i<block;i++){
       const fade=Math.min(1,(notes.at(-1)[0]+11-(n+i)/sr)/2)
       data[2*(n+i)]+=l[i]*fade;data[2*(n+i)+1]+=r[i]*fade
     }
   }
 }
 if(!data.every(Number.isFinite))throw Error(name)
 fs.writeFileSync(out+name+'.raw',Buffer.from(data.buffer))
}
if(process.argv[2]==='reference')render('reference',27,[{notes:gestures,hz:176}])
// Absolute ratios to the melodic resting pitch. Wing order is audible
// left/right in 147 ms steps, with the last answer just over a second late.
// Keep the resting pitch and its octaves out of the moving replies
// during the three raised notes. Let the landing come from the bow.
const hanging=[.75,1.5,9/4,3,15/4,9/2,3,6]
const answer=[.75,1,1.5,2,2.5,3,4,3]
const open=[.75,1,1.5,2,9/4,3,4,9/2]
const lift=[2/3,1,4/3,2,8/3,3,10/3,4]
const dusk=[2/3,8/9,4/3,16/9,2,8/3,3,4]
const close=[.5,.75,1,1.5,2,3,4,3]
// Source index, string, wings, third through seventh partials in tonic units.
const voicings=[
 [0,.75,open,[9/4,3,15/4,9/2,16/3]],
 [4,.75,hanging,[9/4,3,15/4,9/2,16/3]],
 [9,2/3,lift,[2,8/3,10/3,4,9/2]],
 [13,.5,open,[1.5,2,2.5,3,10/3]],
 [18,.75,open,[9/4,3,15/4,9/2,16/3]],
 [21,.75,hanging,[9/4,3,15/4,9/2,16/3]],
 [23,.5,answer,[1.5,2,2.5,3,10/3]],
 [24,2/3,dusk,[2,8/3,10/3,4,9/2]],
 [27,.75,hanging,[9/4,3,15/4,9/2,16/3]],
 [30,.5,close,[1.5,2,2.5,3,10/3]]
]
const dynamics=[
 .45,.61,.55,.52, .49,.50,.44,.36,.5, .56,.54,.48,.38, .53,.43,.42,.36,.39,
 .44,.56,.49, .38,.46,.46, .43,.40,.47, .53,.37,.41, .43,.48,.42,.39,.37,.32
]
const notes=[3.54,30.55].flatMap(offset=>gestures.map(([t,p,d])=>[t+offset,p,d]))
notes.forEach((n,i)=>n.push(dynamics[i]))
if(process.argv[2]!=='reference'){
 const line=JSON.parse(fs.readFileSync(out+'line.json'))
 for(const mode of ['Resolve','Trace']){
   // Both takes have the same intervals at different reference pitches.
   const [ ,sung,shifted]=line[0].points[0]
   const tonic=44*2**(-727/1200)*7.5
   const anchor=mode==='Resolve'?tonic:tonic*sung/shifted
   const parts=voicings.map(([idx,root,threads,upper],i)=>{
     const group=notes.slice(idx,voicings[i+1]?.[0])
     return {notes:group,hz:root*anchor,score:{wings:threads.map(v=>v/root),
       partials:[1,2,...upper.map(v=>v/root)],weights:[.8,.74,.68,.6,.46,.4,.34],body:.52}}
   })
   render('Silk-'+mode,64,parts)
 }
 fs.writeFileSync(out+'plucks.json',JSON.stringify(notes))
}

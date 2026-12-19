// The stopping finger leads the bow by a fraction of a beat on each lift.
// The score specifies pressure and vowel separately from pitch.
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
let instrument
Function('register',fs.readFileSync('../../../ideation/tension/voices/20.js','utf8'))(v=>instrument=v)
const root=44*2**(-727/1200)*7.5
const sr=48000, block=128, length=80*sr
const m=instrument.create(sr,7141,{guided:true,cantabile:.928})
const melody=new Float32Array(2*length), l=new Float32Array(block), r=l.slice()
const cents=r=>1200*Math.log2(r)
const low=cents(8/9), home=0, lean=Number(process.argv[2]||70), third=cents(5/4), fourth=cents(4/3), fifth=cents(3/2), sky=1200
const knots=[
 // Light appears in a window. An unfinished song rising from below.
 [8,low,0,.14],[9,low,.13,.18],[10.8,low,.266,.23],
 [11.35,low+4,.29,.27],[11.76,home-9,.328,.46],[12.40,home,.348,.53],
 [14.65,home,.28,.32],[15.15,home,.225,.25],[15.52,third-9,.295,.42],
 [15.86,third,.34,.47],[17.62,third,.31,.53],[18.06,third,.22,.34],
 [18.43,lean+3,.28,.36],[19.32,lean,.315,.46],[20.28,lean,.21,.25],[21.95,lean,0,.18],
 // Another breath. Ask the question again much higher.
 [24.6,third-4,0,.17],[25.85,third,.25,.24],[26.25,third,.26,.25],
 [26.59,fourth,.31,.47],[28.03,fourth,.336,.64],[28.58,fourth,.27,.51],
 [28.95,fifth-11,.34,.61],[29.5,fifth,.40,.71],[31.82,fifth,.38,.63],
 [32.35,fifth,.315,.47],[32.6,fourth,.284,.42],[33.13,fourth,.31,.44],
 [33.48,fifth,.385,.71],[35.14,fifth,.31,.45],[35.66,fifth,.188,.24],[36.15,sky+low,.225,.34],
 [36.62,sky+low,.25,.42],[36.99,sky-6,.36,.62],[37.61,sky,.41,.71],
 [38.54,sky,.405,.63],[38.99,sky+lean-2,.427,.70],[39.89,sky+lean,.446,.75],
 [41.42,sky+lean,.392,.63],[42.18,sky+lean-11,.376,.55],[42.85,sky+3,.36,.49],
 [43.12,sky,.374,.49],[44.35,sky,.337,.56],[45.9,sky,.23,.29],[47.82,sky,0,.15],
 // Return of the opening in reverse, with the missing note restored.
 [49.9,fourth,0,.15],[51.34,fourth,.28,.40],[52.15,fourth,.321,.54],
 [52.73,third,.32,.51],[54.22,third,.35,.55],[54.84,third,.285,.32],
 [55.14,fourth,.273,.43],[55.49,third,.284,.39],[55.8,third,.221,.30],
 [56.23,lean+8,.291,.43],[56.74,lean,.356,.48],[58.75,lean,.38,.46],
 [59.56,lean-6,.338,.34],[60.36,home+2,.326,.29],[60.61,home,.35,.37],
 [62.05,home,.312,.32],[63.86,home,.227,.23],[66.55,home,0,.13],[80,home,0,.13]
]
let j=1
for(let n=8*sr;n<length;n+=block){
 const t=n/sr
 while(knots[j][0]<t)j++
 const a=knots[j-1],b=knots[j],u=.5-.5*Math.cos(Math.PI*(t-a[0])/(b[0]-a[0]))
 const read=k=>a[k]+u*(b[k]-a[k])
 const s={pitch:root*2**(read(1)/1200)/176,rub:read(2),aperture:read(3),
  angle:-1.11,radius:.16,rate:.43,c:[.38,0,.28,.23],damp:0,wet:.164,cloth:0}
 m.process(l,r,block,s)
 for(let k=0;k<block;k++){melody[2*(n+k)]=l[k];melody[2*(n+k)+1]=r[k]}
}
process.stdout.write(Buffer.from(melody.buffer))

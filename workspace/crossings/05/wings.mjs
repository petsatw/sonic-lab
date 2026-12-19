// Sound individual strokes with the original split bridge of the Swallowtail patch.
import fs from 'node:fs'
let moth
Function('register', fs.readFileSync(new URL('../../../ideation/tension/voices/11.js', import.meta.url),'utf8'))(voice => moth=voice)
const c = moth.scenes.find(v=>v.name==='Swallowtail').c
const sr=48000, n=128, L=new Float32Array(n), R=L.slice()
for (const [hz,major,side] of JSON.parse(fs.readFileSync(0,'utf8'))) {
    const t=major?5/4:6/5
    const school={wings:[1,1.5,2,2*t,3,4,4*t,6], partials:[1,2,3,4,4*t,6,8],
         weights:[.8,.74,.68,.6,.46,.4,.34],body:.52}
    const m=moth.create(sr,177,school)
    const s={pitch:hz/176,c,rate:.5,rub:0,damp:0,cloth:0,wet:1,
             angle:(side?.86:-.77)*Math.PI,radius:side?.2:.85}
    const data=new Float32Array(sr*8*2)
    m.hit(.55,s.angle,s.radius,0,s)
    for(let i=0;i<8*sr;i+=n){
        m.process(L,R,n,s)
        for(let j=0;j<n;j++){
            data[(i+j)*2]=L[j]
            data[(i+j)*2+1]=R[j]
        }
    }
    process.stdout.write(Buffer.from(data.buffer))
}

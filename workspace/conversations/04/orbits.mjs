// Glass Orrery, played at lab rate. Each impulse has time to move around the
// gallery before the two sides of the mirror hear it in opposite directions.
import fs from 'node:fs'
let glass
Function('register',fs.readFileSync(new URL('../../../ideation/bowls/voices/04.js',import.meta.url),'utf8'))(v=>glass=v)
const tonic=44*2**(-727/1200)*7.5,rate=48000,N=rate*10
const [ratio,kind]=process.argv.slice(2).map(Number)
const g=glass.create(rate,817),a=new Float32Array(128),b=a.slice()
const z=new Float32Array(2*N)
for(let n=0;n<N;n+=128){
  const t=n/rate
  const s={c:kind===0?[.74,.28,.50,.55]:kind===1?[.06+.15*Math.sin(.8*t)**2,.12+.108*t,.50,.88]:[.21,.89-.124*t,.02,.83],
           pitch:ratio*tonic/glass.root,angle:kind===2?1.8+t*1.63:.13+kind*2,
           radius:.94,wet:1,rate:.38,rub:kind===2?.46*Math.sin(Math.PI*Math.min(1,t/5.4))**2:0,
           damp:t>7?.12*(t-7):0,cloth:1}
  if(n===0&&kind!==2)g.hit(.74,s.angle,.96,kind===0?0:2,s)
  g.process(a,b,128,s)
  for(let i=0;i<128;i++){z[2*(i+n)]=a[i];z[2*(i+n)+1]=b[i]}
}
process.stdout.write(Buffer.from(z.buffer))

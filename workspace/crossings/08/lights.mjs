// Five live performances from the laboratory, with no recordings or loops.
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const out='../../runs/crossings/08/'
fs.mkdirSync(out,{recursive:true})
const core=JSON.parse(fs.readFileSync('../../../ideation/bowls/Bowls.html','utf8').split('const coreSource=')[1].split(',processorSource=')[0])
const {byId,defaults}=Function(core+';return {byId,defaults}')()
let moth
Function('register',fs.readFileSync('../../../ideation/tension/voices/11.js','utf8'))(v=>moth=v)
const sr=48000, block=128, tau=Math.PI*2, R=44*2**(-727/1200)*7.5
let seed=9143, data
const start=()=>{data=new Float32Array(sr*2*480)}
function save(name){
 if(!data.every(Number.isFinite))throw Error(name)
 fs.writeFileSync(out+name+'.raw',Buffer.from(data.buffer))
 let power=0,peak=0
 for(const x of data){power+=x*x; peak=Math.max(peak,Math.abs(x))}
 console.log(name,Math.sqrt(power/data.length),peak)
 data=null
}
// One player can gently sweep the surface while striking elsewhere.
// Rows in path give local seconds, bearing, radius, bow pressure and speed.
function play(id,at,duration,ratio,scene,path,hits=[],gain=1,score=null){
 const v=id==='11'?moth:byId(id), m=v.create(sr,seed++,score)
 const s={...defaults(v),pitch:ratio*R/v.root,c:v.scenes[scene].c.slice()}
 const l=new Float32Array(block),r=l.slice(),a=Math.round(at*sr),count=Math.round(duration*sr)
 let row=0,h=0
 for(let j=0;j<count;j+=block){
  const t=j/sr
  while(row+1<path.length&&path[row+1][0]<=t)row++
  const p=path[row], q=path[row+1]||p
  const u=q===p?0:(t-p[0])/(q[0]-p[0])
  const get=i=>p[i]+(q[i]-p[i])*(.5-.5*Math.cos(Math.PI*u))
  s.angle=(get(1)-.5)*tau;s.radius=get(2);s.rub=get(3);s.rate=get(4)
  if(p.length>5)for(let k=0;k<4;k++)s.c[k]=get(k+5)
  while(h<hits.length&&hits[h][0]*sr<j+block){
   const [,pos,depth,v,mallet=0]=hits[h++]
   m.hit(v,(pos-.5)*tau,depth,mallet,s)
  }
  m.process(l,r,block,s)
  for(let i=0;i<block&&j+i<count;i++){
   const end=Math.min(1,(count-1-j-i)/(sr*(id==='11'?1.1:3.1)))
   const env=gain*end*end*(3-2*end)
   data[2*(a+j+i)]+=l[i]*env;data[2*(a+j+i)+1]+=r[i]*env
  }
 }
}
const wants=id=>!process.argv[2]||process.argv[2]===id
if(wants('orbit')){
 start()
 // The first orbit travels through the near side to an ice giant. The
 // central passage hands its energy to a second orbit two octaves higher.
 const long=[.67,.39,.93,.9], near=[.12,.07,.13,.33], ice=[.96,.97,.42,.84]
 play('38',0,238,1/7.5,1,[
  [0,.97,.5,.52,.48,...long],[19,.965,.52,.67,.5,...long],
  [61,.77,.71,.52,.39,...near],[88,.87,.64,.62,.62,...long],
  [132,.97,.46,.75,.52,...long],[172,.78,.68,.69,.35,...ice],
  [202,.98,.4,.52,.61,...ice],[218,.94,.56,.27,.4,...long],
  [228,.97,.5,0,.42,...long]])
 play('38',205,98,4/7.5,2,[[0,.76,.34,0,.22],[21,.81,.61,.39,.26],
  [51,.96,.39,.34,.61],[67,.82,.72,.22,.47],[87,.95,.46,0,.39]],[],.58)
 play('38',273,207,1/7.5,1,[
  [0,.93,.26,0,.34],[18,.83,.5,.36,.58],[54,.98,.7,.69,.5],
  [92,.9,.72,.55,.47],[117,.97,.48,.74,.49],
  [151,.97,.5,.62,.5],[171,.97,.5,.51,.5],[194,.97,.5,.61,.5],
  [198,.97,.5,0,.5]])
 save('orbit')
}
if(wants('loom')){
 start()
 const wire=(at,dur,note,power)=>play('05',at,dur,note,1,[
   [0,.36,.41,0,.3],[dur*.15,.55,.71,.64,.48],[dur*.48,.73,.82,.82,.27],
   [dur*.72,.36,.68,.57,.29],[dur*.85,.22,.48,0,.34]],
   [[1.5,.5,.6,.31],[dur*.61,.86,.38,.39]],power)
 wire(8,29,.75,.71); wire(42,34,1,.89)
 wire(81,47,.5,1);wire(122,35,2/3,.95);wire(148,46,.75,.87)
 wire(183,47,1,.83);wire(219,42,2,.76);wire(257,37,1.5,.96)
 wire(286,52,.75,1);wire(334,32,2/3,1);wire(361,36,.75,1.06)
 wire(389,47,1,.94);wire(427,33,.5,.72)
 save('loom')
}
if(wants('pass')){
 start()
 const sweep=(at,dur,note,scene,hits,level)=>play('40',at,dur,note,scene,[
  [0,.16,.25,0,.29],[dur*.27,.22,.71,.64,.35],
  [dur*.52,.73,.88,.79,.28],[dur*.74,.92,.57,.55,.52],
  [dur*.9,.31,.48,0,.4]],hits,level)
 sweep(28,36,.75,0,[[8,.58,.71,.31]],.67)
 sweep(133,53,1,0,[[3,.43,.61,.29],[25,.6,.85,.22]],.56)
 sweep(191,56,.75,1,[[20,.18,.51,.27],[41,.71,.89,.45]],.8)
 sweep(231,51,1,2,[[7,.16,.81,.31],[16,.39,.88,.26],[33,.73,.65,.25]],.72)
 sweep(267,61,1,1,[[18,.87,.91,.29]],.71)
 sweep(341,53,.5,0,[],.61);sweep(388,53,1,1,[[14,.71,.65,.29]],.68)
 save('pass')
}
if(wants('harp')){
 start()
 const rake=(at,dur,note,scene,level,notes)=>play('31',at,dur,note,scene,[
  [0,.04,.74,0,.23],[dur*.12,.19,.7,.21,.37],
  [dur*.27,.49,.29,.45,.41],[dur*.41,.49,.68,.27,.56],
  [dur*.61,.82,.47,.35,.57],[dur*.83,.69,.58,0,.41]],notes,level)
 rake(64,28,1,0,.83,[[1,.17,.65,.47],[7,.5,.77,.52],[15,.65,.45,.51]])
 rake(110,27,.75,2,.69,[[2,.2,.34,.51],[9,.76,.75,.5],[17,.34,.62,.43]])
 rake(169,33,.5,0,.84,[[.4,.16,.75,.47],[3,.3,.91,.41],[11,.66,.81,.43]])
 rake(241,45,2,1,.73,[[4,.36,.61,.35],[17,.58,.85,.39],[21,.65,.84,.48],[34,.91,.74,.43]])
 rake(279,30,1.5,2,.95,[[1,.21,.9,.52],[6,.71,.86,.55],[8,.91,.88,.49],[17,.33,.21,.58]])
 rake(303,43,1,1,1,[[1,.21,.83,.62],[7,.53,.69,.51],[21,.64,.85,.5],[26,.8,.91,.65]])
 rake(335,34,2/3,0,.91,[[1,.25,.91,.47],[13,.68,.76,.39],[22,.45,.65,.49]])
 rake(362,31,.75,2,.87,[[1,.17,.81,.46],[5,.32,.86,.41],[16,.61,.87,.43]])
 rake(390,44,1,1,1.02,[[.8,.13,.89,.47],[7,.33,.87,.55],[17,.7,.78,.61],[23,.94,.83,.53]])
 save('harp')
}
if(wants('silk')){
 seed=9143
 start()
 // An isolated pinprick, two together, a tiny trail, a shower. One
 // pluck lights eight windows in sequence, each with its own pitch.
 const home=[.5,.75,1,1.5,2,2.5,3,4]
 const dark=[.75,1,4/3,1.5,2,8/3,3,4]
 const glow=[.5,.75,1,9/8,1.5,2,9/4,3]
 const east=[2/3,1,4/3,5/3,2,8/3,10/3,4]
 const air=[1,1.5,2,9/4,3,4,9/2,6]
 const plucks=(at,root,chord,level,times)=>{
  const notes=times.map((t,i)=>[t,[.16,.74,.11,.89,.35,.19,.94,.5][i%8],[.81,.23,.95,.44,.57][i%5],
   level*[1,.86,.92,1.04,.85,.81][i%6]])
  play('11',at,times.at(-1)+9,root,2,[[0,.26,.6,0,.5]],notes,1,{
   wings:chord.map(v=>v/root),partials:[1,2,3,4,5,6,7.5],weights:[.84,.79,.69,.55,.41,.37,.3],body:.58})
 }
 plucks(3,.75,glow,.62,[0])
 plucks(16,.5,dark,.53,[0,2.7])
 plucks(33,.75,dark,.54,[0,1.95,5])
 plucks(46,1,home,.48,[0,4.3,5.3])
 plucks(56,.5,glow,.56,[0,.8,2,4.8,7.4])
 plucks(70,.75,home,.59,[0,1,3.64,6.1,9])
 plucks(83,.5,home,.56,[0,.51,1.48,4.1,8.85])
 plucks(96,.75,dark,.56,[0,2.9,3.78,5.14,7.2])
 plucks(109,.75,glow,.51,[0,3.7,6.41,6.9])
 plucks(120,2/3,east,.55,[0,1.1,2.4,2.81,6.37,10.4])
 plucks(136,1,east,.48,[0,2.84,5.17])
 plucks(148,.75,dark,.58,[0,.81,1.51,2.37,4.18,7.58,8.2,9.71])
 plucks(159,.75,glow,.54,[0,1.7,4.1,6.1,6.86,7.3])
 plucks(170,.5,home,.54,[0,2.6,4.3,5,5.56,10.7])
 plucks(185,1,dark,.51,[0,.5,3.2,5.1,6.1,6.6,7.2])
 plucks(198,1,glow,.55,[0,2.4,4,5.74,10])
 plucks(212,1.5,air,.46,[0,1.6,3.5])
 plucks(229,2,air,.39,[0,6.2,9.7])
 plucks(245,1.5,air,.45,[0,1.9,3.1,6.47])
 plucks(260,2,air,.44,[0,.5,2.1,3.9,6.1,7.7])
 plucks(274,1.5,air,.5,[0,.42,.91,3.2,3.75,5.8,9.43,9.94,10.51])
 plucks(287,.75,glow,.56,[0,.37,1.02,2.13,2.48,5.1,7.03,7.3,7.93,10.6])
 plucks(300,1,home,.6,[0,.64,1.71,3.62,4.47,6.7,7.31,7.95,9.84,12.5])
 plucks(316,.5,home,.59,[0,2.1,2.47,3.56,4.8,6.96,8.2,10.04,10.9,12,14])
 plucks(333,2/3,east,.58,[0,1.7,3.6,4.93,5.6,8.1,9,9.6,10.22,14.9])
 plucks(351,1,east,.57,[0,.9,1.73,3.41,4.08,6,7.33,8,10])
 plucks(364,.75,glow,.56,[0,.65,1.2,1.8,3.4,5.1,6.5,8.34,12,12.73,13.4])
 plucks(379,.75,dark,.54,[0,2.8,4.9,5.3,5.9,6.67,7.39,9.6])
 plucks(391,.5,home,.63,[0,.71,1.82,2.34,4.6,6.4,7.22,8.7,10.6,12.95])
 plucks(406,1,home,.53,[0,.41,.8,2.63,4.56,6.9,7.57,8.42,12.69])
 plucks(424,.75,glow,.55,[0,1.3,3,7.21])
 plucks(439,.5,home,.5,[0,2.7,5.05])
 plucks(453,.75,dark,.49,[0,3])
 plucks(465,.5,home,.52,[0])
 save('silk')
}

// Paths use fractional time and pitch relative to the piece's tonic.
export const behaviors={
 flock:['Flock','Scatter into individual voices, then gather back into a line.','Spread'],
 conversation:['Conversation','One player asks. Another reshapes the ending and answers.','Independence'],
 echoes:['Echoes','Let a phrase return in progressively fainter, altered fragments.','Decay'],
 orbit:['Orbit','Circle the line in stereo, leaning above and below it.','Turns'],
 bloom:['Bloom','Open a single line into a slowly unfolding chord.','Reach'],
 erosion:['Erosion','Break a clear phrase into increasingly scattered specks.','Breakup'],
 migration:['Migration','Pass a line gradually from the first player to the last.','Overlap']
}
export const kinds=Object.keys(behaviors)
export const mode=[1,2**(110/1200),1.125,1.2,1.25,4/3,1.5,1.625,1.75,16/9]
const degrees=[-3,-2,-1,0,1,2,3].flatMap(o=>mode.map(x=>x*2**o))
export const snap=r=>degrees.reduce((a,b)=>Math.abs(Math.log2(a/r))<Math.abs(Math.log2(b/r))?a:b)
const bound=x=>Math.max(0,Math.min(1,x))
export const ensemble=g=>g.players??[{source:g.source,weight:1,cents:0}]
export const behavior=g=>g.behavior??'flock'
export function times(g){
 const n=g.ratios.length-1
 return g.times??g.ratios.map((_,i)=>g.kind==='call'?i/n*(1+.14*i/n)/1.14:Math.acos(1-2*i/n)/Math.PI)
}
export function pathAt(g,v){
 const t=times(g)
 if(v<=0)return g.ratios[0]
 if(v>=1)return g.ratios.at(-1)
 let lo=0,idx=t.length-1
 while(idx-lo>1){
  const mid=(idx+lo)>>1
  if(t[mid]<v)lo=mid
  else idx=mid
 }
 const f=(v-t[idx-1])/(t[idx]-t[idx-1])
 return g.ratios[idx-1]*(g.ratios[idx]/g.ratios[idx-1])**f
}
export function sketch(points,guided){
 const line=[]
 for(const [t,p] of points){
  while(line.length&&line.at(-1)[0]>=t)line.pop()
  if(!line.length||t-line.at(-1)[0]>.003)line.push([t,p])
  else if(line.length>1)line[line.length-1]=[t,p]
 }
 if(line.length<2)return
 const start=line[0][0],end=line.at(-1)[0]
 // Keep bends and corners without tying the number of notes to the mouse sample rate.
 const path={times:line.map(([t])=>(t-start)/(end-start)),ratios:line.map(([,r])=>r)}
 const count=Math.min(20,line.length,Math.max(5,Math.ceil((end-start)*25)))
 // Split the segment with greatest pitch error, preserving the time of each peak.
 const selected=[0,line.length-1]
 while(selected.length<count){
  let next,slot,worst=1/120
  for(let j=1;j<selected.length;j++){
   const left=selected[j-1],right=selected[j]
   for(let i=left+1;i<right;i++){
    const u=(line[i][0]-line[left][0])/(line[right][0]-line[left][0])
    const error=Math.abs(Math.log2(line[i][1]/line[left][1])-u*Math.log2(line[right][1]/line[left][1]))
    if(error>worst){worst=error;next=i;slot=j}
   }
  }
  if(next===undefined)break
  selected.splice(slot,0,next)
 }
 return {start,end,times:selected.map(i=>path.times[i]),ratios:selected.map(i=>guided?snap(path.ratios[i]):path.ratios[i])}
}
export function phrase(notes,tonic){
 if(!notes.length)return
 const at=notes[0].at,d=notes.at(-1).at+notes.at(-1).dur-at
 const points=[]
 for(const n of notes){
  const put=(u,c)=>points.push([(n.at+u*n.dur-at)/d,n.hz/tonic*2**(c/1200)])
  put(0,n.curve?.[0]?.[1]??0)
  for(const [u,c] of n.curve??[])if(u>0&&u<.98)put(u,c)
  put(.98,n.curve?.at(-1)?.[1]??0)
 }
 points.at(-1)[0]=1
 return {at,d,times:points.map(p=>p[0]),ratios:points.map(p=>p[1])}
}
export function example(kind,duration){
 const lines={
  flock:[1,1.125,1.5,2,1.625,1.2,mode[1],1],
  conversation:[1,1.2,1.5,4/3,mode[1],1],
  echoes:[1.5,2.25,2,1.5,mode[1],1],
  orbit:[1,1,1.125,1.2,mode[1],1],
  bloom:[.75,.75,1,1,1,1],erosion:[2,1.625,1.5,4/3,1.2,1],
  migration:[.75,1,1.2,1.5,1.2,1.125,mode[1],1]
 }
 const ratios=lines[kind]
 return {behavior:kind,at:duration*.035,d:duration*.86,ratios,times:ratios.map((_,i)=>i/(ratios.length-1)),
  kind:'flight',id:crypto.randomUUID(),seed:1981,source:'first',players:[{source:'first',weight:1},{source:'head',weight:1},{source:'ice',weight:.72}],
  side:-1,power:.036,rate:kind==='conversation'?12:20,size:kind==='erosion'?.48:.34,bend:1,focus:.19,amount:.54}
}
// Each meeting is evaluated from both original paths. Removing or moving either
// member also releases its partner. The compiled state never enters the score.
export function resolve(groups){
 return groups.map(g=>{
  if(g.meeting||!g.link||g.kind!=='flight')return g
  const other=groups.find(p=>p.id===g.link&&p.link===g.id&&p.kind==='flight'&&!p.mute)
  if(!other||g.mute)return g
  const start=Math.max(g.at,other.at),end=Math.min(g.at+g.d,other.at+other.d)
  if(start>=end)return g
  const ratio=(x,t)=>pathAt(x,(t-x.at)/x.d)*2**((x.cents||0)/1200)
  let center=(start+end)/2,best=Infinity
  for(let i=1;i<40;i++){
   const t=start+(end-start)*i/40
   const cost=Math.abs(Math.log2(ratio(g,t)/ratio(other,t)))+.04*Math.abs(i/40-.5)
   if(cost<best){center=t;best=cost}
  }
  return {...g,meeting:{other,center,width:(end-start)*.28}}
 })
}
export function weave(groups,g,partner){
 for(const p of [g,partner])if(p){
  const prior=groups.find(x=>x.id===p.link)
  if(prior?.link===p.id)delete prior.link
  delete p.link
 }
 if(partner){g.link=partner.id;partner.link=g.id}
}
export function tint(p,index){
 if(!p.patch)return ({first:'#f1c584',foot:'#ea997f',head:'#c3a2f2',earth:'#80c5dc',ice:'#a3e3cf'})[p.source]
 return 'hsl('+((+p.patch.id*137.508+index*49)%360)+' 76% 75%)'
}
export function cast(g){
 const players=ensemble(g).map((p,number)=>({...p,number})).filter(p=>!p.mute&&(p.weight??1)>0)
 const total=players.reduce((s,p)=>s+(p.weight??1),0)
 let sum=0
 return players.map(p=>({...p,until:(sum+=(p.weight??1))/total}))
}
export function participant(list,x){
 return list.find(p=>p.until>x)??list.at(-1)
}
// Return performance instructions for a grain, independent of the source model.
export function movement(g,i,u,r,list){
 const k=behavior(g),a=g.amount??.54
 let phase=u,pan,level=1,span=1,offset=0,drift=g.focus??.22,turn
 let pick=(i*.61803398875+.13)%1
 switch(k){
  case 'conversation':{
   const turns=Math.max(2,Math.round(g.d/3.7)),t=u*turns
   turn=Math.min(turns-1,Math.floor(t));const part=t-turn
   phase=bound(part/.86);level=Math.sin(Math.PI*phase)**.7
   pan=turn%2?.55:-.55;span=1.45
   if(turn%2){phase=1-(1-phase)**(1+2*a);offset=phase>.5?110*a:-315*a}
   if(list.length)pick=(turn*.61803398875+.12)%1
   break
  }
  case 'echoes':{
   const t=u*4,repeat=Math.floor(t)
   phase=t-repeat;level=(1-.78*a)**repeat*Math.sin(Math.PI*phase)**.42
   pan=repeat%2?.63:-.63;offset=repeat%2?repeat*7:-repeat*7
   span=1+repeat*.21;break
  }
  case 'orbit':{
   const angle=u*Math.PI*2*(1+Math.round(7*a))
   offset=175*Math.sin(angle);pan=Math.cos(angle)*.86;span=1.48;break
  }
  case 'bloom':{
   const intervals=[1,1.5,2,2.5,3,4]
   const step=Math.floor(r[3]*(1+Math.floor(a*5*Math.sin(Math.PI*u)**.7)))
   offset=1200*Math.log2(intervals[step]);span=1.8;pan=(step%2?-1:1)*step*.15;break
  }
  case 'erosion':
   span=1.45-1.36*u;drift+=a*u;offset=220*a*r[2]*u*u
   level=r[6]<a*u*.7?.04:1;break
  case 'migration':
   pick=bound(u+r[1]*a*.19*Math.sin(Math.PI*u));span=1.6;break
  default:drift*=g.amount===undefined?1:a*2
 }
 return {phase,pick,level,span,offset,drift,pan,turn}
}

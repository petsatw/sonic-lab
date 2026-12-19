// A Copy of a Copy, crossings/07/score.py and reel.mjs. Timing is in source frames.
export const SR=48000, tonic=44*2**(-727/1200)*7.5
const open=[.75,1,1.5,2,2.5,3,4,4.5]
const colors={
 open:['Open',.5,open,.014,Math.max(.017324995,.24891755/14)],
 third:['Third',5/8,[.75,5/4,1.5,5/3,2.5,3,10/3,4.5],.017,.033442263],
 low:['Lowered',4/9,open.map(v=>v*8/9),.011,.021003358],
 dark:['Minor',.5,[.5,.75,1,6/5,1.5,2,2.4,3],.015,.023830043]
}
const lines=[]
function pulse(key,at,pan,vol=colors[key][3]){
 const [name,root,wings,,scale]=colors[key]
 lines.push({at:Math.round(at*SR),name,hz:tonic*root,pan,gain:1.19*vol/scale,seed:451,
  pattern:{duration:11,hits:[[0,.68,-2.5,.93],[.88,.36,1.23,.22],[1.2,.36,-.42,.22]]},
  c:[.7,.98,.94,.94],block:96,id:'11',key,scene:'Swallowtail',
  score:{wings:wings.map(x=>x/root),partials:[1,2,3,4,4.5,6,8],weights:[.81,.73,.52,.63,.45,.28,.22],body:.55}})
}
for(const t of [0,15.2,31.5,41,43.4,49.6,116,120,123,127,130,214,218,296,299,305,408,412,421,442,455,464,468])pulse('open',t,.33*Math.sin(t))
for(const t of [55,66,74,87,94,102,108])pulse('third',t,-.35)
for(let i=0;i<18;i++)pulse('low',134+3*i+.078*i*i,(-1)**i*.4,i%3?.011:.018)
for(const t of [226,249,265,276,286,308,315,323,328,337,343,355,362,371,379,385,390,397])pulse('dark',t,.6*Math.cos(t))
export const scores={'07/1':lines.sort((a,b)=>a.at-b.at)}
export function registerScore(key,notes){scores[key]=notes}
export function mapRange(row,a,b){
 const cues=[]
 let end=a
 for(const clip of row.clips){
  const from=Math.max(clip.at,a),to=Math.min(b,clip.at+clip.len)
  if(to<=from)continue
  const line=scores[clip.p+'/'+clip.i]
  if(!line||from!==end)return null
  const offset=clip.in-clip.at
  const first=line.findLast(q=>q.at<=from+offset)??line[0]
  for(const q of [first,...line.filter(q=>q!==first&&q.at>from+offset&&q.at<to+offset)]){
   const at=Math.max(q.at-offset,from)
   cues.push({...q,at:(q===first?from:at)-a,origin:q.at,source:clip.p,clock:a+offset,trim:clip.gain,
    head:clip.head,tail:clip.tail,span:clip.span,offset:clip.offset+a-clip.at})
  }
  end=to
 }
 if(!cues.length||end!==b||cues.some(q=>q.id!==cues[0].id))return null
 return cues
}
export const cueAt=(cues,frame)=>cues.findLast(q=>q.at<=frame)??cues[0]
export const changes=cues=>cues.filter((q,j)=>!j||q.key!==cues[j-1].key||q.source!==cues[j-1].source)

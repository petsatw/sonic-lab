// Times in seconds. All intervals relative to 176 Hz except the director's glass patch.
export const sr=48000, block=128, length=600, kinds=['salt','choir','glass','bow','ice','pearl']
export const names=['Salt Embers','Harmonic veil','Glass Orrery','Kamancha','Rime Rift','Pearl Tide']
export const colors=['#95bab3','#b6a6de','#83dce2','#eab490','#92baf7','#e6cd8d']
export const versions=[
 ['Stillwater','A high ninth floats above a slowly opening sixth. A low voice leads the way back.'],
 ['Undertow','Minor thirds and a suspended fourth pull the harmony inward. The bow answers from below.'],
 ['First light','Open fifths and high glass. The largest swell comes late, then slips into a bare octave.']
]
export const scenes=[
 [0,'Emergence','A fifth rises out of the bass. Listen for the first color above it.'],
 [96,'Bloom','The upper voices open outward. Bronze moves underneath.'],
 [212,'Suspension','A held note stays behind as the chord moves away.'],
 [286,'Release','The inner voices settle. Give the silence between gestures time.'],
 [404,'Deep water','The second shadow gathers around the low pedal.'],
 [476,'Homecoming','The opening returns with a new voice on top.']
]
export const glass={pitch:1.0406608696044666,c:[.74,.28,.5,.55],wet:1}
export const gains={salt:.32,choir:1.15,glass:.45,bow:.68,ice:.075,pearl:.21}
export const scores=versions.map((_,v)=>{
 const score={glass:[],bow:[],ice:[],pearl:[]}
 const phrase=(kind,start,len,label,events)=>{
   score[kind].push({start,len,label,events:events.sort((a,b)=>a[0]-b[0])})
 }
 // Resolve the two bows by different routes. Breath, bow position and rate
 // evolve independently inside each legato line.
 const lines=[
 [[53,1,9/8,1],[136,1.5,5/4,9/8],[225,4/3,4/3,9/8,1],[300,5/4,1,3/4],[373,9/8,1],[427,6/5,9/8,16/15,1],[489,1,9/8,5/4,1.5],[549,5/4,9/8,1]],
 [[22,.75,1,9/8],[85,6/5,1],[169,1,3/4,2/3],[217,1,16/15,1,8/9],[278,.75,1,5/4],[352,1.5,4/3,5/4],[407,1,6/5,8/9,3/4],[477,.75,1,9/8,1],[535,5/4,1]],
 [[77,1.5,5/4],[152,5/4,1.5,5/3],[238,9/8,4/3,5/4],[324,1.5,9/8,1],[398,5/4,4/3,1.5],[449,4/3,9/8,1],[513,1,5/4,1.5,5/4]]
 ][v]
 for(const [at,...notes] of lines){
   const dur=notes.length*(v===1?7.8:8.6), events=[]
   for(let i=0;i<=Math.ceil(dur*16);i++){
     const t=Math.min(dur,i/16),u=t/dur,idx=u*notes.length,j=Math.min(notes.length-1,Math.floor(idx))
     const w=.5-.5*Math.cos(Math.PI*Math.min(1,Math.max(0,(idx-j-.915)/.085)))
     const pitch=notes[j]*(1-w)+(notes[j+1]||notes[j])*w
     events.push([t,{pitch,rub:.42*Math.sin(Math.PI*u)**1.4*(.92+.08*Math.sin(t*.84)),radius:.165+.14*Math.sin(u*Math.PI)**2,angle:-1.28+.94*Math.sin(t*.29),rate:.31+.12*Math.cos(t*.57)}])
   }
   phrase('bow',at,Math.ceil(dur+10),'Bowed line',events)
 }
 for(const [i,at] of [[12,90,153,257,308,386,473,527,566],[49,127,196,270,319,388,455,522],[6,54,112,188,247,291,357,422,493,559]][v].entries()){
   const ev=[],d=11+((i+2*v)%4)*3
   if((i+v)%3!==1)ev.push([.4,{hit:[.34+.09*(i%3),-.78+i%4,.87,i%2?0:3]}])
   for(let n=0;n<=d*12;n++){
     const u=n/(d*12)
     ev.push([2+n/12,{angle:Math.sin(5*u+i)*2.52,rub:(v===2?.53:.37)*Math.sin(Math.PI*u)**2,rate:.33+.16*u,radius:.83+.16*Math.cos(u*4)}])
   }
   phrase('glass',at,d+18,'Glass orbit',ev)
 }
 for(const [i,at] of [[34,120,201,269,347,459,515],[61,143,242,318,393,466,547],[35,103,173,262,334,412,480,542]][v].entries()){
   const s=i%2?1:-1,ev=[[.35,{hit:[-.35,.04,0,.42]}],[2.25,{drop:[-.45,.24,.12]}],[6.6,{tilt:[s*.43,.22]}],[11,{tilt:[-.6*s,.2]}],[17,{tilt:[0,0]}]]
   if(v!==0||i%2)ev.push([4.2,{drop:[.33,-.38,.21]}],[7.8,{drop:[-.12,-.44,.085]}],[14,{hit:[.45,.38,v===2?1:0,.38]}])
   if(i===2||i===5)ev.push([8.7,{pour:[6,.12,.12,-.32]}],[10.1,{pour:[0,.2,0,0]}])
   // Keep a recognizable return while rotating the downhill side and
   // stretching the rests between the hand and the moving pearls.
   const turn=i*1.27+v*.72, stretch=[1,.73,1.12,.87,1.17,.94,1.06][i]
   for(const event of ev){
     event[0]*=stretch
     const cmd=event[1],point=cmd.tilt||cmd.hit||cmd.drop
     if(point){
       const [x,y]=point
       point[0]=x*Math.cos(turn)-y*Math.sin(turn)
       point[1]=y*Math.cos(turn)+x*Math.sin(turn)
     }
     if(i===3&&cmd.hit)cmd.hit[3]*=.42
     if(v===1&&cmd.tilt){point[0]*=.62;point[1]*=.62}
   }
   phrase('pearl',at,32,'Bronze & pearls',ev)
 }
 for(const [i,at] of [[78,222,262,416,447,538],[5,102,213,251,361,430,483],[145,227,377,430,463]][v].entries()){
   const x=i%2?.28:.78, load=(at>210&&at<280)||(at>400&&at<470)
   const ev=[[.7,{touch:[x,.13,true]}],[.79,{touch:[x,.13,false]}]]
   if(load){
     for(let k=0;k<=100;k++)ev.push([3+k*.12,{touch:[x+.12*Math.sin(k*.06),.17+.53*Math.sin(Math.PI*k/100),true]}])
     ev.push([15.2,{touch:[x,.1,false]}])
     if(i%2===0)ev.push([11.2,{calve:x}])
   }
   phrase('ice',at,load?30:15,load?'Pressure ridge':'Hairline',ev)
 }
 return score
})

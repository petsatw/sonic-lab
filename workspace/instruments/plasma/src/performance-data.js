// The editor emits ordinary studio performance/1 scores. Only the fixed voice is editable here.
const lanes={
 pressure:['Pressure',0,1,1,'Energy entering the instrument. At zero, reflections continue to decay.'],
 body:['Body',0,150,106,'Strength of the low oscillator banks.'],
 motion:['Motion',0,150,67,'Depth of the slow energy cycle.'],
 surface:['Surface',0,150,82,'Strength of the upper harmonics.'],
 space:['Space',0,150,126,'Width, movement and return level.'],
 cluster:['Swarm',0,100,50,'Blend the closely spaced Swarm tones into the low field.'],
 collapse:['Dying Sun motion',0,100,50,'Borrow the rise and fall of the Dying Sun gesture.'],
 cinders:['Dying Sun surface',0,100,37,'Move from the paired high tones of Salt Flats toward the sparks of Dying Sun.'],
 tunnel:['Underground',0,100,50,'Blend the shorter, darker Underground reflections into the room.'],
 odd:['Odd harmonics',0,100,23,'Strength of the third harmonic in the Salt Flats body.'],
 bend:['Pitch bend',-1200,1200,0,'Pitch offset in cents. A rise of 1,200 cents doubles the frequency.']
};
function performanceScore(g){
 function verify(ok){if(!ok)throw Error('Invalid performance settings')}
 function range(x,a,b){verify(Number.isFinite(x)&&x>=a&&x<=b);return x}
 const duration_s=String(range(g.duration,5,180)),frequency_hz=range(g.root??22,12,96);
 verify(Number.isInteger(g.duration));
 const plasma={speed:range(g.plasma.speed??2,1,12)};
 const voice={id:'field',instrument:'plasma@1',frequency_hz,peak_linear:1,start_s:'0',duration_s,plasma};
 const curves={...g.plasma};delete curves.speed;
 if(g.bend)curves.bend=g.bend;
 for(const [key,points] of Object.entries(curves)){
   verify(Object.hasOwn(lanes,key)&&Array.isArray(points)&&points.length>=2&&points.length<=256);
   const [,lo,hi]=lanes[key];
   let previous=-1;
   const validated=points.map(pair=>{
     verify(Array.isArray(pair)&&pair.length===2);
     const [t,x]=pair;
     verify(range(t,0,1)>previous);previous=t;range(x,lo,hi);
     if(key==='bend')range(frequency_hz*2**(x/1200),12,96);
     return [t,x];
   });
   verify(validated[0][0]===0&&previous===1);
   if(key==='bend')voice.bend=validated;else plasma[key]=validated;
 }
 verify(typeof g.name==='string'&&g.name.trim()&&g.name.length<=64);
 verify(typeof g.note==='string'&&g.note.length<=1000);
 return {schema:'performance/1',id:'salt-embers-3',layout:['L','R'],duration_s,events:[voice],
   experiment:{title:g.name,note:g.note}};
}
function fromScore(s){
 const e=s.events[0];
 return {name:s.experiment.title,note:s.experiment.note,duration:Number(s.duration_s),root:e.frequency_hz,plasma:e.plasma,bend:e.bend};
}
if(typeof module!=='undefined')module.exports={performanceScore,fromScore};

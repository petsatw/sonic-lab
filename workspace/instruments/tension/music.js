// Keep archived voices addressable for saved mixes, performances and re-renders.
// The visible registry always contains ten instruments from each family.
const editions=new Map(),currentById=byId;
function archiveVoice(v){
  v.id='v1-'+v.id;
  editions.set(v.id,v);
}
byId=id=>editions.get(id)||currentById(id);
const slot=v=>v.id.replace(/^v1-/,'');
const firstEdition=v=>byId('v1-'+slot(v));
function storedVoice(p){
  const v=byId(p.id);
  return v.pluck&&p.edition!==2?firstEdition(v):v;
}
function readScore(data){
  if(!['sonic/1','sonic/2','vessels/1'].includes(data.format)||!data.score.tracks.length)throw Error('Unknown score');
  const tracks=data.score.tracks.map(tr=>{
    const v=byId(tr.id);
    if(!v||data.format==='vessels/1'&&v.pluck||data.format!=='sonic/2'&&v.actions)throw Error('Unknown instrument');
    return data.format==='sonic/1'&&v.pluck?{...tr,id:firstEdition(v).id}:tr;
  });
  return verifyPerformance({...data.score,tracks});
}
// Render the exact same hands with a fresh voice for each side of the comparison.
function audition(v,s,force,wet){
  const tr=initial(v.id),a=s.angle,r=s.radius;
  Object.assign(tr.events[0][1],{angle:a,radius:r,rate:s.rate,pitch:s.pitch,wet,c:s.c.slice()});
  tr.events.push([.08,{hit:[force,a,r,0]}],[1.58,{damp:1}],[1.82,{damp:0}],
    [1.92,{rub:force}],[4.42,{rub:0}],[5.29,{damp:1}],[5.49,{damp:0}],
    [5.6,{hit:[force,a,r,1]}]);
  return {duration:7.2,tracks:[tr]};
}
// Begin on the bare resonator. Hold each setting before moving to the next.
function tensionStudy(v){
  const score=audition(v,{...defaults(v),angle:-.82,radius:.64},.72,0);
  const put=(t,p)=>score.tracks[0].events.push([t,p]);
  put(6.88,{damp:1});put(7.16,{damp:0});
  for(let i=0;i<3;i++){
    const t=7.28+6*i,c=v.scenes[i].c;
    put(t,{c,wet:1});
    const id=v.id,edge=['11','13','15','16'].includes(id);
    const slap=id==='18'?i===0:id==='14'?i===2:i===1;
    const a=edge?-2.6:[1.65,-1.7,.2][i];
    put(t+.16,{hit:[.7,a,.64,slap?1:0]});
    // Leave space for the response to the attack. Enter the bow from a
    // different side on the second stroke. Let the chamber settle at release.
    for(let j=0;j<=100;j++){
      const u=j/100,w=Math.sin(Math.PI*u);
      const p={angle:(i===1?-1:1)*(-1.83+3.2*u),
        radius:.43+.39*w,rate:.26+.53*u,rub:.27+.49*w};
      function sweep(k,x){p.c=c.slice();p.c[k]=x}
      switch(id){
        case '11': if(i===1)sweep(0,.05+.95*u);break;
        case '12': p.angle=2.1*u;p.radius=.65-.6*u;p.rate=.23+.74*u;break;
        case '13': p.angle=-2.7+2.85*Math.min(1,1.6*u);p.radius=.51+.37*w*Math.sin(4*Math.PI*u);break;
        case '14': if(i===2)sweep(2,.86-.77*w);break;
        case '15': if(i===1)sweep(0,.03+.93*u);break;
        case '16': if(i===1)sweep(3,.35+.54*u);break;
        case '17': p.angle=-2.31+4.47*u;p.radius=.28+.56*w;p.rate=.37+.19*i;break;
        case '18': if(i===2)sweep(1,.15+.85*u);break;
        case '19': if(i===2)sweep(1,.07+.89*u);break;
        case '20': p.radius=.04+.92*u;p.angle=-1.41+3.7*u;p.rub=.31+.38*w+.08*Math.sin(4*Math.PI*u);break;
      }
      put(t+1.25+3.8*u,p);
    }
    put(t+5.1,{rub:0});
  }
  score.duration=28;
  return score;
}
// A little room for a fourth player. The original Glass Orrery mix sits 69 cents above its own root.
function confluence(){
  const pane=initial('04'),line=initial('11'),pulse=initial('12');
  Object.assign(pane.events[0][1],{pitch:1.0406608696044666,c:[.74,.28,.5,.55],wet:1});
  for(const [t,a,v] of [[.35,-.7,.57],[7.87,1.9,.45],[14.3,-1.4,.41],[23.9,.18,.52],[31.57,1.4,.45]]){
    pane.events.push([t,{hit:[v,a,.92,0]}]);
    if(t<1)continue;
    for(let i=0;i<=135;i++){
      const u=i/135;
      pane.events.push([t+.22+4.5*u,{c:[.18+.29*Math.sin(Math.PI*u),(.66+.55*u)%1,.5,.89]}]);
    }
  }
  for(const [t,d,x] of [[2.1,8,.8],[13,7,-1.6],[22,12,1.45]]){
    for(let j=0;j<d*24;j++){
      const u=j/(d*24),w=Math.sin(Math.PI*u);
      line.events.push([t+d*u,{rub:.51*w,rate:.38+.23*u,angle:x*Math.cos(2*Math.PI*u),radius:.68+.23*w,wet:.4+.46*w}]);
    }
    line.events.push([t+d,{rub:0}]);
  }
  for(const [t,v,m] of [[5,.43,0],[6.75,.27,1],[10.8,.38,0],[11.54,.26,0],[17.1,.28,1],[18.77,.42,0],[26,.38,1],[28,.28,0],[29.5,.39,0],[32.2,.26,1]]){
    pulse.events.push([t,{hit:[v,1.8*Math.cos(t),.6,m]}]);
  }
  return {duration:38,tracks:[pane,line,pulse]};
}
function verifyPerformance(score){
  checkScore(score);
  for(const tr of score.tracks)if(byId(tr.id).pluck||byId(tr.id).actions){
    for(const [,p] of tr.events){
      if(byId(tr.id).pluck&&p.pitch!==undefined&&p.pitch!==1||p.hit&&(p.hit[3]>1||Math.abs(p.hit[1])>Math.PI)||p.angle!==undefined&&Math.abs(p.angle)>Math.PI)throw Error('Invalid articulation');
    }
  }
  return score;
}

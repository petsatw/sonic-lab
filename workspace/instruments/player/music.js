// Each point describes relative time, horizontal position, depth, pressure and speed.
function fieldPath(v,u){
  const path=v.path||[[0,.16,.21,.22,.14],[.29,.38,.63,.63,.29],[.68,.87,.8,.86,.74],[1,.54,.35,.32,.22]];
  let j=1;
  while(j<path.length-1&&u>path[j][0])j++;
  const a=path[j-1],b=path[j],t=clamp((u-a[0])/(b[0]-a[0]));
  const at=i=>clamp(a[i]+t*(b[i]-a[i]));
  return {angle:(at(1)*2-1)*Math.PI,radius:at(2),rub:at(3),rate:at(4)};
}
function fieldStudy(v){
  const score=audition(v,{...defaults(v),angle:-.26*Math.PI,radius:.64},.7,0);
  const events=score.tracks[0].events;
  events.push([6.95,{damp:1}],[7.2,{damp:0}]);
  for(let i=0;i<3;i++){
    const t=7.28+10*i;
    events.push([t,{wet:1,c:v.scenes[i].c}],[t+.18,{hit:[.72,[-1.9,1.7,.3][i],.31+i*.25,i%2]}]);
    for(let j=0;j<=200;j++){
      const u=j/200,p=fieldPath(v,i===1?1-u:u);
      if(i===0){p.rate*=.65;p.rub*=.82}
      if(i===2)p.radius=1-p.radius;
      events.push([t+1.12+7.45*u,p]);
    }
    events.push([t+8.65,{rub:0}]);
  }
  score.duration=41;
  return score;
}
// Slow counterpoint with one part left open for the player.
function driftScore(){
  const duration=98,tracks=[];
  function line(id,start,length,scene,strength,reverse){
    const v=byId(id),tr=initial(id),events=tr.events;
    Object.assign(events[0][1],{wet:.82,c:v.scenes[scene].c.slice()});
    for(let j=0;j<=length*12;j++){
      const u=j/(length*12),p=fieldPath(v,reverse?1-u:u);
      p.rub*=strength*Math.min(1,u*7,(1-u)*6);
      p.c=v.scenes[scene].c.map((x,k)=>x+(v.scenes[(scene+1)%3].c[k]-x)*Math.sin(u*Math.PI)**2);
      events.push([start+j/12,p]);
    }
    events.push([start+length,{rub:0}]);tracks.push(tr);
  }
  line('38',0,88,0,.82,false);
  line('22',13,61,1,.64,true);
  const beads=initial('21');
  Object.assign(beads.events[0][1],{wet:.88,c:byId('21').scenes[0].c.slice()});
  for(const [t,x,f,m] of [[5,-1,.44,0],[12,1.9,.28,0],[28,1.4,.39,1],[46,-2,.53,0],[47,-1.6,.26,0],[65,1,.42,1],[79,-.3,.41,0],[89,1.8,.31,0]])
    beads.events.push([t,{hit:[f,x,.52+.14*x,m]}]);
  tracks.push(beads);
  return {duration,tracks};
}

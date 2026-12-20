// Still Water. Three independent parts leave a fourth place for the player.
function trio(){
  function part(id,hz,wet,c){
    const track=initial(id);
    Object.assign(track.events[0][1],{pitch:hz/byId(id).root,wet,c});
    return track;
  }
  const bed=part('05',98,.71,[.48,.56,.36,.63]);
  const glass=part('04',196,.86,[.12,.24,.5,.86]);
  const wax=part('06',147,.78,[.57,.25,.62,.7]);
  const hit=(track,t,v,a,r,m)=>track.events.push([t,{hit:[v,a,r,m]}]);
  const arc=(track,t,len,patch)=>{
    const n=Math.ceil(len*24);
    for(let i=0;i<=n;i++)track.events.push([t+len*i/n,patch(i/n)]);
  };
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  hit(bed,.16,.54,-.82,.93,0);
  for(const [t,d,a] of [[1,10,.4],[15,8,1.7],[26,12,2.4]]){
    arc(bed,t,d,u=>({rub:.49*Math.sin(Math.PI*u),rate:.22+.17*u,
      angle:wrap(a+u*8),radius:.992-.17*Math.sin(Math.PI*u),
      c:[.48+.04*Math.sin(Math.PI*u),.56,.36+.34*u,.63]}));
    bed.events.push([t+d+.01,{rub:0}]);
  }
  for(const [t,a,v] of [[4,.1,.49],[7.2,2.4,.35],[11.84,-.7,.44],[18.2,1.43,.51],[24.25,-2.4,.39],[29.1,-1.2,.5],[34,.29,.41]]){
    hit(glass,t,v,a,.89,2);
    arc(glass,t+.37,3,u=>({c:[.12+.27*Math.sin(Math.PI*u),(t/14+.54*u)%1,.5,.86]}));
  }
  for(const [t,a,m] of [[9.8,1,1],[12.5,.1,2],[13.4,2.7,0],[21,1.7,1],[26.4,.15,0],[31,1,2]])hit(wax,t,.48,a,.84,m);
  arc(wax,14,5,u=>({c:[.57,.25+.5*u,.62,.7]}));
  arc(wax,30,8,u=>({c:[.57+.12*u,.75-.48*u,.62-.53*u,.7]}));
  for(const track of [bed,glass,wax])track.events.sort((a,b)=>a[0]-b[0]);
  return {duration:42,tracks:[bed,glass,wax]};
}

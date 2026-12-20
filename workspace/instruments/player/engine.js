'use strict';
const voices = [];
function register(v){ voices.push(v) }
function byId(id){ return voices.find(v=>v.id===id) }
const clamp = (n,a=0,b=1)=>Math.max(a,Math.min(b,n));
function defaults(v){
  return {c:v.controls.map(k=>k.value),pitch:1,wet:1,rub:0,rate:.52,angle:-.8,radius:1,damp:0,cloth:0};
}
const seed = 177;
function initial(id){
  return {id,events:[[0,defaults(byId(id))]]};
}
function example(v){
  const track=initial(v.id), put=(at,patch)=>track.events.push([at,patch]);
  put(.08,{hit:[.67,-.72,.91,0]});
  put(1.48,{hit:[.79,1.62,.72,2]});
  put(2.67,{damp:.83,cloth:1});
  put(3.08,{damp:0});
  for(let i=0;i<=270;i++){
    const u=i/270, k=u*2, j=Math.min(1,Math.floor(k));
    put(3.15+9*u,{c:v.scenes[j].c.map((a,l)=>a+(k-j)*(v.scenes[j+1].c[l]-a)),
      angle:Math.atan2(Math.sin(17*u),Math.cos(17*u)), radius:.83+.16*Math.cos(6.283*u),
      rate:.24+.59*u,rub:.25+.52*Math.sin(Math.PI*u)});
  }
  put(12.2,{rub:0}); put(13.02,{hit:[.64,.36,.98,3]});
  put(15.35,{cloth:0,damp:1}); put(15.9,{damp:0});
  if(v.id==='06'){
    put(13.48,{hit:[.54,2.7,.84,2]});
    for(let i=0;i<=180;i++)put(14+i/30,{c:[.44,.88-.81*i/180,.72,.59]});
    track.events.sort((a,b)=>a[0]-b[0]);
    return {duration:24,tracks:[track]};
  }
  if(v.id==='10'){
    for(const [i,j] of [0,4,2,7].entries())put(12.32+i*.46,{hit:[.55,j*Math.PI/4-.5-(j>4?Math.PI*2:0),.9,1]});
    track.events.sort((a,b)=>a[0]-b[0]);
  }
  return {duration:17,tracks:[track]};
}
function checkScore(score){
  function ok(x){ if(!x)throw Error('Invalid performance') }
  const num=(x,min=0,max=1)=>Number.isFinite(x)&&x>=min&&x<=max;
  ok(num(score.duration,.25,300)&&Array.isArray(score.tracks)&&score.tracks.length<=4);
  for(const tr of score.tracks){
    ok(byId(tr.id)&&Array.isArray(tr.events)&&tr.events.length&&tr.events.length<=40000);
    let prev=0;
    for(const [time,p] of tr.events){
      ok(num(time,prev,score.duration));prev=time;
      for(const [key,x] of Object.entries(p)){
        if(key==='hit')ok(Array.isArray(x)&&x.length===4&&num(x[0])&&num(x[1],-4,4)&&num(x[2])&&Number.isInteger(x[3])&&num(x[3],0,3));
        else if(key==='c')ok(Array.isArray(x)&&x.length===4&&x.every(n=>num(n)));
        else if(key==='pitch')ok(num(x,.5,2));
        else if(key==='angle')ok(num(x,-4,4));
        else ok(['rub','rate','radius','damp','cloth','wet'].includes(key)&&num(x));
      }
    }
  }
  return score;
}
class Player{
  constructor(id,sr){
    const v=byId(id);
    this.voice=v.create(sr,seed); this.s=defaults(v);this.id=id;
    this.l=new Float32Array(128);this.r=new Float32Array(128);
    this.sr=sr;this.index=0;this.gain=1;
  }
  apply(p){
    const s=this.s;
    for(const k in p) if(k!=='hit') s[k]=p[k];
    if(p.hit)this.voice.hit(...p.hit,s);
  }
  mix(L,R,offset,n,frame){
    let used=0;
    const list=this.events;
    while(used<n){
      let size=n-used;
      if(list){
        while(this.index<list.length&&Math.round(list[this.index][0]*this.sr)<=frame+used)
          this.apply(list[this.index++][1]);
        if(this.index<list.length)size=Math.min(size,Math.round(list[this.index][0]*this.sr)-frame-used);
      }
      this.voice.process(this.l,this.r,size,this.s);
      for(let j=0;j<size;j++){
        L[offset+used+j]+=this.l[j]*this.gain;
        R[offset+used+j]+=this.r[j]*this.gain;
      }
      used+=size;
    }
  }
}
function protect(x){
  if(!Number.isFinite(x))return 0;
  return Math.abs(x)<.72?x:Math.sign(x)*(.72+.26*Math.tanh((Math.abs(x)-.72)/.26));
}
class Rack{
  constructor(sr){
    this.sr=sr; this.band=[];this.frame=0;this.playing=false;this.loop=false;
    this.fading=[];this.track=null;
  }
  fade(list){
    for(const p of list)if(p){p.left=Math.round(.025*this.sr);this.fading.push(p)}
  }
  select(id,s){
    this.fade([this.live]); this.live=new Player(id,this.sr);this.live.apply(s);
  }
  load(score,loop){
    this.stop();this.loop=loop;this.playing=true;
    this.length=Math.round(score.duration*this.sr);
    this.band=score.tracks.map(tr=>{
      const p=new Player(tr.id,this.sr);p.events=tr.events;return p;
    });
  }
  stop(){ this.fade(this.band);this.band=[];this.playing=false;this.frame=0 }
  process(L,R){
    L.fill(0);R.fill(0);
    const n=L.length;
    if(this.live)this.live.mix(L,R,0,n,0);
    for(let i=this.fading.length-1;i>=0;i--){
      const p=this.fading[i];
      p.events=null;p.gain=Math.min(1,p.left/(.025*this.sr));
      p.mix(L,R,0,n,0);p.left-=n;
      if(p.left<=0)this.fading.splice(i,1);
    }
    let pos=0;
    while(pos<n&&this.band.length){
      const size=this.playing?Math.min(n-pos,this.length-this.frame):n-pos;
      for(const p of this.band)p.mix(L,R,pos,size,this.frame);
      this.frame+=size;pos+=size;
      if(this.playing&&this.frame>=this.length){
        for(const p of this.band){
          p.s.rub=0;p.s.damp=0;
          if(this.loop)p.index=0;
        }
        if(this.loop)this.frame=0; else this.playing=false;
      }
      if(!this.playing&&this.frame>=this.length+8*this.sr)this.stop();
    }
    for(let i=0;i<n;i++){L[i]=protect(L[i]);R[i]=protect(R[i])}
  }
}

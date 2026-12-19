// plasma@1. Fixed Salt Embers 3 signal path from field study 02, seed 177.
// Data and phase draws are frozen here so later edits in the workshop cannot change a take.
'use strict';
const reference={"id": 17, "source": [18, 20, 20, 19], "amount": [50, 50, 37, 50], "depth": [106, 67, 82, 126], "odd": 23, "speed": 2};
const bodies={
 17:[[1,2,3,4,5,6,8],[.89,.76,-.06,.085,0,0,0]],
 18:[[1,2,2.061,3.965,4,4.1,6.12],[.39,.31,.19,.13,.18,.125,.074]]
};
const skins={
 17:[[12,12.024,24,24.002],.93,.06,.4],
 20:[[8,12,16,24,32,48,64,72,80,88,96,112],1.15,1.41,1.47]
};
const rooms={17:[1.65,.04,30,1.49,.13,.28,.08],19:[.93,.29,8,.88,.48,.71,.04]};
const TAU=2*Math.PI, RATE=48000, GAIN=.2602396310145541, AIR=.8673649165883389;
const {sin,cos,pow,exp,abs,min,max,PI}=Math;
const rand177=[3.0536151736638,1.9696881051097,3.7250152593855,3.3856918640251,5.1573782308219,1.0566432331888,4.955365121351,5.7009849320709,.9507664396939,4.0121898686019,.1284800646133,2.7754695229253,.6673810095703,2.0841035166013,6.193300834596,2.8940458423404,1.8334464850927,3.3374870787621,4.3165350815128,.5395371346873,4.4220870325179,4.8585335225222,2.2498661934154,4.680115638543,3.3921659677271,4.0955055167206,3.1196319472557,4.5827832977195,3.0005573739288,.7115951554793,1.9925785101034,4.3823707830002,6.1002038635026,2.7971484985001,4.2461877814481,3.8923710932217,.6361964048474,4.8297406699628,.7691229875088,.3314812575226,2.5447293140445,.0631398351326,4.1765631267091,3.4527517956405,6.0211803580623];
const bodyPhase=[0,1,3,4,6,7,9];
const mix=(a,b,k)=>a+(b-a)*k, unit=x=>min(1,max(0,x)), frac=x=>x-Math.floor(x);
const wave=x=>.5+.5*cos(x);
function strike(x,d=6){let u=frac(x);return (1-exp(-u*170))*exp(-u*d)}
function gesture(id,t,m){
  const q=t*TAU/17;
  if(id===17){m.set([.47,.025*q,0,1,1,0]);return}
  const energy=pow(sin(PI*frac(t/30)),3);
  m.set([energy,q+3*energy,0,.14+.89*energy,.16+1.14*energy,4*energy-2]);
}
const table=new Float64Array(65537);
for(let i=0;i<=65536;i++)table[i]=sin(i*TAU/65536);
// Interpolate a complex stereo amplitude at audio rate. The pitch carrier never runs at control rate.
function partial(L,R,off,N,cycles,hz,rate,n,last,k,x,y,u,v){
  const a=last[k], b=last[k+1], c=last[k+2], d=last[k+3];
  last[k]=x;last[k+1]=y;last[k+2]=u;last[k+3]=v;
  if(!(a||b||c||d||x||y||u||v))return;
  let j=frac(cycles*n)*65536, dj=65536*hz*n/rate;
  const da=(x-a)/N,db=(y-b)/N,dc=(u-c)/N,dd=(v-d)/N;
  for(let i=0;i<N;i++){
    const h=j|0,g=(h+16384)&65535,z=j-h;
    const s=table[h]+z*(table[h+1]-table[h]),co=table[g]+z*(table[g+1]-table[g]);
    L[off+i]+=(a+da*i)*s+(b+db*i)*co; R[off+i]+=(c+dc*i)*s+(d+dd*i)*co;
    j+=dj;if(j>=65536)j-=65536;
  }
}
function bank(L,R,off,N,time,e,slot,id,amp,skin){
  const p=e.patch, t=e.t, m=e.m, energy=m[0], travel=m[1], odd=p.odd*.01;
  const last=e.coeff[slot], phase=e.phase, b=e.b, a=e.a, wall=time+N/e.rate+15;
  const [ns,levels,driftAmount,spread]=skin?skins[id]:bodies[id];
  const power=energy**1.4;
  for(let i=0;i<ns.length;i++){
    const n=abs(ns[i]), k=i*4, factor=(skin?ns[i]:levels[i])<0?odd:1;
    let mag,angle,beat,det,side,sub;
    if(!skin){
      const ix=bodyPhase[i], phi=rand177[ix];
      const level=abs(levels[i])+.18*abs(levels[i])*energy;
      mag=amp*factor*level*m[3];angle=n*phase+phi;
      det=[1,3,5,6].includes(i)?amp*factor*(.09+.20*energy)*abs(levels[i])*m[3]:0;
      beat=angle+TAU*wall*(.03+.011*n)+.4*sin(b)+rand177[ix+1];side=0;sub=.35;
    }else{
      const phi=rand177[(11+i*2)%45],psi=rand177[(12+i*2)%45];
      const x=Math.log2(n/8), flow=travel-5*x, ripple=wave(flow+.55*sin(2.1*a-3*x));
      const drift=.28*sin(b+psi)+power*(2.45*sin(flow)+.48*sin(5*a+psi));
      const w=.071/(1+.155*i);
      const env=id===17?.72:(.38+.72*energy)*(.43+.94*ripple)*(.28+1.8*wave(t*TAU/30-PI-.19*i));
      const extra=id===17?0:4*strike(t*.8+phi,5);
      mag=amp*AIR*factor*levels*w*env*m[4]*2**(m[5]*(x-1)*.19);
      angle=n*phase+phi+extra+driftAmount*drift;
      beat=angle+TAU*wall*(.085+.036*x)+psi+.36*sin(b)-1.7*driftAmount*drift;
      det=mag*(.14+.35*power);side=(.19+.105*x)*spread;sub=-1.5*side;
    }
    partial(L,R,off,N,e.cycles,e.hz,e.rate,n,last,k,
      mag*cos(angle-side)+det*cos(beat-sub),mag*sin(angle-side)+det*sin(beat-sub),
      mag*cos(angle+side)+det*cos(beat+sub),mag*sin(angle+side)+det*sin(beat+sub));
  }
}
const limit=x=>abs(x)<.76?x:Math.sign(x)*(.76+.17*Math.tanh((abs(x)-.76)/.17));
function at(points,x){
 let a=0,b=points.length-1;
 while(b-a>1){let m=(a+b)>>1;if(points[m][0]<=x)a=m;else b=m}
 return mix(points[a][1],points[b][1],(x-points[a][0])/(points[b][0]-points[a][0]));
}
class Field {
 constructor(event){
  this.rate=RATE;this.frame=0;this.frames=event.frames;
  this.patch=JSON.parse(JSON.stringify(reference));
  const controls=event.plasma||{};
  this.patch.speed=controls.speed??reference.speed;
  this.base=event.frequency_hz;
  this.bend=event.bend||[[0,0],[1,0]];
  this.cycles=0;
  this.lanes=[];
  for(const [key,points] of Object.entries(controls)){
   if(key==='speed')continue;
   const index=['body','motion','surface','space','cluster','collapse','cinders','tunnel'].indexOf(key);
   if(index>=0)this.lanes.push([index<4?this.patch.depth:this.patch.amount,index%4,points]);
   else if(key==='pressure')this.lanes.push([this,'pressure',points]);
   else if(key==='odd')this.lanes.push([this.patch,'odd',points]);
   else throw Error('Unknown control '+key);
  }
  this.pressure=1;
  this.coeff=Array.from({length:4},()=>new Float64Array(128));
  this.m=new Float64Array(6);this.other=new Float64Array(6);
  this.delay=new Float32Array(Math.ceil(this.rate*2)*2);
  this.wet=[0,0,0,0];this.cursor=0;
 }
 render(L,R){
  L.fill(0);R.fill(0);
  const p=this.patch, sr=this.rate, z=p.source,h=p.amount,d=p.depth;
  for(let off=0;off<L.length;off+=128){
    const N=min(128,L.length-off),time=this.frame/sr, next=(this.frame+N)/sr;
    const pos=(this.frame+N)/this.frames;
    for(const [obj,key,curve] of this.lanes)obj[key]=at(curve,pos);
    const steady=this.bend[0][1]===0&&this.bend.length===2&&this.bend[1][1]===0;
    this.hz=steady?this.base:this.base*2**(at(this.bend,(this.frame+N*.5)/this.frames)/1200);
    if(steady)this.cycles=time*this.base;
    const t=this.t=15+(next-15)*p.speed/6;
    const a=this.a=(t-15)*TAU*6/37,b=this.b=(t-15)*TAU*6/113,c=(t-15)*TAU*6/347;
    // Integrate the cents excursion to second order, anchored at the reference midpoint.
    const q=22*Math.LN2/1200 * 6/p.speed;
    const u=t-15, wa=TAU*6/37,wb=TAU*6/113,wc=TAU*6/347;
    const diag=(x,f)=>.5*(u-sin(2*x)/(2*f));
    const cross=(x,y,f,g)=>sin(x-y)/(f-g)-sin(x+y)/(f+g);
    const integral=.04*diag(a,wa)+.3025*diag(b,wb)+2.89*diag(c,wc)
      +.11*cross(a,b,wa,wb)+.34*cross(a,c,wa,wc)+.935*cross(b,c,wb,wc);
    this.phase=Field.center+(this.base/22)*q*(1.7*(1-cos(c))*347+.55*(1-cos(b))*113+.2*(1-cos(a))*37)/6+(this.base/22)*q*PI*Math.LN2/1200*integral;
    gesture(p.id,t,this.m);gesture(z[1],t,this.other);
    for(let i=0;i<6;i++){
      const base=i===0?.54:i===3||i===4?1:0;
      this.m[i]=mix(base,mix(this.m[i],this.other[i],h[1]*.01),d[1]*.01);
    }
    this.m[0]=unit(this.m[0]);this.m[3]=max(0,this.m[3]);this.m[4]=max(0,this.m[4]);
    for(const group of [0,2]){
      const share=h[group]*.01, level=d[group]*.01*this.pressure;
      bank(L,R,off,N,time,this,group,p.id,level*(1-share),group===2);
      bank(L,R,off,N,time,this,group+1,z[group],level*share,group===2);
    }
    this.space(L,R,off,N,time);
    this.cycles+=N*this.hz/sr;
    this.frame+=N;
  }
 }
 space(L,R,off,N,time){
  const p=this.patch, A=rooms[p.id], B=rooms[p.source[3]], k=p.amount[3]*.01, depth=p.depth[3]*.01;
  const width=mix(1,mix(A[0],B[0],k),depth), pan=mix(A[1]*sin(TAU*time/A[2]),B[1]*sin(TAU*time/B[2]),k)*depth;
  const buf=this.delay, size=buf.length, wet=this.wet, da=Math.round(A[3]*this.rate)*2,db=Math.round(B[3]*this.rate)*2;
  const sendA=(1-k)*depth*A[4],sendB=k*depth*B[4];
  let j=this.cursor;
  for(let i=off;i<off+N;i++){
    const mid=(L[i]+R[i])*.5,side=(L[i]-R[i])*.5*width;
    let l=(mid+side)*(1-pan*.58),r=(mid-side)*(1+pan*.58);
    {
      const ia=(j+size-da)%size,ib=(j+size-db)%size;
      wet[0]+=A[6]*(buf[ia+1]-wet[0]);wet[1]+=A[6]*(buf[ia]-wet[1]);
      wet[2]+=B[6]*(buf[ib+1]-wet[2]);wet[3]+=B[6]*(buf[ib]-wet[3]);
      buf[j]=l+(1-k)*A[5]*wet[0]+k*B[5]*wet[2];
      buf[j+1]=r+(1-k)*A[5]*wet[1]+k*B[5]*wet[3];
      l+=sendA*wet[0]+sendB*wet[2]; r+=sendA*wet[1]+sendB*wet[3];
      j+=2;if(j>=size)j=0;
    }
    const t=time+(i-off)/this.rate,fade=unit(min(t,this.frames/this.rate-t)*9);
    L[i]=limit(l*GAIN)*fade;R[i]=limit(r*GAIN)*fade;
  }
  this.cursor=j;
 }
}
Field.center=3.547391682198217;

// The studio supplies validated events on stdin. Blocks share oscillator and room state.
function stream(event,output){
 const e=new Field(event);
 for(let i=0;i<event.frames;i+=65536){
  const n=min(65536,event.frames-i),left=new Float32Array(n),right=new Float32Array(n);
  e.render(left,right);
  const block=new Float32Array(n*2);
  for(let j=0;j<n;j++){block[2*j]=left[j];block[2*j+1]=right[j]}
  output(block);
 }
}
if(typeof module!=='undefined'){
 module.exports={Field,reference,stream,at};
 if(require.main===module){
  const fs=require('node:fs');
  const event=JSON.parse(fs.readFileSync(0,'utf8'));
  stream(event,block=>{
   const bytes=Buffer.from(block.buffer);
   for(let pos=0;pos<bytes.length;)pos+=fs.writeSync(1,bytes,pos,bytes.length-pos);
  });
 }
}

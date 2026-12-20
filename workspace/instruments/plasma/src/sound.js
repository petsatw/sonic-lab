// Plasma, field study 02. Shared browser and offline engine, no external samples.
const TAU=2*Math.PI, LEN=30, RATE=48000, GAIN=.2602396310145541, AIR=.8673649165883389;
const {sin,cos,pow,exp,abs,min,max,PI}=Math;
const rand177=[3.0536151736638,1.9696881051097,3.7250152593855,3.3856918640251,5.1573782308219,1.0566432331888,4.955365121351,5.7009849320709,.9507664396939,4.0121898686019,.1284800646133,2.7754695229253,.6673810095703,2.0841035166013,6.193300834596,2.8940458423404,1.8334464850927,3.3374870787621,4.3165350815128,.5395371346873,4.4220870325179,4.8585335225222,2.2498661934154,4.680115638543,3.3921659677271,4.0955055167206,3.1196319472557,4.5827832977195,3.0005573739288,.7115951554793,1.9925785101034,4.3823707830002,6.1002038635026,2.7971484985001,4.2461877814481,3.8923710932217,.6361964048474,4.8297406699628,.7691229875088,.3314812575226,2.5447293140445,.0631398351326,4.1765631267091,3.4527517956405,6.0211803580623];
const bodyPhase=[0,1,3,4,6,7,9], lift=[0,.025,.045,.06,.04,.07,.055];
const weights=[.068,.035,.054,.068,.055,.030,.034,.039,.013,.012,.021,.014,.011,.014,.006,.006,.007];
const mix=(a,b,k)=>a+(b-a)*k, unit=x=>min(1,max(0,x)), frac=x=>x-Math.floor(x);
const wave=x=>.5+.5*cos(x);
function strike(x,d=6){let u=frac(x);return (1-exp(-u*170))*exp(-u*d)}
function gesture(id,t,m){
  const z=t*TAU, p=z/9, q=z/17, f=z/6, v=sin(p), w=cos(q);
  let energy=.5, travel=0, bend=0, gain=1, accent=1, tilt=0;
  switch(id){
    case 0: {
      const a=(t-15)*TAU*6/37,b=(t-15)*TAU*6/113,c=(t-15)*TAU*6/347;
      energy=unit(.43+.42*(.15*cos(a)+.30*cos(b)+.55*cos(c))+.05*(cos(a-b)+cos(b-c)+cos(c-a)));
      travel=1.18*a+.66*sin(.72*a); break;
    }
    case 1: energy=.55+.29*sin(q)+.1*cos(p); travel=.63*q; gain=.9+.1*w; break;
    case 2: energy=.62-.34*w; travel=.78*p; bend=1.6*sin(q); tilt=2*w; break;
    case 3: energy=wave(p); travel=p+.45*sin(q); gain=.63+.44*energy; bend=.28*v; break;
    case 4: energy=.59+.1*v; travel=.33*q; accent=.23+1.8*strike(t/3.9+.28,2.7); break;
    case 5: energy=wave(q+1.7); travel=2.4*sin(q); gain=.73+.28*energy; tilt=3.5*energy-1.4; break;
    case 6: energy=.4+.51*strike(t*.78); travel=2.7*f; accent=.35+2*strike(t*1.15+.27*sin(p),4); break;
    case 7: energy=.56+.41*cos(f); travel=1.4*f; tilt=3*sin(f); bend=.9*sin(f); break;
    case 8: energy=.49+.21*v+.25*sin(3*p); travel=f+sin(f*3); gain=.66+.34*w; accent=.12+1.46*wave(p*2+sin(f*4)); break;
    case 9: energy=strike(t/5.3+.08,3); travel=2*f; bend=11*energy; gain=.32+.89*energy; accent=.11+2*energy; break;
    case 10: energy=wave(q+.23); travel=q; bend=1.7*(1-energy); gain=.66+.3*energy; break;
    case 11: energy=.56+.3*v; travel=2.6*sin(p)+sin(q); bend=5.2*sin(p)+2.9*sin(2*q); break;
    case 12: energy=strike(t/1.125,4); travel=3*f; gain=.52+.62*energy; accent=.36+1.25*strike(t/.675+.5,3.5); break;
    case 13: energy=.62+.24*v; travel=-p; bend=16*sin(z/11); tilt=4*sin(z/11); break;
    case 14: energy=wave(2*f); gain=.085+.84*unit(14*(sin(z/.75+.42*cos(z/1.5))+.4)); travel=z/3; accent=.14+1.1*wave(z/.375); break;
    case 15: energy=strike(t/2.52+.104,3); travel=.5*q; gain=.21+.96*energy; accent=.042+1.92*energy; bend=-.5*energy; break;
    case 16: energy=.71; travel=-f; bend=.17*v; tilt=sin(f); break;
    case 17: energy=.47; travel=.025*q; break;
    case 18: energy=.55+.22*v+.17*sin(5*f); travel=2*f+2*v+sin(7*f); bend=1.5*sin(3*f)+.52*sin(13*f); accent=.87+.26*sin(7*p); break;
    case 19: energy=strike(t/3.75,5)+.45*strike(t/3.75+.79,10); travel=q; gain=.25+1.07*energy; accent=.29+1.35*energy; bend=-2.3*energy; break;
    case 20: energy=pow(sin(PI*frac(t/30)),3); travel=q+3*energy; gain=.14+.89*energy; accent=.16+1.14*energy; tilt=4*energy-2;
  }
  m[0]=energy;m[1]=travel;m[2]=bend;m[3]=gain;m[4]=accent;m[5]=tilt;
}
const table=new Float64Array(65537);
for(let i=0;i<=65536;i++)table[i]=sin(i*TAU/65536);
// Interpolate a complex stereo amplitude at audio rate. The pitch carrier never runs at control rate.
function partial(L,R,off,N,t,rate,n,last,k,x,y,u,v){
  const a=last[k], b=last[k+1], c=last[k+2], d=last[k+3];
  last[k]=x;last[k+1]=y;last[k+2]=u;last[k+3]=v;
  if(!(a||b||c||d||x||y||u||v))return;
  let j=frac(t*22*n)*65536, dj=65536*22*n/rate;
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
      let level=abs(levels[i])+(id===0?lift[i]:.18*abs(levels[i]))*energy;
      if(id===7)level*=.76+.27*cos(t*TAU/6+PI*(i%2));
      if(id===16)level*=.18+1.37*wave(t*TAU/10-i*1.2)**2;
      if(id===20)level*=.92+.25*sin(t*.3+i);
      mag=amp*factor*level*m[3];angle=n*(phase+m[2])+phi;
      if(id===13)angle+=n*12*sin(t*TAU/11);
      if(id===11)angle+=n*1.3*sin(t*.8+i);
      det=[1,3,5,6].includes(i)?amp*factor*(.09+.20*energy)*abs(levels[i])*m[3]:0;
      beat=angle+TAU*wall*(.03+.011*n)+.4*sin(b)+rand177[ix+1];side=0;sub=.35;
    }else{
      const phi=rand177[(11+i*2)%45],psi=rand177[(12+i*2)%45];
      const x=Math.log2(n/8), flow=travel-5*x, ripple=wave(flow+.55*sin(2.1*a-3*x));
      let env=(.25+.75*power)*(.92+power*(2.25*ripple**3-.77));
      let w=weights[i]||.009, extra=0;
      const drift=.28*sin(b+psi)+power*(2.45*sin(flow)+.48*sin(5*a+psi));
      if(id!==0){
        w=.071/(1+.155*i);
        env=(.38+.72*energy)*(.43+.94*ripple);
        switch(id){
          case 1: env*=.77+.22*cos(flow*.6); break;
          case 2: extra=(i%2)*4.1*sin(t*.38); env*=.35+1.25*wave(t*.58-.5*i); break;
          case 3: extra=.14*sin(TAU*4.5*t+psi); env*=1.23; break;
          case 4: env=.025+2.35*strike(t/(4.35+i*.31)+phi,4+i*.38); break;
          case 5: env=.1+2.6*exp(-(((n-16-7*sin(t*.44)-m[5])/4)**2))+1.4*exp(-(((n-35+8*sin(t*.44))/6)**2)); break;
          case 6: env=.025+3.7*strike(t/(1.51+.42*i)+psi,7); extra=1.7*strike(t/1.51+psi,12); break;
          case 7: env*=.68+.6*cos(t*TAU/6+PI*(i%2)); break;
          case 8: env=.035+1.78*strike(t*(5+phi)+.21*sin(t*psi)+psi,5); extra=4*sin(t*32+phi); break;
          case 9: extra=4*sin(t*(4+psi))+1.1*sin(81*t+phi); break;
          case 10: extra=8*(1-energy)*sin(t*1.8+phi);env*=.29+1.44*wave(t*.37-i*.51);break;
          case 11: extra=6.4*sin(.53*t+phi);break;
          case 12: env=.08+2.38*strike(t/(i%2?1.125:.675)+i*.22,5); break;
          case 13: extra=-n*7*sin(TAU*t/11);break;
          case 14: env*=.1+1.6*wave(i*.47+TAU*t/1.5)**3;extra=.73*sin(89*t);break;
          case 15: env*=1.48*exp(-i*.095);break;
          case 16: env=.04+2.12*wave(TAU*t/10-.73*i)**4;break;
          case 17: env=.72;break;
          case 18: env*=.26+1.4*wave(t*phi+psi);extra=2.7*sin(t*5*psi+phi);break;
          case 19: env*=.44+1.3*wave(1.1*t-2*x);break;
          case 20: env*=.28+1.8*wave(t*TAU/30-PI-.19*i);extra=4*strike(t*.8+phi,5);
        }
      }
      mag=amp*AIR*factor*levels*w*env*m[4]*2**(m[5]*(x-1)*.19);
      angle=n*(phase+m[2])+phi+extra+driftAmount*drift;
      beat=angle+TAU*wall*(.085+.036*x)+psi+.36*sin(b)-1.7*driftAmount*drift;
      det=mag*(.14+.35*power);side=(.19+.105*x)*spread;sub=-1.5*side;
    }
    partial(L,R,off,N,time,e.rate,n,last,k,
      mag*cos(angle-side)+det*cos(beat-sub),mag*sin(angle-side)+det*sin(beat-sub),
      mag*cos(angle+side)+det*cos(beat+sub),mag*sin(angle+side)+det*sin(beat+sub));
  }
}
const limit=x=>abs(x)<.76?x:Math.sign(x)*(.76+.17*Math.tanh((abs(x)-.76)/.17));
class Field {
 constructor(p,rate=RATE,start=0){
  this.rate=rate;this.frame=Math.round(start*rate);this.patch=p;
  this.coeff=Array.from({length:4},()=>new Float64Array(128));
  this.m=new Float64Array(6);this.other=new Float64Array(6);
  this.delay=new Float32Array(Math.ceil(rate*2)*2);
  this.wet=[0,0,0,0];this.cursor=0;
 }
 render(L,R){
  L.fill(0);R.fill(0);
  const p=this.patch, sr=this.rate, z=p.source,h=p.amount,d=p.depth;
  for(let off=0;off<L.length;off+=128){
    const N=min(128,L.length-off),time=this.frame/sr, next=(this.frame+N)/sr;
    const t=this.t=15+(next-15)*p.speed/6;
    const a=this.a=(t-15)*TAU*6/37,b=this.b=(t-15)*TAU*6/113,c=(t-15)*TAU*6/347;
    // Integrate the cents excursion to second order, anchored at the reference midpoint.
    const q=22*Math.LN2/1200 * 6/p.speed;
    const u=t-15, wa=TAU*6/37,wb=TAU*6/113,wc=TAU*6/347;
    const diag=(x,f)=>.5*(u-sin(2*x)/(2*f));
    const cross=(x,y,f,g)=>sin(x-y)/(f-g)-sin(x+y)/(f+g);
    const integral=.04*diag(a,wa)+.3025*diag(b,wb)+2.89*diag(c,wc)
      +.11*cross(a,b,wa,wb)+.34*cross(a,c,wa,wc)+.935*cross(b,c,wb,wc);
    this.phase=Field.center+q*(1.7*(1-cos(c))*347+.55*(1-cos(b))*113+.2*(1-cos(a))*37)/6+q*PI*Math.LN2/1200*integral;
    gesture(p.id,t,this.m);gesture(z[1],t,this.other);
    for(let i=0;i<6;i++){
      const base=i===0?.54:i===3||i===4?1:0;
      this.m[i]=mix(base,mix(this.m[i],this.other[i],h[1]*.01),d[1]*.01);
    }
    this.m[0]=unit(this.m[0]);this.m[3]=max(0,this.m[3]);this.m[4]=max(0,this.m[4]);
    for(const group of [0,2]){
      const share=h[group]*.01, level=d[group]*.01;
      bank(L,R,off,N,time,this,group,p.id,level*(1-share),group===2);
      if(share||this.coeff[group+1][0]||this.coeff[group+1][1])bank(L,R,off,N,time,this,group+1,z[group],level*share,group===2);
    }
    this.space(L,R,off,N,time);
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
    if(sendA||sendB){
      const ia=(j+size-da)%size,ib=(j+size-db)%size;
      wet[0]+=A[6]*(buf[ia+1]-wet[0]);wet[1]+=A[6]*(buf[ia]-wet[1]);
      wet[2]+=B[6]*(buf[ib+1]-wet[2]);wet[3]+=B[6]*(buf[ib]-wet[3]);
      buf[j]=l+(1-k)*A[5]*wet[0]+k*B[5]*wet[2];
      buf[j+1]=r+(1-k)*A[5]*wet[1]+k*B[5]*wet[3];
      l+=sendA*wet[0]+sendB*wet[2]; r+=sendA*wet[1]+sendB*wet[3];
      j+=2;if(j>=size)j=0;
    }
    const t=time+(i-off)/this.rate,fade=unit(min(t,LEN-t)*9);
    L[i]=limit(l*GAIN)*fade;R[i]=limit(r*GAIN)*fade;
  }
  this.cursor=j;
 }
}
Field.center=3.547391682198217;

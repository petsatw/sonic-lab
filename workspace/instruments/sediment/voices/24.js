// Two pieces of floating pack ice carry flexural waves across a line of rubble.
(()=>{
'use strict';
const pi=Math.PI,tau=pi*2,bound=x=>Math.max(0,Math.min(1,x)),array=n=>new Float64Array(n);
const hz=[44,65.6,88,111.6,145,176.8,218,273,352,405,558,761,1081,1490,2264,3397,4839];
const loss=[2.7,2.8,2,4.7,3.6,4.3,5.4,6.4,6.1,9,9,11,15,22,24,38,71];
const strength=[.6,1,.83,.29,.41,.41,.18,.21,.24,.13,.105,.075,.069,.063,.045,.03,.019];
const controls=[
 {name:'Keel',value:.19,hint:'Shorten the resonant undercut beneath the ridge.'},
 {name:'Fissure',value:.43,hint:'Open hairline cracks into a wide chasm.'},
 {name:'Undertow',value:.55,hint:'Return pressure waves to the icy ceiling.'},
 {name:'Sun shaft',value:.68,hint:'Expose the high reflections in the shaft.'}
];
function create(sr,seed){
 let rnd=seed|1;
 function rand(){rnd^=rnd<<13;rnd^=rnd>>>17;rnd^=rnd<<5;return (rnd>>>0)/4294967296}
 const n=hz.length,x=array(n),y=array(n),cs=array(n),sn=array(n),shape=array(n),pan=array(n);
 for(let k=0;k<n;k++)pan[k]=.44*Math.sin(3.75*k+.74);
 // Short travelling cracks. Older fronts can ring under later impacts.
 const count=12,phase=array(count),freq=array(count),slope=array(count),amp=array(count),age=array(count),loc=array(count);
 let head=0,curl=0,crush=0,tear=0,aftershock=0,force=0,p=0,d=0,rate=0,strain=0,limit=.53,contact=0,smear=0,fracture=0;
 let drift=0,cycle=0,flutter=0,slow=0,fast=0,flow=0,fp=0,fc=0,drag=0,center=0,wide=0;
 let locked=false,pitch=1,wet=0;
 function snap(v,u,z){
   const k=head;head=(head+1)%count;
   phase[k]=0;freq[k]=(1860+2530*u+2890*rand())*(1-.42*z);slope[k]=Math.exp(-(26+62*rand())/sr);
   amp[k]=v*(.052+.035*rand());age[k]=1;loc[k]=u-.5;tear+=v*(.71+.4*rand());
 }
 function push(v,u,z,broad){
   for(let k=0;k<n;k++){
     const edge=Math.cos(pi*u*(k+1)+.39*k), hi=k/16;
     const color=broad?1.34-1.14*hi:.22+2.65*hi;
     const bias=broad?.58+.62*z:.68+.67*(1-z);
     x[k]+=v*strength[k]*edge*color*bias*(1+.26*(rand()-.5));
   }
   if(broad){crush+=v;curl+=.052*v;aftershock+=v*(.51+.49*z)}
   else{snap(v,u,z);fracture+=v}
   center=u;wide=z;
 }
 function hit(v,a,r,m,s){push(v*(1-.94*s.damp),bound(.5+a/tau),r,m)}
 const splinter=Math.exp(-61/sr),chips=Math.exp(-54/sr),fall=Math.exp(-6/sr),wash=Math.exp(-3.4/sr),thaw=Math.exp(-4.2/sr);
 // Two short blind shafts resonate into a much longer lateral waterway.
 const c=array(4),N=Math.ceil(.81*sr),pool=array(N),cut=array(N);
 let headA=0,deep=0,low=0,high=0,foam=0,far=0;
 function tap(buffer,len){
   let idx=headA-len;if(idx<0)idx+=N;
   if(idx>=N)idx=0; // Negative sub-ULP offsets round up at the wrap.
   const a=idx|0;
   return buffer[a]+(idx-a)*(buffer[a+1===N?0:a+1]-buffer[a]);
 }
 function process(L,R,len,s){
   const dt=len/sr,e=1-Math.exp(-dt*24),tx=bound(.5+s.angle/tau);
   if(!locked){c.set(s.c);p=tx;d=s.radius;pitch=s.pitch;wet=s.wet;rate=s.rate;locked=true}
   drag+=(1-Math.exp(-dt*18))*(Math.min(1,Math.abs(tx-p)*4)-drag);
   p+=e*(tx-p);d+=e*(s.radius-d);force+=e*(s.rub-force);rate+=e*(s.rate-rate);
   pitch+=e*(s.pitch-pitch);wet+=e*(s.wet-wet);
   const mute=s.damp*(s.cloth?6.5:59),die=Math.exp(-mute/sr),fr=force*(1-s.damp),shear=.21+.96*rate+.83*drag;
   drift=(drift+dt*(.39+.57*rate))%tau;cycle=(cycle+dt*(.125+.27*p))%tau;
   flutter+=(1-Math.exp(-dt*4))*(2*rand()-1-flutter);
   const tide=.62+.18*Math.cos(drift)+.13*Math.sin(cycle)+.12*flutter;
   strain+=dt*fr*shear*(.18+2.55*d)*tide;
   if(strain>limit){strain=0;limit=.09+.53*rand();push(fr*(.24+.45*rand()),p,d,rand()<d*.75)}
   if(fr<.01)strain*=Math.exp(-dt*2);
   const shiver=.036*fr*(tide-.55)+.004*flutter-.012*fr*strain;
   for(let k=0;k<n;k++){
     const f=hz[k]*pitch*(1+shiver*(1+Math.sin(k*.9))-.85*Math.min(.08,curl)*(1-k/n));
     const a=tau*f/sr,b=Math.exp(-(loss[k]+mute*(1+.09*k))/sr);
     cs[k]=b*Math.cos(a);sn[k]=b*Math.sin(a);
     const edge=Math.cos(pi*p*(k+1)+.39*k),shade=k/n;
     shape[k]=strength[k]*edge*(.52+.78*d+(1-d)*3*shade)*(.66+.28*Math.cos(drift+k*2));
   }
   const rubbing=fr*shear*tide*Math.sqrt(48000/sr);
   for(let k=0;k<4;k++)c[k]+=(1-Math.exp(-dt*9))*(s.c[k]-c[k]);
   const distance=sr*(.041+.46*c[1]),hull=sr/(pitch*(33+143*c[0]*c[0]));
   const link=c[2],baffle=1-Math.exp(-tau*(130+7600*c[3]*c[3])/sr);
   const seal=1-s.damp*(s.cloth?.52:1),shine=.13+1.79*c[3];
   const dh=(hull-(deep||hull))/len,dd=(distance-(far||distance))/len;
   if(!deep){deep=hull;far=distance}
   for(let i=0;i<len;i++){
     const g=2*rand()-1;
     slow+=.017*(g-slow);fast+=.35*(g-fast);
     crush*=fall*die;fracture*=wash*die;tear*=chips*die;curl*=thaw*die;aftershock*=wash*die;
     if(rand()*sr<aftershock*29+fracture*51+fr*shear*(2+20*(1-d))){
       const live=rand()*(aftershock+fracture+fr)<fr;
       snap((.18+.62*rand())*(live?fr*(.36+.49*(1-d)):aftershock+.83*fracture),live?p:center,live?d:wide);
     }
     let spl=0,side=0;
     for(let h=0;h<count;h++)if(age[h]>.001){
       phase[h]+=tau*(freq[h]*(1+.31*g)+179)*pitch/sr;freq[h]*=slope[h];age[h]*=splinter*die;
       const sig=amp[h]*age[h]*Math.sin(phase[h])*(1+g*.69);
       spl+=sig;side+=loc[h]*sig;
     }
     // A succession of asperities on the edges resists the current until
     // a threshold is crossed. The release excites the plate and the spray.
     contact+=(.78+g*.45)*rubbing*(.017+.24*rate);
     if(contact>1){contact-=1;smear+=(rand()-.48)*fr*(.34+.55*d)}
     smear*=.91*die;flow+=.061*(slow-flow);
     let body=0,st=0;
     const src=.015*rubbing*(g+smear*2)+.124*(slow-flow)*crush+.018*tear*fast;
     for(let k=0;k<n;k++){
       const a=x[k],b=y[k];
       x[k]=cs[k]*a-sn[k]*b+src*shape[k];
       y[k]=sn[k]*a+cs[k]*b;
       body+=y[k];st+=y[k]*pan[k];
     }
     const grit=.19*fast*tear+.29*slow*crush+.078*(fast-slow)*rubbing*(1-d);
     const raw=.52*body+.88*spl+grit;
     fp+=.0027*(raw-fp);fc+=.0027*(st-fc);
     const dry=raw-fp,sl=.49*(st-fc)+side;
     const ridge=tap(cut,deep),basin=tap(pool,deep*(1.49+.014*c[1]));
     const l=tap(cut,far),r=tap(pool,far*1.337);
     low+=baffle*(ridge-low);high+=baffle*(basin-high);
     foam+=baffle*((l-r)*.5-foam);
     const a=seal*(low*(.28+.425*link)+(.04+.10*link)*foam);
     const b=seal*(high*(.25+.425*link)-(.042+.105*link)*foam);
     // Opposite pressure reflection at the air cavity cancels even echoes.
     cut[headA]=seal*Math.tanh(.66*dry+.31*sl+a+.19*b);
     pool[headA]=seal*Math.tanh(.72*dry-.42*sl-b+.26*a);
     if(++headA===N)headA=0;deep+=dh;far+=dd;
     const driftGain=wet*seal,base=1-.54*wet,back=.24+.36*link;
     L[i]=.84*Math.tanh(base*(dry+sl)+driftGain*((.48+.35*shine)*low+back*l+.21*r));
     R[i]=.84*Math.tanh(base*(dry-sl)+driftGain*((.48+.35*shine)*high+back*r+.21*l));
   }
 }
 return {process,hit}
}
function draw(g,s,t,E){
 const [keel,split,link,sun]=s.c,a=bound(.5+s.angle/tau),x=100+600*a,z=s.radius,
       q=E*(1-s.damp),u=s.rub*(1-s.damp),wave=t*(.51+s.rate),gap=7+31*split+5*u*Math.cos(wave);
 let seed=53;function rnd(){seed=seed*16807%2147483647;return seed/2147483647}
 function grad(x,y,X,Y,...colors){
    const p=g.createLinearGradient(x,y,X,Y);colors.forEach((v,i)=>p.addColorStop(i/(colors.length-1),v));return p
 }
 function path(p,fill,line,w=1){
    g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
    if(fill){g.closePath();g.fillStyle=fill;g.fill()}
    if(line){g.strokeStyle=line;g.lineWidth=w;g.stroke()}
 }
 g.save();
 // Underground horizon, cold reflected light, deep water.
 g.beginPath();g.moveTo(52,301);g.bezierCurveTo(52,12,748,12,748,301);g.bezierCurveTo(748,613,52,613,52,301);g.closePath();g.clip();
 g.fillStyle=grad(0,72,0,521,'#121b29','#235060','#75abb2','#103b50','#091d31','#09131e');g.fillRect(0,0,800,600);
 for(let j=0;j<2;j++){
   const ridge=[30,310];for(let i=0;i<29;i++)ridge.push(50+i*26,178+35*j+46*rnd()+20*Math.sin(i*.62));
   path([...ridge,790,310],j?'#144558':'#50828d','#a9dde3',1);
 }
 for(let j=0;j<33;j++){
   const f=22+720*rnd(),w=3+38*rnd(),m=f*.34+264;
   g.globalAlpha=(.13+.56*sun)*(.26+.68*rnd());
   path([m,57,m+w*.16,57,f+w,508,f,515],grad(0,56,0,515,'#affff550','#78f3f513','#a3ffff29'));
 }
 g.globalAlpha=1;
 for(let j=0;j<39;j++){
   const dy=310+210*rnd(),dx=72+rnd()*638,jitter=26*Math.sin(wave+dy*.03);
   g.globalAlpha=.1+.27*link;
   path([dx,dy,dx+35+jitter,dy-2,dx+84+jitter,dy+2],null,'#7bceea',rnd()*1.8);
 }
 g.globalAlpha=1;
 // The broken edges face each other. The submerged facets extend to a tuned keel.
 for(let b=0;b<2;b++){
   g.save();g.translate((b?1:-1)*gap+u*8*Math.sin(wave+b*3),2*q*Math.cos(wave+b));
   const start=b?400:57,section=343/8;
   for(let j=0;j<8;j++){
      const X=start+j*section,F=X+section,mid=X+section*.5;
      const shear=2*q*Math.sin(9*t+j),y=279+17*Math.cos(j*.98+b)+shear,h=y-38-41*rnd(),edge=303+31*rnd();
      const drop=edge+(68+53*rnd())*(1-.61*keel)+Math.sin(j+b)*q*6;
      const top=X+14+rnd()*16;
      path([X,y,top,h,F,y+1,F,edge,mid,drop,X,edge+12],grad(0,h,0,drop,'#f2faf6','#5b9daf','#245f76','#132d46'),'#578699');
      path([X,y,F,y+1,F,edge,mid,drop],j%2?'#0a36577c':'#91dcdf40');
      path([X,y+1,top,h,F,y+3,mid,y+20],grad(X,h,F,y,'#fffef3','#85c0cd','#d3f0f0'),'#e0ffff');
      path([top,h,F,y+1,mid,y+20],j%2?'#27647a70':'#b5f9f3a0');
      path([X+2,edge,mid,drop,mid+5,edge], '#90ebf532');
      for(let k=0;k<6;k++){
        const v=rnd(),sx=X+v*section,ex=mid+(v-.5)*13;
        path([sx,y+15*rnd(),(ex+sx)*.5+3,edge+2,ex,drop-12],null,k%2?'#cef8ff50':'#0a304346',.5+1.8*rnd())
      }
      const flash=q*Math.exp(-Math.abs(mid-x)*.011);
      g.globalAlpha=.29+.69*flash;
      path([top,h,mid+3,y-11,mid-6,y+3,mid+3,edge-7,mid-2,edge,mid,drop],null,'#ecffff',.8+flash*2);
      g.globalAlpha=1;
   }
   g.restore()
 }
 for(let i=0;i<61;i++){
   const j=1+4*rnd(),spin=rnd()*tau,X=400+(rnd()-.5)*gap*2.5+q*14*Math.cos(t+spin),Y=262+85*rnd()+q*13*Math.sin(1.7*t+spin);
   path([X-j,Y+1,X,Y-j,X+1.4*j,Y+1,X+1,Y+j],i%2?'#a0cadd':'#daffff');
 }
 for(let i=0;i<65;i++){
   const loc=rnd()*tau,F=q*(24+89*rnd()),X=x+F*Math.sin(loc+t),Y=258+60*z-F*Math.abs(Math.cos(loc+wave));
   g.globalAlpha=q*.85;g.fillStyle='#e9fffe';g.fillRect(X,Y,1+3*rnd(),2+rnd());
 }
 g.globalAlpha=.17+.39*q;g.lineWidth=1;g.strokeStyle='#8feaf4';
 for(let j=0;j<7;j++){
   g.beginPath();g.ellipse(400,459+j*6,44+21*j+11*Math.sin(wave-j*.6)*link,4+2*j,0,0,tau);g.stroke()
 }
 g.restore()
}
register({id:'24',name:'Rime Rift',root:88,color:'#95dfed',actions:['Split','Calve','Drift','Lock','Slush'],axes:['Load','Current','Fault','Draft'],
description:'A pressure ridge drifts above an undercut of singing ice. Splinters race ahead of each low fracture.',
cue:'Hold Drift low on the ridge to load the floes. Sweep up and across to shear off bright chips.',
controls,scenes:[{name:'Blue vault',c:[.01,.86,.9,.14]},{name:'Needle ice',c:[.94,.05,.78,.99]},{name:'Narrows',c:[.43,.68,.56,.79]}],
path:[[0,.18,.9,.23,.11],[.24,.31,.86,.81,.46],[.42,.47,.98,.94,.72],[.5,.85,.2,.74,.97],[.61,.7,.06,.46,.21],[.85,.42,.59,.68,.45],[1,.27,.87,.18,.14]],create,draw});
})();

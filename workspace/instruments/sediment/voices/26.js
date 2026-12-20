// Pale Wick: falling soot clogs a flue, accumulating until a streamer breaks through.
(()=>{
'use strict';
const pi=Math.PI,tau=pi*2,unit=x=>Math.max(0,Math.min(1,x)),array=n=>new Float64Array(n);
const pipes=[220,264,330,396,440,528,660];
const controls=[
 {name:'Veil',value:.35,hint:'Lower a mica curtain over the bright air stream.'},
 {name:'Corona',value:.24,hint:'Split each puff into a pair of electrical sidebands.'},
 {name:'Skew',value:.65,hint:'Pull the two discharge paths to opposite sides of the airway.'},
 {name:'Hearth',value:.61,hint:'Trap heat and sustain the afterglow between strikes.'}
];
function create(sr,seed){
 let rnd=seed|1;
 function rand(){rnd^=rnd<<13;rnd^=rnd>>>17;rnd^=rnd<<5;return (rnd>>>0)/4294967296}
 const bleed=array(7),N=Math.ceil(sr/90),tubes=pipes.map(()=>array(N)),jet=array(7),energy=array(7),where=array(7),finger=array(7),length=array(7),prev=array(7),leak=array(7);
 let index=0,u=.37,z=.64,rate=.5,wet=0,init=false,pitch=1,force=0,motion=0,mask=0,crust=0,stain=.32,fract=0,spray=0,embers=0;
 let puff=0,heat=0,wisp=0,wind=0,breath=0,frost=0,drift=0,phase=0,runner=0,streamer=0,flash=0,flame=0,rasp=0,dc=0,stereoDC=0;
 const fine=Math.exp(-172/sr),coarse=Math.exp(-7/sr),air=Math.exp(-2.8/sr),cool=Math.exp(-2.14/sr);
 function hit(v,a,r,m,s){
   const p=unit(.5+a/tau),l=v*(1-.93*s.damp);
   stain=p;
   if(!m){puff=Math.min(2,puff+l*(.84+.84*r));wisp+=l*.68;mask=Math.min(.91,mask+.29*l)}
   else{spray=Math.min(1.7,spray+l*1.12);embers=Math.min(1.7,embers+l*(.87+.79*r));flash+=l;streamer=980+1780*p}
   for(let i=0;i<7;i++){
     const d=(p*6-i)*(m?.77:1.24);
     finger[i]=Math.min(1.7,finger[i]+l*Math.exp(-d*d)*(m?.58:1.32))
   }
 }
 // Thin mica leaves take energy selectively from oxygen-starved sidebands.
 // Their tuning shifts as the copper collector heats up.
 const c=array(4),freq=[110,165,220,264,330,440,528,660,792,990,1320,1760],M=freq.length;
 const co=array(M),si=array(M),re=array(M),im=array(M),place=array(M),gain=array(M);
 let arc=0,screen=0,breach=0,groundA=0,groundB=0;
 for(let i=0;i<M;i++)place[i]=Math.sin(i*1.84)*.81;
 function process(L,R,n,s){
   const dt=n/sr,k=1-Math.exp(-dt*21),x=unit(.5+s.angle/tau);
   if(!init){c.set(s.c);init=true;u=x;z=s.radius;rate=s.rate;pitch=s.pitch;wet=s.wet}
   motion+=k*(Math.min(1,Math.abs(x-u)*9)-motion);
   u+=k*(x-u);z+=k*(s.radius-z);force+=k*(s.rub-force);rate+=k*(s.rate-rate);pitch+=k*(s.pitch-pitch);wet+=k*(s.wet-wet);
   const soft=s.damp*(s.cloth?5:61),mute=Math.exp(-soft/sr),rel=Math.exp(-dt*(soft+2.67)),seal=1-s.damp*(s.cloth?.5:1);
   const power=force*seal;
   drift+=dt*(.42+.66*rate);phase+=dt*(.175+.14*power);
   const draft=.82+.18*Math.sin(drift)+.08*Math.cos(phase*1.53)+.14*motion;
   mask+=dt*(power*(.088+.91*z)*(.37+.93*rate)-.23*mask);
   mask=Math.max(0,mask)*Math.exp(-soft*dt);
   if(mask>crust+.54){
      mask*=.24;crust=.4*rand();fract+=power*(.36+.54*z);flash+=.58*power;
   }
   const gate=1-.61*mask+.29*fract;
   const flue=power*(.56+.85*rate)*gate*draft;
   const charge=power*(.038+.86*z*z)+.85*embers;
   for(let i=0;i<7;i++){
      const position=i-u*6-.24*Math.sin(phase+i)*power;
      const openness=Math.exp(-position*position/(.29+1.92*z*z+.33*motion));
      where[i]=flue*openness+finger[i];
      finger[i]*=rel;
      const bend=1-.017*mask*(1+.74*Math.sin(i*3))+.005*power*Math.sin(drift*2.53+i);
      length[i]=sr/(pipes[i]*pitch*bend)-.57;
      leak[i]=.993-.011*z-.017*motion;
   }
   for(let i=0;i<4;i++)c[i]+=(1-Math.exp(-dt*12))*(s.c[i]-c[i]);
   const veil=c[0],corona=c[1],skew=c[2],hearth=c[3];
   const pole=1-Math.exp(-tau*(149+9700*(1-veil)**3)/sr),arcStep=tau*pitch*(55+275*corona+12*heat)/sr;
   const split=1.79*skew,feed=.43+.52*corona;
   for(let i=0;i<M;i++){
     const f=tau*pitch*freq[i]*(1+place[i]*.005*skew+.0016*heat)/sr;
     const decay=.63+(1-hearth)**2*12+i*.091;
     const pole=Math.exp(-(decay+soft)/sr);
     co[i]=pole*Math.cos(f);si[i]=pole*Math.sin(f);
     gain[i]=(.00012+.00021*decay)*(.63+.25*Math.cos(i*6.4+skew*4))*Math.sqrt(48000/sr);
   }
   for(let j=0;j<n;j++){
     const g=2*rand()-1;
     wind+=.071*(g-wind);frost+=.36*(g-frost);breath+=.018*(wind-breath);
     wisp*=coarse*mute;puff*=air*mute;spray*=coarse*mute;embers*=cool*mute;fract*=coarse*mute;
     if(rand()*sr<charge*(9+41*rate)+spray*116){
       flash+=(.26+.58*rand())*(charge+spray);
       streamer=(890+(spray>.01?stain:u)*2060)*(.8+.44*rand())*pitch;
     }
     flash*=fine*mute;
     runner+=tau*streamer/sr;if(runner>=tau)runner-=tau;
     flame+=.041*(flash-flame);
     rasp+=.17*(g-rasp);
     const tick=flame*(.079*Math.sin(runner)+.31*(g-frost)+.67*(frost-rasp)+.33*wind);
     const fuel=flue+puff+.13*embers,airflow=(wind-breath)*(.16*fuel+.21*wisp)+(.03+.073*z)*(frost-wind)*fuel;
     let tone=0,side=0;
     for(let i=0;i<7;i++){
       const buf=tubes[i],off=index-length[i],pos=off<0?off+N:off,b=pos|0;
       const signal=b===N?buf[0]:buf[b]+(pos-b)*(buf[b+1===N?0:b+1]-buf[b]);
       jet[i]+=.64*(signal-jet[i]);
       bleed[i]+=.00063*(jet[i]-bleed[i]);
       const q=where[i],v=jet[i]-bleed[i],slope=v-prev[i];prev[i]=v;
       // Jet velocity falls off as its deflection exceeds the mouth width.
       const excite=q*((.088+.074*rate)*v+.083*(wind-breath)+.032*(frost-wind)+.18*tick);
       const value=v*leak[i]+excite;
       const next=value/Math.sqrt(1+.31*value*value);
       buf[index]=next*seal;
       energy[i]+=.036*(v-energy[i]);
       const speech=.62*v+.64*energy[i]+.46*slope;
       tone+=speech;side+=.128*(i-3)*speech;
     }
     if(++index===N)index=0;
     const raw=.27*tone+.89*airflow+.69*tick;
     dc+=.004*(raw-dc);
     stereoDC+=.004*(side-stereoDC);
     const dry=raw-dc,spread=.3*(side-stereoDC);
     heat+=(Math.min(1,3*Math.abs(dry)+flame)-heat)*2/sr;
     arc+=arcStep;if(arc>tau)arc-=tau;
     screen+=pole*(dry-screen);breach+=pole*(spread-breach);
     const ac=screen+1.85*corona*dry*Math.sin(arc),bc=breach+1.85*corona*dry*Math.sin(arc+split);
     let left=0,right=0;
     for(let i=0;i<M;i++){
       const a=re[i],b=im[i],q=place[i];
       const excite=screen*.59+(ac+bc*q)*feed;
       re[i]=co[i]*a-si[i]*b+gain[i]*excite*seal;
       im[i]=si[i]*a+co[i]*b;
       left+=im[i]*(1-q*skew);right+=im[i]*(1+q*skew);
     }
     const open=1-wet*(.66+.19*veil),response=wet*seal*(.62+.34*hearth);
     const busA=.64*(ac-breach)+left,busB=.64*(bc+screen)+right;
     groundA+=.003*(busA-groundA);groundB+=.003*(busB-groundB);
     L[j]=.91*Math.tanh(open*(dry-spread)+response*(busA-groundA));
     R[j]=.91*Math.tanh(open*(dry+spread)+response*(busB-groundB));
   }
 }
 return {hit,process}
}
function draw(g,s,t,E){
 const [veil,corona,skew,hearth]=s.c,u=unit(.5+s.angle/tau),tip=100+600*u,z=s.radius,
       wake=unit(E)*(1-s.damp),charge=unit(.26*s.rub+wake),draft=t*(.41+1.4*s.rate);
 let seed=31;
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 function color(x,y,X,Y,...colors){
   const p=g.createLinearGradient(x,y,X,Y);colors.forEach((v,i)=>p.addColorStop(i/(colors.length-1),v));return p
 }
 function shape(points,fill,line,width=1){
   g.beginPath();g.moveTo(points[0],points[1]);
   for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
   if(fill){g.closePath();g.fillStyle=fill;g.fill()}
   if(line){g.strokeStyle=line;g.lineWidth=width;g.stroke()}
 }
 function oval(x,y,a,b,c,line,w=1){
   g.beginPath();g.ellipse(x,y,a,b,0,0,tau);
   if(c){g.fillStyle=c;g.fill()}if(line){g.strokeStyle=line;g.lineWidth=w;g.stroke()}
 }
 function bar(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
 g.save();
 const rim=color(90,0,710,0,'#614039','#e4a16b','#663f30','#d8a36a','#fbe3ab','#9d6446','#69443a');
 const enamel=color(0,337,0,498,'#52343b','#291e29','#3c2930','#17131e');
 // Slabs of mica hung between conductors.
 for(let j=0;j<12;j++){
   const x=90+j*56,f=1-Math.abs(x-400)/355,y=159-103*f,h=98+83*veil+.6*(164-y);
   const dy=8*skew*Math.cos(j*2.6+draft*.41)*charge;
   const glass=color(x-30,y,x+21,y+h,'#714957','#553a44','#332537','#2c202d');
   shape([x-22,y+dy,x+1,y-10,x+23,y+5,x+23,y+h,x,y+h+8,x-23,y+h-9],glass,'#926053',1.3);
   shape([x-22,y+dy,x+1,y-10,x+23,y+5,x-14,y+h-6], '#f3b68416');
   for(let k=0;k<3;k++)shape([x-18+4*k,y+9,x-18+4*k,y+h-16],null,'#ffbf961c',1.1);
   oval(x,y+7,4,4,'#302328','#eeac79');oval(x,y+7,1.7,1.7,'#eeddb2')
 }
 // Corrugated bellows with an ember bed under the mouth.
 for(let j=5;j>=0;j--){
   const w=315-j*17,y=375+j*(21+1.6*charge*Math.sin(draft));
   shape([400-w,y,400+w,y,400+w-31,y+31,400-w+31,y+31],enamel,'#905447',2);
   shape([400-w+5,y+3,400+w-5,y+3],null,'#ef9c6f',1.1);
   for(let h=0;h<15;h++){
      const a=400+(h/14-.5)*(w*2-48);
      oval(a,y+11,3,2.7,'#211821','#985945')
   }
 }
 oval(400,379,348,49,'#211727',rim,8);
 oval(400,379,334,39,color(0,349,0,420,'#4f2d32','#b25539','#4f2d32'),'#ecba85',1);
 for(let k=0;k<171;k++){
   const v=rand(),x=105+v*595,y=374+(rand()-.5)*47,r=1+5*rand();
   g.globalAlpha=.43+.46*hearth;
   oval(x,y,r,r*.68,k%4?'#48292b':'#f3975f')
 }
 g.globalAlpha=1;
 for(let i=0;i<7;i++){
   const x=100+100*i,y=231+13*i,b=387-7*Math.abs(i-3),r=27-1.2*i;
   const pressure=charge*Math.exp(-Math.pow((x-tip)/(78+114*z),2));
   const pipe=color(x-r,0,x+r,0,'#5e3735','#e2a278','#794639','#b57248','#edb680','#623b34');
   bar(x-r,y,2*r,b-y,pipe);oval(x,b,r,7,pipe);
   for(let j=0;j<4;j++){
     const Y=y+14+j*(b-y-22)/4;
     oval(x,Y,r+1,4,pipe,'#52302e');shape([x-r+2,Y+3,x+r-3,Y+3],null,'#e3a469',1)
   }
   oval(x,y,r+2,9,'#3d2228','#fec79b',3);oval(x,y,r-4,6,'#1a131d','#9a563d');
   const length=73+51*veil+73*pressure;
   const dx=(i-3)*skew*14;
   for(let j=0;j<12;j++){
     const p=[];let a=(rand()-.5)*22;
     for(let k=0;k<11;k++){
       const v=k*.1,move=(5+v*14)*Math.sin(3*v+draft*.9+i*2+j*.43);
       p.push(x+a+move+dx*v,y-v*length)
     }
     g.globalAlpha=(.06+.36*pressure)*(.22+.75*rand());
     shape(p,null,color(0,y,0,y-length,'#fff1c2','#fb966f','#cd79a000'),2+6*rand())
   }
   g.globalAlpha=.7;
   for(let j=0;j<48;j++){
     const a=(rand()+draft*(.07+.16*rand()))%1,Y=y-length*a,bend=(rand()-.5)*(23+42*a),X=x+bend+(a*dx)+a*5*Math.sin(draft+7*a);
     const radius=.48+rand()*(.79+1.3*z);
     g.globalAlpha=(.36+.61*pressure)*(1-a*.57);
     oval(X,Y,radius,radius*.86,j%4?'#e1c0a6':'#ffc169')
   }
   g.globalAlpha=1;
   if(i<6){
     const p=[];
     for(let j=0;j<=16;j++){
       const u=j/16;
       p.push(x+100*u,y-8+13*u-Math.sin(pi*u)*(12+41*skew+9*Math.cos(t*9+j*5)))
     }
     g.globalAlpha=pressure*corona*(.56+.4*Math.sin(27*t+i*2));
     shape(p,null,'#ffcb96',2.2);g.globalAlpha=1
   }
 }
 // Sliding damper in the foreground.
 const base=340+57*z;
 shape([53,base,747,base],null,'#201622',13);shape([53,base,747,base],null,rim,7);
 for(let i=0;i<7;i++)oval(100+100*i,base,4,4,'#382128','#ffd4aa');
 shape([tip-22,base,tip-12,base-15,tip+12,base-15,tip+22,base,tip+12,base+15,tip-12,base+15],rim,'#fff0c5',1.2);
 oval(tip,base,10,10,'#462437','#fbd49d',2);oval(tip,base,4,4,'#ffbc88');
 g.restore()
}
register({id:'26',name:'Pale Wick',root:264,color:'#f2bb9a',actions:['Puff','Spark','Fan','Smother','Sieve'],axes:['Draft','Feed','Flue','Soot'],
description:'A charged ash plume clogs seven flues. Filaments gather and then flash, leaving the pipes singing in the clearing air.',
cue:'Fan the leftmost vent lightly, then open the feed and sink into the ash. A sideways sweep lights the whole row.',
controls,scenes:[{name:'Moon kiln',c:[.91,.05,.18,.95]},{name:'Ember veil',c:[.09,.53,.94,.26]},{name:'Arc lamp',c:[.33,.97,.63,.82]}],
path:[[0,.03,.14,.5,.27],[.21,.18,.29,.67,.57],[.4,.47,.32,.75,.4],[.57,.55,.98,.86,.81],[.76,.94,.78,.78,.65],[.92,.72,.21,.54,.48],[1,.62,.22,.17,.21]],create,draw});
})();

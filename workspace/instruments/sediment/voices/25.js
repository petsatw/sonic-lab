// Brinefall. A hydrophone hears sinking gravel and buoyant gas cross a salinity gradient.
(()=>{
'use strict';
const tau=2*Math.PI,unit=x=>Math.max(0,Math.min(1,x)),vec=n=>new Float64Array(n);
const controls=[
 {name:'Column',value:.59,hint:'Sink the receiver deeper for a longer, darker crossing.'},
 {name:'Refraction',value:.32,hint:'Bend the upper return upward through a salt lens.'},
 {name:'Buoyancy',value:.49,hint:'Lower the bottom return toward a quarter of its speed.'},
 {name:'Recycle',value:.55,hint:'Let the wet glass sing back through the opposite end.'}
];
function create(sr,seed){
 let r=seed|1;
 function random(){r^=r<<13;r^=r>>>17;r^=r<<5;return (r>>>0)/4294967296}
 // Each particle follows a vertical path. Crossing interfaces generates a
 // pressure pulse which excites a chirping bubble or two rigid stone modes.
 const N=44,life=vec(N),h=vec(N),speed=vec(N),size=vec(N),mass=vec(N),pan=vec(N),boundary=vec(N),kind=vec(N);
 const amp=vec(N),d=vec(N),bend=vec(N),sin=vec(N),cos=vec(N),sin2=vec(N),cos2=vec(N),hz=vec(N),ratio=vec(N);
 let ticks=0,index=0,clock=0,sea=0,drag=0,slosh=0,wet=0,x=.37,z=.64,rate=.5,press=0,pitch=1,started=false;
 let foam=0,silt=0,noise=0,noise2=0,air=0,core=0,edge=0,lid=0,lidV=0,dc=0;
 const levels=[.34,.59,.95],sign=vec(N),peel2=vec(N),stepA=vec(N),stepB=vec(N);
 const bell=[132,176,198,220,264,330,352,440];
 function pulse(i,v,y){
   const bubble=kind[i]===0,m=size[i],pressure=1+.22*y+.071*sea;
   hz[i]=m*pressure;
   bend[i]=bubble?.014+.132*random():.004+.011*random();
   sign[i]=random()<.5?1:-1;peel2[i]=1;
   ratio[i]=bubble?2.02:1.6+1.74*random();
   amp[i]=v*(bubble?.56:.59);
   d[i]=Math.exp(-(bubble?20+.027*m:6+.019*m)/sr);
   cos[i]=1;sin[i]=0;cos2[i]=1;sin2[i]=0;stepA[i]=0;
   if(bubble)foam+=v*.41;else silt+=v*.47;
 }
 function drop(u,depth,v,stone,instant,speedFactor){
   const i=index;index=(index+1)%N;
   const dither=.87+.28*random(),p=unit(u+.074*(random()-.5));
   size[i]=stone?bell[Math.min(7,Math.floor(p*8))]*(.81+.37*random()):(259+1190*p*p)*dither*(.73+.61*random());
   mass[i]=v;pan[i]=.96*(p-.5)+.21*(random()-.5);
   kind[i]=stone?1:0;
   speed[i]=(stone?.85+.94*random():-.53-.73*random())*speedFactor;
   h[i]=stone?.035+.26*depth:.66+.3*depth;
   life[i]=1;boundary[i]=0;
   if(instant)pulse(i,v,h[i]);
   else{amp[i]=0;hz[i]=0;bend[i]=0}
 }
 function hit(v,a,r,m,s){
   const u=unit(.5+a/tau),power=v*(1-s.damp*.98);
   drop(u,r,power,!!m,true,1.15);
   for(let j=0;j<3+Math.floor(8*r);j++)drop(unit(u+.39*(random()-.5)),r,power*(.18+.43*random()),!!m,false,.64+.75*random());
   slosh+=power*(m?.87:.47);if(m)silt+=power*.32;else foam+=power*.39;
 }
 const peel=Math.exp(-52/sr),fizz=Math.exp(-42/sr),flint=Math.exp(-64/sr),fall=Math.exp(-8/sr);
 // The brine lens magnifies time at the top of the column and
 // compresses it below the feeder. Two opposed moving hydrophones
 // each read two overlapping swaths of sound from the previous crossing.
 const S=Math.ceil(.94*sr),up=vec(S),down=vec(S),c=vec(4);
 let cursor=0,pu=.21,pd=.58,Lp=0,Rp=0,large=0,small=0,top=0,base=0,A=0,B=0;
 function tap(buf,delay){
   let j=cursor-delay;if(j<0)j+=S;
   if(j>=S)j=0; // Negative sub-ULP offsets round up at the wrap.
   const i=j|0;
   return buf[i]+(j-i)*(buf[i+1<S?i+1:0]-buf[i]);
 }
 function hear(buf,start,len,f){
   const p=f<.5?f+.5:f-.5;
   const near=tap(buf,start+len*f),far=tap(buf,start+len*p);
   return far+(.5-.5*Math.cos(tau*f))*(near-far)
 }
 function process(L,R,n,s){
   const dt=n/sr,k=1-Math.exp(-dt*35),u=unit(.5+s.angle/tau);
   if(!started){c.set(s.c);started=true;wet=s.wet;x=u;z=s.radius;pitch=s.pitch;rate=s.rate}
   drag+=k*(Math.min(1,9*Math.abs(x-u)+5*Math.abs(z-s.radius))-drag);
   x+=k*(u-x);z+=k*(s.radius-z);rate+=k*(s.rate-rate);pitch+=k*(s.pitch-pitch);
   wet+=k*(s.wet-wet);press+=k*(s.rub*(1-s.damp)-press);
   clock+=dt*(.44+.84*rate);sea=.54*Math.sin(clock)+.36*Math.cos(.49*clock);
   const dam=s.damp*(s.cloth?7:82),damp=Math.exp(-dam*dt),mute=Math.exp(-dam/sr);
   const pull=press*(.47+.58*rate+.78*drag),jets=press*(5+72*rate**2+49*drag)*(1+.28*sea);
   const J=jets/sr;
   for(let i=0;i<N;i++)if(life[i]){
     mass[i]*=damp;
     h[i]+=dt*speed[i]*(1+.19*sea);
     const y=h[i],step=kind[i]?y:1-y;
     if(boundary[i]<3&&step>levels[boundary[i]]+.036*sea){
        pulse(i,mass[i]*(.37+.62*random()),unit(y));boundary[i]++;
        speed[i]*=kind[i]?.84:1.1;
     }
     if(step>1.1||mass[i]<1e-5)life[i]=0;
   }
   const chord=2*Math.sin(.5*tau*110*pitch/sr),roof=2*Math.sin(.5*tau*525*pitch/sr),shell=Math.exp(-24/sr)*mute,rack=Math.exp(-38/sr)*mute;
   for(let i=0;i<4;i++)c[i]+=(1-Math.exp(-dt*11))*(s.c[i]-c[i]);
   const depth=sr*(.025+.286*c[0]),span=sr*(.081+.081*c[0]);
   const upTick=-1.5*c[1]/span,dnTick=.75*c[2]/(span*1.44);
   const mixA=1-Math.exp(-tau*(1800+5100*(1-c[0]))/sr),mixB=1-Math.exp(-tau*(500+2700*(1-c[0]))/sr);
   const seal=1-s.damp*(s.cloth?.29:.98),returnGain=.14+.76*c[3],wetGain=.67+.43*c[3];
   if(!large){large=depth;small=span}
   const dl=(depth-large)/n,ds=(span-small)/n;
   for(let j=0;j<n;j++){
     if(random()<J)drop(x,z,(.24+.48*random())*press,random()<z*z,true,.42+1.52*rate);
     const white=2*random()-1;
     slosh*=fall*mute;silt*=flint*mute;foam*=fizz*mute;
     noise+=.045*(white-noise);noise2+=.26*(white-noise2);air+=.014*(noise-air);
     let body=0,side=0;
     for(let i=0;i<N;i++)if(amp[i]>.000016){
       const hard=kind[i];
       // Coupled quadrature update, limiting the upper resonance to avoid foldover.
       if((ticks&7)===0||stepA[i]===0){
         const f=tau*hz[i]*pitch*(hard?1+bend[i]:1.071-bend[i])/sr;
         stepA[i]=2*Math.sin(.5*f);stepB[i]=2*Math.sin(Math.min(1.21,.5*f*ratio[i]));
       }
       const w=stepA[i],w2=stepB[i];
       sin[i]+=w*cos[i];cos[i]-=w*sin[i];
       sin2[i]+=w2*cos2[i];cos2[i]-=w2*sin2[i];
       const pulse=sign[i]*amp[i]*((hard?.68:1)*sin[i]+(hard?1.19:.23)*peel2[i]*sin2[i]);
       peel2[i]*=fizz;
       body+=pulse;side+=pulse*pan[i];
       amp[i]*=d[i]*mute;bend[i]*=peel;
     }
     ticks++;
     const foamJet=foam*(noise2-noise),stone=silt*(white-noise2);
     const wash=(noise-air)*(.67*slosh+.32*pull+.52*silt+.23*foam);
     core=(core+chord*edge)*shell;edge=(edge-chord*core+.0072*(wash+.34*stone+.63*foamJet))*shell;
     lid=(lid+roof*lidV)*rack;lidV=(lidV-roof*lid+.009*(silt*noise2+.65*foamJet))*rack;
     const room=wash+.29*foamJet+.22*stone+core+lid;
     const raw=.56*body+room,spread=.64*side;
     dc+=.0029*(raw-dc);const dry=raw-dc;
     const hi=hear(up,large*.61,small,pu),lo=hear(down,large*1.51,small*1.44,pd);
     Lp+=mixA*(hi-Lp);Rp+=mixB*(lo-Rp);
     pu+=upTick;pd+=dnTick;if(pu<0)pu++;if(pd>=1)pd--;
     large+=dl;small+=ds;
     A+=.002*(Rp-A);B+=.002*(Lp-B);
     const left=Lp-B,right=Rp-A;
     up[cursor]=seal*Math.tanh(dry+.52*spread+returnGain*(.82*right+.18*left));
     down[cursor]=seal*Math.tanh(dry-.52*spread+returnGain*(.75*left-.25*right));
     if(++cursor===S)cursor=0;
     top+=.094*(left-top);base+=.117*(right-base);
     const clean=1-wet*.42,level=wet*wetGain*seal;
     L[j]=.88*Math.tanh(clean*(dry+spread)+level*(left+.63*base));
     R[j]=.88*Math.tanh(clean*(dry-spread)+level*(right+.63*top));
   }
 }
 return {hit,process}
}
function draw(g,s,t,E){
 const [col,ref,buoy,recycle]=s.c,tip=100+600*unit(.5+s.angle/tau),z=s.radius,amp=unit(E)*(1-s.damp),speed=.21+s.rate*1.08,flux=s.rub*(1-s.damp);
 let h=9481;
 function random(){h=h*16807%2147483647;return h/2147483647}
 function fill(x,y,u,v,...colors){
   const p=g.createLinearGradient(x,y,u,v);colors.forEach((k,i)=>p.addColorStop(i/(colors.length-1),k));return p
 }
 function oval(x,y,w,d,color,line,l=1){
   g.beginPath();g.ellipse(x,y,w,d,0,0,tau);
   if(color){g.fillStyle=color;g.fill()}if(line){g.strokeStyle=line;g.lineWidth=l;g.stroke()}
 }
 function band(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
 function stroke(x,y,X,Y,color,l=1){
   g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.lineWidth=l;g.strokeStyle=color;g.stroke()
 }
 function tub(){
   g.beginPath();g.moveTo(87,160);g.bezierCurveTo(87,74,713,74,713,160);g.lineTo(713,432);
   g.bezierCurveTo(713,521,87,521,87,432);g.closePath()
 }
 g.save();
 const brass=fill(82,0,718,0,'#39261e','#d7ad68','#443426','#b48244','#ffe6a2','#886239','#3a2920');
 // Recirculation pipes and the shadow falling below the elevated bath.
 oval(400,510,292,26,'#070e12');
 for(let side of [-1,1]){
   for(const w of [19,13,7,2]){
     g.beginPath();g.moveTo(400+side*229,145);g.bezierCurveTo(400+side*(406+16*recycle),61,400+side*(406+16*recycle),498,400+side*244,430);
     g.strokeStyle=w===19?'#473520':w===13?'#967646':w===7?'#63452b':'#ecc987';g.lineWidth=w;g.stroke()
   }
   band(400+side*207-13,464,26,44,fill(400+side*207-13,0,400+side*207+13,0,'#4c3025','#d3a85c','#39251a'));
   oval(400+side*207,507,28,7,'#825c38','#e2b572')
 }
 g.save();tub();g.clip();
 band(77,92,646,414,fill(0,100,0,510,'#172e32','#256856','#397f74','#1e5960','#203948','#102329'));
 for(let j=0;j<13;j++){
   const a=40+624*random(),k=28+47*random(),bend=38*Math.sin(t*.24+j)+133*ref;
   g.beginPath();g.moveTo(a,100);g.lineTo(a+k,100);g.lineTo(a+bend+21,496);g.lineTo(a+bend,496);g.closePath();
   g.fillStyle=fill(0,100,0,485,'#fffddf17','#97ffde06','#87ffc400');g.fill()
 }
 for(let j=0;j<3;j++){
   const y=174+102*j+col*31+Math.sin(.8*t+j)*6,ry=20+13*buoy;
   oval(400,y,327,ry,j===0?'#95ffda24':j===1?'#5f9b9e33':'#17283a44','#b1ffdf68',1.4);
   oval(400,y+6,328,ry,null,'#d2f8e233')
 }
 for(let j=0;j<165;j++){
   const x=82+636*random(),y=428+57*random()+.00055*(x-400)**2,r=2+random()*9;
   oval(x,y,r,r*(.4+.4*random()),['#486661','#6c795e','#b29069','#446257','#273733'][j%5],'#142e31');
   oval(x-.26*r,y-r*.27,r*.44,r*.14,'#fff2ba55')
 }
 for(let j=0;j<153;j++){
   const u=random(),v=random(),rock=random()<(j<68?.36:z),size=(1+6*random())*(rock?1.2:1);
   const q=(u+t*(.035+.064*random()+.16*flux)*speed)%1;
   const y=142+306*(rock?q:1-q);
   const spread=random()*620+90,X=j<68?spread:tip+(v-.5)*(54+296*q),x=X+13*Math.sin(4*q+v*24+t*.73)+q*(ref-buoy)*65;
   g.globalAlpha=j<68?.62:unit(amp*1.7+flux*.56);
   if(rock){
     oval(x,y,size,size*.69,j%2?'#a8916b':'#35515a','#1d3f44');
     oval(x-1,y-1,size*.57,size*.21,'#dbdcac8a');
     stroke(x,y-size,x+4,y-size*3,'#e3f6d43b')
   }else{
     const r=size*(1.15-.62*q);
     oval(x,y,r,r*1.09,'#1e736f50','#bfffeeaa',.95);
     oval(x-r*.29,y-r*.37,r*.37,r*.25,'#edfff6');oval(x+.37*r,y+.31*r,r*.29,r*.17,'#42efcfab')
   }
 }
 g.globalAlpha=1;
 band(87,89,626,416,fill(83,0,717,0,'#0b131a98','#c9ffe612','#d7ffe300','#30534c11','#0c1d2498'));
 for(let i=0;i<24;i++){
   stroke(111,180+10*i,i%4?120:131,181+10*i,'#e6ffed7a',1.3);
   stroke(688,180+10*i,i%4?679:668,181+10*i,'#e6ffed7a',1.3)
 }
 stroke(152,140,152,437,'#d1fff218',15);stroke(171,140,171,445,'#fafff021',3);
 g.restore();
 tub();g.lineWidth=4;g.strokeStyle=brass;g.stroke();
 oval(400,151,315,56,'#10353566',brass,12);oval(400,151,313,55,null,'#ffdc87',1.3);
 oval(400,149,296,48,'#1e554855','#abc5a1',1.7);
 g.beginPath();g.ellipse(400,431,313,66,0,0,Math.PI);g.strokeStyle=brass;g.lineWidth=10;g.stroke();
 // Winding slide and submerged stone gate.
 stroke(94,127,706,127,brass,12);stroke(94,123,706,123,'#ffe69f',1.5);
 stroke(tip,130,tip,207+162*z,'#201c1c',10);stroke(tip-1,130,tip-1,207+162*z,'#dab566',4);
 oval(tip,130,19,14,brass,'#f8ca7b',2);
 const lamp=fill(tip-20,0,tip+20,0,'#27201a','#e3ab62','#76582e','#ffcf7a','#27201a');
 band(tip-17,191+162*z,34,27,lamp);
 oval(tip,191+162*z,17,6,'#946643','#ffdd86');
 oval(tip,218+162*z,17,6,'#101f20','#efb66a',2);
 for(let j=0;j<5;j++)oval(tip-10+j*5,207+162*z,1.7,4+flux*3,'#292418')
 g.restore()
}
register({id:'25',name:'Brinefall',color:'#80e4bc',root:220,actions:['Bubble','Sink','Sift','Seal','Filter'],axes:['Charge','Flux','Grade','Stone mix'],
description:'Bubbles rise through a tide of sinking gravel. Three layers of brine refract the collisions into crossing currents.',
cue:'Sift high for gas, low for stones. Drag swiftly to leave a wake, then let the particles settle.',
controls,scenes:[{name:'Pearl diver',c:[.96,.01,.97,.69]},{name:'Salt prism',c:[.08,.96,.04,.77]},{name:'Undercurrent',c:[.77,.49,.66,.95]}],
path:[[0,.74,.08,.58,.36],[.21,.92,.17,.71,.61],[.38,.41,.53,.84,.77],[.47,.07,.98,.74,.49],[.72,.31,.89,.86,.82],[.94,.68,.22,.5,.43],[1,.76,.02,.31,.21]],create,draw});
})();

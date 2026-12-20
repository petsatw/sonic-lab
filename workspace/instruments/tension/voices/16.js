// Oxide Atlas. Traveling waves in an exposed strip of polyester recording tape.
(() => {
  'use strict';
  const pi=Math.PI, tau=pi*2, root=176;
  const position=a=>.075+.85*(a+pi)/tau;
  const travel=x=>.34+2.75*x*x;
  const bend=(x,k)=>x/Math.sqrt(1+k*x*x);
  const array=n=>new Float64Array(n);
  function create(sr,seed){
    let word=seed|1;
    function rand(){word^=word<<13;word^=word>>>17;word^=word<<5;return word/2147483648}
    const size=2048, mask=size-1, left=array(size),right=array(size),twist=array(size),queue=array(size);
    const period=sr/root,dt=1/sr,glide=1-Math.exp(-dt/.011),release=Math.exp(-dt/.049);
    const crack=Math.exp(-dt/.0038),drag=1-Math.exp(-dt/.00009);
    let head=0,lo=0,hi=0,edge=0,flex=0,pressure=0,speed=.5,depth=.5,damp=0;
    let point=.5,deflect=.5,snap=0,force=0,swish=0,fold=0,fuzz=0,pull=0,splay=.5;
    let wow=0,flutter=0,noise=0,rough=0,crease=0,bite=0,travelled=0,slow=0;
    let first=true,pitch=1,site=.5;
    // Eight pairs of alternating read heads scan a shared magnetic record.
    // Playback ratios trace a low register, open fifths, then bright upper partials.
    const bass=[.5, .75, 1, .5, 1.25, 1.5, .75, 2];
    const middle=[1, .5, 1.5, 2, .75, 2.25, 3, 1.5];
    const treble=[1.5, 2, 3, 2.5, 4, 4.5, 5, 6];
    // Maximum head lag plus the return path is 2.86 s at minimum Wind.
    const reelSize=Math.ceil(sr*3),reel=new Float32Array(reelSize),c=array(4);
    const phase=array(8),lagTime=array(8),toLag=array(8),ratio=array(8),level=array(8);
    const headSpan=array(8),pan=array(8);
    const slew=1-Math.exp(-dt/.105),window=sr*.084;
    let index=0,magnet=0,wet=0,ghost=0;
    for(let h=0;h<8;h++){
      phase[h]=(h*.173+.25)%1;
      headSpan[h]=window*(1+.077*h);
      pan[h]=.73*Math.sin(2.98*h+1.3);
    }
    function read(distance){
      let at=index-distance;
      if(at<0)at+=reelSize;
      const i=at|0;
      return reel[i]+(at-i)*(reel[i+1===reelSize?0:i+1]-reel[i]);
    }
    function hit(v,a,r,m,s){
      const attack=v*(.52+.48*v)*(1-.96*s.damp);
      const p=position(a),end=Math.abs(p-.5)*2;
      const span=Math.round(sr*(m?.00066:.00192-.0011*end));
      const rebound=Math.round(sr*(.0018+.0013*p));
      // A nail loads the strip in one direction and lets it roll off.
      // A flat slap drives it straight across the guide and bounces.
      const peel=m?0:Math.round((.004+.008*r)*sr);
      const gain=attack*(m?.91:.64)*(1+.35*end);
      for(let i=0;i<span;i++){
        const x=i/span;
        const f=m?Math.sin(pi*x)**2:(1-x)**.36*Math.min(1,x*18);
        queue[(head+i+peel)&mask]+=gain*f;
        if(!m)queue[(head+i)&mask]-=gain*.25*f;
        if(m)queue[(head+i+rebound)&mask]-=gain*.48*f;
      }
      force=Math.min(1,force+attack*(m?1:.84));
      snap=Math.min(1.8,snap+attack*(m?1.6:1.45));
      flex=Math.min(1,flex+attack*(m?.37:.73));
      splay=r;point=p;
      // A fresh attack after idle needs its requested position from the first
      // sample. Glide only if interrupting a wave that is still audible.
      if(pressure<.001 && pull<.000025){deflect=site=p;depth=r}
    }
    function past(line,d){
      const i=d|0,j=head-i;
      return line[j&mask]+(d-i)*(line[(j-1)&mask]-line[j&mask]);
    }
    function process(L,R,n,s){
      const g=first?1:1-Math.exp(-n*dt/.021);
      pitch+=g*(s.pitch-pitch);
      site+=g*((s.rub>0?position(s.angle):point)-site);
      if(first)deflect=site;
      depth+=g*((s.rub>0?s.radius:splay)-depth);
      if(s.rub>0){point=site;splay=depth}
      speed+=g*(s.rate-speed);
      damp+=g*(s.damp-damp);
      for(let i=0;i<4;i++)c[i]+=g*(s.c[i]-c[i]);
      wet+=g*(s.wet-wet);
      const wind=travel(c[0]),retain=c[1],shear=c[2],field=c[3];
      const under=field<.35,blend=under?field/.35:(field-.35)/.65;
      const filter=1-Math.exp(-tau*dt*(5200-3620*field));
      for(let h=0;h<8;h++){
        const f=under?bass[h]:middle[h],target=under?middle[h]:treble[h];
        const tuning=f*(target/f)**blend;
        ratio[h]=(1-tuning)/headSpan[h];
        toLag[h]=sr*(.082+h*(.003+.103*shear)+.05*site*shear)/wind;
        if(first)lagTime[h]=toLag[h];
        level[h]=(.41+.18*shear)/Math.sqrt(1+(.23+.11*field)*h);
      }
      first=false;
      const life=Math.exp(-(.011+damp*(s.cloth?.057:.59))/pitch);
      const pass=1-Math.exp(-tau*dt*(6540-5020*damp+750*depth));
      const lag=(1-pass)/pass;
      const grip=.21+.73*depth;
      const stretch=period/pitch;
      const width=Math.abs(depth-.5)*2;
      for(let i=0;i<n;i++){
        pressure+=glide*(s.rub-pressure);
        const press=pressure*(1-damp);
        const rnd=rand();
        noise+=drag*(rnd-noise);rough+=.073*(noise-rough);
        wow+=.00032*(rnd*68-wow);
        flutter+=.0037*(rnd*23-flutter);
        travelled+=dt*(3+speed*6+flutter*.45);
        const shimmy=Math.sin(tau*travelled);
        const tug=flex*(.31+.038*flutter+.028*Math.sin(tau*travelled*4))+press*(.018*wow+.009*flutter+.007*shimmy);
        const D=stretch/(1+tug);
        deflect+=glide*(site-deflect);
        const contactPoint=deflect+.022*force+.014*press*(.31+depth)*(.5+.45*wow+.36*shimmy);
        // Each guide inverts a returning wave. The two delays together
        // span one period, including the pole lag at both capstans.
        const a=past(left,Math.max(1,D*contactPoint-lag));
        const b=past(right,Math.max(1,D*(1-contactPoint)-lag));
        lo+=pass*(a-lo);hi+=pass*(b-hi);
        const A=-lo*life,B=-hi*life;
        const contact=A+B;
        // The bow moves faster than the film until the two catch. As relative
        // velocity builds, sticking falls away and the strip can slip back.
        const bow=.173*(.36+.64*speed)*(1+.073*wow+.089*flutter+.09*shimmy);
        const resistance=.52+.31*grip+.12*press+.18*flutter;
        if(travelled>=1)travelled-=1;
        if(rnd>1-(33+72*speed)*dt)bite=.36+.51*Math.abs(noise);
        bite*=.9984;
        const hold=press*(1-bite)*(.77+.2*shimmy);
        const slip=bow-contact-.073*width*edge;
        const friction=Math.sqrt(hold)*slip/(1+(slip/Math.max(.008,bow*resistance))**4);
        if(rnd>1-(83+316*speed)*dt)crease+=Math.abs(rough)*(force+.48*press);
        crease*=crack;
        const rip=(noise-rough)*(.61*snap+.87*crease+.21*force+press*(.02+.039*grip+.125*bite));
        const exc=queue[head]+friction+rip*(.13+.10*width);
        queue[head]=0;
        left[head]=bend(B+exc,.031);right[head]=bend(A+exc,.031);
        // Curl travels along the free edges, alternately folding and unfolding.
        const t=past(twist,D*.319*(1+.034*flutter+.132*flex));
        edge+=.63*(t-edge);
        twist[head]=bend(-edge*.975*life+exc*(.29+.28*width)+rip*.8,.19);
        const bridge=A*.86-B*.14;
        slow+=.003*(bridge-slow);
        swish+=.00046*(press-swish);
        pull+=.0014*(bridge*bridge-pull);
        const signal=(bridge-slow)/Math.sqrt(1+swish*310*pull);
        const source=(.44+.52*width)*edge+rip*.77;
        fold+=.25*(source-fold);
        fuzz+=.19*(fold-fuzz);
        const rustle=source+(.92+1.95*force)*(fold-fuzz);
        const l=signal*1.28+rustle*1.13,r=signal*1.29+rustle*.78;
        // Retention sets the depth of the surviving print. Feed back the
        // unshifted track, so a held chord never compounds its pitch.
        const loop=read(lagTime[7]+.285*sr);
        ghost+=.29*(loop-ghost);
        magnet+=filter*((l+r)*.5+.9*retain*ghost-magnet);
        reel[index]=bend(magnet,1.2);
        let ml=0,mr=0;
        for(let h=0;h<8;h++){
          lagTime[h]+=slew*(toLag[h]-lagTime[h]);
          const u=phase[h],v=u<.5?u+.5:u-.5;
          const offset=Math.abs(2*u-1),w=1-offset*offset*(3-2*offset);
          const firstHead=read(lagTime[h]+u*headSpan[h]);
          const secondHead=read(lagTime[h]+v*headSpan[h]);
          const z=level[h]*(firstHead*w+secondHead*(1-w));
          ml+=z*(1+pan[h]);mr+=z*(1-pan[h]);
          const next=u+ratio[h];
          phase[h]=next<0?next+1:next>=1?next-1:next;
        }
        if(++index===reelSize)index=0;
        const dry=1-.31*wet;
        L[i]=bend(l*dry+ml*wet,2.2);R[i]=bend(r*dry+mr*wet,2.2);
        force*=release;snap*=crack;flex*=release;
        head=(head+1)&mask;
      }
    }
    return {hit,process};
  }
  function draw(g,s,t,energy){
    const [wind,retain,shear,field]=s.c;
    const level=s.wet*energy, spin=t*travel(wind), tool=100+600*(s.angle+pi)/tau;
    const copper='#e7a372',amber='#ffd39f',oxide='#86e1ce',ink='#09141b';
    g.save();
    function color(x,y,a,b,stops,radial=false){
      const grad=radial?g.createRadialGradient(x,y,a,x,y,b):g.createLinearGradient(x,y,a,b);
      stops.forEach((tone,i)=>grad.addColorStop(i/(stops.length-1),tone));return grad;
    }
    function disc(x,y,r,fill,line,w=1){
      g.beginPath();g.arc(x,y,r,0,tau);
      if(fill){g.fillStyle=fill;g.fill()}
      if(line){g.lineWidth=w;g.strokeStyle=line;g.stroke()}
    }
    function path(x,y,u,v,col,w=1){
      g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=col;g.lineWidth=w;g.stroke();
    }
    function box(x,y,w,h,r,fill,line){
      g.beginPath();g.roundRect(x,y,w,h,r);
      if(fill){g.fillStyle=fill;g.fill()}
      if(line){g.strokeStyle=line;g.lineWidth=1;g.stroke()}
    }
    function axle(x,y,r){
      disc(x,y,r,steel,'#0f151a',2);disc(x,y,r*.71,ink,'#858e86');
      disc(x,y,r*.39,'#946247',amber);
      path(x-r*.28,y+r*.09,x+r*.28,y-r*.09,'#442e21',1.8);
    }
    const steel=color(60,100,700,455,['#385053','#b3b6a8','#4e656b','#1b3139','#d4aa84','#596c71']);
    const plate=color(0,40,0,549,['#3f5457','#182831','#14222a','#0e191e']);
    g.lineJoin='round';
    box(36,38,728,522,100,ink,'#394545');
    box(41,43,718,511,95,plate,'#79827b');
    box(52,54,696,489,85,null,'#111516');
    for(const side of [1,-1]){
      const x=400+side*188,y=167;
      const radius=81+side*10*Math.sin(.23*spin);
      disc(x,y,114,'#0a161b','#5a6461',2);
      disc(x,y,109,color(x,y,10,109,['#8c624b','#412d20','#151f21'],true),'#b78a69');
      disc(x,y,radius,'#41271f',copper);
      for(let j=0;j<21;j++)disc(x,y,34+j*(radius-35)/20,null,j%3===0?'#865342':'#513831',1.2);
      g.save();g.translate(x,y);g.rotate(-spin*(1-.08*side));
      for(let j=0;j<6;j++){
        g.rotate(pi/3);
        g.beginPath();g.moveTo(13,-12);g.lineTo(93,-18);g.quadraticCurveTo(104,0,93,18);g.lineTo(13,12);g.closePath();
        g.fillStyle=color(0,-14,0,18,['#c8b396','#756f62','#475760','#263945']);g.fill();
        path(34,0,82,0,ink,6);path(35,2,81,2,'#dba273',1);
      }
      g.restore();
      disc(x,y,101,null,'#b9c7bb',5);disc(x,y,105,null,'#36494c',2);
      for(let i=0;i<18;i++){
        const a=i*tau/18-1.09*spin;
        disc(x+97*Math.cos(a),y+97*Math.sin(a),1.6,'#88958a');
      }
      axle(x,y,35);
      const p=400+side*304;
      path(x+side*radius,y,p,286,'#1a100f',11);path(x+side*radius,y,p,286,copper,3);
      path(p,302,p-side*55,438,'#070f12',14);path(p,302,p-side*55,438,'#754132',8);
      axle(p,300,28);axle(p-side*55,438,17);
    }
    // Central flux meter. A diagonal needle follows the measured envelope.
    disc(400,165,62,ink,'#849691',2);
    disc(400,165,54,color(400,165,0,54,['#305250','#0b2428'],true),'#365659');
    for(let i=0;i<19;i++){
      const a=pi*(1+i/18);
      path(400+Math.cos(a)*39,165+Math.sin(a)*39,400+Math.cos(a)*47,165+Math.sin(a)*47,i<14?oxide:copper,i%3?1:2.8);
    }
    const arm=pi*(1+Math.min(1,energy*1.3));
    path(400,165,400+43*Math.cos(arm),165+43*Math.sin(arm),amber,2);
    disc(400,165,7,copper,'#f9deb0');
    for(let i=0;i<6;i++)path(377+9*i,188,381+9*i,188,i<Math.round(6*retain)?copper:'#344349',4);
    box(123,366,554,146,42,'#08171b','#485f63');
    const strip=color(0,276,0,325,['#f5ce9d','#9e5945','#503029','#c5784a','#ffcb88']);
    // Each head slides away from the ribbon as its lag grows.
    for(let i=0;i<8;i++){
      const x=176+64*i,y=375+68*shear*i/7+12*shear*position(s.angle);
      path(x,338,x,492,'#3e5456',4);
      path(x,338,x,492,'#132321',1);
      for(let j=0;j<12;j++){
        const lum=level*(.65+.35*Math.cos(j*.7+i-5*spin));
        g.globalAlpha=.16+.84*lum;
        path(x-18,482-j*8,x+18,482-j*8,j<5?oxide:copper,2);
      }
      g.globalAlpha=1;
      box(x-22,y-21,44,42,8,color(x-20,y,x+20,y,['#153034','#748b84','#29454b']),ink);
      const xx=x+(field-.5)*15;
      disc(xx,y,14,ink,amber);disc(xx,y,10,null,copper,3);
      disc(xx,y,5,level>.05?oxide:'#45605c');
      g.globalAlpha=.1+.8*level;disc(xx,y,27,color(xx,y,0,27,['#72ffe59c','#61f0dc00'],true));g.globalAlpha=1;
    }
    g.beginPath();
    for(let i=0;i<=80;i++){
      const x=100+7.5*i;
      const envelope=Math.sin(pi*i/80);
      const near=Math.exp(-((x-tool)**2)/15000);
      const deflect=envelope*(Math.sin(.13*i+16*t)*3+Math.sin(.29*i-18*t)*1.6)*energy+near*envelope*s.rub*(s.radius-.5)*30;
      if(!i)g.moveTo(x,300+deflect);else g.lineTo(x,300+deflect);
    }
    for(const [w,col] of [[57,'#090d10'],[49,strip],[37,'#8b4e34'],[31,'#37201b'],[23,'#683d2e'],[11,'#442820'],[2,amber]]){
      g.lineWidth=w;g.strokeStyle=col;g.stroke();
    }
    for(let i=0;i<44;i++){
      const x=110+(580*(i/44+spin/9)%580);
      const y=300+Math.sin(i*2.6)*4;
      g.globalAlpha=.12+.4*retain;
      path(x,y-9,x+9,y-9,copper,1.5);path(x,y+9,x+5,y+9,amber,1);
    }
    g.globalAlpha=1;
    for(const x of [96,704])axle(x,300,17);
    for(const x of [82,718])for(const y of [83,515])axle(x,y,8);
    g.restore();
  }

  register({
    id:'16',name:'Oxide Atlas',root,color:'#f5a674',pluck:'Pluck',
    description:'An exposed strip of magnetic film twists between two capstans while eight moving heads play back its creases in harmony.',
    cue:'Pluck near a guide, bow across the center, then mute the strip and sweep Field through the imprint.',
    controls:[
      {name:'Wind',value:.68,hint:'Speed up the loop to bring earlier gestures closer.'},
      {name:'Retention',value:.49,hint:'Keep a deeper trace when the tape comes around again.'},
      {name:'Shear',value:.43,hint:'Fan out eight read heads so the upper tracks answer later.'},
      {name:'Field',value:.35,hint:'Retune the recorded strip from a bass chord to upper partials.'}
    ],
    scenes:[
      {name:'Faded print',c:[.88,.18,.03,0]},
      {name:'Slow palimpsest',c:[.24,.92,.81,.35]},
      {name:'Copper rain',c:[.94,.71,.92,1]}
    ],
    create,draw
  });
})();

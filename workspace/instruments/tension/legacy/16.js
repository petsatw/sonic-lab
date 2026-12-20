// Oxide Atlas. Eight magnetized tracks recall the strengths of the ribbon's modes.
(() => {
  'use strict';
  const pi=Math.PI, tau=pi*2, root=176, count=16, lanes=8, cells=256;
  const ratios=[1,2.001,3.007,4.024,5.046,6.086,7.144,8.203,9.275,10.39,11.55,12.76,1.431,3.578,6.329,10.815];
  const print=[0,1,2,3,4,6,12,13], order=[0,5,2,7,1,6,3,4];
  const low=[.5,.75,1,1.25,1.5,1.75,2,2.25], high=[1,1.5,2.25,2.8,3.5,4.5,5.51,6.75];
  const position=a=>.075+.85*(a+pi)/tau;
  const travel=x=>.34+2.75*x*x;
  const bend=(x,k)=>x/Math.sqrt(1+k*x*x);
  const array=n=>new Float64Array(n);
  function create(sr,seed){
    let word=seed|1;
    function rand(){word^=word<<13;word^=word>>>17;word^=word<<5;return word/2147483648}
    const x=array(count),y=array(count),co=array(count),si=array(count),loss=array(count);
    const pressure=array(count),gain=array(count),bias=array(count),pan=array(count),grain=array(count);
    const c=array(4),tape=array(cells*lanes),mag=array(lanes),dx=array(lanes),dy=array(lanes);
    const pickup=array(lanes),cc=array(lanes),ss=array(lanes),left=array(lanes),right=array(lanes);
    let fold=0,rustle=0,click=0,wear=0,ice=0,tilt=0;
    let cursor=0,cell=-1,first=true,chamber=1,pitch=1,damp=0,rate=.5,rub=0,depth=.5,site=.5;
    let scrape=0,lowpass=0,flutter=0,snap=0,shock=0,shake=0,slap=0,lowNoise=0;
    const tapLen=Math.ceil(sr*.004)+2,queue=array(tapLen*count);
    let head=0;
    const wrinkle=Math.exp(-1/(sr*.008)),leak=Math.exp(-1/(sr*.085));
    const relax=Math.exp(-1/(sr*.020)),fast=Math.exp(-1/(sr*.006));
    const follow=1-Math.exp(-1/(sr*.009));
    for(let j=0;j<lanes;j++){
      dx[j]=Math.cos(j*2.37);dy[j]=Math.sin(j*2.37);
      const p=.65*Math.sin(j*3.986+1.25);
      left[j]=Math.sqrt(1-p);right[j]=Math.sqrt(1+p);
    }
    for(let j=0;j<count;j++)pan[j]=.23*Math.cos(j*2.8+1.4);
    function hit(v,a,r,m,s){
      const pos=position(a),broad=m!==0,force=v*(.65+.35*v)*(1-.95*s.damp);
      const span=Math.round(sr*(broad?.00032+.00031*(1-r):.00132+.00046*(1-r)));
      const echo=Math.round(sr*(.00091+.0011*pos));
      for(let j=0;j<count;j++){
        const twist=j>=12,k=twist?j-11:j+1;
        const place=Math.sin(k*pi*pos),contact=twist?(.23+1.2*Math.abs(r-.5)):.81+.22*r;
        const shape=twist?.65/Math.sqrt(k):broad?Math.exp(-k*(.1+.11*(1-r))):1/k**1.02;
        const amp=force*(broad?.25:.339)*contact*shape*place*(1+.35*Math.abs(pos-.5));
        const safe=amp/Math.sqrt(1+31*(x[j]*x[j]+y[j]*y[j]));
        // Slap rebounds at a second point, pressing a wider area of the tape.
        const bounce=broad?-.38*safe*Math.cos(k*.31):0;
        for(let i=0;i<span;i++){
          const h=(1-Math.cos(tau*i/span))/span;
          queue[((head+i)%tapLen)*count+j]+=safe*h;
          if(broad)queue[((head+i+echo)%tapLen)*count+j]+=bounce*h;
        }
      }
      wear+=force*(broad?.82:.35);fold+=force*(broad?.64:.2);
      snap+=force*(broad?.089:.028);shock+=force*(broad?.131:.019);slap=force*(broad?1:.19);
    }
    function process(L,R,n,s){
      const glide=first?1:1-Math.exp(-n/(sr*.021));
      for(let j=0;j<4;j++)c[j]+=glide*(s.c[j]-c[j]);
      pitch+=glide*(s.pitch-pitch);chamber+=glide*(s.wet-chamber);
      depth+=glide*(s.radius-depth);site+=glide*(position(s.angle)-site);
      rate+=glide*(s.rate-rate);damp+=glide*(s.damp-damp);
      rub+=(1-Math.exp(-n/(sr*.014)))*(s.rub-rub);
      first=false;
      const [wind,retain,shear,field]=c;
      const speed=travel(wind)/sr*64, touch=damp*(s.cloth?6.6:65);
      const driver=rub*(.18+.82*Math.sqrt(rate))*(1-damp);
      const shift=1+shake*.008+flutter*.0035;
      for(let j=0;j<count;j++){
        const twist=j>=12,k=twist?j-11:j+1;
        const phi=ratios[j]*tau*root*pitch*shift/sr;
        co[j]=Math.cos(phi);si[j]=Math.sin(phi);
        const place=Math.sin(k*pi*site);
        const color=twist?.19*(.4+depth)/k:(k===1?.88-.21*depth:(.55+.68*depth)*k**(-1.22));
        const target=driver*color*(.34+.66*Math.abs(place))*.32;
        pressure[j]=target*target;
        gain[j]=driver*(110+54*rate)/(sr*(1+.21*k));
        loss[j]=Math.exp(-((twist?2.9:.64)+k**1.56*.19+touch*(1+k*(s.cloth?.94:.03)))/sr);
        grain[j]=driver*place*.00078/Math.sqrt(k);
      }
      for(let j=0;j<lanes;j++){
        const f=low[j]*(high[j]/low[j])**field*(1+.003*shear*Math.sin(j*3.57+cursor*tau/cells));
        const angle=f*tau*root*pitch/sr;
        cc[j]=Math.cos(angle);ss[j]=Math.sin(angle);
        const offset=8+j*(.3+shear*14)+12*shear*site;
        const p=(cursor-offset+cells)%cells,slot=Math.floor(p),t=p-slot;
        const a=slot*lanes+j,b=((slot+1)%cells)*lanes+j;
        // Inside-out flux heads read the grooves in different radial orders.
        pickup[j]=tape[a]+t*(tape[b]-tape[a]);
      }
      for(let i=0;i<n;i++){
        const noise=rand();
        lowNoise+=.042*(noise-lowNoise);
        scrape+=.39*(noise-scrape);lowpass+=.17*(scrape-lowpass);
        flutter+=.0006*(noise*20-flutter);
        // Traveling creases catch the head at an irregular rate and release pairs
        // of short dry grains. A moving ribbon under pressure creates fresh creases.
        const strain=wear+driver*(.31+depth*.46);
        if(noise>1-(115+245*rate)/sr && strain>.001)fold+=strain*(.2+Math.abs(lowNoise)*2.1);
        fold*=wrinkle;wear*=leak;
        rustle+=.54*(noise-rustle);ice+=.09*(rustle-ice);
        click+=.033*(ice-click);
        tilt+=.002*(lowNoise*4-tilt);
        const ripple=(rustle-ice)*fold*.039 + (ice-click)*strain*.043;
        const grit=(scrape-lowpass)*(snap+driver*(.017+.061*Math.abs(lowNoise)));
        snap*=relax;slap*=relax;shock*=fast;
        let l=grit+shock*lowNoise+ripple*(1.5-site),r=grit+shock*lowNoise+ripple*(.5+site),body=0;
        for(let j=0;j<count;j++){
          const u=x[j],v=y[j],e=u*u+v*v;
          const friction=gain[j]*(pressure[j]-e)/(pressure[j]+e+1e-8);
          const d=loss[j]+friction;
          const k=head*count+j;
          const a=(u*co[j]-v*si[j])*d;
          const b=(u*si[j]+v*co[j])*d+queue[k]+grain[j]*(scrape+fold*.5*(ice-click));
          queue[k]=0;x[j]=a;y[j]=b;
          l+=a*(1+pan[j]);r+=a*(1-pan[j]);body+=a;
        }
        shake+=.00041*(body*body*6+slap*2-shake);
        if(++head===tapLen)head=0;
        const now=Math.floor(cursor);
        if(now!==cell){
          cell=now;
          for(let j=0;j<lanes;j++){
            const source=print[j],pos=cell*lanes+j;
            const e=Math.sqrt(x[source]**2+y[source]**2);
            const prev=tape[pos],fresh=e*(1.03+j*.20);
            tape[pos]=bend(.957*retain*prev+fresh*(1-.68*retain),8);
          }
        }
        cursor+=speed;
        if(cursor>=cells)cursor-=cells;
        let ml=0,mr=0;
        for(let j=0;j<lanes;j++){
          const u=dx[j],v=dy[j];
          dx[j]=u*cc[j]-v*ss[j];dy[j]=u*ss[j]+v*cc[j];
          mag[j]+=follow*(pickup[j]-mag[j]);
          const amp=(mag[j]*(1-.12*shear)+mag[order[j]]*.16*shear)*(1+tilt*.22);
          ml+=dx[j]*amp*left[j];mr+=dx[j]*amp*right[j];
        }
        const dry=.87-.295*chamber;
        L[i]=bend(l*dry+ml*chamber*.79,1.72);
        R[i]=bend(r*dry+mr*chamber*.79,1.72);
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
    description:'A bronze-backed tape sings between two capstans while eight magnetic tracks recall its overtones as a shifting chord.',
    cue:'Slap twice, then hold the hand down and sweep Field to retune the magnetic imprint.',
    controls:[
      {name:'Wind',value:.61,hint:'Speed up the loop to bring earlier gestures closer.'},
      {name:'Retention',value:.49,hint:'Keep a deeper trace when the tape comes around again.'},
      {name:'Shear',value:.58,hint:'Fan out eight read heads so the upper tracks answer later.'},
      {name:'Field',value:.27,hint:'Stretch stored harmonics from a bass chord to a high cluster.'}
    ],
    scenes:[
      {name:'Faded print',c:[.88,.18,.03,.02]},
      {name:'Slow palimpsest',c:[.24,.92,.81,.35]},
      {name:'Copper rain',c:[.94,.71,.92,.94]}
    ],
    create,draw
  });
})();

(() => {
  'use strict';
  const tau = 2 * Math.PI, root = 128.63;
  const delay = x => .115 + 1.29*x*x;
  const orbit = x => x * 4 - 2;
  const ratios = [1, 2.681, 4.958, 7.73, 11.18, 15.24, 19.91, 25.16, 31.04];
  const splits = [.38, .97, 2.19, 3.02, 6.18, 10.54, 15.1, 18.27, 24.11];
  const strengths = [1, .64, .44, .32, .23, .171, .132, .1, .087];
  const life = [4.88, 3.84, 2.1, 1.69, 1.08, .78, .55, .45, .36];
  const az = [.18,.79,1.2,.48,1.88,.6,1.77,.19,2.51];
  const modes = ratios.length * 2;
  const alloc = n => new Float64Array(n);
  function flex(z) {
    // Soft compliance at the limit of the pickup's travel.
    if(Math.abs(z)<=.49) return z;
    const over=Math.abs(z)-.49;
    return Math.sign(z)*(.49+over/(1+over/.48));
  }
  function create(sr,seed) {
    const x=alloc(modes), v=alloc(modes), co=alloc(modes), si=alloc(modes);
    const l=alloc(modes), r=alloc(modes), drive=alloc(modes), target=alloc(modes), grain=alloc(modes);
    const rx=alloc(4), rv=alloc(4), rc=alloc(4), rs=alloc(4), reeds=[.751,1.004,1.501,2.671];
    const ring=new Float32Array(Math.ceil(sr*4.5)), size=ring.length;
    let w=0, phase=0, dcNear=0, dcFar=0, low=0, click=0, clickLo=0;
    let rub=0, damp=0, pitch=0, wet=0, span=0, speed=0, recut=0, comb=0;
    let rnd=(seed|0)||287, noiseLo=0;
    const dcK=1-Math.exp(-tau*38/sr), clickK=Math.exp(-510/sr);
    const noiseK=1-Math.exp(-tau*3600/sr), reedK=1-Math.exp(-8/sr);
    function read(age) {
      let i=w-age;
      if(i<0) i+=size;
      const k=i|0;
      return ring[k]+(i-k)*(ring[k+1===size ? 0 : k+1]-ring[k]);
    }
    // Two shoes trade contact with the wax at zero weight. The time difference
    // between consecutive reads follows the signed carriage speed.
    function trace(d,q,ratio) {
      const span=.58*d*(1-ratio), b=q<.5?q+.5:q-.5;
      let h=q<.5?2*q:2-2*q;
      h=h*h*(3-2*h);
      return h*read(d+(q-.5)*span)+(1-h)*read(d+(b-.5)*span);
    }
    return {
      hit(vel,a,rad,m,s) {
        const force=.237*Math.pow(vel,1.14);
        const cutoff=[390,860,1970,4800][m]*(.66+.42*vel);
        for(let j=0;j<modes;j++) {
          const i=j>>1, f=ratios[i]*root*s.pitch;
          const angle=(i+2)*a-az[i]+(j&1)*Math.PI/2;
          const contact=(.39+.61*rad)*(.94+.29*Math.sin(5.8*(1-rad)*(1+.55*i)));
          const filter=1/Math.sqrt(1+(f/cutoff)**3);
          const impulse=force*strengths[i]*contact*filter*(.86+.095*m);
          const load=(x[j]*x[j]+v[j]*v[j])/(.09*strengths[i]*strengths[i]);
          v[j]+=impulse*Math.cos(angle)/Math.sqrt(1+load);
        }
        click+=force*(.05+.055*m);
      },
      process(L,R,n,s) {
        const a=1-Math.exp(-n/(sr*.027)), glide=1-Math.exp(-n/(sr*.093));
        const c=s.c;
        if(!pitch) {
          pitch=s.pitch; span=delay(c[0])*sr; speed=orbit(c[1]); recut=c[2]; comb=c[3]; wet=s.wet;
        }
        pitch+=a*(s.pitch-pitch);
        wet+=a*(s.wet-wet);
        rub+=a*(s.rub-rub);
        damp+=a*(s.damp-damp);
        const dSpan=Math.max(-.6,Math.min(.6,glide*(delay(c[0])*sr-span)/n));
        const dSpeed=Math.max(-3/span,Math.min(3/span,glide*(orbit(c[1])-speed)/n));
        recut+=a*(c[2]-recut); comb+=a*(c[3]-comb);
        const waxK=1-Math.exp(-tau*(4500-3150*recut)/sr);
        const side=Math.max(0,Math.min(1,(1-s.radius)/.35));
        const pressure=rub*Math.sqrt(.11+.89*s.rate);
        const mute=damp*(s.cloth?6:59);
        for(let j=0;j<modes;j++) {
          const i=j>>1, angle=(i+2)*s.angle-az[i]+(j&1)*Math.PI/2;
          const omega=tau*pitch*(root*ratios[i]+((j&1)-.5)*splits[i])/sr;
          const decay=Math.exp(-(1/life[i]+mute*(1+i*(s.cloth?.9:.16))+rub*.53)/sr);
          co[j]=Math.cos(omega)*decay;
          si[j]=Math.sin(omega)*decay;
          const balance=.39*Math.sin((j+1)*4.4);
          l[j]=1-balance; r[j]=1+balance;
          // Stribeck-like negative modal resistance under a slipping tool.
          // The flank excites the second family and higher orders.
          const align=Math.cos(angle), contact=.24+.76*align*align;
          const coupling=i===0 ? 1-.78*side : i===1 ? .21+.79*side : (.17+side*.28+.4*s.rate)*strengths[i];
          const max=.21*pressure*coupling;
          drive[j]=Math.min(pressure,s.rub)*coupling*(26+64*contact)/sr;
          target[j]=1/(.000002+max*max);
          grain[j]=pressure*.0011*strengths[i]*align*(1+.5*side);
        }
        for(let k=0;k<4;k++) {
          const omega=tau*reeds[k]*root*pitch/sr;
          rc[k]=(1-reedK)*Math.cos(omega);
          rs[k]=(1-reedK)*Math.sin(omega);
        }
        for(let f=0;f<n;f++) {
          rnd=(Math.imul(rnd,1664525)+1013904223)|0;
          const hiss=rnd/2147483648;
          noiseLo+=noiseK*(hiss-noiseLo);
          clickLo+=noiseK*(click*hiss-clickLo);
          click*=clickK;
          let left=clickLo, right=clickLo;
          for(let j=0;j<modes;j++) {
            const p=x[j], b=v[j], e=(p*p+b*b)*target[j];
            const push=b*drive[j]*(1-e)/(1+e)+grain[j]*noiseLo;
            x[j]=p*co[j]+b*si[j];
            v[j]=b*co[j]-p*si[j]+push;
            left+=p*l[j]; right+=p*r[j];
          }
          span+=dSpan; speed+=dSpeed;
          phase+=1/(span*.58);
          if(phase>=1) phase--;
          const near=trace(span,phase,speed);
          const q=phase+.327;
          const far=trace(span*1.67,q>=1?q-1:q,1-.5*speed/1.67);
          dcNear+=dcK*(near-dcNear);
          dcFar+=dcK*(far-dcFar);
          const a1=near-dcNear, a2=far-dcFar;
          const echo=.62*a1+.38*a2;
          low+=waxK*(.5*(left+right)+recut*.94*echo-low);
          ring[w]=low/Math.sqrt(1+2*low*low);
          if(++w===size) w=0;
          let bankL=0, bankR=0;
          for(let k=0;k<4;k++) {
            const p=rx[k], b=rv[k];
            rx[k]=p*rc[k]+b*rs[k]+reedK*echo;
            rv[k]=b*rc[k]-p*rs[k];
            bankL+=rx[k]*(k&1?1:.55);
            bankR+=rx[k]*(k&1?.55:1);
          }
          const dry=.78-.19*wet;
          L[f]=flex(dry*left+wet*((.8*a1+.21*a2)*(1-.55*comb)+bankL*comb*3.25));
          R[f]=flex(dry*right+wet*((.31*a1+.7*a2)*(1-.55*comb)+bankR*comb*3.25));
        }
      }
    };
  }
  function draw(g,s,t,energy) {
    g.save();
    g.translate(400,300);
    const [turn,spin,scar,tongues]=s.c;
    const movement=t*orbit(spin)*.38, pulse=energy*s.wet;
    const brass='#d3974e', light='#ffe0a1', patina='#337668', ink='#191216';
    function circle(x,y,r,fill,edge,width=1){
      g.beginPath();g.arc(x,y,r,0,tau);
      if(fill){g.fillStyle=fill;g.fill();}
      if(edge){g.strokeStyle=edge;g.lineWidth=width;g.stroke();}
    }
    function segment(x1,y1,x2,y2,stroke,width=1) {
      g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);
      g.strokeStyle=stroke;g.lineWidth=width;g.stroke();
    }
    function disc(radius,colors,dx=0,dy=0) {
      const grad=g.createRadialGradient(dx,dy,0,0,0,radius);
      for(const [value,color] of colors)grad.addColorStop(value,color);
      circle(0,0,radius,grad);
    }
    function pivot(x,y,r){
      circle(x,y,r+2,ink,brass);
      circle(x,y,r*.77,brass,light);
      segment(x-r*.5,y+r*.24,x+r*.5,y-r*.24,'#5b3127',1.8);
    }
    // Planetary bearings, calendrical graduations and escapement.
    for(let i=0;i<4;i++){
      g.save();g.rotate((.5+i)*tau/4);
      segment(232,0,310,0,'#34222b',37);
      segment(232,0,310,0,'#6e4135',22);
      g.translate(310,0);
      circle(0,0,29,'#241921','#925b3a',3);
      g.rotate(t*(i%2?1:-1)*.43);
      for(let k=0;k<16;k++){
        g.rotate(tau/16);
        segment(21,0,33,0,'#996341',6);
        if(k%2===0)segment(9,0,22,0,'#966243',3);
      }
      pivot(0,0,9);
      g.restore();
    }
    disc(274,[[0,ink],[.89,'#221820'],[.93,'#76503c'],[.95,ink],[.98,'#b58144'],[1,'#392122']]);
    for(let i=0;i<120;i++){
      g.rotate(tau/120);
      segment(254,0,i%5?258:264,0,i%5?'#805241':light,i%5?1:2);
    }
    // Lacquer grooves deepen under recutting.
    disc(249,[[0,'#170f1b'],[.72,'#281520'],[.82,'#683242'],[.86,'#391931'],[.92,'#58273c'],[.98,'#2f1925'],[1,ink]]);
    g.save();
    g.rotate(t*.22);
    for(let i=0;i<24;i++){
      const radius=186+2.55*i;
      circle(0,0,radius,null,i%2?'#2b1524':'#8e4f52',.49+.56*scar);
      const a=i*2.4;
      g.beginPath();g.arc(0,0,radius,a,a+.38+scar*.77);
      g.lineWidth=.42+scar;g.strokeStyle=i%3?'#ba6962':'#eeaf81';g.stroke();
    }
    g.restore();
    // The four tongues bend over the track from opposing banks.
    for(const sign of [-1,1]) {
      g.save(); g.scale(sign,1);
      for(let k=0;k<4;k++){
        const y=(k-1.5)*25;
        const x=241-19*tongues+k*6;
        const tip=y+Math.sin(t*(8+k))*pulse*tongues*8;
        segment(344,y,x,tip,'#231616',18);
        segment(344,y,x,tip,'#815333',14);
        segment(344,y-4,x,tip-4,light,2);
        segment(344,y,x,tip,brass,5);
        pivot(341,y,5);
        circle(x,tip,5,'#5a4141',brass);
      }
      g.restore();
    }
    // Needle carriages, the second mechanically geared to the first.
    for(let i=0;i<2;i++){
      g.save();
      g.rotate(i?2.51+t*.38-.5*movement:movement-.6);
      const radius=i?231:193+24*turn;
      const arc=.24+.29*turn;
      const x=radius*Math.cos(arc), y=radius*Math.sin(arc);
      segment(265,0,x,y,'#230e16',15);
      segment(265,0,x,y,i?patina:brass,9);
      segment(264,-2,x,y-2,light,1.5);
      pivot(265,0,11);
      circle(x,y,10,'#331722',brass,2);
      circle(x,y,3+4*pulse,light);
      g.restore();
    }
    // Patinated hammered bronze. The nodal figure reacts to contact and energy.
    circle(0,1,183,'#130f13',ink,4);
    disc(178,[[0,'#694836'],[.19,'#362827'],[.42,'#2d302a'],[.56,'#25453e'],[.67,'#3f4739'],[.81,'#805333'],[.93,'#301e1a'],[.96,'#d58f49'],[.977,'#ffe7a7'],[1,'#764327']],-32,-43);
    for(let j=0;j<12;j++){
      const rr=54+9.9*j;
      circle(0,0,rr,null,'#ffd88f1d',1);
      for(let k=0;k<24;k++){
        const a=k*tau/24+j*.52;
        g.beginPath();g.arc(0,0,rr+Math.sin(17*a),a,a+.094);
        g.strokeStyle=(k+j)%2?'#ffda8f1a':'#0b171629';
        g.lineWidth=3+Math.sin(23*a);g.stroke();
      }
    }
    for(let i=0;i<3;i++){
      g.beginPath();
      for(let k=0;k<=128;k++){
        const a=tau*k/128;
        const amplitude=Math.sin(11*t+i*.7)*energy*(1-.81*s.damp);
        const rr=95+21*i+amplitude*(10*Math.cos(2*a-2*s.angle)+14*(1-s.radius)*Math.sin(3*a));
        g.lineTo(rr*Math.cos(a),rr*Math.sin(a));
      }
      g.strokeStyle='rgba(255,216,153,'+(.16+energy*.46)+')';g.lineWidth=1.25;g.stroke();
    }
    circle(0,0,44,'#452d24',brass);
    circle(0,0,40,'#243831','#855834',2);
    for(let i=0;i<12;i++){
      g.rotate(tau/12);
      g.beginPath();
      g.moveTo(9,0);g.lineTo(19,-4);g.lineTo(i%3?31:39,0);g.lineTo(19,4);g.closePath();
      g.fillStyle=i%3?'#925837':brass;g.fill();g.strokeStyle='#e5b46f';g.lineWidth=.75;g.stroke();
    }
    pivot(0,0,7);
    g.restore();
  }

  register({
    id:'06',name:'Wax Archive',color:'#f1b464',root,
    description:'A bronze bowl cuts a wax annulus, where two roaming needles read the past through a comb of brass reeds.',
    cue:'Strike twice, palm the bowl and turn Orbit through the midpoint to reverse the imprint.',
    controls:[
      {name:'Lap',value:.54,hint:'Lengthen the path between cutter and needle.'},
      {name:'Orbit',value:.375,hint:'Scan backward on the left or forward on the right. Center holds the first needle still.'},
      {name:'Recut',value:.72,hint:'Engrave the returning sound deeper into the softening wax.'},
      {name:'Reeds',value:.38,hint:'Lean the pickups into four resonating brass tongues.'}
    ],
    scenes:[
      {name:'Backspin',c:[.54,.375,.72,.38]},
      {name:'Funeral march',c:[.84,.75,.91,.79]},
      {name:'Moth wings',c:[.07,.95,.61,.16]}
    ], create, draw
  });
})();

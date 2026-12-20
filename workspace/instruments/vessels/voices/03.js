(() => {
  "use strict";
  const tau = Math.PI * 2;
  const root = 187.3;
  // Frequency ratio, split in Hz, circular order, amplitude, amplitude e-folding time.
  const shell = [
    [1,.72,2,.166,5.6], [2.718,1.25,3,.079,3.6], [5.112,2.45,4,.047,2.2],
    [8.063,4.13,5,.031,1.41], [11.524,6.67,6,.022,.951], [15.71,9.3,7,.015,.56],
    [20.88,11.1,8,.012,.33], [1.645,2.6,1,.068,.58]
  ];
  const tunings = [.5,.75,1,1.25,1.5,1.875];
  const bend = [-.38,.37,-.25,.55,.22,-.42];
  const contact = [.0031,.00151,.00069,.000221];
  const noiseGain = [.011,.022,.031,.049];
  const az = i => i*tau/6 - tau/4;

  function create(sr,seed) {
    let random = (seed|0) || 57;
    function noise() {
      random ^= random<<13; random ^= random>>>17; random ^= random<<5;
      return random/2147483648;
    }
    const modes = Array.from({length:shell.length*2}, (_,i) => {
      const j = i>>1, sign = i%2 ? -1:1;
      const [ratio,split,order,amp,time] = shell[j];
      return {j,order,amp,time,f:root*ratio + sign*.5*split,phi:j*1.37 + i%2*tau/4,
        l:.94+.32*sign,r:.94-.32*sign,x:0,y:0,cs:0,sn:0,loss:0,bow:0,force:0,cap:0};
    });
    const strikes = Array.from({length:5},()=>({v:new Float64Array(modes.length),p:1,w:0,level:0,lp:0,bright:0}));
    const guides = tunings.map((ratio,i)=>({
      ratio, a:az(i), size:Math.ceil(sr/40), buf:new Float64Array(Math.ceil(sr/40)),
      pos:0, delay:0, delta:0, lip:0, air:0, filter:0, v:0, gate:0, pan:.58*Math.cos(az(i))
    }));
    let next=0, pitch=0, wet=0, pressure=0, slides=0, rotor=0, cloud=0;
    let rubbing=0, scrape=0, steam=0, rotorAngle=0, breath=0, hiss=0, damp=0;
    function hit(v,a,r,m,s) {
      const h = strikes[(next++)%strikes.length];
      const energy = v*(.7+.3*v);
      h.w = Math.sqrt(s.pitch)/(sr*contact[m]*(1.1-.22*v));
      h.p=0; h.lp=0; h.bright=.14+.228*m;
      h.level=energy*noiseGain[m];
      for(let i=0;i<modes.length;i++){
        const b=modes[i];
        const radius = b.j===7 ? 1.7-1.43*r :
          b.j===0 ? .63+.37*r : .16+.84*Math.pow(r,.42*b.j);
        const angle = Math.cos(a*b.order+b.phi);
        h.v[i] = energy*b.amp*radius*angle*(m===0?1.19:1);
      }
    }
    function process(L,R,n,s) {
      const dt=n/sr, k=pitch===0?1:1-Math.exp(-dt/.032);
      pressure+=k*(s.c[0]-pressure); slides+=k*(s.c[1]-slides);
      rotor+=k*(s.c[2]-rotor); cloud+=k*(s.c[3]-cloud);
      wet+=k*(s.wet-wet); pitch+=k*(s.pitch-pitch); damp+=k*(s.damp-damp);
      rubbing+=k*(s.rub-rubbing);
      const rim = Math.min(1,Math.max(0,(s.radius-.56)/.44));
      const drive = rubbing*(.27+.85*s.rate)*(1-damp)**2;
      for(let i=0;i<modes.length;i++){
        const b=modes[i], ph=tau*b.f*pitch/sr;
        b.cs=Math.cos(ph); b.sn=Math.sin(ph);
        const grab = s.cloth ? 4.2+12*b.j : 61+3*b.j;
        b.loss=Math.exp(-(1/b.time + damp*grab)/sr);
        const along = Math.cos(b.order*s.angle+b.phi);
        const weight = b.j===0 ? .25+.75*rim :
          b.j===1 ? 1.45-1.02*rim : b.j===2 ? 1-.68*rim :
          b.j===7 ? .85*(1-rim) : .11;
        const strength = drive*weight*(.48+.52*along*along);
        b.bow=(1-Math.exp(-strength*72/sr));
        b.cap=.00000001+(strength*b.amp*1.09)**2;
        b.force=drive*b.amp*weight*along*.0018;
      }
      // A steam distributor rotates across six apertures. A moving bow steers it.
      rotorAngle+=dt*tau*(.014+rotor*rotor*1.29)*Math.min(1,steam*34);
      rotorAngle+=Math.sin(s.angle-rotorAngle)*dt*drive*4;
      const flow = Math.min(1,steam*19);
      for(let i=0;i<6;i++){
        const p=guides[i];
        const aperture=.5+.5*Math.cos(rotorAngle-p.a);
        p.gate=aperture**4+.14*cloud;
        const f=root*p.ratio*pitch*(1+bend[i]*slides)*(1+.014*flow*pressure+.002*cloud*Math.sin(rotorAngle*3+p.a));
        // Damp pipe harmonics in proportion to bore length. Compensate the
        // mouth filter phase at its fundamental in the fractional delay.
        const w=tau*f/sr;
        p.filter=1-Math.exp(-w*(3.5-1.6*cloud));
        const lag=Math.atan2((1-p.filter)*Math.sin(w),1-(1-p.filter)*Math.cos(w));
        const delay=sr/(2*f)-lag/w;
        if(!p.delay) p.delay=delay;
        p.delta=(delay-p.delay)/n;
      }
      const buildup=1-Math.exp(-1/(sr*.038));
      const leak=1-Math.exp(-(1/(.12+cloud*cloud*3.2)+damp*(s.cloth ? 1.8 : 27))/sr);
      const valve=1-Math.exp(-1/(sr*.043));
      const presence=1-.32*pressure;
      for(let j=0;j<n;j++){
        let l=0,r=0,click=0;
        const dust=noise();
        scrape+=.35*(dust-scrape);
        const rosin=dust-scrape;
        for(let q=0;q<strikes.length;q++){
          const h=strikes[q];
          if(h.p>=1) continue;
          const pulse = 1.570796*h.w*Math.sin(Math.PI*h.p);
          h.lp+=h.bright*(dust-h.lp);
          click+=h.level*h.lp*(1-h.p);
          for(let i=0;i<modes.length;i++) modes[i].y+=pulse*h.v[i];
          h.p+=h.w;
        }
        for(let i=0;i<modes.length;i++){
          const b=modes[i];
          let decay=b.loss;
          if(b.bow>1e-10) {
            // Negative friction runs out as shell velocity catches up to the stick.
            const e=b.x*b.x+b.y*b.y;
            decay+=b.bow*(b.cap-e)/(b.cap+e);
          }
          const y=b.y + dust*b.force;
          const x=(b.x*b.cs-y*b.sn)*decay;
          b.y=(y*b.cs+b.x*b.sn)*decay;
          b.x=x;
          l+=b.l*x; r+=b.r*x;
        }
        const dry=(l+r)*.5;
        const pressureIn=.5*(Math.abs(l)+Math.abs(r));
        steam+=(pressureIn-steam)*(pressureIn>steam?buildup:leak);
        const supply=steam/(.062+steam)*(1-damp*(s.cloth ? .44 : .9));
        hiss+=.18*(dust-hiss);
        breath+=.013*(hiss-breath);
        let left=0,right=0;
        for(let i=0;i<6;i++){
          const p=guides[i], buf=p.buf;
          p.delay+=p.delta;
          let pos=p.pos-p.delay;
          if(pos<0) pos+=p.size;
          const idx=pos|0;
          const reflection = buf[idx]+(buf[idx+1<p.size?idx+1:0]-buf[idx])*(pos-idx);
          p.lip+=p.filter*(reflection-p.lip);
          p.v+=valve*(supply*p.gate-p.v);
          const jet=p.v*(.19+1.06*pressure);
          const gain=.955+.055*cloud+.415*jet;
          // Closed end inverts reflected pressure. Jet saturation bounds feedback.
          const x=-gain*p.lip+jet*(.061*dry+.049*(hiss-breath)+.01*noise());
          const wave=x/(1+5.8*x*x);
          buf[p.pos]=wave;
          if(++p.pos===p.size) p.pos=0;
          p.air+=.006*(wave-p.air);
          const out=wave-p.air;
          left+=out*(1-p.pan);right+=out*(1+p.pan);
        }
        const close=click+.009*drive*rosin;
        const direct=1-.31*wet;
        L[j]=direct*(l+close)+wet*.78*presence*left;
        R[j]=direct*(r+close)+wet*.78*presence*right;
      }
    }
    return {hit,process};
  }

  // The drawing is a cutaway. Each brass return tube belongs to one jet.
  function draw(g,s,t,energy){
    const [pressure,slides,rotor,cloud]=s.c;
    const active=energy*s.wet;
    const wheel=t*tau*(.014+rotor*rotor*1.29);
    const arc=(x,y,r,start=0,end=tau)=>{
      g.beginPath(); g.arc(x,y,r,start,end);
    };
    const disk=(x,y,r,fill)=>{arc(x,y,r); g.fillStyle=fill; g.fill()};
    const ring=(r,width,color,start,end)=>{
      arc(0,0,r,start,end); g.strokeStyle=color; g.lineWidth=width; g.stroke();
    };
    const path=(points,color,width)=>{
      g.beginPath(); g.moveTo(points[0],points[1]);
      for(let i=2;i<points.length;i+=2) g.lineTo(points[i],points[i+1]);
      g.strokeStyle=color; g.lineWidth=width; g.stroke();
    };
    const grad=(a,palette)=>{
      palette.forEach((c,i)=>a.addColorStop(i/(palette.length-1),c));return a;
    };
    g.save();g.translate(400,300);g.lineCap='round';g.lineJoin='round';
    const ingot=grad(g.createLinearGradient(-175,-160,180,180),
      ['#473223','#f9dea2','#9d6040','#402720','#dda575','#ffe9cb','#663c24']);
    const brass=grad(g.createLinearGradient(0,-15,0,18),
      ['#3a2421','#b48055','#f7d09b','#7e4b37','#321f1d']);
    const mist=grad(g.createRadialGradient(0,0,0,0,0,1),['#dcfff7ad','#90ffed45','#8ef9ec00']);
    g.save();g.scale(1.28,1);
    disk(0,0,287,grad(g.createRadialGradient(0,0,144,0,0,287),['#1d393e','#112527','#0d171a','#10151b00']));
    ring(255,1,'#86685292'); ring(268,.8,'#569c9152');
    for(let j=0;j<144;j++){
      g.rotate(tau/144);
      path([258,0,j%4===0?265:261,0],j%4===0?'#bba17396':'#9ed8c54a',.8);
    }
    g.restore();
    for(let i=0;i<6;i++){
      g.save();g.rotate(az(i));
      const bendPos=slides*bend[i];
      const span=248+57*Math.abs(Math.cos(az(i)))-49*bendPos;
      const open=(.5+.5*Math.cos(wheel-az(i)))**4;
      const charge=.12+(pressure*.33+active*.55)*open;
      // Parallel brass rails flank a sealed, tapering glass pressure tube.
      for(const side of [-1,1]){
        g.save();g.scale(1,side);
        const line=[178,54,span-37,54,span-21,39,span-21,24];
        path(line,'#2a1c1a',12);path(line,'#916049',8);path(line,'#edc490',2);
        path([201,76,span-51,77,span-33,60],'#355255',4);
        disk(span-37,54,6,'#d9aa7e');disk(span-37,54,3.5,'#402e29');
        g.restore();
      }
      disk(span,0,26,'#392521');disk(span,0,24,brass);disk(span,0,18,'#183130');
      g.fillStyle=brass;g.fillRect(181,-18,span-181,36);
      const tube=grad(g.createLinearGradient(0,-14,0,14),['#163333','#477373','#173536','#0f262a','#447477']);
      g.fillStyle=tube;g.fillRect(190,-14,span-189,28);
      g.fillStyle='#84f4d4';g.globalAlpha=charge;g.fillRect(193,-11,span-193,22);
      g.globalAlpha=1;
      path([199,-9,span,-9],'#d7fff1a0',1.6);
      for(let j=0;j<9;j++){
        const x=201+(span-206)*j/9;
        path([x,13,x,j%3===0?6:10],'#c8f0dc92',.85);
      }
      g.fillStyle=brass;
      g.fillRect(span-10,-19,11,38);g.fillRect(181,-22,14,44);
      disk(span,0,12,'#181c1a');disk(span,0,8,'#30746a');
      g.globalAlpha=charge;disk(span,0,7,'#dbffdc');g.globalAlpha=1;
      for(let j=0;j<6;j++){
        const x=(t*(.09+pressure*.34)+i*.38+j*.167)%1;
        g.globalAlpha=Math.sin(x*Math.PI)*charge;
        disk(201+x*(span-214),Math.sin(8*x+j)*4.2,1.1+j*.21,'#dcffed');
      }
      g.globalAlpha=1;
      for(let j=0;j<12;j++){
        const q=(t*(.086+pressure*.12)+i*.712+j*.083)%1;
        g.save();
        g.translate(span-33-q*53+Math.sin(q*11+i)*11,19+q*98);
        g.rotate(q+1.16);g.scale(12+q*(30+cloud*43),8+q*(14+cloud*25));
        g.globalAlpha=Math.sin(Math.PI*q)*(.12+.7*charge)*(.43+.57*cloud)*s.wet;
        disk(0,0,1,mist);
        g.restore();
      }
      g.restore();
    }
    disk(0,0,202,'#271f1c');ring(199,5,ingot);ring(189,12,'#154849');
    ring(195,1.4,'#926c54');ring(183,1.8,'#f8d9aa');
    for(let i=0;i<72;i++){
      const a=i*tau/72;
      g.globalAlpha=.23+(.59+.18*active)*(.5+.5*Math.cos(a-wheel))**4;
      ring(189,6,'#acffdf',a+.012,a+tau/72-.012);
    }
    g.globalAlpha=1;
    disk(0,0,178,ingot); ring(175,1.3,'#ffd8a3');
    const enamel=grad(g.createRadialGradient(-33,-44,0,0,0,168),
      ['#95c2ac','#43877b','#255d5f','#12373f','#10272d','#245859','#5a9588','#152c32']);
    disk(0,0,168,enamel);
    ring(166,1.9,'#edbe84'); ring(159,.7,'#ecc394a1');ring(146,.8,'#cfab77');
    for(let i=0;i<72;i++){
      g.save();g.rotate(i*tau/72);
      path([146,0,152,5,159,0,152,-5,146,0],'#dda872a2',.86);
      if(i%3===0) disk(152,0,1.65,'#ffe5b5');
      g.restore();
    }
    for(let j=0;j<10;j++){
      const r=46+j*9.5;
      g.beginPath();
      for(let k=0;k<=124;k++){
        const a=tau*k/124;
        const x=r+(.21+energy*4)*Math.sin(2*a-t*3.6+j*.66)*Math.cos(4.5*t+j*.32);
        g.lineTo(x*Math.cos(a),x*Math.sin(a));
      }
      g.strokeStyle=j%2?'#a7fae348':'#91cabc35';g.lineWidth=.86;g.stroke();
    }
    for(let j=0;j<12;j++){
      g.rotate(tau/12);
      g.beginPath();g.moveTo(17,0);g.quadraticCurveTo(43,18,79,0);
      g.quadraticCurveTo(43,-19,17,0);g.strokeStyle='#fcd7a266';g.lineWidth=.93;g.stroke();
    }
    disk(0,0,24,ingot);disk(0,0,20,'#1c4c4d');ring(14,1,'#7cb49f');
    disk(0,0,6,'#e0b87f');
    g.restore();
  }

  register({
    id:'03', name:'Cloud Organ', root, color:'#81dbc3',
    description:'A bronze bowl pumps steam into six stopped flues as a rotating valve opens one throat after another.',
    cue:'Strike once, then move the pistons while the pipes sing. Rub the flank to steer the valve.',
    controls:[
      {name:'Pressure',value:.73,hint:'Push the steam jets past a whisper until the flues sing.'},
      {name:'Pistons',value:.07,hint:'Slide adjacent pipes in opposite directions, stretching a harmonic chord.'},
      {name:'Rotor',value:.41,hint:'Sweep the steam supply slowly or rapidly from pipe to pipe.'},
      {name:'Cloud',value:.4,hint:'Store more steam between notes and soften each flue’s upper harmonics.'}
    ],
    scenes:[
      {name:'Chapel',c:[.66,0,.15,.66]},
      {name:'Spiral rain',c:[.98,.38,.91,.29]},
      {name:'Foghorn',c:[.92,.99,.07,.91]}
    ],
    create,draw
  });
})();

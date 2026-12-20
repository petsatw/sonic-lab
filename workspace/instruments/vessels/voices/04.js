(() => {
  'use strict';
  const TAU = Math.PI * 2, root = 173.4;
  const intervals = [1, 1.5, 1.25, 2, 1.75, 2.5, 2.25, 3];
  const controls = [
    {name:'Iris', value:.74, hint:'Widen the arc of open glass doors. Closed bays still store vibration.'},
    {name:'Bearing', value:.28, hint:'Rotate the opening around the gallery to reveal other panes and stereo positions.'},
    {name:'Cut', value:.5, hint:'Stretch eight near unisons into a just chord at halfway, then high glass harmonics.'},
    {name:'Gallery', value:.55, hint:'Lengthen the route between panes and extend their decay into a cascade.'}
  ];
  const scenes = [
    {name:'Condensation',c:[.95,.42,.04,.05]},
    {name:'Secret door',c:[.06,.75,.51,.78]},
    {name:'Spiral stair',c:[1,.96,.93,.98]}
  ];
  function gate(i, iris, bearing) {
    const d = Math.abs(Math.atan2(Math.sin(TAU*(i/8-bearing)),Math.cos(TAU*(i/8-bearing))));
    const x = Math.max(0, Math.min(1, (.72 + iris*3.08 - d)/.65));
    return x*x*(3-2*x);
  }

  function create(sr,seed) {
    // Each mode is a damped complex rotation. Two perpendicular modes
    // per azimuthal order allow the nodal pattern to beat and turn.
    const count = 33, bowl = 17;
    const arr = () => new Float64Array(count);
    const x=arr(), y=arr(), cs=arr(), sn=arr(), panL=arr(), panR=arr();
    const focus=arr(), traction=arr(), openings=arr(), taps=arr(), drift=arr();
    const ratios=[1,2.682,4.948,7.841,11.202,15.05,19.75,24.31,3.52];
    const weights=[1,.68,.41,.32,.22,.155,.104,.068,.52];
    const life=[3.65,2.2,1.68,1.18,.93,.71,.51,.34,.69];
    const split=[.0041,.0033,.0022,.004,.006,.0028,.0036,.0051,0];
    const bearing=arr(), left=arr(), right=arr(), transmission=arr(), gainStep=arr();
    for (let i=0;i<8;i++) {
      left[i]=Math.cos(i*TAU/8);
      right[i]=Math.sin(i*TAU/8);
    }
    for(let j=0;j<count;j++){
      const i=j>>1;
      bearing[j]=i*1.783+(j%2)*Math.PI/2;
      const p=j<bowl?.42*Math.sin(bearing[j]+.18):.93*left[(j-bowl)>>1];
      panL[j]=Math.sqrt(1-p);
      panR[j]=Math.sqrt(1+p);
    }
    const history=Math.ceil(sr*1.25)+2;
    const force=new Float32Array(history), beamX=new Float32Array(history), beamY=new Float32Array(history);
    const c=controls.map(k=>k.value);
    let head=0, age=history, impulse=0, ix=0, iy=0, knock=0, bright=0;
    let prng=(seed|0)^0x158fb1e, last=0, grain=0, noiseLP=0;
    let wet=1, pitch=1, rub=0, damp=0, speed=.5, radius=1, first=true;
    const knockLoss=Math.exp(-270/sr), ease=1-Math.exp(-1/(sr*.012));
    const width=[.00162,.00082,.00034,.000127];
    function hit(v,a,r,m,s) {
      // Back pressure limits the additional impulse into a ringing shell.
      let stored=0;
      for(let j=0;j<bowl;j++) stored+=x[j]*x[j]+y[j]*y[j];
      const drive=v*(.65+.35*v)/Math.sqrt(1+14*stored);
      const duration=width[m]*(1.23-.37*v);
      for(let j=0;j<bowl;j++) {
        const i=j>>1;
        const f=root*s.pitch*ratios[i];
        const pad=1/Math.sqrt(1+Math.pow(duration*f,4));
        const site=i===8 ? 1.45*(1-r*r) :
          (.23+.77*Math.pow(r,1+.12*i))*Math.cos((i+2)*a+bearing[j]);
        y[j]+=.218*drive*weights[i]*pad*site*(1-.92*s.damp);
      }
      // The striker also drives a travelling mechanical impulse in the rail.
      const k=drive*(.49+.16*m)*(.52+.48*r)*(1-.94*s.damp);
      impulse+=k; ix+=k*Math.cos(a); iy+=k*Math.sin(a);
      knock+=drive*(.008+.004*m); bright=.09+.255*m;
    }
    function process(L,R,n,s) {
      const step=first ? 1 : 1-Math.exp(-n/(sr*.018));
      for(let i=0;i<4;i++) {
        const delta=s.c[i]-c[i];
        c[i]+=step*(i===1 ? delta-Math.round(delta) : delta);
      }
      pitch+=step*(s.pitch-pitch);
      damp+=step*(s.damp-damp);
      speed+=step*(s.rate-speed);
      radius+=step*(s.radius-radius);
      if (first) wet=s.wet;
      const base=TAU*root*pitch/sr, side=Math.max(0,Math.min(1,(1-radius)*2.9));
      const friction=s.rub*(.08+.92*Math.sqrt(speed))*(1-damp);
      const directionX=Math.cos(s.angle), directionY=Math.sin(s.angle);
      let area=0;
      for(let i=0;i<8;i++) {
        openings[i]=gate(i,c[0],c[1]); area+=openings[i]*openings[i];
        const frames=sr*(.005+i*(.003+.148*c[3]*c[3]));
        if (first) taps[i]=frames;
        drift[i]=Math.max(-.8,Math.min(.8,(frames-taps[i])/n));
      }
      const glassMix=.196/Math.sqrt(1+area), coupling=1+.5*c[3];
      for(let i=0;i<8;i++) {
        const target=openings[i]*glassMix*coupling;
        if(first) transmission[i]=target;
        gainStep[i]=(target-transmission[i])/n;
      }
      first=false;
      for(let j=0;j<count;j++) {
        let ratio, loss;
        if(j<bowl){
          const i=j>>1, az=(i+2)*s.angle+bearing[j];
          ratio=ratios[i]*(1+((j%2)-.5)*split[i]);
          loss=1/life[i]+damp*(s.cloth ? 3+5*i : 48+3*i);
          // Sliding friction gives negative resistance until each mode
          // saturates. The shoulder preferentially grips the second pair.
          const affinity=i===0?1-.76*side:i===1?.2+.68*side:
            (.058+.24*speed)*weights[i]*(1+.9*side);
          const amplitude=.159*friction*affinity*(.33+.67*Math.abs(Math.sin(az)));
          focus[j]=amplitude*amplitude;
          traction[j]=friction*(48+48*speed)/(sr*(1+i*.2));
        } else {
          const i=(j-bowl)>>1, upper=(j-bowl)%2;
          ratio=Math.pow(intervals[i],2*c[2])*(1+.0031*Math.sin(i*2.4))*(upper?2.419+i*.019:1);
          loss=(.45+.46*openings[i]+upper*.74)/(.29+2.27*c[3])+
            damp*(s.cloth ? 1.6+upper*7 : 28);
        }
        const omega=Math.min(Math.PI*.97,ratio*base);
        const attenuation=Math.exp(-loss/sr);
        sn[j]=Math.sin(omega)*attenuation;
        cs[j]=Math.cos(omega)*attenuation;
      }
      for(let k=0;k<n;k++) {
        prng^=prng<<13; prng^=prng>>>17; prng^=prng<<5;
        const white=prng/2147483648;
        grain+=.17*(white-grain);
        rub+=ease*(friction-rub); wet+=ease*(s.wet-wet);
        noiseLP+=bright*(white-noiseLP);
        const scrape=rub*(grain-last); last=grain;
        const direct=knock*noiseLP+scrape*.011;
        knock*=knockLoss;
        let l=direct, r=direct, bridge=0;
        for(let j=0;j<bowl;j++) {
          let z=y[j];
          if(traction[j]>0){
            const e=x[j]*x[j]+z*z;
            z+=z*traction[j]*(focus[j]-e)/(focus[j]+e+1e-9)+
              grain*rub*.000135/(1+.2*j);
          }
          const u=x[j]*cs[j]+z*sn[j];
          y[j]=z*cs[j]-x[j]*sn[j]; x[j]=u;
          l+=u*panL[j]; r+=u*panR[j]; bridge+=y[j];
        }
        // One-way strike transport. A rotating contact sends a noisy,
        // directional shear wave. Shell velocity also drives sympathetic modes.
        const pulse=grain*rub*.004+bridge*(3.1/sr);
        force[head]=impulse+pulse;
        beamX[head]=ix+pulse*directionX; beamY[head]=iy+pulse*directionY;
        impulse=ix=iy=0;
        let gl=0,gr=0;
        if(s.damp>.95 && !s.cloth) age=0;
        for(let i=0;i<8;i++) {
          taps[i]+=drift[i];
          transmission[i]+=gainStep[i];
          const pos=head-taps[i], p=pos<0?pos+history:pos, m=p>=history?0:p|0;
          const q=m+1===history?0:m+1, f=p>=history?0:p-m;
          const a=force[m]+.66*(beamX[m]*left[i]+beamY[m]*right[i]);
          const b=force[q]+.66*(beamX[q]*left[i]+beamY[q]*right[i]);
          const excitation=age<taps[i]?0:(a+(b-a)*f)*(1-drift[i]);
          const lower=bowl+i*2;
          for(let j=lower;j<=lower+1;j++){
            const z=y[j]+excitation*(j===lower?1:.27);
            const u=x[j]*cs[j]+z*sn[j];
            y[j]=z*cs[j]-x[j]*sn[j]; x[j]=u;
            gl+=u*transmission[i]*panL[j];
            gr+=u*transmission[i]*panR[j];
          }
        }
        if(++head===history)head=0;
        if(age<history)age++;
        L[k]=l*(1-.41*wet)+gl*wet;
        R[k]=r*(1-.41*wet)+gr*wet;
      }
    }
    return {hit,process};
  }

  function draw(g,s,t,energy) {
    g.save();
    g.translate(400,300);
    const [iris,axis,cut,gallery]=s.c;
    const glow=energy*(1-.8*s.damp);
    function circle(x,y,r,fill,edge,w=1) {
      g.beginPath(); g.arc(x,y,r,0,TAU);
      if(fill){g.fillStyle=fill; g.fill();}
      if(edge){g.lineWidth=w; g.strokeStyle=edge; g.stroke();}
    }
    function shade(grad,stops) {
      for(const [at,ink] of stops)grad.addColorStop(at,ink);
      return grad;
    }
    function sector(r1,r2,a,b,fill,edge,w=1) {
      g.beginPath(); g.arc(0,0,r2,a,b); g.arc(0,0,r1,b,a,true); g.closePath();
      if(fill){ g.fillStyle=fill; g.fill(); }
      if(edge){g.strokeStyle=edge;g.lineWidth=w;g.stroke();}
    }
    function line(x,y,X,Y,ink,w=1) {
      g.strokeStyle=ink; g.lineWidth=w; g.beginPath();
      g.moveTo(x,y); g.lineTo(X,Y); g.stroke();
    }
    const rail=shade(g.createLinearGradient(-200,-180,180,230),
      [[0,'#c9dfd8'],[.19,'#315158'],[.39,'#102f35'],[.72,'#789f9c'],[1,'#254549']]);
    circle(0,0,287,'#081416',rail,3);
    circle(0,0,280,null,'#34545c');
    circle(0,0,272,null,'#447278',1.5);
    circle(0,0,189,'#050d12',rail,5);
    g.save();
    g.globalAlpha=.35+.65*s.wet;
    for(let i=0;i<8;i++) {
      const open=gate(i,iris,axis), delay=i*(.003+.148*gallery*gallery);
      const light=glow*(.5+.5*Math.cos(7*(t-delay)));
      g.save();
      g.rotate(i*TAU/8);
      const floor=shade(g.createLinearGradient(190,0,267,0),[
        [0,'#0c1c21'],[.53,'#16353c'],[.91,'#0b2525'],[1,'#0f141a']]);
      sector(195,269,-.371,.371,floor,'#5e8381',1.3);
      // The two banks of tines shorten with the pane's pitch.
      const length=65/Math.pow(intervals[i],cut);
      for(let j=-4;j<=4;j++){
        g.save();g.rotate(j*.07);
        const x=202+length*(1-.065*Math.abs(j))+light*Math.cos(t*9+j);
        line(201,0,x,0,'#051015',8);
        line(201,0,x,0,`rgba(116,232,228,${.19+.45*open+.34*light})`,5);
        line(201,-1.5,x,-1.5,'#dfede693');
        circle(x,0,1.7,'#fbefc8');
        g.restore();
      }
      // Hinged glass covers slide into the counterclockwise jamb.
      const end=.36-.66*open;
      const pane=shade(g.createLinearGradient(186,-65,260,50),
        [[0,'#9aeae795'],[.29,'#386d76b0'],[.32,'#d4ffffd1'],[.38,'#70b8c098'],
         [.65,'#4b8e9b9e'],[.69,'#d0ffffb7'],[1,'#0f2a2bba']]);
      sector(197,267,-.36,end,pane,'#acdada',1.1);
      sector(196,269,end-.015,end,'#e1efe6','#699e9d');
      sector(195,268,-.39,-.374,rail);
      sector(190,194,-.32,.32,open>.12?'#8ff8dd':'#314849');
      for(const r of [200,260]) circle(r*.93,-r*.364,3.5,'#172127','#e0cba2');
      for(let j=0;j<13;j++) {
        g.rotate(.002);
        const a=-.363+j*.056;
        line(Math.cos(a)*274,Math.sin(a)*274,Math.cos(a)*278,Math.sin(a)*278,'#648783');
      }
      sector(281,284,-.365,-.358+.713*gallery,`rgba(121,250,218,${.29+.64*light})`);
      g.restore();
    }
    g.save();g.rotate(axis*TAU);
    sector(286,292,-.065,.065,'#ddfffb','#456565');
    g.restore();g.restore();
    // Burnished shell and recessed floor.
    const bronze=shade(g.createLinearGradient(-120,-135,110,140),
      [[0,'#e7d7b3'],[.24,'#75482c'],[.49,'#f7e2ad'],[.77,'#8c6948'],[1,'#c3b091']]);
    circle(0,0,179,bronze,'#f0d8a3',1);
    circle(0,0,174,null,'#39281f',1.5);
    const belly=shade(g.createRadialGradient(-16,26,28,0,0,172),[
      [0,'#3a2e29'],[.12,'#534034'],[.26,'#6b4d39'],[.32,'#3e302b'],
      [.55,'#866649'],[.73,'#b38d60'],[.89,'#5d4232'],[1,'#241e1e']]);
    circle(0,0,171,belly,'#ffe8af',1.2);
    const reflection=shade(g.createRadialGradient(80,88,4,65,82,148),[
      [0,'#efdda68e'],[.69,'#8df4e00f'],[1,'#16181928']]);
    circle(0,0,170,reflection);
    for(let ring=0;ring<12;ring++) {
      const rad=73+ring*7.75;
      circle(0,0,rad,null,'#ffd38e21',.85);
      g.save(); g.rotate(ring*1.414);
      for(let j=0;j<44;j++) {
        g.rotate(TAU/44);
        const rough=.5+.5*Math.sin(37*ring+91*j);
        sector(rad,rad+4*rough,-.044,.044,rough>.52?'#ffe1ba13':'#220f131b');
      }
      g.restore();
    }
    circle(0,0,68,null,'#c7a97981',2);
    circle(0,0,63,null,'#231c1c',2);
    for(let j=0;j<8;j++) {
      g.rotate(TAU/8);
      g.beginPath();
      g.moveTo(11,0); g.quadraticCurveTo(36,-23,57,0); g.quadraticCurveTo(36,23,11,0);
      g.strokeStyle='#dbbd8a9d';g.lineWidth=1.1;g.stroke();
      circle(38,0,3,'#86ad9f','#c4ba8a');
    }
    circle(0,0,9,bronze,'#c4a97e',1.5);
    g.globalAlpha=glow;
    for(let i=0;i<8;i++) {
      const a=i*TAU/8;
      const r=163+3*Math.cos(t*6+2*a);
      sector(r,r+2,a-.25,a+.25,'#c9fff99e');
    }
    g.restore();
  }
  register({
    id:'04',name:'Glass Orrery',color:'#83e3d5',root,
    description:'A bronze bowl sends a travelling strike through eight shuttered bays of tuned glass.',
    cue:'Strike the rim in Secret door, then turn Bearing slowly to hear what the closed bays stored.',
    controls,scenes,create,draw
  });
})();

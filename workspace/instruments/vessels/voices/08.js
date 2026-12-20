// Red Lung — an opposed pair of stretched skins, a divided throat, and one bronze shell.
(() => {
  'use strict';
  const tau=2*Math.PI, root=108;
  const mult=[1,2.54,4.64,7.21,10.45,14.82,19.34,25.03,32.08];
  const split=[.61,1.85,2.3,3.14,5.3,6.54,8.7,8.2,12.6];
  const decay=[4.7,3.3,2.9,1.7,1.28,.88,.64,.48,.27];
  const shell=mult.length*2, modes=shell+10;
  const membrane=[1,1.598,2.136,2.308,2.91];
  const permeability=[1,.37,.22,.46,.18], skinShape=[1,.65,.38,.47,.24];
  const malletTime=[.0029,.00152,.00084,.000245];
  const saturate=x=>x/Math.sqrt(1+x*x);
  function create(sr,seed){
    let rng=seed|1;
    function noise(){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return rng/2147483648}
    const a=()=>new Float64Array(modes);
    const x=a(),y=a(),cs=a(),sn=a(),gL=a(),gR=a(),contact=a(),target=a(),inc=a();
    const length=Math.ceil(sr*.003)+2;
    const kicks=new Float64Array(length*modes);
    let pos=0,press=0,wet=0,damp=0,tension=0,joint=0,growl=0,mouth=0,pitch=1,first=true;
    let air=0,smear=0,level=0,fx=0,fy=0,hx=0,hy=0,dc=0;
    const relax=1-Math.exp(-1/(sr*.027)), envelope=1-Math.exp(-1/(sr*.03));
    for(let i=0;i<shell;i++){
      const pan=.42*Math.sin(i*2.59);
      gL[i]=Math.sqrt(1-pan);gR[i]=Math.sqrt(1+pan);
    }
    function hit(v,angle,r,m){
      const duration=Math.round(malletTime[m]*sr*(1.14-.27*v)), force=.228*v*(.65+.35*v);
      const azimuth=angle+noise()*.009;
      for(let i=0;i<shell;i++){
        const k=i>>1,theta=(k+2)*azimuth+.74*k;
        const shape=.38+.62*Math.cos((1-r)*(1.12+.38*k)*Math.PI);
        target[i]=force*(i%2?Math.sin(theta):Math.cos(theta))*shape/(1+.56*k);
      }
      for(let k=0;k<5;k++){
        const f=(1.2-.55*r)*force*skinShape[k]*Math.cos(azimuth*k);
        target[shell+2*k]=f;target[shell+2*k+1]=-.31*f;
      }
      for(let j=0;j<duration;j++){
        const pulse=(1-Math.cos(tau*(j+.5)/duration))/duration;
        const off=((pos+j)%length)*modes;
        for(let i=0;i<modes;i++)kicks[off+i]+=pulse*target[i];
      }
    }
    function process(L,R,n,s){
      const ease=first?1:1-Math.exp(-n/(sr*.026));
      first=false;
      tension+=ease*(s.c[0]-tension);joint+=ease*(s.c[1]-joint);
      growl+=ease*(s.c[2]-growl);mouth+=ease*(s.c[3]-mouth);pitch+=ease*(s.pitch-pitch);
      damp+=ease*(s.damp-damp);
      const hz=root*pitch,scale=tau/sr;
      const thickness=s.cloth?6:35;
      const freq=hz*(.39+.82*tension)*(1+Math.min(.12,level*.27));
      for(let i=0;i<modes;i++){
        const k=i<shell?i>>1:(i-shell)>>1;
        const f=i<shell?hz*mult[k]+(i%2-.5)*split[k]*pitch:
          freq*membrane[k]*(i%2?1.01+.1*joint:1);
        const loss=i<shell?1/decay[k]+damp*thickness*(1+k*(s.cloth?.57:.09)):
          .8+.35*k+damp*(s.cloth?3:15);
        const amp=Math.exp(-loss/sr);
        cs[i]=amp*Math.cos(scale*f);sn[i]=amp*Math.sin(scale*f);
        if(i<shell){
          const theta=s.angle*(k+2)+.74*k;
          const rim=Math.min(1,Math.max(0,(s.radius-.5)*2));
          const weight=k===0?.24+.73*rim:k===1?.89-.56*rim:k===2?.92-.78*rim:.55/(k-1);
          const targetValue=weight*(i%2?Math.sin(theta):Math.cos(theta));
          inc[i]=(targetValue-contact[i])/n;
        }
      }
      // A lossless Givens turn between the two skins converts the seam's
      // permeability to mode splitting. Opposite sides radiate out of phase.
      const turn=scale*(.23+15*joint*joint)*pitch;
      const co=Math.cos(turn),si=Math.sin(turn);
      const f1=220+705*mouth*mouth, f2=715+1540*(1-mouth);
      const q1=Math.exp(-scale*f1/14),q2=Math.exp(-scale*f2/19);
      const c1=q1*Math.cos(scale*f1),s1=q1*Math.sin(scale*f1);
      const c2=q2*Math.cos(scale*f2),s2=q2*Math.sin(scale*f2);
      const rubSpeed=.18+.82*s.rate;
      for(let j=0;j<n;j++){
        const off=pos*modes;
        if(++pos===length)pos=0;
        wet+=(s.wet-wet)*relax;press+=(s.rub-press)*relax;
        let velocity=0;
        for(let i=0;i<shell;i++){
          contact[i]+=inc[i];
          velocity+=contact[i]*x[i];
        }
        // The stick supplies power only within the slip region. At higher
        // velocity the resistance becomes positive again.
        const grain=noise();
        smear+=.23*(grain-smear);
        const speed=velocity/(.032+.097*rubSpeed);
        const friction=Math.sqrt(press)*(1-damp)*(.66+rubSpeed)*(.31*smear+85*velocity*(1-speed*speed)/(1+speed*speed))/sr;
        let l=0,r=0;
        for(let i=0;i<shell;i++){
          const u=x[i]+kicks[off+i]+friction*contact[i],w=y[i];
          kicks[off+i]=0;
          x[i]=cs[i]*u-sn[i]*w;y[i]=sn[i]*u+cs[i]*w;
          l+=x[i]*gL[i];r+=x[i]*gR[i];
        }
        // The shell base compresses the skins. Gain is bounded even when a
        // membrane crosses a shell resonance during a long pressure stroke.
        const drive=4*saturate(2.4*(l+r)+0.08*friction*sr*(1-damp))/sr;
        let top=0,bottom=0;
        for(let i=shell;i<modes;i+=2){
          const k=(i-shell)>>1;
          const u=x[i]+kicks[off+i]+drive*permeability[k],w=y[i];
          const v=x[i+1]+kicks[off+i+1],z=y[i+1];
          kicks[off+i]=kicks[off+i+1]=0;
          const tx=cs[i]*u-sn[i]*w,ty=sn[i]*u+cs[i]*w;
          const bx=cs[i+1]*v-sn[i+1]*z,by=sn[i+1]*v+cs[i+1]*z;
          x[i]=co*tx-si*bx;y[i]=co*ty-si*by;
          x[i+1]=si*tx+co*bx;y[i+1]=si*ty+co*by;
          top+=x[i];bottom+=x[i+1];
        }
        const p=top-bottom+.09*(l+r);
        level+=envelope*(Math.abs(p)-level);
        const chest=saturate(1.8*p), rasp=saturate((2+growl*46)*p);
        air+=.45*(rasp-air);
        const valve=air-.43*chest+growl*level*grain*.08;
        const ax=c1*fx-s1*fy+(1-q1)*valve,az=c2*hx-s2*hy+(1-q2)*valve;
        fy=s1*fx+c1*fy;fx=ax;hy=s2*hx+c2*hy;hx=az;
        const throat=growl*(1.52*fx+1.16*hx+.025*air);
        const mid=.48*chest+throat;
        dc+=.001*(mid-dc);
        const side=.095*saturate(3*(top+bottom))+.44*growl*hx;
        L[j]=.94*saturate(.83*(l*(1-wet*.36)+wet*(mid-dc+side)));
        R[j]=.94*saturate(.83*(r*(1-wet*.36)+wet*(mid-dc-side)));
      }
    }
    return {hit,process};
  }
  register({id:'08',name:'Red Lung',color:'#ff9b82',root,
    description:'Two stretched skins breathe against each other under a bronze bowl, driving a throat that turns bass into vowels.',
    cue:'Hold the side, raise Snarl, then sweep the Throat slowly to make the skins speak.',
    controls:[
      {name:'Tension',value:.36,hint:'Stretch both skins from a low thud into the bowl’s pitch.'},
      {name:'Seam',value:.23,hint:'Open the air seam to pass motion between the skins.'},
      {name:'Snarl',value:.55,hint:'Push the throat valve into a rasp.'},
      {name:'Throat',value:.34,hint:'Reshape two resonant cavities to change the vowel.'}
    ],
    scenes:[
      {name:'Below the ribs',c:[.05,.09,.08,.07]},
      {name:'Split tongue',c:[.57,.88,.73,.89]},
      {name:'Red choir',c:[.74,.33,.99,.13]}
    ],
    create,draw
  });
  function draw(g,s,t,energy){
    g.save();
    g.translate(400,300);
    const [taut,seam,snarl,throat]=s.c;
    const lift=energy*(1-.58*taut)*s.wet;
    const color=(gradient,stops)=>{for(const [p,c] of stops)gradient.addColorStop(p,c);return gradient};
    function disc(r,paint,x=0,y=0){
      g.fillStyle=paint;g.beginPath();g.arc(x,y,r,0,tau);g.fill();
    }
    function ring(r,c,w=1,x=0,y=0){
      g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.arc(x,y,r,0,tau);g.stroke();
    }
    function oval(x,y,w,h,c){
      g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,0,0,tau);g.fill();
    }
    const metal=color(g.createLinearGradient(-177,-50,177,50),[
      [0,'#51362f'],[.08,'#ffd2a4'],[.24,'#945436'],[.39,'#402923'],
      [.61,'#ab6648'],[.81,'#ffe2b1'],[.95,'#a9643e'],[1,'#633c31']]);
    const leather=color(g.createRadialGradient(-50,-54,5,0,0,283),[
      [0,'#a84c3c'],[.67,'#4c272b'],[.82,'#ae5244'],[.95,'#67332f'],[1,'#2c1d21']]);
    disc(286,'#090e13');disc(280,metal);disc(273,leather);
    ring(276,'#f3cda3aa',1.7);ring(270,'#170f13',2);
    for(let j=0;j<2;j++){
      g.save();
      g.scale(j===0?1:-1,1);
      const swing=lift*Math.sin(7*t+j*(.4+seam*2.7));
      // A calfskin bellows held in a horseshoe of curved ribs.
      g.beginPath();
      g.moveTo(12,-241);g.bezierCurveTo(169,-313,334,-200,337+12*swing,-50);
      g.bezierCurveTo(353+12*swing,104,228,250,7,264);g.lineTo(12,-241);
      const skin=color(g.createRadialGradient(228+16*swing,-20,12,193,0,259),
        [[0,'#d4735f'],[.33,'#a34f42'],[.57,'#6d3331'],[.89,'#391e20'],[1,'#1a1318']]);
      g.fillStyle=skin;g.fill();g.lineWidth=9;g.strokeStyle='#241d20';g.stroke();
      g.lineWidth=3;g.strokeStyle=metal;g.stroke();
      g.save();g.clip();
      for(let i=0;i<12;i++){
        const y=-222+39*i;
        const tip=y+Math.sin(i*.9)*12+18*swing;
        g.beginPath();g.moveTo(110,y*.66);g.bezierCurveTo(225,y*1.1,273+22*swing,tip-32,366,tip);
        g.strokeStyle='#291a20a0';g.lineWidth=14-6*taut;g.stroke();
        g.strokeStyle='#f3aa80a0';g.lineWidth=3+3*taut;g.stroke();
        g.strokeStyle='#ffdcb1';g.lineWidth=1;g.stroke();
      }
      g.restore();
      // Two opposing slots reveal the changes in resonant throat volume.
      const gap=13+24*(j?throat:1-throat);
      const stretch=1+.12*swing;
      oval(257,0,48,102,metal);oval(257,0,44,98,'#442627');
      oval(257,0,gap,89*stretch,'#110f14');
      const glow=color(g.createLinearGradient(257,-70,257,70),[
        [0,'#401012'],[.45,'#ffb27b'],[1,'#6f1c1a']]);
      g.globalAlpha=.13+.86*lift*snarl;
      oval(257,0,.86*gap,(49+30*snarl)*stretch,glow);
      g.globalAlpha=1;
      for(let i=-3;i<=3;i++){
        const y=19*i,w=46*Math.sqrt(1-y*y/10000);
        g.beginPath();g.moveTo(257-w,y);g.quadraticCurveTo(257,y-7+3*swing,257+w,y);
        g.strokeStyle=metal;g.lineWidth=3;g.stroke();
      }
      g.restore();
    }
    for(let j=0;j<2;j++){
      g.save();g.rotate(j*Math.PI);
      oval(0,-231,42,38,metal);oval(0,-231,36,32,'#2a191c');
      oval(0,-231,4+27*seam,27,'#110e12');
      for(let i=-2;i<=2;i++)oval(i*10,-231,1.6,25-Math.abs(i)*3,'#eab38a');
      g.restore();
    }
    ring(195,'#1a151a',20);ring(202,metal,5);
    for(let j=0;j<48;j++){
      g.save();g.rotate(tau*j/48);
      const end=taut*22+208;
      g.beginPath();g.moveTo(-8,-185);g.lineTo(0,-end);g.lineTo(8,-185);
      g.strokeStyle=j%2?'#e9c29a':'#b77e64';g.lineWidth=2;g.stroke();
      disc(4,'#20171a',0,-end);disc(2,'#fcd5aa',0,-end);g.restore();
    }
    disc(185,'#251d20');disc(179,metal);
    const bronze=color(g.createRadialGradient(-18,33,10,0,0,169),[
      [0,'#301e21'],[.18,'#754735'],[.37,'#b87951'],[.59,'#85513b'],
      [.79,'#5b3128'],[.92,'#331f20'],[1,'#190f14']]);
    disc(169,bronze);ring(177,'#ffdcad',1.6);ring(170,'#ee965b',1.6);
    for(let i=0;i<25;i++)ring(49+i*4.7,i%2?'#edbd851f':'#3319273a',1.1);
    for(let i=0;i<60;i++){
      g.save();g.rotate(tau*i/60);
      oval(0,-150,3,i%5===0?12:6,'#e1a17155');
      if(i%5===0){
        ring(7,'#ebbb8d70',1,0,-122);disc(3,'#2e192288',0,-122);
        g.beginPath();g.moveTo(0,-52);g.quadraticCurveTo(-34,-76,0,-111);
        g.quadraticCurveTo(34,-76,0,-52);g.strokeStyle='#ffdfb560';g.lineWidth=1.2;g.stroke();
      }
      g.restore();
    }
    ring(48,metal,4);disc(38,metal);disc(31,'#3d2524');
    for(let i=0;i<6;i++){
      g.rotate(tau/6);oval(0,-18,4,10,'#ebc290');
    }
    disc(6,'#ffda9f');
    g.globalAlpha=lift*.67;
    ring(159+Math.sin(13*t)*6,'#ffc28d',1.8);
    g.restore();
  }

})();

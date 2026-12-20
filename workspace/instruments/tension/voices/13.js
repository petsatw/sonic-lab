// Sunspine. A bowed S curve between four rotating optical shutters.
(() => {
  'use strict';
  const pi=Math.PI,tau=2*pi,root=176;
  // A low longitudinal support at the reference pitch, with a localized
  // transverse singing mode at the third harmonic. The other waves can
  // escape to the handle and tip, and die away much faster.
  const ratio=[3,1,1.71,2.56,3.23,4.87,6,7.16,8.95,11.2,13.42,17.1,22.63,28.32,33.21];
  const weight=[1,.41,.29,.23,.17,.23,.22,.209,.13,.13,.15,.10,.087,.07,.06];
  const loss=[.68,2.7,5.3,8.7,12.8,8.6,6.1,4.45,8.5,11.1,6.23,18.2,31.4,43,50.1];
  const gears=[1,-1,1.5,-.5],N=ratio.length;
  function site(i,u,depth) {
    if(!i){
      const distance=(u-.52)*3.65;
      return (.38+.62*Math.exp(-distance*distance))*(.83+.17*depth);
    }
    if(i===1)return .42+.58*Math.sin(pi*u);
    return Math.sin(pi*(1.2+i*.74)*u+i*.96)*(.8+.2*Math.sin(4*depth+i));
  }
  function create(sr,seed){
    let word=(seed|0)||733;
    function noise(){word^=word<<13;word^=word>>>17;word^=word<<5;return word/2147483648}
    const vector=(n=N)=>new Float64Array(n);
    const x=vector(),v=vector(),cs=vector(),sn=vector(),pan=vector(),drive=vector(),target=vector(),contact=vector();
    for(let i=0;i<N;i++)pan[i]=.31*Math.sin(i*4.95+.18);
    // Four stereo-spread optical paths carry quadrature copies of the flexural motion.
    const times=[.07981,.12941,.1961,.31249];
    const lines=times.map(time=>vector(2*Math.round(time*sr))),where=new Int32Array(4);
    const re=vector(4),im=vector(4),pc=vector(4),ps=vector(4),cx=vector(4),sx=vector(4);
    pc.fill(1);
    const len=Math.ceil(.035*sr),queue=vector(len*(N+1));
    let tick=0,wet=0,pressure=0,damp=0,tempo=0,depth=.5,u=.5,pitch=0;
    let tilt=0,shiver=0,shift=0,memory=0,flutter=0,whorl=0,flex=0,speed=0;
    let rattle=0,kick=0,swipe=0,flap=0,zTwist=0,z0=0,z1=0;
    let scrape=0,low=0,dcL=0,dcR=0,last=0;
    let hold=0,drift=0,scoop=0,shimmer=0,grip=0,travel=.5;
    function hit(force,a,r,m,s){
      const point=.5+a/tau,slap=m!==0;
      let energy=0;
      for(let i=0;i<N;i++)energy+=x[i]*x[i]+v[i]*v[i];
      const impact=force*(.73+.27*force)*(1-.84*s.damp)/Math.sqrt(1+13*energy);
      // Broad palm contact launches the low mode, then the blade snaps back.
      speed+=(slap?2.1:.37)*impact;shimmer=Math.min(1,shimmer+impact);
      if(slap){
        kick+=impact;flap+=.20*impact;swipe+=impact*.3;rattle+=impact*.145;
      }
      const radius=slap?.00172-.00088*r:.00056-.00039*r;
      const duration=Math.ceil(radius*sr),lag=Math.round(sr*(.022-.005*force+.006*point));
      for(let i=0;i<N;i++){
        // A strike by a clamp throws more energy into the short waves.
        const edge=Math.pow(Math.abs(2*point-1),1.55);
        const shape=site(i,point,r)*(i===0?1:1+edge*(slap?.53:1.16));
        const tint=slap?1.37/(1+.24*i):(.95+.12*r)/(1+.12*i*(1-r));
        contact[i]=shape*weight[i]*impact*.397*tint;
        // Edge torque excites a pair of higher flexural modes even at a node.
        if((i===1||i===2)&&!slap)contact[i]+=impact*edge*(i===1?.063:-.088)*(point<.5?-1:1);
      }
      for(let h=0;h<duration;h++){
        const p=1-Math.cos(tau*(h+.5)/duration),offset=((tick+h)%len)*(N+1);
        for(let i=0;i<N;i++)queue[offset+i]+=p*contact[i]/duration;
        queue[offset+N]+=p*impact*noise()*(slap?.016:.036);
      }
      if(slap){
        const count=Math.ceil(sr*.00039);
        for(let h=0;h<count;h++){
          const p=1-Math.cos(tau*(h+.5)/count),offset=((tick+lag+h)%len)*(N+1);
          for(let i=0;i<N;i++)
            queue[offset+i]+=p*weight[i]*site(i,.05+.84*point,1-r)*impact*(i===0?.013:-.27)/count;
          queue[offset+N]+=p*impact*noise()*.051;
        }
      }
    }
    const fb=Math.exp(-28/sr),sb=Math.exp(-88/sr),kb=Math.exp(-20/sr),rb=Math.exp(-35/sr);
    const lp=1-Math.exp(-tau*1810/sr),dc=1-Math.exp(-tau*22/sr);
    function process(L,R,n,s){
      const dt=n/sr,first=!pitch,follow=first?1:1-Math.exp(-dt/.017);
      const glide=first?1:1-Math.exp(-dt/.042);
      pitch+=glide*(s.pitch-pitch);
      wet+=follow*(s.wet-wet);damp+=follow*(s.damp-damp);
      pressure+=follow*(s.rub-pressure);tempo+=follow*(s.rate-tempo);
      depth+=follow*(s.radius-depth);u+=follow*(.5+s.angle/tau-u);
      tilt+=glide*(s.c[0]-tilt);shiver+=follow*(s.c[1]-shiver);
      shift+=glide*(s.c[2]-shift);memory+=follow*(s.c[3]-memory);
      const bow=pressure*(.3+.7*Math.sqrt(tempo))*(1-damp);
      // Slowly develop the player's rocking hand. Moving the bow shifts
      // the point of inflection, with a lag due to the inertia of the tip.
      travel+=(u-travel)*(1-Math.exp(-dt/.082));
      hold+=(bow-hold)*(1-Math.exp(-dt/(bow>hold?.25:.31)));
      shimmer*=Math.exp(-dt*1.26);
      drift+=(noise()-drift)*(1-Math.exp(-dt/.18));
      flutter=(flutter+tau*dt*(4.25+1.35*tempo+.29*Math.sin(whorl)+1.2*drift))%tau;
      whorl=(whorl+tau*dt*.81)%tau;
      const pulse=Math.sin(flutter+.16*Math.sin(whorl));
      const natural=(.039*hold+.009*shimmer)*pulse+.069*hold*drift+.007*hold*Math.sin(whorl*.73);
      speed-=dt*(38*speed+1340*flex);
      flex+=dt*speed;
      const bend=(tilt-.5)*.59+shiver*shiver*(.09*pulse+.024*Math.sin(whorl));
      const detune=natural+wet*bend+flex*1.6-.16*kick;
      // Catch just below the resting note, then lock the bend into place.
      grip+=(bow-grip)*(1-Math.exp(-dt/.123));
      scoop+=((.395*(travel-.5)+.19*(depth-.5))*grip-.32*Math.max(0,bow-grip)-scoop)*(1-Math.exp(-dt/.048));
      const f0=root*pitch*2**(detune+scoop);
      const touch=damp*(s.cloth?3.1:48);
      const center=site(0,u,depth);
      const bite=bow*(.4+.76*depth)*(1+.55*(1-center));
      const song=bow*(.286+.04*tempo)*(.46+.54*center)*(1+.26*drift+.059*pulse);
      for(let i=0;i<N;i++){
        const hz=f0*ratio[i]*(1+wet*(tilt-.5)*.037*Math.log2(ratio[i]));
        const phase=tau*Math.min(.453,hz/sr);
        const d=Math.exp(-(loss[i]+touch*(1+i*(s.cloth?1.13:.1)))/sr);
        cs[i]=Math.cos(phase)*d;sn[i]=Math.sin(phase)*d;
        const spot=site(i,u,depth);
        // The hair entrains the trapped mode and a trace of support vibration.
        // Everything else is driven by the stochastic release of the hair.
        const amp=i===0?song:i===1?.134*song*spot:0;
        target[i]=amp*amp;
        drive[i]=i<2?(47+58*bow+23*tempo)*Math.min(1,10*bow)*Math.min(1,Math.max(0,1+15*(bow-grip)))/(sr*(1+.31*i)):0;
        contact[i]=spot*weight[i]*bite*(i===0?.00149:.00106);
      }
      for(let i=0;i<4;i++){
        const ph=tau*root*pitch*gears[i]*shift*shift*2/sr;
        cx[i]=Math.cos(ph);sx[i]=Math.sin(ph);
      }
      // A palm drives a very low torsional slap and a short rattle along the clamp.
      const ph=tau*root*pitch*(.54+.26*Math.min(1,kick))/sr;
      const flapC=Math.cos(ph)*fb,flapS=Math.sin(ph)*fb;
      const refl=(.11+.815*memory)*(1-.94*damp),mix=.10+.59*memory,fade=.88-.51*wet*mix;
      for(let k=0;k<n;k++){
        const index=tick*(N+1),grain=noise();low+=lp*(grain-low);
        scrape+=.28*(low-last-scrape);last=low;
        z0+=.71*(grain-z0);z1+=.29*(z0-z1);
        const bridge=z1*swipe+(z0-z1)*rattle+flap;
        const oldFlap=flap;
        flap=flap*flapC+zTwist*flapS;zTwist=zTwist*flapC-oldFlap*flapS;
        kick*=kb;rattle*=rb;swipe*=sb;
        const dust=bridge+bite*(.033+.083*depth+.11*Math.max(0,bow-grip))*scrape+queue[index+N];queue[index+N]=0;
        let l=dust,r=dust,a=0,b=0;
        for(let i=0;i<N;i++){
          const px=x[i],pv=v[i],power=px*px+pv*pv;
          const hair=i===6?x[0]*v[0]*bite*.0023:0;
          const z=pv+queue[index+i]+low*contact[i]+hair+drive[i]*pv*(target[i]-power)/(target[i]+power+1e-10);
          queue[index+i]=0;
          const nx=cs[i]*px+sn[i]*z,nv=cs[i]*z-sn[i]*px;
          x[i]=nx;v[i]=nv;l+=nx*(1-pan[i]);r+=nx*(1+pan[i]);
          a+=nx;b+=nv;
        }
        if(++tick===len)tick=0;
        let sumR=0,sumI=0,front=0,back=0;
        for(let i=0;i<4;i++){
          const line=lines[i],j=where[i],x0=line[j],x1=line[j+1];
          re[i]=x0*pc[i]-x1*ps[i];im[i]=x1*pc[i]+x0*ps[i];
          const rot=pc[i]*cx[i]-ps[i]*sx[i];ps[i]=ps[i]*cx[i]+pc[i]*sx[i];pc[i]=rot;
          sumR+=re[i];sumI+=im[i];
          if(i&1)back+=re[i];else front+=re[i];
        }
        // A lossless reflection matrix spreads each return to the other shutters.
        for(let i=0;i<4;i++){
          const line=lines[i],j=where[i],sign=i===3?-.31:.31;
          const q=a*sign+refl*(re[i]-.5*sumR),z=b*sign+refl*(im[i]-.5*sumI);
          const soft=1/Math.sqrt(1+3*(q*q+z*z));
          line[j]=q*soft;line[j+1]=z*soft;where[i]=j+2===line.length?0:j+2;
        }
        dcL+=dc*(front-dcL);dcR+=dc*(back-dcR);
        l=l*fade+wet*mix*(front-dcL+.29*(back-dcR));
        r=r*fade+wet*mix*(back-dcR+.29*(front-dcL));
        L[k]=l/Math.sqrt(1+1.1*l*l);R[k]=r/Math.sqrt(1+1.1*r*r);
      }
    }
    return {hit,process};
  }
  register({
    id:'13',name:'Sunspine',color:'#f5c875',root,pluck:'Strike',
    description:'An S-bent spring steel blade drives four optical shutters that return shifting copies of its song.',
    cue:'Start at the left clamp, bow toward the middle and rock across the edge to bend the note. Lift and let it sing.',
    controls:[
      {name:'Arch',value:.5,hint:'Bend the two clamps in opposite directions to slide the trapped tone.'},
      {name:'Tremor',value:.18,hint:'Set the rocking depth of the spring supports.'},
      {name:'Shutters',value:.32,hint:'Spin four mirrors at different rates to split each reflection in pitch.'},
      {name:'Afterglow',value:.49,hint:'Feed reflected motion back around the optical chamber.'}
    ],
    scenes:[
      {name:'Silver thread',c:[.65,.043,.078,.40]},
      {name:'Sun dogs',c:[.5,.49,.866,.92]},
      {name:'Afterimage',c:[.77,.87,.91,.99]}
    ],
    create,draw
  });
  function draw(g,s,t,energy){
    g.save();
    const [arch,rock,spin,returning]=s.c;
    const tilt=(arch-.5)*2,sway=Math.sin(t*tau*(4.15+1.41*s.rate));
    const light=energy*s.wet,bend=33+23*tilt+rock*light*sway*12;
    function path(x,y,toX,toY,tint,width=1){
      g.beginPath();g.moveTo(x,y);g.lineTo(toX,toY);g.strokeStyle=tint;g.lineWidth=width;g.stroke();
    }
    function disc(x,y,r,fill){
      g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=fill;g.fill();
    }
    function gradient(k,colors){colors.forEach((c,i)=>k.addColorStop(i/(colors.length-1),c));return k}
    function brass(x,y,r){
      return gradient(g.createLinearGradient(x-r,y-r,x+r,y+r),['#644130','#f7e5bd','#b77243','#483435','#e1aa68','#72432b']);
    }
    function shutter(x,y,i){
      g.save();g.translate(x,y);
      const outer=99,run=t*(.14+spin*spin*3.87)*gears[i]+i*.45;
      disc(0,0,outer+11,'#080f15');disc(0,0,outer+8,brass(0,0,outer));
      disc(0,0,outer+5,'#1f242b');disc(0,0,outer,'#10151a');
      disc(0,0,94,gradient(g.createRadialGradient(0,0,3,0,0,96),['#ffedbf','#cc8245','#653f2e','#161b20']));
      for(let j=0;j<72;j++){
        const u=j*tau/72,a=outer-(j%6?4:9);
        path(a*Math.cos(u),a*Math.sin(u),outer*Math.cos(u),outer*Math.sin(u),j%6?'#7c6c54':'#f6ca83');
      }
      g.rotate(run);
      const tint=brass(0,0,86);
      for(let j=0;j<16;j++){
        g.rotate(tau/16);
        g.beginPath();g.moveTo(18,-8);g.quadraticCurveTo(60,-25,88,-5);
        g.lineTo(89,15);g.quadraticCurveTo(65,-7,19,3);g.closePath();
        g.fillStyle=tint;g.fill();g.strokeStyle='#3b252599';g.stroke();
      }
      disc(0,0,30,'#0c141d');disc(0,0,26,tint);
      disc(0,0,22,gradient(g.createRadialGradient(-4,-6,1,0,0,23),['#ffecb7','#be6036','#542922','#1f171a']));
      g.globalAlpha=light;
      disc(0,0,88,gradient(g.createRadialGradient(0,0,4,0,0,88),['#fffecd','#ffb52270','#ff8b0000']));
      g.restore();
    }
    g.fillStyle=gradient(g.createLinearGradient(0,52,0,548),['#171d24','#352c28','#131a22']);
    g.beginPath();g.moveTo(50,295);g.lineTo(170,91);g.quadraticCurveTo(207,42,262,42);
    g.lineTo(538,42);g.quadraticCurveTo(593,42,630,91);g.lineTo(750,295);g.lineTo(630,509);
    g.quadraticCurveTo(596,558,538,558);g.lineTo(262,558);g.quadraticCurveTo(207,558,170,509);g.closePath();
    g.fill();g.strokeStyle='#8e6b4e';g.lineWidth=1.7;g.stroke();
    for(let j=0;j<4;j++){
      const x=256+288*(j&1),y=163+274*(j>>1);
      for(let q=0;q<3;q++){
        const off=(q-1)*15;
        path(x+off,y,800-x+off,y,'#4a3730',9);
        path(x+off,y,800-x+off,y,'#a87d56',2.2);
      }
      shutter(x,y,j);
      g.save();g.globalAlpha=.28+light*.65;
      g.beginPath();g.moveTo(x,y);g.lineTo(400-36-150*returning,300);
      g.lineTo(400+36+150*returning,300);g.closePath();
      g.fillStyle=gradient(g.createLinearGradient(x,y,x,300),['#ffbe7499','#ffbe7400']);g.fill();
      g.restore();
    }
    function center(u){return 300+bend*Math.sin(tau*u)+energy*5*Math.sin(pi*u)*Math.sin(t*33+u*10)}
    function blade(z){
      const width=(u)=>23+24*(1-u)+7*Math.sin(u*pi);
      g.beginPath();
      for(let j=0;j<=96;j++){
        const u=j/96,x=100+600*u,y=center(u)+z-width(u);
        if(j===0)g.moveTo(x,y);else g.lineTo(x,y);
      }
      for(let j=96;j>=0;j--){const u=j/96;g.lineTo(100+600*u,center(u)+z+width(u))}
      g.closePath();
    }
    blade(9);g.fillStyle='#080d14';g.fill();
    blade(4);g.fillStyle='#51616d';g.fill();
    blade(0);
    g.fillStyle=gradient(g.createLinearGradient(120,357,651,217),['#4d5c64','#d9e5e8','#7c8b9a','#323f52','#aebbc6','#f3e8cb','#515b66']);
    g.fill();g.strokeStyle='#ebd6af';g.lineWidth=1.4;g.stroke();
    g.save();g.clip();
    for(let i=0;i<47;i++){
      const y=214+(i*29%47)*3.8;
      path(100,y,700,y-13,(i%2?'#fff5cf21':'#12122138'),.6);
    }
    for(let j=0;j<80;j++){
      const u=j/80,px=100+600*u,cy=center(u),d=23+24*(1-u)+7*Math.sin(pi*u);
      path(px,cy+d,px+3,cy+d-6,'#0b131c',3);
    }
    const contact=400+s.angle*300/pi;
    g.globalAlpha=energy;
    g.fillStyle=gradient(g.createLinearGradient(contact-120,0,contact+120,0),['#ffbf4200','#fff9bcaa','#ffbf4200']);
    g.fillRect(contact-120,180,240,240);g.restore();
    for(const x of [89,711]){
      g.save();g.translate(x,300);g.rotate(.12+.16*tilt);
      const shade=brass(0,0,55);
      g.fillStyle='#080b0e';g.fillRect(-42,-70,84,140);
      g.fillStyle=shade;g.fillRect(-39,-67,78,134);g.fillStyle='#352629';g.fillRect(-31,-60,62,120);
      for(let j=0;j<8;j++)path(-29,-40+j*11,29,-40+j*11,'#754d38',5);
      g.fillStyle=shade;g.fillRect(-12,-63,24,126);
      for(const y of [-46,46]){
        disc(0,y,11,'#17191d');disc(0,y,8,shade);path(-5,y+2,5,y-2,'#312524',2);
      }
      g.restore();
    }
    g.restore();
  }
})();

(()=>{
  'use strict';
  const pi=Math.PI,tau=2*pi,unit=x=>Math.max(0,Math.min(1,x));
  const controls=[
    {name:'Bore',value:.50,hint:'Sink the shaft under the dune to pull the pressure note downward.'},
    {name:'Sieve',value:.54,hint:'Open the pores of the stone to let brighter grains reach the shaft.'},
    {name:'Fault',value:.67,hint:'Split the pressure column into two paths of unequal length.'},
    {name:'Seal',value:.69,hint:'Close the side vents to build pressure after a slip.'}
  ];
  function create(sr,seed){
    let rng=seed|1;
    function rnd(){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return rng/2147483648}
    const vec=n=>new Float64Array(n);
    // Slipping laminae. Each creeps at its own speed in a shallow glide.
    // Once the layers compact, contacts lock to their common shear wave.
    const count=7,layer=vec(count),center=vec(count),drift=vec(count),bend=vec(count),weight=vec(count);
    for(let j=0;j<count;j++)layer[j]=pi*rnd();
    let base=0,hand=.37,load=0,rate=.5,r=.64,drag=0,slump=0,flurry=0,crack=0,shake=0,press=0,focus=0;
    let seep=0,halo=0,haloV=0,call=0,callV=0,puff=0,air=0,sand=0,rasp=0,wet=0,pitch=0;
    let tension=0,acc=0,shear=0,offset=0,position=.37,depth=.64,time=0,slip=0;
    const low=1-Math.exp(-tau*123/sr),dust=1-Math.exp(-tau*1220/sr),grain=1-Math.exp(-tau*3610/sr);
    const drySlip=Math.exp(-1/(sr*.296)),slowSlip=Math.exp(-1/(sr*.63)),flick=Math.exp(-1/(sr*.026)),esc=Math.exp(-1/(sr*.041));
    function hit(v,a,d,m,s){
      const f=v*(1-s.damp);
      position=.5+a/tau;depth=d;
      if(m){
        slump+=1.22*f;shake+=.54*f;crack+=.41*f;
        tension+=.59*f;slip=-.135*f;
      }else{
        flurry+=f*(1.35+.59*d);slump+=.58*f*d;crack+=f;
        slip=.09*f;
      }
    }
    // A pair of porous, offset pipes couple below the bank. The pressure
    // difference circulates along the fault while the sum reaches the vents.
    const cells=Math.ceil(.12*sr),left=vec(cells),right=vec(cells),ctl=vec(4);
    let cursor=0,dl=0,dr=0,lf=0,rf=0,dc=0,lowSide=0;
    function read(pipe,n){
      const f=cursor-n+cells,j=f|0;
      return pipe[j%cells]+(f-j)*(pipe[(j+1)%cells]-pipe[j%cells]);
    }
    function process(L,R,n,s){
      const dt=n/sr,k=1-Math.exp(-dt*13);
      if(!pitch){pitch=s.pitch;hand=.5+s.angle/tau;r=s.radius;rate=s.rate;wet=s.wet}
      const target=.5+s.angle/tau;
      pitch+=k*(s.pitch-pitch);r+=k*(s.radius-r);rate+=k*(s.rate-rate);
      hand+=k*(target-hand);load+=k*(s.rub-load);
      drag+=k*(Math.min(1,Math.abs(target-hand)*6)-drag);
      const brake=s.damp*(s.cloth?.16:1);
      press+=k*(brake-press);wet+=k*(s.wet-wet);
      time+=dt;
      const line=unit(load/(slump+flurry+load+1e-9));
      const x=position+(hand-position)*line,d=depth+(r-depth)*line;
      const flow=load*(.46+.44*d+.17*rate+.12*drag);
      tension+=dt*(.3+1.27*rate+.12*Math.cos(time*.44))*flow;
      if(tension>1){tension-=1;acc+=flow*.19}
      acc*=Math.exp(-dt*2.4);
      const pressure=unit(slump+flow+acc);
      const dry=slump+flurry+flow;
      // The rolling front periodically loses and regains coherence.
      const locked=unit((pressure-.09)*1.56);
      const breathing=.81+.14*Math.sin(time*(.39+.29*rate))+.08*Math.sin(time*1.49);
      focus+=k*(locked*locked*(3-2*locked)*breathing-focus);
      const after=1-Math.exp(-dt*(dry>shear?8.5:2.94));
      shear+=after*(pressure-shear);
      const damper=Math.exp(-dt*press*59);
      shear*=damper;focus*=damper;
      const boomer=66*pitch*(1+slip+.013*Math.sin(.83*time)*rate+.013*(d-.5)+.025*drag);
      const freq=boomer*tau/sr;
      const texture=.55+.94*x;
      const damping=Math.exp(-press*85/sr);
      const env=(1-press)**3;
      let total=0;
      for(let j=0;j<count;j++){
        const u=j/6;
        center[j]+=k*(rnd()-center[j]);
        drift[j]=freq*((u-.5)*.23+.15*center[j])*(1-.90*focus);
        bend[j]=freq*(.008+.46*focus);
        const shape=1/(1+13*(x-u)**2);
        weight[j]=shape*(.82+.18*Math.sin(time*(.43+.19*u)+j*2.1));
        total+=shape;
      }
      const drive=unit((.68*shear+.42*focus)*(1+.14*Math.sin(time*.69+2*x)))*env;
      const whisper=(flow*.52+acc*.53)*env;
      const timbre=.13+.43*rate+.81*x;
      const h=2*Math.sin(freq*(5+4*x)*.5),b=2*Math.sin(freq*(2.2+1.8*d)*.5);
      const hf=Math.exp(-(52+70*x+press*217)/sr),bf=Math.exp(-(13+23*d+press*211)/sr);
      const textureRate=(.17+.83*d)*(.14+.86*rate);
      const dustRate=Math.exp(-470/sr);
      if(!dl)ctl.set(s.c);
      for(let j=0;j<4;j++)ctl[j]+=(1-Math.exp(-dt*7))*(s.c[j]-ctl[j]);
      const [bore,sieve,fault,seal]=ctl;
      const shaft=sr/(132*pitch)*2**(bore*2);
      const L0=shaft*(1+.009*fault*Math.sin(time*.51));
      const R0=shaft*(1+fault*.5+.007*fault*Math.cos(time*.86));
      if(!dl){dl=L0;dr=R0}
      const stepL=(L0-dl)/n,stepR=(R0-dr)/n;
      const cut=1-Math.exp(-tau*(240+5200*sieve*sieve)/sr);
      const ret=(.69+.306*seal)*(1-.86*press);
      const cs=Math.cos(.44*fault),sn=Math.sin(.44*fault);
      for(let i=0;i<n;i++){
        const white=rnd();
        air+=grain*(white-air);sand+=dust*(air-sand);rasp+=low*(sand-rasp);
        // A lightly grounded layer gives a hiss and transient grains even
        // before it has enough pressure for the dune to sing.
        const grit=(sand-rasp)+texture*.4*(air-sand)+.12*(white-air);
        seep+=.00042*(flurry-seep);
        const edge=env*(crack*.43+seep*.69+slump*.101);
        if(rnd()>1-(.002+.022*textureRate))puff+=.83;
        puff*=dustRate;
        const sandAmp=(edge*.35+whisper*.15)*(.68+.43*puff);
        const grainNoise=grit*sandAmp+rasp*shake*2.5;
        base+=freq;if(base>=tau)base-=tau;
        offset+=.004*(rasp-offset);
        let tone=0,stereo=0;
        for(let j=0;j<count;j++){
          let d=layer[j];
          d+=drift[j]-bend[j]*Math.sin(d)+.022*freq*(j-3)*offset;
          if(d>pi)d-=tau;if(d< -pi)d+=tau;
          layer[j]=d;
          const a=base+d;
          const u=Math.sin(a),v=Math.cos(a);
          const double=2*u*v,triple=u*(3-4*u*u);
          const wave=u+(.34+.071*j)*timbre*double+(.06+.05*j)*timbre*triple;
          const shaped=weight[j]*wave;
          tone+=shaped;stereo+=(j-3)*shaped;
        }
        const vowel=tone/total;
        // The advancing face pinches the crest of a locked oscillation.
        const sing=drive*(vowel+.12*rate*Math.tanh(3.4*vowel))*(.81+.19*focus+.32*rasp);
        // Two pressure bands slaved to the thickness of the sliding bed.
        // Sparse ticking survives on the airy side of the lock threshold.
        const folded=Math.tanh(2.6*sing)-sing*1.3;
        haloV=(haloV-h*halo+(.028*white*sandAmp+.00068*folded)*env)*hf;
        halo+=h*haloV;
        callV=(callV-b*call+(.015*white*(sandAmp+.042*drive)+.00067*folded)*env)*bf;
        call+=b*callV;
        const midDry=.161*sing+.84*halo+.88*call+grainNoise;
        const sideDry=stereo/total*.008*drive+.18*halo-.19*call+grainNoise*(x-.5)*.63;
        flurry*=drySlip*damping;slump*=slowSlip*damping;shake*=esc*damping;slip*=drySlip;crack*=flick*damping;
        dl+=stepL;dr+=stepR;
        lf+=cut*(read(left,dl)-lf);
        rf+=cut*(read(right,dr)-rf);
        const injection=.087*sing+.65*call+(.13+1.13*sieve)*(.94*halo+1.8*grainNoise+.024*drive*white);
        left[cursor]=Math.tanh(.37*(injection-sideDry)+ret*(lf*cs-rf*sn));
        right[cursor]=Math.tanh(.37*(injection+sideDry)+ret*(rf*cs+lf*sn));
        if(++cursor===cells)cursor=0;
        dc+=.002*((lf+rf)*.5-dc);
        const ground=1-wet*(.47+.34*seal);
        // Share low pressure between vents. Keep the high sand detail wide.
        const center=ground*midDry+wet*((lf+rf)*.5-dc)*1.2;
        const side=ground*sideDry+wet*(rf-lf)*.6;
        lowSide+=dust*(side-lowSide);
        const width=side-.91*lowSide;
        L[i]=.89*Math.tanh(1.35*(center-width));
        R[i]=.89*Math.tanh(1.35*(center+width));
      }
    }
    return {hit,process};
  }
  function draw(g,s,t,e){
    const [bore,sieve,fault,seal]=s.c;
    const gold='#e9bc7b',teal='#75e3e1';
    const gr=(x,y,X,Y,stops)=>{
      const d=g.createLinearGradient(x,y,X,Y);stops.forEach((c,i)=>d.addColorStop(i/(stops.length-1),c));return d;
    };
    function line(pts,color,w=1,fill){
      g.beginPath();g.moveTo(pts[0],pts[1]);for(let i=2;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1]);
      if(fill){g.fillStyle=fill;g.fill()}
      if(color){g.strokeStyle=color;g.lineWidth=w;g.stroke()}
    }
    function disk(x,y,r,c){
      g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,tau);g.fill();
    }
    const at=400+s.angle/pi*296,force=s.rub*(1-s.damp);
    const phase=t*(.18+.57*s.rate);
    const crest=(x,v)=>{
      const k=(x-103)/594,spread=Math.exp(-((x-at)**2)/5776),travel=phase+v*.048;
      const crown=255+48*Math.sin(5.9*k-.8+v*.007)+16*Math.sin(12*k+.45-v*.02);
      const ripples=6*Math.cos(33*k+travel*1.7)+16*Math.sin(14*k-travel);
      return 387-(387-crown+e*ripples+spread*(force*56*s.radius+16*e))*(1-v/140);
    };
    g.save();g.lineCap='round';g.lineJoin='round';
    const shade=gr(0,94,0,398,['#14182c','#332338','#61322e','#ad613a','#da9955']);
    const metal=gr(68,0,722,0,['#49292a','#daa76b','#654134','#ffd49a','#c0734c','#5b302c']);
    // Cross section of a wedge of captured desert, backed by a dark glass manifold.
    const box=[92,368,92,207,163,112,638,112,708,207,708,368,664,405,136,405,92,368];
    line(box,'#150f13',15,shade);line(box,metal,6);
    g.save();g.beginPath();g.moveTo(98,365);g.lineTo(98,208);g.lineTo(166,118);g.lineTo(634,118);g.lineTo(702,208);g.lineTo(702,365);g.lineTo(661,399);g.lineTo(139,399);g.closePath();g.clip();
    const lamp=g.createRadialGradient(at,236,2,at,236,153);
    lamp.addColorStop(0,'#ffd98fc0');lamp.addColorStop(1,'#f8894300');
    g.fillStyle=lamp;g.fillRect(80,115,640,290);
    for(let i=1;i<=5;i++){
      g.beginPath();g.arc(at,214,16+i*16+e*9,0,tau);g.strokeStyle='#fed89f39';g.lineWidth=1;g.stroke();
    }
    for(let i=0;i<4;i++){
      const p=[];
      for(let x=84;x<730;x+=7)p.push(x,185+24*i+16*Math.sin(x*.016-i*.87)+9*Math.cos(x*.034-i*.55)+34*Math.sin(.006*x+i*.48));
      p.push(730,405,83,405);
      line(p,'#ea935b68',.9,['#73403e','#995443','#59303b','#301d2b'][i]);
    }
    for(let i=0;i<8;i++){
      const p=[];
      for(let x=84;x<=720;x+=4)p.push(x,crest(x,i*17.5));
      p.push(720,412,84,412);
      line(p,i%2?'#ffca7880':'#ffdcb5',i===0?2:1,
        gr(84,170,720,335,i%2?['#6d2b2e','#be6740','#6b2730','#c56238','#692638']:['#944633','#f4b958','#9e462f','#e49d4e','#812f2c']));
      for(let j=1;j<4;j++){
        const u=[];for(let x=84;x<=722;x+=6)u.push(x,crest(x,i*17.5+j*4.2));
        line(u,'#41233061',.9);
      }
    }
    let seed=9821;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let j=0;j<720;j++){
      const x=91+(random()*620+phase*(1+j%4)*7)%620;
      const y=crest(x,random()*133);
      g.fillStyle=j%2?'#ffe5a678':'#4b232555';g.fillRect(x,y,1.3,1.1);
    }
    for(let i=0;i<122;i++){
      const h=(random()+t*(.12+.35*s.rate))%1;
      const xx=at+(random()-.5)*(40+120*h)+e*Math.sin(h*6+i)*43;
      const y=128+(crest(xx,0)-125)*h*h;
      g.fillStyle=i%2?'#ffc378':'#ffebbe';g.globalAlpha=.14+.79*e;g.fillRect(xx,y,1.7,1.3);
    }
    g.globalAlpha=1;
    line([143,114,229,114,96,383,96,233],null,0,'#fff6ca12');
    line([255,114,268,114,130,406,117,405],null,0,'#fff6ca0a');
    g.restore();
    line([at-16,103,at+16,103,at+6,129,at-6,129,at-16,103],'#f4c189',2,'#25192b');
    disk(at,114,5,'#ffbd69');
    const rack=gr(0,378,0,412,['#422923','#a5613e','#ffda95','#864337','#321e21']);
    line([108,376,691,376,660,410,140,410,108,376],gold,1.3,rack);
    for(let i=0;i<42;i++)disk(151+12*i,390,1.3+3*sieve,'#261c1e');
    for(let sign of [-1,1]){
      const x=400+sign*(65+fault*83),y=451+bore*75;
      const z=gr(x-23,0,x+23,0,['#351c1b','#f2b461','#5d3020','#bb754b','#311d24']);
      line([x,410,x,y,400+sign*22,y],z,42);
      line([x,410,x,y,400+sign*22,y],'#171b22',23);
      line([x,410,x,y,400+sign*22,y],'#254345',16);
      const p=[];
      for(let j=0;j<=25;j++)p.push(x+e*8*Math.sin(t*6+sign*j*.72),412+(y-412)*j/25);
      line(p,teal,1.6);
      for(let j=0;j<7;j++)disk(x+sign*j*7.2,418,2.2,'#ca8a56');
      const opening=400+sign*(28+seal*24);
      line([opening,y-24,opening,y+24],gold,5);
      disk(x,y,6,teal);
    }
    g.restore();
  }

  register({id:'22',name:'Dune Choir',root:66,color:'#fac589',controls,create,draw,actions:['Sift','Shear','Glide','Pack','Screen'],axes:['Weight','Drift','Grain','Strata'],
    description:'Seven slipping layers of bright powder synchronize in a low song over two porous wind shafts.',
    cue:'Hold Glide and raise Weight slowly until the hiss finds a voice. Sink Bore, then Shear at the crest.',
    path:[[0,.13,.24,.19,.27],[.16,.24,.47,.46,.12],[.36,.73,.81,.66,.29],[.51,.86,.67,.78,.63],[.64,.62,.94,.85,.8],[.84,.21,.53,.54,.33],[1,.07,.29,.21,.12]],
    scenes:[
      {name:'Buried mouth',c:[1,.21,.05,.97]},
      {name:'Rift pulse',c:[.46,.87,.88,.91]},
      {name:'Sunlit glass',c:[.015,1,.12,.6]}
    ]});
})();

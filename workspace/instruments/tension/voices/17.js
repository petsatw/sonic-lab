// Arcwood — stopped cello D string and fan of sympathetic backs
(()=>{
  'use strict';
  const tau=2*Math.PI, root=176;
  const q=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
  const vec=n=>new Float64Array(n);
  const controls=[
    {name:'Bend',value:.25,hint:'Flex the four maple backs from a bass choir through unison to high harmonics.'},
    {name:'Span',value:.24,hint:'Pull the backs apart to separate their answering strokes in time.'},
    {name:'Bloom',value:.53,hint:'Let the backs excite one another for a long, shifting aftersound.'},
    {name:'Shutters',value:.4,hint:'Open the slats for brighter reflections that move across the room.'}
  ];
  const scenes=[
    {name:'Cellar choir',c:[0,.105,.54,.23]},
    {name:'Four footsteps',c:[.49,.94,.27,.76]},
    {name:'Lanterns',c:[1,.37,.88,.96]}
  ];
  function create(sr,seed){
    let rng=seed|1;
    function noise(){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return rng/2147483648}
    // Force reflected to the bridge, with round-trip losses and a separate strike queue.
    const period=sr/root, ring=vec(Math.ceil(period*3)),pulse=vec(ring.length);
    let w=0,lp=0,slap=0,slapRise=0,snap=0,transient=0,held=false;
    let pressure=0,depth=.6,u=.36,speed=.5,drift=0,vib=0,pull=0,bowAge=0,drag=0;
    let reaction=0,travel=0,contact=0,kick=0,stress=0,grip=0;
    let damp=0,wet=0,pitch=0,phase=0,rosin=0,growl=0,rush=0,air=0,rattle=0,shear=0,bark=0,chuff=0,murmur=0,hand=0,randomPitch=0,bristle=0;
    // Iowa F3 with a live string in parallel. The bow interpolates measured
    // single-period profiles, so the player's hand controls pitch and timing.
    let bowEnv=0,bowLight=0,timbre=0,pizzMix=0;
    let skin=0,bodyLP=0,ringOut=0,grit=0;
    const tails=Array.from({length:6},()=>({level:0,pos:0,step:0,mix:0}));
    let lastPluck=0;
    function profile(frame,ph){
      const i=ph|0,j=(i+1)&127,a=ph-i;
      const offset=(frame|0)*128,f=frame-(frame|0);
      const d=2*timbre,lo=Math.min(1,d|0),u=d-lo;
      const x=iowaF3[lo],y=iowaF3[lo+1];
      const l=offset+i,r=offset+j;
      const v0=x[l]+a*(x[r]-x[l]),v1=x[l+128]+a*(x[r+128]-x[l+128]);
      const w0=y[l]+a*(y[r]-y[l]),w1=y[l+128]+a*(y[r+128]-y[l+128]);
      const v=v0+f*(v1-v0);
      return v+u*(w0+f*(w1-w0)-v);
    }
    // Cavity and plate responses followed by broad bridge hill and treble notches.
    const modes=[
      [98,22,.8],[158,42,.63],[191,38,.8],[236,57,.44],[316,79,.49],
      [384,88,.56],[492,112,.6],[583,82,.31],[731,126,.36],[910,196,.45],
      [1210,260,.35],[1520,242,.21],[1810,375,.32],[2200,432,.59],
      [2630,430,.59],[3140,460,.47],[3960,493,.27],[4770,630,.17],[5790,880,.08],
      // G & C sympathetic partials, triggered most clearly by the slap.
      [99,1.6,1.25],[198,2.2,.78],[132,1.8,1],[264,2.4,.85],[440,3,.62]];
    const polarity=[1,1,-1,-1,1,1,-1,1,-1,-1,1,-1,-1,1,1,-1,1,1,-1,1,-1,1,1,1];
    const count=modes.length,x=vec(count),y=vec(count),cs=vec(count),sn=vec(count),admit=vec(count),pan=vec(count);
    for(let j=0;j<count;j++){
      const [hz,bw,g]=modes[j],r=Math.exp(-Math.PI*bw/sr);
      cs[j]=Math.cos(tau*hz/sr)*r;sn[j]=Math.sin(tau*hz/sr)*r;
      admit[j]=2*(1-r)*g*polarity[j]*(j<4?.95:j<11?1.4:j<19?2.45:1);pan[j]=.086*Math.sin(j*2.67);
    }
    const smooth=(hz)=>1-Math.exp(-tau*hz/sr);
    const decay=Math.exp(-29/sr),grain=smooth(4200),rough=smooth(860),hiss=smooth(6800),move=smooth(2.6);
    const palm=tau*130/sr,slide=Math.exp(-140/sr),tension=Math.exp(-34/sr),debounce=Math.exp(-61/sr),lift=Math.exp(-260/sr);
    // Each hollow back holds a separate, overlapping pair of travelling read
    // heads. The virtual backs can flex far past the limits of a wooden plate.
    const size=Math.ceil(.63*sr),shells=Array.from({length:4},()=>vec(size));
    const low=[.5,2/3,.503,1],high=[1.5,2,2.5,3];
    const times=[.18,.39,.63,.9],scroll=vec(4),shine=vec(4),echo=vec(4);
    const ratio=vec(4),delay=vec(4),travelRate=vec(4),balance=vec(4);
    let bend=0,span=0,bloom=0,vents=0,cursor=0,clock=0;
    function tap(buf,t){
      const a=t<0?t+size:t,i=Math.floor(a);
      return buf[i]+(a-i)*(buf[i+1===size?0:i+1]-buf[i]);
    }
    function hit(velocity,angle,r,m,s){
      const point=q(.5+angle/tau,.02,.98),p=.065+.55*point;
      const amp=.54*velocity*(.66+.34*velocity)*(1-.87*s.damp);
      const n=period/s.pitch;
      if(!m){
        const t=tails[lastPluck++%tails.length];
        t.pos=0;t.step=24000/sr*s.pitch*(1.009-.002*r+.0015*noise());
        t.mix=q((velocity-.69)*3+.41*(r-.64)+.54*Math.abs(point-.37));
        t.level=.61*velocity*(.73+.27*r)*(1-.93*s.damp);
        pizzMix=1;
      }else pizzMix=0;
      // A released triangular deflection transmits two opposite bridge slopes.
      // The finger pad rounds off the travelling corner.
      const spread=.004+.018*(1-r),scale=amp/(.64+1.4*p);
      kick+=amp*(m?.8:.62);chuff+=amp*(m?.75:.65);bark+=(m?.59:.88)*amp;
      for(let i=0;i<n;i++){
        const f=i/n,k=(w+i)%ring.length;
        const first=q(f/spread)-q((f-p)/spread),last=q((1-f)/spread)-q((p-f)/spread);
        pulse[k]+=scale*(first*(1-p)-last*p)*(m?.57:1);
      }
      if(m){
        // Fingerboard collision and the rebound of the broad palm.
        const d=Math.round(sr*(.006+.004*r));
        for(let i=0;i<.0009*sr;i++){
          const strike=amp*(1-Math.cos(tau*i/(sr*.0009)));
          pulse[(w+i)%ring.length]-=.58*strike;
          pulse[(w+i+d)%ring.length]+=.38*strike;
        }
        slap+=.67*amp;slapRise+=amp;transient+=amp*.82;
      }else transient+=amp*.34;
      pull+=amp*(m?.121:.076);snap+=amp*(.54+r*.57);
    }
    function process(L,R,n,s){
      const dt=n/sr,k=pitch?1-Math.exp(-dt/.018):1;
      const slew=pitch?1-Math.exp(-dt/.085):1;
      bend+=slew*(s.c[0]-bend);span+=slew*(s.c[1]-span);
      bloom+=slew*(s.c[2]-bloom);vents+=slew*(s.c[3]-vents);
      clock+=dt;
      for(let h=0;h<4;h++){
        const target=bend<.5?low[h]+2*bend*(1-low[h]):1+(bend*2-1)*(high[h]-1);
        ratio[h]=(1-target)/(.09*sr);
        const distance=sr*(.003+.46*span*times[h]);
        if(!pitch)delay[h]=distance;
        travelRate[h]=(distance-delay[h])/n;
        const sweep=(.05+.22*vents)*Math.sin(clock*(.38+.32*h)+h);
        balance[h]=(h%2?1:-1)*(.23+h*.089)+sweep;
      }
      const wood=smooth(370+vents*vents*5900),coupling=.14+.7*bloom;
      pitch+=k*(s.pitch-pitch);u+=k*(q(.5+s.angle/tau)-u);
      depth+=k*(s.radius-depth);speed+=k*(s.rate-speed);wet+=k*(s.wet-wet);damp+=k*(s.damp-damp);
      if(!held&&s.rub>0){bowAge=0;drag=.58*s.rub}
      held=s.rub>0;
      const force=s.rub*(1-s.damp),rise=1-Math.exp(-1/(sr*(force>pressure?.042:.016)));
      const bridge=.041+.197*u, loss=1.08+3.2*pizzMix+ringOut*17+damp*(s.cloth?7:72);
      const dark=1-.63*damp*(s.cloth?1:.34);
      const reflect=Math.exp(-loss/root);
      const cutoff=12800*dark*(1-.15*u),tone=smooth(cutoff);
      const color=q(.035+.5*force+.24*speed+.72*(.37-u));
      const brightness=q(.29+.6*force+.22*speed+.3*(.37-u));
      const rubTime=1-Math.exp(-1/(sr*(force>bowEnv?.026+.12*(1-force)**2:.022)));
      const stop=Math.exp(-(damp*(s.cloth?7:77)+force*9)/sr);
      const cutBody=smooth(720),cutSkin=smooth(2650),cutGrit=smooth(4800);
      const engage=.3+.7*Math.sqrt(speed);
      for(let i=0;i<n;i++){
        const white=noise();pressure+=rise*(force-pressure);
        rosin+=grain*(white-rosin);growl+=rough*(rosin-growl);
        rush+=hiss*(white-rush);air+=move*(growl-air);
        if(held)bowAge+=1/sr;
        hand+=.0011*(white-hand);bristle+=.037*(white-bristle);
        murmur+=.00041*(white-murmur);
        randomPitch+=.00015*(white-randomPitch);
        drift+=tau*.83/sr;vib+=tau*(5.14+.29*Math.sin(drift)+.87*air)/sr;
        if(held)travel+=(.53+.97*speed)/sr;
        const tip=.5+.5*Math.sin(travel*1.01-.31);
        const turn=Math.exp(-240*Math.pow(Math.cos(travel*1.01-.31),2));
        const inflection=pressure*(q((bowAge-.035)*3.8)*(.001+.012*depth**3)*(.51+.44*tip)*Math.sin(vib+.26*Math.sin(drift*1.8))+.003*Math.sin(drift*3)+.19*randomPitch+.033*air-.022*drag);
        const length=period/(pitch*(1+inflection+pull));
        const pos=w-length+(1-tone)/tone+ring.length,idx=Math.floor(pos),j=idx%ring.length;
        const ret=ring[j]+(pos-idx)*(ring[(j+1)%ring.length]-ring[j]);
        lp+=tone*(ret-lp);
        // A travelling Helmholtz corner. Contact duration, pressure and speed
        // vary its slip width, stick loading and the rate of recapture.
        phase+=1/length;if(phase>=1)phase-=1;
        const slip=q(.012+.046*u+.031*(1-pressure)-.008*speed+.016*reaction+.023*(1-depth)+.034*bristle+.052*hand+.021*Math.sin(2.4*drift),.008,.16);
        const hel=phase<slip?1-2*phase/slip:-1+2*(phase-slip)/(1-slip);
        const shade=q(.84+.084*Math.sin(2*drift)+.045*Math.cos(vib)+4.1*murmur,.58,1.17);
        grip+=.005*(growl-grip);
        stress+=.26*(rosin-growl-stress);
        const target=.274*pressure*engage*(hel*shade*(1-.34*turn)+.072*growl+.068*rosin+.24*stress);
        const catchRate=.68*pressure*(.64+.36*engage);
        let z=reflect*lp+(target-lp)*catchRate+pulse[w]-.0024*reaction;
        pulse[w]=0;
        z=z/Math.sqrt(1+.027*z*z);ring[w]=z;if(++w===ring.length)w=0;
        const comb=w+ring.length-1-bridge*length*(1+.064*Math.sin(drift*1.8)+.18*hand);
        const m=Math.floor(comb),back=ring[m%ring.length]+(comb-m)*(ring[(m+1)%ring.length]-ring[m%ring.length]);
        const grainBurst=.91*drag+.16*turn+.071+.046*(.5+.5*Math.sin(drift*2.3))+.041*(1-speed);
        shear+=.32*(rosin-shear);
        rattle+=.11*(shear-rattle);
        contact+=.014*(white-contact);
        const knock=(rattle+.24*rosin)*chuff+bark+3.3*contact*kick;
        kick*=1-28/sr;
        bark*=1-146/sr;chuff*=1-49/sr;
        const drive=z+pressure*.48*(z-back)+transient*rush+snap*.19*(rosin-growl)+slap+knock+
          ((shear-rattle)+.34*stress+.47*grip)*pressure*grainBurst*(.65+tip);
        slap=slap*slide-palm*slapRise;slapRise=slapRise*debounce+palm*slap;
        transient*=lift;snap*=slide;pull*=tension;drag*=decay;
        let a=.06*drive,b=0;
        for(let h=0;h<count;h++){
          const old=x[h];
          x[h]=old*cs[h]-y[h]*sn[h]+drive*admit[h];y[h]=old*sn[h]+y[h]*cs[h];
          a+=x[h];b+=x[h]*pan[h];
        }
        reaction=.64*reaction+.36*a;
        // Let the stopped string fall away behind the finger release.
        let sample=0;
        for(let index=0;index<tails.length;index++){
          const t=tails[index];
          if(!t.level)continue;
          const at=t.pos|0,f=t.pos-at;
          const soft=iowaF3[3],hard=iowaF3[4];
          const c=soft[at]+f*(soft[at+1]-soft[at]),d=hard[at]+f*(hard[at+1]-hard[at]);
          sample+=t.level*(c+(d-c)*t.mix);
          t.pos+=t.step;t.level*=stop;
          if(t.pos>=soft.length-1||t.level<1e-6)t.level=0;
        }
        bowEnv+=rubTime*(force-bowEnv);
        bowLight+=move*(brightness-bowLight);
        timbre+=move*(color-timbre);
        if(held)ringOut=1;
        else ringOut*=1-7/sr;
        pizzMix*=1-12*pressure/sr;
        const row=11.49*(1-Math.cos(.74*travel+.41*Math.sin(.31*travel)));
        const cycle=profile(row,phase*128);
        const stroke=(.83+.12*tip+.041*Math.sin(2.3*drift)+1.6*murmur)*(1-.14*turn);
        const toneWeight=bowEnv*(.37+.46*speed)*stroke*(1-.38*Math.exp(-3.8*bowAge));
        bodyLP+=cutBody*(a-bodyLP);
        skin+=cutSkin*(a-skin);
        grit+=cutGrit*(white-grit);
        const live=bodyLP+.27*(skin-bodyLP)+.14*(a-skin);
        const mix=q(bowEnv*9+ringOut*.34);
        const dryString=(1-pizzMix)*a+pizzMix*(.17*live+.14*Math.abs(u-.37)*(a-live));
        a=sample+(1-mix)*dryString+mix*live*.17+
          toneWeight*(cycle+.018*bowLight*(grit-rattle)+(.015+.023*turn)*growl);
        b*=1-.87*Math.max(mix,pizzMix);
        const direct=1.27/Math.sqrt(1+1.3*a*a);
        let l=0,r=0,last=echo[3];
        for(let h=0;h<4;h++){
          const buf=shells[h],f=scroll[h],t=cursor-delay[h];
          delay[h]+=travelRate[h];
          const window=.5-.5*Math.cos(tau*f),width=.09*sr;
          const wave=window*tap(buf,t-f*width)+(1-window)*tap(buf,t-(f<.5?f+.5:f-.5)*width);
          scroll[h]=f+ratio[h];scroll[h]-=Math.floor(scroll[h]);
          const mute=1-damp*(s.cloth?.53:1);
          shine[h]+=wood*(mute*wave-shine[h]);
          const feedback=coupling*(.58*echo[h]+.42*last);
          last=echo[h];echo[h]=shine[h];
          const signal=mute*(direct*a+feedback);
          buf[cursor]=signal/Math.sqrt(1+2.4*signal*signal);
          l+=shine[h]*(1-balance[h]);r+=shine[h]*(1+balance[h]);
        }
        if(++cursor===size)cursor=0;
        const body=direct*(1-.42*wet),room=.345*wet;
        L[i]=body*(a-b)+room*l;R[i]=body*(a+b)+room*r;
      }
    }
    return {hit,process}
  }
  function draw(g,s,t,energy){
    const [bend,span,bloom,vents]=s.c;
    const line=(x,y,X,Y,color,w=1)=>{
      g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.strokeStyle=color;g.lineWidth=w;g.stroke()
    };
    const disc=(x,y,r,c)=>{
      g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=c;g.fill()
    };
    const varnish=(lo,hi,colors)=>{
      const grad=g.createLinearGradient(0,lo,0,hi);
      colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c));
      return grad
    };
    g.save();g.translate(0,300);g.lineJoin='round';g.lineCap='round';
    // Four ribbed, hinged maple reflectors. Sliding brass shutters.
    for(let j=3;j>=0;j--){
      const side=j%2?1:-1,outer=j>1;
      g.save();
      g.translate(97,side*16);
      g.scale(1,side);
      g.rotate((outer?.216:.092)+(.058+.075*outer)*span+.009*energy*Math.sin(t*3+j));
      g.scale(1,1-.43*bend);
      g.beginPath();g.moveTo(10,0);
      g.bezierCurveTo(193,40,370,-58,595,-27);
      g.bezierCurveTo(694,-21,665,93,509,85);
      g.bezierCurveTo(339,79,186,28,10,23);
      g.closePath();
      g.fillStyle=varnish(-25,85,['#190e12','#50322d','#78503b','#482d20','#231713']);
      g.fill();g.strokeStyle='#bd8d66';g.lineWidth=1.4;g.stroke();
      g.save();g.clip();
      for(let i=0;i<42;i++){
        const x=35+15*i;
        line(x,-45,x-29,90,'#2e1714',3+11*vents);
        line(x-1,-45,x-30,90,'#c48c5b',1.6);
      }
      g.globalAlpha=.18+energy*(.22+.38*bloom)*s.wet;
      for(let i=0;i<3;i++){
        g.beginPath();g.moveTo(17,13);
        const motion=10*Math.sin(2*t+j+.8*i)*energy;
        g.bezierCurveTo(226,8+i*6,432,99+motion-21*i,637,43);
        g.lineWidth=1.5+i;g.strokeStyle=outer?'#ffc17b':'#a7fff5';g.stroke();
      }
      g.restore();
      disc(598,33,12,'#221a18');disc(598,33,8,'#bd8b4e');disc(596,31,4,'#ffe0a4');
      g.restore()
    }
    // Cello arch, purfling and varnish.
    function outline(){
      g.beginPath();g.moveTo(309,0);
      g.bezierCurveTo(309,-95,393,-113,442,-89);
      g.quadraticCurveTo(453,-82,468,-90);
      g.bezierCurveTo(457,-48,553,-43,546,-101);
      g.quadraticCurveTo(559,-95,572,-106);
      g.bezierCurveTo(642,-159,735,-112,735,0);
      g.bezierCurveTo(735,112,642,159,572,106);
      g.quadraticCurveTo(559,95,546,101);
      g.bezierCurveTo(553,43,457,48,468,90);
      g.quadraticCurveTo(453,82,442,89);
      g.bezierCurveTo(393,113,309,95,309,0);
      g.closePath()
    }
    line(711,0,782,0,'#b9b9ae',6);line(711,-2,782,-2,'#fbedc0',1.5);
    line(776,0,783,0,'#161315',11);
    g.save();g.translate(0,11);outline();g.fillStyle='#361911';g.fill();
    g.strokeStyle='#bb6c32';g.lineWidth=2;g.stroke();g.restore();
    outline();g.fillStyle=varnish(-128,129,['#512213','#9c431d','#d77a36','#edab57','#c47432','#8b3818','#552015']);
    g.fill();g.strokeStyle='#f5b970';g.lineWidth=2;g.stroke();
    g.save();g.clip();
    for(let i=-130;i<=130;i+=2){
      line(300,i,740,i+Math.sin(.75*i),'rgba(89,31,21,.15)',.5+Math.cos(7*i)*.48)
    }
    for(let side=-1;side<=1;side+=2){
      g.save();g.scale(1,side);
      // The two f holes and notches.
      g.beginPath();g.moveTo(461,36);g.bezierCurveTo(481,17,514,64,540,52);
      g.bezierCurveTo(509,72,481,25,461,36);g.fillStyle='#24130f';g.fill();
      disc(463,36,5,'#24130f');disc(538,52,6.2,'#24130f');
      line(493,50,504,41,'#24130f',2);
      g.restore()
    }
    g.restore();
    for(const factor of [.97,.959]){
      g.save();g.translate(521,0);g.scale(factor,factor);g.translate(-521,0);
      outline();g.lineWidth=1.4;g.strokeStyle='#5b2010';g.stroke();g.restore()
    }
    // Pegbox, volute and ebony fingerboard.
    line(70,0,165,0,'#a35926',31);line(70,0,133,0,'#2a1410',19);
    for(let i=0;i<4;i++){
      const x=77+i*16,y=i%2?29:-29;
      line(x,-y*.52,x,y,'#180e0d',6);
      disc(x,y,7,'#181314');disc(x,y,2.8,'#d89851')
    }
    disc(52,0,23,'#713518');disc(52,0,20,'#d28945');
    for(let j=0;j<160;j++){
      const a=j*.081,r=j/8.6;
      disc(52+r*Math.cos(a),r*Math.sin(a),2,'#713518')
    }
    line(143,0,332,0,'#b96431',33);
    g.beginPath();g.moveTo(133,-14);g.lineTo(453,-24);g.quadraticCurveTo(447,0,453,24);
    g.lineTo(133,14);g.closePath();
    g.fillStyle=varnish(-24,24,['#141214','#413c3a','#221b19','#0d0d10']);
    g.fill();line(133,-14,133,14,'#d0c3a9',4);
    // Bridge and ebony tailpiece.
    line(499,-30,499,30,'#693518',9);line(497,-30,497,30,'#ffcd85',7);
    line(494,-27,494,27,'#fce4ab',2);
    line(691,0,736,0,'#251811',13);
    g.beginPath();g.moveTo(592,-26);g.quadraticCurveTo(630,-13,705,-10);
    g.lineTo(705,10);g.quadraticCurveTo(630,13,592,26);g.closePath();
    g.fillStyle=varnish(-24,24,['#171514','#493834','#100f10']);g.fill();
    for(let j=0;j<4;j++){
      const y=(j-1.5)*11,shake=(j===1?4:.5)*energy*Math.sin(59*t);
      line(604,y,700,y*.33,'#897356',1.2);
      disc(604,y,4,'#c39355');disc(604,y,2,'#171312');
      g.beginPath();g.moveTo(77+j*16,0);g.lineTo(133,y*.54);
      g.quadraticCurveTo(308,y*.75+shake,497,y);g.lineTo(604,y);
      g.lineWidth=1.1+.28*j;g.strokeStyle=j===1?'#fff5b1':'#c6bfb1';g.stroke()
    }
    if(s.rub>0){
      g.save();
      g.translate(100+600*q(.5+s.angle/tau),56*Math.sin(t*(1.3+2*s.rate))+45*(s.radius-.5));
      g.rotate(-.08+.16*s.radius);
      line(0,-211,0,211,'#e9dcbd',5+s.rub*4);
      g.beginPath();g.moveTo(0,-211);g.lineTo(18,-208);
      g.quadraticCurveTo(4,0,21,218);g.strokeStyle='#71391c';g.lineWidth=7;g.stroke();
      line(11,166,11,215,'#1e1714',21);disc(10,192,5,'#e8dbc1');g.restore()
    }
    g.restore()
  }
  register({id:'17',name:'Arcwood',color:'#f7bf7d',root,
    description:'A cello string drives four suspended maple backs whose curvature bends the pitch of each returning stroke.',
    cue:'Bow near the left for a biting attack, then drift right and let the maple choir answer.',
    pluck:'Pluck',controls,scenes,create,draw});
})();

// Kamancha. One stopped wire, pivoting bridge, stretched skin and a cedar gallery.
(() => {
  'use strict';
  const pi=Math.PI,tau=2*pi,root=176;
  const clamp=x=>Math.min(1,Math.max(0,x));
  const vector=n=>new Float64Array(n);
  // Bridge-driven membrane. Seven measured frequencies (ISMA 2014), plus
  // two lower cavity terms, bridge, and short high-frequency hair response.
  const skinHz=[206,358,670,840,950,1000,1500,1970,2170,2830,3690,5080,524,707,1177,1674,352,531];
  const bw=[71,78,82,70,96,92,151,161,153,258,360,950,94,66,103,103,5,7];
  const weight=[.095,1.25,.25,.92,.17,.3,.61,.57,.85,.38,.31,.18,.54,.24,.66,1.09,.39,.23];
  function create(sr,seed,performance={}){
    // External pitch already contains the player's ornaments and vibrato.
    // Keep hair friction, pressure changes and the bridge fully active.
    const guided=performance.guided===true;
    const cantabile=clamp(performance.cantabile??0);
    const throatX=vector(5),throatY=vector(5),throatC=vector(5),throatS=vector(5);
    const throatLoss=[114,183,300,510,156].map(b=>Math.exp(-pi*b/sr));
    const throatDrive=throatLoss.map(d=>2*(1-d));
    let aperture=.35;
    let rng=seed|1;
    function noise(){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return rng/2147483648}
    const modes=skinHz.length;
    const re=vector(modes),im=vector(modes),cs=vector(modes),sn=vector(modes),tap=vector(modes);
    for(let i=0;i<modes;i++){
      const pole=Math.exp(-pi*bw[i]/sr),a=tau*skinHz[i]/sr;
      cs[i]=pole*Math.cos(a);sn[i]=pole*Math.sin(a);tap[i]=2*(1-pole)*weight[i];
    }
    const size=Math.ceil(sr/70),wire=vector(size);
    let write=0,lossLP=0,palm=0,noiseImpact=0,hitBend=0,smack=0;
    let bow=0,speed=.5,depth=.5,contact=.37,touch=0,base=0;
    let phase=0,glide=0,age=0,slip=0,scratch=0,jitter=0,drift=0,grainLP=0,grip=0,release=0,hairLP=0;
    let vibrato=0,wander=0,swayPhase=0,wow=0,finger=0,stroke=0,rough=0,dc=0;
    let snapTone=0,skinRim=0,skinSpeed=0,grainForce=0,tail=0,driftHand=0,breathe=0,heel=0,brush=0,under=0,swift=0,pluck=0,skin=0;
    // The finger leaves the wire before its transverse motion has died out.
    // A short impulse at the bridge also excites the edge of the membrane.
    const skinStep=2*Math.sin(pi*726/sr),skinDecay=Math.exp(-64/sr),nailDecay=Math.exp(-211/sr);
    // A second polarization vibrates just above the octave. The open
    // string's third partial gives a short sympathetic answer to a pluck.
    let side=0,sideV=0,answer=0,answerV=0,wear=0;
    const dragLP=1-Math.exp(-tau*1450/sr),lipLP=1-Math.exp(-tau*510/sr);
    const shift=1-Math.exp(-1/(.054*sr)),drop=Math.exp(-1/(sr*.038));
    // Initiate a travelling force step on release, or a compression wave on slap.
    function hit(v,a,r,m,s){
      const point=.5+a/tau,beta=.042+.423*(1-point);
      const force=v*(.58+.42*v)*(1-.86*s.damp);
      const len=sr/(s.pitch*root);
      const width=m?.052+.021*r:.019+.076*(1-r)+.011*noise();
      const factor=force*(m?.64:.73)/Math.sqrt(.13+beta);
      for(let j=0;j<Math.ceil(len);j++){
        const p=j/len;
        let f;
        if(m){
          const g=(p-beta-.08)/width;
          const h=(p-beta-.205)/(width*1.4);
          f=Math.exp(-g*g)-.68*Math.exp(-h*h);
        }else{
          const d=Math.abs(p-.5)-beta*.5;
          f=clamp(.5-d/width)-beta;
        }
        const k=(write+size-Math.ceil(len)+j)%size;
        wire[k]=Math.max(-2,Math.min(2,wire[k]+factor*f));
      }
      pluck=m?0:1;skin+=force*(m?.11:.26);
      if(!m){
        wear=.0008+.0022*noise();
        sideV+=force*(.14+.11*noise());
        answerV+=force*(.12+.21*point+.08*noise());
        skinSpeed+=force*(.16+.31*point+.092*noise());
        snapTone+=force*(.19+.32*r);
      }
      palm+=force*(m?.73:.085);noiseImpact+=force*(m?.62:.20);
      hitBend+=force*(m?-.023:.038);smack+=force*(m?.63:.04);release=0;
    }
    const follow=1-Math.exp(-1/(sr*.014)),ro=1-Math.exp(-tau*3250/sr);
    const clickLoss=Math.exp(-140/sr),slapLoss=Math.exp(-33/sr),bendLoss=Math.exp(-36/sr);
    const bumpLoss=Math.exp(-280/sr),inv=1/sr;
    // Four facets hear the same bridge through successively longer paths.
    // Each secondary skin projects a transposed copy. Half-overlapped taps
    // travel at constant ratio, one octave, a fourth or a fifth away. The
    // aperture crossfades registers, so it never needs to retune mid-bow.
    const span=Math.ceil(sr*.65),court=vector(span);
    const head=[.16,.62,.47,.81],offset=[.5,.25,-.5,-1],damped=vector(4);
    const spread=[.14,.43,.71,1],near=[.84,.14,.66,.26],opt=vector(4);
    const win=16*sr/root;
    const ease=1-Math.exp(-1/(sr*.046));
    let cursor=0,room=0,initialized=false,echoDC=0;
    function read(delay){
      let r=cursor-delay;if(r<0)r+=span;
      const k=r|0;
      return court[k]+(r-k)*(court[k+1===span?0:k+1]-court[k]);
    }
    function process(L,R,n,s){
      if(!initialized){opt.set(s.c);room=s.wet;initialized=true}
      const dt=n/sr,a=1-Math.exp(-dt/.017);
      if(!base){base=s.pitch;depth=s.radius;speed=s.rate;contact=.5+s.angle/tau}
      base+=a*(s.pitch-base);depth+=a*(s.radius-depth);speed+=a*(s.rate-speed);
      // A moving finger leans into a shift. A static hand returns to unison.
      const dx=.5+s.angle/tau-contact;
      contact+=a*dx;
      driftHand=driftHand*Math.exp(-dt*8)+a*dx*.38*clamp(age*10);
      swift+=a*(Math.min(1,8*Math.abs(dx))-swift);
      touch+=a*(s.damp-touch);
      const damping=touch*(s.cloth?6:59);
      const pressure=s.rub*(1-touch);
      const v=speed,closer=contact*contact;
      const hair=.08+.48*depth+.44*closer;
      const loss=.33+.15*pluck+touch*(s.cloth?.36:.18);
      const beta=.032+.19*(1-contact);
      if(pressure>.015&&age===0)glide=-.015-.127*depth**1.3;
      if(pressure===0&&age>.025)release=1;
      release*=Math.exp(-dt*6.1);
      if(pressure>.015)age+=dt;else age=0;
      const swell=1-Math.exp(-age*(2.4+3.1*v));
      const tStudy=1-Math.exp(-dt*6.2);
      drift+=tStudy*(noise()-drift);wow+=a*(noise()-wow);
      wander=(wander+tau*dt*(.551+.37*drift))%tau;
      swayPhase=(swayPhase+tau*dt*(.308+.07*v+.13*drift))%tau;
      vibrato=(vibrato+tau*dt*(4.49+1.17*v+.58*Math.sin(wander)+.43*Math.sin(swayPhase)+1.28*drift))%tau;
      const sway=Math.sin(vibrato)+.16*Math.sin(2*vibrato-.2);
      // The hand rolls on the fretless neck. A slower shift of the wrist
      // briefly falls below pitch at the deepest part of a stroke.
      // Smooth changes of direction, and a short portamento during a stroke.
      if(pressure>.015)heel=(heel+dt*(.59+1.57*v+.08*drift))%tau;
      const change=guided?0:Math.exp(-110*Math.cos(heel)**2);
      const voice=clamp(.04+.64*contact+.33*pressure+.13*Math.sin(wander)+.18*depth*sway+.35*swift);
      const flageolet=clamp((contact-.57)*2.7)*clamp((.63-depth)*2.32);
      const wrist=Math.sin(swayPhase);
      const turn=Math.max(0,-wrist);
      const rock=(.0007+.041*depth**1.82)*sway*(.82+.29*Math.sin(wander)+.19*wrist+.59*drift);
      const gesture=.08+.92*clamp(depth/.64);
      const lift=clamp((depth-.77)*4.35)*clamp((v-.49)*3.25);
      const grace=lift*.094*clamp(1.9*(Math.sin(1.7*vibrato)-.32));
      const target=driftHand+swell*(rock+grace+gesture*(.009*Math.sin(wander)-.042*turn**8+.018*drift-.016*change));
      const step=(target-finger)/n;
      const phrase=guided?.98+.025*drift:.94+.11*Math.sin(wander)+.055*Math.sin(1.67*heel+.3)+.23*drift;
      const bowGain=(.9+1.06*v)*(.49+.52*swell)*phrase*(guided?1:1+.071*sway)*(1-.35*change);
      // The low string supports a strong second harmonic. A roll of the
      // stopping finger changes how much reaches the skin near 350 Hz.
      const second=clamp(.94-.49*voice+.15*Math.sin(1.7*wander)+.12*depth*sway);
      const brightness=.58+.33*Math.sin(wander*2+.2)+.09*sway+.21*drift;
      const filter=1-Math.exp(-tau*(1660+8900*hair*pressure*(.5+brightness))/sr);
      const slide=Math.exp(-inv*(7+12*v));
      const f0=root*base;
      const sideStep=2*Math.sin(pi*f0*(2.012+wear)/sr),answerStep=2*Math.sin(pi*f0*3.003/sr);
      const sideLoss=Math.exp(-(7+2*(damping+28*pressure))/sr),answerLoss=Math.exp(-(21+2*damping)/sr);
      const decay=Math.exp(-(2.45+3.66*pluck+13*release+damping)/f0);
      if(cantabile){
        // From a closed hum to a more open vowel as the stroke blooms.
        // Broad overlapping resonances are driven by the same bridge as
        // the skin. Their centers are independent of the string period.
        aperture+=(1-Math.exp(-dt/.15))*(clamp(s.aperture??voice)-aperture);
        for(let i=0;i<5;i++){
          const hz=i===0?325+450*aperture:i===1?835+415*aperture:
            i===2?2330+270*aperture:i===3?3180-145*aperture:245;
          throatC[i]=throatLoss[i]*Math.cos(tau*hz/sr);
          throatS[i]=throatLoss[i]*Math.sin(tau*hz/sr);
        }
      }
      for(let j=0;j<n;j++){
        bow+=follow*(pressure-bow);
        breathe+=shift*(voice-breathe);
        pluck*=1-inv*(1.6+32*bow);
        skin*=drop;
        sideV=(sideV-sideStep*side)*sideLoss;
        side+=sideStep*sideV;
        answerV=(answerV-answerStep*answer)*answerLoss;
        answer+=answerStep*answerV;
        skinSpeed=(skinSpeed-skinStep*skinRim)*skinDecay;
        skinRim+=skinStep*skinSpeed;
        snapTone*=nailDecay;
        const grain=noise();
        scratch+=ro*(grain-scratch);
        grainLP+=.115*(scratch-grainLP);
        glide*=slide;hitBend*=bendLoss;
        finger+=step;
        const hz=guided?f0:f0*Math.max(.83,1+hitBend+glide+finger+bow*(jitter*.0026+wow*.011));
        // Fractional-delay wire. Loop loss progressively rounds the released corner.
        const period=sr/hz;
        const delay=period-loss/(1-loss),idx=write-delay;
        const pos=idx<0?idx+size:idx,k=pos|0;
        const raw=wire[k]+(pos-k)*(wire[k+1===size?0:k+1]-wire[k]);
        lossLP+=(1-loss)*(raw-lossLP);
        const feedback=lossLP*decay*(Math.max(.2,1-.08*smack));
        // Helmholtz corner. A weak opposite reflection arrives from the bridge
        // after the short bow segment. The hair excites an irregular noisy slip.
        phase+=1/period;
        if(phase>=1){phase--;jitter=noise();rough=.85*rough+.15*jitter;stroke=1}
        stroke*=bumpLoss;
        const corner=phase-.5;
        const reflection=phase-beta+(phase<beta?1:0)-.5;
        const pinch=corner-(.16+.24*(1-breathe))*reflection;
        hairLP+=.110*(pinch-hairLP);
        const force=bow*bowGain*((.46+.15*hair)*pinch+(.02+.31*hair+.24*brightness)*(pinch-hairLP));
        const friction=bow*(grain-scratch)*(.085+.23*stroke+.18*(1-swell));
        slip+=filter*(force+friction-slip);
        const bowed=slip*(1+.28*rough+.076*jitter);
        // As the bow releases the last waveform is allowed to run freely.
        const drive=(1-Math.exp(-bow*.082));
        const next=Math.max(-2,Math.min(2,feedback+drive*(bowed-feedback)));
        wire[write]=next; if(++write===size)write=0;
        grip+=follow*(Math.sqrt(pressure)-grip);
        const rasp=(scratch-grainLP)*grip*(guided?.79:1)*(.022+.021*hair+.089*(1-swell)+.030*stroke);
        // A near-bridge light touch cancels the odd harmonics of the wire.
        const opposite=write-.5*period,idx2=opposite<0?opposite+size:opposite;
        const ox=idx2|0,oppositeSample=wire[ox]+(idx2-ox)*(wire[ox+1===size?0:ox+1]-wire[ox]);
        const harmonics=next+(.27*second+.72*flageolet)*grip*oppositeSample;
        brush+=dragLP*(grain-brush);
        grainForce+=dragLP*(brush-grainForce);
        tail+=lipLP*(grainForce-tail);
        const touchNoise=(grainForce-tail)*snapTone*2.1;
        const bridge=harmonics+.1*bowed+rasp*(.46+.54*change)+touchNoise+.076*skinRim+
          (.34*brush+.15*grain)*skin+noiseImpact*scratch+palm;
        under+=lipLP*(bridge-under);
        palm*=slapLoss;noiseImpact*=clickLoss;smack*=slapLoss;
        dc+=.004*(bridge-dc);
        let out=.028*(bridge-dc)+(.16-.135*grip)*(under-dc)+.46*skinRim,pan=0;
        for(let i=0;i<modes;i++){
          const x=re[i],y=im[i];
          const z=x*cs[i]-y*sn[i]+tap[i]*(bridge-dc);
          im[i]=y*cs[i]+x*sn[i];re[i]=z;
          // Balance the low throat of the skin against the nasal upper ring.
          let g=1;
          if(i===1)g=1.29-.66*breathe;
          if(i===12||i===13)g=1.58-1.19*breathe;
          if(i>=6&&i<=11||i===15)g=.17+1.17*breathe;
          if(i===14)g=.47+breathe;
          out+=z*g;pan+=i%2?z:-z;
        }
        let dry=out*.60+.51*side+.45*answer+.37*touchNoise;
        if(cantabile){
          const source=.50*(bridge-dc)+.5*(under-dc);
          for(let i=0;i<5;i++){
            const x=throatX[i],y=throatY[i];
            throatX[i]=x*throatC[i]-y*throatS[i]+throatDrive[i]*source;
            throatY[i]=y*throatC[i]+x*throatS[i];
          }
          const vowel=.19*(under-dc)+(1.05-.48*aperture)*throatX[4]+(.17+1.09*aperture)*throatX[0]
            +(.06+.42*aperture)*throatX[1]+.19*throatX[2]+.085*throatX[3];
          dry+=cantabile*(vowel+.105*rasp-dry);
          pan*=1-.6*cantabile;
        }
        room+=ease*(s.wet-room);
        for(let i=0;i<4;i++)opt[i]+=ease*(s.c[i]-opt[i]);
        const shade=opt[0],prism=opt[1],depthT=opt[2],repeat=opt[3];
        const length=sr*(.017+.39*depthT*depthT),wall=.38-.28*repeat;
        let left=0,right=0,ret=0;
        for(let i=0;i<4;i++){
          let p=head[i]+offset[i]/win;if(p<0)p++;if(p>=1)p--;
          head[i]=p;
          const q=p<.5?p+.5:p-.5;
          const d=.008*sr+length*spread[i];
          const a=read(d+win*p),b=read(d+win*q);
          const w=1-Math.abs(2*p-1);
          const pitch=b+w*w*(3-2*w)*(a-b);
          const tap=prism*pitch+(1-prism)*read(d);
          damped[i]+=wall*(tap-damped[i]);
          const gain=.165+1.05*(i<2?1-shade:shade);
          const tone=gain*damped[i];
          left+=near[i]*tone;right+=(1-near[i])*tone;
          ret+=damped[i];
        }
        echoDC+=.007*(ret-echoDC);
        court[cursor]=Math.tanh(dry+(.013+.224*repeat)*(ret-echoDC));
        if(++cursor===span)cursor=0;
        const center=dry*(1-.32*room),wetGain=room*(.84+.27*prism);
        L[j]=Math.tanh(center+.035*pan+wetGain*left);
        R[j]=Math.tanh(center-.035*pan+wetGain*right);
      }
    }
    return {hit,process};
  }
  function draw(g,s,t,energy){
    const [sky,prism,reach,ret]=s.c,amber='#efb668',pearl='#ffe7b5',ink='#130e10',jade='#67d9ce';
    function end(fill,line,width=1){
      if(fill){g.fillStyle=fill;g.fill()}
      if(line){g.strokeStyle=line;g.lineWidth=width;g.stroke()}
    }
    function oval(x,y,a,b,fill,line,w){
      g.beginPath();g.ellipse(x,y,a,b,0,0,tau);end(fill,line,w);
    }
    function poly(p,fill,line,w){
      g.beginPath();g.moveTo(p[0],p[1]);
      for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
      if(fill)g.closePath();end(fill,line,w);
    }
    function metal(top,h,colors){
      const grad=g.createLinearGradient(0,top,0,top+h);
      colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c));return grad;
    }
    function flower(x,y,r,n,angle,fill,line){
      g.beginPath();
      for(let i=0;i<2*n;i++){
        const a=angle+i*pi/n,k=(i%2?.42:1)*r;
        g.lineTo(x+k*Math.cos(a),y+k*Math.sin(a));
      }
      g.closePath();end(fill,line);
    }
    g.save();g.lineJoin='round';g.lineCap='round';
    // The four mirror cells fold above and below the bridge.
    for(let i=0;i<4;i++){
      g.save();
      const light=s.wet*(i<2?1-sky:sky),x=121+i*186;
      const h=213+reach*(i+1)*14,glow=light*(.35+.65*energy);
      const col=i<2?jade:amber;
      g.translate(x,300);g.globalAlpha=.28+.38*s.wet+.28*glow;
      for(let k=0;k<4;k++){
        const w=90-6*k,d=h-9*k;
        g.beginPath();
        for(const sign of [1,-1]){
          g.moveTo(-w,0);
          g.bezierCurveTo(-w,d*.82*sign,-w*.85,d*.68*sign,0,d*sign);
          g.bezierCurveTo(w*.85,d*.68*sign,w,d*.82*sign,w,0);
        }
        end(k===0?'#16252c':k===2?'#0a161c':null,k===3?col:'#986837',k===0?2:1);
      }
      for(const sign of [1,-1]){
        g.save();g.translate(0,sign*(h-87));
        const radius=31+glow*20;
        g.rotate(sign*(.23+prism*1.88+energy*.14*Math.sin(t*5-i)));
        flower(0,0,radius*1.23,8,pi/8,'#142831',col);
        for(let j=0;j<8;j++){
          g.rotate(pi/4);
          poly([0,-4,10,-15,0,-radius,-10,-15],j%2?'#26444b':'#3c514c','#be9158');
        }
        flower(0,0,radius*.68,8,0,'#122429',amber);
        for(let k=0;k<=4*ret;k++)oval(0,0,5+k*2,5+k*2,null,col);
        oval(0,0,4+glow*4,4+glow*4,pearl);
        g.restore();
      }
      g.restore();
    }
    const brass=metal(290,20,['#70411e','#ffeaaa','#9c6029','#371c13']);
    const neck=metal(266,70,['#261615','#c88041','#50301d','#28171a','#0f0b0d']);
    // Ebony spike with turned brass ferrules.
    poly([672,295,787,298,798,300,787,302,672,305],brass,ink);
    for(let i=0;i<4;i++)oval(728+6*i,300,4,14-i*2,brass,ink);
    // A rounded walnut shell. The skin is inset in a ring of star inlay.
    g.save();g.translate(587,300);
    const shell=g.createRadialGradient(-49,-73,5,-12,-6,152);
    shell.addColorStop(0,'#dfa365');shell.addColorStop(.48,'#914527');shell.addColorStop(.84,'#36181a');shell.addColorStop(1,'#130c0c');
    oval(4,8,140,139,'#061119');
    oval(0,0,138,138,shell,'#bf783a',2);
    for(let k=0;k<48;k++){
      g.rotate(tau/48);
      poly([-6,-116,0,-134,6,-116,0,-110],k%2?'#6e3d26':'#9d532b','#c7904c',.8);
      if(k%2)flower(0,-122,6,6,0,pearl,null);
      else oval(0,-122,2.8,3.8,jade);
    }
    const skin=g.createRadialGradient(-23,-37,13,0,0,111);
    skin.addColorStop(0,'#fee5ac');skin.addColorStop(.76,'#d6ad77');skin.addColorStop(1,'#9f6740');
    oval(0,0,111,111,ink,amber,2);
    oval(0,0,105,105,skin,pearl,1.4);
    for(let i=0;i<87;i++){
      const a=i*2.39996,r=18+81*((i*.647)%1);
      oval(r*Math.sin(a),r*Math.cos(a),1+(i%4),.64,'#88552729');
    }
    for(let i=0;i<3;i++){
      const r=20+((t*65+26*i)%80);g.globalAlpha=energy*(1-r/104);
      oval(5,0,r,r,null,'#fff4d3',2);
    }
    g.restore();
    poly([86,280,441,264,499,249,512,273,512,327,499,351,441,336,86,320],neck,ink,3);
    for(let i=0;i<3;i++)oval(459+8*i,300,6,39+i*3,neck,amber);
    poly([104,281,497,273,497,327,104,319],'#28171a','#e3a659',1.7);
    poly([119,285,493,277,493,323,119,315],'#141519','#725645');
    // Four cross pegs, the nut and a faceted finial.
    for(let k=0;k<4;k++){
      const x=49+k*19,y=k%2?1:-1;
      poly([x,300,x,300+60*y],null,'#884b2e',8);
      oval(x,300+57*y,9,15,'#4b2a22',amber);
      oval(x,300+60*y,3,6,amber);
    }
    poly([28,279,107,274,121,283,121,317,107,326,28,321],neck,amber,1.5);
    for(let i=0;i<3;i++)oval(14+10*i,300,7,10+i*7,neck,amber);
    for(let i=0;i<4;i++)oval(49+19*i,300+(i%2?9:-9),4,4,'#46322b',pearl);
    oval(119,300,4,21,pearl,ink);
    // An isolated maple bridge bears on the head at two feet.
    for(const sign of [-1,1])oval(594,300+sign*29,10,11,'#72442a',ink);
    poly([590,266,598,266,601,301,598,334,590,334,587,301],'#e0ae67','#6c3715',2);
    poly([656,276,713,289,718,300,713,311,656,324],neck,ink,2);
    flower(692,300,10,8,0,jade,amber);
    const amplitude=energy*(1-s.damp),pos=400+300*s.angle/pi;
    for(let k=0;k<4;k++){
      const dy=k-1.5,y=300+dy*11;
      g.beginPath();g.moveTo(49+k*19,300+(k%2?9:-9));g.lineTo(119,300+dy*8);
      g.quadraticCurveTo(378,y+Math.sin(t*47+k)*amplitude*(k===2?8:2),594,y);
      g.lineTo(662,y);end(null,k===2?pearl:'#efe0ba',1+k*.22);
      oval(662,y,2.5,2.5,amber,ink);
    }
    g.translate(pos,300+(s.radius-.5)*120+Math.sin(t*5*s.rate)*32*s.rub);
    g.rotate(-.094);
    g.globalAlpha=.56+.4*s.rub;
    g.beginPath();g.moveTo(0,-170);g.quadraticCurveTo(63-20*s.rub,-65,13,172);
    end(null,'#311817',10);end(null,'#b96f37',5);end(null,amber,1);
    for(let i=-3;i<=3;i++)poly([i,-167,i*.5,0,11+i,159],null,pearl,.85);
    poly([6,140,26,140,22,177,9,177],ink,amber,2);
    oval(16,157,4,4,jade);
    g.restore();
  }

  register({
    id:'20',name:'Kamancha',color:'#efb668',root,create,draw,pluck:'Pluck',
    description:'A fretless spike fiddle sings through stretched skin into a mirrored court where four arches answer in harmony.',
    cue:'Bow high for a steady tone. Pull down for vibrato, slide sideways for a scoop, or bow deep and fast for a trill.',
    controls:[
      {name:'Skylight',value:.43,hint:'Aim at low vaults for octave and fourth below, or high vaults for fifth and octave above.'},
      {name:'Prism',value:.55,hint:'Turn four unison reflections into a choir of stretched skins.'},
      {name:'Reach',value:.32,hint:'Push the walls apart until the answers arrive as separate strokes.'},
      {name:'Return',value:.49,hint:'Recirculate reflections through increasingly dark wood.'}
    ],
    scenes:[
      {name:'At the bridge',c:[.46,.06,.06,.09]},
      {name:'Earth choir',c:[.025,.98,.41,.57]},
      {name:'Roof of stars',c:[.94,.89,.93,.91]}
    ]
  });
})();

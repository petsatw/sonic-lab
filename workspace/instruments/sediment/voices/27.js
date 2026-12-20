// Lodestone | iron dust assembling into seven suspended tongues
(()=>{
  const tau=2*Math.PI,cl=x=>Math.max(0,Math.min(1,x));
  function create(sr,seed){
    let state=seed|1;
    const rand=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296};
    const step=1/sr,cell=Math.ceil(sr/43);
    // A chain conducts a travelling transverse wave only while it has links.
    const wires=[132,198,264,330,396,528,660].map((f,k)=>({
      f,pos:k/6,buf:new Float32Array(cell),lp:0,built:0,kick:0,rattle:0,twist:0,load:0,
      curl:0,count:0,charge:0,coin:0,clock:rand(),lean:0,drive:0,l:o(k),r:o(6-k),lag:sr/f,sweep:0,loss:0,band:0,excite:0
    }));
    function o(k){return .33+.7*Math.sqrt(1-k/6)}
    let cursor=0,time=0,burst=0,spray=0,where=.35,fall=0,mag=0,sp=.5,d=.61,x=.37,prev=.37,vel=0;
    const tapLoss=Math.exp(-step*970),gritLoss=Math.exp(-step*160);
    const frame=Math.ceil(.6*sr),c=new Float64Array(4);
    let wet=-1,slot=0,orbit=0,brake=1;
    const coils=[0,1].map(i=>({wire:new Float32Array(frame),low:0,flux:0,pan:0,phase:.28*i,inc:0,cut:0,out:0}));
    function read(buf,off){
      let p=slot-off;if(p<0)p+=frame;
      const a=p|0;return buf[a]+(p-a)*(buf[a===frame-1?0:a+1]-buf[a]);
    }
    // The first joining links are audible before a whole tongue can resonate.
    // Each train keeps its own direction when gestures overlap.
    const trains=Array.from({length:3},()=>({live:0,progress:0,jump:0,level:0,reverse:false,wait:0,x:0,u:0,v:0,k:0,h:0,pan:0,dust:0,low:0,high:0,filter:0}));
    let next=0;
    function hit(v,a,r,m,s){
      where=cl(.5+a/tau);fall=r;
      const train=trains[next++%3];
      train.x=where;train.live=1;train.progress=0;train.jump=step/(.17+.24*r);
      train.reverse=!!m;train.level=1.21*v*(1-s.damp);train.wait=0;
      if(m)spray=cl(spray+v);else burst=cl(burst+v);
      for(const w of wires){
        const dst=Math.abs(w.pos-where);
        const scale=v*Math.exp(-dst*(m?2.85:7))*(1-s.damp);
        w.built=cl(w.built+.95*scale);
        w.count=Math.round(sr*(.03+(.18+.12*r)*(m?1-w.pos:w.pos)));w.charge=scale*(m?-.24:.44);
        w.rattle+=scale*(m?.24:.08);
        w.twist=Math.max(-.23,Math.min(.28,w.twist+scale*(m?.16:-.18)));
        if(m)w.clock=rand();
      }
    }
    function process(L,R,n,s){
      const dt=n*step,k=1-Math.exp(-dt*32);
      time+=dt;
      x+=k*(cl(.5+s.angle/tau)-x);d+=k*(s.radius-d);sp+=k*(s.rate-sp);
      vel+=k*(Math.min(1,Math.abs(x-prev)/dt*.4)-vel);prev=x;
      const mute=s.damp*(s.cloth?.67:1);
      mag+=k*(s.rub*(1-mute)-mag);
      burst*=Math.exp(-dt*(3.56+mute*54)); spray*=Math.exp(-dt*(2.73+mute*54));
      const wave=Math.sin(time*(.29+1.3*sp)+.42*Math.sin(time*.45));
      const focal=where+(1-cl(burst+spray))*(fall-.5)*.93;
      for(const w of wires){
        const zone=Math.abs(x+.065*wave-w.pos);
        const field=mag*(.06+.94*Math.exp(-zone*(10-7*d)));
        const hitPower=(.8*burst+.61*spray)*Math.exp(-Math.abs(w.pos-focal)*(9-6*cl(spray)));
        w.drive=cl(field+hitPower)*(1-mute);
        w.built+=(cl(1.6*w.drive)-w.built)*(1-Math.exp(-dt*(1.6+6*sp+25*mute)));
        w.twist*=Math.exp(-dt*17);
        w.lean+=(rand()-.5-w.lean)*dt*7;
        // The last free links shorten the effective length under load.
        const hz=w.f*s.pitch*(1+.012*(1-w.built)**2*(.5+d)+.018*w.lean+w.twist+.0023*wave);
        if(time===dt)w.lag=sr/hz-.65;
        w.sweep=(sr/hz-.65-w.lag)/n;
        w.loss=Math.exp(-(2.08+6.3*(1-w.built)+mute*(s.cloth?13:92))/hz);
        w.band=.39+.27*d+.05*cl(spray);
        w.excite=(.00083+sp*sp*.019+.039*vel+.016*cl(burst)+.028*cl(spray))*w.drive*48000*step;
      }
      const glide=wet<0?1:1-Math.exp(-dt*14);
      for(let i=0;i<4;i++) c[i]+=glide*(s.c[i]-c[i]);
      wet+=glide*(s.wet-wet);
      orbit+=dt*(.16+c[1]**3*10);
      const regen=.18+.74*c[3],soft=Math.exp(-step*27);
      const silence=1-s.damp*(s.cloth?.47:1);
      for(let i=0;i<2;i++){
        const coil=coils[i],sign=2*i-1;
        coil.pan=sign*(.76*(1-c[1])+c[1]*Math.sin(orbit));
        coil.cut=1-Math.exp(-tau*(165+4800*c[0]**2)*(1+sign*.51*c[1]*Math.cos(orbit))/sr);
        const target=c[2]<.5?1+(1-2*c[2])*(i?.5:1):1-(c[2]*2-1)*(i?1/3:.5);
        coil.inc=(1-target+sign*.035*c[1]**2*Math.cos(orbit))/(sr*.141);
      }
      for(let j=0;j<n;j++){
        let l=0,r=0;
        for(let h=0;h<7;h++){
          const w=wires[h],buf=w.buf;
          if(mute>.92)w.count=0;
          if(w.count>0&&--w.count===0)w.kick+=w.charge;
          w.clock+=w.excite;
          if(w.clock>=1){
            w.clock-=1;
            const f=Math.sqrt(w.drive)/(1+.64*vel+.46*cl(spray+burst))*(.31+1.16*rand())*(.48+.52*d);
            w.kick+=(rand()>.5?1:-1)*f*(.125+.105*vel+.011*cl(spray));
            w.rattle+=f*.12;
            w.clock-=rand()**2*4.7;
          }
          w.lag+=w.sweep;
          let index=cursor-w.lag;if(index<0)index+=cell;
          const i=index|0,sig=buf[i]+(index-i)*(buf[i+1===cell?0:i+1]-buf[i]);
          w.lp+=w.band*(sig-w.lp);
          const dust=(rand()-.5)*w.rattle;
          const push=(w.kick+dust)*(1-mute);
          w.kick*=tapLoss;w.rattle*=gritLoss;
          const a=w.lp*w.loss+push;
          buf[cursor]=a/(1+.029*a*a);
          w.load+=.008*(a-w.load);
          w.coin+=.25*(a-w.coin);const out=(w.coin-w.load)+.23*(a-w.coin);w.curl=a;
          l+=out*w.l;r+=out*w.r;
        }
        for(let h=0;h<3;h++){
          const b=trains[h];if(!b.live)continue;
          if(mute>.92){b.live=0;continue}
          if(b.progress<1&&--b.wait<=0){
            const frac=b.reverse?1-b.progress:b.progress;
            const freq=(573+b.x*514)*(1+2.37*frac*frac)*(.62+.81*rand())*s.pitch;
            const damp=Math.exp(-step*(b.reverse?480:364));
            b.k=damp*Math.cos(tau*freq*step);b.h=damp*Math.sin(tau*freq*step);
            b.v+=b.level*(.045+.148*rand())*(.61+.39*frac)*(rand()>.5?1:-1);
            b.dust=b.level*(.28+.54*rand());
            b.filter=.12+.56*frac;
            b.pan=cl(b.x+(frac-.5)*.56);
            b.wait=sr*(.003+(.001+.019*(1-frac))*(.28+1.67*rand()));
            b.progress+=b.jump*b.wait;
          }
          const u=b.u;
          b.u=u*b.k-b.v*b.h;b.v=b.v*b.k+u*b.h;
          b.dust*=1-step*372;
          b.low+=b.filter*((rand()-.5)*b.dust-b.low);
          b.high+=.063*(b.low-b.high);
          const knot=b.u+b.low-b.high;
          l+=knot*(1.07-b.pan*.74);r+=knot*(.33+b.pan*.74);
          if(b.progress>=1&&Math.abs(b.u)+Math.abs(b.v)<1e-6)b.live=0;
        }
        if(++cursor===cell)cursor=0;
        // Each rotating coil reads two overlapping windows of remanent flux.
        // Opposite polarity couples a pulse back into the neighboring core.
        brake=silence+(brake-silence)*soft;
        let coilL=0,cr=0;
        for(let i=0;i<2;i++){
          const coil=coils[i],w=coil.wire,p=coil.phase;
          const u=Math.sin(p*Math.PI),ww=u*u;
          const base=sr*(.052+i*.067);
          const raw=ww*read(w,base+p*.141*sr)+(1-ww)*read(w,base+(p<.5?p+.5:p-.5)*.141*sr);
          coil.phase+=coil.inc;coil.phase-=Math.floor(coil.phase);
          coil.low+=coil.cut*(raw-coil.low);
          coil.flux+=.004*(coil.low-coil.flux);
          coil.out=(coil.low-coil.flux)*(1+.84*(1-c[0]));
          const left=.5-.5*coil.pan;
          coilL+=left*coil.out;cr+=(1-left)*coil.out;
          w[slot]=brake*Math.tanh((i?r:l)+regen*(.47*coil.low-.53*coils[1-i].low));
        }
        if(++slot===frame)slot=0;
        const direct=1-.49*wet;
        L[j]=.91*Math.tanh(1.58*brake*(direct*l+wet*1.23*coilL));
        R[j]=.91*Math.tanh(1.58*brake*(direct*r+wet*1.23*cr));
      }
    }
    return {hit,process}
  }
  function draw(g,s,t,E){
    const [lift,orbit,span,rem]=s.c,mag=s.rub*(1-s.damp),pole=400+600*s.angle/tau;
    function rect(x,y,w,h,fill){g.fillStyle=fill;g.fillRect(x,y,w,h)}
    function line(x,y,X,Y,col,w=1){g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()}
    function oval(x,y,w,h,c){g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,0,0,tau);g.fill()}
    const grad=(x,y,a,b,c)=>{const p=g.createLinearGradient(x,y,a,b);c.forEach((k,i)=>p.addColorStop(i/(c.length-1),k));return p};
    const metal=['#131d26','#4f6670','#9eb6b7','#415054','#1d2832','#0d1119'];
    const brass=['#491d13','#eb9b54','#ffe8b6','#c46030','#752d1a','#29191b'];
    g.save();g.lineCap='round';
    const halo=g.createRadialGradient(400,300,15,400,300,385);halo.addColorStop(0,'#2c4952');halo.addColorStop(1,'#10151b');
    rect(0,0,800,600,halo);
    for(const sign of [-1,1]){
      g.save();g.translate(400,300);g.scale(1,sign);
      for(let i=0;i<5;i++){
        g.beginPath();g.moveTo(-280,118);g.bezierCurveTo(-279,250+i*9,259,250+i*9,280,118);
        g.strokeStyle=['#6e382a','#b56940'][i%2];g.lineWidth=2;g.stroke()
      }
      rect(-327,97,654,42,grad(0,97,0,139,metal));rect(-318,128,636,3,'#0d141b');
      rect(-328,85,656,12,grad(0,85,0,97,brass));
      for(let i=-3;i<=3;i++){
        const x=i*95;
        oval(x,120,7,7,'#080e14');oval(x,118,5,5,'#818585');line(x-3,118,x+3,118,'#13242a',2);
        rect(x-28,62,56,24,grad(x-28,0,x+28,0,metal));
        for(let j=0;j<5;j++)rect(x-31,65+j*4,62,2.9,grad(x-32,0,x+32,0,brass));
        const hot=Math.exp(-Math.abs(x+400-pole)*.013)*mag;
        rect(x-23,55,46,9,grad(x-23,0,x+23,0,metal));rect(x-24,54,48,2,'rgba(255,187,114,'+(.18+hot*.81)+')')
      }
      const arm=158+span*47;
      rect(-175,arm,350,15,grad(0,arm,0,arm+15,metal));
      const position=(pole-400)*.25+94*Math.sin(t*(.16+orbit**3*10))*orbit;
      g.translate(position,arm-16*lift);
      for(let j=0;j<8;j++)rect(-55,-17+j*5,110,4.8,grad(-55,0,55,0,brass));
      rect(-57,-19,114,3+rem*6,'#ffcc80');g.restore()
    }
    for(let h=0;h<7;h++){
      const center=115+h*95,hot=Math.min(1,E*.44+mag*Math.exp(-Math.abs(center-pole)*(.034-.025*s.radius)));
      for(let strand=-2;strand<=2;strand++){
        let u=center+strand*9;
        for(let i=0;i<31;i++){
          const k=(strand+9)*2.75+i*47.53+h*7.11;
          const len=107/31,a=i/31,v=246+i*len,open=(1-hot)*(1+Math.sin(k*2.39));
          const b=center+strand*9+Math.sin(k)*open*6+Math.sin(a*Math.PI)*(Math.sin(t*(.37+6*s.rate)+h)*hot*15+strand*3*s.radius);
          const fall=open*Math.sin(a*Math.PI)*13;
          line(u,v+fall,b,v+len+fall,i%3===0?'#e3b788':strand%2?'#b1ced1':'#86a0a5',1.6+Math.sin(k)*.5);u=b
        }
      }
    }
    for(const x of [68,732]){
      rect(x-19,144,38,312,grad(x-19,0,x+19,0,metal));
      for(let i=0;i<40;i++)rect(x-22,224+i*4,44,3.5,grad(x-22,0,x+22,0,brass))
    }
    g.restore()
  }

  register({id:'27',name:'Lodestone',color:'#ff9e69',root:132,create,draw,
    description:'Iron dust snaps into chains between seven suspended poles. Two coils follow their changing length.',
    cue:'Hold Gather, trace a slow diagonal, then race back across the poles to unzip the chains.',
    actions:['Latch','Scatter','Gather','Break','Screen'],axes:['Pull','Flux','Pole','Spread'],
    path:[[0,.08,.26,.19,.12],[.19,.14,.34,.56,.35],[.56,.84,.91,.78,.46],[.61,.16,.44,.94,.76],[.8,.48,.15,.36,.16],[1,.76,.66,.55,.09]],
    controls:[{name:'Lift',value:.49,hint:'Move two pickup coils between low and bright metal bands.'},
      {name:'Orbit',value:.24,hint:'Swing the coils back and forth over different chains.'},
      {name:'Span',value:.51,hint:'Unfold the armature into a deeper answering octave.'},
      {name:'Remanence',value:.7,hint:'Store more of each pulse in the returning magnetic field.'}],
    scenes:[{name:'Tempered wire',c:[.82,.17,.02,.27]},{name:'Black compass',c:[.07,.31,.99,.91]},{name:'Pinwheel',c:[.48,.97,.55,.76]}]});
})();

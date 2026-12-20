// Palimpsest | a time core of overlapping reed and vocal fragments
(()=>{
  const tau=Math.PI*2,clamp=x=>Math.max(0,Math.min(1,x));
  const steps=[.75,1,1.125,1.25,1.5,1.6666667,1.875,2,2.25,2.5,3];
  const size=32768,base=16384;
  function source(seed){
    let state=seed|1;
    function rand(){state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296}
    // A miniature source tape made anew from two unequal pulses and a breath jet.
    // Different bands bloom later than the initial tongue transient.

    const tape=[0,1].map(which=>{
      const buf=new Float32Array(size);
      const bands=(which?[[418,99,.24],[1073,157,.21],[2389,237,.116],[3191,220,.04]]:
        [[651,120,.48],[1193,117,.19],[2498,183,.09],[2988,280,.06]]).map(([f,bw,g])=>{
        const r=Math.exp(-Math.PI*bw/base);
        return {a:2*r*Math.cos(tau*f/base),b:-r*r,g:g*(1-r),y:0,z:0}
      });
      let ph=0,lp=0,dc=0,pressure=0,wow=0,grain=0;
      for(let i=0;i<size;i++){
        const t=i/base,r=rand()-.5;
        wow+=.001*(r-wow);grain+=.17*(r-grain);
        pressure+=.001*(.9+.07*Math.sin(t*5.2)-pressure);
        ph+=176*(1-.041*Math.exp(-17*t)+.009*Math.sin(t*33)*pressure+.081*wow)/base;
        ph-=Math.floor(ph);
        const reed=ph<.52+.026*Math.sin(t*3)?.5:-.44;
        const gate=ph<.63?Math.sin(ph*Math.PI/.63)**2:0;
        const a=which?reed:gate;
        lp+=.44*(a-lp);
        const src=pressure*(a-lp+.081*grain+.018*r)+r*.31*Math.exp(-t*93);
        let v=0;
        for(let j=0;j<4;j++){
          const m=bands[j],sample=m.y*m.a+m.z*m.b+src*m.g;
          m.z=m.y;m.y=sample;v+=sample
        }
        dc+=.03*(v-dc);buf[i]=((v-dc)*17+src*.42)*Math.min(1,(size-i)/740)
      }
      return buf
    });
    return {tape,state}
  }
  // Shared immutable recording, assembled before the first render quantum.
  const master=source(177);
  function create(sr,seed){
    const deck=seed===177?master:source(seed);
    const tape=deck.tape;
    let state=deck.state;
    function rand(){state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296}
    const grains=Array.from({length:18},()=>({index:0,inc:0,left:0,span:0,level:0,pan:0,source:tape[0],attack:0}));
    let pointer=0,drift=0,x=.37,y=.64,force=0,rate=.5,clock=0,time=0,scatter=0,pulse=0,position=.3,depth=.3,gesture=0;
    const inv=1/sr;
    function open(xx,yy,v,s,back){
      const n=Math.min(10,Math.floor(clamp(xx)*10.99));
      let g=grains[pointer++%18];
      if(g.left>0)for(let h=0;h<18;h++)if(grains[h].left<g.left)g=grains[h];
      const hz=steps[n]*s.pitch*(.996+.008*rand());
      const seconds=(.13+.8*yy)*(.73+.54*rand());
      g.span=Math.round(seconds*sr);g.left=g.span;
      g.index=back?size*.78+rand()*size*.21:size*.21*rand();g.inc=(back?-1:1)*hz*base*inv;
      g.level=v*(.61+.33*rand());g.pan=.14+.69*xx+.17*(rand()-.5);
      g.source=tape[rand()<yy?0:1];g.attack=back?.41:.024+.24*yy;
    }
    // Sliding strata. Each head only changes the delay and reading direction
    // for the next extraction. The current flake retains its own timing.
    const span=Math.ceil(sr*4.5);
    const store=new Float32Array(span),c=new Float64Array(4);
    const heads=Array.from({length:6},(_,i)=>({time:0,duration:0,p:0,r:0,low:0,dir:i%2?1:-1,pan:.27+.43*(i%2),fresh:true}));
    let write=0,wet=-1,mask=1,sheen=0,erase=false;
    function hit(v,a,r,m,s){
      position=clamp(.5+a/tau);depth=r;gesture=m;
      if(m)scatter=v*(1-s.damp);else pulse=v*(1-s.damp);
      open(position,r,1.54*v*(1-s.damp),s,m);
      if(!m)open(position*.82,r,.81*v*(1-s.damp),s,0);
    }
    function process(L,R,n,s){
      const dt=n*inv,k=1-Math.exp(-dt*21);
      const drag=clamp(.5+s.angle/tau)-x;
      x+=k*drag;y+=k*(s.radius-y);rate+=k*(s.rate-rate);
      drift+=k*(Math.min(1,3.2*Math.abs(drag))-drift);
      const damping=s.damp*(s.cloth?.61:1),loss=Math.exp(-inv*s.damp*(s.cloth?8:72));
      if(force<.002&&s.rub>.02&&damping<.1)clock=1;
      force+=k*(s.rub*(1-damping)-force);
      const ease=wet<0?1:1-Math.exp(-dt*14);
      wet+=ease*(s.wet-wet);
      for(let h=0;h<4;h++)c[h]+=ease*(s.c[h]-c[h]);
      const [burial,interval,flip,age]=c;
      const speed=interval<.25?.5:interval<.5?1:interval<.75?1.5:2;
      const deposit=.13+.69*age,shadow=1-.55*wet;
      const fade=Math.exp(-inv*38);
      const clear=1-s.damp*(s.cloth?.57:1);
      if(!erase&&mask<.04&&clear===0){
        store.fill(0);erase=true;sheen=0;
        for(const b of heads)b.low=0;
      }
      if(clear>0)erase=false;
      for(let j=0;j<n;j++){
        time+=inv;
        pulse*=1-inv*(4.4+damping*62);scatter*=1-inv*(3.7+damping*72);
        clock+=inv*(force*(5.2+16*rate*rate+8*drift)+pulse*17+scatter*34);
        if(clock>=1){
          clock-=.62+.72*rand();
          const strength=pulse+scatter+force;
          const local=force>pulse+scatter;
          const at=local?x+.07*Math.sin(time*(.14+rate))+(rand()-.5)*(.057+rate*.16):
            position+(rand()-.5)*(.14+.53*gesture);
          const power=Math.min(1,Math.max(strength,s.rub*(1-damping)));
          open(clamp(at),local?y:depth,power*(.99-.36*rate),s,local?rand()<.08+drift*.52:gesture);
        }
        let l=0,r=0;
        for(let i=0;i<grains.length;i++){
          const g=grains[i];if(g.left<=0)continue;
          const u=1-g.left/g.span,env=u<g.attack?u/g.attack:(1-u)/(1-g.attack);
          const p=g.index|0;
          const v=(g.source[p]+(g.index-p)*(g.source[(p+1)&32767]-g.source[p]))*g.level*env*env*(3-2*env);
          l+=v*(1.23-g.pan*.79);r+=v*(.44+g.pan*.79);
          g.index+=g.inc;if(g.index>=size)g.index-=size;else if(g.index<0)g.index+=size;
          g.level*=loss;g.left--;
        }
        mask=clear+(mask-clear)*fade;
        let l1=0,r1=0;
        for(let h=0;h<6;h++){
          const b=heads[h];
          if(b.time<=0){
            const u=.5+.5*Math.sin(time*1.4+h*2.39);
            const late=sr*(.016+(.58+h*.085)*burial*burial*2.83);
            const duration=sr*(.17+.38*age+u*.061);
            b.r=b.dir*(h<4?speed:speed*.5);
            b.duration=duration;
            b.time=b.fresh?duration*(.23+Math.floor(h/2)*.33):duration;b.fresh=false;
            b.p=write-late-duration*Math.max(0,b.r-1);
            if(b.p<0)b.p+=span;
          }
          const i=b.p|0;
          const raw=store[i]+(b.p-i)*(store[i+1===span?0:i+1]-store[i]);
          b.low+=(.34-.18*age)*(raw-b.low);
          const a=b.time/b.duration,w=(b.dir<0?flip:1-flip)*a*(1-a)*4;
          const sound=b.low*w;
          l1+=sound*(1.1-b.pan);r1+=sound*(.1+b.pan);
          b.p+=b.r;if(b.p<0)b.p+=span;else if(b.p>=span)b.p-=span;
          b.time--;
        }
        sheen+=.006*((l1+r1)*.5-sheen);
        store[write]=mask*Math.tanh(.71*(l+r)+deposit*((l1+r1)*.38-sheen*.5));
        if(++write===span)write=0;
        L[j]=.9*Math.tanh(mask*(shadow*l+wet*1.13*l1));
        R[j]=.9*Math.tanh(mask*(shadow*r+wet*1.13*r1));
      }
    }
    return {hit,process}
  }
  function draw(g,s,t,E){
    const [burial,interval,flip,age]=s.c,read=400+s.angle/tau*600,run=t*(.08+.8*s.rate),on=s.rub*(1-s.damp);
    const green='#82ecc9',ink='#0a2025',rose='#ffbe9e',pale='#e6f1d6';
    function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
    function path(c,w,...points){
      g.strokeStyle=c;g.lineWidth=w;g.beginPath();
      for(let i=0;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
      g.stroke()
    }
    function oval(x,y,w,h,c,b){g.beginPath();g.ellipse(x,y,w,h,0,0,tau);g.fillStyle=c;g.fill();if(b){g.lineWidth=1;g.strokeStyle=b;g.stroke()}}
    const vertical=(y,h,tones)=>{const b=g.createLinearGradient(0,y,0,y+h);tones.forEach((c,i)=>b.addColorStop(i/(tones.length-1),c));return b};
    g.save();
    const glow=g.createRadialGradient(400,300,60,400,300,405);
    glow.addColorStop(0,'#224a44');glow.addColorStop(1,'#10151b');rect(0,0,800,600,glow);
    for(let i=0;i<8;i++){
      const y=74+62*i;
      path('#355354',1,28,y,780,y)
    }
    for(const h of [0,1]){
      const x=167+466*h,y=h?464:136;
      const metal=vertical(y-79,158,['#afc3b7','#394e51','#091717','#508482']);
      oval(x,y,78,78,'#06171a',green);
      oval(x,y,71,71,metal);oval(x,y,63,63,ink,'#dbe2be');
      for(let j=0;j<11;j++)oval(x,y,59-3*j,59-3*j,'#0000',j%3?'#855445':'#cc927e');
      g.save();g.translate(x,y);g.rotate(run*(h?-1:1)*(.25+interval*2));
      for(let j=0;j<5;j++){
        g.rotate(tau/5);path('#415651',13,13,0,66,0);path('#c8b59e',2,13,-4,66,-4);
        oval(47,0,4,4,'#181b1f')
      }
      oval(0,0,19,19,'#b8b0a2','#438579');oval(0,0,9,9,ink);g.restore()
    }
    const top=182,height=236;
    rect(85,top,630,height,vertical(top,height,['#5e9388','#152526','#4b7c72','#0c1e20']));
    for(let h=0;h<2;h++){
      const x=h?712:86;
      oval(x,300,42,118,'#4a7e79',green);oval(x,300,34,110,ink,'#cce4c5');
      for(let j=0;j<8;j++)oval(x,300,31-3*j,105-j*11,'#0000','#366d63')
    }
    rect(87,192,626,216,vertical(192,216,['#10302d','#091417','#213c3c']));
    for(let row=0;row<9;row++){
      const y=204+row*24,phase=(run*(row%2?1:-1)*(3+11*interval)+row*5.1)%624;
      const hot=Math.exp(-Math.abs(row/8-s.radius)*6);
      const recover=Math.exp(-Math.abs(row/8-burial)*7);
      const b=row%2?rose:green;
      path('#59767188',.8,89,y+10,710,y+10);
      for(let j=0;j<104;j++){
        const x=90+(j*6+phase+624)%624;
        const z=Math.sin(2.79*j+row*7.7)*Math.sin(.24*j+row)*Math.sin(1.17*j+row*.42);
        const drive=Math.exp(-Math.abs(x-read)/97)*on;
        g.globalAlpha=Math.min(1,.16+.21*age+hot*drive+.45*E+recover*.3);
        const v=1.3+Math.abs(z)*(7+8*drive);
        rect(x,y-v,4,2*v,b);
        if(j%11===4)rect(x,y-8,2,2,pale)
      }
    }
    g.globalAlpha=1;
    rect(86,182,627,11,vertical(182,11,['#adc6bd','#2a363a','#687c72']));
    rect(86,407,627,11,vertical(407,11,['#c2cfb6','#234346','#132024']));
    for(let i=0;i<=60;i++){
      const x=100+10*i;
      path('#8ebfb4',1,x,173,x,173-(i%5?4:11));
      path('#8ebfb4',1,x,427,x,427+(i%5?4:11))
    }
    for(let i=0;i<3;i++){
      const x=read+(400-read)*.27*i+Math.sin(run*(i+1))*flip*i*19,y=204+192*burial;
      g.globalAlpha=i===0?1:.4+.44*flip;
      const col=i===0?pale:i===1?rose:green;
      path(col,2,x,174,x,425);rect(x-7,175,14,17,col);rect(x-7,407,14,17,col);
      rect(x-6,y-12,12,24,'#113233');rect(x-4,y-9,8,18,col)
    }
    g.globalAlpha=1;
    rect(340,111,120,28,ink);rect(340,458,120,28,ink);
    for(let j=0;j<18;j++){
      const v=.49+.46*Math.sin(j*.4+run);
      rect(347+j*6,132-16*v,4,16*v,green);rect(347+j*6,465,4,17*(1-v),rose)
    }
    g.restore()
  }

  register({id:'30',name:'Palimpsest',root:176,color:'#83e6c6',create,draw,
    description:'Synthetic reed and vowel fragments settle in a turning time core. Its read heads uncover older phrases beneath the new ones.',
    cue:'Hold Sift near the bottom, linger at one pitch, then sweep to the other side to hear older layers answer.',
    actions:['Inscribe','Peel','Sift','Seal','Blur'],axes:['Ink','Turn','Slice','Grain'],
    path:[[0,.19,.95,.6,.45],[.28,.24,.87,.77,.23],[.37,.59,.83,.71,.38],[.54,.57,.33,.61,.18],[.71,.87,.24,.65,.67],[.89,.33,.81,.56,.28],[1,.2,.91,.33,.24]],
    controls:[{name:'Burial',value:.32,hint:'Reach farther into the past, from a nearby shadow to a phrase held several seconds ago.'},
      {name:'Interval',value:.41,hint:'Read the old layers at a lower octave, unison, fifth or double speed.'},
      {name:'Inversion',value:.31,hint:'Turn up buried backward-moving fragments against the incoming voice.'},
      {name:'Patina',value:.73,hint:'Press faded copies back into the lower strata before they drift away.'}],
    scenes:[{name:'Veiled cantor',c:[.02,.03,.08,.47]},{name:'Backward tide',c:[.38,.46,.95,.71]},{name:'Family tree',c:[.79,.97,.68,.9]}]})
})();

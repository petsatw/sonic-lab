(()=>{
  'use strict';
  const pi=Math.PI,tau=2*pi,unit=x=>Math.max(0,Math.min(x,1));
  // Carved lengths span three octaves above the 88 Hz foot, including a 27/16 sixth.
  const span=[2,3,4,5,6,8,9,10,12,13.5,16];
  const N=span.length;
  const controls=[
    {name:'Teeth',value:.53,hint:'Set the time between the return wheel’s pegs.'},
    {name:'Mirror',value:.79,hint:'Turn the return comb over to reverse high and low notes.'},
    {name:'Tines',value:.44,hint:'Pull the plucked wire bank from bass through unison to glassy treble.'},
    {name:'Rewind',value:.67,hint:'Let the wheel replant lost strokes for longer canons.'}
  ];
  function create(sr,seed){
    let rng=seed|1;
    function rnd(){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return (rng>>>0)/4294967296}
    const vec=n=>new Float64Array(n);
    // Each seed drops onto a twisted paddle, hangs on its lip, then rolls
    // through to its next neighbor. The slope controls which end empties.
    const seeds=61,key=vec(seeds),due=vec(seeds),weight=vec(seeds),steps=vec(seeds),shell=vec(seeds),direction=vec(seeds);
    let next=0,tick=0,clock=0,shaft=0,last=.37,flow=0,grip=0,tilt=.37,turn=.5,size=.64,pitch=0,damping=0,wet=0;
    let shiver=0, rasp=0, raspV=0, dust=0, air=0,pod=0,brush=0,flutter=0,husk=0,scatter=0,crush=0,hand=0;
    const amp=vec(N),contact=vec(N);
    const K=N*3,A=vec(K),B=vec(K),C=vec(K),S=vec(K);
    const spring=Math.exp(-344/sr),loss=Math.exp(-171/sr),knuckle=Math.exp(-113/sr),rattle=Math.exp(-62/sr);
    const jitter=1-Math.exp(-tau*3720/sr);
    const offset=vec(N);
    for(let j=0;j<N;j++)offset[j]=1+(rnd()-.5)*.006;
    // Strokes press pins into a three-second belt in 1 ms intervals.
    // One comb reads forward. A second comb returns through short groups
    // in reverse order, facing the opposite end of the tuned wire bank.
    const track=3001,belt=vec(track*N),stamp=vec(track),pins=vec(N),wireX=vec(N),wireY=vec(N),c=vec(4),co=vec(N),si=vec(N);
    let generation=1,held=false,cursor=0,readHead=0,spanMs=0,dc=0;
    function strike(j,f,h){
      pins[j]+=f; amp[j]+=f;contact[j]=h;shiver+=f*(.31+.3*h);
      brush+=f*(.13+.29*h);husk+=f*(.21+.13*h);hand=j/(N-1)-.5;
    }
    function release(j,f,h,dir,how,wait){
      const q=next++%seeds;
      key[q]=j;weight[q]=f;shell[q]=h;direction[q]=dir;steps[q]=how;due[q]=clock+wait;
    }
    function hit(v,a,r,m,s){
      const f=v*(1-s.damp);if(f<=0)return;
      const x=.5+a/tau,j=Math.round(unit(x)*(N-1));
      const dir=x>.5?-1:1;
      if(!m){
        strike(j,1.45*f,r);
        for(let i=0;i<1+f*3;i++)release(j,.29*f*(.6+rnd()),r,dir,2+Math.floor(4*r),.026+rnd()*.1);
      }else{
        strike(j,.51*f,r);
        scatter+=f*.21;crush+=f;
        for(let i=0;i<13+20*f;i++){
          const start=Math.round(unit(x+(rnd()-.5)*(.12+.54*r))*(N-1));
          release(start,f*(.09+.24*rnd()),r*.83+.16*rnd(),dir,3+Math.floor(5*rnd()),1.17*rnd()**1.26);
        }
      }
    }
    function advance(){
      const dt=.001;
      clock+=dt;shaft+=dt*(.87+4.2*turn);
      const flick=Math.min(.9,Math.abs(tilt-last)*80);
      last=tilt;
      flow+=dt*(1.3+20*turn**1.9+42*flick)*grip*(.9+.37*Math.sin(shaft)+.17*Math.cos(3.71*shaft));
      if(flow>=1&&grip>.02){
        flow-=1;
        const x=unit(tilt+.16*Math.sin(shaft*.73)+(rnd()-.5)*size*.34);
        const j=Math.round(x*(N-1)),dir=x>.5?-1:1;
        release(j,(.41+.65*rnd())*grip,size*.79+.2*rnd(),dir,1+Math.floor(5*size+rnd()),0);
        for(let p=0;p<size*5;p++)release(j,(.073+.1*rnd())*grip,size,dir,2,.011+.17*rnd());
      }
      for(let i=0;i<seeds;i++){
        if(!steps[i])continue;
        if(damping>.83){steps[i]=0;continue}
        weight[i]*=1-.023*damping;
        if(due[i]>clock)continue;
        const j=key[i],face=Math.sin(j*1.83+shaft);
        strike(j,weight[i],shell[i]);
        if(--steps[i]===0)continue;
        if(j===0||j===N-1)direction[i]=j===0?1:-1;
        if(rnd()>.18)key[i]+=direction[i];
        weight[i]*=.62+.23*rnd();
        due[i]+= (.018+.22*(1-turn)**1.45)*(.34+.55*rnd()+.53*face*face)*(.74+.61*shell[i]);
      }
    }
    const tube=vec(Math.ceil(sr/60));
    let write=0,tone=0,click=0,palm=0;
    function tooth(){
      if(--spanMs<=0){
        const period=Math.floor(147+c[0]*1280);
        readHead=(cursor+track-1)%track;
        spanMs=period;
      }
      if(damping>.68&&!held){held=true;generation++}
      if(damping<.5)held=false;
      const forward=(cursor+track-Math.floor(93+c[0]*1250))%track;
      for(let j=0;j<N;j++){
        const a=stamp[forward]===generation?belt[forward*N+j]:0;
        const b=stamp[readHead]===generation?belt[readHead*N+N-1-j]:0;
        const trigger=held?0:(a+(b-a)*c[1])*(1-damping);
        belt[cursor*N+j]=held?0:Math.tanh(pins[j]+trigger*c[3]*.74);
        pins[j]=0;
        wireX[j]+=trigger*(.11+.094*c[3])*(1.09-.042*j);
      }
      stamp[cursor]=generation;
      cursor=(cursor+1)%track;readHead=(readHead+track-1)%track;
    }
    function process(L,R,n,s){
      const dt=n/sr,a=1-Math.exp(-dt*23);
      if(!pitch){c.set(s.c);pitch=s.pitch;wet=s.wet;tilt=.5+s.angle/tau;last=tilt;turn=s.rate;size=s.radius}
      pitch+=a*(s.pitch-pitch);tilt+=a*(.5+s.angle/tau-tilt);turn+=a*(s.rate-turn);size+=a*(s.radius-size);
      grip+=a*(s.rub*(1-s.damp)-grip);damping+=a*(s.damp*(s.cloth?.13:1)-damping);wet+=a*(s.wet-wet);
      for(let j=0;j<N;j++){
        const f=44*span[j]*pitch*offset[j];
        for(let m=0;m<3;m++){
          const z=j*3+m;
          const hz=f*(m===0?1:m===1?3.98+.097*Math.cos(j):7.72+.28*Math.sin(3*j));
          const r=Math.exp(-((m===0?4.18+.38*j:m===1?24+j*1.53:84+j*4)+damping*(89+42*m))/sr);
          C[z]=Math.cos(tau*hz/sr)*r;S[z]=Math.sin(tau*hz/sr)*r;
        }
      }
      for(let j=0;j<4;j++)c[j]+=a*(s.c[j]-c[j]);
      for(let j=0;j<N;j++){
        const hz=44*span[j]*pitch*2**(2*c[2]-1);
        const decay=Math.exp(-(1.72+3.7*(1-c[3])+.149*j+damping*81)/sr);
        co[j]=Math.cos(tau*hz/sr)*decay;si[j]=Math.sin(tau*hz/sr)*decay;
      }
      const bristle=2*Math.sin(3.14159*(1720+1240*size)/sr),fade=Math.exp(-1820/sr),trail=Math.exp(-15/sr),flick=Math.exp(-971/sr);
      const dtube=sr/(pitch*(137+34*size)),pole=.73-.64*damping;
      for(let i=0;i<n;i++){
        if(--tick<=0){advance();tooth();tick+=sr*.001}
        const white=2*rnd()-1;
        air+=jitter*(white-air);pod+=.11*(air-pod);flutter+=.03*(pod-flutter);
        let mid=(air-pod)*brush+(pod-flutter)*(husk*.73+scatter)+.24*crush*flutter,side=mid*hand;
        shiver*=trail*(1-.004*damping);
        if(rnd()<.001+.015*turn) dust+=.106*shiver*rnd();
        dust*=flick;
        raspV=(raspV-bristle*rasp+.173*white*dust)*fade;
        rasp+=bristle*raspV;
        mid+=(air-pod)*dust+.51*rasp;
        brush*=spring;husk*=loss;scatter*=rattle;crush*=knuckle;
        for(let j=0;j<N;j++){
          const k=3*j;
          if(amp[j]>0){
            const hit=amp[j],h=contact[j];
            A[k]+=hit*.204*(1.15-.39*h);
            A[k+1]+=hit*.091*(.27+.91*h);
            A[k+2]+=hit*.049*(.11+1.42*h*h);
            amp[j]=0;
          }
          let ring=0;
          for(let z=k;z<k+3;z++){
            const x=A[z];A[z]=x*C[z]-B[z]*S[z];B[z]=B[z]*C[z]+x*S[z];ring+=B[z];
          }
          mid+=ring;side+=.61*(j/5-1)*ring;
        }
        const u=write+tube.length-dtube,j=u|0;
        const back=tube[j%tube.length]+(u-j)*(tube[(j+1)%tube.length]-tube[j%tube.length]);
        tone+=.57*(back-tone);
        tube[write]=.22*mid+brush*(air-pod)+husk*pod-.81*pole*tone;
        if(++write===tube.length)write=0;
        click+=.16*(mid-click);palm+=.079*(click-palm);
        const body=.78*mid+.48*click-.14*palm+.68*tone;
        let reply=0,arc=0;
        for(let j=0;j<N;j++){
          const last=wireX[j];
          wireX[j]=last*co[j]-wireY[j]*si[j];wireY[j]=wireY[j]*co[j]+last*si[j];
          reply+=wireY[j];arc+=wireY[j]*(j-5)*.107;
        }
        const mixed=body*(1-.33*wet)+reply*wet,spread=side*(1-.33*wet)+arc*wet;
        dc+=.0019*(mixed-dc);
        L[i]=.9*Math.tanh(mixed-dc-spread);R[i]=.9*Math.tanh(mixed-dc+spread);
      }
    }
    return {hit,process};
  }
  function draw(g,s,t,e){
    g.save();
    const [teeth,mirror,tines,rewind]=s.c;
    const cream='#f5dfa4',ink='#191913';
    const spin=t*(.87+4.2*s.rate),pitch=s.rub*(s.angle/pi)*.089;
    const gr=(x,y,X,Y,colors)=>{
      const d=g.createLinearGradient(x,y,X,Y);colors.forEach((v,i)=>d.addColorStop(i/(colors.length-1),v));return d;
    };
    const cedar=['#4b2118','#954731','#ec9d58','#b66035','#e89658','#56271c'];
    const iron=['#242a29','#73796e','#f3e6b5','#878266','#353730','#a28456','#3c352b'];
    function rod(x,y,X,Y,c,w=1){
      g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();
    }
    function oval(x,y,u,v,c,b,w=1){
      g.beginPath();g.ellipse(x,y,u,v,0,0,tau);
      if(c){g.fillStyle=c;g.fill()}
      if(b){g.lineWidth=w;g.strokeStyle=b;g.stroke()}
    }
    function reel(x,y,r,dir){
      const rim=gr(x-r,y-r,x+r,y+r,iron);
      g.save();g.translate(x,y);g.rotate(t*dir*(1.14-.76*teeth));
      oval(0,0,r,r,'#202725',rim,7);oval(0,0,r-7,r-7,null,'#8d895b',2);
      const spokes=13+Math.floor((1-teeth)*11);
      for(let i=0;i<spokes;i++){
        const q=tau*i/spokes;
        rod(11*Math.cos(q),11*Math.sin(q),(r-9)*Math.cos(q),(r-9)*Math.sin(q),'#625336',3);
        oval((r-12)*Math.cos(q),(r-12)*Math.sin(q),2.2,2.2,i%2?cream:'#ca8f41');
      }
      oval(0,0,14,14,rim);oval(0,0,7,7,ink,cream,1.4);g.restore();
    }
    // Brass escapement above the body. The comb length tracks register.
    const metal=gr(0,90,0,185,iron);
    g.lineCap='round';
    for(let y of [100,192]){
      rod(211,y,589,y,'#4d4736',9);
      rod(211,y-1,589,y-1,'#c7ac77',1.2);
      for(let j=0;j<65;j++){
        const x=211+(t*45*(1-teeth*.8)*(y===100?1:-1)+j*6+390000)%390;
        rod(x,y-2,x,y+2,'#908355',1.2);
      }
    }
    rod(211,146,589,146,metal,14);
    for(let i=0;i<N;i++){
      const x=285+i*23;
      const q=(i/10)*(1-mirror)+(1-i/10)*mirror;
      const length=(57-34*q)*(.94-.38*tines);
      rod(x,146-length+6,x,146+length,ink,9);
      rod(x,146-length+6,x,146+length,gr(x-3,0,x+3,0,iron),7);
      oval(x,146,2.4,2.4,'#292b25');
      oval(x,146+length,2.1+1.3*e,2.1+1.3*e,cream);
    }
    reel(211,146,46,1);reel(589,146,46,1-2*mirror);
    for(const x of [211,589]){
      rod(x,204,x,224,'#716643',10);
      rod(x,204,x,224,'#ccc89c',3);
    }
    g.translate(400,301);g.rotate(pitch);
    const wall=gr(0,-86,0,86,['#3c463b','#24332b','#14221e','#253d30','#12211b']);
    const wood=gr(0,-84,0,84,cedar);
    g.fillStyle=wall;g.fillRect(-302,-85,604,170);
    oval(-300,0,24,86,wood,'#ac9f68',2);
    oval(-298,0,16,76,ink);
    // Rear half of the spiral lies in shadow behind resonant cedar paddles.
    function helix(front){
      for(let i=0;i<224;i++){
        const x=-292+584*i/224,z=tau*5.5*i/224+spin;
        if((Math.cos(z)>0)!==front)continue;
        const y=68*Math.sin(z),z2=z+tau*5.5/224;
        rod(x,y,x+584/224,68*Math.sin(z2),front?'#c39965ce':'#72593b',front?3:5);
      }
    }
    helix(false);
    rod(-306,0,310,0,ink,15);rod(-306,-2,310,-2,gr(0,-8,0,5,iron),9);
    for(let j=0;j<N;j++){
      const x=(j-5)*52;
      const a=spin+j*1.83;
      const h=16+Math.abs(Math.cos(a))*51;
      g.save();g.translate(x,0);g.rotate(.32*Math.sin(a)+.084*e*Math.cos(j*18.11+t*21));
      g.fillStyle=gr(-14,0,14,0,cedar);g.fillRect(-14,-h,28,h*2);
      oval(0,-h,14,4,'#d99750','#813d1d',1.4);
      oval(0,h,14,4,'#753320');
      for(let i=0;i<6;i++){
        const u=-11+4.1*i;
        rod(u,-h+4,u+Math.sin(j+i)*2,h-3,'#492a1b4a');
      }
      oval(0,0,8,8,'#3e3120','#e6bb76',2);
      oval(0,0,3.4,3.4,'#ceae62');g.restore();
    }
    for(let i=1;i<=81;i++){
      const r=2.4+1.27*Math.sin(i*3.79)+1.3*s.radius;
      const phase=(Math.abs(Math.sin(i*71.2))+t*(.154+.42*s.rate)*(i%3+1))%1;
      const d=s.rub*.64+.36*e;
      const x=282*Math.sin(i*99.1)*(1-.81*d)+d*(s.angle/pi*221+Math.cos(i+spin)*45);
      const y=74-d*139*(1-phase*phase)-Math.abs(Math.cos(i))*13;
      oval(x,y,r*1.38,r,i%3?'#ddba70':'#88a960','#382918',.65);
      oval(x-r*.37,y-r*.38,r*.67,.73,'#fff3ae');
    }
    helix(true);
    g.fillStyle=gr(0,-84,0,79,['#8ba39034','#eeffd829','#ffffff00','#d7ffec0a','#edf2bb17']);
    g.fillRect(-302,-85,604,170);
    rod(-300,-85,302,-85,'#b7c4af',2);rod(-300,85,302,85,'#968f5e',2);
    rod(-283,-62,296,-62,'#faffe631',8);rod(-283,-52,296,-52,'#faffe63b',1.5);
    for(const x of [-296,291]){
      g.fillStyle=gr(0,-88,0,87,iron);g.fillRect(x-10,-87,20,174);
      for(let j=-2;j<=2;j++)oval(x,j*33,3,3,'#403922','#dfcf9d',1.2);
    }
    oval(306,0,23,87,wood,'#d7ac6b',3);
    oval(306,0,12,63,'#3d2e24','#753e2a',2);
    oval(306,0,7,35,null,'#c1834e',2);
    const handle=66*Math.cos(spin);
    rod(306,0,329,handle,metal,7);oval(329,handle,11,11,'#9b4430','#ffcf86',2);
    // Rewind spring visible through the open bottom rail.
    rod(-191,96,-161,137,'#7c633b',8);rod(191,96,161,137,'#7c633b',8);
    rod(-161,137,161,137,'#f3d48e',3);
    const d=18+74*rewind;
    for(let j=0;j<13;j++)oval((j-6)*d/6,137,5,11,null,metal,2);
    oval(-d-8,137,7,7,cream);oval(d+8,137,7,7,cream);
    g.restore();
  }

  register({id:'23',name:'Helix Orchard',root:88,color:'#d5dc84',controls,create,draw,actions:['Plant','Scatter','Twist','Trap','Pad'],axes:['Handful','Spin','Entry','Seed'],
    description:'Seeds tumble through a twisted cedar spindle. A memory wheel plays their tracks back on tuned wires.',
    cue:'Plant at either end, then Scatter. Raise Mirror to turn the answering pattern inside out.',
    path:[[0,.17,.43,.55,.29],[.14,.3,.26,.4,.3],[.25,.57,.77,.58,.51],[.4,.86,.3,.69,.71],[.61,.34,.56,.72,.29],[.77,.07,.37,.61,.34],[.91,.72,.64,.49,.72],[1,.79,.1,.24,.2]],
    scenes:[
      {name:'Root after root',c:[.18,.02,.06,.84]},
      {name:'Backward bloom',c:[.88,1,.5,.93]},
      {name:'Cloud seed',c:[.28,.42,.98,.36]}
    ]});
})();

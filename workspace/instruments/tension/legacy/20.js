(() => {
  'use strict';
  const pi=Math.PI, tau=2*pi, root=176;
  const ratio=[1,1.0048,1.574,2.387,2.414,3.822,4.673,5.91,7.14,9.01,10.49,13.72,17.1,21.95];
  const mass=[1,.38,.25,.47,.18,.31,.23,.2,.154,.142,.12,.105,.07,.046];
  const span=[2.88,1.76,1.12,1.52,.81,1.21,.76,.54,.45,.42,.29,.245,.145,.13];
  const scale=[1,1.125,1.25,1.5,1.75,2, .5,.625,.75,.875,1.125,1.5];
  const spacing=x=>.72*Math.pow(.095,x);
  const gear=x=>.72+1.56*x;
  const bell=(k,s)=>scale[k]**(s*1.92)*(.999+.003*Math.sin(k*4.16));
  function create(sr,seed){
    let rng=seed|1;
    function noise(){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return rng/2147483648}
    const vector=n=>new Float64Array(n),n=ratio.length,N=n+36;
    const x=vector(N),y=vector(N),c=vector(N),q=vector(N),pan=vector(N),amp=vector(n);
    const drive=vector(n),ceiling=vector(n),inject=vector(n);
    const length=Math.ceil(.018*sr),hits=vector(length*n),contact=vector(length);
    const trains=Array.from({length:32},()=>({energy:0,lane:0,sign:0,step:0,dist:0,hard:0}));
    const hammer=vector(12),strike=vector(12);
    let finger=0,index=0,dust=0,grain=0,slip=0,lean=0,clatter=0,thump=0;
    const padLoss=Math.exp(-1/(sr*.032));
    let first=true,pitch=1,wet=0,rub=0,damp=0,speed=.5,place=.5,depth=.65,bowPhase=0,grab=0;
    const controls=vector(4),hammerDecay=Math.exp(-1/(.00076*sr)),pulse=1-hammerDecay;
    for(let i=0;i<n;i++)pan[i]=.26*Math.sin(i*3.88-.4);
    for(let k=0;k<12;k++)for(let j=0;j<3;j++)pan[n+k*3+j]=.74*(k%6-2.5)/2.5;
    function launch(e,pos,touch,hard){
      for(let row=0;row<2;row++){
        const t=trains[index];index=(index+1)%trains.length;
        t.sign=(pos<.5?1:-1)*(row?-1:1);
        t.step=t.sign>0?0:5;t.dist=.67+.47*Math.abs(pos-.5);
        t.energy=e*(row?.29+.88*touch:1.17-.88*touch);
        t.lane=row;t.hard=hard;
      }
    }
    function hit(v,a,r,m,s){
      if(!v)return;
      const pos=.5+.5*a/pi;
      const impact=v*(.59+.41*v)/(1+Math.hypot(x[0],y[0])*1.4);
      const heavy=m===1;
      if(heavy)clatter=Math.min(1,clatter+.92*impact);
      for(let i=0;i<n;i++){
        const shape=Math.cos((.37+pos*.94)*(1+(i>>1))*pi+.58*i);
        const edge=i<2?.72+.29*shape:i===2?(heavy?1.87:.35)*r:(.27+.73*Math.abs(shape))*(shape<0?-1:1);
        inject[i]=mass[i]*edge*(.39+.63*r+.22*Math.cos((i+1)*r))*impact;
      }
      // A light tangent tap compresses one ridge. A palm flattens several,
      // then the hinges spring back against the outer stop.
      for(let j=0;j<(heavy?3:1);j++){
        const len=Math.max(5,Math.round(sr*(heavy?[.0021,.00057,.00033][j]:.00051)*(1.25-.58*v)));
        const at=heavy?Math.round(sr*[0,.0036+.002*r,.0083+.004*pos][j]):0;
        for(let k=0;k<len;k++){
          const offset=(finger+at+k)%length;
          const u=(1-Math.cos(tau*(k+.5)/len))/len;
          const f=u*(heavy?[.46,-.157,.091][j]:.44);
          contact[offset]+=noise()*u*Math.sqrt(len)*impact*(heavy?.216:.057);
          for(let i=0;i<n;i++){
            const spread=heavy?.92*(j===0?1:Math.sin(i*.93+j))*(i>2?1.43:1):1;
            hits[offset*n+i]+=inject[i]*f*spread;
          }
        }
      }
      launch(impact*s.wet*(heavy?.78:1),heavy?1-pos:pos,heavy?1-r:r,heavy?.94:.36);
    }
    function process(L,R,frames,s){
      const ease=first?1:1-Math.exp(-frames/(sr*.018)),base=tau/sr;
      for(let i=0;i<4;i++)controls[i]+=ease*(s.c[i]-controls[i]);
      pitch+=ease*(s.pitch-pitch);damp+=ease*(s.damp-damp);place+=ease*(.5+s.angle/tau-place);
      depth+=ease*(s.radius-depth);speed+=ease*(s.rate-speed);
      if(first)wet=s.wet;
      first=false;
      const pace=controls[0],offset=controls[1],tune=controls[2],returning=controls[3];
      const headroom=1/(1+1.22*pace**5*returning**3);
      const shift=1/(sr*spacing(pace)),cross=gear(offset);
      const mute=damp*(s.cloth?5:53),bias=depth*depth;
      const friction=s.rub*(.22+.78*Math.sqrt(speed))*(1-damp);
      for(let i=0;i<N;i++){
        let hz,loss;
        if(i<n){
          const align=.2+.8*Math.cos(pi*place*(1+(i>>1))+.47*i)**2;
          const fav=i===0?1-.42*bias:i===1?.59:i===3?.35+1.52*bias:.45+.69*speed;
          amp[i]=(.32+.68*align)*mass[i]*fav;
          drive[i]=(i<5?45:25)*friction*(.65+.47*align)/sr;
          ceiling[i]=.245*friction*amp[i];
          hz=ratio[i]*root*pitch;
          loss=1/span[i]+mute*(1+.47*i*s.cloth);
        }else{
          const k=Math.floor((i-n)/3),j=(i-n)%3;
          hz=bell(k,tune)*root*pitch*(j===0?1:j===1?2.533+.004*(k%5):5.163+.015*(k%3));
          loss=(1.12+j*.91)/(.28+1.22*returning)+mute*(s.cloth?.6+.25*j:.93);
        }
        const w=base*Math.min(sr*.46,hz),d=Math.exp(-loss/sr);
        c[i]=Math.cos(w)*d;q[i]=Math.sin(w)*d;
      }
      const slew=1-Math.exp(-1/(sr*.008));
      for(let f=0;f<frames;f++){
        rub+=slew*(friction-rub);wet+=slew*(s.wet-wet);
        const z=noise();
        grain+=.19*(z-grain);lean+=.00046*(grain-lean);
        slip+=.017*(grain-slip);dust+=.38*(contact[finger]-dust);contact[finger]=0;
        const scrape=(grain-slip)*rub*(.023+.07*depth);
        // The palm briefly bears on the vibrating folds. The porcelain
        // underside chatters against the stops until contact pressure falls.
        thump+=.038*(z-thump);
        const rattle=1.25*clatter*(.57*thump+.18*grain+.027*z);
        clatter*=padLoss;
        let l=dust+scrape+rattle,r=l,vel=0;
        for(let i=0;i<n;i++){
          const a=x[i],b=y[i],energy=a*a+b*b,target=ceiling[i]*ceiling[i];
          const push=drive[i]*(target-energy)/(target+energy+1e-9);
          const k=n*finger+i;
          const u=b+b*push+hits[k]+amp[i]*(scrape*.0031+rattle*.014)-clatter*b*47/sr;
          hits[k]=0;
          x[i]=a*c[i]+u*q[i];y[i]=u*c[i]-a*q[i];
          const w=x[i];l+=w*(1-pan[i]);r+=w*(1+pan[i]);vel+=y[i]*mass[i];
        }
        if(++finger===length)finger=0;
        grab+=.003*(Math.abs(vel)-grab);
        if(rub>.025){
          bowPhase+=shift*(.21+.28*speed)*(1+.19*lean);
          if(bowPhase>=1){
            bowPhase-=1;
            launch(rub*(.48+Math.min(.47,grab*4))*wet,place,depth,speed);
          }
        }else bowPhase=.89;
        // The two rows travel at different rates. Each passage throws a
        // spring hammer. Reflections preserve direction and remaining distance.
        for(let j=0;j<trains.length;j++){
          const t=trains[j];if(t.energy<.001)continue;
          if(damp>.001)t.energy*=1-mute/sr;
          t.dist-=shift*(t.lane?cross:1);
          if(t.dist>0)continue;
          const k=t.step+t.lane*6;
          hammer[k]+=t.energy*headroom;
          strike[k]=t.hard;
          t.energy*=.77+.195*returning;
          t.step+=t.sign;
          if(t.step<0||t.step>5){
            t.sign=-t.sign;t.step+=2*t.sign;t.energy*=.78*returning;
          }
          t.dist+=1;
        }
        let airL=0,airR=0;
        for(let k=0;k<12;k++){
          const old=hammer[k],force=old*pulse;
          hammer[k]*=hammerDecay;
          for(let j=0;j<3;j++){
            const i=n+k*3+j;
            const a=x[i],b=y[i]+force*(j===0?.214:j===1?.046+.093*strike[k]:.022+.081*strike[k]);
            x[i]=a*c[i]+b*q[i];y[i]=b*c[i]-a*q[i];
            const w=x[i];airL+=w*(1-pan[i]);airR+=w*(1+pan[i]);
          }
        }
        const direct=.91-wet*.35;
        L[f]=.82*Math.tanh((l*direct+airL*wet)/.82);
        R[f]=.82*Math.tanh((r*direct+airR*wet)/.82);
      }
    }
    return {hit,process};
  }
  register({id:'20',name:'Kiln Relay',root,color:'#ffaf80',pluck:'Strike',
    description:'A pleated porcelain spine fires two couriers through banks of tuned clay hammers moving in opposite directions.',
    cue:'Strike at the left end, accelerate the relay and widen the intervals as the couriers cross.',
    controls:[
      {name:'Pace',value:.49,hint:'Change the interval between hammer throws, even in midflight.'},
      {name:'Gearing',value:.5,hint:'Shift the lower courier from slow pursuit to overtaking the upper row.'},
      {name:'Span',value:.52,hint:'Stretch the steps from a close unison to a wide climbing chord.'},
      {name:'Return',value:.54,hint:'Let the couriers rebound and leave the clay plates ringing.'}
    ],
    scenes:[
      {name:'One procession',c:[.15,.18,.09,.14]},
      {name:'Three over two',c:[.53,.5,.52,.67]},
      {name:'Runaway kiln',c:[.97,.94,.91,.96]}
    ],create,draw
  });
    function draw(g,s,t,energy){
    const [pace,offset,tune,returning]=s.c;
    const glow=energy*s.wet,brass='#d59a6b',kiln='#ff8646',coal='#201b21';
    function line(x,y,z,w,stroke,weight=1){
      g.beginPath();g.moveTo(x,y);g.lineTo(z,w);g.strokeStyle=stroke;g.lineWidth=weight;g.stroke();
    }
    function poly(points,fill,stroke,thick=1){
      g.beginPath();g.moveTo(...points[0]);
      for(let i=1;i<points.length;i++)g.lineTo(...points[i]);
      g.closePath();g.fillStyle=fill;g.fill();
      if(stroke){g.strokeStyle=stroke;g.lineWidth=thick;g.stroke()}
    }
    function disc(x,y,r,fill,stroke,thick=1){
      g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=fill;g.fill();
      if(stroke){g.strokeStyle=stroke;g.lineWidth=thick;g.stroke()}
    }
    function glaze(x,y,w,h,colors){
      const f=g.createLinearGradient(x,y,w,h);
      colors.forEach((v,i)=>f.addColorStop(i/(colors.length-1),v));return f;
    }
    g.save();g.translate(400,300);
    const halo=g.createRadialGradient(0,0,12,0,0,359);
    halo.addColorStop(0,'#ba622f55');halo.addColorStop(.72,'#7c392126');halo.addColorStop(1,'#7c392100');
    g.fillStyle=halo;g.fillRect(-397,-297,794,594);
    for(let j=0;j<2;j++){
      g.save();g.scale(1,j===0?-1:1);
      const phase=t/spacing(pace)*(j?gear(offset):1);
      const xTravel=(5-Math.abs(phase%10-5))*(j?-1:1)+(j?5:0);
      poly([[-347,34],[-336,135],[-278,232],[278,232],[336,135],[347,34]],
        glaze(0,36,0,233,['#351e1f','#362423','#1d191d','#483029']), '#a36e4f',2);
      poly([[-316,52],[-310,124],[-257,210],[257,210],[310,124],[316,52]],
        '#131519','#754f39',3);
      for(let k=0;k<6;k++){
        const x=94*(k-2.5),freq=bell(k+j*6,tune);
        const strike=glow*Math.exp(-5*Math.abs(xTravel-k));
        g.save();g.translate(x,73);
        const h=78+48/(.5+freq);
        line(0,-26,0,148,'#64433c',3);
        line(-21,-26,-21,h-6,'#a07454',1.3);
        line(21,-26,21,h-6,'#a07454',1.3);
        g.translate(0,6*strike);
        const clay=glaze(-36,0,36,0,['#764035','#f9bb80','#d58b5b','#75382a','#421c21']);
        poly([[-13,0],[-18,30],[-36,h-10],[-29,h],[29,h],[36,h-10],[18,30],[13,0]],clay,'#d8824c',1.5);
        poly([[-11,5],[-12,27],[-26,h-15],[0,h-9],[22,h-14],[12,33],[10,5]],
          glaze(-13,0,19,h,['#ffe09b','#db6c3b','#462331']));
        for(let l=0;l<5;l++)line(-16-l*2,h*.43+l*h*.105,16+l*2,h*.43+l*h*.105,'#f6b3797a',1.3);
        line(-34,h-8,34,h-8,brass,2.7);disc(0,18,6,coal,brass,2);
        g.globalAlpha=glow*(.24+.23*returning)+.53*strike;
        disc(0,18,4,'#fff4c0');
        line(-29,h-7,29,h-7,'#ffe495',4);
        g.restore();
      }
      line(-278,57,278,57,'#8e5235',10);line(-278,55,278,55,'#f9c38b',2);
      line(-278,61,278,61,'#391a13',3);
      for(let k=0;k<2;k++){
        const x=k?288:-288;
        disc(x,57,19,coal,brass,2.5);
        for(let i=0;i<8;i++){
          const a=tau*i/8+(k?1:-1)*phase*.18;
          line(x,57,x+16*Math.cos(a),57+16*Math.sin(a),'#996644',3);
        }
        disc(x,57,6,brass);
      }
      g.globalAlpha=.39+.61*glow;disc((xTravel-2.5)*94,57,11,kiln,'#fff1bf',2);
      line(-258,220,258,220,'#986345');
      for(let k=-10;k<=10;k++)disc(25*k,220,2+1.6*returning,brass);
      g.restore();
    }
    const bridge=glaze(0,-54,0,54,['#fcbd8d','#5f3422','#160d12','#392016','#c18b65']);
    poly([[-363,-22],[-323,-54],[323,-54],[363,-22],[363,22],[323,54],[-323,54],[-363,22]],bridge,'#754335',3);
    const porcelain=glaze(-300,-30,300,30,['#aa8568','#f8e2c5','#fff7d5','#eadfc7','#cda076']);
    for(let j=0;j<24;j++){
      const x=-300+j*25;
      const fx=energy*Math.sin(t*19+j*.23)*2.2;
      const h=23+10*Math.cos(pi*(j-11.5)/23)+fx;
      poly([[x,-h+9],[x+11,-h-6],[x+24,-h+9],[x+24,h-9],[x+11,h+6],[x,h-9]],porcelain,'#b38463',1.3);
      poly([[x+11,-h-6],[x+24,-h+9],[x+24,h-9],[x+11,h+6]],glaze(x+11,0,x+24,0,['#e3b789','#9d674e','#593f3e']));
      line(x+11,-h-5,x+11,h+5,'#fff0c6',1.3);
      disc(x+5,fx,1.8,'#996556');
    }
    for(let x of [-330,330]){
      disc(x,0,18,coal,brass,3);disc(x,0,11,brass);line(x-6,-3,x+6,3,coal,2);
    }
    if(s.rub>0){
      const x=300*s.angle/pi,y=41*Math.sin(t*(3+s.rate*13));
      g.translate(x,y);g.rotate(-.2);g.globalAlpha=.61+.37*s.rub;
      line(0,-108,0,108,'#311915',15);line(-4,-108,-4,108,'#ffd693',4);
      disc(0,-108,8,coal,brass,2);disc(0,108,8,coal,brass,2);
    }
    g.restore();
  }

})();

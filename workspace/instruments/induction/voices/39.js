(()=>{
  const tau=2*Math.PI,root=264;
  const scale=[.5,.75,1,1.125,1.33,1.5,1.875,2,2.25,2.66,3,3.75,4,4.5,5];
  function create(sr,seed){
    let rng=seed|1;
    const rand=()=>{rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return rng/2147483648};
    const vec=n=>new Float64Array(n),bands=[1,2.63,4.175],N=45;
    const u=vec(N),w=vec(N),co=vec(N),si=vec(N),slope=vec(N),c=vec(4);
    let charge=0,threshold=.09,tilt=0,demand=0,release=0,reach=.37,spread=.5;
    let spit=0,flash=0,burst=0,step=0,surge=0,foot=0,heat=0,calm=0,spark=0,air=0,wet=0,t=0,hush=0,ready=false;
    let tan=0,bridge=0,bias=0,focus=0,relay=0,drain=0,volts=0,drive=0,ion=0,plasma=0,electron=0,gliss=0,last=0;
    // Charge at the outer tips breaks into fine streamers long after the
    // primary flash. Use a separate noise sequence to leave phrasing intact.
    let staticSeed=seed*73+1777,corona=0,snap=0,fuzz=0,teeth=0,bodyCharge=0,decay=0;
    function field(){
      staticSeed^=staticSeed<<13;staticSeed^=staticSeed>>>17;staticSeed^=staticSeed<<5;
      return staticSeed/2147483648;
    }
    function arc(p,v,d,m){
      const x=Math.max(0,Math.min(14,Math.round(p*14)));
      for(let h=0;h<3;h++){
        const j=x*3+h;
        const q=h===0?1:h===1?.17+.17*d:.048+.077*d;
        const vol=v*q*(.78-.031*x);
        u[j]+=vol*.32*(.88+.18*rand());
        w[j]+=vol*.12*rand();
      }
      const sharp=.18+.54*d*d+.89*Math.abs(x/7-1)**1.7;
      corona=Math.min(1.4,corona+v*sharp*(m?.76:.92));
      snap=Math.min(.71,snap+v*sharp*.21);
      focus=x/14;gliss=.17+.79*d;volts+=.61*v;plasma+=v*(.17+d*.25);flash+=v*(.54+d*.61);spit+=v*(.087+.13*d);foot+=v*(m?.28:.075);
      heat=Math.min(1,heat+.32*v);
    }
    function hit(v,a,d,m){
      reach=.5+a/tau;spread=d;
      arc(reach,v,d,m);
      demand=Math.min(1,demand+v*(m?.94:.36));
      burst=m?Math.round(4+6*d):0;
      step=0;release=.61*v;tilt=reach>.51?-1:1;
    }
    // A bank of braided, alternating-polarity return paths in the glass.
    const grid=[.037,.049,.067,.083,.109,.141,.173,.199];
    const size=Math.ceil(.5*sr),rails=grid.map(()=>new Float32Array(size));
    const lag=vec(8),smooth=vec(8),arrive=vec(8),advance=vec(8),pol=vec(8),send=[1,-1,1,-1,-1,1,1,-1];
    let pointer=0,gate=1,sweep=0;
    function process(L,R,n,s){
      const dt=n/sr,k=ready?1-Math.exp(-dt*29):1;ready=true;
      if(s.damp>.77&&!s.cloth){burst=0;charge=0}
      wet+=k*(s.wet-wet);
      for(let j=0;j<4;j++)c[j]+=k*(s.c[j]-c[j]);
      t+=dt;if(drive<.001&&s.rub)charge=threshold+.1;drive+=k*(s.rub-drive);
      const x=.5+s.angle/tau,d=s.radius,rate=s.rate;
      ion+=dt*1.9*(rand()-ion);
      const brake=(s.cloth?6:83)*s.damp;
      demand*=Math.exp(-dt*(4.3+brake));heat*=Math.exp(-dt*(1.64+brake));
      sweep+=dt*(.31+rate*.53);
      const gap=.5+.5*Math.sin(sweep*2.21+.79*Math.sin(.66*t));
      const power=drive*(.29+.69*gap+.16*heat)+demand;
      const voltage=(1-s.damp)*power*(.35+rate*rate*2.1+ion);
      const bend=1-.007*heat;
      for(let j=0;j<N;j++){
        const h=j%3,p=(j/3)|0;
        const f=root*scale[p]*s.pitch*bands[h]*(h?1+.003*p:1);
        const a=tau*f*bend/sr;
        const loss=Math.exp(-((h===0?1.54:h===1?8.4:19)+p*.143+brake)/sr);
        co[j]=loss*Math.cos(a);si[j]=loss*Math.sin(a);slope[j]=.67*(p/7-1);
      }
      const dielectric=c[0],cross=c[1],retention=c[2],choke=c[3];
      const fc=1-Math.exp(-tau*(590+7800*(1-choke)**3)/sr);
      const reflect=.34+.636*Math.sqrt(retention);
      const steer=.03+.91*cross;
      const load=1-Math.exp(-dt*(3.4+cross*5));
      if(brake>0){
        for(let j=0;j<8;j++){
          smooth[j]*=Math.exp(-brake*dt);pol[j]*=Math.exp(-brake*dt);
        }
      }
      gate*=Math.exp(-brake*dt);
      if(!s.damp)gate+=(1-gate)*load;
      for(let j=0;j<8;j++){
        const d=sr*grid[j]*(.46+1.66*dielectric+.006*cross*Math.sin(.15*t+j*1.32));
        if(!lag[j])lag[j]=d;
        advance[j]=(d-lag[j])*load/n;
      }
      const live=drive*(.27+.89*gap)*(1-s.damp);
      const disarm=Math.exp(-(3.43+brake)/sr),flashLoss=Math.exp(-(470+brake)/sr);
      const thresholdScale=(49+110*rate)/sr;
      const drop=Math.exp(-(390+brake)/sr),out=Math.exp(-(88+brake)/sr),glide=Math.exp(-(20+brake)/sr);
      for(let i=0;i<n;i++){
        charge+=voltage/sr;
        if(s.damp)charge*=1-brake/sr;
        if(charge>threshold&&power>.016){
          charge=0;threshold=(.079+.055*rand())*(1.58-.87*d)*(1+.46*heat);
          const site=drive>.025?x:reach,extent=drive>.025?d:spread;
          const offset=rand()*rand()*(.05+extent*.44);
          arc(site+offset,Math.min(.86,power)*(.45+.23*rand()),extent,0);
          if(rand()>.79&&drive>.05&&!burst){
            burst=2+(extent*4|0);release=.36*drive;step=0;tilt=rand()<0?-1:1;reach=x;spread=d;
          }
        }
        if(burst&&--step<=0){
          const p=reach+tilt*(.065+.12*spread)*(1+.33*rand());
          reach=p<0?-p:p>1?2-p:p;
          if(p<0||p>1)tilt=-tilt;
          arc(reach,release*(1-s.damp),spread,1);
          release*=.86;burst--;step=sr*(.021+.059*(1-spread))*(1+.63*rand());
        }
        let a=0,b=0;
        for(let j=0;j<N;j++){
          const q=u[j],p=w[j];
          u[j]=q*co[j]-p*si[j];w[j]=q*si[j]+p*co[j];
          a+=w[j];b+=w[j]*slope[j];
        }
        flash*=out;spit*=drop;foot*=glide;
        const noise=rand();
        spark+=.42*(noise-spark);
        air+=.065*(spark-air);
        hush+=.008*(air-hush);
        const scorch=flash*(air-hush)+spit*.56*(spark-air);
        surge+=(scorch*.27-surge)*.037-calm*.022;
        calm+=surge*.022;
        gliss*=1-52/sr;
        plasma*=1-(34+brake)/sr;
        electron+=.32*(spark-electron);
        const discharge=plasma*(electron-air);
        // A torn ribbon of current follows the hot channel, curving down as it cools.
        volts*=1-(9+brake)/sr;
        const channel=.44*live*heat+.33*live*drive+volts;
        const hz=s.pitch*(111+244*focus+930*gliss*gliss+tilt*15*air);
        relay+=tau*hz/sr;if(relay>tau)relay-=tau;
        bias+=.018*(spark-bias);
        const arcForce=(Math.tanh((1.64+2*gliss)*Math.sin(relay+.82*air+2.9*bias+.49*Math.sin(3*relay)))+.91*air)*channel;
        drain+=.003*(arcForce-drain);
        tan+=(.087+.07*gliss)*(arcForce-drain-tan);
        bridge+=.12*(tan-bridge);
        const edge=.62*scorch+1.24*calm+foot*(air-hush)+1.32*discharge+.22*bridge;
        last+=(.29+.3*gliss)*(a+edge-last);
        corona*=disarm;
        const crackle=field();
        if(1+crackle<corona*thresholdScale){
          snap=Math.min(.81,snap+corona*(.106+.17*Math.abs(field())));
        }
        snap*=flashLoss;
        const fizz=field();
        fuzz+=.52*(fizz-fuzz);
        teeth+=.24*(fuzz-teeth);
        bodyCharge+=.08*(teeth-bodyCharge);
        const grit=(teeth-bodyCharge)*(.177*corona+.83*snap)+.39*(fuzz-teeth)*snap;
        decay+=.18*(grit-decay);
        const body=last+grit+.46*decay;
        let left=body-b,right=body+b;
        let total=0,west=0,east=0;
        for(let j=0;j<8;j++){
          lag[j]+=advance[j];
          let p=pointer-lag[j];if(p<0)p+=size;
          const q=p|0,buf=rails[j],got=buf[q]+(p-q)*(buf[q+1===size?0:q+1]-buf[q]);
          smooth[j]+=fc*(got-smooth[j]);
          pol[j]+=.0029*(smooth[j]-pol[j]);
          const v=(smooth[j]-pol[j])*gate;
          total+=v;
          if(j%2)west+=send[j]*v;else east+=send[j]*v;
          arrive[j]=v;
        }
        for(let j=0;j<8;j++){
          const x=arrive[j]*(1-steer)+steer*(arrive[(j+3)%8]-.25*total);
          const write=reflect*x+send[j]*.34*(body+b*((j%2)?1:-1));
          rails[j][pointer]=write/Math.sqrt(1+.81*write*write);
        }
        if(++pointer===size)pointer=0;
        const mix=wet*(.49+.24*retention);
        const airShare=.27+cross*.69;
        left=left*(1-.86*mix)+1.31*mix*(west*(1-airShare)+east*airShare+.17*total);
        right=right*(1-.86*mix)+1.31*mix*(east*(1-airShare)+west*airShare-.17*total);
        L[i]=.88*Math.tanh(1.37*left);R[i]=.88*Math.tanh(1.37*right);
      }
    }
    return {process,hit};
  }
   function draw(g,s,t,e){
    g.save();
    const [density,cross,ret,quench]=s.c;
    const X=400+300*s.angle/Math.PI,Y=174+s.radius*109;
    const glow=Math.min(1,e*2.4+s.rub*.34),near=Math.min(14,Math.max(0,Math.round((X-99)/43)));
    const grad=(y,h,...stops)=>{const a=g.createLinearGradient(0,y,0,y+h);stops.forEach((c,i)=>a.addColorStop(i/(stops.length-1),c));return a};
    function line(x,y,end,z,c,w){g.beginPath();g.strokeStyle=c;g.lineWidth=w;g.moveTo(x,y);g.lineTo(end,z);g.stroke()}
    function dot(x,y,r,c){g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=c;g.fill()}
    function halo(x,y,r,c){const a=g.createRadialGradient(x,y,0,x,y,r);a.addColorStop(0,c);a.addColorStop(1,c.slice(0,7)+'00');dot(x,y,r,a)}
    function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
    const brass=(y,h)=>grad(y,h,'#5c3640','#eca674','#ffd1a6','#955663','#321e33');
    rect(0,0,800,600,grad(0,600,'#0f1321','#291934','#151320'));
    halo(397,299,347,'#8b419e51');
    for(let j=0;j<7;j++){
      g.beginPath();g.ellipse(400,308,302+9*j,170+10*j+density*23,0,0,tau);
      g.strokeStyle=j===5?'#b9a8e67d':'#a1c2f227';g.lineWidth=j===5?3:1;g.stroke();
    }
    for(let i=0;i<8;i++){
      const x=141+74*i,off=18*Math.sin(t*.83+i+ret*2);
      g.beginPath();g.moveTo(x,428);g.bezierCurveTo(x-65*cross,528+off,x+78*cross,515+off,x+44,427);
      g.strokeStyle='#b56762';g.lineWidth=4;g.stroke();g.strokeStyle='#ebad9088';g.lineWidth=2;g.stroke();
      halo(x,467,44,'#b849f340');
    }
    rect(66,406,668,41,brass(406,41));
    rect(78,153,644,17,brass(153,17));
    for(let x of [78,722]){
      rect(x-6,155,12,269,'#865269');
      for(let i=0;i<18;i++)rect(x-13,182+12*i,26,9,brass(182+i*12,9));
      for(let y of [162,423]){dot(x,y,18,brass(y-18,36));dot(x,y,6,'#331b32')}
    }
    for(let i=0;i<15;i++){
      const x=99+i*43,y=289+i*3.4;
      rect(x-13,383,26,37,brass(383,37));
      rect(x-6,y,12,97-i*3.4,grad(y,102,'#ffd6f2','#826a8b','#b294b5','#4e3c5e'));
      for(let j=0;j<7;j++)line(x-10,y+26+j*7,x+10,y+23+j*7,'#be8c7c',3);
      dot(x,y,10,brass(y-10,20));dot(x-2,y-3,3,'#fbd6e4');
      for(let j=-5;j<=5;j++){
        const k=glow*Math.exp(-Math.abs(near-i)*.6);
        g.beginPath();g.moveTo(x+j,y-5);g.quadraticCurveTo(x+j*2,y-20,x+(j*3+Math.sin(t*4+j)*5)*(.31+k),y-29-k*(22+11*Math.sin(j)));
        g.strokeStyle='#d7bee5a6';g.lineWidth=.8;g.stroke();
      }
      dot(x,425,5,'#3a2239');dot(x,425,3,Math.abs(near-i)<1?'#e1adf3':'#a66d62');
    }
    rect(X-12,144,24,Y-146,brass(144,Y-146));
    dot(X,Y,19,brass(Y-19,38));
    g.globalAlpha=.11+.65*glow;
    for(let h=0;h<1+Math.round(3*cross);h++){
      const j=Math.max(0,Math.min(14,near+(h%2?h:-h))),x=99+j*43,y=289+j*3.4;
      halo(x,y,41+glow*55,'#a76cffba');
      g.beginPath();g.moveTo(X,Y+5);
      const fire=Math.floor(t*(3+11*s.rate));
      for(let k=1;k<=16;k++){
        const p=k/16,noise=Math.sin((k*147+h+3)*(fire+1))*Math.sin(p*Math.PI);
        g.lineTo(X+(x-X)*p+noise*(9+11*glow),Y+5+(y-Y-5)*p+noise*3);
      }
      g.strokeStyle='#a85cff66';g.lineWidth=7;g.stroke();g.strokeStyle='#f4e1ff';g.lineWidth=1.6;g.stroke();
    }
    g.globalAlpha=.14+quench*.4;
    for(let i=0;i<10;i++)halo(166+49*i,330+Math.sin(i+t*.19)*64,113,'#758ad695');
    g.globalAlpha=1;g.restore();
  }
  register({draw,id:'39',name:'Foxfire',color:'#d7acf7',root,create,
    actions:['Snap','Fork','Charge','Ground','Leak'],axes:['Voltage','Recharge','Tooth','Gap'],
    description:'A high voltage comb throws branching sparks across tuned metal teeth inside a split dielectric box.',
    cue:'Fork across the outer teeth, then charge with a wide gap and slowly lower Recharge until the arcs separate.',
    controls:[
      {name:'Dielectric',value:.59,hint:'Load the chamber with heavier insulation to lengthen its electrical paths.'},
      {name:'Coupling',value:.44,hint:'Share charge between adjacent coils until the separate teeth form a halo.'},
      {name:'Retention',value:.71,hint:'Keep a discharge alive inside the glass even after its light has faded.'},
      {name:'Quench',value:.35,hint:'Admit a dense vapor that suppresses the brightest overtones.'}
    ],
    scenes:[{name:'Needle gap',c:[.14,.09,.39,.08]},{name:'Ball lightning',c:[.92,.68,.94,.76]},{name:'Violet hour',c:[.56,.98,.82,.26]}],
    path:[[0,.2,.3,.46,.31],[.16,.25,.75,.83,.71],[.3,.75,.93,.7,.48],[.55,.89,.47,.56,.14],[.7,.66,.18,.79,.35],[.8,.43,.92,.88,.93],[1,.22,.59,.51,.18]]
  });
})();

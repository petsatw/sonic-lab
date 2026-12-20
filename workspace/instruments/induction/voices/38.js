(()=>{
  const tau=2*Math.PI,root=44;
  // The four bodies share a slow barycentric tide. Each tide pulls up the
  // next body. Overtones can move through the system before the bass arrives.
  const ratios=[1,1.5,2.25,3.75],harm=[1,2,3,4.01,5.994,7.99,10.02],N=harm.length;
  function create(sr,seed){
    const vec=n=>new Float64Array(n),M=N*4,phi=vec(M),re=vec(M),im=vec(M),sn=vec(M),cs=vec(M),power=vec(4),velocity=vec(4),target=vec(M),env=vec(M),pan=vec(M),c=vec(4);
    const arc=vec(4),flash=vec(4);
    // Strained fasteners make a shower of high, short bridge vibrations.
    let rng=seed|1,breath=0,frost=0,pressure=0;
    function random(){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return rng/2147483648}
    const shear=vec(4),grit=vec(4),skin=vec(4),rates=vec(4);
    let dcA=0,dcB=0,t=0,theta=0,wet=0,fast=0,drag=0,previous=.37,x=.37,r=.64,ready=false;
    for(let i=0;i<M;i++){phi[i]=((seed+i)*2.399963)%tau;re[i]=Math.cos(phi[i]);im[i]=Math.sin(phi[i])}
    function hit(v,a,d,m){
      const site=.5+a/tau;
      for(let j=0;j<4;j++){
        const gap=site-j/3;
        const pull=Math.exp(-19*gap*gap);
        if(m){
          flash[j]=Math.min(2,flash[j]+v*(.34+pull));
          power[j]+=v*(.27+pull*.33);
          velocity[j]+=v*(pull+.33)*(.027+.05*d);
          for(let h=0;h<N;h++)env[j*N+h]+=v*(.036+.04*pull)*Math.pow(h/4,1.15)*(.2+.8*d);
        }else{
          flash[j]=Math.min(2,flash[j]+.28*v*pull);
          power[j]+=1.14*v*(.026+pull);
          velocity[j]-=v*pull*(.065+.07*d);
          for(let h=0;h<N;h++)env[j*N+h]+=v*pull*(h===0?.164:.061/(h+1))*(.5+.65*d);
        }
      }
    }
    // The four fragments of the outer ring receive the former positions of
    // each moon. Unipolar energy travels around the ring while its local
    // standing waves continue to run even when the source has receded.
    const len=Math.ceil(sr*2.5/128)+4;
    const tracks=Array.from({length:4},()=>new Float32Array(len));
    let cell=0,frame=0;
    const energy=vec(4),flux=vec(4),facet=vec(4);
    const count=28,arm=vec(count),sine=vec(count),co=vec(count),si=vec(count),lev=vec(count),aim=vec(count),az=vec(count);
    const modes=[.5,1,1.5,2,3,4,6];
    for(let h=0;h<count;h++){arm[h]=Math.cos(1.7*h);sine[h]=Math.sin(1.7*h)}
    function process(L,R,n,s){
      const dt=n/sr,k=ready?1-Math.exp(-dt*7):1;ready=true;
      t+=dt;
      const focus=.5+s.angle/tau;
      drag+=(focus-previous)*s.rub*.21;drag*=Math.exp(-dt*2.9);previous=focus;
      x+=k*(focus-x);r+=k*(s.radius-r);wet+=k*(s.wet-wet);
      for(let j=0;j<4;j++)c[j]+=k*(s.c[j]-c[j]);
      const brake=s.damp*(s.cloth?3.8:47);
      fast+=k*(s.rate-fast);
      theta+=dt*(.14+.64*fast**2);
      const rise=1-Math.exp(-(3.7+fast*3.1+brake)/sr),fall=1-Math.exp(-(2.1+brake)/sr);
      const tilt=.5*.23*Math.sin(t*.24+theta);
      const bend=s.pitch*(1+drag);
      let loading=0;
      for(let j=0;j<4;j++)loading+=power[j]+flash[j];
      // During repeated scatter strokes the arch reaches its elastic limit.
      const yieldFactor=1/(1+.17*Math.max(0,loading-2.1));
      for(let j=0;j<4;j++){
        const neighbor=power[(j+1)%4],angle=theta+j*1.67+t*(.039+.006*j);
        const dist=x-j/3;
        const align=Math.exp(-dist*dist*(7+36*(1-r)));
        const near=Math.sin(angle);
        const field=s.rub*(.84+.22*near)*(align+.16+.14*r*near);
        power[j]=Math.min(2.4,power[j]*Math.exp(-(brake+.54+.11*j)*dt)+dt*neighbor*.074*(1.25+near));
        velocity[j]=Math.min(.33,Math.max(-.28,velocity[j]))*Math.exp(-dt*2.9);
        const amp=(field+power[j])*yieldFactor*(1-s.damp);
        // Closer passes bow the short lengths between the suspension points.
        flash[j]*=Math.exp(-(1.02+brake)*dt);
        const close=Math.pow(.5+.5*Math.sin(angle*1.87+1.4*r),6);
        arc[j]+=dt*(3.2*(close*amp+yieldFactor*flash[j]-arc[j])-brake*arc[j]);
        const stretch=close+.34*r+.03+Math.abs(drag)*11;
        shear[j]=amp*stretch;
        rates[j]=2*Math.sin(Math.PI*(840+510*j+290*near+51*r)*s.pitch/sr);
        energy[j]=amp+.53*yieldFactor*flash[j];
        const f=tau*root*bend*ratios[j]*(1+velocity[j]+.00175*Math.sin(angle*.77)+.00066*near*r)/sr;
        for(let h=0;h<N;h++){
          const l=j*N+h,b=f*harm[h]*(1+.0007*h*Math.sin(angle*.53+h*2));
          sn[l]=Math.sin(b);cs[l]=Math.cos(b);
          pan[l]=.47*Math.cos(angle+h*.21);
          const bloom=.5+.42*Math.cos(h*.89-3.8*r+near+tilt);
          const scale=h===0?.163:h===1?.121:h===2?.067:h===3?.053:.049;
          const crest=Math.exp(-((h-2.5-2.3*r-1.5*Math.sin(angle*2))**2));
          target[l]=amp*scale*(.17+bloom)*Math.pow(.64+.36*r,h*.68)+.069*arc[j]*crest;
        }
      }
      const lens=c[0],rings=c[1],distance=c[2],albedo=c[3];
      const dissolve=1-Math.exp(-(2.3+brake)/sr);
      for(let j=0;j<4;j++){
        const pos=theta*.81+t*(.12+j*.036)+j*1.571;
        const orbitTime=.016+distance*(.52+.48*j+.24*Math.cos(pos));
        const from=cell+len-1-orbitTime*sr/128,src=from|0;
        const hist=tracks[j],echo=hist[src%len]+(from-src)*(hist[(src+1)%len]-hist[src%len]);
        const envLoss=.17+(1-albedo)**2*8+brake;
        const relax=echo>flux[j]?2.4+3*(1-distance):envLoss;
        flux[j]+=(echo-flux[j])*(1-Math.exp(-relax*dt));
        facet[j]+=(1-Math.exp(-dt*(2+brake)))*(flux[j]-facet[j]);
        const fb=Math.min(1.55,flux[j]+.33*albedo*flux[(j+3)%4]);
        const ang=pos+3*rings,ringMotion=(1+.004*Math.sin(ang*1.86)*distance);
        const f=tau*root*ratios[j]*s.pitch*ringMotion/sr;
        for(let h=0;h<7;h++){
          const i=j*7+h,b=f*modes[h];
          co[i]=Math.cos(b);si[i]=Math.sin(b);
          az[i]=.76*Math.sin(ang+h*.51);
          const axis=rings*5.8+.95*Math.sin(ang)+.25;
          const beam=Math.exp(-.91*(h-axis)**2);
          const glint=Math.exp(-1.2*(h-1-axis)**2)*Math.abs(flux[j]-facet[j]);
          aim[i]=fb*((.026+beam*.138)/(1+h*.124))+.13*glint;
        }
      }
      if(brake>.001){
        const clear=Math.exp(-dt*brake);
        for(let j=0;j<4;j++)for(let p=0;p<len;p++)tracks[j][p]*=clear;
      }
      for(let i=0;i<n;i++){
        let left=0,right=0;
        for(let j=0;j<M;j++){
          const a=re[j],b=im[j];
          re[j]=a*cs[j]-b*sn[j];im[j]=a*sn[j]+b*cs[j];
          env[j]+=(target[j]-env[j])*(env[j]>target[j]?fall:rise);
          const y=im[j]*env[j];
          left+=y*(1-pan[j]);right+=y*(1+pan[j]);
        }
        const wind=random();
        breath+=.081*(wind-breath);
        frost+=.012*(breath-frost);
        pressure+=.004*(wind-pressure);
        const loss=1-(180+320*(1-r)+brake*2)/sr;
        for(let j=0;j<4;j++){
          const bow=im[j*N+3];
          const force=env[j*N+1]*bow*Math.tanh(11*(im[j*N]+.32*im[j*N+2]+.84*pressure))*(.12+.35*r);
          grit[j]=loss*(grit[j]-rates[j]*skin[j])+shear[j]*(.012+.026*bow*bow)*(breath-frost);
          skin[j]+=rates[j]*grit[j];
          const onset=skin[j]*.41+force;
          left+=onset*(1.38-.26*j);right+=onset*(.6+.26*j);
        }
        if(++frame===128){
          frame=0;
          for(let j=0;j<4;j++)tracks[j][cell]=energy[j];
          if(++cell===len)cell=0;
        }
        let a=0,b=0;
        for(let j=0;j<count;j++){
          const x=arm[j],y=sine[j];
          arm[j]=x*co[j]-y*si[j];sine[j]=x*si[j]+y*co[j];
          lev[j]+=(aim[j]-lev[j])*dissolve;
          const v=sine[j]*lev[j];
          a+=v*(1-az[j]);b+=v*(1+az[j]);
        }
        const weight=wet*(.33+.95*lens);
        left=left*(1-.68*weight)+weight*.86*a;
        right=right*(1-.68*weight)+weight*.86*b;
        dcA+=.0013*(left-dcA);dcB+=.0013*(right-dcB);
        L[i]=.9*Math.tanh(1.2*(left-dcA));R[i]=.9*Math.tanh(1.2*(right-dcB));
      }
    }
    return {process,hit};
  }
   function draw(g,s,t,e){
    g.save();
    const [lens,ring,far,ice]=s.c,glow=Math.min(1,e*1.6+.32*s.rub);
    const X=400+300*s.angle/Math.PI,Y=200+200*s.radius;
    const disk=(x,y,r,c,h)=>{g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=c;g.fill();if(h){g.strokeStyle=h;g.lineWidth=1;g.stroke()}};
    const orbit=(r,d,start,end,c,w)=>{g.beginPath();g.ellipse(400,300,r,d,(ring-.5)*.29,start,end);g.strokeStyle=c;g.lineWidth=w;g.stroke()};
    const haze=(x,y,r,a,b)=>{const f=g.createRadialGradient(x-r*.27,y-r*.32,0,x,y,r);f.addColorStop(0,a);f.addColorStop(1,b);return f};
    g.fillStyle=haze(415,320,550,'#21455b','#070f1c');g.fillRect(0,0,800,600);
    for(let i=0;i<350;i++){
      g.globalAlpha=.39+.33*Math.sin(i+t*.46);
      disk((451*i%787)+6,(i*i*181%597),i%15?.71:1.46,i%3?'#beeaf5':'#ffe1a6');
    }
    g.globalAlpha=1;
    disk(391,287,219,haze(391,287,219,'#050913','#0e1c30aa'),'#77959888');
    for(let i=0;i<12;i++){
      const z=i/12,f=(z*19)%1,p=t*.013*(.7+f)+i*1.22;
      const r=239+86*z+far*43;
      orbit(r,53+101*z+far*42,0,tau,'#6b9baa44',1);
      orbit(r,53+101*z+far*42,p,p+.6+ice,'#accdd764',1+3*f);
      orbit(r,53+101*z+far*42,p+2,p+2.3+lens,'#ffe2a572',.6+f*1.7);
    }
    for(let h=0;h<2;h++){
      g.beginPath();g.moveTo(46,300);g.bezierCurveTo(197,h?350:250,680,h?340:260,756,300);
      g.strokeStyle='#f4ce82';g.lineWidth=3;g.stroke();
    }
    for(let i=0;i<4;i++){
      const x=115+i*190,y=300+26*Math.cos(i*1.7+t*(.09+s.rate*.19));
      const mass=.37+.63*Math.exp(-(((x-X)/133)**2));
      const r=66-i*7+12*mass*glow;
      const colors=['#9ddae8','#f3bf82','#bfafd9','#b7e4c0'];
      const shade=colors[i];
      disk(x,y,r*1.8,haze(x,y,r*1.8,shade+'81',shade+'00'));
      g.save();
      g.beginPath();g.arc(x,y,r,0,tau);g.clip();
      disk(x,y,r,haze(x,y,r,shade,'#0a1525'));
      g.translate(x,y);g.rotate((i-2)*.36);
      for(let q=-24;q<=24;q++){
        const z=q*r/24;
        g.beginPath();g.moveTo(-r,z);
        g.quadraticCurveTo(0,z+14*Math.sin(q*.23+t*.12),r,z+4*Math.sin(q));
        g.strokeStyle=q%3===0?'#05091d36':shade+'37';g.lineWidth=q%4===0?4:1;g.stroke();
      }
      g.restore();
      disk(x,y,r,'#ffffff00',shade);
      for(let k=-3;k<=3;k++){
        const off=k*6;
        g.beginPath();g.moveTo(x+off,y-r-25);
        g.quadraticCurveTo(x+off+mass*e*20*Math.sin(k+t*11),y,x+off,y+r+25);g.strokeStyle='#fff0b697';g.lineWidth=.9;g.stroke();
        disk(x+off,y-r-25,2,'#efd991');disk(x+off,y+r+25,2,'#ddba75');
      }
      const u=t*(.13+s.rate*.5)+2*i;
      disk(x+Math.cos(u)*(r+23),y+Math.sin(u)*(r+30),5,shade);
    }
    for(let i=0;i<6;i++){
      orbit(204+i*28+far*22,67+i*16+far*31,.41,2.72,'#b0def63e',.8+ice*1.6);
    }
    disk(X,Y,19+glow*11,haze(X,Y,19+glow*11,'#fff7ba','#ecd67300'));
    disk(X,Y,8,'#ffedb8','#ffe4a9');
    g.restore();
  }
  register({draw,id:'38',name:'Periapsis',color:'#94cbdc',root,create,
    actions:['Pull','Scatter','Orbit','Eclipse','Drift'],axes:['Gravity','Epoch','Moon','Reach'],
    description:'An itinerant mass bends four orbital harps and projects their tides through a broken planetary ring.',
    cue:'Hold near the left moon, sweep the entire system slowly and skim the upper edge for a single tide.',
    controls:[
      {name:'Lens',value:.33,hint:'Turn successive reflections into a double image a fifth or an octave away.'},
      {name:'Rings',value:.64,hint:'Rotate the fractured rings to change the interval and the direction of their motion.'},
      {name:'Distance',value:.47,hint:'Open the orbit and separate the successive arrivals.'},
      {name:'Albedo',value:.68,hint:'Polish the inner ring so distant tides keep returning.'}
    ],
    scenes:[{name:'Near side',c:[.12,.07,.13,.33]},{name:'Long transit',c:[.67,.39,.93,.9]},{name:'Ice giant',c:[.96,.97,.42,.84]}],
    path:[[0,.1,.11,.6,.23],[.2,.19,.34,.91,.17],[.32,.3,.65,.81,.24],[.48,.57,.91,.65,.39],[.69,.93,.52,.7,.84],[.8,.88,.08,.68,.9],[1,.37,.16,.58,.48]]
  });
})();

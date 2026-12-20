(()=>{
  'use strict';
  const pi=Math.PI,tau=2*pi,lim=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
  const controls=[
    {name:'Lift',value:.42,hint:'Raise the bank of brass tongues to change its register.'},
    {name:'Spread',value:.58,hint:'Turn a unison cluster into a wide chord.'},
    {name:'Swing',value:.39,hint:'Change the arc of the suspended shutters over the drum.'},
    {name:'Latch',value:.62,hint:'Draw the felt away to hold the last chord.'}
  ];
  function create(sr,seed){
    const vec=n=>new Float64Array(n);
    let bits=seed|1;
    function rand(){bits^=bits<<13;bits^=bits>>>17;bits^=bits<<5;return (bits>>>0)/4294967296}
    // x, z and vertical velocity for each bead, sampled independently of the audio block size.
    const N=54,x=vec(N),vx=vec(N),height=vec(N),vy=vec(N),size=vec(N),track=vec(N);
    let next=0;
    for(let j=0;j<N;j++){size[j]=.61+.71*rand();x[j]=rand()*2-1;track[j]=rand()}
    const ratios=[1,1.512,1.575,2.063,2.456,2.991,3.07,3.96,4.41,5.48,6.71,7.39,9.89,12.2,16.13,20.85,26.7,30.91];
    const mass=[.76,.63,.54,.39,.48,.58,.25,.46,.27,.34,.31,.24,.31,.28,.29,.18,.14,.15];
    const K=ratios.length,A=vec(K),B=vec(K),C=vec(K),S=vec(K),stereo=vec(K);
    let k=0,p=0,hand=.37,depth=.64,tempo=.5,press=0,tilt=0,clock=0,sweep=0,fill=0,damper=0;
    let tick=0,vel=0,noise=0,tickL=0,clay=0,blow=0,pan=0,slip=0,roll=0;
    for(let j=0;j<K;j++)stereo[j]=.24*Math.sin(j*3.91);
    function knock(X,d,force,hard){
      // The embossed rim favors high partials. Placement excites nodal circles and diameters.
      const rim=lim(Math.hypot(X,(d-.5)*1.1)),amount=.028*force;
      for(let j=0;j<K;j++){
        const wave=Math.cos(pi*(.18+j*.126)*X+.18*j*(d-.5));
        const bright=j<4?1.42-rim*.91:.43+.73*rim+.48*hard;
        const strike=j>9?bright*(.33+.78*hard):bright;
        A[j]+=amount*strike*mass[j]*(wave+.13*(rand()-.5));
      }
      tick+=force*(.11+.21*hard);pan=X;
      vel+=force*(.026+.058*hard);
    }
    function toss(X,d,dy,v){
      const j=next++%N;
      x[j]=lim(X,-.99,.99);vx[j]=v;vy[j]=dy;height[j]=.002;track[j]=d;
    }
    function hit(v,a,r,m,s){
      const X=a/pi,f=v*(1-s.damp);
      if(f<=0)return;
      if(!m){
        knock(X,r,f*3.15,1);
        for(let j=0;j<4+f*11;j++)toss(X+.1*(rand()-.5),r,.55+2.35*f*rand(),(rand()-.5)*3-X*.9);
      }else{
        knock(X,r,f*3.2,.02);blow+=f;
        for(let j=0;j<N*(.22+.53*f);j++){
          const u=(rand()-.5);
          toss(X+.93*u,lim(r+u*.62),(.31+.68*rand())*(1.4+2.35*f),u*4-X*1.2);
        }
      }
    }
    function rollBeads(dt){
      clock+=dt;
      sweep+=dt*(.18+1.3*tempo+Math.sin(clock*.35)*.09);
      const slope=press*(1.44*(hand-.5)+Math.sin(sweep*3.2)*(.24+.36*depth));
      const jerk=lim((slope-tilt)*4,-1,1);
      tilt+=(slope-tilt)*dt*9;
      fill+=dt*press*(6+tempo**2*55)*(1.3+.57*Math.sin(sweep*1.3)+.37*Math.sin(sweep*6));
      if(fill>=1){
        fill--;
        const side=tilt>0?-1:1;
        toss(side*(.09+.8*rand()),lim(depth+.21*(rand()-.5)),.5+press*(1.25+1.25*rand()),-side*(.45+2*tempo*rand()));
      }
      let drag=0;
      for(let j=0;j<N;j++){
        let h=height[j],y=vy[j],u=vx[j],pos=x[j];
        if(h===0&&y===0&&Math.abs(u)<.001&&press<.0001)continue;
        y-=dt*19.62;h+=dt*y;
        if(h<=0){
          if(y<-.21){
            const f=-y*size[j]*(.65+.35*rand())*(.48+.52*track[j]);
            knock(pos,track[j],f*.54,.63+.37*rand());
            y=-y*(.43+.2*rand())*(1-damper);
            u+=y*(rand()-.5)*.35;
          }else{
            y=0;drag+=Math.abs(u);
            if(rand()<dt*Math.abs(u)*5.7)knock(pos,track[j],Math.min(1,Math.abs(u))*.12,.43);
          }
          h=0;
        }
        if(h===0)u+=(6.7*tilt+jerk*1.2)*dt;
        u*=1-dt*((h===0?1.93:.26)+damper*33);
        pos+=dt*u;
        if(Math.abs(pos)>=1){
          pos=lim(pos,-1,1);
          if(Math.abs(u)>.29){
            knock(pos,track[j],size[j]*Math.abs(u)*.32,.94);
            y+=Math.abs(u)*(.23+.2*rand());
          }
          u*=-.65;
        }
        if(damper>.93){u=0;h=0;y=0}
        height[j]=h;vy[j]=y;vx[j]=u;x[j]=pos;
      }
      slip=Math.min(1,drag*.017);
    }
    const impact=Math.exp(-1180/sr),stick=Math.exp(-71/sr),high=1-Math.exp(-tau*6800/sr);
    const z=2*Math.sin(pi*3340/sr),fade=Math.exp(-710/sr);
    // Nine freely hanging shutters. Collisions drive their base rail, each hinge
    // receives a different share of the base motion. Pendulum shadows pan each tongue.
    const harmonics=[.5,1,1.5,2,2.5,3,4,4.5,6],wings=9;
    const bladeX=vec(wings),bladeY=vec(wings),cosT=vec(wings),sinT=vec(wings),weight=vec(wings),az=vec(wings);
    const c=vec(4);
    let ready=false,wet=0,pendulum=0,base=0,highPass=0;
    function process(L,R,n,s){
      const dt=n/sr,a=1-Math.exp(-dt*22);
      if(!p)p=s.pitch;
      p+=a*(s.pitch-p);hand+=a*(.5+s.angle/tau-hand);depth+=a*(s.radius-depth);
      tempo+=a*(s.rate-tempo);press+=a*(s.rub*(1-s.damp)-press);
      damper+=(1-Math.exp(-dt*75))*(s.damp*(s.cloth?.083:1)-damper);
      for(let j=0;j<K;j++){
        const w=tau*176*p*ratios[j]/sr;
        const r=Math.exp(-(1.32+.05*j*j+damper*(54+3*j)+(s.cloth?damper*j*4:0))/sr);
        C[j]=Math.cos(w)*r;S[j]=Math.sin(w)*r;
      }
      if(!ready){c.set(s.c);wet=s.wet;ready=true}
      for(let j=0;j<4;j++)c[j]+=(1-Math.exp(-dt*12))*(s.c[j]-c[j]);
      wet+=a*(s.wet-wet);
      const [lift,wide,swing,latch]=c;
      pendulum+=dt*(.45+4*swing);
      const bias=88*p*2**(lift*2);
      const dryGain=1-wet*(.43+swing*.34);
      for(let j=0;j<wings;j++){
        const u=Math.sin(pendulum+j*.82),drift=.004*swing*Math.sin(pendulum*.27+j*1.21);
        const f=bias*(1+wide*(harmonics[j]-1)+drift);
        const r=Math.exp(-(.39+6.3*(1-latch)**2+.013*j*j+damper*72)/sr);
        cosT[j]=Math.cos(tau*f/sr)*r;sinT[j]=Math.sin(tau*f/sr)*r;
        az[j]=.23*Math.sin(3.81*j)+.64*swing*u;
        weight[j]=(1-.05*j)*(.91+.52*swing*u)*(j%2?1:-1);
      }
      for(let i=0;i<n;i++){
        k-=1;
        if(k<=0){rollBeads(1/600);k+=sr/600}
        const white=2*rand()-1;
        roll+=.004*(slip-roll);
        noise+=high*(white-noise);tickL+=.27*(noise-tickL);
        vel=(vel-z*clay)*fade;clay+=z*vel;
        const point=(noise-tickL)*(.42*tick+.021*roll)+clay*.37;
        const impulse=point+.08*noise*blow;
        tick*=impact;blow*=stick;
        let mid=impulse,side=pan*point*.42;
        for(let j=0;j<K;j++){
          const prev=A[j];A[j]=prev*C[j]-B[j]*S[j];B[j]=B[j]*C[j]+prev*S[j];
          mid+=B[j];side+=B[j]*stereo[j];
        }
        base+=(point+impulse*.4+mid*.012-base)*.13;
        const rail=.083*(point+.37*base);
        let chiming=0,skew=0;
        for(let j=0;j<wings;j++){
          const y=bladeY[j],x=bladeX[j];
          bladeX[j]=x*cosT[j]-y*sinT[j]+rail*(.71+.29*Math.cos(j*2.88))*weight[j];
          bladeY[j]=y*cosT[j]+x*sinT[j];
          const v=bladeY[j]*(.55+.55*Math.abs(weight[j]));
          chiming+=v;skew+=v*az[j];
        }
        mid=mid*dryGain+wet*chiming;side=side*dryGain+wet*skew;
        highPass+=.0018*(mid-highPass);mid-=highPass;
        L[i]=.88*Math.tanh((mid-side)*1.24);R[i]=.88*Math.tanh((mid+side)*1.24);

      }
    }
    return {hit,process};
  }
  function draw(g,s,t,e){
    g.save();
    const [lift,wide,swing,latch]=s.c;
    const tilt=s.rub*(.075*s.angle/pi+.022*Math.sin(t*(.6+s.rate*3)));
    const grad=(x,y,X,Y,cols)=>{
      const z=g.createLinearGradient(x,y,X,Y);
      cols.forEach((c,i)=>z.addColorStop(i/(cols.length-1),c));return z;
    };
    function oval(x,y,u,v,fill,edge,w=1){
      g.beginPath();g.ellipse(x,y,u,v,0,0,tau);
      if(fill){g.fillStyle=fill;g.fill()}
      if(edge){g.strokeStyle=edge;g.lineWidth=w;g.stroke()}
    }
    function rod(x,y,u,v,c,w=1){
      g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=c;g.lineWidth=w;g.stroke();
    }
    const brass=['#482e22','#c7874b','#ffe09a','#b68242','#5b3e27','#ddaa67','#60382b'];
    const sea=['#164448','#2f6e6a','#8dd2b9','#5b9687','#193d40','#275e58','#173336'];
    const halo=g.createRadialGradient(400,268,1,400,268,332);
    halo.addColorStop(0,'#31564e');halo.addColorStop(1,'#10151b00');
    g.fillStyle=halo;g.fillRect(0,0,800,600);
    g.lineCap='round';
    for(let k=-1;k<2;k+=2){
      const x=400+k*336;
      rod(x,79,x,435,'#141819',16);rod(x,79,x,435,grad(x-6,0,x+6,0,sea),12);
      oval(x,80,12,12,grad(x-13,0,x+12,0,brass));
      oval(x,436,28,8,grad(x-26,0,x+25,0,brass));
      rod(x,107,x-k*80,84,'#b7a068',3);
      rod(x,127,400+k*295,285,'#c99b63',2);
      rod(x,127,400+k*193,390,'#806e4b',2);
    }
    rod(64,83,736,83,grad(0,77,0,89,brass),12);
    const gap=32+39*wide;
    for(let i=-4;i<=4;i++){
      const x=400+i*gap,y=97;
      g.save();g.translate(x,y);g.rotate(swing*.20*Math.sin(t*(.45+4*swing)+i*.82)*(.1+e));
      const h=(108-lift*49)*(1.01-.087*i);
      oval(0,-10,4,8,null,'#cdad78',2);
      g.fillStyle=grad(-12,0,11,0,brass);g.beginPath();g.moveTo(-8,0);g.lineTo(8,0);g.lineTo(12,h);g.lineTo(0,h+6);g.lineTo(-12,h);g.closePath();g.fill();
      for(let j=0;j<3;j++)rod(-10,h-j*3,10,h-j*3,'#56291090');
      oval(0,h*.7,2,4,'#5b3a25');
      rod(-12,h*(.21+latch*.60),12,h*(.21+latch*.60),'#26302b',5);g.restore();
    }
    g.translate(400,301);g.rotate(tilt);
    const edge=grad(-315,0,316,0,sea),lacquer=grad(-315,0,315,0,brass);
    for(let i=53;i>=0;i-=2)oval(0,i,310,122,edge);
    for(let i of [4,10,42,46,52])oval(0,i,310,122,null,lacquer,3);
    for(let i=1;i<28;i++){
      const u=i*pi/28;
      oval(305*Math.cos(u),29+122*Math.sin(u),3,4,'#c6a16a','#55401f');
    }
    oval(0,0,310,123,lacquer);
    const top=g.createRadialGradient(-68,-35,2,0,0,288);
    ['#f6d49d','#b67b4e','#9e7040','#745032','#936445','#395a50'].forEach((v,i)=>top.addColorStop(i*.2,v));
    g.save();g.scale(1,.383);
    oval(0,0,297,297,top,'#261c16',5);
    for(let i=9;i<297;i+=3.5)oval(0,0,i,i,null,i%2?'#140d091d':'#ffe9b333',1.7);
    for(let i=0;i<20;i++)rod(51*Math.cos(i*pi*.1),51*Math.sin(i*pi*.1),286*Math.cos(i*pi*.1),286*Math.sin(i*pi*.1),'#ffe8a91c',1);
    g.restore();
    for(let i=0;i<54;i++){
      const d=3.7+2.4*(.5+.5*Math.sin(i*56.43));
      const flow=t*(.61+1.21*s.rate)*(.65+.22*Math.cos(i*3.32));
      const v=Math.cos(i*1.169)*.83;
      const u=Math.sin(i*4.1+flow*.93)*.88;
      const xx=281*Math.sqrt(1-v*v)*lim(Math.sin(i*3.19)*(.85-.46*s.rub)+u*(.24*e+.60*s.rub)+tilt*4,-1,1);
      const yy=v*102;
      const rise=Math.abs(Math.sin(i*7.72+flow*6))*e*(9+Math.abs(Math.sin(i*2.33))*46);
      oval(xx+3,yy+3,d+1,d*.44,'#1b120c68');
      const y=yy-d-rise;
      const pearl=g.createRadialGradient(xx-d*.34,y-d*.48,.1,xx,y,d);
      pearl.addColorStop(0,'#ffffff');pearl.addColorStop(.42,i%6?'#faf3dc':'#b8f5df');pearl.addColorStop(1,'#66877f');
      oval(xx,y,d,d,pearl,'#33433b',.5);
    }
    g.restore();
  }

  register({id:'21',name:'Pearl Tide',root:176,color:'#8ed8bf',controls,create,draw,actions:['Drop','Upend','Tilt','Catch','Veil'],axes:['Load','Rock','Slope','Drop'],
    description:'Porcelain pearls bounce along a suspended bronze membrane under a fan of swinging brass tongues.',
    cue:'Hold Tilt, sweep Slope from side to side, then Upend and sweep Lift through the ringing chord.',
    path:[[0,.44,.31,.36,.11],[.19,.05,.65,.67,.32],[.32,.78,.84,.71,.49],[.49,.92,.65,.75,.84],[.62,.28,.17,.44,.52],[.82,.03,.94,.75,.58],[1,.46,.12,.22,.12]],
    scenes:[
      {name:'Sunken bell',c:[0,.12,.11,.88]},
      {name:'Turning gate',c:[.27,.83,1,.48]},
      {name:'Pale ceiling',c:[1,1,.67,1]}
    ]});
})();

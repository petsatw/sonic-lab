(()=>{
  const tau=2*Math.PI,root=220;
  function create(sr,seed){
    let z=seed|1;
    function rand(){z^=z<<13;z^=z>>>17;z^=z<<5;return z/2147483648}
    const arr=n=>new Float64Array(n),c=arr(4);
    const count=13;
    const state=arr(count),base=arr(count),drift=arr(count),duration=arr(count),strength=arr(count),axis=arr(count),osc=arr(count),quad=arr(count),sn=arr(count),cs=arr(count),amp=arr(count),step=arr(count),az=arr(count);
    let head=0,solar=0,spinPhase=0,outL=0,outR=0,wind=0,flare=0,swish=0,next=0,last=.37,shimmer=0,t=0,rate=0,wet=0,ready=false;
    const bands=11,re=arr(bands),im=arr(bands),sin=arr(bands),cos=arr(bands),weight=arr(bands),stereo=arr(bands);
    const station=[.5,.66,1,1.5,2,2.25,3,3.75,4.5,6,8];
    function packet(x,d,v,type,delay){
      // Steal the quietest existing packet once the bank fills. Fade its
      // instantaneous value over a few milliseconds instead of snapping to 0.
      let j=head;
      for(let i=0;i<count;i++){
        const candidate=(head+i)%count;
        if(!strength[candidate]){j=candidate;break}
        if(Math.abs(amp[candidate])<Math.abs(amp[j]))j=candidate;
      }
      head=(j+1)%count;
      const held=.23*amp[j]*(quad[j]*(.86+.95*shimmer)+.98*shimmer*osc[j]);
      outL+=held*(1+az[j]);outR+=held*(1-az[j]);
      state[j]=-delay;strength[j]=v;
      base[j]=root*(.63+2.87*x*x)*(.98+.034*rand());
      duration[j]=(.47+1.24*d)*(type===1?1.65:type===2?.66:1);
      drift[j]=(type===1?-.44+.24*rand():.78+.47*d)*(.93+.14*rand());
      axis[j]=x;osc[j]=1;quad[j]=0;amp[j]=0;
    }
    function hit(v,a,d,m){
      const x=.5+a/tau;
      packet(x,d,v,m,0);
      if(m){
        for(let i=1;i<=7;i++)packet(Math.min(1,Math.max(0,x+.45*rand())),d,v*(.26+.15*rand()),1,i*(.048+.071*d));
        swish+=v*.52;
      }else{
        packet(x*.8,d*.85,v*.42,0,.059);
        flare+=v*.84;
      }
      wind+=v*(m?.96:.56);
    }
    // Eleven envelope followers drive a pair of drifting receiving arrays.
    const lRe=arr(bands),lIm=arr(bands),rRe=arr(bands),rIm=arr(bands),retained=arr(bands);
    const lC=arr(bands),rC=arr(bands),lS=arr(bands),rS=arr(bands),gain=arr(bands),motion=arr(bands);
    const pole=[.25,.4,.5,.75,1,1.5,2,2.25,3,4,6];
    let dcL=0,dcR=0,sat=0,wake=0;
    for(let j=0;j<bands;j++){
      lRe[j]=Math.cos(j);lIm[j]=Math.sin(j);rRe[j]=Math.cos(j*2);rIm[j]=Math.sin(j*2);
    }
    function process(L,R,n,s){
      const dt=n/sr,k=ready?1-Math.exp(-16*dt):1;ready=true;
      wet+=k*(s.wet-wet);for(let i=0;i<4;i++)c[i]+=k*(s.c[i]-c[i]);
      const x=.5+s.angle/tau,d=s.radius,F=s.rub;
      rate+=k*(s.rate-rate);t+=dt;
      const brake=s.damp*(s.cloth?4.71:65);
      if(F&&!s.damp&&next<=0){
        packet(Math.max(0,Math.min(1,x+.13*rand())),d,F*(.25+.19*rand()),rand()>.55?1:2,0);
        next=(1.12+.78*rand())/(.23+2.4*rate**2);
      }
      if(F)next-=dt;else next=0;
      flare*=Math.exp(-dt*(8+brake));swish*=Math.exp(-dt*(1.46+brake));
      wind*=Math.exp(-dt*(2.94+brake));
      wind+=dt*3.16*F*(1-s.damp)+Math.min(.081,Math.abs(last-x)*F*.48)*(1-s.damp);
      last=x;
      solar+=dt*(.26+.53*rate);
      const hemisphere=solar;
      const polar=.56+.23*Math.cos(hemisphere*1.9+.75*Math.sin(.68*t))+.13*Math.sin(1.71*t);
      const density=Math.min(1.41,wind*polar+flare*.31+swish*.64);
      for(let j=0;j<count;j++){
        if(strength[j]<=1e-5){amp[j]=0;step[j]=0;continue}
        strength[j]*=Math.exp(-dt*brake);
        const f=Math.max(0,Math.min(1,state[j]/duration[j]));
        const motion=drift[j]>0?1/(1+6*f):1-f;
        const hz=base[j]*s.pitch*2**(drift[j]*motion)*(1+.006*Math.sin(t*8+j));
        const a=tau*hz/sr;
        sn[j]=Math.sin(a);cs[j]=Math.cos(a);az[j]=.64*Math.sin(axis[j]*3.1-1.5+drift[j]*(f-.5));
        const shape=Math.sin(Math.PI*f)**.6*(1-.53*f);
        const target=strength[j]*shape*(.86+.13*Math.sin(j*2+17*f));
        step[j]=(target-amp[j])/n;
        if(f>=1)strength[j]=0;
        state[j]+=dt;
      }
      const center=10*c[0],width=.47+5.1*c[1]**1.8,twist=c[2],hold=c[3];
      const fill=1-Math.exp(-(9+8*(1-hold))/sr);
      const fade=1-Math.exp(-(.32+28*(1-hold)**3+brake)/sr);
      const alive=1-Math.exp(-8*dt);
      spinPhase+=dt*(.16+.83*twist);
      for(let i=0;i<bands;i++){
        const sun=Math.sin(hemisphere*(1+i*.121)+i*1.8);
        const q=Math.exp(-((i-1-7*x-1.3*sun)**2)/(1.19+6*d))+.064;
        const blur=.56+.4*Math.sin(.65*t+sun+i*2.1);
        const w=station[i]*root*s.pitch*(1+.088*sun+.023*blur);
        const a=tau*w/sr,b=Math.exp(-((15+260*d*d+170*blur+32*i)+brake)/sr);
        sin[i]=b*Math.sin(a);cos[i]=b*Math.cos(a);
        weight[i]=Math.sqrt(1-b)*q*(.64+blur)*density*.138;
        stereo[i]=.68*sun;
        const lens=Math.exp(-.5*((i-center)/width)**2);
        const pos=spinPhase+i*.82;
        const v=tau*s.pitch*root*pole[i]/sr;
        const diff=twist*twist*(.004+Math.sin(pos)*.027);
        lC[i]=Math.cos(v*(1+diff));lS[i]=Math.sin(v*(1+diff));
        rC[i]=Math.cos(v*(1-diff));rS[i]=Math.sin(v*(1-diff));
        motion[i]=.37*Math.sin(pos)*twist;
        gain[i]+=alive*(lens*(.51+.18*Math.cos(pos))/(.49+width**.47)-gain[i]);
      }
      for(let i=0;i<n;i++){
        const energy=rand();
        shimmer+=.043*(energy-shimmer);
        let left=outL,right=outR;
        outL*=1-330/sr;outR*=1-330/sr;
        for(let j=0;j<count;j++){
          if(!amp[j]&&!step[j])continue;
          const a=osc[j],b=quad[j];
          osc[j]=a*cs[j]-b*sn[j];quad[j]=a*sn[j]+b*cs[j];
          amp[j]+=step[j];
          const val=.23*amp[j]*(quad[j]*(.86+.95*shimmer)+.98*shimmer*osc[j]);
          left+=val*(1+az[j]);right+=val*(1-az[j]);
        }
        for(let j=0;j<bands;j++){
          const a=re[j],b=im[j];
          re[j]=a*cos[j]-b*sin[j]+weight[j]*energy;
          im[j]=a*sin[j]+b*cos[j];
          left+=im[j]*(1-stereo[j]);right+=im[j]*(1+stereo[j]);
        }
        // Transfer envelope and spectral tilt, not the phase of the inbound wave.
        const input=.5*(left+right);
        sat+=.068*(input-sat);
        wake+=.009*(sat-wake);
        let a=0,b=0;
        const broadband=Math.abs(input-wake)*1.47;
        for(let j=0;j<bands;j++){
          const band=broadband+.93*Math.abs(im[j])+.41*Math.abs(re[j]);
          retained[j]+=(band-retained[j])*(band>retained[j]?fill:fade);
          const x=lRe[j],y=rRe[j];
          lRe[j]=x*lC[j]-lIm[j]*lS[j];lIm[j]=x*lS[j]+lIm[j]*lC[j];
          rRe[j]=y*rC[j]-rIm[j]*rS[j];rIm[j]=y*rS[j]+rIm[j]*rC[j];
          const level=retained[j]*gain[j];
          a+=level*(lIm[j]+rIm[j]*.28)*(1+motion[j]);
          b+=level*(rIm[j]+lIm[j]*.28)*(1-motion[j]);
        }
        const blend=wet*(.37+.59*hold);
        left=left*(1-.87*blend)+a*blend;
        right=right*(1-.87*blend)+b*blend;
        dcL+=.00135*(left-dcL);dcR+=.00135*(right-dcR);
        left-=dcL;right-=dcR;
        L[i]=.84*Math.tanh(1.64*left);R[i]=.84*Math.tanh(1.64*right);
      }
    }
    return {hit,process};
  }
   function draw(g,s,t,e){
    const [lat,aperture,spin,hold]=s.c;
    const aim=400+300*s.angle/Math.PI,az=s.angle*.16,Y=200+200*s.radius;
    const power=.4+Math.min(.6,e+.32*s.rub);
    function line(x,y,X,Y,c,w=1){g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.strokeStyle=c;g.lineWidth=w;g.stroke()}
    function dot(x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,tau);g.fill()}
    function glow(x,y,r,c){const a=g.createRadialGradient(x,y,0,x,y,r);a.addColorStop(0,c);a.addColorStop(1,c.slice(0,7)+'00');dot(x,y,r,a)}
    function grad(y,h,...colors){const a=g.createLinearGradient(0,y,0,y+h);colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));return a}
    g.save();
    g.fillStyle=grad(0,600,'#081021','#172943','#4f7080','#111927');g.fillRect(0,0,800,600);
    for(let j=0;j<219;j++)dot((j*721)%800,(j*j*37)%395,j%8?.74:1.25,'#d5f5ff99');
    for(let p=0;p<3;p++){
      for(let i=0;i<=220;i++){
        const x=i*3.64,a=x*.013+Math.sin(1.92+p+t*.14)+p*1.1;
        const y=191+p*28+54*Math.cos(a)+Math.sin(x*.047+t*.4)*11+21*Math.cos(x*.027+p*2+t*.16);
        const h=90+63*(.36+aperture)*Math.sin(x*.071+p*.76+t*.62)+64*hold;
        g.globalAlpha=power*(.43+.39*Math.sin(i*4.56+p+Math.sin(t*.51)));
        const color=p===0?'#ada6ff':p===1?'#b0efa5':'#47ebda';
        line(x,y,x+61+spin*40,y-h,grad(y-h,h,color+'00',color+'56',color+'b6',color+'00'),4.2);
      }
    }
    g.globalAlpha=1;
    for(let h=0;h<3;h++){
      g.beginPath();g.moveTo(0,590);
      for(let i=0;i<=100;i++){
        const y=374+61*h+22*Math.sin(i*.27+h*1.7)+14*Math.cos(i*.57+h*9)+7*Math.sin(i*71);
        g.lineTo(i*8,y);
      }
      g.lineTo(800,600);g.lineTo(0,600);g.fillStyle=['#2b4256','#1b2a3e','#0d1625'][h];g.fill();
      g.strokeStyle='#8396ae66';g.lineWidth=1;g.stroke();
    }
    for(let j=0;j<11;j++){
      const x=100+j*60,y=325+28*Math.cos(j*.43+t*.14);
      const r=1- Math.abs(j/10-lat);
      line(x,y,x,459,'#91a8b2',2);
      line(x-18,y+109,x,y,'#6e7c9a',1.3);
      line(x+17,y+112,x,y,'#6e7c9a',1.3);
      dot(x,y,5,'#bfd2da');
      if(r>.81-aperture*.32){glow(x,y,36,'#80ffbd9e');line(x,y,aim,Y,'#c9ffd567',1)}
    }
    for(let j=-1;j<=1;j++){
      const x=400+j*246,y=441+Math.abs(j)*24,scale=j?.48:1;
      g.save();g.translate(x,y);g.scale(scale,scale);
      line(-47,69,0,-9,'#b7c1ca',7);line(47,69,0,-9,'#b7c1ca',7);
      line(-16,67,16,4,'#546673',10);line(-20,5,21,58,'#758696',6);
      line(-68,69,68,69,'#354659',16);line(-66,62,66,62,'#a4b9c9',3);
      g.rotate(az+j*.12);
      g.beginPath();g.moveTo(-120,-89);g.quadraticCurveTo(0,72,120,-89);
      g.quadraticCurveTo(0,-23,-120,-89);
      g.fillStyle=grad(-109,96,'#7f9fb0','#e1f0ee','#708c97','#35485f');g.fill();
      for(let i=-4;i<=4;i++){
        const x=i*26.5;line(x,-54-.0024*x*x,x*.6,-22-.0017*x*x,'#2a384b99',1.5);
      }
      g.beginPath();g.ellipse(0,-89,120,29,0,0,tau);g.fillStyle=grad(-115,58,'#364e66','#7f9fad','#1d324d');g.fill();g.strokeStyle='#bcd6df';g.lineWidth=3;g.stroke();
      for(let i=-3;i<=3;i++)line(i*36,-89,0,-153,'#cedada',1.7);
      glow(0,-154,25,'#67ffa479');dot(0,-154,7,'#acffcb');
      g.restore();
    }
    g.globalAlpha=power;
    glow(aim,Y,61,'#c0ffd577');
    for(let i=0;i<3;i++){
      g.beginPath();g.arc(aim,Y,13+(i*10+t*8*(1+s.rate))%31,0,tau);
      g.strokeStyle='#c8ffd3ae';g.lineWidth=1;g.stroke();
    }
    g.restore();
  }
  register({draw,id:'40',name:'Night Pass',color:'#92ebbd',root,create,
    actions:['Whistle','Flare','Scan','Blank','Veil'],axes:['Wind','Drift','Bearing','Spread'],
    description:'A radio telescope translates solar wind into sheets of sound, with whistlers gliding through its polar receiver.',
    cue:'Start the scan at a low bearing and narrow spread, then widen the beam to dissolve the calls in a green wash.',
    controls:[
      {name:'Latitude',value:.41,hint:'Select one of the polar receiver bands, from low subharmonics to a glassy ceiling.'},
      {name:'Aperture',value:.63,hint:'Open adjacent receiver channels around the selected band.'},
      {name:'Spin',value:.22,hint:'Rotate the polarization and split a single trace into a drifting pair.'},
      {name:'Afterglow',value:.67,hint:'Store a longer outline of the last transmission in the phasing array.'}
    ],
    scenes:[{name:'Polar night',c:[.08,.42,.18,.81]},{name:'Green curtains',c:[.64,.95,.31,.98]},{name:'Redshift',c:[.85,.27,.89,.35]}],
    path:[[0,.12,.21,.54,.39],[.14,.29,.79,.83,.48],[.39,.66,.93,.71,.26],[.61,.92,.67,.56,.71],[.76,.53,.19,.83,.91],[1,.14,.56,.62,.28]]
  });
})();

// Millrace. Five magnetized rotors stagger their teeth under a bank of pickups.
(()=>{
  const tau=2*Math.PI,teeth=[24,36,48,72,108];
  const vec=n=>new Float64Array(n);
  function create(sr,seed){
    const phase=vec(5),flux=vec(5),rise=vec(5),wind=vec(5),Co=vec(5),Si=vec(5);
    const cos=vec(5),sin=vec(5),gap=vec(5),supply=vec(5),pressure=vec(5);
    let rng=seed|1;
    function rand(){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return rng/2147483648}
    for(let i=0;i<5;i++){
      phase[i]=rand()*Math.PI;cos[i]=Math.cos(phase[i]);sin[i]=Math.sin(phase[i]);
    }
    let spindle=0,shaft=0,rate=.5,target=0,pull=0,gear=0,x=.37,y=.64,wobble=0,hand=0;
    let iron=0,valve=0,snap=0,caseX=0,caseV=0,shut=0,shaftV=0,shaftX=0,pick=0,prior=0,dcA=0,dcB=0;
    const tick=Math.exp(-96/sr),drain=Math.exp(-17/sr),slow=1-Math.exp(-27/sr);
    // Two pressure horns share a bellows. Their mouths orbit the player
    // while a stepped iris exposes a second, much shorter return pipe.
    const M=Math.ceil(sr*.108);
    const paths=[vec(M),vec(M)],air=vec(2),lip=vec(2),depth=vec(2),dDepth=vec(2),settings=vec(4);
    const view=vec(2),dView=vec(2),port=vec(2),dPort=vec(2);
    let bell=0,rotor=.4,cursor=0,room=0,head=0;
    function read(b,d){
      let a=cursor-d;if(a<0)a+=M;
      const i=a|0;
      return b[i]+(a-i)*(b[i+1===M?0:i+1]-b[i]);
    }
    function hit(v,a,r,m,s){
      const p=.5+a/tau,f=v*(1-s.damp*.95);
      for(let i=0;i<5;i++){
        const amp=Math.exp(-((i-4*p)**2)*(m?.28:1.33));
        if(!m){
          flux[i]+=f*(.38+amp)*(.65+.6*r);
          wind[i]+=f*.012*amp;
        }else{
          rise[i]+=f*(.24+amp)*(.87+.33*r);
          wind[i]-=f*(.16+.25*r)*amp;
        }
      }
      valve+=f*(m?.4:1);snap+=f*(m?.48:.1);
      gear+=f*(m?-.11:.035);
    }
    function process(L,R,n,s){
      const dt=n/sr,slide=1-Math.exp(-dt/.058);
      if(!target){settings.set(s.c);room=s.wet;target=s.pitch;x=.5+s.angle/tau;y=s.radius}
      x+=slide*(.5+s.angle/tau-x);y+=slide*(s.radius-y);
      rate+=(1-Math.exp(-dt/.48))*(s.rate-rate);target+=slide*(s.pitch-target);
      hand+=slide*(s.damp-hand);
      const choke=1-hand*(s.cloth?.57:1);gear*=Math.exp(-dt*5.5);
      pull+=(1-Math.exp(-dt*(s.rub>pull?4.61:2.9)))*(s.rub*(1-s.damp)-pull);
      wobble+=(1-Math.exp(-dt*4.2))*(rand()-wobble);
      const rotation=44/24*(1+gear+.005*wobble);
      spindle=(spindle+tau*rotation*.042*dt)%tau;
      shaft=(shaft+tau*rotation*dt)%tau;
      const brake=hand*(s.cloth?5.3:46),bright=(1-.78*hand)*(1.11-.83*y);
      const fadeA=Math.exp(-(1.28+brake)/sr),fadeB=Math.exp(-(.84+brake)/sr);
      const smooth=1-Math.exp(-tau*(196+2200*bright)/sr);
      for(let i=0;i<5;i++){
        wind[i]*=Math.exp(-dt*(2.2+.42*i));
        const diff=(i-2)*.5;
        const lock=1+(rate-.5)*.95*diff;
        const toothLoad=.0021*Math.sin(spindle*(1+i)+i);
        const w=tau*rotation*teeth[i]*target*(lock+Math.max(-.69*lock,wind[i])+toothLoad+.0008*Math.sin(shaft+1.1*i))/sr;
        Co[i]=Math.cos(w);Si[i]=Math.sin(w);
        const q=1/Math.sqrt(cos[i]*cos[i]+sin[i]*sin[i]);cos[i]*=q;sin[i]*=q;
        gap[i]=.22+.9*Math.exp(-((4*x-i)**2)*(.39+1.73*(1-y)));
        supply[i]=pull*gap[i]*(1+.24*Math.sin(spindle+i))*(1-hand);
      }
      for(let i=0;i<4;i++)settings[i]+=slide*(s.c[i]-settings[i]);
      const reach=settings[0],vanes=settings[1],throat=settings[2],heat=settings[3];
      const angular=tau*(.018+1.09*vanes*vanes);
      rotor=(rotor+dt*angular)%tau;
      for(let i=0;i<2;i++){
        const turn=rotor+Math.PI*i;
        const d=sr*(.0013+(.027+.019*i)*reach*reach+.002*(1+Math.sin(turn)));
        const open=1+.66*vanes*Math.sin(5*turn);
        if(!depth[i]){depth[i]=d;view[i]=Math.cos(turn);port[i]=open}
        dDepth[i]=(d-depth[i])/n;
        dView[i]=(Math.cos(turn)-view[i])/n;dPort[i]=(open-port[i])/n;
      }
      const wall=1-Math.exp(-tau*(150+5120*throat**2)/sr);
      for(let j=0;j<n;j++){
        let left=0,right=0;
        for(let i=0;i<5;i++){
          const c=cos[i],u=sin[i];
          cos[i]=Co[i]*c-Si[i]*u;sin[i]=Co[i]*u+Si[i]*c;
          const f=flux[i]*=fadeA,g=rise[i]*=fadeB;
          pressure[i]+=slow*(g-pressure[i]);
          const level=f+supply[i]+pressure[i]*.88;
          const sharp=bright*(.57+.43*gap[i])+.53*f;
          const blade=u*(1+.36*sharp*c+.38*sharp*(1.5-2*u*u));
          const tooth=blade*(1.2+.58*sharp)/(1+sharp*.78*blade*blade);
          // Asymmetric pole slots excite a quieter, high gear whine.
          const u2=2*u*c,v2=1-2*u*u,u4=2*u2*v2;
          const whine=u4*(.27*(1-2*u4*u4)+.22*v2);
          const accent=(.12+.64*sharp)*(.7+.3*gap[i]);
          const a=.111*(tooth+accent*whine)*level;
          left+=a*(1.3-.15*i);right+=a*(.7+.15*i);
        }
        const w=rand();pick+=.43*(w-pick);
        const torque=.22*valve+.48*snap*(pick-.51*prior);
        prior+=.066*(pick-prior);
        valve*=tick;snap*=drain;
        const spring=tau*74/sr;
        shaftV=(shaftV+spring*(torque-shaftX))*(1-68/sr);shaftX+=spring*shaftV;
        const w0=tau*469/sr;
        shut+=.006*(torque-shut);
        caseV=(caseV+w0*(torque-shut-caseX))*(1-201/sr);caseX+=w0*caseV;
        const bearing=.72*shaftX+.34*torque+.38*caseX;
        iron+=smooth*(left+bearing-iron);
        const a=iron,b=a+.86*(right-left);
        dcA+=.0016*(a-dcA);dcB+=.0016*(b-dcB);
        room+=.002*(s.wet-room);
        const A=a-dcA,B=b-dcB,source=.5*(A+B);
        bell+=.003*(Math.abs(source)-bell);
        head+=.03*(source-head);
        let l=0,r=0;
        for(let i=0;i<2;i++){
          const buf=paths[i];
          const d=depth[i]+=dDepth[i],p=view[i]+=dView[i],open=port[i]+=dPort[i];
          const pressure=read(buf,d)+.18*throat*read(paths[1-i],d*.26);
          const push=(i?B:A)+.78*throat*(source-head);
          const breath=heat*bell*open;
          const flap=push+(.21+.57*heat)*(pressure-.48*lip[i]);
          const flow=Math.tanh(flap*(1+.66*breath+.56*heat));
          air[i]+=wall*(flow-air[i]);
          lip[i]+=.0018*(air[i]-lip[i]);
          buf[cursor]=choke*(air[i]-.42*lip[i])*.68;
          const sound=(.42*air[i]+.79*pressure-lip[i])*open;
          l+=sound*(.5+.42*p);r+=sound*(.5-.42*p);
        }
        if(++cursor===M)cursor=0;
        const main=1-.7*room,wet=(.84-.2*heat)*room;
        L[j]=.86*Math.tanh((main*A+wet*l)*choke);
        R[j]=.86*Math.tanh((main*B+wet*r)*choke);
      }
    }
    return {hit,process};
  }
  function draw(g,s,t,e){
    const [bore,vanes,throat,heat]=s.c,pi=Math.PI;
    const phase=t*tau*(.018+1.09*vanes*vanes);
    const glow=Math.min(.98,.085+.36*heat+.55*e);
    function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
    function oval(x,y,w,h,c,edge,line=1){
      g.beginPath();g.ellipse(x,y,w,h,0,0,tau);g.fillStyle=c;g.fill();
      if(edge){g.lineWidth=line;g.strokeStyle=edge;g.stroke()}
    }
    function metal(a,b,red=false){
      const p=g.createLinearGradient(0,a,0,b);
      for(const [i,c] of (red?['#542d21','#e49d52','#ffc884','#96522a','#4c2521','#c87942']:['#26323d','#899595','#b4c3c0','#52616c','#27323a','#798581']).entries())p.addColorStop(i/5,c);
      return p;
    }
    function bolt(x,y,r){
      oval(x,y,r+1,r+1,'#0c1419');oval(x,y,r,r,metal(y-r,y+r));
      rect(x-r*.6,y-1,r*1.2,2,'#1d252b');
    }
    g.save();
    // Paired banks of pressure return pipes and a pleated leather reservoir.
    for(const flip of [1,-1]){
      g.save();g.translate(400,300);g.scale(flip,flip);
      // The manifold tapers into the neck of the moving horn.
      const nozzle=metal(-247,-105,true);
      oval(98,-185,42,62,nozzle,'#3f2920',2);
      rect(121,-179,32,38,metal(-179,-141));
      for(let i=0;i<6;i++){
        const at=-233+19*i,len=122+58*bore+i*15;
        rect(-164,at,274,16,metal(at,at+16,i%2));
        rect(-len*.62,at,len,16,metal(at,at+16,i%2));
        for(let j=0;j<6;j++)rect(-len*.62+j*6,at-1,3,18,'#1b2025aa');
        rect(len*.38-3,at-1,7,18,metal(at-1,at+17,true));
      }
      g.save();g.translate(-197,-161);
      const span=102+19*heat+8*e*Math.sin(phase);
      for(let j=0;j<16;j++){
        const y=-span/2+span*j/16,d=57+9*Math.sin(pi*j/16);
        rect(-d,y,d*2,span/16,metal(y,y+span/16,true));
        rect(-d,y,d*2,span/32,'#452524ab');
      }
      for(const sign of [-1,1])rect(-64,span/2*sign-4,128,9,metal(span/2*sign-4,span/2*sign+5));
      g.restore();
      // A spun copper bell seen obliquely from above.
      g.translate(219,-157);g.rotate(-.12+.22*Math.cos(phase));
      g.beginPath();g.moveTo(-127,-12);g.bezierCurveTo(-39,-12,-34,-53,29,-85);
      g.lineTo(29,85);g.bezierCurveTo(-34,53,-39,12,-127,12);g.closePath();g.fillStyle=metal(-86,86,true);g.fill();
      for(let z=0;z<4;z++){
        const x=-112+17*z;rect(x,-15-z*2,5,30+z*4,metal(-22,22));
      }
      g.translate(28,0);g.scale(.64+.21*Math.cos(phase),1);
      oval(0,0,88,88,metal(-88,88,true),'#ffce8a',2);
      const cone=g.createRadialGradient(-26,0,9,0,0,83);
      cone.addColorStop(0,'#130f12');cone.addColorStop(.48,'#4a221d');cone.addColorStop(.84,'#bb703e');cone.addColorStop(1,'#532517');
      oval(0,0,82,82,cone);
      g.save();g.rotate(phase);
      for(let i=0;i<5;i++){
        g.rotate(tau/5);g.beginPath();g.moveTo(16,0);g.quadraticCurveTo(57,-34,80,0);g.lineTo(79,9);g.quadraticCurveTo(54,-19,16,0);
        g.fillStyle='rgba(255,191,96,'+glow*.82+')';g.fill();
      }
      g.restore();
      oval(0,0,9+throat*14,9+throat*14,'#190d11','#de9154',2);
      g.restore();
    }
    // The common axle sits beneath five staggered flywheels.
    rect(42,283,716,34,metal(283,317));
    for(let i=0;i<5;i++){
      g.save();g.translate(119+140.5*i,300+(i%2?16:-8));
      const R=59-i*.7,theta=t*(1.17+(s.rate-.5)*(i-2)*.57);
      oval(0,0,R+15,R+15,'#10171c','#474e52',3);
      oval(0,0,R+7,R+7,'#241b1a','#945037',2);
      const reach=Math.max(0,1-Math.abs((.5+s.angle/tau)*4-i));
      oval(0,0,R-2,R-2,'rgba(251,106,28,'+(.07+.58*reach*(e+s.rub*.51))+')');
      g.save();g.rotate(theta*(i%2?-1:1));
      const count=teeth[i];
      const steel=metal(-R,R,!(i%2));
      for(let j=0;j<count;j++){
        g.rotate(tau/count);
        const d=R*3.1/count;
        rect(-d*.5,R-3,d,9,steel);
      }
      oval(0,0,R,R,steel,'#101419',1.6);oval(0,0,R-8,R-8,'#131b20','#2c3233',2);
      for(let j=0;j<7;j++){
        g.rotate(tau/7);
        rect(-5,9,10,R-16,steel);rect(-2,11,3,R-21,'#32281dcc');bolt(0,R-4,2.3);
      }
      oval(0,0,19,19,steel,'#11191f',2);bolt(0,0,9);g.restore();
      g.restore();
    }
    for(const sign of [-1,1]){
      const y=300+sign*93;
      rect(77,y-7,646,14,metal(y-7,y+7));
      for(let i=0;i<11;i++)bolt(87+62.6*i,y,3.5);
    }
    const px=400+300*s.angle/tau;
    g.translate(px,300);
    for(let i=0;i<2;i++){
      g.scale(1,i?-1:1);
      const y=-107+s.radius*20;
      rect(-29,y,58,29,metal(y,y+29));
      for(let k=-21;k<24;k+=4)rect(k,y,3,30,metal(y,y+30,true));
      rect(-16,y+28,32,6,'#f7be7f');rect(-9,y+34,18,4,'rgba(255,170,72,'+glow+')');
    }
    g.restore();
  }
  register({draw,id:'32',name:'Millrace',root:44,create,color:'#ff9e65',actions:['Kick','Clutch','Spin','Brake','Coast'],axes:['Torque','Differential','Pickup','Air gap'],
    description:'Five toothed rotors feed a pair of revolving pressure horns through a shared bellows.',
    cue:'Spin with Differential centered to lock the teeth in tune, then ease it off center for a slow shear.',
    controls:[
      {name:'Bore',value:.57,hint:'Extend the returning air column under the wheel bed.'},
      {name:'Vanes',value:.28,hint:'Turn the horn mouths faster and push air through five moving slots.'},
      {name:'Throat',value:.65,hint:'Uncover the high return pipe and sharpen the passing teeth.'},
      {name:'Heat',value:.51,hint:'Pressurize the bellows and drive the return closer to saturation.'}],
    scenes:[{name:'Undercroft',c:[.95,.07,.21,.79]},{name:'Fire engine',c:[.1,.98,.83,.85]},{name:'Chiming press',c:[.36,.53,1,.22]}],
    path:[[0,.08,.93,.22,.5],[.18,.3,.9,.76,.5],[.35,.74,.58,.71,.5],[.53,.98,.09,.62,.66],[.71,.61,.35,.87,.31],[.87,.24,.8,.75,.47],[1,.09,.93,.52,.5]]});
})();

// Kestrel. A drawn copper pipe feeding a pair of differential air sirens.
(() => {
  'use strict';
  const pi=Math.PI, tau=2*pi, root=176;
  const ratio=[1,2.735,5.308,8.622,12.59,17.2,22.3,27.88,1.904,4.51,10.242,14.014,20.81,31.43];
  const weight=[1,.69,.53,.45,.38,.3,.22,.17,.45,.38,.31,.36,.31,.23];
  const decay=[2.62,1.73,.97,.77,.48,.23,.19,.13,.34,.18,.087,.051,.031,.018];
  const split=[.72,1.6,3.88,8.92,9.4,15.98,21.2,25.3,4.3,7.4,14.5,21.2,27.7,41.2];
  const count=ratio.length*2;
  const pos=a=>.5+.5*a/pi;
  const rev=x=>.013+1.487*x*x;
  const gear=x=>.5+1.5*x;
  // Elastic free ends plus transverse and longitudinal air motion.
  function shape(i,p){
    if(i>7)return Math.cos((i-7)*pi*p);
    const k=(i+1.5)*pi+(i===0?.0173:0);
    const z=p*k;
    return .67*(Math.cos(z)-Math.sin(z)+Math.exp(-z)+(i%2?-1:1)*Math.exp(z-k));
  }
  function create(sr,seed){
    let rng=(seed|0)^917349;
    const noise=()=>{rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return rng/2147483648};
    const array=()=>new Float64Array(count);
    const u=array(),v=array(),cs=array(),sn=array(),pan=array(),force=array(),drag=array(),bound=array();
    const q=array(),w=array(),a=array(),b=array(),out=array(),inlet=array();
    // Open copper bore. A short reflection train catches the hard knock,
    // bow hair and the pulse of air trapped beneath a slapping palm.
    const path=new Float64Array(Math.ceil(sr/112));
    let cursor=0,air=0,breath=0,slip=0,grain=0,angleDrift=0;
    const pick=array(),scatter=array();
    const n=Math.ceil(.009*sr), blows=new Float64Array(n*(1+count));
    const c=[0,0,0,0],phase=[0,.33],rpm=[0,0],wind=[0,0],impact=[0,0];
    const brake=[0,0], hiss=[0,0],puff=[0,0],dc=[0,0];
    let popX=0,popY=0,thump=0,popNoise=0;
    let scuff=0, speedDrift=0;
    let first=true,read=0,wet=0,pitch=1,rub=0,mute=0,speed=.5,rasp=0,body=0;
    const spring=1-Math.exp(-55/sr),mouth=1-Math.exp(-1200/sr);
    for(let j=0;j<count;j++)pan[j]=.35*Math.sin(j*2.89+.22);
    function hit(velocity,angle,r,m,s){
      const p=pos(angle);
      let energy=0;
      for(let j=0;j<count;j++)energy+=u[j]*u[j]+v[j]*v[j];
      const level=1.035*velocity*(.58+.42*velocity)/Math.sqrt(1+9*energy);
      const roll=m?.067:.006;
      // Palm closes a span of tube and then catches the opposite lip.
      for(let pass=0;pass<=1;pass++){
        const d=pass?Math.round(sr*(m?.0024+.002*r:.0053+.002*r-.001*velocity)):0;
        const len=Math.ceil(sr*(pass?.00031:m?.00196-.00064*velocity:.00036-.00025*velocity));
        const site=pass?(m?.08+.84*p:.029+.954*p):p,az=(pass&&m?1-r:r)*1.37+.17;
        for(let j=0;j<count;j++){
          const i=j>>1;
          const proj=j%2?Math.sin(az+.19*i):Math.cos(az+.19*i);
          const mode=shape(i,site);
          const flat=1/Math.sqrt(1+roll*roll*(i+1)**3);
          const base=m?(i>=8?3.2:1.52):i>=3?.56+1.21*velocity:1;
          force[j]=level*.215*(pass?(m?-.54:.16):1)*base*weight[i]*flat*proj*(mode+.24*Math.cos((i+1)*site*pi*.81+.7*j));
        }
        for(let i=0;i<len;i++){
          const ix=((read+d+i)%n)*(count+1), env=(1-Math.cos(i*tau/len))/len;
          for(let j=0;j<count;j++)blows[ix+j]+=env*force[j];
          blows[ix+count]+=level*noise()*env*Math.sqrt(len)*(m?.10:.057)*(pass?.42:1);
        }
      }
      if(m){
        // The palm momentarily seals the air column. Its expanding air pocket
        // produces a fast descending thump, unlike the clean metal attack.
        thump=Math.min(1,thump+level);
        popY+=.26*level*(.56+.75*r);
      }
      impact[0]+=level*(1.3-p)*(m?.47:.23);impact[1]+=level*(.3+p)*(m?.47:.23);
    }
    function process(L,R,frames,s){
      const smooth=first?1:1-Math.exp(-frames*45/sr);
      pitch+=smooth*(s.pitch-pitch);
      speed+=smooth*(s.rate-speed);mute+=smooth*(s.damp-mute);
      if(first)wet=s.wet;
      for(let i=0;i<4;i++)c[i]+=smooth*(s.c[i]-c[i]);
      const draft=c[0],rotor=c[1],mesh=c[2],bore=c[3],p=pos(s.angle);
      const contact=s.rub*(.42+.58*Math.sqrt(speed))*(1-mute);
      const base=root*pitch;
      const boreDelay=sr/(267.7*pitch),backIndex=Math.floor(boreDelay),frac=boreDelay-backIndex;
      const reflect=.928*(1-mute*(s.cloth?.17:.89));
      const bowAt=Math.min(1,Math.max(0,p+.004*angleDrift));
      let mobility=.32;
      for(let j=0;j<count;j++){
        const i=j>>1, hz=pitch*(root*ratio[i]+(j%2-.5)*split[i]);
        const angle=tau*hz/sr*(1+rub*(.007*speedDrift+.003*speed)+.016*(u[j]*u[j]+v[j]*v[j]));
        const loss=1/decay[i]+mute*(s.cloth?5.5+4.2*i:49+6*i);
        const amp=Math.exp(-loss/sr);
        cs[j]=amp*Math.cos(angle);sn[j]=amp*Math.sin(angle);
        const z=s.radius*1.37+.17+.19*i+.09*angleDrift;
        const proj=(j%2?Math.sin(z):Math.cos(z))*shape(i,bowAt);
        pick[j]=proj*weight[i]*(i===0?1:i===1?.86:.58);
        mobility+=pick[j]*pick[j];
        scatter[j]=(j%2?-1:1)*(1.1+.47*i)/sr;
        const strength=.25+.75*Math.abs(proj);
        // A shallow fast stroke can capture the second bending mode.
        const capture=Math.min(1,(1-s.radius)*1.65*speed);
        const mode=i===0?.94-.48*capture:i===1?.24+.81*capture:i===8?.41*s.radius:.25+.42*speed;
        const target=.233*contact*mode*weight[i]*strength;
        bound[j]=target*target;
        drag[j]=(84+66*speed)*contact*strength/sr;
        force[j]=.00114*contact*weight[i]*proj;
      }
      const gearShift=1-Math.exp(-frames/(sr*.16));
      for(let k=0;k<2;k++){
        const target=base*rev(rotor)*(k?gear(mesh):1);
        rpm[k]+=(target-rpm[k])*(first?1:gearShift);
        for(let i=0;i<3;i++){
          const ix=3*k+i;
          const hz=base*(.42+2.1*bore*bore)*(1+2*i)*(k?1.35:1);
          const loss=14+31*i+8*bore;
          const r=Math.exp(-loss/sr);
          a[ix]=r*Math.cos(hz*tau/sr);b[ix]=r*Math.sin(hz*tau/sr);
          inlet[ix]=loss*2/sr;
          out[ix]=1/(1+i*.46);
        }
      }
      first=false;
      const windLoss=Math.exp(-(1/(.19+1.09*draft)+mute*(s.cloth?1.8:21))/sr);
      const thumpLoss=Math.exp(-43/sr), popLoss=Math.exp(-(24+mute*28)/sr);
      const popK=base*tau/sr, inflate=1-Math.exp(-62/sr);
      const pulseLoss=Math.exp(-66/sr);
      for(let t=0;t<frames;t++){
        wet+=spring*(s.wet-wet);rub+=spring*(contact-rub);
        const f=(count+1)*read;
        rasp+=.28*(noise()-rasp);
        scuff+=.0037*(rasp-scuff);
        speedDrift+=.00069*(23*scuff-speedDrift);
        popNoise+=.22*(rasp-popNoise);
        if(thump>1e-8||Math.abs(popX)+Math.abs(popY)>1e-8){
          const coefficient=popK*(.51+thump*.72);
          popY=(popY-popX*coefficient)*popLoss;
          popX=(popX+popY*coefficient)*popLoss;
          thump*=thumpLoss;
        }else{thump=popX=popY=0}
        // Compliant horsehair moving against the actual vibration at this point.
        // Stick briefly in one asperity, then transfer a burst of friction
        // into all the modes. A common contact introduces intermodulation.
        angleDrift+=.00015*(40*scuff-angleDrift);
        let local=0;
        for(let j=0;j<count;j++)local+=pick[j]*v[j];
        const relative=.034+.068*speed+rub*(.019*rasp+.32*scuff)-local;
        const grab=relative/(.013+.012*rub);
        const shear=grab/(1+grab*grab);
        slip+=.36*(shear-slip);
        const traction=rub*.00125*slip/mobility*(48000/sr);
        grain+=.16*(slip-grain);
        const hair=rub*(.109*(slip-grain)+(.012+.025*speed)*(rasp-popNoise));
        const tap=blows[f+count];
        const k0=(cursor+path.length-backIndex)%path.length;
        const ret=path[k0]+frac*(path[(k0+path.length-1)%path.length]-path[k0]);
        air+=.61*(ret-air);
        breath+=.085*(popX+thump*popNoise*.27+body*.21+hair*.61-breath);
        path[cursor]=reflect*air+tap+.48*(popX+thump*popNoise*.27+body*.21+hair*.61-breath);
        cursor=(cursor+1)%path.length;
        const transient=.56*air+popX+thump*popNoise*.26+tap+hair;
        blows[f+count]=0;
        let l=transient,r=transient,motion=0;
        for(let j=0;j<count;j++){
          const x=u[j],y=v[j],z=x*x+y*y,lim=bound[j];
          const bow=(1+scuff*3)*drag[j]*y*(lim-z)/(lim+z+1e-9)
            +force[j]*(rasp+.92*(slip-grain));
          const next=y+bow+pick[j]*traction+scatter[j]*v[j^1]+blows[f+j];
          blows[f+j]=0;
          u[j]=cs[j]*x+sn[j]*next;v[j]=cs[j]*next-sn[j]*x;
          const wall=u[j]*(j<2?.87:j<6?1.14:1.23);
          l+=wall*(1-pan[j]);r+=wall*(1+pan[j]);motion+=v[j];
        }
        if(++read===n)read=0;
        body+=mouth*(motion-body);
        const drive=Math.min(1,Math.abs(body+.7*air)*5);
        const direct=.9-wet*(.14+.34*draft);
        let left=direct*l,right=direct*r;
        for(let k=0;k<2;k++){
          // A rotating port alternates compression and rarefaction. The wind
          // chest is charged by both the shock of an impact and wall velocity.
          const input=drive*(k?.5+p:1.5-p)+impact[k];
          wind[k]=wind[k]*windLoss;
          if(input>wind[k])wind[k]+=.0013*(input-wind[k]);
          impact[k]*=pulseLoss;
          // The free shutter accelerates as a pressure pulse reaches it.
          // At high speeds let the two vanes coast at unequal rates.
          phase[k]+=rpm[k]*(1+(.009+.033*rotor*rotor)*wind[k]*(k?1.23:.69))/sr;
          if(phase[k]>=1)phase[k]--;
          const ph=phase[k],tri=1-4*Math.abs(ph-.5);
          const aperture=tri/(.24+Math.abs(tri));
          const bias=.42+.74*aperture;
          const flutter=wet*draft*Math.max(0,1-3.2*rotor)*aperture*.48;
          if(k)right+=flutter*r;else left+=flutter*l;
          hiss[k]+=(.035+.3*bore)*(noise()-hiss[k]);
          puff[k]+=mouth*(wind[k]*aperture-puff[k]);
          dc[k]+=.0004*(puff[k]-dc[k]);
          const flow=(puff[k]-dc[k])*(.12+.3*draft)+
            wind[k]*(.07+.24*draft)*bias*hiss[k]+(k?r:l)*bias;
          let reed=0;
          for(let i=3*k;i<3*k+3;i++){
            const x=q[i],y=w[i]+flow*inlet[i];
            q[i]=a[i]*x+b[i]*y;w[i]=a[i]*y-b[i]*x;
            reed+=out[i]*w[i];
          }
          // Air leaks around the rotor when a bore mode builds up pressure.
          const back=.56*flow+2.42*reed;
          brake[k]+=inflate*(back*back-brake[k]);
          const plume=wet*(.12+.93*draft)*back/Math.sqrt(1+96*brake[k]);
          left+=plume*(k?.24:1);right+=plume*(k?1:.24);
        }
        L[t]=left/Math.sqrt(1+left*left);
        R[t]=right/Math.sqrt(1+right*right);
      }
    }
    return {hit,process};
  }
  register({
    id:'12',name:'Kestrel',root,color:'#f6ae73',pluck:'Strike',
    description:'A bowed copper tube drives twin wind sirens through the pressure of its vibrating wall.',
    cue:'Bow the center slowly, then move right. Raise Speed and skim the upper edge to catch a higher ring.',
    controls:[
      {name:'Draft',value:.45,hint:'Store more pressure in the twin wind chests.'},
      {name:'Rotor',value:.60,hint:'Accelerate the shutters from a pulse to a tone.'},
      {name:'Gearing',value:.34,hint:'Run the second shutter at half to double speed.'},
      {name:'Bore',value:.65,hint:'Shorten the exhausts to lift their resonances.'}
    ],
    scenes:[
      {name:'Windmill',c:[.94,.086,.19,.69]},
      {name:'Twin jet',c:[.96,.566,.668,.21]},
      {name:'Copper birds',c:[.94,.917,.586,.643]}
    ],
    create,draw
  });
  function draw(g,s,t,energy){
    const [draft,rotor,mesh,bore]=s.c, glow=energy*draft*s.wet;
    const disc=(x,y,r,fill,stroke,width=1)=>{
      g.beginPath();g.arc(x,y,r,0,tau);
      if(fill){g.fillStyle=fill;g.fill()}
      if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke()}
    };
    const rect=(x,y,w,h,fill)=>{g.fillStyle=fill;g.fillRect(x,y,w,h)};
    const metal=(x,y,x2,y2,stops)=>{
      const gr=g.createLinearGradient(x,y,x2,y2);
      stops.forEach((color,i)=>gr.addColorStop(i/(stops.length-1),color));return gr;
    };
    const gold=['#4d2521','#c98153','#f9c27e','#985338','#562824','#a45a39','#321e21'];
    const zinc=['#132834','#426169','#91b5b2','#45616a','#253e48','#101e26'];
    const path=(trace,width,color)=>{g.beginPath();trace();g.strokeStyle=color;g.lineWidth=width;g.stroke()};
    g.save();g.lineCap='round';
    const halo=g.createRadialGradient(400,300,39,400,300,367);
    halo.addColorStop(0,'#76412853');halo.addColorStop(1,'#23374100');
    rect(0,0,800,600,halo);
    for(let k=0;k<2;k++){
      g.save();g.translate(400,300);if(k)g.rotate(pi);
      // Arc of the wind return, behind each cast iron housing.
      const tubing=()=>{g.moveTo(-315,0);g.lineTo(-315,-107);
        g.bezierCurveTo(-315,-214,-253,-213,-184,-213);g.lineTo(246,-213);
        g.quadraticCurveTo(310,-213,310,-149);g.lineTo(310,-65)};
      path(tubing,33,'#08151a');path(tubing,28,'#395361');
      path(tubing,19,'#112932');path(tubing,12,'#29434d');
      path(tubing,4,'#94ddcc5f');
      const flowSpeed=.67+rev(rotor)*(k?gear(mesh):1);
      for(let j=0;j<12;j++){
        const x=-86+310*((t*flowSpeed*.14+j/12)%1);
        rect(x,-214,3+20*glow,2,'#c1ffe2');
      }
      const l=133+129*(1-bore);
      rect(-88,-176,l,51,metal(0,-176,0,-125,zinc));
      for(let j=-78;j<l-95;j+=12)rect(j,-174,3,47,'#182730af');
      rect(l-100,-180,12,59,metal(0,-180,0,-121,gold));
      g.fillStyle=metal(0,-193,0,-108,gold);
      g.beginPath();g.moveTo(l-88,-170);g.quadraticCurveTo(l-49,-170,l-36,-194);
      g.lineTo(l-36,-107);g.quadraticCurveTo(l-49,-131,l-88,-131);g.closePath();g.fill();
      g.beginPath();g.ellipse(l-36,-150.5,9,43.5,0,0,tau);g.fillStyle='#0f2029';g.fill();
      g.strokeStyle='#faaf70';g.lineWidth=2;g.stroke();
      // Bellows and a glass pressure vessel.
      for(let j=0;j<4;j++){
        const len=40+40*draft+glow*24+5*Math.sin(t*3+j)*energy;
        rect(167+j*23,-104,18,len,metal(167+j*23,0,185+j*23,0,zinc));
        rect(165+j*23,-104,22,6,'#d2986d');
      }
      const fill=55+glow*75;
      rect(259,-173,28,124,'#132630');
      rect(262,-50-fill,22,fill,metal(262,0,284,0,['#184d51','#86dcbd','#1c6a67']));
      for(let j=0;j<=12;j++)rect(260,-168+j*9,j%3?4:9,1,'#e6fff6');
      rect(278,-172,2,119,'#e2fff454');
      // Rotor housing and shutters.
      g.translate(-166,-139);
      const ring=metal(-65,-81,71,85,gold);
      disc(0,0,127,'#071116','#21343e',3);
      disc(0,0,122,metal(-92,-91,42,124,zinc),'#8aaba2',1);
      disc(0,0,112,ring,'#101a1e',3);
      disc(0,0,103,'#0b1c24','#562d23',2);
      for(let i=0;i<24;i++){
        g.rotate(tau/24);
        if(i%3===0){disc(0,116,4,'#1b2a34','#9bbebb');rect(-2,115,4,1,'#a0b3ae')}
        rect(-.7,104,1.4,i%2?4:6,'#fbce97');
      }
      const glowDisk=g.createRadialGradient(0,0,0,0,0,99);
      glowDisk.addColorStop(0,'#10232c');glowDisk.addColorStop(.75,'#7ee1c3');glowDisk.addColorStop(1,'#23453f');
      g.globalAlpha=.3+.69*glow;disc(0,0,99,glowDisk);g.globalAlpha=1;
      g.rotate((k?-1:1)*t*(.14+flowSpeed*1.65));
      for(let j=0;j<12;j++){
        g.rotate(tau/12);
        g.beginPath();g.moveTo(-6,-23);g.bezierCurveTo(-29,-49,-43,-69,-41,-88);
        g.quadraticCurveTo(-24,-100,-3,-97);g.quadraticCurveTo(-14,-51,3,-27);
        g.closePath();g.fillStyle=metal(-34,-79,-6,-55,zinc);g.fill();
        g.lineWidth=1.3;g.strokeStyle='#b3c5b4aa';g.stroke();
      }
      disc(0,0,34,ring,'#161b20',3);disc(0,0,24,'#152a34','#b57f51',2);
      disc(0,0,15,ring);disc(0,0,8,'#22232a','#efbe84');
      g.restore();
    }
    // Tapered copper barrel. A thin line on its lower face reveals bending.
    g.translate(400,300);
    const bar=metal(0,-49,0,49,['#49282a','#c37b55','#ffdb96','#df9563','#ac5531','#89442f','#5d2e28','#713c33','#ca8660','#502c24']);
    rect(-310,-50,620,100,bar);
    for(let i=0;i<94;i++){
      const x=(i*397%595)-295;
      const y=(i*23%86)-43;
      rect(x,y,Math.min(300-x,9+i%29),1,i%2?'#371b1a27':'#ffffcc27');
    }
    for(const side of [-1,1]){
      g.save();g.scale(side,1);
      for(const [x,h,w] of [[302,65,20],[277,57,12],[269,53,5],[149,52,10],[135,51,3]]){
        rect(x-w/2,-h,w,h*2,metal(0,-h,0,h,x===149?zinc:gold));
        rect(x-w/2,-h,1,h*2,'#211921');
      }
      g.beginPath();g.ellipse(312,0,12,64,0,0,tau);g.fillStyle='#221e24';g.fill();
      g.strokeStyle='#d89a69';g.lineWidth=3;g.stroke();
      g.restore();
    }
    path(()=>{for(let x=-280;x<=280;x+=4){
      const y=29+energy*4*shape(0,x/600+.5)*Math.sin(17*t+x*.02);
      if(x===-280)g.moveTo(x,y);else g.lineTo(x,y)
    }},1.5,'#f9bc7a');
    if(s.rub>.01){
      const x=s.angle/pi*300;
      g.save();g.translate(x,0);g.rotate(-.14);
      const slide=Math.sin(t*(2+7*s.rate))*48;
      rect(-7,-136+slide,14,272,metal(-7,0,7,0,['#e0b881','#fff3cf','#8c5e43']));
      rect(-3,-132+slide,1,264,'#fff0bd');
      g.restore();
    }
    g.restore();
  }
})();

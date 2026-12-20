// Kestrel. A drawn copper pipe feeding a pair of differential air sirens.
(() => {
  'use strict';
  const pi=Math.PI, tau=2*pi, root=176;
  const ratio=[1,2.735,5.308,8.622,12.59,17.2,22.3,27.88,1.902,4.51,10.242];
  const weight=[1,.52,.37,.3,.21,.18,.13,.09,.39,.25,.22];
  const decay=[3.9,3.2,2.7,2.1,1.75,1.33,.94,.64,.88,.5,.37];
  const split=[.56,1.4,2.58,5.92,6.4,7.98,11.2,14.3,3.3,4.4,12.5];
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
      const level=1.13*velocity*(.58+.42*velocity)/Math.sqrt(1+9*energy);
      const roll=m?.094:.011;
      // Palm closes a span of tube and then catches the opposite lip.
      for(let pass=0;pass<=m;pass++){
        const d=pass?Math.round(sr*(.0024+.002*r)):0;
        const len=Math.ceil(sr*(pass?.00031:m?.00196-.00064*velocity:.00051-.00033*velocity));
        const site=pass?.08+.84*p:p,az=(pass?1-r:r)*1.37+.17;
        for(let j=0;j<count;j++){
          const i=j>>1;
          const proj=j%2?Math.sin(az+.19*i):Math.cos(az+.19*i);
          const mode=shape(i,site);
          const flat=1/Math.sqrt(1+roll*roll*(i+1)**3);
          const base=m?(i>=8?2.8:1.1):1;
          force[j]=level*.213*(pass?-.33:1)*base*weight[i]*flat*proj*(mode+.2*Math.cos((i+1)*site*pi*.81+.7*j));
        }
        for(let i=0;i<len;i++){
          const ix=((read+d+i)%n)*(count+1), env=(1-Math.cos(i*tau/len))/len;
          for(let j=0;j<count;j++)blows[ix+j]+=env*force[j];
          blows[ix+count]+=level*noise()*env*Math.sqrt(len)*(m?.065:.022);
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
      for(let j=0;j<count;j++){
        const i=j>>1, hz=pitch*(root*ratio[i]+(j%2-.5)*split[i]);
        const angle=tau*hz/sr*(1+rub*(.004*speedDrift+.0015*speed));
        const loss=1/decay[i]+mute*(s.cloth?5.5+4.2*i:49+6*i);
        const amp=Math.exp(-loss/sr);
        cs[j]=amp*Math.cos(angle);sn[j]=amp*Math.sin(angle);
        const z=s.radius*1.37+.17+.19*i;
        const proj=(j%2?Math.sin(z):Math.cos(z))*shape(i,p);
        const strength=.25+.75*Math.abs(proj);
        const mode=i===0?.9:i===1?.1+.82*(1-s.radius):i===8?.43*s.radius:.045+.49*speed;
        const target=.25*contact*mode*weight[i]*strength;
        bound[j]=target*target;
        drag[j]=(84+66*speed)*contact*strength/sr;
        force[j]=.0012*contact*weight[i]*proj;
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
        const transient=popX+thump*popNoise*.26+blows[f+count]+(rasp+2*scuff)*rub*(.009+.014*speed);
        blows[f+count]=0;
        let l=transient,r=transient,motion=0;
        for(let j=0;j<count;j++){
          const x=u[j],y=v[j],z=x*x+y*y,lim=bound[j];
          const bow=(1+scuff*2)*drag[j]*y*(lim-z)/(lim+z+1e-9)+force[j]*rasp;
          const next=y+bow+blows[f+j];
          blows[f+j]=0;
          u[j]=cs[j]*x+sn[j]*next;v[j]=cs[j]*next-sn[j]*x;
          l+=u[j]*(1-pan[j]);r+=u[j]*(1+pan[j]);motion+=v[j];
        }
        if(++read===n)read=0;
        body+=mouth*(motion-body);
        const drive=Math.min(1,Math.abs(body)*5.7);
        const direct=.9-wet*(.19+.29*draft);
        let left=direct*l,right=direct*r;
        for(let k=0;k<2;k++){
          // A rotating port alternates compression and rarefaction. The wind
          // chest is charged by both the shock of an impact and wall velocity.
          const input=drive*(k?.5+p:1.5-p)+impact[k];
          wind[k]=wind[k]*windLoss;
          if(input>wind[k])wind[k]+=.0013*(input-wind[k]);
          impact[k]*=pulseLoss;
          phase[k]+=rpm[k]*(1+.013*wind[k])/sr;
          if(phase[k]>=1)phase[k]--;
          const ph=phase[k],tri=1-4*Math.abs(ph-.5);
          const aperture=tri/(.24+Math.abs(tri));
          const bias=.36+.61*aperture;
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
          const back=.52*flow+2.35*reed;
          brake[k]+=inflate*(back*back-brake[k]);
          const air=wet*(.12+.88*draft)*back/Math.sqrt(1+90*brake[k]);
          left+=air*(k?.24:1);right+=air*(k?1:.24);
        }
        L[t]=left/Math.sqrt(1+left*left);
        R[t]=right/Math.sqrt(1+right*right);
      }
    }
    return {hit,process};
  }
  register({
    id:'12',name:'Kestrel',root,color:'#f6ae73',pluck:'Strike',
    description:'A copper pipe pumps air through two spinning shutters that chop its voice into a pair of wind sirens.',
    cue:'Hold the bow halfway along the pipe. Raise Draft and move Rotor slowly from a flutter to a pitched growl.',
    controls:[
      {name:'Draft',value:.57,hint:'Store more pressure in the twin wind chests.'},
      {name:'Rotor',value:.48,hint:'Accelerate the shutters from a pulse to a tone.'},
      {name:'Gearing',value:.35,hint:'Run the second shutter at half to double speed.'},
      {name:'Bore',value:.42,hint:'Shorten the exhausts to lift their resonances.'}
    ],
    scenes:[
      {name:'Windmill',c:[.88,.112,.29,.16]},
      {name:'Twin jet',c:[.92,.57,.67,.19]},
      {name:'Copper birds',c:[.83,.81,.51,.53]}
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

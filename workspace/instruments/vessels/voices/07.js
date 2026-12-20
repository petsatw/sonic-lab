// Talus. A skirt of twelve scalloped stone tongues and a mobile bed of iron shot.
(() => {
  'use strict';
  const tau=Math.PI*2, root=196, stones=12, grains=32, shell=18, n=shell+stones*2;
  const ratio=[1,2.698,4.879,7.244,9.934,13.125,16.851,21.189,1.726];
  const splits=[1.75,3.14,4.13,7.97,9.4,11.6,15.7,21.4,2.49];
  const levels=[1,.64,.38,.28,.22,.17,.118,.082,.53];
  const decay=[4.34,3.15,2.3,1.85,1.18,.8,.55,.45,1.88];
  const stoneScale=[1,1.5,2,1.25,1.875,2.5,1.125,1.68,2.25,1.33,2.667,1.6];
  const duration=[.00225,.00125,.00055,.00017];
  const cut=[2.5,1.75,1.22,.85];
  const mass=[1.08,1,.94,.88];
  const array=len=>new Float64Array(len);
  function create(sr,seed){
    let word=seed|0;
    function random(){word=(Math.imul(1664525,word)+1013904223)|0;return word/4294967296+.5}
    let grit=seed^0x5f3759df;
    function surface(){
      grit=(Math.imul(1664525,grit)+1013904223)|0;
      return grit/4294967296+.5;
    }
    const x=array(n), y=array(n), re=array(n), im=array(n), pan=array(n), excite=array(n);
    const wind=array(shell);
    const height=array(grains), speed=array(grains), rotation=array(grains), direction=array(grains);
    const weight=array(grains), tilt=array(grains);
    const ringSize=Math.ceil(.003*sr), force=array(ringSize*shell), tap=array(ringSize);
    const c=array(4);
    for(let i=0;i<n;i++)pan[i]=.46*Math.cos(i<shell?1.733*i:tau*((i-shell)>>1)/stones);
    for(let j=0;j<grains;j++){
      weight[j]=.63+random()*.7;
      tilt[j]=random()-.5;
      rotation[j]=(j*.61803398875%1)*tau;
    }
    let index=0, air=0, tick=0, wet=0, pitch=1, pressure=0, hand=0;
    let init=false, hiss=0, last=0, dust=0, impulse=0;
    const dt=1/900;
    function hit(v,a,r,m,s){
      const count=Math.max(3,Math.round(sr*duration[m]));
      for(let j=0;j<shell;j++){
        const k=j>>1,phase=(k===8?1:k+2)*a+k*.417;
        const position=j%2?Math.sin(phase):Math.cos(phase);
        const shape=k===8?1.37*(1-.96*r):(.48+.52*r)*(.28+.72*Math.cos((1-r)*(k+1)*1.837)**2);
        excite[j]=.32*v*mass[m]*position*levels[k]*shape/(1+.025*cut[m]*ratio[k]);
      }
      // Each impulse has unit area. Contacts sum even when a second mallet lands mid-strike.
      for(let i=0;i<count;i++){
        const slot=(i+index)%ringSize, f=(1-Math.cos(tau*i/count))/count;
        for(let k=0;k<shell;k++)force[slot*shell+k]+=f*excite[k];
        tap[slot]+=v*(surface()-.5)*(m+1)*.014*f*count;
      }
      const b=s.c[2];
      for(let j=0;j<grains;j++){
        const near=.72+.28*Math.cos(rotation[j]-a);
        const lift=v*(.9+.18*r)*near*(1+b*tilt[j]*1.2);
        speed[j]=Math.min(1.8,Math.max(0,speed[j])*.6+lift);
        direction[j]=.7*direction[j]+(random()-.5)*(1+9*b)*lift+1.3*lift;
      }
    }
    function physics(s){
      const g=1.6*2**(3.33*c[1]), scatter=c[2], count=1+31*c[0], ring=5.2/Math.sqrt(count+1);
      const shake=pressure*(.2+.8*s.rate);
      for(let j=0;j<grains;j++){
        if(height[j]===0&&speed[j]===0){
          if(shake<.001||random()>=dt*(.8+12*shake))continue;
          speed[j]=(.14+random()*.52)*Math.sqrt(shake);
          direction[j]=(.4+scatter*random()*4)*shake;
        }
        speed[j]-=dt*g*(1+.54*scatter*tilt[j]);
        height[j]+=dt*speed[j];
        rotation[j]+=dt*direction[j];
        if(height[j]>0)continue;
        height[j]=0;
        const v=-speed[j], gain=Math.min(1,Math.max(0,count-j));
        if(v>.035&&gain>0){
          const slot=Math.floor(stones*(rotation[j]/tau-Math.floor(rotation[j]/tau)))%stones;
          const p=shell+slot*2, intensity=.055*gain*v*weight[j]*ring*(1-.92*hand);
          y[p]+=intensity/(1+6*(x[p]*x[p]+y[p]*y[p]));
          y[p+1]+=intensity*(.16+.4*v)/(1+6*(x[p+1]*x[p+1]+y[p+1]*y[p+1]));
          impulse+=intensity*.21;
          // The ledge kicks back into the nearest antinode of the bronze through a padded mount.
          y[0]+=wet*intensity*.036*Math.cos(2*rotation[j]);
          y[1]+=wet*intensity*.036*Math.sin(2*rotation[j]);
        }
        speed[j]=v<.06?0:v*(.61+scatter*(random()-.39)*.49)*(1-.44*hand);
        direction[j]=direction[j]*.76+scatter*(random()-.5)*v*5;
      }
    }
    function process(L,R,frames,s){
      const z=init?1-Math.exp(-frames/(sr*.025)):1;
      init=true;
      for(let j=0;j<4;j++)c[j]+=z*(s.c[j]-c[j]);
      wet+=z*(s.wet-wet);pitch+=z*(s.pitch-pitch);hand+=z*(s.damp-hand);
      pressure+=z*(s.rub-pressure);
      const bow=pressure*(.27+.73*s.rate)*(1-hand);
      const rim=Math.max(0,Math.min(1,(s.radius-.52)/.46));

      for(let j=0;j<n;j++){
        let f,d;
        if(j<shell){
          const k=j>>1;
          f=pitch*(root*ratio[k]+(j%2-.5)*splits[k])*(1+.00048*bow);
          d=1/decay[k]+hand*(s.cloth?4.8+2.1*k:29+k*.83);
          const a=s.angle*(k===8?1:k+2)+k*.417;
          const pos=j%2?Math.sin(a):Math.cos(a);
          const drive=k===0?.12+.88*rim:k===8?.96-.92*rim:k===1?.25+.45*(1-rim):.085;
          const goal=.31*levels[k]*bow*drive*(.27+.73*Math.abs(pos));
          const energy=Math.hypot(x[j],y[j]);
          wind[j]=pos*bow*levels[k]*(.00049+.00012*k)*Math.sqrt(48000/sr);
          const growth=goal>energy?Math.min(32,8*(goal-energy)/(energy+.006)):0;
          d+=Math.max(0,energy-.31)*60-growth;
        }else{
          const k=(j-shell)>>1;
          f=pitch*root*stoneScale[k]*(.61*2**(2.1*c[3]))*(j%2?3.731+.087*k:1);
          d=(j%2?56:8.2)+5*c[3]+hand*(s.cloth?6:20);
        }
        const a=tau*Math.min(.45,f/sr),q=Math.exp(-d/sr);
        re[j]=Math.cos(a)*q;im[j]=Math.sin(a)*q;
      }
      for(let i=0;i<frames;i++){
        tick+=900;
        if(tick>=sr){tick-=sr;physics(s)}
        let left=0,right=0,sl=0,srgt=0;
        const grain=surface()-.5;
        hiss+=.33*(grain-hiss);
        for(let j=0;j<shell;j++){
          y[j]+=force[index*shell+j]+wind[j]*hiss;
          force[index*shell+j]=0;
        }
        for(let j=0;j<n;j++){
          const u=x[j]*re[j]+y[j]*im[j];
          y[j]=y[j]*re[j]-x[j]*im[j];x[j]=u;
          if(j<shell){left+=u*(1-pan[j]);right+=u*(1+pan[j])}
          else{sl+=u*(1-pan[j]);srgt+=u*(1+pan[j])}
        }
        dust=.88*dust+impulse;impulse=0;
        air+=.42*(tap[index]-air);
        tap[index]=0;index=(index+1)%ringSize;
        const common=(air-last)*1.2+wet*grain*dust+bow*.011*(grain-hiss);last=air;
        const gain=.81-.22*wet;
        L[i]=gain*left+wet*sl+common;R[i]=gain*right+wet*srgt+common;
      }
    }
    return {hit,process};
  }
  function draw(g,s,t,energy){
    const [load,gravity,fracture,cut]=s.c, active=s.wet*energy, count=1+31*load;
    const disk=(x,y,r,col)=>{g.fillStyle=col;g.beginPath();g.arc(x,y,r,0,tau);g.fill()};
    const hoop=(r,col,w=1)=>{g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.arc(0,0,r,0,tau);g.stroke()};
    const shade=(x,y,r,colors)=>{
      const grad=g.createRadialGradient(x,y,0,0,0,r);
      colors.forEach((col,j)=>grad.addColorStop(j/(colors.length-1),col));return grad;
    };
    g.save();g.translate(400,300);
    // Twelve cut tongues radiate into a split granite wheel.
    disk(0,0,279,'#090f12');hoop(277,'#625345',3);hoop(271,'#322d2a',6);
    for(let i=0;i<stones;i++){
      g.save();g.rotate(i*tau/stones);
      const end=266-(stoneScale[i]-1)*(11+15*cut);
      const sh=g.createLinearGradient(175,-45,250,43);
      sh.addColorStop(0,'#978675');sh.addColorStop(.35,'#574d45');sh.addColorStop(.8,'#393737');sh.addColorStop(1,'#64564c');
      g.beginPath();g.arc(0,0,268,-.25,.25);g.lineTo(180,44);g.lineTo(180,-44);g.closePath();
      g.fillStyle=sh;g.fill();g.lineWidth=1;g.strokeStyle='#9c8776';g.stroke();
      g.strokeStyle='#191c22';g.lineWidth=6;
      for(const y of [-1,1]){
        g.beginPath();g.moveTo(181,20*y);g.lineTo(end-6,26*y);g.lineTo(end,22*y);g.stroke();
        g.fillStyle='#c4a678';g.fillRect(end-9,28*y,6,2);
      }
      for(let k=0;k<11;k++){
        const xpos=182+((17*k+11*i)%78),ypos=36*Math.sin(6.89*k+2.3*i);
        disk(xpos,ypos,.7+(k%3)*.48,k%2?'#181f2438':'#d6bf9950');
      }
      disk(259,0,5,'#211e1b');disk(258,-.5,3,'#c99b66');
      g.rotate(.26);disk(274,0,4.9,'#4d4237');disk(273,-1,2,'#ffc474');
      g.restore();
    }
    // Recessed race and illustrative free flight. Audio particles are integrated separately.
    hoop(205,'#16161cbd',34);hoop(220,'#ac8157',2);hoop(188,'#47382d',3);
    hoop(213,'#ffd69c66');hoop(192,'#ffd69c44');
    for(let j=0;j<count;j++){
      const a=tau*(j*.61803398875%1)+.055*fracture*Math.sin(t*2+j)*active;
      const phase=(t*(.7+gravity*3.6)*(1+.24*fracture*Math.sin(3*j))+fracture*j*.17)%1;
      const jump=4*phase*(1-phase)*active*(35-18*gravity);
      const r=201+6*Math.sin(7*j),size=6+1.7*Math.cos(j*3.17);
      g.save();g.rotate(a);g.globalAlpha=Math.min(1,count-j)*(.25+.75*s.wet);
      disk(r+2,2,size+2,'#080707a8');
      g.translate(r+jump,-jump*.38);
      disk(0,0,size,shade(-2,-2,size,['#fff9df','#e3bd81','#9c6640','#492716','#bd8e54']));
      g.restore();
    }
    // A warm bell with worn transverse hammer marks and engraved facets.
    disk(0,0,181,'#27170e');
    disk(0,0,178,shade(22,29,178,['#b27448','#d19958','#84502f','#553223','#36201a','#673c25','#d3974a']));
    hoop(176,'#ffe5ad',3);hoop(171,'#754120',5);hoop(168,'#ffc277',2);hoop(162,'#ffd28f7a');
    for(let i=0;i<108;i++){
      const a=i*.381966*tau,r=48+108*((i%19)/19);
      g.beginPath();g.arc(0,0,r,a,a+.08+(i%5)*.024);
      g.lineWidth=1.2+(i%3)*.9;g.strokeStyle=i%2?'#ffdd9740':'#210c0636';g.stroke();
    }
    for(let i=0;i<24;i++){
      g.save();g.rotate(i*tau/24);g.beginPath();g.moveTo(151,-10);g.lineTo(140,0);
      g.lineTo(151,10);g.lineTo(159,0);g.closePath();
      g.strokeStyle='#e8af6b80';g.lineWidth=1.4;g.stroke();disk(151,0,i%2?1.5:2.6,'#ffe6b395');g.restore();
    }
    for(const r of [47,52,56,136])hoop(r,'#fbc57392',1.2);
    disk(0,0,44,shade(-13,-14,44,['#f0bc79','#c38951','#965a37','#67391d']));
    for(let j=0;j<6;j++){
      g.save();g.rotate(j*tau/6);g.beginPath();g.arc(19,0,19,0,tau);g.strokeStyle='#613f298a';g.stroke();g.restore();
    }
    if(energy>0){
      g.globalAlpha=energy*.65;
      for(let j=0;j<3;j++)hoop(132+7*Math.sin(t*4+j)+j*11,'#ffe9ac',1.5);
    }
    g.restore();
  }
  register({
    id:'07',name:'Talus',root,color:'#eeb570',
    description:'A bronze bell launches iron shot into a ring of twelve tuned granite tongues, scattering the attack into a falling chord.',
    cue:'Strike once, then raise gravity midflight to pull the stones into a sudden roll.',
    controls:[
      {name:'Shot',value:.51,hint:'Open the race to one heavy bead or a whole shower.'},
      {name:'Gravity',value:.31,hint:'Pull long, falling arcs into tight ricochets.'},
      {name:'Fracture',value:.67,hint:'Scatter the bounces across neighboring tongues.'},
      {name:'Cut',value:.65,hint:'Shorten the granite tongues to raise their pitches.'}
    ],
    scenes:[
      {name:'Single orbit',c:[0,.08,.12,.34]},
      {name:'Shale choir',c:[.93,.18,.43,.12]},
      {name:'Hailstorm',c:[.89,.94,1,.96]}
    ],
    create,draw
  });
})();

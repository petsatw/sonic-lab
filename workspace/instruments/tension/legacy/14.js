(() => {
  'use strict';
  const pi=Math.PI,tau=2*pi,root=176;
  const controls=[
    {name:'Depth',value:.48,hint:'Move the weight from the tendon into the second, deeper pulse.'},
    {name:'Valve',value:.39,hint:'Pinch the rubber lips until each pressure wave snaps through.'},
    {name:'Mouth',value:.29,hint:'Shorten the outlet to draw out higher, nasal resonances.'},
    {name:'Reserve',value:.58,hint:'Hold pressure between strokes and prolong the chamber’s reply.'}
  ];
  const scenes=[
    {name:'Milk glass',c:[.08,.06,.78,.03]},
    {name:'Double pulse',c:[.97,.32,.08,.95]},
    {name:'Choke point',c:[.61,1,.86,.45]}
  ];
  const ratios=[1,1.008,2.014,3.038,3.942,4.124,5.179,6.33,7.445,8.54,9.83,11.36,12.85,14.4,16.21,18.05];
  const weight=[1,.32,.47,.32,.15,.24,.17,.15,.126,.119,.097,.072,.061,.052,.042,.03];
  const order=[1,1,2,3,4,4,5,6,7,8,9,10,11,12,13,14];
  const M=ratios.length;
  const clamp=(x)=>Math.max(0,Math.min(1,x));
  const position=a=>.109+.782*clamp((a+pi)/tau);
  const sat=x=>x/Math.sqrt(1+x*x);
  function create(sr,seed){
    let rng=(seed|0)||117;
    function noise(){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return rng/2147483648}
    const array=()=>new Float64Array(M);
    const x=array(),y=array(),cs=array(),sn=array(),loss=array(),pan=array(),fric=array(),growth=array(),ceiling=array(),gain=array();
    for(let i=0;i<M;i++)pan[i]=.13*Math.cos(3.63*i)-.08;
    const ring=Math.ceil(.012*sr), queue=new Float64Array(ring*(M+1));
    const c=new Float64Array(4);
    let w=0,pitch=0,wet=0,bow=0,rate=0,touch=0,h=0,at=.5;
    let grit=0,whisper=0,snap=0,strain=0,creep=0,scar=0;
    // Opposed hydraulic cylinders and two resonating exhaust ports.
    const px=array(),py=array(),pc=array(),ps=array(),pg=array();
    let cuff=0,lip=0,open=0,jetNoise=0;
    let inflow=0,stroke=0,counter=0,cylinder=0,valve=0,lp=0,hiss=0;
    function hit(v,a,r,m,s){
      const pos=position(a),scale=v*(.8+v*.2)*(1-.94*s.damp);
      const softness=m?.00051+.0004*r:.0018-.00115*r;
      const front=Math.ceil(sr*softness),rear=Math.ceil(sr*(.0027+.0037*(1-r)));
      const force=scale*(m?.33:.362);
      for(let i=0;i<M;i++){
        const j=order[i],site=Math.sin(j*pi*pos);
        const pick=(i===1||i===4)?Math.sin(j*pi*pos+.42)*(1.26-.9*r):site;
        const colour=m?(i===0?.48:.95+Math.min(1.95,.48*j)):(1.05-.23*r)/(1+.055*j*(1-r));
        const load=1/Math.sqrt(1+12*(x[i]*x[i]+y[i]*y[i])/(weight[i]*weight[i]));
        const factor=force*weight[i]*colour*pick*load;
        for(let k=0;k<front;k++){
          const p=(w+k)%ring,b=(w+rear+k)%ring;
          const z=factor*(1-Math.cos(tau*(k+.5)/front))/front;
          queue[p*(M+1)+i]+=z;
          if(m)queue[b*(M+1)+i]-=z*(.27+.28*r);
        }
      }
      const noiseN=Math.ceil(sr*(m?.011:.0028));
      for(let k=0;k<noiseN;k++){
        const p=(w+k)%ring,u=k/noiseN;
        queue[p*(M+1)+M]+=noise()*scale*(m?.216:.048)*(1-u)**3;
      }
      if(m)cuff=Math.min(1,cuff+scale);
      scar=Math.min(1,scar+scale*(m?.98:.34));
    }
    function process(L,R,n,s){
      const start=!pitch,ease=start?1:1-Math.exp(-n/(.015*sr));
      for(let j=0;j<4;j++)c[j]+=ease*(s.c[j]-c[j]);
      pitch+=ease*(s.pitch-pitch); wet+=ease*(s.wet-wet);
      rate+=ease*(s.rate-rate);bow+=ease*(s.rub-bow);
      h+=ease*(s.radius-h);touch+=ease*(s.damp-touch);
      at+=ease*(position(s.angle)-at);
      const depth=c[0],pinch=c[1],mouth=c[2],reserve=c[3];
      const f0=root*pitch, damp=touch*(s.cloth?6:62);
      const pressure=bow*(.36+.78*Math.sqrt(rate))*(1-touch);
      // Fast elastic pitch overshoot, followed by slower creep.
      const bend=1+.021*strain-.012*creep+.019*scar+.128*cuff;
      const base=tau*f0/sr;
      for(let i=0;i<M;i++){
        const j=order[i],freq=ratios[i]*bend;
        const site=Math.sin(pi*at*j+(i===1?.52:0));
        const coupling=.2+.8*Math.abs(site);
        const energy=weight[i]*(i<2?1:(.18+.89*h)*(.55+rate));
        const amp=.232*pressure*energy*coupling;
        ceiling[i]=amp*amp+1e-8;
        growth[i]=Math.sqrt(pressure)*(60+43*rate)*(.42+.58*coupling)/(sr*(1+.092*i));
        fric[i]=.00048*pressure*site*weight[i]*(.52+.68*h);
        cs[i]=Math.cos(base*freq);sn[i]=Math.sin(base*freq);
        gain[i]=clamp((.47-f0*freq/sr)*19);
        loss[i]=Math.exp(-(.75+.103*i+.052*i*i+damp*(1+i*(s.cloth?.55:.09)))/sr);
      }
      const mouth1=1.077+4.8*mouth*mouth+.19*inflow;
      for(let i=0;i<4;i++){
        const freq=i===0?.5:i===1?.25:i===2?mouth1:3.93+7.17*mouth;
        const decay=(i<2?1.22+33*(1-reserve)**3:95+92*i-70*reserve);
        const d=Math.exp(-(decay+damp)/sr);
        pg[i]=1-Math.exp(-decay/sr);
        pc[i]=Math.cos(base*freq)*d;ps[i]=Math.sin(base*freq)*d;
      }
      const short=1-Math.exp(-1/(.012*sr)),long=1-Math.exp(-1/(.21*sr));
      const leak=1-Math.exp(-(damp+1.2+29*(1-reserve)**3)/sr);
      const flow=1-Math.exp(-1/(.009*sr));
      const lipK=1-Math.exp(-tau*(510+395*mouth+260*pinch)/sr),openK=1-Math.exp(-tau*1800/sr),cuffLoss=Math.exp(-36/sr),scarLoss=Math.exp(-20/sr),pumpLoss=Math.exp(-.0025*44100/sr);
      const tube=1-Math.exp(-tau*(410+1300*mouth)/sr);
      const hp=1-Math.exp(-tau*28/sr);
      for(let k=0;k<n;k++){
        const z=noise();
        grit+=.16*(z-grit); whisper+=.08*(grit-whisper);
        const resin=grit-whisper;
        const index=w*(M+1);
        snap+=.49*(queue[index+M]-snap);queue[index+M]=0;
        let l=0,r=0,bridge=0;
        for(let i=0;i<M;i++){
          const a=x[i],b=y[i],e=a*a+b*b;
          const feedback=growth[i]*(ceiling[i]-e)/(ceiling[i]+e);
          const vx=b+queue[index+i]+resin*fric[i];
          queue[index+i]=0;
          const d=loss[i]+feedback;
          const u=(a*cs[i]+vx*sn[i])*d;
          x[i]=u;y[i]=(vx*cs[i]-a*sn[i])*d;
          const sig=u*gain[i];
          l+=sig*(1-pan[i]);r+=sig*(1+pan[i]);
          bridge+=sig*(i%2?-.64:.75);
        }
        if(++w===ring)w=0;
        const contact=snap+pressure*.024*resin;
        l+=contact;r+=contact;
        scar*=scarLoss;cuff*=cuffLoss;
        const rootEnergy=x[0]*x[0]+y[0]*y[0];
        strain+=short*(clamp(rootEnergy*9)-strain); creep+=long*(strain-creep);
        // Every upward stroke advances a four-way valve. The first stage
        // alternates every cycle and the heavier return alternates every two.
        const volume=Math.sqrt(rootEnergy);
        inflow+=(volume>inflow?flow:leak)*(volume-inflow);
        if(x[0]>0&&stroke<=0&&volume>.00001)counter=(counter+1)&3;
        stroke=x[0];
        cylinder+=flow*(inflow-cylinder);
        const pulse=(.84*inflow+.16*cylinder)*(1-touch);
        const a=(counter&1?1:-1)*pulse,b=(counter&2?1:-1)*pulse;
        const prev=py[0]+py[1];
        const mix=(1-depth)*a+depth*b;
        // Viscoelastic lip. Stronger constriction distorts and folds the
        // reservoir plus tendon into the two outlet resonances.
        lip+=lipK*(mix-lip);
        const force=.43*lip+.52*bridge+.27*prev;
        valve=pumpLoss*valve+(1-pumpLoss)*force;
        const drive=force-.31*valve;
        const folded=sat((2.8+pinch*21)*(drive+.06*pinch*sat(prev*6)));
        jetNoise+=.05*(z-jetNoise);
        const jetLevel=(.18+.14*pinch)*clamp(5.4*volume+2.8*inflow);
        open+=openK*(jetLevel*(folded+pinch*.35*Math.abs(folded))*(1+.22*pinch*jetNoise)-open);
        const jet=open;
        lp+=hp*(jet-lp);
        hiss+=tube*(jet-lp-hiss);
        for(let i=0;i<4;i++){
          const push=i===0?a:i===1?b:i===2?jet-lp:jet-lp-hiss;
          const q=px[i],p=py[i];
          px[i]=q*pc[i]-p*ps[i]+pg[i]*push;
          py[i]=q*ps[i]+p*pc[i];
        }
        const sub=(1.15-depth)*px[0]+(.09+1.48*depth)*px[1];
        const air=(.09+.25*pinch)*(jet-lp);
        const body=.81-.22*wet;
        const throat=(1.16+pinch*.39)*px[2],breath=(.78+pinch*.87)*px[3];
        const main=sub+air;
        L[k]=.87*sat((body*l+wet*(main+.83*throat+1.12*breath))/.87);
        R[k]=.87*sat((body*r+wet*(main+1.08*throat+.75*breath))/.87);
      }
    }
    return {hit,process};
  }
  register({id:'14',name:'Systole',color:'#ffa48a',root,pluck:'Pluck',controls,scenes,create,draw,
    description:'A latex tendon pumps two opposed bladders through a four-way valve that divides each new vibration into deeper pulses.',
    cue:'Bow near the center, raise Depth, then pinch the Valve and sweep Mouth to hear the outlet bark.'});
  function draw(g,s,t,energy){
    const [depth,pinch,mouth,hold]=s.c;
    const power=energy*s.wet,beat=Math.sin(t*4.1),phase=t*2.1;
    const copper='#ad6e4c',gold='#ffcb98',bright='#ff856f',lavender='#e28fce';
    function paint(fill,line,width){
      if(fill){g.fillStyle=fill;g.fill()}
      if(line){g.strokeStyle=line;g.lineWidth=width||1;g.stroke()}
    }
    function disc(x,y,a,b,fill,line,w){
      g.beginPath();g.ellipse(x,y,a,b,0,0,tau);paint(fill,line,w);
    }
    function path(points,line,w,fill){
      g.beginPath();g.moveTo(...points[0]);
      for(let j=1;j<points.length;j++){
        const p=points[j];if(p.length===2)g.lineTo(...p);else g.bezierCurveTo(...p);
      }
      paint(fill,line,w);
    }
    function grad(x1,y1,x2,y2,colors){
      const f=g.createLinearGradient(x1,y1,x2,y2);
      colors.forEach((k,i)=>f.addColorStop(i/(colors.length-1),k));return f;
    }
    g.save();g.lineJoin='round';g.lineCap='round';
    // Casing, ribs and intake manifolds.
    const shadow=g.createRadialGradient(400,300,15,400,300,378);
    shadow.addColorStop(0,'#e441373e');shadow.addColorStop(1,'#361a3000');
    g.fillStyle=shadow;g.fillRect(0,0,800,600);
    for(const dir of [-1,1]){
      g.save();g.translate(400,300);g.scale(1,dir);
      const belly=dir===1?depth:1-depth;
      const color=dir===1?lavender:bright;
      const wall=113+hold*20;
      const lift=43+belly*19+power*(7+10*belly)*(dir===1?Math.sin(phase):beat);
      const rim=[[-307,6],[-284,145,-214,225,-91,222],[-20,222,16,222,94,222],[216,222,280,143,307,6]];
      path(rim,'#0d1116',31);path(rim,'#5b4142',19,'#181c22');path(rim,'#271e24',12);path(rim,'#ba8862',2);
      for(let i=-2;i<=2;i++){
        const a=i*61;
        path([[a*1.5,35],[a*1.6,125,a*1.4,166,a,221-Math.abs(i)*2]],'#352629',12);
        path([[a*1.5,35],[a*1.6,125,a*1.4,166,a,221-Math.abs(i)*2]],'#a37256',2);
      }
      for(const side of [-1,1]){
        g.save();g.scale(side,1);
        const hose=[[282,10],[266,100,242,wall,168,wall]];
        path(hose,'#171015',29);path(hose,'#65353b',20);path(hose,color+'56',14);path(hose,'#ffdeb878',2);
        for(let i=0;i<8;i++) {
          const q=(i/8+t*.16)%1;
          const x=282*(1-q)**3+798*(1-q)**2*q+726*(1-q)*q*q+168*q**3;
          const y=10*(1-q)**3+300*(1-q)**2*q+3*wall*(1-q)*q*q+wall*q**3;
          disc(x,y,1.6+power*2,1.6+power*2,color+'c0');
        }
        g.restore();
      }
      // Two soft reservoirs with concertina collars.
      const shape=[[-201,wall],[-135,wall-lift*1.5,-37,wall-lift,7,wall-.81*lift],
        [84,wall-lift*1.23,145,wall-lift,200,wall],[141,wall+lift*1.46,32,wall+lift,-6,wall+lift*.85],
        [-84,wall+lift*1.18,-158,wall+lift,-201,wall]];
      path(shape,'#080e12',10);
      const glaze=grad(0,wall-lift,0,wall+lift,['#462129',dir===1?'#984568':'#af493f','#57272c','#2f1924','#100e16']);
      path(shape,color,1.5,glaze);
      g.save();g.clip();
      const pool=g.createRadialGradient(-4,wall-6,4,-4,wall,183);
      pool.addColorStop(0,color);pool.addColorStop(1,color+'00');
      g.globalAlpha=.16+power*.65;
      disc(0,wall,180,lift,pool);
      g.globalAlpha=1;
      for(let j=-15;j<=15;j++){
        const x=j*12,k=7*dir*Math.sin(j*.13);
        path([[x,wall-lift*1.2],[x+k,wall-lift*.57,x+k*2,wall+lift*.46,x,wall+lift*1.2]],j%3===0?'#fbbea84e':'#eb928b30',j%3===0?1.8:.8);
      }
      path([[-173,wall-8],[-118,wall-lift*1.1,-73,wall-lift*.68,-18,wall-lift*.62]],'#ffdfc283',4);
      path([[42,wall-lift*.59],[83,wall-lift*.76,120,wall-lift*.7,158,wall-10]],'#ffdfc25c',2);
      g.restore();
      for(const side of [-1,1]){
        g.save();g.scale(side,1);
        for(let i=0;i<4;i++)disc(163+11*i,wall,8,30-i*4,'#332228',i===0?gold:copper,2);
        g.restore();
      }
      // Small horn at the neck of each bladder.
      const flare=20+32*mouth;
      for(const side of [-1,1]){
        path([[side*21,wall+4],[side*14,wall+48,side*19,195,side*flare,214]],'#160f17',15);
        path([[side*21,wall+4],[side*14,wall+48,side*19,195,side*flare,214]],copper,7);
      }
      disc(0,214,flare+8,10,'#35212b',gold,1.5);disc(0,214,flare,6,'#100f18',color+'9f');
      disc(0,wall,31,31,'#211921',copper,4);disc(0,wall,24,24,'#452331','#e9a579');
      g.save();g.translate(0,wall);g.rotate(dir*t*.57);
      for(let j=0;j<4;j++){g.rotate(pi*.5);disc(13,0,6,8-pinch*6,color,'#ffdfbb')}
      disc(0,0,5,5,gold);g.restore();g.restore();
    }
    // Taut bundle of fine living fibres.
    const span=31+power*3;
    path([[92,300],[124,272,223,300-span,400,300-span],[583,300-span,670,270,708,300],
      [661,330,590,300+span,400,300+span],[216,300+span,123,329,92,300]],'#eb795e',1.5,
      grad(0,268,0,332,['#471925','#ab3e36','#f98861','#8f342c','#2e1520']));
    for(let i=0;i<25;i++){
      const u=(i-12)/12;
      g.beginPath();
      for(let j=0;j<=60;j++){
        const f=j/60;
        const d=(energy*5*Math.sin(t*10+f*15+u)+s.rub*3*Math.sin(18*f+t*5))*Math.sin(pi*f);
        const y=300+u*span*(.74+.26*Math.sin(pi*f))+d+Math.sin(i+f*18)*1.8;
        if(j===0)g.moveTo(100,y);else g.lineTo(100+j*10,y);
      }
      paint(null,i%4===0?'#ffd29eae':i%2?'#c5483ec9':'#ffb48080',i%4===0?1.65:.7);
    }
    for(const side of [-1,1]){
      g.save();g.translate(400,300);g.scale(side,1);
      const metal=grad(0,-58,0,57,['#59372e','#f3cca0','#956347','#462526','#cc895c','#452225']);
      for(let j=0;j<4;j++)disc(264+j*12,0,12,31+j*6,metal,'#352127',2.5);
      disc(305,0,35,58,metal,'#261d23',4);
      disc(312,0,26,46,'#281d26','#ffce96',2);
      for(let j=0;j<8;j++){
        const a=tau*j/8;disc(312+18*Math.cos(a),35*Math.sin(a),2.1,2.8,'#b78972');
      }
      disc(312,0,12,20,'#ba8058',gold);disc(312,0,7,14,'#1b141c');
      g.restore();
    }
    g.restore();
  }
})();

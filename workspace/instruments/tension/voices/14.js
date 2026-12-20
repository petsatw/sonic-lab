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
  const clamp=x=>Math.max(0,Math.min(1,x));
  const position=a=>.09+.82*clamp((a+pi)/tau);
  const sat=x=>x/Math.sqrt(1+x*x);
  function create(sr,seed){
    let rng=(seed|0)||117;
    function noise(){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return rng/2147483648}
    // The waves crossing the point of contact travel to opposite clamps.
    // Both paths shorten together under strain. The skin loses upper partials
    // at each reflection, leaving a duller flexural snap.
    const N=Math.ceil(sr*.024),left=new Float64Array(N),right=new Float64Array(N),load=new Float64Array(N);
    const array=()=>new Float64Array(4),c=array();
    let w=0,pitch=0,wet=0,bow=0,rate=0,touch=0,h=0,at=.5,split=.5;
    let top=0,bot=0,stretch=0,scar=0,creep=0,grip=0,grit=0,fuzz=0,wrinkle=0;
    let foot=0,cap=0,velocity=0,drift=0,seat=0,strain=0,shoe=0,peel=0;
    let x0=0,y0=0,shear=0,cut=0;
    // Opposed hydraulic cylinders and two resonating exhaust ports.
    const px=array(),py=array(),pc=array(),ps=array(),pg=array();
    let cuff=0,lip=0,open=0,jetNoise=0;
    let inflow=0,stroke=0,counter=0,cylinder=0,valve=0,lp=0,hiss=0,beat=0,pump=0;
    function hit(v,a,r,m,s){
      const pos=position(a),scale=v*(.71+.29*v)*(1-.98*s.damp);
      if(!s.rub)split=pos;
      const front=Math.ceil(sr*(m?.00043+.00061*r:.0025-.0014*r));
      const rear=Math.ceil(sr*(m?.0021+.0025*r:.0047));
      const force=scale*(m?1.21:.89)*(.68+.32*Math.sin(pi*pos));
      // Fingertip peels away from the latex. A flat slap hits the backstop
      // and returns with the opposite sign before the first round trip.
      for(let k=0;k<front;k++){
        const p=(w+k)%N,b=(w+rear+k)%N;
        const f=force*(.5-.5*Math.cos(tau*(k+.5)/front))*(1+noise()*(m?.23:.07));
        load[p]+=f;
        load[b]-=f*(m?.6:.14);
        if(m)load[(w+rear*4+k)%N]-=.47*f;
      }
      peel=Math.min(1,peel+scale*(m?.58:1));
      if(m)cuff=Math.min(1,cuff+scale);
      scar=Math.min(1,scar+scale*(m?.4:1));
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
      const pressure=bow*(.76+.29*Math.sqrt(rate))*(1-touch);
      const base=tau*f0/sr;
      const T=sr/f0, refl=1-Math.exp(-tau*(2780-1480*touch)/sr);
      const loss=Math.exp(-(1.15+damp)/(2*f0));
      const phase=(1-refl)/refl;
      const slide=1-Math.exp(-1/(.048*sr));
      const rise=1-Math.exp(-1/(.024*sr));
      const relax=1-Math.exp(-1/(.184*sr));
      const dc=1-Math.exp(-tau*46/sr);
      const bodyK=2*Math.sin(pi*447/sr),scrub=2*Math.sin(pi*1420/sr);
      const reference=2*Math.sin(pi*f0/sr);
      // A flexible nozzle flares on each pressure crest. A nearly closed
      // valve opens in two spurts and resets as pressure falls.
      const mouth1=1.28+3.76*mouth*mouth+6.7*inflow*mouth;
      const surge=depth*depth*reserve;
      const vent=(1-depth)*(1-pinch)*mouth;
      const flute=vent*vent;
      const breathing=tau*(.83+1.7*pinch+.5*mouth)/sr;
      const puff=1-Math.exp(-1/(.021*sr));
      for(let i=0;i<4;i++){
        const freq=i===0?.5:i===1?.25:i===2?mouth1:3.18+6.42*mouth+7*inflow;
        const decay=(i<2?1.22+33*(1-reserve)**3:(135+103*i-80*reserve)/(1+22*flute));
        const d=Math.exp(-(decay+damp)/sr);
        pg[i]=1-Math.exp(-decay/sr);
        pc[i]=Math.cos(base*freq)*d;ps[i]=Math.sin(base*freq)*d;
      }

      const leak=1-Math.exp(-(damp+1.2+29*(1-reserve)**3)/sr);
      const flow=1-Math.exp(-1/(.009*sr));
      const lipK=1-Math.exp(-tau*(510+395*mouth+260*pinch)/sr),openK=1-Math.exp(-tau*1800/sr),cuffLoss=Math.exp(-36/sr),scarLoss=Math.exp(-17/sr),pumpLoss=Math.exp(-.0025*44100/sr);
      const tube=1-Math.exp(-tau*(410+1300*mouth)/sr);
      const hp=1-Math.exp(-tau*28/sr);
      for(let k=0;k<n;k++){
        const z=noise();
        // Alternating flattening and rolling of the tendon under the bow.
        wrinkle+=relax*5*(drift-wrinkle);
        strain+=rise*(bow-strain);
        shoe+=relax*(strain-shoe);
        peel*=cuffLoss;
        grit+=.22*(z-grit);fuzz+=.023*(grit-fuzz);drift+=.00037*(z-drift);
        if(bow>.001)split+=slide*(Math.max(.09,.128+.28*at+bow*(1.8*wrinkle+.023*fuzz))-split);
        const period=T/(1+.204*scar+.31*cuff+.043*stretch-.034*creep+.94*pressure*wrinkle+.127*(strain-shoe));
        const il=w+N-period*split+phase,ir=w+N-period*(1-split)+phase;
        const aL=il|0,aR=ir|0;
        const inputL=left[aL%N]+(il-aL)*(left[(aL+1)%N]-left[aL%N]);
        const inputR=right[aR%N]+(ir-aR)*(right[(aR+1)%N]-right[aR%N]);
        top+=refl*(inputL-top);bot+=refl*(inputR-bot);
        const toRight=-loss*top,toLeft=-loss*bot;
        const delta=pressure*(.122+.067*rate)*(1+.082*grit+3.7*drift+.29*fuzz)-(toRight+toLeft);
        // A moving patch of tacky skin sticks until the shear limit drops.
        const slip=delta/(.008+pressure*(.13+.108*h+.038*rate)+.013*grip*bow);
        const bond=clamp(bow*14)*(s.rub>0?1:0)*(1-touch)/(1+slip*slip*slip*slip);
        grip+=.015*(bond-grip);
        const point=load[w];load[w]=0;
        const drag=delta*(.976*bond+.012*bow)+pressure*(grit-fuzz)*(.032+.12*Math.abs(grip-bond));
        left[w]=toLeft+drag+point;right[w]=toRight+drag+point;
        if(++w===N)w=0;
        const bridge=.76*top+.24*bot;
        foot+=dc*(bridge-foot);
        const raw=bridge-foot;
        velocity+=bodyK*(raw-cap-.48*velocity);cap+=bodyK*velocity;
        shear+=scrub*(raw-cut-.57*shear);cut+=scrub*shear;
        seat+=.21*(raw-seat);
        const tack=grit-fuzz;
        const mainBody=seat+.16*velocity+.086*shear+.23*point+(.62*cuff*cuff+.22*peel*peel+pressure*(.014+.08*Math.abs(grip-bond)))*tack;
        const l=mainBody+.055*(top-bot),r=mainBody-.055*(top-bot);
        scar*=scarLoss;cuff*=cuffLoss;
        y0+=reference*(raw-x0-.31*y0);x0+=reference*y0;
        const rootEnergy=.096*(x0*x0+y0*y0);
        stretch+=rise*(clamp(rootEnergy*6)-stretch);
        creep+=relax*(stretch-creep);
        // Every upward stroke advances a four-way valve. The first stage
        // alternates every cycle and the heavier return alternates every two.
        const volume=Math.sqrt(rootEnergy);
        inflow+=(volume>inflow?flow:leak)*(volume-inflow);
        if(x0>0&&stroke<=0&&volume>.00001)counter=(counter+1)&3;
        stroke=x0;
        cylinder+=flow*(inflow-cylinder);
        beat+=breathing*clamp(inflow*16);
        if(beat>tau)beat-=tau;
        const strokePhase=Math.sin(beat),half=Math.cos(beat);
        const first=clamp((strokePhase-.74)*4),second=clamp((strokePhase-.078)*5)*clamp((.61-strokePhase)*5)*clamp(-half*3);
        pump+=puff*(first+.82*second-pump);
        const pulse=(.84*inflow+.16*cylinder)*(1-touch)*(1+surge*(2.4*pump-.67));
        const a=(counter&1?1:-1)*pulse,b=(counter&2?1:-1)*pulse;
        const prev=py[0]+py[1];
        const mix=(1-depth)*a+depth*b;
        // Viscoelastic lip. Stronger constriction distorts and folds the
        // reservoir plus tendon into the two outlet resonances.
        lip+=lipK*(mix-lip);
        const force=.61*lip+.52*bridge+.27*prev+.21*velocity+.18*shear;
        valve=pumpLoss*valve+(1-pumpLoss)*force;
        const drive=force-.31*valve;
        const bent=(3.4+pinch*19)*(drive+.078*pinch*sat(prev*6));
        const folded=sat(bent)+.67*pinch*pinch*Math.sin(1.38*bent);
        jetNoise+=.05*(z-jetNoise);
        const jetLevel=(.22+.072*pinch)*clamp(5.4*volume+2.8*inflow);
        open+=openK*(jetLevel*(folded+pinch*.35*Math.abs(folded))*(1+.22*pinch*jetNoise)-open);
        const jet=open;
        lp+=hp*(jet-lp);
        hiss+=tube*(jet-lp-hiss);
        for(let i=0;i<4;i++){
          const push=i===0?a:i===1?b:i===2?jet-lp+flute*(shear+2*velocity):jet-lp-hiss+flute*2*shear;
          const q=px[i],p=py[i];
          px[i]=q*pc[i]-p*ps[i]+pg[i]*push;
          py[i]=q*ps[i]+p*pc[i];
        }
        const sub=(1.15-depth)*px[0]+(.09+1.48*depth)*px[1];
        const air=(.084+.13*pinch)*(jet-lp);
        const body=.81-wet*(.215+pinch*pinch*.26+.2*surge+.31*flute);
        const throat=(1.95+1.58*mouth+3.2*flute)*px[2],breath=(1.42+pinch*1.42+2.4*flute)*px[3];
        const main=sub*(1.12-.51*pinch+.26*surge-.87*flute)+air;
        L[k]=.87*sat((body*l+wet*(main+.83*throat+1.12*breath))/.87);
        R[k]=.87*sat((body*r+wet*(main+1.08*throat+.75*breath))/.87);
      }
    }
    return {hit,process};
  }
  register({id:'14',name:'Systole',color:'#ffa48a',root,pluck:'Pluck',controls,scenes,create,draw,
    description:'A latex tendon pumps two opposed bladders through a four-way valve that divides each new vibration into deeper pulses.',
    cue:'Pluck Double pulse and let the low reply swell. Hold a bow in Choke point and slide Mouth slowly.'});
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

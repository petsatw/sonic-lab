// Veil Radio. Two free-beating detector pairs pull toward the same carrier.
(()=>{
  const tau=2*Math.PI,root=264,vec=n=>new Float64Array(n);
  const unit=x=>Math.min(1,Math.max(0,x)),soft=x=>x/Math.sqrt(1+x*x);
  // Absolute throat resonances move independently of the carrier.
  const tract=[
    [312,781,2170,3090,4020],
    [468,998,2350,3160,4140],
    [755,1340,2650,3240,4200],
    [495,1910,2520,3150,3980],
    [306,2280,2950,3610,4350]
  ];
  const levels=[1,.46,.21,.095,.064],widths=[92,119,165,225,270];
  function create(sr,seed){
    let rng=seed|1;
    function noise(){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return rng/2147483648}
    const re=vec(5),im=vec(5),cs=vec(5),sn=vec(5),tap=vec(5);
    let x=.37,z=.64,speed=.5,flow=0,wet=0,damp=0,first=true;
    let principal=0,image=.13,glide=0,trace=0,bend=0,age=0,hand=0,hum=0;
    let air=0,softAir=0,shape=0,tilt=0,drift=0,driftRate=0,flutter=0,hiss=0;
    let ping=0,high=0,swish=0,rise=0,charge=0,last=0;
    const decay=h=>Math.exp(-h/sr),burst=decay(39),swipe=decay(9.4),quick=decay(20);
    function hit(v,a,r,m,s){
      const u=unit(.5+a/tau),amp=v*(1-.91*s.damp);
      x=u;z=r;
      if(m){swish=Math.min(1.05,swish+amp);rise=1;bend=-.21+.07*r;age=0}
      else{ping=Math.min(1.11,ping+amp);high=1;bend=.14+.19*r;age=0}
      charge=Math.min(1.2,charge+amp*(m?.11:.63));
    }
    // The mouths remember carrier and breath separately. Read age can
    // change without Doppler-shifting any part of an already formed vowel.
    const span=Math.ceil(2.4*sr),freqs=new Float32Array(span),breaths=new Float32Array(span);
    const choir=vec(4),clock=[0,.63,.84],interval=vec(3),delay=vec(3),follow=vec(3);
    const attack=vec(3),vowelX=vec(6),vowelY=vec(6),vr=vec(6),vi=vec(6),vg=vec(6);
    let write=0,history=0,cut=0,dcL=0,dcR=0;
    function process(L,R,n,s){
      const dt=n/sr,k=1-Math.exp(-dt*19),u=unit(.5+s.angle/tau);
      const mobile=s.rub>.001||first&&swish+ping===0;
      if(mobile){
        const old=x;
        x+=(first?1:1-Math.exp(-dt*(7+speed*23)))*(u-x);z+=k*(s.radius-z);
        hand+=.67*(x-old);
      }
      speed+=k*(s.rate-speed);wet+=(first?1:k)*(s.wet-wet);damp+=k*(s.damp-damp);
      if(s.rub>0&&last===0){bend-=.028+.092*z;age=0}
      if(s.rub>0)age+=dt;
      last=s.rub;
      const brake=damp*(s.cloth?9:70);
      const vowel=unit(z+.094*Math.sin(trace)+.09*rise-.10*high+.31*hand);
      const idx=Math.min(3,Math.floor(vowel*4)),frac=vowel*4-idx;
      for(let j=0;j<5;j++){
        const f=tract[idx][j]+frac*(tract[idx+1][j]-tract[idx][j]);
        const r=decay(Math.PI*widths[j]+brake);
        cs[j]=r*Math.cos(tau*f/sr);sn[j]=r*Math.sin(tau*f/sr);
        tap[j]=2*(1-r)*levels[j];
      }
      const resonant=x*6;
      const pitch=root/1.5*s.pitch*(1+.25*(resonant-.76*Math.sin(tau*resonant)/tau));
      const shine=decay(4.95+brake),release=decay(2.85+brake),note=decay(10.1+brake);
      const leak=decay(13+brake),slope=decay(6.5+speed*11);
      const gap=1-decay(6.7+speed*13),swing=1-decay(87);
      driftRate+=dt*11*(noise()-driftRate);drift+=dt*3.2*(driftRate-drift);
      trace+=dt*(.93+speed*.43);hum+=dt*(.39+speed*1.1);
      flutter+=dt*tau*(4.15+1.75*speed+.23*Math.sin(trace)+1.9*drift);
      const trem=unit(age*1.7)*(.003+.031*z*z)*(.65+.35*Math.sin(hum))*Math.sin(flutter);
      const pitchEnd=pitch*(1+trem+.041*drift+.026*hand);
      if(first)glide=pitchEnd;
      const diff=(pitchEnd-glide)/n;
      const change=s.rub*(1-s.damp),vibrancy=.83+.17*Math.cos(hum)+.05*Math.sin(trace*5.2);
      const coloration=.13+.64*vowel+.11*speed;
      const swingGain=.94+.06*Math.sin(flutter);
      const dtune=.0017+.0037*Math.sin(trace*.71)+.009*hand;
      const ease=first?1:1-Math.exp(-dt*7.1);
      for(let j=0;j<4;j++)choir[j]+=ease*(s.c[j]-choir[j]);
      const spread=choir[0],lag=choir[1],mouth=choir[2],group=choir[3];
      for(let j=0;j<3;j++){
        const low=unit(spread*1.5),top=unit(3*spread-2);
        const ratio=j===0?1-.25*low-.25*top:j===1?1+.5*low+.5*top:1+top*.25;
        interval[j]=ratio*(1+.0043*Math.sin(trace*(1+.27*j)+2.1*j));
        delay[j]=Math.round(sr*(.016+.021*j+lag*lag*(j===0?.57:j===1?1.14:2.22)));
        attack[j]=1-decay((8+23*(1-lag))/(1+.53*j));
        for(let m=0;m<2;m++){
          const h=2*j+m,center=m===0?317+41*j+mouth*(240+63*j):890+148*j+mouth*1080;
          const theta=tau*center*(1+.086*Math.sin(.6*trace+2*j))/sr;
          const r=decay(Math.PI*(m===0?156:247)+brake);
          vr[h]=r*Math.cos(theta);vi[h]=r*Math.sin(theta);vg[h]=(1-r)*(m===0?2.5:1.5);
        }
      }
      const blockDC=1-decay(tau*22),clear=1-decay(68);
      first=false;
      for(let i=0;i<n;i++){
        const rnd=noise();
        flow+=(change>flow?gap:1-leak)*(change-flow);
        ping*=note;swish*=release;rise*=shine;high*=quick;charge*=burst;
        hand*=swipe;glide+=diff;bend*=slope;
        const f=glide*(1+bend);
        principal+=f/sr;if(principal>=1)principal--;
        image+=f/sr*(1+dtune);if(image>=1)image--;
        const carrier=Math.sin(tau*principal),mirror=Math.sin(tau*image);
        const signal=carrier+.24*mirror;
        const interference=1+.18*Math.sin(tau*(principal-image));
        const fold=soft((signal+.33*carrier*mirror)*(.87+1.41*coloration));
        const edge=soft(signal*(1+.84*speed)+.31*fold);
        const pulse=soft((1.28+1.12*coloration)*(edge+.34*Math.sin(tau*principal*2)))-.14*edge;
        const input=flow*vibrancy*swingGain+1.59*ping+2.28*swish*(1-rise);
        const gain=1.3*soft(input*.91);
        const breath=charge*1.45+.22*flow+.97*swish*rise;
        air+=.41*(rnd-air);softAir+=.14*(air-softAir);
        hiss+=swing*(rnd-hiss);
        const jet=(air-softAir)*(.6+.3*carrier+.16*mirror);
        const open=.54+.09*coloration+.016*mirror;
        const u=principal/open;
        const valve=u<1?Math.sin(tau*u)*(.32+.98*u):0;
        const voiced=.76*pulse+.56*valve+.17*fold;
        const source=voiced*gain*(interference+.31*hiss)+jet*(breath+.056*ping);
        let form=0;
        for(let j=0;j<5;j++){
          const a=re[j],b=im[j];
          re[j]=a*cs[j]-b*sn[j]+tap[j]*source;
          im[j]=a*sn[j]+b*cs[j];
          form+=re[j];
        }
        shape+=.29*(gain*carrier-shape);
        tilt+=.002*(source-tilt);
        const dry=.099*shape+.33*form+.037*(source-tilt)+.047*jet*breath;
        freqs[write]=f;breaths[write]=gain;
        cut+=clear*(damp-cut);
        if(cut>.9&&!s.cloth)history=0;else if(history<span)history++;
        let l=0,r=0;
        for(let j=0;j<3;j++){
          const idx=write-delay[j],pos=idx<0?idx+span:idx;
          follow[j]+=attack[j]*((history>delay[j]?breaths[pos]:0)-follow[j]);
          if(!history)follow[j]=0;
          clock[j]+=freqs[pos]*interval[j]/sr;
          if(clock[j]>=1)clock[j]--;
          const a=tau*clock[j],u=Math.sin(a);
          const carrier=soft((1.7+mouth)*u+.38*Math.sin(2*a+.31));
          const amp=follow[j]*(1-cut*(s.cloth?.81:1));
          const exc=(carrier+.084*jet+mouth*.47*(u*u-.5))*amp;
          let sing=.063*amp*u;
          for(let m=j*2;m<j*2+2;m++){
            const x=vowelX[m],y=vowelY[m];
            vowelX[m]=vr[m]*x-vi[m]*y+vg[m]*exc;
            vowelY[m]=vi[m]*x+vr[m]*y;
            sing+=vowelX[m]*(.112+.12*mouth);
          }
          l+=sing*(j===0?1:j===1?.23:.68);
          r+=sing*(j===0?.31:j===1?1:.64);
        }
        if(++write===span)write=0;
        const main=1-wet*(.15+.73*group),mix=wet*(.26+.83*group);
        const a=main*(dry+.021*gain*mirror)+mix*l,b=main*(dry-.021*gain*mirror)+mix*r;
        dcL+=blockDC*(a-dcL);dcR+=blockDC*(b-dcR);
        L[i]=soft(a-dcL);R[i]=soft(b-dcR);
      }
    }
    return {hit,process};
  }
  function draw(g,s,t,e){
    const [spread,lag,porcelain,group]=s.c,x=400+s.angle/tau*600,y=200+s.radius*200;
    const sin=Math.sin,cos=Math.cos;
    g.save();
    function ellipse(x,y,a,b,f,c,w=1){
      g.beginPath();g.ellipse(x,y,a,b,0,0,tau);g.fillStyle=f;g.fill();
      if(c){g.strokeStyle=c;g.lineWidth=w;g.stroke()}
    }
    function line(x,y,X,Y,c,w=1){g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()}
    function grad(a,b,...cs){
      const gr=g.createLinearGradient(a,0,b,0);
      cs.forEach((col,i)=>gr.addColorStop(i/(cs.length-1),col));return gr;
    }
    const space=g.createRadialGradient(400,289,10,400,291,360);
    space.addColorStop(0,'#45274e');space.addColorStop(.65,'#22203d');space.addColorStop(1,'#10151b');
    g.fillStyle=space;g.fillRect(0,0,800,600);
    const tube=grad(130,680,'#8d6373','#ebd5c0','#ad8077','#e4cba6');
    g.lineCap='round';
    // Three suspended porcelain whistles, each with a separate valve.
    for(let j=0;j<3;j++){
      const a=400+(j-1)*(144+84*spread),b=115+(j%2?-25:16)+26*lag;
      const delay=t*(2.31+s.rate*.84)-j*(.5+3.21*lag);
      const throat=8+17*porcelain+group*e*(8+7*cos(delay));
      for(let side of [-1,1]){
        line(a+side*29,12,a+side*24,b-28,'#b79bae91',1);
        line(a+side*20,b+34,a+side*37,298,'#bb84bd4f',1);
      }
      g.save();g.translate(a,b);g.rotate((j-1)*.24+.034*e*cos(delay));
      const shell=grad(-45,45,'#7a6888','#f0d8df','#fffaec','#cdbac7','#5e536f');
      g.beginPath();g.moveTo(-13,-47);g.bezierCurveTo(-17,-28,-32,-28,-43,7);
      g.bezierCurveTo(-45,47,45,47,43,7);g.bezierCurveTo(32,-28,17,-28,13,-47);
      g.closePath();g.fillStyle=shell;g.fill();
      for(let k=0;k<4;k++)ellipse(0,-50+k*6,17,4,k%2?'#ba879c':'#e8cfbd','#8e7186');
      ellipse(0,14,44,32,shell,'#ede2ce',2);
      ellipse(0,15,35,throat*.73,'#251932','#ad778e',2);
      ellipse(0,14,27,throat*.6,'#0f1122','#80598c');
      ellipse(0,15,19,throat*.37,'#e697dc93');
      for(let k=0;k<3;k++){
        const z=(k/3+t*.34)%1;
        g.globalAlpha=unit((1-z)*e*(.35+group));
        ellipse(0,19+z*31,46+z*22,33+z*22,'#0000','#ffc1f1',1.6);
      }
      g.restore();
    }
    // Capacitive frame and curved aerials facing one another.
    for(const side of [-1,1]){
      g.save();g.translate(400,302);g.scale(side,1);
      for(const w of [13,8,3]){
        g.beginPath();g.moveTo(271,152);g.bezierCurveTo(271,92,346,102,346,-12);
        g.bezierCurveTo(346,-100,249,-131,235,-70);g.strokeStyle=w===13?'#272035':w===8?'#a56e7e':'#f6e1bd';g.lineWidth=w;g.stroke();
      }
      ellipse(235,-70,10,10,'#edb0b5','#fff3d2');
      for(let k=0;k<8;k++)ellipse(271,125+k*5,13,4,k%2?'#85576e':'#f4c898','#a36d68');
      g.restore();
    }
    for(let j=0;j<13;j++){
      const u=j/12,phase=t*(.62+s.rate*2)+u*3.72;
      g.beginPath();
      for(let k=0;k<=100;k++){
        const a=92+616*k/100,dx=(x-a)/120;
        const center=300+(y-300)*Math.exp(-dx*dx);
        const b=center+Math.sin(Math.PI*k/100)*((u-.5)*128+(7+29*e)*sin(phase+k*.122)+e*16*sin(k*.25+phase));
        if(k)g.lineTo(a,b);else g.moveTo(a,b);
      }
      g.strokeStyle=j===6?'#fff2d7':j%3?'#dc8dd959':'#b699ffaa';g.lineWidth=j===6?2:1;g.stroke();
    }
    const halo=g.createRadialGradient(x,y,1,x,y,53+42*e);
    halo.addColorStop(0,'#fff2d8');halo.addColorStop(.14,'#fe95d483');halo.addColorStop(1,'#da5bd600');
    ellipse(x,y,100,100,halo);
    for(let j=0;j<7;j++)line(100+j*100,406,100+j*100,418,'#f0cfa5bb',1.5);
    line(100,412,700,412,'#eeca9566');
    line(92,476,708,476,'#080d19',43);
    line(92,476,708,476,tube,36);line(92,476,708,476,'#282038',30);
    for(let j=0;j<47;j++){
      const u=111+578*j/46;
      const h=3+11*e*Math.exp(-(((x-u)/103)**2));
      line(u,476-h,u,476+h,Math.abs(x-u)<14?'#fff6c7':'#edb2cf',2);
    }
    for(let j=0;j<3;j++){
      const u=292+j*108;
      line(u,496,u,541,tube,6);
      ellipse(u,531,23,23,'#282039','#aa7a93',2);
      ellipse(u,531,17,17,'#513956','#775178');
      const a=[s.radius,spread,group][j]*4.5-3.8;
      line(u+8*cos(a),531+8*sin(a),u+16*cos(a),531+16*sin(a),'#efcc97',3);
    }
    g.restore();
  }
  register({id:'36',name:'Veil Radio',root,color:'#efb9f8',create,draw,
    description:'Two antenna pairs sing through a row of porcelain mouths, each remembering the hand at a different distance.',
    cue:'Hold Sing, drift horizontally between pitches, then pull down to brighten the vowel and widen vibrato.',
    actions:['Flick','Sigh','Sing','Ground','Veil'],axes:['Breath','Tremor','Reach','Vowel'],
    controls:[{name:'Interval',value:.667,hint:'Stretch the answering voices into a high and a low register.'},{name:'Lag',value:.46,hint:'Make the distant mouths pursue the hand more slowly.'},{name:'Porcelain',value:.58,hint:'Open the ceramic throats into bright, round vowels.'},{name:'Assembly',value:.53,hint:'Let the answering voices close ranks and take over the melody.'}],
    scenes:[{name:'One breath',c:[.04,.04,.32,.38]},{name:'Lost signal',c:[.97,.91,.12,.91]},{name:'Luminous canon',c:[.68,.74,.97,.78]}],
    path:[[0,.34,.12,.55,.22],[.22,.33,.58,.91,.36],[.35,.49,.49,.72,.24],[.43,.68,.66,.78,.33],[.6,.68,.92,.83,.49],[.79,.5,.48,.54,.73],[.86,.335,.64,.71,.47],[1,.17,.16,.32,.26]]});
})();

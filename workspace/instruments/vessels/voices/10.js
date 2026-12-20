// Palinode. Eight tensioned leaves under a dark bowl remember a chord.
// Each new point of contact becomes the origin for a second tuning map.
(() => {
  'use strict';
  const pi = Math.PI, tau = 2*pi, root = 233.082, step = pi/4;
  const angle = k => step*k-.5;
  const sector = a => (Math.round((a+.5)/step)+8)%8;
  const just = [1,9/8,5/4,4/3,3/2,5/3,7/4,15/8];
  const ternary = [0,2,3,5,7,8,10,12].map(k=>3**(k/13));
  const nodes = [2,3,4,5,6,7,8,9,1];
  const ratios = [1,2.693,4.922,7.57,10.8,14.315,18.445,22.97,1.451];
  const brightness = [1,.59,.38,.32,.26,.20,.17,.12,.67];
  const beating = [.73,1.37,1.81,3.61,5.02,6.91,11.1,16.6,1.85];
  const losses = [.29,.46,.83,1.18,2.28,3.45,5.91,7.38,.78];
  const array = n=>new Float64Array(n);
  const shell = 2*nodes.length, total = shell+8*3;
  const interp = (a,b,t)=>a+(b-a)*t;
  const shape = (k,a)=>Math.cos(nodes[k>>1]*a+.81*(k>>1)-(k%2)*pi/2);
  function create(sr,seed) {
    let rng = seed|1;
    function noise(){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return rng/2147483648}
    const x=array(total),y=array(total),cs=array(total),sn=array(total),pan=array(total);
    const motion=array(total),limit=array(total),gain=array(total),target=array(total);
    const contact=array(shell),decay=array(shell),pluck=array(8),tune=array(8);
    // Force pulses rather than resetting phases on repeated attacks.
    const size=Math.ceil(.003*sr)+1,force=array(size*(total+1));
    let reserve=1,read=0,axis=0,last=-1,pitch=0,wet=0,rub=0,friction=0,dust=0,flow=0;
    const c=array(4);
    for(let i=0;i<shell;i++)pan[i]=Math.sin(i*2.71+.4)*.22;
    for(let i=shell;i<total;i++)pan[i]=Math.cos(angle(Math.floor((i-shell)/3)))*.61;
    function hit(v,a,r,m,s){
      if(v<=0)return;
      const struck=sector(a);
      if(s.wet>0)axis=struck;
      const span=Math.max(3,Math.round(sr*[.0025,.00105,.00046,.00018][m]*(1-.2*v)));
      const level=v*(.73+.27*v), hard=.08+.3*m;
      for(let i=0;i<shell;i++){
        const k=i>>1;
        const at=k===8?1.13-.98*r:.32+.68*Math.abs(Math.cos((1-r)*(1.54+.74*k)));
        contact[i]=level*.261*brightness[k]*shape(i,a)*at*(k===8?1:.64+.36*r);
      }
      for(let j=0;j<span;j++){
        const offset=((read+j)%size)*(total+1);
        const h=(1-Math.cos(tau*(j+.5)/span))/span;
        for(let i=0;i<shell;i++)force[offset+i]+=contact[i]*h;
        const f=level*s.wet*h*(.133+.075*r);
        for(let k=0;k<3;k++){
          const amp=f*(k===0?1:k===1?.23+hard*.46:.12+hard*.35);
          force[offset+shell+struck*3+k]+=amp;
          force[offset+shell+((struck+4)%8)*3+k]+=amp*.37*s.c[1];
        }
        force[offset+total]+=noise()*h*Math.sqrt(span)*level*(.011+.026*hard);
      }
    }
    function process(L,R,n,s){
      const smooth=1-Math.exp(-n/(.027*sr));
      const first=pitch===0;
      pitch=first?s.pitch:interp(pitch,s.pitch,smooth);
      for(let i=0;i<4;i++)c[i]=first?s.c[i]:interp(c[i],s.c[i],smooth);
      const stretch=c[0],hinge=c[1],memory=c[2],filigree=c[3];
      const k1=sector(s.angle),side=Math.min(1,Math.abs(s.radius-1)*2.85);
      const bow=s.rub*(.19+.81*Math.sqrt(s.rate)),touch=s.damp;
      const mute=touch*(s.cloth?4.6:49);
      if(s.rub>.03&&s.wet>0){
        if(k1!==last){
          // A moving stick deflects each newly crossed leaf and releases it.
          // The upper edge catches a brighter tine. Cap accumulation on reversals.
          if(last!==-1){
            const pick=bow*(.14+.86*s.rate)*s.wet*filigree;
            const direction=(k1-last+8)%8<=4?1:-1;
            for(let k=0;k<3;k++){
              const i=shell+k1*3+k;
              const weight=k===0?.164:k===1?.12-.045*side:.047+.041*filigree;
              const impulse=direction*pick*weight/Math.sqrt(1+65*(x[i]*x[i]+y[i]*y[i]));
              y[i]+=impulse;
            }
          }
          axis=k1;last=k1;
          pluck[k1]=Math.max(pluck[k1],bow*(.14+.86*s.rate)*s.wet);
        }
      }else last=-1;
      if(first)wet=s.wet;
      for(let i=0;i<shell;i++){
        const k=i>>1, hz=(root*ratios[k]+(i%2-.5)*beating[k])*pitch;
        const b=tau*hz/sr;
        decay[i]=Math.exp(-(losses[k]+mute*(1+(s.cloth?.74:.12)*k))/sr);
        cs[i]=Math.cos(b);sn[i]=Math.sin(b);
        const coupling=shape(i,s.angle);
        const profile=k===0?1-.78*side:k===1?.16+.84*side:k===8?.62*side:.07+.19*side;
        motion[i]=coupling;
        target[i]=profile*(.25+.75*Math.abs(coupling));
        limit[i]=.245*profile*brightness[k]*(.3+.7*Math.abs(coupling));
        gain[i]=Math.min(1,Math.max(0,(.47-hz/sr)*18));
      }
      // Axis permutes interval classes into an ascending stack of thirds.
      let stored=0;
      for(let j=0;j<8;j++){
        const rung=(j-axis+8)%8;
        const base=just[j]*(ternary[j]/just[j])**stretch;
        const retuned=just[axis]*just[(2*rung)%8]*(rung>=4?.5:1);
        const dest=base*(retuned/base)**hinge;
        tune[j]=first?dest:interp(tune[j],dest,1-Math.exp(-n/(sr*(.036+.18*hinge))));
        for(let k=0;k<3;k++){
          const i=shell+3*j+k;
          stored+=x[i]*x[i]+y[i]*y[i];
          const hz=.5*root*pitch*tune[j]*(k===0?1:k===1?2.008+.69*filigree:3.016+3.23*filigree);
          const loss=(.038+5.1*(1-memory)**3)*(1+.48*k)+mute*(s.cloth?.35+.29*k:1);
          const d=Math.exp(-loss/sr);
          cs[i]=Math.cos(tau*hz/sr)*d;sn[i]=Math.sin(tau*hz/sr)*d;
          gain[i]=k===0?1-.33*filigree:k===1?.27+.65*filigree:.13+filigree;
          target[i]=j===k1&&s.wet>0?(.138+.025*side)/(1+.83*k):0;
        }
      }
      // Negative loss under the moving contact, bounded by local vibration.
      const ceiling=1/Math.sqrt(1+4.2*Math.max(0,stored-.085));
      const slew=1-Math.exp(-1/(.011*sr)),release=Math.exp(-1/(.014*sr));
      for(let j=0;j<n;j++){
        reserve+=slew*(ceiling-reserve);wet+=slew*(s.wet-wet);rub+=slew*(bow-rub);
        const offset=read*(total+1);
        const raw=noise(),grain=raw-dust;
        dust+=.33*grain;
        friction+=.41*(grain-friction);
        const scrape=friction*rub*(.004+.009*side);
        let left=scrape+force[offset+total],right=left,tip=0;
        force[offset+total]=0;
        for(let i=0;i<shell;i++){
          const u=x[i],v=y[i];
          const drive=(28+17*s.rate)*rub*target[i];
          const envelope=limit[i]*rub;
          const neg=drive*(1-(u*u+v*v)/(.000001+envelope*envelope));
          const d=decay[i]+Math.max(-60,neg)/sr;
          const w=(u*cs[i]-v*sn[i])*d+force[offset+i]+motion[i]*scrape*.025;
          y[i]=(u*sn[i]+v*cs[i])*d;x[i]=w;force[offset+i]=0;
          const a=w*gain[i];left+=a*(1-pan[i]);right+=a*(1+pan[i]);tip+=a*motion[i];
        }
        flow+=.019*(Math.min(.6,Math.abs(tip))-flow);
        const direct=.96-wet*.49;
        left*=direct;right*=direct;
        for(let i=shell;i<total;i++){
          const leaf=((i-shell)/3)|0,u=x[i],v=y[i];
          const energy=target[i]*rub;
          const regen=energy>0?Math.max(-35,212*energy*(1-(u*u+v*v)/(.000001+energy*energy))):0;
          const d=1+regen/sr;
          const w=(u*cs[i]-v*sn[i])*d+force[offset+i]+
            (pluck[leaf]*(.00007+.00064*flow)+energy*.00073)*friction;
          y[i]=(u*sn[i]+v*cs[i])*d;x[i]=w;force[offset+i]=0;
          const a=w*gain[i]*wet*.85*reserve;left+=a*(1-pan[i]);right+=a*(1+pan[i]);
          if((i-shell)%3===2)pluck[leaf]*=release;
        }
        if(++read===size)read=0;
        L[j]=.84*Math.tanh(left/.84);R[j]=.84*Math.tanh(right/.84);
      }
    }
    return {hit,process};
  }
  function draw(g,s,t,energy){
    const [stretch,hinge,memory,cut]=s.c;
    g.save();g.translate(400,300);
    function ring(r,col,width=1,a=0,b=tau){
      g.beginPath();g.arc(0,0,r,a,b);g.lineWidth=width;g.strokeStyle=col;g.stroke();
    }
    function disc(x,y,r,col){
      g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=col;g.fill();
    }
    function line(x,y,u,v,col,width){
      g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=col;g.lineWidth=width;g.stroke();
    }
    function shade(x,y,r,...stops){
      const grad=g.createRadialGradient(x,y,0,x,y,r);
      stops.forEach((col,i)=>grad.addColorStop(i/(stops.length-1),col));return grad;
    }
    disc(0,0,286,shade(0,0,286,'#161027','#120e19','#0e0918','#26182c','#100e18'));
    ring(281,'#8a6b67',1.5);ring(277,'#4a3841',1);ring(270,'#604453',.8);
    for(let i=0;i<96;i++){
      const a=i*tau/96-.5;
      ring(i%12?273:275,'#b99973',i%12?.8:2,a,a+.011);
    }
    for(let j=0;j<8;j++){
      g.save();g.rotate(angle(j));
      const strong=s.rub&&sector(s.angle)===j?1:0;
      const pulse=s.wet*(strong*.48+energy*(.21+.22*Math.cos(t*3-j*2)));
      const reach=226+33*(j/8)+9*(ternary[j]-just[j])*stretch;
      const leaf=g.createLinearGradient(0,-60,0,60);
      leaf.addColorStop(0,'#191226');leaf.addColorStop(.48,'#775576');leaf.addColorStop(.53,'#452f52');leaf.addColorStop(1,'#1d1524');
      g.beginPath();g.moveTo(172,-63);g.lineTo(220,-59);g.quadraticCurveTo(267,-38,268,0);
      g.quadraticCurveTo(267,38,220,59);g.lineTo(172,63);g.closePath();
      g.fillStyle=leaf;g.fill();g.lineWidth=1.3;g.strokeStyle='#bd9778';g.stroke();
      for(let k=-1;k<=1;k++){
        const offset=k*(16+cut*12);
        const end=reach-6*Math.abs(k)+pulse*4*Math.cos(31*t+j+k);
        const bend=offset+hinge*14*Math.cos(j*step+k)+pulse*5*Math.cos(23*t+j+k);
        g.beginPath();g.moveTo(180,offset);
        g.quadraticCurveTo(215,bend*1.34,end,bend);
        g.lineWidth=6.6;g.strokeStyle='#201827';g.stroke();
        g.lineWidth=4.2;g.strokeStyle=k===0?'#e6b480':'#bb8a78';g.stroke();
        g.lineWidth=1.4;g.strokeStyle='#fce2bc';g.stroke();
        disc(end,bend,4.4,'#402034');disc(end,bend,2.4,'#fff1bc');
      }
      const lamp=shade(254,0,18,'#ffdfed','#cd79d681','#ef9db800');
      g.globalAlpha=.16+.72*pulse;disc(254,0,18,lamp);g.globalAlpha=1;
      ring(265,'#fece9b',1.5,-.1-memory*.1,.1+memory*.1);
      g.restore();
    }
    disc(0,0,181,shade(0,0,181,'#201b2f','#473451','#463041','#181525','#0f0a10'));
    ring(178,'#ab765c',7);ring(176,'#ffe8ae',2.5);ring(173,'#503337',2);
    const bowl=shade(14,17,200,'#140e21','#201930','#313057','#765577','#b8888a','#332038');
    disc(0,0,171,bowl);
    for(let k=0;k<22;k++)ring(46+5.63*k,k%2?'#e4b89d2a':'#1a12283d',.9);
    for(let j=0;j<8;j++){
      g.save();g.rotate(angle(j));
      ring(163,'#edc49b',1.6,-.325,.325);
      disc(160,0,4,'#f6d59e');disc(160,0,2.4,'#6e3658');
      for(let i=-1;i<=1;i+=2){
        g.beginPath();g.moveTo(38,0);g.bezierCurveTo(67,i*29,117,i*(14+22*hinge),151,0);
        g.strokeStyle='#ffd79a90';g.lineWidth=1.1;g.stroke();
      }
      line(108,0,135,0,'#fddbab99',1);
      disc(100,0,1.8,'#ffd79a');disc(89,0,1,'#ffd79a');
      g.restore();
    }
    ring(37,'#c5a17e',1.4);ring(33,'#bb7c81',1);
    disc(0,0,28,shade(-7,-8,37,'#efd2ce','#824870','#311529','#180f20'));
    const glow=shade(0,0,162,'#f8c6e066','#c8a5e125','#704ae000');
    g.globalAlpha=energy*(.58+.27*Math.cos(t*5));disc(0,0,162,glow);
    g.restore();
  }
  register({
    id:'10',name:'Palinode',color:'#efb9df',root,create,draw,
    description:'Eight tuned leaves beneath a bronze bowl store a chord and bend it around each new point of contact.',
    cue:'Try A, G, D, then K. Raise Hinge and repeat to pull the old notes into a new chord.',
    controls:[
      {name:'Span',value:.29,hint:'Stretch a just scale toward thirteen divisions of a twelfth.'},
      {name:'Hinge',value:.26,hint:'Let the latest touch retune every ringing leaf around it.'},
      {name:'Memory',value:.72,hint:'Release the leaves quickly or hold their chord for seconds.'},
      {name:'Cut',value:.62,hint:'Catch each leaf as you circle and open its bright upper modes.'}
    ],
    scenes:[
      {name:'Plucked brass',c:[0,0,.15,.28]},
      {name:'Remembered thirds',c:[.09,.96,.92,.23]},
      {name:'Alien chimes',c:[1,.14,.83,1]}
    ]
  });
})();

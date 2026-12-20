// Corona. The strand ionizes six gaps. Each discharge excites its own radiator.
(() => {
  'use strict';
  const root=176,tau=2*Math.PI, count=17, cells=6, total=count+cells;
  const color='#a3ceff', ratios=[.5,.75,1.25,1.75,2.5,4.5], spread=[0,.07,.37,.71,.97,1.13];
  const defaults=[.43,.54,.34,.58];
  const sat=x=>x/Math.sqrt(1+x*x);
  const placement=a=>.035+.93*(a/tau+.5);
  const plate=(i,field)=>ratios[i]*2**((field-.36)*spread[i]);
  const controls=[
    {name:'Voltage',value:defaults[0],hint:'Drive the arc past the smooth region into a hard electrical buzz.'},
    {name:'Gap',value:defaults[1],hint:'Separate the electrodes to turn dense corona into isolated sparks.'},
    {name:'Field',value:defaults[2],hint:'Spread the six charged plates away from their lower ratios.'},
    {name:'Afterglow',value:defaults[3],hint:'Trap heat in the plates to let their chord outlive the arc.'}
  ];
  const scenes=[
    {name:'Saint Elmo',c:[.14,.2,.36,.89]},
    {name:'Breakdown',c:[.97,.08,.96,.2]},
    {name:'Dry lightning',c:[.63,.96,.09,.81]}
  ];
  function create(sr,seed){
    const array=()=>new Float64Array(total);
    const x=array(),y=array(),sn=array(),cs=array(),pan=array(),target=array(),grip=array(),scrape=array(),charge=array(),limit=array();
    const controls=defaults.slice();
    const contact=new Float64Array(Math.ceil(.016*sr)*count);
    const scale=48000/sr, slew=1-Math.exp(-75/sr), LP=1-Math.exp(-5300/sr);
    const clickLoss=Math.exp(-215/sr),snapLoss=Math.exp(-91/sr), ashLoss=Math.exp(-5/sr);
    let head=0,prng=((seed|0)^471823)||1,noise=0,knock=0,dust=0,pressure=0,wet=0,mute=0,depth=0,speed=.5,pitch=0;
    let shock=0,surge=0,halo=0,shake=0,heat=0,capacitor=0,bleed=0,prev=0,flare=0;
    // A moving footpoint and a local charge store belong to the strand itself.
    // Keep this channel independent of plate voltage and of chamber randomness.
    let foot=0,walk=0,flick=0,excess=0,quench=0,breakage=0,offset=0;
    let spark=0,tail=0,skin=0,restore=0,gainSag=0,threshold=.54;
    const fast=1-Math.exp(-190/sr),slow=1-Math.exp(-12/sr),
      relax=Math.exp(-24/sr),elastic=Math.exp(-8/sr),crackLoss=Math.exp(-530/sr);
    for(let k=0;k<total;k++)pan[k]=k<count?.24*Math.sin(2.1*k):.82*Math.cos((k-count)*2.48);
    function hit(v,a,r,m,s){
      const site=placement(a),width=Math.max(3,Math.floor(sr*(m?.00013:.00083)*(.93+.48*r)));
      let energy=0;
      for(let k=0;k<count;k++)energy+=x[k]*x[k]+y[k]*y[k];
      const push=v*(.68+.32*v)*(1-.93*s.damp)/Math.sqrt(1+12*energy);
      const bounce=Math.floor(sr*(.004+.006*r))*count;
      for(let k=0;k<count;k++){
        const n=k+1,angle=n*Math.PI*site;
        const shape=k===0?.52+.48*Math.sin(angle):Math.sin(angle);
        // Slap flattens the whole strand, then releases it from the stop.
        const coeff=m?.235*(shape+.31*Math.sin(angle+.124*n))/(n**(.73+.12*r)):
          .313*shape/(n**(1.02+.3*r));
        const impulse=push*coeff;
        for(let j=0;j<width;j++){
          const off=(head+j*count+k)%contact.length;
          const u=impulse*(1-Math.cos(tau*(j+.5)/width))/width;
          contact[off]+=u;
          if(m)contact[(off+bounce)%contact.length]-=u*.42;
        }
      }
      // A pinched channel straightens under tension. A broad slap first
      // shorts the channel, and leaves a mobile, hot footprint on release.
      excess=Math.min(1.2,excess+push*(.42+.58*r));
      quench=Math.max(quench,m?push:0);
      breakage+=push*(m?.51:.14);
      offset=site-.5;
      knock+=push*(m?.23:.078);dust+=push*(m?.083:.016);
      shock+=push*(m?.26:.1);surge=Math.max(surge,m?push:0);
    }
    function process(L,R,n,s){
      const smoothing=pitch?1-Math.exp(-n/(.019*sr)):1;
      if(!pitch)wet=s.wet;
      for(let i=0;i<4;i++)controls[i]+=smoothing*(s.c[i]-controls[i]);
      pitch+=smoothing*(s.pitch-pitch);depth+=smoothing*(s.radius-depth);
      speed+=smoothing*(s.rate-speed);mute+=smoothing*(s.damp-mute);
      const voltage=controls[0],gap=controls[1],field=controls[2],after=controls[3];
      // At low voltage, stable ion flow keeps the plates singing.
      // Near the opposite end of Gap they only wake on a flash.
      const glow=(1-voltage)**3*after;
      const forks=gap**4;
      const touch=mute*(s.cloth?4:63);
      const bow=s.rub*(.48+.64*speed)*(1-mute);
      const site=Math.max(.01,Math.min(.99,placement(s.angle)+bow*(.012+.037*speed)*Math.tanh(foot)));
      const strained=1+.065*excess-.16*quench+.016*bow*Math.tanh(walk)+.0027*heat;
      const chargeStep=(7+26*speed)/sr;
      const sparkle=(.032+.23*depth*speed)*(1+.45*Math.abs(site-.5));
      const drive=1.1+voltage*voltage*24,stiffness=.000035+heat*.00046;
      const slope=1.56-.64*depth+.24*Math.tanh(flick);
      const leakage=Math.exp(-(2+touch+forks*1.2)/sr),arcLoss=Math.exp(-(6200+5000*gap)/sr);
      for(let k=0;k<total;k++){
        const nMode=k+1,i=k-count;
        let f,decay;
        if(i<0){
          const projection=Math.sin(nMode*Math.PI*site),shape=.22+.78*Math.abs(projection);
          const gain=(k===0?.66+.34*shape:shape)/nMode**slope;
          f=root*pitch*strained*nMode*Math.sqrt(1+stiffness*(nMode*nMode-1));
          decay=.69+6.5*surge+.036*k+.011*k*k+touch*(1+(s.cloth?.64:.08)*k);
          target[k]=.252*gain;
          grip[k]=scale*(.0019+.0015*speed)*(.38+.62*shape)/(1+.065*k);
          scrape[k]=.00026*gain*(projection>=0?1:-1)*scale;
        }else{
          f=root*pitch*plate(i,field);
          decay=.34+10*(1-after)**2+.16*i+touch*(s.cloth?.7:1);
          limit[i]=(.42+gap*gap*16.9)*(1+.17*i)*(1+forks*.55);
        }
        const angle=tau*f/sr,loss=Math.exp(-decay/sr);
        cs[k]=Math.cos(angle)*loss;sn[k]=Math.sin(angle)*loss;
      }
      for(let f=0;f<n;f++){
        prng^=prng<<13;prng^=prng>>>17;prng^=prng<<5;
        const white=prng/2147483648,grain=white-noise;
        noise+=LP*grain;
        // Random migration of the ionization front slightly moves the
        // contact position and changes the friction bandwidth.
        flick+=fast*(white*35-flick);
        foot+=slow*(flick*3.7-foot);walk+=slow*(foot-walk);
        excess*=elastic;quench*=relax;
        pressure+=slew*(bow-pressure);
        wet+=slew*(s.wet-wet);
        let body=knock*noise+dust*grain+pressure*(.0012+.0018*depth)*grain,side=0;
        knock*=clickLoss;dust*=snapLoss;
        for(let k=0;k<count;k++){
          const p=x[k],b=y[k],a=target[k]*pressure;
          const e=p*p+b*b;
          const stick=grip[k]*pressure*(a*a-e)/(a*a+e+.0000001);
          const q=b*(1+stick)+scrape[k]*pressure*noise+contact[head+k];
          contact[head+k]=0;
          const u=p*cs[k]+q*sn[k];
          y[k]=q*cs[k]-p*sn[k];x[k]=u;
          body+=u;side+=u*pan[k];
        }
        head+=count;if(head===contact.length)head=0;
        // Current rebuilds between tiny breakdowns. Each pulse acts
        // both on the sound and, weakly, on the next vibration cycle.
        const amp=Math.min(1,Math.abs(body)*4.8);
        skin+=chargeStep*(pressure*(.51+amp+.06*flick)+1.8*amp*heat+5*amp*excess);
        if(skin>threshold){
          skin=0;
          threshold=.72+.52*white;
          const jump=sparkle*(pressure+.68*amp)*(.76+.52*Math.tanh(flick));
          breakage+=jump;
          gainSag=Math.min(.35,gainSag+jump);
          // A short circuit branches at a partial selected by the footpoint.
          const branch=3+Math.floor(12*(pressure>.01?site:offset+.5));
          y[branch]+=.078*jump*white;
          y[branch+1]-=.038*jump*white;
        }
        gainSag*=relax;
        spark+=.31*(breakage*white-spark);
        tail+=.068*(spark-tail);
        breakage*=crackLoss;
        const fizz=(spark-tail)*(.58+.42*depth);
        const edge=sat((6+depth*7)*body+.43*heat)-sat(.43*heat);
        restore+=.0028*scale*(edge-restore);
        const discharge=sat((9+13*depth)*body);
        const emission=.032*(edge-restore)*(.61*amp+.54*pressure)
          +gainSag*(.31*discharge-body)+fizz;
        body+=emission;side+=fizz*.88*(pressure>.01?site-.5:offset);
        heat=ashLoss*heat+(1-ashLoss)*Math.min(1,2.83*Math.abs(body));
        // A conductive channel responds asymmetrically as the strand heats.
        surge*=1-5.8/sr;
        const raw=body*(1+.88*voltage*heat)+.022*capacitor;
        const mean=(raw+prev)*.5;
        const fieldCurrent=.5*(sat(drive*mean)+sat(drive*raw)); prev=raw;
        bleed+=.0017*scale*(fieldCurrent-bleed);
        const current=fieldCurrent-bleed;
        capacitor+=.22*scale*(current-capacitor);
        const crack=Math.abs(capacitor-prev*drive)/(1+drive);
        shake+=.12*scale*(white-shake);
        halo+=.014*scale*(crack-halo);
        const flash=shock*(.62+.38*Math.sin(850*shock))*grain+voltage*.22*halo*(noise-shake);
        shock*=1-103/sr;
        let bank=0,bias=0;
        for(let i=0;i<cells;i++){
          const k=i+count,p=x[k],b=y[k];
          const local=capacitor+side*(i-2.5)*1.7;
          // Residual motion alters the breakdown distance at large gaps.
          const trip=limit[i]*(1+.76*forks*sat(2.75*p));
          charge[i]=leakage*charge[i]+scale*(.0034+.0014*i)*Math.abs(local);
          let kick=0;
          if(charge[i]>=trip){
            charge[i]-=trip;
            kick=(local>=0?1:-1)*(.012+.145*gap)*(.12+heat)*(.84+.32*white)*(1+1.55*glow+.68*forks)/(1+.27*i);
            flare+=kick;shock+=Math.abs(kick)*voltage*1.28;
          }
          const q=b+(kick+(.000092+.00035*glow)*local*scale)/(1+58*(p*p+b*b));
          const u=p*cs[k]+q*sn[k];
          x[k]=u;y[k]=q*cs[k]-p*sn[k];
          bank+=u;bias+=u*pan[k];
        }
        flare*=arcLoss;
        // Returning plate motion bends the discharge into new sidebands.
        const fold=Math.sin(9*body+(4+voltage*19)*bank);
        const trim=1-.082*(1-wet)-wet*(.24*glow+.13*voltage*voltage+.09*forks);
        const out=body*(.89-(.53+.27*glow+.14*forks)*wet)
          +wet*(.062*current+(.7+.53*glow)*bank+.077*voltage*(1-.7*forks)*fold
          +(1.03+1.3*forks)*flare*grain+flash);
        const stereo=side*(.8-.35*wet)+wet*(.53+.25*glow)*bias;
        L[f]=.83*sat(trim*(out+stereo)/.83);R[f]=.83*sat(trim*(out-stereo)/.83);
      }
    }
    return {hit,process};
  }
  function draw(g,s,t,energy){
    const [voltage,gap,field,after]=s.c;
    const power=energy*s.wet,level=.4+.6*power;
    const line=(x,y,X,Y,w,c)=>{
      g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.lineWidth=w;g.strokeStyle=c;g.stroke();
    };
    const disk=(x,y,r,c)=>{g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=c;g.fill()};
    const glow=(x,y,r,c)=>{
      const a=g.createRadialGradient(x,y,0,x,y,r);
      a.addColorStop(0,c);a.addColorStop(1,'#4561b500');disk(x,y,r,a);
    };
    const ellipse=(x,y,a,b,c,w)=>{
      g.beginPath();g.ellipse(x,y,a,b,0,0,tau);g.lineWidth=w;g.strokeStyle=c;g.stroke();
    };
    const metal=(x,y,w,h,vertical)=>{
      const m=g.createLinearGradient(x,y,x+(vertical?w:0),y+(vertical?0:h));
      m.addColorStop(0,'#33445d');m.addColorStop(.18,'#b1c1cd');
      m.addColorStop(.36,'#637489');m.addColorStop(.65,'#28384e');m.addColorStop(1,'#101a32');
      g.fillStyle=m;g.fillRect(x,y,w,h);
    };
    g.save();g.lineCap='round';
    const background=g.createLinearGradient(0,88,0,512);
    background.addColorStop(0,'#253049');background.addColorStop(.17,'#0a101c');background.addColorStop(.51,'#161d34');background.addColorStop(.84,'#0b121e');background.addColorStop(1,'#27344c');
    g.beginPath();g.ellipse(400,300,352,211,0,0,tau);g.fillStyle=background;g.fill();
    for(let i=0;i<5;i++)ellipse(400,300,352-4*i,211-4*i,['#7486a0','#344559','#0c1425','#e1a679','#426582'][i],i===1?5:1.5);
    for(let i=0;i<80;i++){
      const a=i*tau/80;
      const x=400+344*Math.cos(a),y=300+203*Math.sin(a);
      if(i%5)line(x,y,x+5*Math.cos(a),y+5*Math.sin(a),1,'#94ccff77');
      else{disk(x,y,4,'#111725');disk(x,y,2.3,'#9da5b2');line(x-2,y+1,x+2,y-1,1,'#273651')}
    }
    for(let i=0;i<9;i++){
      ellipse(400,300,312-i*5,65+field*50+i*9,'#589bfa1a',1.3);
    }
    for(let i=0;i<cells;i++){
      const direction=i%2===0?1:-1;
      const x=180+88*i,z=75+75*Math.sin((i+.5)*Math.PI/cells);
      const end=32+gap*47;
      const spark=.5+.5*Math.sin((7.5+field*4)*t*plate(i,field)+i);
      g.save();g.translate(x,300);g.scale(1,direction);
      metal(-14,end+13,28,z-end-1,true);
      for(let j=0;j<7;j++){
        const y=end+23+j*(z-end-19)/7;
        line(-21,y,21,y,5,'#573628');line(-21,y-1,21,y-1,1.4,'#c58b62');
      }
      for(let j=0;j<4;j++)metal(-26+j*3,end+5*j,52-j*6,5,false);
      disk(0,end,7,'#ecbf8c');disk(0,end,4,'#deeeff');
      g.globalAlpha=.07+power*(.46+.48*spark);
      glow(0,end,38+after*50,'#839aff');
      if(spark>.54-.24*after){
        g.beginPath();g.moveTo(0,end);
        for(let j=1;j<9;j++){
          const u=j/9;
          g.lineTo(10*Math.sin(16*t+9.1*j+i)*Math.sin(Math.PI*u),end*(1-u));
        }
        g.lineTo(0,0);g.lineWidth=1+voltage*1.3;g.strokeStyle='#c4adff';g.stroke();
      }
      g.restore();
    }
    for(const dir of [1,-1]){
      g.save();g.translate(dir===1?100:700,300);g.scale(dir,1);
      metal(-58,-23,45,46,false);
      for(let j=0;j<5;j++)metal(-57+8*j,-39,7,78,true);
      ellipse(-16,0,12,29,'#bd8b6e',6);ellipse(-16,0,10,26,'#fed7a7',1);
      disk(-7,0,13,'#79482e');disk(-5,-2,10,'#dba874');disk(0,0,6,'#ecf3ff');
      g.globalAlpha=level;glow(0,0,75,'#99caff');g.restore();
    }
    const point=400+300*s.angle/Math.PI;
    for(let k=3;k>=0;k--){
      g.beginPath();g.moveTo(100,300);
      for(let j=1;j<=130;j++){
        const u=j/130,x=100+600*u;
        const jag=(Math.sin(j*72.44+k+t*29)+Math.sin(j*1.37+t*18))*voltage;
        const y=300+Math.sin(Math.PI*u)*((1.3+16*power)*(jag+.8*Math.cos(11*u+4*t+k))*(.6+.28*k))
          +(s.radius-.5)*70*s.rub*Math.exp(-((x-point)**2)/9000);
        g.lineTo(x,y);
      }
      g.globalAlpha=k===0?1:.12+.19*power;
      g.lineWidth=[2.2,4,8,20][k];g.strokeStyle=['#edfaff','#8dcfff','#808bff','#6860f2'][k];g.stroke();
    }
    if(s.rub>0)glow(point,300+(s.radius-.5)*70*s.rub,40,'#e7fbff');
    g.restore();
  }
  register({
    id:'19',name:'Corona',color,root,pluck:'Pluck',controls,scenes,create,draw,
    description:'A strand of ionized gas charges six brass plates that flash and ring as the current jumps each gap.',
    cue:'Hold the bow, raise Voltage, then widen the Gap until individual sparks break through.',
  });
})();

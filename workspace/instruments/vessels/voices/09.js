(() => {
  'use strict';
  const pi=Math.PI, tau=2*pi, root=157.6;
  const limit=x=>Math.max(0,Math.min(1,x));
  const ratios=[1,2.632,4.974,7.493,10.192,14.47,18.57,23.724,1.66];
  const splits=[.58,1.21,2.9,4.04,5.6,7.91,10.5,13.6,.98];
  const weights=[1,.61,.44,.335,.261,.204,.135,.099,.42];
  const loss=[.29,.4,.58,.69,.96,1.29,1.7,2.3,.58];
  const order=[2,3,4,5,6,7,8,9,1];
  const tilt=[.6,1,1.43,1.81,2.15,2.5,2.83,3.11,3.59];
  const hardness=[.057,.157,.437,1];
  // Each row is a target resonator bank in Hz, traversed from rounded to open to forward.
  const vowels=[[308,740,2070,3430],[455,888,2490,3390],[784,1250,2670,3520],
                [560,1910,2590,3600],[315,2390,3100,3850]];
  const widths=[93,118,158,235], gains=[1,.75,.43,.24];
  const harmony=[[1,1,1],[.75,1,1.25],[.5,1,1.5],[.667,1.125,1.889]];
  function interpolate(table,u,i){
    const k=limit(u)*(table.length-1),j=Math.min(table.length-2,Math.floor(k));
    return table[j][i]+(k-j)*(table[j+1][i]-table[j][i]);
  }
  function create(sr,seed){
    let rng=seed|1;
    function noise(){
      rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;
      return rng/2147483648;
    }
    const array=n=>new Float64Array(n);
    const count=ratios.length*2;
    const x=array(count),y=array(count),co=array(count),si=array(count),contact=array(count),pan=array(count);
    const controls=array(4);
    const phase=new Float64Array([.13,.28,.77]),freq=array(3),df=array(3);
    const g=array(12),dg=array(12),a=array(12),b=array(12),q=array(12);
    const mouth=array(3);
    const impulseN=Math.ceil(.006*sr),impulses=array(impulseN*count),click=array(impulseN);
    let wp=0,first=true,pitch=1,wet=1,rub=0,damp=0,cloth=0,age=0;
    let lean=0, lift=0,impact=0,air=0,hiss=0,grain=0,vigor=0,gate=0;
    const attack=1-Math.exp(-1/(sr*.012)),follow=1-Math.exp(-1/(sr*.03));
    const energyTail=Math.exp(-1/(sr*.04));
    for(let j=0;j<count;j++) pan[j]=.26*Math.cos(2.19*j+.5);
    function hit(v,angle,r,m,s){
      const hard=hardness[m];
      const n=Math.max(3,Math.round(sr*(.00016+.00235*(1-hard)**3)/(1+.38*v)));
      const pressure=v*(.68+.32*v);
      for(let j=0;j<count;j++){
        const k=j>>1, theta=order[k]*angle+tilt[k];
        const shape=k===8?1.6*(1-r)+.08:.56+.44*r;
        const edge=.45+.55*Math.abs(Math.cos(k*(1-r)*1.1));
        const speed=pressure*weights[k]*(j%2?Math.sin(theta):Math.cos(theta))*shape*edge;
        for(let u=0;u<n;u++){
          const pulse=1-Math.cos(tau*(u+.5)/n);
          impulses[((wp+u)%impulseN)*count+j]+=speed*pulse/n;
        }
      }
      for(let u=0;u<impulseN;u++)click[(wp+u)%impulseN]+=pressure*(.06+.26*hard)*noise()*Math.exp(-5*u/impulseN);
      impact=pressure;lean=Math.sin(angle);lift=1-r;
    }
    function process(L,R,n,s){
      const smooth=first?1:1-Math.exp(-n/(sr*.023));
      for(let k=0;k<4;k++)controls[k]+=(s.c[k]-controls[k])*smooth;
      const vowel=controls[0],tongue=controls[1],spread=controls[2],lung=controls[3];
      wet+=(s.wet-wet)*smooth;pitch+=(s.pitch-pitch)*smooth;
      rub+=(s.rub-rub)*(1-Math.exp(-n/(sr*.013)));
      damp+=(s.damp-damp)*(1-Math.exp(-n/(sr*.006)));
      cloth+=(s.cloth-cloth)*smooth;
      const side=limit((1-s.radius)/.39);
      const mute=damp*(36-29*cloth);
      const velocity=rub*(.24+.76*s.rate);
      for(let j=0;j<count;j++){
        const k=j>>1;
        const angle=order[k]*s.angle+tilt[k];
        const touch=(j%2?Math.sin(angle):Math.cos(angle));
        const key=k===0?1-.65*side:k===1?.08+side*.95:k===8?.69*side:.062/(k+.23);
        contact[j]=key*touch;
        const w=tau*pitch*(root*ratios[k]+(j%2?.5:-.5)*splits[k])/sr;
        const decay=Math.exp(-(loss[k]+mute+damp*k*1.8*cloth*(k===8?.6:1))/sr);
        co[j]=decay*Math.cos(w);si[j]=decay*Math.sin(w);
      }
      const steer=rub*Math.sin(s.angle)+impact*lean*(1-rub);
      const register=1+.35*(rub*side+impact*lift);
      for(let h=0;h<3;h++){
        const lag=1-Math.exp(-n/(sr*(.025+.055*h+.17*lung)));
        const turn=vowel+tongue*(.42*steer+.17*(h-1)+.06*Math.sin(age*(3+h)+2*h));
        mouth[h]+=(limit(turn)-mouth[h])*(first?1:lag);
        const bent=1+.0043*(h-1)+.003*Math.sin((29+1.64*h)*age+h*2);
        const f=root*pitch*register*interpolate(harmony,spread,h)*bent/sr;
        if(first)freq[h]=f;
        df[h]=(f-freq[h])/n;
        for(let j=0;j<4;j++){
          const i=h*4+j;
          const f0=interpolate(vowels,mouth[h],j)*(1+.065*(h-1));
          const c=Math.tan(pi*Math.min(.38,f0/sr));
          if(first)g[i]=c;
          dg[i]=(c-g[i])/n;
          q[i]=(widths[j]*(.8+.55*lung))/f0;
        }
      }
      first=false;age+=n/sr;
      const inhale=1-Math.exp(-1/(sr*(.012+.285*lung*lung)));
      const exhale=1-Math.exp(-(1+damp*(8-7*cloth))/(sr*(.045+.45*lung)));
      const fade=Math.exp(-n/(sr*(.32+.68*lung)));
      impact*=fade;
      for(let u=0;u<n;u++){
        let local=0;
        for(let j=0;j<count;j++)local+=contact[j]*x[j];
        const rand=noise();
        // A loaded shell can catch the stick but cannot absorb unlimited bow energy.
        const slip=velocity*(1-damp)*(37*local/(.43+Math.abs(local)*2)+8*(rand-grain)+2.3*rand)/(1+55*vigor*vigor);
        grain+=.2*(rand-grain);
        const bow=slip/sr;
        let l=0,r=0,power=0;
        for(let j=0;j<count;j++){
          const index=wp*count+j;
          const impulse=impulses[index];impulses[index]=0;
          const old=x[j],z=y[j];
          const nx=co[j]*old-si[j]*z+impulse+contact[j]*bow;
          x[j]=nx;y[j]=si[j]*old+co[j]*z;
          l+=nx*(1-pan[j]);r+=nx*(1+pan[j]);power+=nx*nx;
        }
        l+=click[wp];r+=click[wp];click[wp]=0;
        if(++wp===impulseN)wp=0;
        vigor=power>vigor?vigor+attack*(power-vigor):power+(vigor-power)*energyTail;
        gate+=follow*(Math.sqrt(vigor)-gate);
        const target=gate/(.6+gate)*(1-damp*.97);
        air+=(target-air)*(target>air?inhale:exhale);
        hiss+=.77*(rand-hiss);
        let left=0,right=0;
        for(let h=0;h<3;h++){
          freq[h]+=df[h];phase[h]+=freq[h];
          if(phase[h]>=1)phase[h]-=1;
          const p=phase[h];
          // A slow opening and much faster closure supply a pulse rich in upper harmonics.
          const open=.54+.12*lung;
          const valve=p<open?Math.sin(pi*p/open):p<open+.079?-open/.079*Math.sin(pi*(p-open)/.079):0;
          const aspiration=hiss*(.019+.26*lung*lung);
          const signal=air*(valve+aspiration)+.055*(l+r);
          let sum=0;
          for(let j=0;j<4;j++){
            const i=h*4+j,c=g[i]+=dg[i],d=q[i];
            // Trapezoidal state variable bandpass with normalized peak gain.
            const v1=(a[i]+c*(signal-b[i]))/(1+c*(c+d));
            const v2=b[i]+c*v1;
            a[i]=2*v1-a[i];b[i]=2*v2-b[i];
            sum+=v1*d*gains[j];
          }
          left+=sum*(1+.61*(1-h));right+=sum*(1+.61*(h-1));
        }
        const bronze=.217*(1-.59*wet),choir=.132*wet;
        const guard=1/Math.sqrt(1+.18*vigor*vigor);
        L[u]=bronze*l*guard+choir*left;R[u]=bronze*r*guard+choir*right;
      }
    }
    return {hit,process};
  }
  function draw(g,s,t,energy){
    const [vowel,tongue,spread,lung]=s.c;
    const strength=energy*s.wet;
    g.save();g.translate(400,300);
    function circle(r,fill,stroke,w=1){
      g.beginPath();g.arc(0,0,r,0,tau);
      if(fill){g.fillStyle=fill;g.fill()}
      if(stroke){g.lineWidth=w;g.strokeStyle=stroke;g.stroke()}
    }
    function glaze(r,colors,x=0,y=0){
      const gr=g.createRadialGradient(x,y,0,0,0,r);
      for(const [stop,c] of colors)gr.addColorStop(stop,c);
      return gr;
    }
    function line(x,y,X,Y,c,w){
      g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.strokeStyle=c;g.lineWidth=w;g.stroke();
    }
    circle(269,'#181822','#502f37',1);
    circle(257,'#221a25','#795055',1);
    circle(240,'#16141f','#e39f7e',2);
    for(let i=0;i<96;i++){
      g.rotate(tau/96);line(0,-247,0,i%4?-255:-264,i%4?'#7f4c4d':'#bf8371',i%4?1:2);
    }
    // Three paired horns. Each silk fold drives a neighboring receiving cavity.
    for(let i=0;i<6;i++){
      const h=i%3,respond=i>=3;
      const movement=energy*Math.sin(t*(3+h)+h*2);
      const mouth=limit(vowel+tongue*(.42*s.rub*Math.sin(s.angle)+.17*(h-1)+.06*movement));
      g.save();g.rotate(i*tau/6);
      g.translate(0,-235);
      g.scale(1,1+lung*strength*.09*movement);
      g.beginPath();
      g.moveTo(-29,82);g.bezierCurveTo(-23,25,-96,50,-96,1);
      g.bezierCurveTo(-96,-70,96,-70,96,1);
      g.bezierCurveTo(96,50,23,25,29,82);
      g.closePath();
      const wall=g.createLinearGradient(-90,0,90,0);
      for(const [k,c] of [[0,'#472930'],[.11,'#d79a75'],[.17,'#7d4040'],[.5,'#34212c'],[.83,'#84404b'],[.92,'#efb392'],[1,'#432533']])wall.addColorStop(k,c);
      g.fillStyle=wall;g.fill();g.strokeStyle='#feb895';g.lineWidth=1.8;g.stroke();
      for(let j=0;j<9;j++){
        const y=26+j*5,w=26+28*Math.exp(-j*.38);
        g.beginPath();g.moveTo(-w,y);g.quadraticCurveTo(0,y+9,w,y);
        g.lineWidth=2.2;g.strokeStyle=j%2?'#efa283':'#62413d';g.stroke();
      }
      g.scale(1,.51);
      circle(86,'#261823','#ffe3b5',2);circle(78,'#0e1018','#a95d58',4);
      const aperture=1-Math.abs(2*mouth-1);
      const opening=(5+aperture*34+strength*(7+movement*5))*(respond?.75:1);
      for(let j=-1;j<=1;j+=2){
        g.save();g.scale(1,j);
        const fold=g.createLinearGradient(0,2,0,74);
        fold.addColorStop(0,'#ffcbac');fold.addColorStop(.28,'#da706e');fold.addColorStop(.78,'#662531');fold.addColorStop(1,'#2b161f');
        g.beginPath();g.moveTo(-74,0);
        g.bezierCurveTo(-53,92,53,92,74,0);
        g.bezierCurveTo(32,opening*1.4,-32,opening*1.4,-74,0);
        g.fillStyle=fold;g.fill();g.restore();
      }
      const shift=(mouth-.5)*68;
      line(shift,-64,shift,-43,'#ffdbb6',4);
      for(let k=-1;k<=1;k+=2){
        const pos=51+spread*22;
        line(k*pos,-9,k*pos,9,'#ffcd9c',3);
      }
      g.restore();
    }
    // Hammered lip and dark, polished bronze interior.
    circle(192,'#16141c','#d5956b',3);
    circle(183,glaze(183,[[0,'#c58665'],[.23,'#8d4c43'],[.55,'#512832'],[.79,'#2d1823'],[.92,'#713d3a'],[.96,'#fcb589'],[.98,'#fff0c4'],[1,'#7e3f36']],-30,-35));
    for(let i=0;i<36;i++)circle(43+i*3.5,null,i%3?'#ffc39918':'#ffa38c48',.7);
    g.save();
    for(let i=0;i<72;i++){
      g.rotate(tau/72);line(0,-147,0,i%3?-152:-161,'#f6bc8780',1.1);
      if(i%3===0){
        g.beginPath();g.moveTo(0,-137);g.quadraticCurveTo(19,-115,0,-83);
        g.quadraticCurveTo(-19,-115,0,-137);g.strokeStyle='#eea1806e';g.lineWidth=1;g.stroke();
      }
    }
    g.restore();
    for(let k=0;k<3;k++){
      const n=2+k;
      g.beginPath();
      for(let j=0;j<=128;j++){
        const a=tau*j/128,r=68+31*k+energy*12*Math.sin(a*n+t*(4+k))*Math.sin(3.2*t+k);
        const x=r*Math.cos(a),y=r*Math.sin(a);if(!j)g.moveTo(x,y);else g.lineTo(x,y);
      }
      g.strokeStyle='rgba(255,188,152,'+(.2+.67*energy)+')';g.lineWidth=1.5;g.stroke();
    }
    circle(42,'#3e242c','#ffda9f',2);
    circle(36,glaze(36,[[0,'#ffdfb8'],[.6,'#b6624f'],[1,'#5b2831']],-12,-11));
    g.restore();
  }
  register({
    id:'09',name:'Votive Choir',color:'#ffb3ae',root,
    description:'Three silk throats drink pressure from a bronze shell and sing it back through moving vowel cavities.',
    cue:'Hold the rim, sweep Vowel from oo to ee, then open the Interval and trace the side.',
    controls:[
      {name:'Vowel',value:.47,hint:'Draw the lips from oo through oh, ah and eh to ee.'},
      {name:'Tongue',value:.53,hint:'Let the contact angle pull three tongues apart.'},
      {name:'Interval',value:.37,hint:'Spread a unison into a moving chord or a dissonant cluster.'},
      {name:'Breath',value:.39,hint:'Slow the inhale and leave a longer, airier answer.'}
    ],
    scenes:[{name:'Closed lips',c:[.01,.07,.005,.08]},{name:'Open fifths',c:[.52,.27,.6667,.42]},{name:'Forked tongue',c:[.79,.97,.99,.98]}],
    create,draw
  });
})();

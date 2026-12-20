// Silk Moth — reeled silk on a split bridge, inside a fan of folded wings.
;(()=>{
  'use strict';
  const root=176, pi=Math.PI, tau=2*pi;
  const ratios=[.5,1,1.25,1.5,1.75,2.25,2.625,3.375];
  const controls=[
    {name:'Unfold',value:.61,hint:'Pull eight folded wings from near unison into a just chord.'},
    {name:'Shuttle',value:.36,hint:'Lengthen the path carrying the bridge impulse out to the wingtips.'},
    {name:'Flight',value:.29,hint:'Open the vanes in sequence and flex their tuning faster.'},
    {name:'Afterglow',value:.62,hint:'Reduce losses in the strings stitched into each wing.'}
  ];
  const scenes=[
    {name:'Soft cocoon',c:[.04,.06,.07,.27]},
    {name:'Eight wings',c:[1,.56,.34,.86]},
    {name:'Swallowtail',c:[.7,.98,.94,.94]}
  ];
  const at=a=>.5+.429*a/pi;
  const N=32,W=8;
  function create(sr,seed){
    let rand=seed|1;
    function noise(){rand^=rand<<13;rand^=rand>>>17;rand^=rand<<5;return rand/2147483648}
    const f=(n=N)=>new Float64Array(n),x=f(),y=f(),cs=f(),sn=f(),gain=f(),grip=f(),slip=f();
    const order=f(),pan=f(),harm=f(),loss=f(),c=f(4);
    for(let i=0;i<N;i++){
      const p=i>=24,k=p?i-23:i+1;
      order[i]=k;
      harm[i]=k*Math.sqrt(1+.000088*(k*k-1))*(p?1.0036-.00021*k:1);
      loss[i]=.43+.083*k+.019*k*k+(p?.42:0);
      pan[i]=(p?-.31:.13)+.14*Math.sin(i*3.2);
    }
    // Past contact forces can overlap on the string. The broad slap rebounds off the wood.
    const ticks=Math.ceil(.016*sr),force=f(ticks*N),thump=f(ticks);
    let time=0,swift=0,sound=0,pressure=0,pitch=0,depth=.5,pos=.5,hold=0,wet=0;
    let strike=0,bow=0,step=0,dust=0,arc=0,tick=0;
    const travel=Math.ceil(sr*1.32),line=f(travel);
    let wp=0;
    const stringLen=Math.ceil(sr/38),wires=Array.from({length:W},()=>f(stringLen));
    const delays=f(W),glide=f(W),last=f(W),taps=f(W),move=f(W),lift=f(W),balance=f(W),slope=f(W);
    let head=0,phase=0,jolt=0,stroke=0;
    const ease=1-Math.exp(-1/(sr*.018)),dc=1-Math.exp(-tau*15/sr);
    let leftDC=0,rightDC=0;
    function limit(x){return Math.abs(x)<.59?x:Math.sign(x)*(.59+.29*Math.tanh((Math.abs(x)-.59)/.29))}
    function hit(v,a,r,m,s){
      if(v<=0)return;
      const slap=m===1,contact=at(a),power=v*(.6+.4*v)*(slap?1.58:1.18)*(1-.9*s.damp);
      const length=Math.max(2,Math.round(sr*(slap?.00091+.00052*r:.00075-.00055*r)));
      const bounce=Math.floor(sr*(.004+.003*(1-v)+.003*r));
      let used=0;
      for(let i=0;i<N;i++)used+=x[i]*x[i]+y[i]*y[i];
      jolt+=power*(slap?1.31:1);
      const strength=power*.32/Math.sqrt(1+6*used);
      if(slap)strike=Math.max(strike,.4+.6*v);
      for(let i=0;i<N;i++){
        const k=order[i],pair=i>=24;
        const site=Math.sin(k*pi*contact);
        const profile=slap?site*(1+.37*Math.cos(k*pi*.083))*(k%2?.84:1.5)/k**.85:
          site/(k**(1.73-.77*r)*Math.max(.42,Math.sin(pi*contact)));
        const value=strength*profile*(pair?(slap?-.61:.29+.19*r):1);
        for(let j=0;j<length;j++){
          const w=(1-Math.cos(tau*j/length))/length;
          force[((time+j)%ticks)*N+i]+=value*w;
          if(slap)force[((time+bounce+j)%ticks)*N+i]-=.58*value*w*Math.cos(k*.48);
        }
      }
      const len=Math.floor(sr*(slap?.012:.0023));
      for(let j=0;j<len;j++){
        const u=j/len;
        thump[(time+j)%ticks]+=power*(1-u)**3*(slap?.32:.068)*noise();
      }
    }
    function process(L,R,n,s){
      const first=!pitch,e=first?1:1-Math.exp(-n/(.016*sr));
      pitch+=e*(s.pitch-pitch);depth+=e*(s.radius-depth);pos+=e*(at(s.angle)-pos);
      swift+=e*(s.rate-swift);hold+=e*(s.damp-hold);
      if(first)wet=s.wet;
      for(let i=0;i<4;i++)c[i]+=e*(s.c[i]-c[i]);
      const damping=hold*(s.cloth?5:66);
      const tilt=1.04-.51*depth-.13*swift;
      for(let i=0;i<N;i++){
        const k=order[i],pair=i>=24;
        const a=tau*root*pitch*harm[i]/sr;
        const decay=Math.exp(-(loss[i]+damping*(1+(s.cloth?.63:.047)*k)+strike*(15+k*1.2))/sr);
        cs[i]=Math.cos(a)*decay;sn[i]=Math.sin(a)*decay;
        gain[i]=Math.min(1,Math.max(0,(.47-a/tau)*20))*(.99-.21*Math.cos(.59*k));
        const loc=Math.sin(pi*k*pos);
        grip[i]=loc*(pair?.27:1)*(.14+.86*Math.abs(loc))/k**tilt;
        slip[i]=loc*(pair?.5:1)/(1+.009*k*k);
      }
      const spread=c[0],path=c[1],flight=c[2],tail=c[3];
      phase=(phase+tau*(.07+flight*flight*5.9)*n/sr)%tau;
      for(let i=0;i<W;i++){
        const pos=i/(W-1),t=phase-i*tau/W;
        const flutter=flight*Math.cos(t);
        const hz=root*pitch*(ratios[i]**spread)*(1+.0016*(i-3.5)+.024*flutter);
        const delay=sr/hz-.5;
        const tap=sr*(.004+(.008+.145*path*path)*i);
        const amp=(1-.56*flight+.53*flutter)*(.82+.28*pos);
        if(first){delays[i]=delay;taps[i]=tap;lift[i]=amp}
        glide[i]=Math.max(-.072,Math.min(.072,(delay-delays[i])/n));
        move[i]=Math.max(-.75,Math.min(.75,(tap-taps[i])/n));
        slope[i]=(amp-lift[i])/n;
        balance[i]=.72*(i%2===0?-1:1)*(.5+.5*pos);
      }
      const wallLoss=Math.exp(-(1.25+39*(1-tail)**2+hold*(s.cloth?4:44))/root);
      const target=s.rub*(1-hold)*(.42+.58*swift);
      const relax=Math.exp(-1/(.02*sr));
      for(let j=0;j<n;j++){
        wet+=ease*(s.wet-wet);pressure+=ease*(target-pressure);
        strike*=relax;
        const grain=noise();
        dust+=.21*(grain-dust);
        arc+=.0016*(dust-arc);
        // A periodic slip releases the stored deflection of the bow hairs.
        // Its return follows string transit time with a small roughness perturbation.
        tick=(tick+tau*(4.8+1.1*swift+arc)/sr)%tau;
        const h=root*pitch/sr*(1+.12*arc+.006*dust+.0028*Math.sin(tick)*pressure);
        step+=h;
        let pull=-h;
        if(step>=1){step--;pull+=1}
        bow+=.42*(pull-bow);
        const drag=pressure*(bow*.071+dust*(.0017+.0017*depth));
        const amount=pressure*(23+swift*19)/sr;
        const offset=time*N;
        sound+=.43*(thump[time]-sound);thump[time]=0;
        let l=sound,r=sound,bridge=0;
        for(let i=0;i<N;i++){
          const a=x[i],b=y[i],g=grip[i];
          const energy=pressure*.28*g;
          const load=1+amount*Math.min(3,(a*a+b*b)/(.000001+energy*energy));
          const u=(a*cs[i]+b*sn[i]+force[offset+i]+g*drag+pressure*slip[i]*dust*.000051)/load;
          force[offset+i]=0;
          y[i]=(b*cs[i]-a*sn[i])/load;x[i]=u;
          const out=u*gain[i];
          l+=out*(1-pan[i]);r+=out*(1+pan[i]);bridge+=out*(i%2?-1:1);
        }
        if(++time===ticks)time=0;
        const grainBow=dust*pressure*(.017+.032*depth+.011*Math.sin(2.39*tick));
        l+=grainBow;r+=grainBow;
        stroke+=.23*(bridge-stroke);
        const input=(bridge-stroke)*.064+bridge*.009+sound*.27+grainBow*.092+jolt*.085+pressure*bow*.058;
        jolt*=.77;
        line[wp]=input;
        let wl=0,wr=0;
        for(let i=0;i<W;i++){
          delays[i]+=glide[i];taps[i]+=move[i];lift[i]+=slope[i];
          let p=wp-taps[i];if(p<0)p+=travel;if(p>=travel)p=0;
          const q=p|0,send=line[q]+(p-q)*(line[q+1===travel?0:q+1]-line[q]);
          let z=head-delays[i];if(z<0)z+=stringLen;if(z>=stringLen)z=0;
          const k=z|0,wire=wires[i],b=wire[k]+(z-k)*(wire[k+1===stringLen?0:k+1]-wire[k]);
          const w=(last[i]+b)*.5*wallLoss+send*(1-move[i]);
          last[i]=b;wire[head]=w/Math.sqrt(1+.12*w*w);
          const out=b*lift[i]*.99;
          wl+=out*(1-balance[i]);wr+=out*(1+balance[i]);
        }
        if(++wp===travel)wp=0;if(++head===stringLen)head=0;
        const dry=.85-.22*wet;
        const left=dry*l+.67*Math.tanh(wet*wl*1.5),right=dry*r+.67*Math.tanh(wet*wr*1.5);
        leftDC+=dc*(left-leftDC);rightDC+=dc*(right-rightDC);
        L[j]=limit(left-leftDC);R[j]=limit(right-rightDC);
      }
    }
    return {hit,process};
  }
  function draw(g,s,t,energy){
    const spread=s.c[0],path=s.c[1],flight=s.c[2],tail=s.c[3],shine=energy*s.wet;
    const spin=t*tau*(.07+5.9*flight*flight);
    function stroke(color,width=1){g.strokeStyle=color;g.lineWidth=width;g.stroke()}
    function fill(color){g.fillStyle=color;g.fill()}
    function gradient(x,y,w,h,colors){
      const paint=g.createLinearGradient(x,y,w,h);
      colors.forEach((c,i)=>paint.addColorStop(i/(colors.length-1),c));return paint;
    }
    function ring(x,y,r,color,w=0){
      g.beginPath();g.arc(x,y,r,0,tau);if(w)stroke(color,w);else fill(color);
    }
    function bar(x,y,w,h,b,paint){
      g.beginPath();g.moveTo(x+b,y);g.lineTo(x+w-b,y);g.lineTo(x+w,y+b);g.lineTo(x+w,y+h-b);
      g.lineTo(x+w-b,y+h);g.lineTo(x+b,y+h);g.lineTo(x,y+h-b);g.lineTo(x,y+b);g.closePath();fill(paint);
    }
    g.save();g.translate(400,300);
    const aura=g.createRadialGradient(0,0,50,0,0,385);
    aura.addColorStop(0,'#392434');aura.addColorStop(.76,'#241f2a');aura.addColorStop(1,'#10151b00');
    g.fillStyle=aura;g.fillRect(-400,-300,800,600);
    for(let k=0;k<8;k++){
      const side=(k&1)?1:-1,vert=(k&2)?1:-1,outer=k<4;
      const ph=spin-k*pi/4,a=(1-.56*flight+.53*flight*Math.cos(ph))*shine;
      g.save();g.scale(side,vert);g.translate(outer?48:21,32);
      const length=(outer?302:223)*(1+flight*.024*Math.cos(ph));
      g.rotate(outer?.24+spread*.29:1.07+.29*spread);
      const w=(outer?55:40)*(1+path*.41+.045*flight*Math.cos(ph));
      // Two layers of veined translucent silk over dark enamel.
      g.beginPath();g.moveTo(0,0);
      g.bezierCurveTo(64,-w, length-14,-1.18*w,length,-.24*w);
      g.bezierCurveTo(length-4,.85*w,length*.4,1.32*w,0,0);g.closePath();
      fill(gradient(0,-w,0,w,outer?['#976358','#593241','#2c263a','#221a27']:['#345054','#305152','#222f3a','#191b27']));
      stroke(outer?'#ce9577':'#73b8ae',1.6);
      g.save();g.clip();
      for(let i=1;i<31;i++){
        const d=i/31;
        g.beginPath();g.moveTo(d*length,-w);
        g.quadraticCurveTo(d*length-w*.92,0,d*length+w*.2,w);
        stroke(i%4===0?'#eeb99568':'#d6b8b131',i%4===0?1.3:.7);
      }
      for(let i=-4;i<=4;i++){
        g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(.63*length,i*w*.33,length,-.24*w);
        stroke(i===0?'#f6bf9e':'#d6ae916e',i===0?2:1);
      }
      g.restore();
      // The traveling stitches follow the shuttle length. A halo shows coupling.
      const progress=(t/(.66+path*2.2)+k*.133)%1;
      const tx=length*(1.26*progress-.26*progress*progress),ty=-.24*w*progress*progress;
      g.globalAlpha=Math.min(1,.12+1.8*a);
      ring(tx,ty,3.5,'#fff4c7');ring(tx,ty,7+tail*7,'#ffe0a33a');
      g.globalAlpha=1;
      const ex=.83*length,ey=-.15*w;
      ring(ex,ey,18,'#1d1824');ring(ex,ey,18,'#e3ae84',1);
      ring(ex,ey,13,'#995848',2);ring(ex,ey,7,'#e5b682');
      ring(ex-2,ey-2,2.3,'#fff1c7');
      g.globalAlpha=Math.min(1,.1+2*a);ring(ex,ey,12+6*tail,'#f6a3726e');g.restore();
    }
    for(const sign of [-1,1]){
      g.save();g.scale(1,sign);
      for(let i=0;i<7;i++){
        const gap=10+i*2;
        g.beginPath();g.moveTo(-300,gap);g.bezierCurveTo(-194,53+path*38+i*5,194,53+path*38+i*5,300,gap);
        stroke(i%3?'#a167576e':'#e3b5839a',1);
      }
      g.restore();
    }
    const metal=gradient(0,-35,0,35,['#37272a','#bd6e51','#fff0bd','#b36d4a','#2d1a1f']);
    bar(-343,-38,686,76,25,'#1a141b');
    bar(-331,-32,662,64,20,metal);
    bar(-321,-27,642,54,15,gradient(0,-27,0,27,['#2d1b21','#61322c','#24181a','#4b2626']));
    for(let i=-13;i<=13;i++){
      const h=i%4===0?8:4;
      g.fillStyle='#d292746b';g.fillRect(i*21,-24,1,h);g.fillRect(i*21,24-h,1,h);
    }
    for(const x of [-300,300]){
      bar(x-21,-52,42,104,12,metal);bar(x-15,-43,30,86,7,'#3f282b');
      for(let i=-4;i<=4;i++)bar(x-16,i*5-2,32,4,1,i%2?'#da9470':'#ffe0a6');
      for(const y of [-38,38]){ring(x,y,6,'#efc995');ring(x,y,3,'#5c3425')}
    }
    for(let i=0;i<6;i++){
      g.beginPath();
      for(let k=0;k<=132;k++){
        const u=k/132,bend=Math.sin(pi*u);
        const y=bend*energy*(13*Math.sin(29*t)+3*Math.sin(41*t+u*tau))
          +3.3*Math.sin(u*22*tau+i*tau/6)+.9*(i-2.5);
        if(k)g.lineTo(600*u-300,y);else g.moveTo(-300,y);
      }
      stroke(['#e4b169','#cf7664','#fff1d0','#bb7a51','#ffe6bb','#fceac4'][i],1.52);
    }
    if(s.rub>.01){
      g.save();g.translate(s.angle*300/pi,0);g.rotate(-.19);
      const y=-133+Math.sin(t*(3+5*s.rate))*42;
      bar(-9,y,18,266,5,'#f8d5aa3e');bar(-7,y,4,266,2,'#ffe2bacc');
      bar(7,y-2,5,270,2,'#be7956');bar(-10,y-4,23,10,2,'#dfb082');bar(-10,y+258,23,10,2,'#dfb082');
      g.restore();
    }
    g.restore();
  }

  register({id:'11',name:'Silk Moth',root,color:'#f3baa0',pluck:'Pluck',controls,scenes,
    description:'A braided silk string sends its bridge motion down eight folding wings, each sewn with a sympathetic thread.',
    cue:'Pluck near one bridge, then open Unfold while the wings are ringing.',create,draw});
})();

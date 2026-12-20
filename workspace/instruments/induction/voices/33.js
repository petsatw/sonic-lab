// Penumbra. Light lifts a cross-braced sail of metallized film.
(()=>{
  const tau=2*Math.PI;
  const vec=n=>new Float64Array(n);
  const heights=[264,352,440,528],az=[.08,.36,.59,.94],vert=[.71,.17,.91,.34];
  function create(sr,seed){
    let rng=seed|1;
    function wind(){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return rng/2147483648}
    // Four paths cross the film. Each fold introduces dispersion and scatters
    // energy across the next two ribs when they meet at the common seam.
    const M=Math.ceil(sr*.016),rails=heights.map(()=>vec(M));
    const temp=vec(4),bright=vec(4),snap=vec(4),shock=vec(4);
    const span=vec(4),dSpan=vec(4),fold=vec(4),delay=vec(4),loss=vec(4),sig=vec(4);
    const lp=vec(4),flex=vec(4),edge=vec(4),pop=vec(4);
    let cursor=0,px=0,py=0,power=0,scan=.5,pitch=0,velocity=0,hand=0;
    let eclipse=0,glint=0,thrust=0,ripple=0,cable=0,drift=0,breath=0;
    let hiss=0,fog=0,fray=0,dryA=0,dryB=0;
    const skim=1-Math.exp(-tau*8400/sr),slow=1-Math.exp(-tau*2450/sr);
    const hush=1-Math.exp(-tau*395/sr),decay=Math.exp(-24/sr),flash=Math.exp(-326/sr);
    // A rotating diffraction grating returns two frequency-displaced images
    // of the moving foil, one to each wing, through a widening slot.
    const coat=vec(4),diffusers=[vec(7),vec(7)];
    const path=[vec(Math.ceil(sr*.22)),vec(Math.ceil(sr*.27))];
    const poles=vec(7);
    for(let j=0;j<7;j++){
      const a=Math.tan(Math.PI*53*2**(j*1.19)/sr);poles[j]=(a-1)/(a+1);
    }
    let beam=0,room=0,phase=0,shadeA=0,shadeB=0,below=0;
    function hit(v,a,r,m,s){
      const pos=.5+a/tau;
      v*=1-.93*s.damp;
      for(let i=0;i<4;i++){
        const dist=(az[i]-pos)**2+.24*(r-vert[i])**2;
        const amt=v*(.12+Math.exp(-dist*(m?5:19)));
        if(m){
          shock[i]+=amt*.81;
          snap[i]-=amt*.14;
        }else{
          snap[i]+=amt*(.31+.24*r);
          shock[i]+=amt*.12;
        }
        temp[i]+=.24*amt;
      }
      if(m){eclipse+=v;cable+=v*.13;}
      else {glint+=v;thrust+=v*.51;}
    }
    function process(L,R,n,s){
      const dt=n/sr,a=1-Math.exp(-dt/.031);
      if(!pitch){room=s.wet;coat.set(s.c);pitch=s.pitch;px=.5+s.angle/tau;py=s.radius}
      const dx=.5+s.angle/tau-px,dy=s.radius-py;
      px+=a*dx;py+=a*dy;pitch+=a*(s.pitch-pitch);
      velocity+=a*(Math.min(1,7*Math.sqrt(dx*dx+dy*dy))-velocity);
      power+=a*(s.rub*(1-s.damp)-power);
      scan+=a*(s.rate-scan);hand+=a*(s.damp-hand);

      drift+=.022*(wind()-drift);
      ripple=(ripple+tau*(.08+.52*scan*scan+.039*drift)*dt)%tau;
      const gleam=Math.sin(ripple),wave=.5+.5*Math.sin(ripple*3+.43*Math.sin(ripple));
      thrust*=Math.exp(-dt*12);
      cable*=Math.exp(-dt*6);

      const tension=Math.min(.28,cable)*2.5;

      const boost=power*(.81+.49*velocity+.41*wave);
      const flicker=.34+.66*scan;
      const brake=hand*(s.cloth?7:79);
      for(let i=0;i<4;i++){
        const x=px-az[i]+.076*Math.sin(ripple+i);
        const y=py-vert[i]+.094*Math.cos(ripple+i);
        const reach=Math.exp(-(x*x*14+y*y*2.8));
        bright[i]=boost*(.11+reach);
        temp[i]+=(1-Math.exp(-dt*1.54))*(power*reach-temp[i]);
        const heat=temp[i];
        const slope=i%2?1:-1;
        const shift=tension*(.13+.014*i)-Math.min(.16,thrust*.14);
        const freq=heights[i]*pitch*(1+Math.min(1,heat)*.043+shift*slope+.003*gleam);
        const length=sr/freq;
        fold[i]=.47-.61*py+.063*i;
        delay[i]=.85+.1*py+.035*Math.min(1,heat);
        const d=length-(1-fold[i])/(1+fold[i])-(1-delay[i])/delay[i];
        if(!span[i])span[i]=d;
        dSpan[i]=(d-span[i])/n;
        loss[i]=Math.exp(-(1.16+.44*(1-py)+brake)/freq);
        if(wind()>.995-.008*velocity-.004*scan)pop[i]+=power*.034*reach;
      }
      for(let i=0;i<4;i++)coat[i]+=a*(s.c[i]-coat[i]);
      const ruling=coat[0],split=coat[1],mask=coat[2],after=coat[3];
      const step=tau*(.13+175.87*ruling*ruling)/sr;
      const cw=Math.cos(step),sw=Math.sin(step);
      let cos=Math.cos(phase),sin=Math.sin(phase);
      phase=(phase+n*step)%tau;
      const iris=1-Math.exp(-tau*(355+7130*mask*mask)/sr);
      const release=1-hand*(s.cloth?.63:1);
      for(let t=0;t<n;t++){
        const air=wind();hiss+=skim*(air-hiss);fog+=slow*(hiss-fog);fray+=hush*(fog-fray);
        const rough=fog-fray;
        const spark=.0035*(hiss-fog)+.004*rough;
        let ll=0,rr=0,sum=0;
        for(let i=0;i<4;i++){
          const line=rails[i];
          let read=cursor-(span[i]+=dSpan[i]);if(read<0)read+=M;
          const at=read|0;
          const u=line[at]+(read-at)*(line[at+1===M?0:at+1]-line[at]);
          lp[i]+=delay[i]*(u-lp[i]);
          const out=fold[i]*lp[i]+flex[i];flex[i]=lp[i]-fold[i]*out;
          sig[i]=out;sum+=out;
        }
        for(let i=0;i<4;i++){
          const out=sig[i];
          const stretch=.00075*(sum*.25-out);
          const rise=(snap[i]*.93+pop[i])*(rough*.39+(hiss-fog)*.21+.53*fray)+glint*temp[i]*.017;
          const crease=1.21*shock[i]*(.028*rough+.089*fray+.018*(hiss-fog));
          const ray=bright[i]*(.63+.37*flicker)*(spark*.88+.013*rough+.016*fray);
          const next=loss[i]*(out+stretch)+rise+crease+ray;
          rails[i][cursor]=next/(1+.03*next*next);
          const seam=out-.24*edge[i];edge[i]=out;
          const p=.22+.56*az[i];
          ll+=seam*p;rr+=seam*(1-p);
          shock[i]*=decay;snap[i]*=flash;pop[i]*=flash;
        }
        if(++cursor===M)cursor=0;
        const tick=.015*rough*eclipse+.021*glint*(hiss-fog);
        glint*=flash;eclipse*=decay;
        dryA+=.008*(ll-dryA);dryB+=.008*(rr-dryB);
        // Crumpling film gives a separate short velocity impulse as shadow crosses.
        const whorl=(.00063+velocity*.0034)*power*scan*(wind()-air);
        breath+=.2*(whorl-breath);
        const cooling=1+.14*wave-.27*gleam*py;
        const A=(ll-dryA)*cooling+tick+breath,B=(rr-dryB)*cooling+tick+breath;
        const center=.5*(A+B);
        below+=.007*(center-below);
        let l=center-below,r=l;
        for(let j=0;j<7;j++){
          if(j%2){
            const v=diffusers[1][j]+poles[j]*r;
            diffusers[1][j]=r-poles[j]*v;r=v;
          }else{
            const v=diffusers[0][j]+poles[j]*l;
            diffusers[0][j]=l-poles[j]*v;l=v;
          }
        }
        const old=cos;
        cos=cw*old-sw*sin;sin=cw*sin+sw*old;
        const arc=l*cos,wing=r*sin;
        const left=arc+wing*(2*split-1),right=arc-wing*(2*split-1);
        const at=beam%path[0].length,back=beam%path[1].length;
        const a0=path[0][at],b0=path[1][back];
        const keep=.12+.79*after;
        path[0][at]=release*.074*Math.tanh(13.5*(left+keep*(.8*a0-.2*b0)));
        path[1][back]=release*.074*Math.tanh(13.5*(right+keep*(.8*b0+.2*a0)));
        beam++;
        shadeA+=iris*(left+after*a0-shadeA);
        shadeB+=iris*(right+after*b0-shadeB);
        room+=.003*(s.wet-room);
        const transparent=1-room*(.49+.43*split);
        const reflected=room*release*(1.03+.22*split);
        L[t]=.78*Math.tanh(17*(A*transparent+shadeA*reflected));
        R[t]=.78*Math.tanh(17*(B*transparent+shadeB*reflected));
      }
    }
    return {hit,process};
  }
  function draw(g,s,t,e){
    const [ruling,split,iris,after]=s.c,pi=Math.PI;
    const X=400+300*s.angle/pi,Y=200+200*s.radius;
    const lit=Math.min(1,s.rub+.8*e);
    function line(x,y,a,b,c,w=1){
      g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.strokeStyle=c;g.lineWidth=w;g.stroke()
    }
    function disc(x,y,r,c){g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=c;g.fill()}
    function shape(p,c,edge,w=1){
      g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
      g.closePath();g.fillStyle=c;g.fill();if(edge){g.lineWidth=w;g.strokeStyle=edge;g.stroke()}
    }
    function flare(x,y,r,lum){
      const f=g.createRadialGradient(x,y,1,x,y,r);
      f.addColorStop(0,'rgba(225,249,255,'+lum+')');f.addColorStop(.24,'rgba(105,205,255,'+lum*.64+')');
      f.addColorStop(1,'rgba(110,104,229,0)');disc(x,y,r,f)
    }
    g.save();
    flare(401,273,273,.24);
    for(let i=0;i<126;i++)disc(36+((i*1337)%728),15+((i*703)%565),.3+(i%5)/4,'rgba(142,177,196,'+(.16+(i%13)/32)+')');
    // The diffraction train fans out from an iris above the sail.
    g.save();g.translate(400,116);
    g.rotate(t*(.09+ruling*1.75));
    disc(0,0,92,'#151b2d');
    for(let j=0;j<64;j++){
      g.rotate(tau/64);
      line(0,60,0,j%4?86:97,'rgba(172,216,248,'+(.17+(j%6)*.06)+')',1.5);
    }
    for(let j=0;j<12;j++){
      g.rotate(tau/12);
      const d=23+24*iris;
      shape([0,d,12,d-1,41,61,12,74,-24,68],'#28334d','#758aa9',1);
    }
    g.restore();
    disc(400,116,21+23*iris,'#0e1624');flare(400,116,42+46*iris,.42+.55*lit);
    disc(400,116,6+4*lit,'#d5fbff');
    for(let j=0;j<13;j++){
      const k=(j-6)/6,x=X+157*split*k;
      line(400+3*k,116,x,Y,'hsla('+(212+k*53)+',97%,78%,'+(.15+.27*lit)+')',1.4);
    }
    shape([396,116,404,116,X+29,Y,X-29,Y],'rgba(196,230,254,'+(.04+.18*lit)+')');
    // Kite spars and long crossed bridle lines suspend the film in space.
    for(const flip of [-1,1]){
      const x=400+325*flip;
      line(x,273,400,466,'#172539',6);line(x,273,400,466,'#8893bc',1.5);
      line(x,273,400,191,'#9aa9bb',1.2);
      line(x,273,400,112,'#55657d',.85);
      for(let i=0;i<8;i++){
        const dx=flip*(33+5*i);
        line(x,273,400+dx,453,'rgba(134,174,208,'+(.12+i*.025)+')',.75);
      }
      disc(x,273,8,'#546589');disc(x,273,4,'#d0fafa');
    }
    // Folded film with perspective lines through each panel.
    function at(k,v){
      const u=k/18;
      const bulge=.32+.68*Math.sin(u*pi);
      const x=400+(u-.5)*633+(v-.5)*24*Math.sin(tau*u);
      const drive=Math.exp(-((x-X)**2)/8900);
      const wave=Math.sin(u*12-t*(1.5+4*s.rate)+v*4)*e*19+drive*lit*39*(v-.27);
      const crease=(k%2?1:-1)*bulge*(7+13*s.radius);
      return [x,293+(v-.5)*234*bulge+wave+crease-15*Math.cos(tau*u)];
    }
    for(let k=0;k<18;k++){
      const a=at(k,0),b=at(k+1,0),c=at(k+1,1),d=at(k,1);
      const f=g.createLinearGradient(...a,...c),hue=183+47*Math.sin(k*.59)+26*Math.sin(1.1*k+.24*t);
      const bright=k%2?66:42;
      f.addColorStop(0,'hsla('+hue+',63%,'+bright+'%,.88)');
      f.addColorStop(.34,'hsla('+(hue+41)+',65%,'+(bright-21)+'%,.91)');
      f.addColorStop(.62,'hsla('+(hue+15)+',57%,'+(bright+17)+'%,.92)');
      f.addColorStop(1,'hsla('+(hue+44)+',62%,'+(bright-28)+'%,.82)');
      shape([...a,...b,...c,...d],f,'#a8c9dbc0',.8);
      const front=k%2?[a,c]:[d,b];
      line(...front[0],...front[1],'#bbf6ff75',.7);
      for(let j=1;j<12;j++){
        const v=j/12;
        const pair=(A,B)=>[A[0]+v*(B[0]-A[0]),A[1]+v*(B[1]-A[1])];
        line(...pair(a,d),...pair(b,c),'#b7ffff31',.6);
      }
      line(...a,...b,'#f7ffffb0',1.8);
      if(k%3===0)disc(...d,2.6,'#d8faff');
    }
    for(let j=0;j<4;j++){
      const x=100+600*az[j],y=200+200*vert[j];
      line(x,y,400,466,'#b3deee75',1);
      disc(x,y,6,'#272f48');disc(x,y,4,'#bbf7fb');
      flare(x,y,21,.28+after*.47);
    }
    // An afterimage traces a changing diffraction spectrum below the hub.
    for(let i=0;i<65;i++){
      const u=(i-32)/32;
      line(400+4*u,466,400+u*(91+127*split),517-24*u*u+e*11*Math.cos(i*.25-t*3),
        'hsla('+(216+72*u)+',86%,73%,'+(.14+after*.54)+')',1.4);
    }
    disc(400,466,9,'#233149');disc(400,466,4,'#c3ffff');flare(X,Y,50+37*lit,.41+.45*lit);
    g.restore();
  }
  register({draw,id:'33',name:'Penumbra',root:352,create,color:'#98e3f7',actions:['Flash','Eclipse','Illuminate','Shutter','Shade'],axes:['Radiance','Scan','Focus','Folds'],
    description:'Light bends four seams of a silver sail while a turning diffraction grating splits their reflections.',
    cue:'Sweep the light across the folds, darken the sail with Eclipse, then turn the grating under the ringing tail.',
    controls:[
      {name:'Grating',value:.35,hint:'Spin the grating to move reflections apart in frequency.'},
      {name:'Split',value:.74,hint:'Separate the higher and lower images onto opposite wings.'},
      {name:'Iris',value:.48,hint:'Open the reflected image to high ripples in the film.'},
      {name:'Afterglow',value:.58,hint:'Retain successive images of the movement in the foil.'}],
    scenes:[{name:'Silver fog',c:[0,.23,.064,.96]},{name:'Twin suns',c:[.71,.98,.75,.57]},{name:'Ultraviolet',c:[1,.39,.98,.85]}],
    path:[[0,.91,.41,.18,.21],[.23,.56,.89,.55,.38],[.37,.41,.19,.7,.54],[.58,.23,.48,.34,.43],[.73,.06,.72,.79,.18],[.91,.8,.31,.56,.9],[1,.55,.62,.24,.15]]});
})();

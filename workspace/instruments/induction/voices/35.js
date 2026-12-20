// Tar Mirror. A magnetized oil ridge between two fluted pole shoes.
(()=>{
  const tau=2*Math.PI,root=44,vec=n=>new Float64Array(n);
  const unit=x=>Math.min(1,Math.max(0,x)),soft=x=>x/Math.sqrt(1+x*x);
  function create(sr,seed){
    let rng=seed|1;
    function noise(){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return rng/2147483648}
    // Oil mass and its first lateral ripple. Field strength cancels viscous
    // losses until an elliptical, pressure-limited oscillation forms.
    let y=0,v=0,ridge=0,dv=0,drive=0,speed=.5,x=.37,z=.64,mute=0,wet=0,first=true;
    let drop=0,fling=0,kick=0,field=0,slip=0,impulse=0,cycle=0,slow=0,mist=0;
    const re=vec(8),im=vec(8),cos=vec(8),sin=vec(8),level=vec(8),friction=vec(8);
    const modes=[2.008,3,4.06,6.11,8.23,11.9,16.4,27.8];
    let sum=0,hiss=0,eddy=0,tongue=0,glide=0,bubble=0,velocity=0,tip=0,lip=0,flow=0,dx=0,burst=0,shedding=0;
    const decay=h=>Math.exp(-h/sr),rel=decay(21),push=decay(5.2),drip=decay(71),atom=decay(120);
    const ease=1-decay(130),smooth=1-decay(26);
    function hit(a,b,r,m,s){
      const u=unit(.5+b/tau),force=a*(1-.94*s.damp);
      if(m){
        fling+=force*(.69+u);kick-=force*(.32+.58*r);
        dv+=force*(.71-.44*u);shedding+=force*(.74+.67*r);
      }else{
        drop+=force*(.49+r);kick+=force*(.83-.54*u);
        velocity+=force*(.19+.45*u);impulse+=force*(.08+.15*r);
      }
      field=Math.min(4,field+force*(m?.83:1.41)*(.32+.68*u));
      kick=Math.max(-2,Math.min(2,kick));fling=Math.min(3,fling);dv=Math.min(2,dv);drop=Math.min(2,drop);
    }
    // Pressure in the left bore controls the right and vice versa.
    // Each siphon can lock to half the frequency of the pressure reversals.
    const valves=vec(4),heads=vec(6),slope=vec(6),w=vec(6),loss=vec(6);
    let previous=0,gate=1,swirl=0,hollow=0,foam=0,rumbleL=0,rumbleR=0;
    function process(L,R,n,s){
      const dt=n/sr,k=first?1:1-Math.exp(-dt*45),u=unit(.5+s.angle/tau);
      dx+=k*(Math.abs(u-x)-dx);x+=k*(u-x);z+=k*(s.radius-z);speed+=k*(s.rate-speed);
      mute+=k*(s.damp-mute);wet+=k*(s.wet-wet);
      drive+=(1-Math.exp(-dt*16))*(s.rub*(1-s.damp)-drive);
      const motion=first?1:1-Math.exp(-dt*11);
      for(let j=0;j<4;j++)valves[j]+=motion*(s.c[j]-valves[j]);
      const bore=valves[0],vacuum=valves[1],fork=valves[2],oil=valves[3];
      first=false;
      const damp=mute*(s.cloth?11:91);
      slow+=dt*(.61+1.84*speed);slip+=dt*(.45+4.14*speed+.73*Math.sin(.38*slow));
      const offset=.5+.5*Math.sin(slip+.47*Math.sin(1.25*slow));
      const f=root*s.pitch,spin=tau*f/sr,lateral=2.001*spin;
      const sustain=drive*(.83+.19*offset),shear=.25+x*.63+.19*Math.sin(slow);
      const drag=(4.9+damp*2.1)/sr,drag2=(8.4+damp*2.1)/sr;
      const q=tau*f*(4+9*z+3*offset)/sr,stiffness=1-Math.exp(-tau*(350+2750*x)/sr);
      const decayMist=decay(3.2+6*speed+damp),bead=decay(124+damp);
      for(let j=0;j<8;j++){
        const w=spin*modes[j]*(1+.006*Math.sin(slow+1.72*j));
        const bw=4.2+j*j*.86+z*5.4,loss=decay(bw+damp);
        cos[j]=Math.cos(w)*loss;sin[j]=Math.sin(w)*loss;
        level[j]=(1.2-.08*j)*(.24+.76*Math.sin(1.77*(j+1)*(.07+.47*x))**2);
        friction[j]=(1-loss)*1.6;
      }
      const airCut=1-decay(tau*(450+2730*(1-oil)**2)),lowCut=1-decay(tau*15);
      for(let j=0;j<6;j++){
        const side=j%2?1:-1;
        const a=1+side*fork*(.012+.08*bore+.073*offset);
        const ratio=j<2?.5+bore*1.5:j<4?2+bore*4:5.5+bore*9.5;
        w[j]=tau*f*a*ratio/sr;
        loss[j]=(10+oil*97+damp*2+j*2.4)/sr;
      }
      for(let i=0;i<n;i++){
        const air=noise();
        kick*=rel;field*=push;drop*=drip;fling*=rel;
        shedding*=decayMist;burst*=atom;impulse*=drip;
        cycle+=spin*(.999+.002*offset);if(cycle>tau)cycle-=tau;
        const mass=y*y+v*v;
        const active=(.23+sustain*.77-Math.min(7,mass))*sustain*98;
        const bias=.008*sustain*(.2+shear);
        const snap=.036*field+.43*dx;
        v+=spin*(-y*(.987+snap+.09*Math.min(6,y*y)+.024*ridge)+bias+kick+.17*fling*Math.cos(cycle))
          +v*(active/sr-drag)+sustain*.00069*air;
        if(Math.abs(v)>2.2)v=Math.sign(v)*(2.2+.35*soft((Math.abs(v)-2.2)/.35));
        y+=spin*v;
        const wave=y*y-v*v;
        dv+=lateral*(-ridge*(1.001+.04*field)+.081*wave*shear+.067*drop)+dv*(-drag2-24*(ridge*ridge+dv*dv)/sr);
        ridge+=lateral*dv;
        const force=soft(1.38*y+1.05*ridge+shear*wave*.54);
        const point=Math.max(0,force-.54+.36*z);
        const corner=point*point;
        tip+=ease*(corner-tip);
        // Droplets separate when the meniscus crosses a critical height.
        const odds=(shedding*18+sustain*(1+offset*5+8*speed+dx*46)*(.13+corner*3))/sr;
        if((air+1)*.5<odds){
          burst=Math.min(1.5,burst+.28+.65*noise()**2);
          velocity+=burst*(.111+.24*z);
          impulse+=burst*.14;
        }
        velocity=(velocity-q*(1+.22*burst)*bubble)*bead;
        bubble+=q*(1+.22*burst)*velocity;
        mist+=stiffness*(air-mist);
        flow+=smooth*(force-flow);
        lip+=.019*(point-lip);
        glide+=.001*(Math.min(1,burst+1.4*fling+drop+.68*tip+.11*sustain)-glide);
        const flowHz=tau*(153+f*(1.8+4.4*x+6.2*offset)*(.22+1.46*glide))/sr;
        hiss+=.31*(mist-hiss);
        const buzz=soft(6.4*(force+ridge*.37-.31*z*unit(mass*3)))-force;
        const wash=(mist-hiss)*(.072*drive+1.12*fling+1.45*burst+.95*impulse);
        tongue+=flowHz*(-eddy+buzz*.098+wash)-tongue*(.12*flowHz+damp/sr);
        eddy+=flowHz*tongue;
        sum+=.001*(eddy-sum);
        const source=force+1.7*(point-lip)+impulse*mist*17+fling*air*1.2+bubble*.49;
        let left=0,right=0;
        for(let j=0;j<8;j++){
          const a=re[j],b=im[j];
          re[j]=a*cos[j]-b*sin[j]+source*friction[j];im[j]=a*sin[j]+b*cos[j];
          const sig=re[j]*level[j];
          left+=sig*(j%2?.53:1);right+=sig*(j%2?1:.53);
        }
        const body=(force-flow)*.12+.064*ridge+.216*bubble+.38*impulse*mist+.13*(corner-tip)+.21*(eddy-sum)+.18*wash;
        // A two-position valve flips on alternate rises of the whole oil mass.
        if(previous<0&&y>=0)gate=-gate;
        previous=y;
        swirl+=.013*(gate*Math.sqrt(mass)-swirl);
        const vapour=soft(2.8*(force+.28*eddy));
        const fold=Math.sin(vapour*(.7+vacuum*(4+3*offset))+ridge*.77);
        foam+=airCut*(fold-foam);hollow+=lowCut*(foam-hollow);
        const gas=(foam-hollow)*vacuum;
        const sourceWet=.11*swirl+.11*force+.11*gas+.21*wash;
        let al=0,ar=0;
        for(let j=0;j<6;j++){
          const q=w[j],p=heads[j],u=slope[j];
          const feed=sourceWet+(j>=2?.07*heads[j-2]:.017*heads[1-j]*fork);
          const tension=p*(1+.007*p*p*vacuum);
          slope[j]=u-q*tension+loss[j]*(feed*4.7-u*(1+.41*u*u));
          heads[j]=p+q*slope[j];
          const jet=soft(heads[j]*2)*(j<2?.21:j<4?.15:.097);
          if(j%2)ar+=jet;else al+=jet;
        }
        const dryL=body+.31*left,dryR=body+.31*right,direct=1-wet*(.48+.32*vacuum);
        const a=dryL*direct+wet*(al+.045*swirl+.068*gas);
        const b=dryR*direct+wet*(ar+.045*swirl+.068*gas);
        rumbleL+=lowCut*(a-rumbleL);rumbleR+=lowCut*(b-rumbleR);
        L[i]=soft(a-rumbleL);R[i]=soft(b-rumbleR);
      }
    }
    return {hit,process};
  }
  function draw(g,s,t,e){
    const [bore,vacuum,fork,oil]=s.c,h=100+600*unit(.5+s.angle/tau),focus=216+s.radius*168;
    const sin=Math.sin,cos=Math.cos;
    g.save();
    function line(x,y,X,Y,c,w){g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()}
    function ellipse(x,y,a,b,f,c,w=1){
      g.beginPath();g.ellipse(x,y,a,b,0,0,tau);g.fillStyle=f;g.fill();
      if(c){g.strokeStyle=c;g.lineWidth=w;g.stroke()}
    }
    function paint(x,y,X,Y,...cs){
      const gr=g.createLinearGradient(x,y,X,Y);
      cs.forEach((c,k)=>gr.addColorStop(k/(cs.length-1),c));return gr;
    }
    function bead(x,y,r){
      const gl=g.createRadialGradient(x-.37*r,y-.42*r,0,x,y,r);
      gl.addColorStop(0,'#d7fffd');gl.addColorStop(.21,'#306978');gl.addColorStop(.5,'#071726');gl.addColorStop(.88,'#050916');gl.addColorStop(1,'#a2bbcc');
      ellipse(x,y,r,r,gl);
    }
    const bg=g.createRadialGradient(h,300,0,h,300,390);
    bg.addColorStop(0,'#387a78');bg.addColorStop(.61,'#192d3a');bg.addColorStop(1,'#10151b');
    g.fillStyle=bg;g.fillRect(0,0,800,600);
    // Contour lines bend around the field between the two moving shoes.
    for(let z=-20;z<=20;z++){
      g.beginPath();g.moveTo(400+z*14,120);
      g.bezierCurveTo(400+z*22,230,h+z*10,214,h+z*17,300);
      g.bezierCurveTo(h+z*17,375,400+z*23,406,400+z*14,470);
      g.strokeStyle=z%4?'#94f9ec16':'#94f9ec37';g.lineWidth=1;g.stroke();
    }
    for(let side of [-1,1]){
      g.save();g.translate(400,300);g.scale(1,side);
      const separation=87+215*fork;
      for(let sign of [-1,1]){
        const u=sign*separation;
        line(u,151,u,239,'#101621',21);
        line(u,153,u,239,paint(u-8,0,u+8,0,'#365056','#90c2ba','#123c40'),15);
        for(let j=0;j<9;j++)line(u-12,162+j*8,u+12,162+j*8,'#1e4549',3);
        ellipse(u,240,13,5,'#306670','#8ccfba');
      }
      const metal=paint(0,126,0,180,'#192935','#84a1a3','#182633','#334a52','#101b27');
      g.fillStyle=metal;g.fillRect(-331,126,662,54);
      for(let j=-23;j<=23;j++){
        const u=j*13;
        const copper=paint(u-5,0,u+5,0,'#623b30','#efbe94','#734035');
        line(u,133,u,174,copper,10);
      }
      const u=(side>0?1:-1)*(h-400)*.56,top=100-32*bore;
      g.fillStyle=paint(u-71,0,u+71,0,'#182838','#70a29e','#2a5261','#132137');
      g.fillRect(u-71,top,142,136-top);ellipse(u,top,71,12,'#142235','#93dacf',2);
      ellipse(u,top,56,8,'#000b1b','#455969');
      for(let j=0;j<3;j++)line(u-76,128+j*6,u+76,128+j*6,'#ca976c',2);
      g.restore();
    }
    // Back row of polished droplets, then a continuous ridge of cones.
    function ridge(y0,scale,count,phase){
      const width=630/count;
      for(let j=0;j<count;j++){
        const x=85+width*(j+.5),q=(x-h)/(65+90*oil),local=Math.exp(-q*q);
        const wobble=t*(.59+s.rate*2.7)+j*.68+phase;
        const lift=scale*(12+17*sin(1.73*j+phase)**2+(local*(.6+.4*s.radius)+e*.8)*(41+30*sin(wobble)+36*s.rub));
        const lean=8*sin(wobble)*e+(h-x)*.084*local;
        const y=y0-lift,X=x+lean;
        const r=width*.61;
        const ink=paint(x-r,0,x+r,0,'#07111d','#447f84','#143042','#07101b','#030615','#2d4559','#111728');
        g.beginPath();g.moveTo(x-r,y0);
        g.bezierCurveTo(x-r*.66,y0,X-3,y+lift*.23,X,y);
        g.bezierCurveTo(X+2,y+lift*.22,x+r*.52,y0,x+r,y0);
        g.fillStyle=ink;g.fill();g.strokeStyle='#98d9d873';g.lineWidth=1;g.stroke();
        g.beginPath();g.moveTo(x-r*.69,y0-2);g.quadraticCurveTo(X-5,y+lift*.61,X,y+2);
        g.strokeStyle='#e0fff3';g.lineWidth=1.4;g.stroke();
        if(local+e>.51&&j%2===0){
          const f=(j*.41+t*(.14+s.rate*.63))%1;
          bead(X+11*e*Math.sin(f*tau),y-6-38*f*(1-f)*(2+vacuum),2+3*vacuum);
        }
      }
    }
    const sheen=paint(0,280,0,398,'#081224','#192f43','#091023','#0b202e','#336673');
    ellipse(400,334,330,53,sheen,'#6ab2af',1.5);
    ridge(317,.7,28,1.7);ridge(341,1,19,2.3);ridge(360,.48,23,0);
    for(let j=0;j<5;j++)ellipse(400,343+j*7,297-j*18,26-j*3,'#0000','#99e4e23a');
    for(let j=0;j<7;j++)bead(111+97*j,361-16*Math.cos(j*.97),2.2+4*Math.sin(j*2.3)**2);
    g.strokeStyle='#cefff2bb';g.lineWidth=1.5;g.beginPath();g.arc(h,focus,19+7*e,0,tau);g.stroke();
    g.restore();
  }
  register({id:'35',name:'Tar Mirror',root,color:'#a2e4d5',create,draw,
    description:'A magnetic oil ridge plucks itself into black spires under a pair of moving pole shoes.',
    cue:'Hold Draw and descend until the meniscus breaks, then brush quickly from pole to pole.',
    actions:['Drop','Fling','Draw','Drain','Skim'],axes:['Flux','Pulse','Poles','Height'],
    controls:[{name:'Bore',value:.46,hint:'Slide the bronze conduits between bass and upper resonances.'},{name:'Vacuum',value:.31,hint:'Cavitate the liquid into bright upper partials.'},{name:'Fork',value:.54,hint:'Spread the two siphons into separate registers.'},{name:'Viscosity',value:.39,hint:'Thicken the oil to damp ringing and blunt the edge.'}],
    scenes:[{name:'Tar pit',c:[.02,.05,.15,.89]},{name:'Quicksilver',c:[.74,.89,.46,.08]},{name:'Split tide',c:[.39,.58,.98,.29]}],
    path:[[0,.3,.15,.57,.16],[.22,.16,.4,.72,.35],[.45,.55,.95,.86,.39],[.52,.91,.73,.99,.87],[.64,.36,.94,.81,.83],[.87,.62,.35,.53,.45],[1,.24,.14,.45,.15]]});
})();

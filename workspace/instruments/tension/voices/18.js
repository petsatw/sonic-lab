(() => {
  'use strict';
  const pi=Math.PI,tau=2*pi,root=176, color='#6beddf';
  const controls=[
    {name:'Tide',value:.28,hint:'Let displaced liquid rock between the ends and bend the filament.'},
    {name:'Breakup',value:.52,hint:'Change a connected column of air into separate, falling beads.'},
    {name:'Pressure',value:.418,hint:'Compress the air pockets, raising the pitch and sweep of each landing.'},
    {name:'Return',value:.55,hint:'Recycle spray and prolong the vents. With low Breakup, sustain a chord.'}
  ];
  const scenes=[
    {name:'Still thread',c:[.015,.045,.213,.88]},
    {name:'Rip current',c:[.935,.26,.586,.81]},
    {name:'Pearl diver',c:[.39,.94,.925,.73]}
  ];
  const sites=[1,.75,1.5,1.125,2,.5], N=14;
  const contact=a=>.5+.438*a/pi;
  function create(sr,seed){
    // Local entrained air belongs to the jet, independent of the external vents.
    let breath=(seed^0x13dacb)|1;
    const fizz=()=>{ breath^=breath<<13;breath^=breath>>>17;breath^=breath<<5;return breath/2147483648 };
    let random=seed|1;
    const noise=()=>{random^=random<<13;random^=random>>>17;random^=random<<5;return random/2147483648};
    let mist=(seed^0x156d4985)|1;
    const dropNoise=()=>{mist^=mist<<13;mist^=mist>>>17;mist^=mist<<5;return mist/2147483648};
    const vec=n=>new Float64Array(n);
    const x=vec(N),y=vec(N),co=vec(N),si=vec(N),push=vec(N),limit=vec(N),excite=vec(N),pan=vec(N);
    const air=vec(6),vel=vec(6),ca=vec(6),sa=vec(6),rise=vec(6),tilt=vec(6);
    const c=vec(4), ratio=vec(N);
    // A connected column couples directly to all six vents. Increased
    // breakup replaces this shared drive with discrete bead impulses.
    const head=vec(6);
    let column=0;
    const fundamental=1-Math.exp(-tau*225/sr);
    for(let i=0;i<N;i++){
      const k=i+1;
      ratio[i]=k*Math.sqrt((1+.088*k)/1.088);
      pan[i]=.26*Math.sin(k*2.37);
    }
    let pitch=0,damp=0,wet=0,press=0,speed=0,place=.5,depth=.6,drift=0,momentum=0;
    let spray=0,charge=0,index=0,target=.56,foam=0,roar=0,scratch=0,slosh=0,knock=0,returning=0;
    let palm=0,heel=0,surge=0;
    const ball=vec(5),pulse=vec(5),sweep=vec(5),hz=vec(5),decay=vec(5),side=vec(5);
    let bead=0, neck=0, drag=0, pull=0, rip=0, splash=0, density=0;
    let scoop=0,load=0,delay=0,wetting=0,flex=0,spring=0,murmur=0,wave=0;
    function pinch(amount,where,size){
      bead=(bead+1)%5;
      const f=(470+2370*size)*(1+.15*fizz());
      hz[bead]=tau*f/sr;
      decay[bead]=Math.exp(-(14+f*.022)/sr);
      side[bead]=(where-.5)*.95+.16*fizz();
      pulse[bead]=amount;
      ball[bead]=0;sweep[bead]=.43+.22*fizz();
    }
    const neckLoss=Math.exp(-28/sr),foamDrain=Math.exp(-14/sr);
    const shrink=Math.exp(-65/sr), tensionRelease=Math.exp(-19/sr);
    const noiseA=1-Math.exp(-11380/sr),noiseB=1-Math.exp(-510/sr),knockLoss=Math.exp(-146/sr);
    function hit(v,a,r,m,s){
      if(!v)return;
      const u=contact(a);
      let sum=0;
      for(let i=0;i<N;i++)sum+=x[i]*x[i]+y[i]*y[i];
      const f=v*(.62+.38*v)*(1-.96*s.damp)/Math.sqrt(1+7*sum);
      // A pulled thread is released from a displacement. The palm sets
      // fluid moving on two sides of the contact and entrains more air.
      for(let i=0;i<N;i++){
        const k=i+1,shape=Math.sin(pi*k*u),fund=i===0?.68+.32*shape:shape;
        if(m){
          const edge=Math.sin(pi*k*(u+.058+.055*r));
          y[i]+=.216*f*(i?(.82*shape+.18*edge):fund)*Math.exp(-.025*i*i*(1.2-r))/(1+.41*i);
        }else{
          x[i]+=.286*f*fund*Math.exp(-.13*i*(1-r))/(k**1.17);
        }
      }
      // The palm scoops an air pocket into the jet. A finger carries
      // a bead briefly past the equilibrium point before it pinches off.
      pull+=f*(m?-.34:.114)*(.6+.7*r);
      rip+=f*(m?.43:.24);
      splash+=f*(m?.16:.07);
      density+=f*(m?5.1:1.4);
      delay=sr*(m?.009:.019+.015*r);
      load=f;scoop=m;
      wetting=u;
      pinch(f*(m?.18:.07),u,m?.06:.56);
      momentum+=f*(m?.94:.51)*(a<0?-1:1);
      spray+=f*(m?1.28:.67);
      if(m)roar+=f*.35;
      knock+=f*(m?.167:.051);
      if(m){heel+=.289*f;surge=1}
      charge=Math.max(charge,target*.67);
    }
    function process(L,R,n,s){
      const q=pitch===0?1:1-Math.exp(-n/(sr*.017));
      pitch+=q*(s.pitch-pitch);wet+=q*(s.wet-wet);damp+=q*(s.damp-damp);
      press+=q*(s.rub-press);speed+=q*(s.rate-speed);depth+=q*(s.radius-depth);place+=q*(contact(s.angle)-place);
      for(let i=0;i<4;i++)c[i]+=q*(s.c[i]-c[i]);
      const tide=c[0], rain=c[1], pressure=c[2], recirculate=c[3];
      const dt=n/sr,touch=damp*(s.cloth?4.5:49),bow=press*(.39+.61*speed)*(1-damp);
      // Lateral mass exchange. A maintained bow can continually drive it.
      const sloshRate=tau*(.54+1.14*tide);
      momentum+=(bow*(place-.5)*.89+bow*.46*drift-drift+
        bow*tide*.38*Math.cos(wave))*sloshRate*dt;
      momentum*=Math.exp(-(1.04+touch)*dt);
      drift+=momentum*sloshRate*dt;
      const excursion=wet*tide*Math.tanh(drift*1.38);
      // The moving neck changes the mass per length. The next departure
      // feeds a damped recoil which relaxes back to the reference.
      spring+=dt*33*(-flex-.31*spring);
      flex+=dt*33*spring;
      const turn=bow*(.25+.74*depth);
      wave=(wave+dt*(2.1+2.4*speed+turn))%tau;
      murmur+=q*.31*(noise()-murmur);
      const bowBend=turn*(.024*Math.sin(wave)+.037*murmur);
      const flow=root*pitch*2**(.36*excursion)*(1+.27*Math.tanh((pull+.028*flex+bowBend)/.27));
      for(let i=0;i<N;i++){
        const k=i+1,mode=Math.sin(k*pi*place);
        const w=tau*flow*ratio[i]*(1+.017*i*excursion)/sr;
        const loss=Math.exp(-(.78+.61*i+.121*i*i+touch*(1+i*(s.cloth?.73:.1)))/sr);
        co[i]=loss*Math.cos(w);si[i]=loss*Math.sin(w);
        const shade=(.14+.86*Math.abs(mode))*(.15+speed*.62+depth*.38)*(1+.23*Math.sin(wave*1.9+i));
        const amp=(i===0?.286*(.65+.35*shade):.154*shade/(1+i*.95))*bow;
        limit[i]=amp*amp;
        push[i]=bow*(i?64*shade/(1+.14*i):91)/sr;
        excite[i]=bow*.00083*mode/(1+i*.22);
      }
      // Each vent sweeps from a displaced frequency to its final note.
      for(let i=0;i<6;i++){
        const w=tau*root*pitch*sites[i]*(.62+2.85*pressure**2)*
          (1+rise[i]*tilt[i])*(1+.048*excursion*(i%2?1:-1))/sr;
        head[i]=(.48+.52*Math.sin(pi*(i+1)*place)**2)*(.86+.14*Math.cos(wave+i));
        const d=Math.exp(-(1.38+14*(1-recirculate)**2+touch)/sr);
        ca[i]=d*Math.cos(w);sa[i]=d*Math.sin(w);
        rise[i]*=Math.exp(-dt*(8+20*pressure));
      }
      const recharge=(1.89+24*rain*rain)/sr, feed=bow*(.38+.64*depth);
      const sprayLoss=(.36+1.8*(1-recirculate)**2+touch)/sr;
      const foamLoss=Math.exp(-51/sr),hissLoss=Math.exp(-25/sr);
      const tensionLoss=Math.exp(-68/sr),palmLoss=Math.exp(-(34+touch)/sr);
      const color=.61+.38*pressure;
      const tube=(1-rain)**4;
      const conduct=tube*(1+recirculate*2.8)*(1-.71*tide);
      const mix=wet*(.28+.47*rain+.52*tube);
      const dry=.89-(.32+.25*tube)*mix;
      let l=0,r=0;
      for(let j=0;j<n;j++){
        const white=noise();scratch+=noiseA*(white-scratch);slosh+=noiseB*(scratch-slosh);
        const friction=scratch-slosh;
        const thud=tau*root*pitch*(.53+.94*surge)/sr;
        heel-=thud*palm;
        palm+=thud*heel;
        heel*=palmLoss;palm*=palmLoss;
        surge*=tensionLoss;
        // A wet bow draws the meniscus out until it releases. Faster
        // strokes draw smaller, brighter beads. Pressure increases drag.
        neck+=(speed*17+4.2)*press*(1-damp)*(1+.43*murmur)/sr;
        if(neck>1+drag){
          neck=0;drag=.61*fizz()+.32*Math.cos(wave*2.24);
          const f=turn*(.59+.41*fizz());
          pinch(.107*f,place,.17+.34*speed+.23*fizz());
          spring+=.78*f*fizz();
          y[1]+=.028*f;
          y[3]+=.023*f;
          x[0]-=x[0]*f*.23;
          rip+=f*.105;
        }
        if(delay>0&&--delay<=0){
          pinch(load*(scoop?.124:.174),wetting,scoop?.46+.15*fizz():.095+.115*fizz());
          if(scoop)pinch(load*.15,wetting,.016);
          spring+=load*.59;
          y[2]+=.078*load;
        }
        if(density>.0001&&fizz()<density*124/sr-1)
          pinch(.055*Math.min(1,density)*(.71+.29*fizz()),wetting,.48+.4*fizz());
        density*=foamDrain;
        if(touch>8){density=0;delay=0}
        pull*=tensionRelease;
        rip*=neckLoss;
        splash*=foamDrain;
        const direct=palm+knock*white+roar*slosh+
          friction*(.054*bow*(.22+neck)+splash)+rip*slosh;
        knock*=knockLoss;roar*=hissLoss;
        l=direct;r=direct;
        for(let i=0;i<5;i++){
          const k=hz[i]*(1-sweep[i]);
          const loss=decay[i]*(1-touch/sr);
          const u=pulse[i]-k*ball[i],v=ball[i]+k*u;
          pulse[i]=u*loss;ball[i]=v*loss;
          sweep[i]*=shrink;
          l+=v*(1-side[i]);r+=v*(1+side[i]);
        }
        for(let i=0;i<N;i++){
          const u=x[i],v=y[i],e=u*u+v*v;
          const b=v+push[i]*v*(limit[i]-e)/(limit[i]+e+1e-8)+
            excite[i]*(friction+slosh*1.5)+rip*friction*.002/(1+i*.2);
          const a=u*co[i]+b*si[i];
          x[i]=a;y[i]=b*co[i]-u*si[i];
          l+=a*(1-pan[i]);r+=a*(1+pan[i]);
        }
        // Energy-controlled pinchoff. An empty chamber cannot self-start.
        spray+=sprayLoss*(feed+recirculate*.41*returning-spray);
        const fuel=spray/(.41+spray);
        charge+=recharge*fuel;
        if(charge>=target){
          charge-=target;target=.83+.32*dropNoise();
          index=(index+(dropNoise()>.33?5:1))%6;
          const mass=(1-tube)*fuel*(.27+.14*recirculate)/(1+2.1*rain**4);
          const load=Math.sqrt(1+27*(vel[index]**2+air[index]**2));
          vel[index]+=mass*(.74+.21*dropNoise())/load;
          rise[index]=1;tilt[index]=(-.27+.41*dropNoise())*color*(1-tube);
          foam+=mass*.12;
          spray*=.93+.064*recirculate;
        }
        column+=fundamental*(Math.abs((l+r)*.5)-column);
        let al=foam*friction,ar=al;
        foam*=foamLoss;
        for(let i=0;i<6;i++){
          // Pump each air column in proportion to the departing energy.
          // A discontinuous stream can no longer keep these vents open.
          const u=air[i],v=vel[i],e=u*u+v*v;
          const support=.125*Math.tanh(column*conduct*3.68*head[i]);
          const force=(51+45*speed)/sr*(support*support-e)/(support*support+e+1e-9);
          const driven=v+tube*(v*force+(l+r)*head[i]*18/sr);
          const a=u*ca[i]+driven*sa[i];
          air[i]=a;vel[i]=driven*ca[i]-u*sa[i];
          al+=a*(1.62-.25*i);ar+=a*(.38+.25*i);
        }
        returning+=.0008*(Math.min(.8,Math.abs(al+ar))-returning);

        L[j]=.82*Math.tanh((dry*l+mix*al)/.82);
        R[j]=.82*Math.tanh((dry*r+mix*ar)/.82);
      }
    }
    return {hit,process};
  }
  function draw(g,s,t,energy){
    const [tide,rain,p,recycle]=s.c, glow=Math.min(1,energy*1.65),active=s.wet*glow;
    const phase=t*tau*(.54+1.14*tide);
    function shape(fill,edge,width){
      if(fill){g.fillStyle=fill;g.fill()}
      if(edge){g.strokeStyle=edge;g.lineWidth=width;g.stroke()}
    }
    function box(x,y,w,h,r,fill,edge,width=1){
      g.beginPath();g.roundRect(x,y,w,h,r);shape(fill,edge,width);
    }
    function ellipse(x,y,a,b,fill,edge,width=1){
      g.beginPath();g.ellipse(x,y,a,b,0,0,tau);shape(fill,edge,width);
    }
    function metal(x,w){
      const lin=g.createLinearGradient(x,0,x+w,0);
      ['#301b1a','#bf7944','#ffe2ab','#bd8657','#60412f','#291c1d','#805340'].forEach((a,i)=>lin.addColorStop(i/6,a));return lin;
    }
    function bead(x,y,size){
      const a=g.createRadialGradient(x-size*.24,y-size*.31,0,x,y,size);
      a.addColorStop(0,'#eefffa');a.addColorStop(.26,'#56ebdf');a.addColorStop(.69,'#087089');a.addColorStop(1,'#94fff1');
      ellipse(x,y,size,size*1.06,a);
    }
    g.save();
    const shade=g.createRadialGradient(400,300,60,400,300,371);
    shade.addColorStop(0,'#165e63');shade.addColorStop(.55,'#0d3039');shade.addColorStop(1,'#0a161f');
    box(39,113,722,390,84,shade,'#79624a',6);
    box(48,122,704,372,78,null,'#63ebdd70',2);
    box(56,131,688,354,72,null,'#76d2d532');
    // A common copper return manifold runs behind the glass pressure cells.
    for(let i=0;i<6;i++){
      const x=152+i*99,lev=40+39*p,angle=t*(1+i*.12)+i;
      g.beginPath();g.moveTo(x,381);g.lineTo(x,223);g.bezierCurveTo(x,85,x-22,85,x-22,55+recycle*50);
      g.bezierCurveTo(x-22,32+recycle*40,x+22,32+recycle*40,x+22,55+recycle*50);
      g.bezierCurveTo(x+22,96,x+39,127,x+39,241);
      for(const [stroke,width] of [['#2c1e18',13],['#bd8558',9],['#563726',5],['#eac78c',1]])shape(null,stroke,width);
      box(x-37,145,74,112,23,'#0b2430','#6dc1c2',2);
      box(x-32,151,64,101,19,'#1c5460','#6ba9a1');
      box(x-27,246-lev,54,lev,14,'#08272d');
      ellipse(x,246-lev,26,5,'#5acac9','#a2e9d5');
      box(x-6,145,12,100-lev,3,metal(x-6,12));
      box(x-37,139,74,12,6,metal(x-37,74));
      for(let j=0;j<7;j++){
        const k=(t*(.16+recycle*.29)+.81*j+i*.43)%1;
        ellipse(x+16*Math.cos(angle+.95*j),240-k*(lev-9),2+j%3,2+j%3,null,'#cefffab3');
      }
      box(x-29,159,6,72,3,'#ffffff31');
      box(x-34,249,68,8,4,metal(x-34,68));
      const liquid=43+36*recycle+active*Math.sin(angle*3)*8;
      box(x-38,368,76,107,18,'#0c252f','#44868a',2);
      box(x-33,470-liquid,66,liquid,13,'#0f6771');
      ellipse(x,470-liquid,32,6,'#1a858a','#8bd4cb');
      const height=26+Math.sin(angle)*3;
      ellipse(x,448,25,height,'#0b3a46','#408e8e',2);
      for(let j=0;j<4;j++){
        const r=5+j*4+active*2*Math.sin(angle*7+j);
        ellipse(x,448,r,r,null,j%2?'#3da39d':'#729da1',2);
      }
      box(x-42,362,84,13,5,metal(x-42,84));
      box(x-29,380,5,76,3,'#e8fff72b');
      box(x-34,470,68,9,4,metal(x-34,68));
      for(let j=0;j<1+3*rain;j++){
        const k=(t*(.43+.81*rain)+i*.162+j*.21)%1;
        bead(x+5*Math.sin(i+3*k),314+44*k*k,1.4+active*(rain*4+3)*(1-k*.3));
      }
    }
    // Meniscus silhouette and two counter-travelling highlights.
    for(let layer=0;layer<5;layer++){
      g.beginPath();
      for(let i=0;i<=120;i++){
        const f=i/120,w=Math.sin(pi*f);
        const y=300+w*(22*active*tide*Math.sin(phase)*Math.cos(pi*f)+
          (3+10*glow)*Math.sin(12*f+t*8+layer*.47)+6*rain*Math.cos(57*f-7*t));
        if(!i)g.moveTo(100+600*f,y);
        else g.lineTo(100+600*f,y+(.5-layer*.25)*8);
      }
      shape(null,['#4fddd32a','#146374','#17bdbd','#61f5db','#effff8'][layer],[52,33,23,11,3][layer]);
    }
    for(let i=0;i<2;i++){
      const x=i?715:85;
      box(x-26,236,52,128,14,metal(x-26,52),'#dab38b',2);
      box(x-24,265,48,70,8,'#102c34','#553e2e',3);
      for(let j=0;j<3;j++){
        const r=18-5*j;
        ellipse(x,300,r,r,j===2?color:null,j===1?'#daae6e':'#47bfb7',2);
      }
      for(const y of [249,350])ellipse(x,y,4,4,'#522b16','#f4c984');
    }
    box(147,493,506,16,7,metal(147,506));
    for(let i=0;i<51;i++){
      const x=160+i*9.6;
      const h=i%5?5:11;
      box(x,518,2,h,1,i/50<p?'#79e6dc':'#395359');
    }
    g.restore();
  }
  register({id:'18',name:'Rainwire',color,root,pluck:'Pluck',
    description:'A suspended thread of liquid sheds beads into six tuned air pockets that sing as they fill and compress.',
    cue:'Slap the thread, then turn Pressure as the drops land. Hold the bow and raise Breakup for rain.',
    controls,scenes,create,draw});
})();

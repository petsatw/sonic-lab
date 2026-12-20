(() => {
  'use strict';
  const pi=Math.PI, tau=2*pi, root=176;
  const id='15', name='Iceland Spar', color='#9cdaff';
  const controls=[
    {name:'Cleavage',value:.63,hint:'Open the pitch fan from a unison to pure intervals, then beyond.'},
    {name:'Migration',value:.235,hint:'Pass vibration between neighboring facets more quickly.'},
    {name:'Twin',value:.31,hint:'Split the crystal into two images beating at different speeds.'},
    {name:'Afterglow',value:.49,hint:'Keep energy travelling after the bar has fallen silent.'}
  ];
  const scenes=[
    {name:'Milk quartz',c:[.003,.021,.025,.18]},
    {name:'Moving seam',c:[.63,.62,.03,.995]},
    {name:'Blue fracture',c:[1,.955,.79,.88]}
  ];
  // A free bar with narrow bevels. The split polarization at 2.75
  // rings above the fundamental, edge pressure adds shear and twist.
  const ratios=[1,1.0071,2.751,2.774,5.386,8.851,13.13,18.19,24.21,30.82,38.41,47.14,4.037,8.017,12.006,16.11,20.21,24.4];
  const shape=[.89,.16,.71,.18,.82,.97,.84,.79,.71,.62,.45,.26,.46,.41,.31,.27,.22,.18];
  const loss=[.73,1.36,.84,1.32,.86,1.1,1.22,1.46,2.16,2.81,4.12,5.3,1.33,1.94,2.75,3.62,5.88,7.32];
  const order=[1,1,2,2,3,4,5,6,7,8,9,10];
  const intervals=[1,.75,1.5,1.125,1.6875,1.25,1.875,2.5];
  const count=ratios.length, cells=intervals.length;
  const u=a=>.5+.5*a/pi;
  function profile(j,h,r){
    const w=2*r-1;
    if(j>=12)return Math.cos(pi*(j-11)*h)*(.18+1.26*w);
    const m=order[j],k=pi*(m+.5),z=h*k;
    // Free-end mode shape with decaying boundary terms at both ends.
    const f=(Math.cos(z)-Math.sin(z)+Math.exp(-z)+(m%2?1:-1)*Math.exp(z-k))*.59;
    if(j===0)return .39+.61*Math.abs(f);
    if(j===1||j===3)return f*(.66+.62*w);
    return f*(.87+.13*r);
  }
  function create(sr,seed){
    let word=(seed|0)||1;
    function noise(){word^=word<<13;word^=word>>>17;word^=word<<5;return word/2147483648}
    const vec=()=>new Float64Array(count);
    const x=vec(),y=vec(),cs=vec(),sn=vec(),contact=vec(),reach=vec(),friction=vec(),pan=vec();
    const highA=vec(),highB=vec(),a=vec(),b=vec(),turn=vec(),input=vec(),step=vec();
    const cx=vec(),cy=vec(),dx=vec(),dy=vec(),dc=vec(),ds=vec(),tc=vec(),ts=vec();
    cx.fill(1);dx.fill(1);
    for(let j=0;j<count;j++)pan[j]=.28*Math.sin(j*8.25+.17);
    const c=vec(),tone=vec();
    const width=Math.ceil(.075*sr),force=new Float32Array(width*(count+1));
    let read=0,bow=0,wet=0,damp=0,pitch=0,raw=0,grain=0,speed=.5,depth=.5,position=.5;
    let velvet=0,drag=0,gust=0,age=0,catchNoise=0,catchAge=0;
    let edgeX=1,edgeY=0,edgeRe=0,edgeIm=0;
    let time=0,last=0,port=.5,feed=0,grip=0;
    // The slower, wider slap meets the flexible mount again on rebound.
    function hit(v,angle,r,m,s){
      if(v<=0)return;
      const slap=m===1, h=u(angle), p=v*(.58+.42*v);
      port=h;
      for(let j=0;j<count;j++){
        const f=ratios[j];
        const hardness=slap?1/(1+(f/8)**2):1/Math.sqrt(1+(f/(21+20*v))**3);
        const mass=slap?(j>=12?3.14:j===1?2.15:1.44):1;
        const back=1/Math.sqrt(1+32*(x[j]*x[j]+y[j]*y[j]));
        tone[j]=p*(slap?.254:.194)*hardness*mass*shape[j]*profile(j,h,slap?(.05+.25*r):r)*back;
      }
      const n=Math.ceil(sr*(slap?.00131:.000133)*(1.14-.32*v));
      const skip=Math.floor(sr*(.008+.004*r));
      for(let i=0;i<n;i++){
        const k=((read+i)%width)*(count+1), k2=((read+i+skip)%width)*(count+1);
        const f=(1-Math.cos(tau*i/n))/n;
        for(let j=0;j<count;j++){
          force[k+j]+=tone[j]*f;
          if(slap)force[k2+j]-=tone[j]*f*.39;
        }
      }
      // The trailing nail or rebounding tip glances off the bevel.
      const delay=Math.round(sr*(slap?.012+.002*r:.0032+.0021*r));
      const short=Math.round(sr*.00011);
      for(let i=0;i<short;i++){
        const k=((read+i+delay)%width)*(count+1);
        for(let j=4;j<count;j++){
          force[k+j]+=(slap?.058:.038)*p*shape[j]*profile(j,Math.min(1,h+.026),1-r)/short;
        }
      }
      // Brief skitter on the hard surface. Each successive skid is
      // shorter. Only the high branches respond to these grazes.
      let offset=0;
      for(let t=0;t<5;t++){
        offset+=Math.round(sr*(.018+.005*noise())*(.76**t));
        const where=h+(.027+.018*r)*(1+t)*(h<.5?1:-1);
        const strength=p*(slap?.026:.12)*(.72**t);
        const k=((read+offset)%width)*(count+1);
        for(let j=5;j<12;j++)force[k+j]+=strength*shape[j]*profile(j,where,r);
        force[k+count]+=strength*.43;
      }
      const span=Math.floor((slap?.016:.0036)*sr);
      let muffle=0;
      for(let i=0;i<span;i++){
        const amp=1-i/span;
        muffle+=(slap?.21:.63)*(noise()-muffle);
        force[((read+i)%width)*(count+1)+count]+=amp*amp*muffle*p*(slap?.91:.22);
      }
    }
    function process(L,R,n,s){
      const first=pitch===0, blend=1-Math.exp(-n/(sr*.018));
      for(let j=0;j<4;j++)c[j]+= (first?1:blend)*(s.c[j]-c[j]);
      pitch+=(first?1:blend)*(s.pitch-pitch);
      speed+=blend*(s.rate-speed);depth+=blend*(s.radius-depth);
      position+=blend*(u(s.angle)-position);
      if(s.rub>0)port+=blend*(position-port);
      damp+=blend*(s.damp-damp);bow+=blend*(s.rub*(1-s.damp)-bow);
      if(first)wet=s.wet;
      wet+=blend*(s.wet-wet);
      const mute=damp*(s.cloth?3.3:63);
      const spread=c[0]/.63, exchange=(.27+21*c[1]*c[1])*Math.pow(1.03,spread);
      const drift=c[2]*c[2], fade=.128+5.7*(1-c[3])**2;
      const edgeAngle=tau*root*pitch*ratios[2]/sr,ec=Math.cos(edgeAngle),es=Math.sin(edgeAngle);
      const highRing=Math.exp(-(.52+fade*1.38+mute)/sr);
      const transfer=(2.6+1.41*fade+.28*exchange)/sr;
      const bloom=Math.min(1,1.32*c[0]);
      const alpha=Math.exp(-(fade+mute*(s.cloth?.37:.9))/sr);
      const drive=(1.01+fade*.98+exchange*.157)/sr;
      const dt=n/sr;
      if(s.rub>0)age+=dt;else age=0;
      gust+=(1-Math.exp(-dt*9))*(noise()-gust);
      const lean=.5+.5*Math.sin(3.31*time+1.2*Math.sin(1.14*time)+3*gust);
      const twang=bow*(.39+.61*speed)*(1+.24*gust+.14*(lean-.5)),rate=1-Math.exp(-1/(sr*.004));
      const edge=Math.abs(2*depth-1),bite=.8*Math.exp(-age*13);
      const driveSpeed=.026+.073*speed;
      const bristle=1-Math.exp(-tau*(1900+4700*speed)/sr);
      for(let j=0;j<count;j++){
        const freq=tau*root*pitch*ratios[j]*(1+bow*(.0016*gust+.00043*(lean-.5)))/sr;
        const d=Math.exp(-(loss[j]+mute*(1+(s.cloth?.85:.09)*j))/sr);
        cs[j]=d*Math.cos(freq);sn[j]=d*Math.sin(freq);
        const p=profile(j,position,depth);
        const w=.16+.84*Math.abs(p);
        const texture=j===0?.87:j===2?1.16:j>=12?(.11+edge*.89):(.49+.58*speed+.38*edge);
        contact[j]=shape[j]*p;
        friction[j]=twang*(62+112*w)*texture/(sr*(1+.093*j));
        const arch=j===0?1.34:j===2?.61+.65*lean:j===4?.25+.66*lean+.16*depth:j>=12?.52:.51+.23*edge;
        reach[j]=.0000004+(.229*twang*w*shape[j]*texture*arch)**2;
      }
      for(let j=0;j<cells;j++){
        const freq=tau*root*pitch*(j===0?1:intervals[j]**spread)/sr;
        const split=tau*(j===0?0:(.32+drift*(5+1.4*j)))/sr;
        dc[j]=Math.cos(freq);ds[j]=Math.sin(freq);
        tc[j]=Math.cos(split);ts[j]=Math.sin(split);
        const target=1/(1+2.1*(j-port*7)**2);
        step[j]=(target-input[j])/n;
        turn[j]=exchange*(.89+.19*Math.sin(j*1.94+time*.7))/sr;
      }
      time+=n/sr;
      for(let k=0;k<n;k++){
        const pos=read*(count+1);
        // One bow shoe sees the net surface velocity. Its adhesion rises
        // with slip, then falls as the hair breaks free. A broad noise
        // transient narrows to micro-slip as the bar grips the bow.
        raw+=bristle*(noise()-raw);
        grain+=rate*(raw-grain);
        velvet+=.063*(raw-velvet);
        const slip=(driveSpeed-drag)*24;
        const gripForce=slip/(1+slip*slip);
        grip+=rate*(gripForce-grip);
        if(++catchAge>sr*(.003+.014*(1-speed))){
          catchAge=0;
          catchNoise=Math.max(0,noise()-.47)*bow;
        }
        catchNoise*=1-520/sr;
        const grit=(raw-velvet)*twang*(bite+.048+.54*Math.abs(gripForce-grip)+1.4*catchNoise);
        const traction=twang*(gripForce-grip)*12/sr+grit*99/sr;
        const tap=force[pos+count]+grit*(.099+.116*edge);
        force[pos+count]=0;
        let left=tap,right=tap;
        drag=0;
        for(let j=0;j<count;j++){
          const q=x[j],v=y[j],e=q*q+v*v;
          const z=v+force[pos+j]+contact[j]*traction+v*friction[j]*(reach[j]-e)/(reach[j]+e);
          force[pos+j]=0;
          x[j]=q*cs[j]-z*sn[j];y[j]=q*sn[j]+z*cs[j];
          drag+=contact[j]*y[j];
          left+=x[j]*(1-pan[j]);right+=x[j]*(1+pan[j]);
        }
        if(++read===width)read=0;
        // Strip the carrier. Move complex amplitude between linked facets
        // before the two images project it onto their own pitch axes.
        const re=x[0]*cx[0]+y[0]*cy[0], im=y[0]*cx[0]-x[0]*cy[0];
        feed+=rate*(re-feed);last+=rate*(im-last);
        // The higher bending branch sends a second, faster wave from
        // the opposite end of the crystal. Its reflected light is heard
        // one octave above each primary facet, two at wide cleavage.
        edgeRe+=rate*(x[2]*edgeX+y[2]*edgeY-edgeRe);
        edgeIm+=rate*(y[2]*edgeX-x[2]*edgeY-edgeIm);
        const ex=edgeX;
        edgeX=ex*ec-edgeY*es;edgeY=edgeY*ec+ex*es;
        let near=0,far=0;
        for(let j=0;j<cells;j++){
          input[j]+=step[j];
          const q=a[j],v=b[j],w=input[j]*drive;
          const f=j===0?0:turn[j-1],r=j===cells-1?0:turn[j];
          const load=alpha-.00002*(q*q+v*v);
          a[j]=q*load+w*feed+(j?f*a[j-1]:0)-(r?r*a[j+1]:0);
          b[j]=v*load+w*last+(j?f*b[j-1]:0)-(r?r*b[j+1]:0);
          const h=highA[j],i=highB[j],m=input[cells-1-j]*transfer;
          const drain=highRing-.00005*(h*h+i*i);
          highA[j]=h*drain+m*edgeRe-1.85*((j?f*highA[j-1]:0)-(r?r*highA[j+1]:0));
          highB[j]=i*drain+m*edgeIm-1.85*((j?f*highB[j-1]:0)-(r?r*highB[j+1]:0));
          const l=cx[j],d=dx[j];
          cx[j]=l*dc[j]-cy[j]*ds[j];cy[j]=cy[j]*dc[j]+l*ds[j];
          dx[j]=d*tc[j]-dy[j]*ts[j];dy[j]=dy[j]*tc[j]+d*ts[j];
          const even=(q*cx[j]-v*cy[j])*dx[j],odd=(q*cy[j]+v*cx[j])*dy[j];
          const cos2=cx[j]*cx[j]-cy[j]*cy[j],sin2=2*cx[j]*cy[j];
          const higher=(h*cos2-i*sin2);
          const shine=higher*dx[j]-(h*sin2+i*cos2)*dy[j];
          const shard=(higher*cos2-(h*sin2+i*cos2)*sin2)*drift;
          const crystal=(.2+.92*bloom)*(shine+.78*shard);
          const bias=(j-3.5)*.12;
          near+=crystal*(1+bias);far+=crystal*(1-bias);
          near+=(even-odd)*(1-bias);far+=(even+odd)*(1+bias);
        }
        const body=.92-(.39+.17*bloom)*wet;
        L[k]=.92*Math.tanh((left*body+near*wet*.935)/.92);
        R[k]=.92*Math.tanh((right*body+far*wet*.935)/.92);
      }
    }
    return {hit,process};
  }
  function draw(g,s,t,energy){
    g.save();
    const [spread,migration,twin,glow]=s.c, amp=energy*s.wet;
    function polygon(points,fill,stroke,line=1){
      g.beginPath();g.moveTo(points[0],points[1]);
      for(let j=2;j<points.length;j+=2)g.lineTo(points[j],points[j+1]);
      g.closePath();
      if(fill){g.fillStyle=fill;g.fill()}
      if(stroke){g.lineWidth=line;g.strokeStyle=stroke;g.stroke()}
    }
    function gradient(ax,ay,bx,by,...stops){
      const d=g.createLinearGradient(ax,ay,bx,by);
      stops.forEach((hex,i)=>d.addColorStop(i/(stops.length-1),hex));
      return d;
    }
    function light(x,y,r,hue,power){
      const d=g.createRadialGradient(x,y,0,x,y,r);
      d.addColorStop(0,hue);d.addColorStop(1,'#153b6000');
      g.save();g.globalAlpha=power;g.fillStyle=d;g.fillRect(x-r,y-r,2*r,2*r);g.restore();
    }
    const cage=[24,269,120,104,265,54,556,54,686,92,776,268,776,338,681,500,559,548,244,548,116,490,24,338];
    polygon(cage,gradient(0,40,0,540,'#101a26','#18283e','#142c44','#171d30','#10141b'),'#445668',3);
    g.save();g.translate(400,300);g.scale(.973,.966);g.translate(-400,-300);
    polygon(cage,null,'#92bcc674',1.5);g.restore();
    light(400,300,280,'#367eaf',.22+.63*amp);
    const wave=t*(.54+3.2*migration);
    for(let row=0;row<2;row++){
      g.save();if(row){g.translate(0,600);g.scale(1,-1)}
      for(let j=0;j<8;j++){
        const h=116+81*j;
        const a=(j-3.5)/3.5;
        const height=115-51*a*a+32*spread*Math.sin(.61+j*2.44);
        const charge=(.5+.5*Math.cos(wave-1.37*j+row*.83))**3;
        const sparkle=amp*(.25+.75*charge);
        const y=244-12*charge*amp;
        const u=8+7*spread;
        g.save();g.translate(h,y);g.rotate(-.105*a-.14*spread*a+.027*charge*amp);
        polygon([-11,-5,-8,47,10,47,13,-5],'#293843','#789da1');
        polygon([-34,-9,-30,-29,30,-29,34,-9],'#577282','#b8c8d7');
        const wall=gradient(-38,-height,34,0,'#c8f3fd','#3c689e','#455e96','#203249','#76a1c0');
        polygon([-35,-25,-27,-height+12,13,-height-u,35,-height+19,29,-28,-11,-11],wall,'#98c2e6',1.35);
        polygon([-27,-height+12,13,-height-u,35,-height+19,-10,-height+33],'#d9f8ff77','#d3e3fc89');
        polygon([-27,-height+12,-10,-height+33,-11,-11,-35,-25],'#283974aa','#73b2e480');
        polygon([-10,-height+33,35,-height+19,29,-28,-11,-11],row?'#f1b2ff22':'#83ebff22','#c2d2f788');
        for(let k=0;k<5;k++){
          const z=-height+31+k*(height-52)/5;
          polygon([-26,z+4,-12,z+13,27,z+1,27,z+2,-12,z+14,-26,z+5],'#d9f9ff36');
        }
        g.save();g.globalCompositeOperation='screen';
        g.globalAlpha=.13+.35*twin+.24*sparkle;
        g.translate((row?-1:1)*(4+17*twin),-7*twin);
        polygon([-22,-28,-18,-height+17,11,-height-8,26,-height+22,19,-35,-7,-20],null,row?'#ffc3ea':'#57fff1',2);
        g.restore();
        light(0,-height*.55,61+glow*45,row?'#c490ff':'#74fff8',.05+.92*sparkle);
        g.restore();
      }
      g.restore();
    }
    for(const h of [110,690]){
      polygon([h-35,239,h+12,209,h+28,236,h+28,371,h-10,392,h-34,353],
        gradient(h-35,0,h+28,0,'#49617d','#111923','#1b2a39','#6d8491'),'#8997ac',2);
      for(const y of [238,360]){
        g.beginPath();g.arc(h-9,y,6,0,tau);g.fillStyle='#151921';g.fill();g.strokeStyle='#afbdce';g.stroke();
      }
    }
    g.translate(0,energy*1.6*Math.sin(45*t));
    polygon([83,288,117,253,671,253,717,283,698,332,655,350,123,350,83,320],
      gradient(0,253,0,350,'#c8f7ff','#4b90b5','#356b9d','#213858','#305779'),'#c4ecff',2.2);
    polygon([83,288,117,253,671,253,717,283,639,273,173,273],'#dff7ff88','#cfe6ff91');
    polygon([83,320,121,303,664,304,698,332,655,350,123,350],'#171b4f55','#daedff56');
    polygon([83,288,173,273,121,303,83,320],'#aedcfa55','#daedff95');
    polygon([717,283,639,273,664,304,698,332],'#daeefa62','#b5d7fc89');
    for(let j=0;j<20;j++){
      const x=136+26*j,y=282+14*Math.sin(j*2.39);
      const dx=31+28*Math.cos(.78*j);
      polygon([x,258,x+dx,y,x-9,340,x-3,321,x+dx-2,y],'#edfcff33');
    }
    for(let k=0;k<4;k++){
      g.beginPath();
      for(let j=0;j<=100;j++){
        const y=289+6*k+energy*(4+3*k)*Math.sin(j*.063*(k+2)+t*9)*Math.sin(j*pi/100);
        if(j===0)g.moveTo(100,y);else g.lineTo(100+6*j,y);
      }
      g.strokeStyle=k%2?'#78feffaf':'#f7d2ff9e';g.lineWidth=1.5;g.stroke();
    }
    if(s.rub)light(100+600*u(s.angle),274+s.radius*48,86,'#e8fcff',.35+.62*s.rub);
    g.restore();
  }
  register({id,name,color,root,create,draw,controls,scenes,pluck:'Strike',
    description:'A quartz bar drives eight calcite twins that carry vibration sideways and refract each note into a stereo pair.',
    cue:'Strike near the left end, raise Migration and open Cleavage while the afterglow travels.'});
})();

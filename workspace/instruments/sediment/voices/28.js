// Winter Bloom | facets coalesce along a branching supersaturated seam.
(()=>{
  const tau=2*Math.PI, clamp=x=>Math.max(0,Math.min(1,x));
  function create(sr,seed){
    let rng=seed|1;
    function rnd(){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return (rng>>>0)/4294967296}
    const ticks=[352,396,440,528,594,660,792,880,990,1056,1320,1584,1760,2112];
    const crystals=Array.from({length:34},()=>({u:0,v:0,a:0,b:0,att:0,mix:0,p:0,tail:0}));
    let ii=0,amp=0,clock=0,x=.37,d=.6,q=.5,pitch=1,sprout=0,crack=0,edge=.3,dist=0,fracture=0,walk=.4,ring=0;
    const c=new Float64Array(4),roots=[88,132,176,220,264,352,440,528,660,792],alt=[1,.89,1.25,1.2,1.111,1,1.333,1.25,1.2,1.111];
    const bed=roots.map((f,i)=>({a:0,b:0,p:0,q:0,t:f,l:.25+.73*((i*5)%11)/10,g:0,hit:0}));
    const pole=Math.exp(-1/(sr*.038));
    let wet=-1,grain=0,lp=0,grainTone=0;
    function transmit(at,v){
      for(let i=0;i<bed.length;i++){const b=bed[i];
        const m=Math.abs(at-i/10);
        b.hit+=v*(i%2?1:-1)*(.12+Math.exp(-m*5))/(1+2.6*(b.a*b.a+b.b*b.b));
      }
    }
    function crystal(hz,u,p,life,soft){
      const m=crystals[ii++%crystals.length];
      const w=tau*Math.min(sr*.41,hz*pitch)/sr,r=Math.exp(-1/(life*sr));
      // Begin from current displacement so a crowded lattice can keep growing.
      m.tail+=m.u*(1-m.mix);m.u=0;m.v=0;
      m.a=Math.cos(w)*r;m.b=Math.sin(w)*r;
      m.v+=u*(rnd()>.5?1:-1);
      m.att=Math.exp(-1/(soft*sr));m.mix=1;m.p=p;
    }
    function split(xx,y,f,hard){
      const pos=clamp(xx+(rnd()-.5)*(.08+.37*y));
      const idx=Math.min(ticks.length-1,Math.floor(pos*11+2*rnd()));
      const hz=ticks[idx]*(1+(rnd()-.5)*(.003+.014*y));
      const amp=f*(.25+.91*rnd())*Math.sqrt(660/hz),life=.54-.29*hard+.25*y;
      transmit(pos,amp*(hard?.64:.41));
      grain+=amp*(hard?1.15:.57);
      crystal(hz,amp,pos,life,hard?.00045:.038);
      crystal(hz*(hard?2.724:2.007),amp*(hard?.45:.24),1-pos,life*.44,.002);
      if(hard)crystal(hz*(2.74+rnd()*.87),amp*.29,pos,.034,.00022);
      else crystal(hz*.499,amp*.45,pos,.714,.086);
    }
    function hit(v,a,r,m,s){
      edge=clamp(.5+a/tau);dist=r;pitch=s.pitch;fracture=0;
      const f=v*(1-s.damp);
      if(m){
        crack=clamp(crack+f);split(edge,r,f*.35,1);split(.08+.84*edge,r,f*.15,1)
      }else{
        sprout=clamp(sprout+f);split(edge,r,f*.37,0)
      }
    }
    const step=1/sr;
    function process(L,R,n,s){
      let dt=n*step,k=1-Math.exp(-dt*34);
      const fade=1-s.damp*(s.cloth?.73:1),loss=Math.exp(-s.damp*(s.cloth?6:73)*step);
      amp+=k*(s.rub*fade-amp);q+=k*(s.rate-q);d+=k*(s.radius-d);x+=k*(clamp(.5+s.angle/tau)-x);
      pitch=s.pitch;
      const smooth=wet<0?1:1-Math.exp(-dt*8);
      for(let i=0;i<4;i++)c[i]+=smooth*(s.c[i]-c[i]);
      wet+=smooth*(s.wet-wet);
      const [salt,cut,glint,age]=c;
      for(let i=0;i<bed.length;i++){
        const b=bed[i],w=tau*b.t*pitch/sr;
        const freq=w*(1+(alt[i]-1)*cut)*(.75+1.25*(1-salt)**2);
        const decay=Math.exp(-step*(.73+.12*i)/(.16+2.48*age*age));
        b.p=Math.cos(freq)*decay;b.q=Math.sin(freq)*decay;
        b.g=(.23+salt*1.07)*Math.exp(-.28*i)+(.03+.87*glint)*Math.exp(-.1*(i-7)**2);
      }
      for(let j=0;j<n;j++){
        ring+=step;
        sprout*=1-step*(2.74+s.damp*40);crack*=1-step*(4.2+s.damp*40);
        clock+=step*(amp*(2.1+27*q*q)+sprout*25+crack*142);
        if(clock>=1&&amp+sprout+crack>1e-7){
          clock-=.084+2.33*rnd()**2;
          walk+=(rnd()-.5)*.72;walk-=Math.floor(walk);
          const f=amp+crack+sprout;
          const hard=rnd()*f<crack+amp*(.06+.39*d*d);
          fracture+=.059;
          const at=(amp*(x+d*.24*(walk-.5)+.077*Math.sin(ring*1.4))+
            (crack+sprout)*(edge+(dist-.5)*fracture))/f;
          split(at,d,.164*Math.min(1,f)/(.91+.61*q),hard);
        }
        let l=0,r=0;
        for(let i=0;i<crystals.length;i++){
          const m=crystals[i],u=m.u;
          m.u=(u*m.a-m.v*m.b)*loss;
          m.v=(m.v*m.a+u*m.b)*loss;
          m.mix*=m.att;
          const y=m.u*(1-m.mix)+m.tail;m.tail*=.93;
          l+=y*(1.19-.67*m.p);r+=y*(.52+.67*m.p);
        }
        let ll=0,rr=0;
        const dry=1-.81*wet*salt;
        for(let i=0;i<bed.length;i++){
          const b=bed[i],a=b.a;
          b.a=loss*(a*b.p-b.b*b.q);
          b.b=loss*(b.b*b.p+a*b.q+b.hit);b.hit=0;
          const cube=b.a*b.g;ll+=cube*b.l;rr+=cube*(1.27-b.l);
        }
        grain*=pole*loss;
        const sand=(rnd()-.5)*grain;
        lp+=.53*(sand-lp);grainTone+=.2*(lp-grainTone);
        const grit=lp-grainTone;
        L[j]=.9*Math.tanh(dry*(1.14*l+grit)+wet*1.2*ll);
        R[j]=.9*Math.tanh(dry*(1.14*r+grit)+wet*1.2*rr);
      }
    }
    return {hit,process}
  }
  function draw(g,s,t,E){
    const [salt,cut,glint,age]=s.c,center=400+s.angle/tau*600;
    const k=s.rub*(1-s.damp),phase=t*(.15+s.rate),tide=375-salt*126;
    function poly(coords,color,stroke,width=1){
      g.beginPath();g.moveTo(coords[0],coords[1]);
      for(let i=2;i<coords.length;i+=2)g.lineTo(coords[i],coords[i+1]);
      g.closePath();g.fillStyle=color;g.fill();
      if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke()}
    }
    function cube(x,y,r,a,shade){
      g.save();g.translate(x,y);g.rotate(a);
      const h=.54*r;
      poly([-r,0,0,-h,r,0,0,h],shade?'#eccdf9':'#ebfdff','#fce4ff');
      poly([-r,0,0,h,0,h+r,-r,r],shade?'#af7bad':'#6b9ab9','#d1e6ff');
      poly([r,0,0,h,0,h+r,r,r],shade?'#674084':'#385379','#ac8cc9');
      if(r>13){
        poly([0,-h*.63,r*.62,0,0,h*.63,-r*.62,0],'#8474c35c','#fff8');
        poly([0,h*.3,r*.68,-.08*r,r*.24,h*.11,0,-h*.26],'#ffffff');
        poly([0,h,r*.48,h*.54,r*.26,r*.98],'#e7c2ff40')
      }
      g.restore()
    }
    g.save();
    const sky=g.createRadialGradient(400,295,15,400,295,390);
    sky.addColorStop(0,'#544872');sky.addColorStop(1,'#10151b');
    g.fillStyle=sky;g.fillRect(0,0,800,600);
    const frame=[48,291,151,142,338,82,595,114,748,245,759,342,627,452,401,524,166,470,72,381];
    poly(frame,'#65487842','#dba5eb',2);g.clip();
    for(let j=0;j<frame.length;j+=2){
      const p=(j+2)%frame.length;
      poly([frame[j],frame[j+1],frame[p],frame[p+1],400+Math.sin(j)*103,302+Math.cos(j)*90],j%4?'#ecd9ff12':'#1b3d5d1c','#c2cdfd33')
    }
    for(let i=0;i<42;i++){
      const x=76+i*16,r=12+13*(.5+.5*Math.sin(i*7.38));
      g.globalAlpha=.24+.26*age;
      cube(x,205+Math.cos(i*1.8)*40,r,.75*cut+Math.sin(i),i%3);
      cube(x,435+Math.sin(i*7.5)*33,r+.2*r*age,-.6*cut+Math.cos(i*7),i%2)
    }
    g.globalAlpha=1;
    const fluid=g.createLinearGradient(0,tide,0,524);
    fluid.addColorStop(0,'#76cde14a');fluid.addColorStop(1,'#192950af');g.fillStyle=fluid;
    g.fillRect(30,tide,740,340);g.fillStyle='#b1edf9ab';g.fillRect(30,tide,740,2);
    for(let i=0;i<26;i++){
      const x=83+i*25,y=296+Math.sin(i*.64)*22;
      const e=Math.exp(-Math.abs(x-center)/64)*k;
      const height=(31+Math.sin(i*9.7)*19+e*50)*(1+E*.25);
      for(let j=0;j<4;j++){
        const a=j*1.95+i*.94,r=height*(j===0?.21:.64);
        const xx=x+Math.sin(a)*r,yy=y+Math.cos(a)*r;
        cube(xx,yy,9+6*Math.cos(i*1.5+j*.88)+7*e,.2*Math.cos(i*2+j)+.38*e*Math.sin(a+t),i%4)
      }
      cube(x,y,18+e*10+Math.sin(i*2.35)*6,.18*Math.sin(i*.48+phase*.17),i%5!==0);
      if(e+E>.12)for(let j=0;j<5;j++){
        const v=(phase*.61+.19*j+.38*i)%1,h=(e+E*.48)*v;
        cube(x+Math.sin(i+j+phase)*h*56,y-h*(79+59*s.radius),2.2*(1-v)+.65,v*4,j%2)
      }
    }
    for(let i=0;i<93;i++){
      const x=400+325*Math.cos(i*1.74),y=306+180*Math.sin(i*7.82),r=1+3*glint;
      g.globalAlpha=(.24+glint*.5)*(.5+.5*Math.cos(i*8+t*1.51));
      poly([x-r,y,x-.51,y-.51,x,y-r*2,x+.51,y-.51,x+r,y,x+.51,y+.51,x,y+2*r,x-.51,y+.51],'#fff')
    }
    g.restore()
  }

  register({id:'28',root:440,name:'Winter Bloom',color:'#e0c3fd',create,draw,
    description:'A tide of salt branches into brittle cubes. Beneath the seam, a second lattice answers in lower registers.',
    cue:'Hold Grow with slow Feed. Move up for sparse, soft facets and drag down to hear corners break.',
    axes:['Stress','Feed','Seam','Defects'],actions:['Seed','Shatter','Grow','Flood','Mist'],
    path:[[0,.18,.13,.33,.19],[.25,.38,.07,.75,.29],[.54,.79,.85,.72,.66],[.63,.67,.97,.87,.92],[.94,.19,.15,.41,.21],[1,.16,.08,.17,.12]],
    controls:[{name:'Brine',value:.37,hint:'Lower the secondary crystal bed into the mother liquor.'},
      {name:'Cleavage',value:.18,hint:'Select the cut that determines the chord of the large buried cubes.'},
      {name:'Clarity',value:.57,hint:'Let the high overtones escape through a thinning crust.'},
      {name:'Age',value:.61,hint:'Grow longer lived ringing faces in the lower bed.'}],
    scenes:[{name:'Violet roof',c:[.04,.84,.94,.23]},{name:'Mother liquor',c:[.97,.42,.09,.92]},{name:'Octahedron',c:[.54,.03,.64,.83]}]})
})();

// Underburden | a hanging wall shears over an instrumented drift
(()=>{
  const tau=2*Math.PI,sat=x=>Math.max(0,Math.min(1,x));
  function create(sr,seed){
    let rand=seed|1;
    function noise(){rand^=rand<<13;rand^=rand>>>17;rand^=rand<<5;return rand/2147483648}
    const inv=1/sr;
    let f=0,x=.37,y=.64,vel=.5,drift=0,fall=0,rubble=0,thump=0,hammer=0,where=.4,mass=.4,quake=0,jolt=0;
    let scrape=0,fast=0,pop=0,dust=0,grind=0,stress=0,drag=0,clock=0,len=0,direction=0,cut=0;
    const freq=[44,65.85,88,106,137,173,218,292,367,495,719,1100,1442,2238,3521];
    const ripples=freq.map((hz,i)=>({hz,o:0,v:0,step:0,loss:0,level:0,hit:0,pan:.46*Math.cos(2.57*i),pos:((9*i)%16)/16}));
    const hitDrop=Math.exp(-inv*93),edgeDrop=Math.exp(-inv*220),gritDrop=Math.exp(-inv*35);
    let wet=-1,ptr=0,depth=-1,screen=1,dcL=0,dcR=0,braced=false;
    const width=Math.ceil(sr*.79),c=new Float64Array(4),ramp=1-Math.exp(-inv*49);
    const gallery=[.29,.57,.91].map(r=>({r,wave:new Float32Array(width),lp:0,return:0,delta:0,offset:0}));
    const truss=[110,164.7,220.6,327,548,779,1129,1480].map((f,i)=>({f,v:0,u:0,hz:0,loss:0,pan:Math.sin(i*6.91)}));
    function hit(v,a,r,m,s){
      const power=v*(1-s.damp);
      where=sat(.5+a/tau);mass=r;
      if(m){
        quake=sat(quake+power);jolt+=power*.57;hammer+=power*.17;
        stress+=power*.43;direction=where<.5?1:-1;len=0;
      }else{
        fall=sat(fall+power);rubble+=power*.34;hammer+=power*.86;
        for(let i=3;i<15;i++){
          const b=ripples[i];
          b.hit+=power*Math.exp(-5*Math.abs(b.pos-where))*(.42+noise()*.52)*.92
        }
      }
    }
    function process(L,R,n,s){
      const dt=n*inv,k=1-Math.exp(-dt*28),brake=s.damp*(s.cloth?.52:1);
      const dx=sat(.5+s.angle/tau)-x;
      f+=k*(s.rub*(1-brake)-f);x+=k*dx;y+=k*(s.radius-y);vel+=k*(s.rate-vel);
      drift+=k*(Math.min(1,Math.abs(dx)*6)-drift);
      const zone=x*(1-fall)*(1-quake)+where*fall*(1-quake)+sat(where+len*direction)*quake;
      const weight=y+(mass-y)*Math.max(quake,fall);
      const movement=f*(.24+.67*vel+.37*drift);
      const release=Math.exp(-inv*(.85+2.17*vel+brake*49)),bleed=Math.exp(-inv*(1.37+brake*55));
      const crumble=Math.exp(-inv*(3.8+brake*48));
      const gain=1-brake,baseMass=.032*Math.min(1,s.pitch);
      for(let i=0;i<15;i++){
        const o=ripples[i],hz=o.hz*s.pitch*(1+.02*quake+(zone-.5)*(i<3?.017:.112));
        o.step=2*Math.sin(Math.PI*hz*inv);
        o.loss=Math.exp(-inv*(brake*148+2.3+.047*hz));
        o.level=(.15+Math.exp(-5.8*Math.abs(o.pos-zone)))*(i<5?.22+.89*weight:1.02-.63*weight)
      }
      const change=wet<0?1:1-Math.exp(-dt*7);
      wet+=change*(s.wet-wet);
      for(let i=0;i<4;i++)c[i]+=change*(s.c[i]-c[i]);
      const [shaft,struts,water,roof]=c,lop=1-Math.exp(-tau*(84+6350*(1-water)**3)*inv);
      for(let h=0;h<3;h++){
        const b=gallery[h],goal=sr*(.015+(.044+.78*shaft*shaft)*b.r);
        if(depth<0)b.offset=goal;
        b.delta=(goal-b.offset)/n
      }
      // Drain the gallery only after the damper has silenced the mouth,
      // so releasing Brace cannot reveal an old, long-path pressure wave.
      if(!braced&&gain===0&&screen<.01){
        for(const b of gallery){b.wave.fill(0);b.lp=0;b.return=0}
        braced=true;
      }
      if(gain>0)braced=false;
      depth=shaft;
      const decay=.096+roof*.733;
      for(let h=0;h<8;h++){
        const b=truss[h];b.hz=2*Math.sin(Math.PI*b.f*s.pitch*inv);
        b.loss=Math.exp(-(3.7+5.8*(1-roof)+.008*b.f+brake*115)*inv)
      }
      for(let j=0;j<n;j++){
        quake*=release;fall*=bleed;thump*=crumble;len+=inv*(.44+.76*vel);
        stress+=inv*movement*(1.1+2.83*weight);stress*=1-brake*inv*26;
        if(stress>1){
          stress=.15+.26*noise();
          jolt+=.115*f*weight;thump+=.34*f;rubble+=f*.115;
        }
        const force=Math.min(1.04,movement+.89*quake+.43*fall);
        clock+=inv*(force*(22+156*(1-weight))+thump*113);
        if(clock>=1){
          clock-=.14+1.94*Math.abs(noise());
          pop+=noise()*force*.56;
          rubble+=.065*Math.abs(noise())*force;
          const b=ripples[3+Math.floor(11*Math.abs(noise()))];
          b.hit+=.159*(1+noise())*force*(1.18-.72*weight);
        }
        const crack=noise();
        dust+=.21*(crack-dust);fast+=.047*(dust-fast);
        grind+=.0053*(fast-grind);scrape+=.0014*(grind-scrape);
        const friction=(grind-scrape)*force*1.4+(fast-grind)*(.34*rubble+.061*force);
        const deep=(jolt+thump*.11+friction)*gain;
        const high=(hammer+pop+(crack-dust)*rubble*.93+(dust-fast)*force*.14)*gain;
        drag+=.032*(deep-drag);cut+=.008*(drag-cut);
        let l=0,r=0;
        for(let i=0;i<15;i++){
          const o=ripples[i];
          const val=i<5?(drag-cut)*baseMass:(high*.034+friction*.031);
          o.v=(o.v-o.step*o.o+val*o.level+o.hit)*o.loss;
          o.o+=o.v*o.step;o.hit=0;
          const w=o.o*(i<5?.54:i<9?.22:.172);
          l+=w*(1+o.pan);r+=w*(1-o.pan)
        }
        jolt*=hitDrop;pop*=edgeDrop;hammer*=edgeDrop;rubble*=gritDrop;
        const body=high*.21+friction*.39;
        // The crown and rails bend when the incident wave exceeds their clearance.
        const mid=.5*(l+r)+body,deflection=Math.tanh(11*mid),spring=deflection*deflection;
        let strutL=0,strutR=0;
        for(let h=0;h<8;h++){
          const b=truss[h];
          b.v=b.loss*(b.v-b.hz*b.u+.00031*(deflection*spring+high*.86)*(h%2?1:-1));
          b.u+=b.v*b.hz;
          strutL+=b.u*(.8+.51*b.pan);strutR+=b.u*(.8-.51*b.pan);
        }
        screen+=ramp*(gain-screen);
        let echoL=0,echoR=0;
        for(let h=0;h<3;h++){
          const b=gallery[h];
          b.offset+=b.delta;
          let p=ptr-b.offset;if(p<0)p+=width;
          const idx=p|0,raw=b.wave[idx]+(p-idx)*(b.wave[idx+1===width?0:idx+1]-b.wave[idx]);
          b.lp+=lop*(raw-b.lp);b.return=b.lp*screen;
          echoL+=b.return*(1-h*.43);echoR+=b.return*(.14+h*.43)
        }
        for(let h=0;h<3;h++){
          const b=gallery[h];
          b.wave[ptr]=screen*Math.tanh(.56*mid+.72*struts*(h%2?strutR:strutL)+
            decay*(.71*gallery[(h+1)%3].return-.29*gallery[(h+2)%3].return))
        }
        if(++ptr===width)ptr=0;
        const close=1-.43*wet,iron=1.12*struts;
        const outL=close*(l+body)+wet*(.76*echoL+iron*strutL);
        const outR=close*(r+body)+wet*(.76*echoR+iron*strutR);
        dcL+=inv*69*(outL-dcL);dcR+=inv*69*(outR-dcR);
        L[j]=.88*Math.tanh(screen*(outL-dcL));R[j]=.88*Math.tanh(screen*(outR-dcR));
      }
    }
    return {hit,process}
  }
  function draw(g,s,t,E){
    const [shaft,struts,water,roof]=s.c,travel=t*(.055+.48*s.rate);
    const face=400+600*s.angle/tau,motion=s.rub*(1-s.damp);
    const poly=(p,c,b)=>{g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.closePath();g.fillStyle=c;g.fill();if(b){g.strokeStyle=b;g.lineWidth=1;g.stroke()}};
    function line(x,y,X,Y,c,w=1){g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.strokeStyle=c;g.lineWidth=w;g.stroke()}
    function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
    const map=(u,i)=>Math.sin(u*2.67+i*47.8)*4.2+Math.sin(u*.8+i)*7.6-14*Math.sin(u*.24+i*.23);
    g.save();g.lineJoin='round';
    const back=g.createLinearGradient(0,0,0,600);back.addColorStop(0,'#10151b');back.addColorStop(.45,'#453533');back.addColorStop(1,'#10151b');
    rect(0,0,800,600,back);
    const layers=['#222933','#35383c','#623629','#3b302a','#a16040','#53362a','#3b3231','#674937','#9b6443','#bd8f55'];
    for(let k=0;k<10;k++){
      const top=44+26*k+roof*10;
      let p=[];
      for(let i=0;i<=40;i++){
        const x=i*20;
        p.push(x,top+map(i,k)+Math.sin(x*.01)*12+(i>19?21*roof:-2)-E*8*Math.sin(x*.033+t*13));
      }
      const q=p.slice();q.push(800,380,0,380);
      poly(q,layers[k],'#151f27');
      for(let j=0;j<39;j+=2)line(p[j*2],p[2*j+1]+3,p[2*j+2],p[2*j+3]+3,'#f8b17e48',2);
    }
    poly([356,34,326,98,393,157,364,215,414,260,366,355,395,313,424+12*roof,255,379,213,403,155,334,96],'#12131a');
    const glow=g.createRadialGradient(face,282,2,face,282,167);
    glow.addColorStop(0,'rgba(255,179,98,'+Math.min(.9,.22+E*.5+motion*.39)+')');glow.addColorStop(1,'#fb842000');
    rect(0,82,800,390,glow);
    rect(0,342,800,118,'#0e1218');
    for(let h=0;h<3;h++){
      const x=144+h*257;
      for(let j=0;j<7;j++){
        const r=1-j*.12,y=352+j*(3+3.9*shaft),w=97*r;
        const a=x-w,b=x+w;
        line(a,450,a,y,'#242a2d',7*r);line(a,y,b,y,'#242a2d',7*r);line(b,y,b,450,'#242a2d',7*r);
        line(a,y,b,y,'#b5936860',2*r);line(a,y+17*r,a+21*r,y,'#8d674b',4*r);line(b,y+17*r,b-21*r,y,'#8d674b',4*r);
        if(j<3)line(b-3*r,y,b-3*r,449,'#ae8a6360',2);
        const warm=.1+struts*.52+.32*E;
        rect(x-3*r,y,7*r,5*r,'rgba(255,203,123,'+warm+')');
      }
      line(x-15,400,x-72,463,'#8d7767',2);line(x+15,400,x+72,463,'#8d7767',2)
    }
    rect(0,456,800,5,'#463f37');
    for(let i=0;i<142;i++){
      const x=3+i*5.61,hot=Math.exp(-Math.abs(face-x)/90)*(E+motion);
      const z=(i*.617+travel)%1;
      const y=335+14*Math.sin(i*3.1)-31*Math.sin(i*7.2)**4+hot*z*z*67;
      const b=4+9*Math.sin(i)**2+s.radius*6;
      poly([x-b,y-2,x-b*.4,y-b*.64,x+b*.66,y-b*.42,x+b,y+1,x+b*.58,y+b*.6,x-b*.58,y+b*.31],layers[i%7+1],'#241b1d');
      poly([x-b,y-2,x-b*.4,y-b*.64,x+b*.66,y-b*.42,x+b*.41,y],'#f7cb864a')
    }
    for(let j=0;j<3;j++)line(0,466+j*21,800,466+j*21,'#38353a',5);
    rect(0,465-water*53,800,64,'#47859240');
    for(let j=0;j<56;j++){
      const x=(j*431+travel*16)%810;
      line(x,465-water*53+Math.sin(j)*6,x+21,465-water*53+Math.sin(j)*6,'#93c3bc66')
    }
    for(let i=0;i<2;i++){
      const x=44+i*712;
      rect(x-9,76,18,412,'#212631');rect(x-6,92,4,370,'#ad7347');rect(x+2,92,4,370,'#785135');
      for(let j=0;j<17;j++)rect(x-9,89+j*23,18,5,'#323336')
    }
    g.restore()
  }

  register({id:'29',root:44,name:'Underburden',color:'#eda969',create,draw,
    description:'A fault slips through a field of loose slate. Three listening shafts carry the collapses into a buried iron truss.',
    cue:'Start a Cave-in near one wall. Hold Shear and draw down to bring the hanging wall loose.',
    actions:['Chip','Cave-in','Shear','Brace','Pack'],axes:['Load','Slip','Face','Mass'],
    path:[[0,.05,.9,.12,.08],[.18,.09,.91,.52,.12],[.41,.36,.87,.73,.35],[.48,.92,.74,.87,.8],[.66,.78,.07,.54,.22],[.81,.57,.24,.63,.13],[1,.26,.95,.34,.07]],
    controls:[{name:'Shaft',value:.43,hint:'Extend three tunnels from a short slap to separate impacts in the distance.'},
      {name:'Struts',value:.52,hint:'Bring the iron shoring into contact with the shifting rock.'},
      {name:'Seepage',value:.36,hint:'Water in the tunnels absorbs the sharp edge of the return.'},
      {name:'Roof load',value:.63,hint:'Return pressure from the far wall to the adjoining passages.'}],
    scenes:[{name:'In the stope',c:[.03,.02,.08,.34]},{name:'Buried gantry',c:[.31,.98,.19,.86]},{name:'Deep aquifer',c:[.91,.15,.9,.89]}]})
})();

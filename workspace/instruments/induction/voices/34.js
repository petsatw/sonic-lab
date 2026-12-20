// Nave. Five self-hearing loudspeakers; microphones travel on a brass rail.
(()=>{
  const tau=2*Math.PI,min=Math.min,max=Math.max,unit=x=>max(0,min(1,x));
  const vec=n=>new Float64Array(n),root=132;
  function create(sr,seed){
    let rng=seed|1;
    function rand(){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return rng/2147483648}
    const len=Math.ceil(sr*.022),stone=Array.from({length:5},()=>vec(len));
    const lp=vec(5),hp=vec(5),d=vec(5),dd=vec(5),feedback=vec(5),gain=vec(5),pan=vec(5),impact=vec(5);
    const ratios=[1,4/3,1.5,2,2.5];
    let w=0,pressure=0,x=.37,z=.64,speed=.5,brake=0,wet=0,started=false;
    let residualL=0,residualR=0,chirp=0,freq=0,rest=0,call=0,phase=0,flutter=0,motion=0,dryL=0,dryR=0;
    const slot=Math.ceil(.24*sr),claps=vec(slot),reflections=vec(slot);
    let onset=0,shout=0,fan=0,band=0,bright=0,shell=0,delta=0,tail=0;
    function hit(v,a,r,m,s){
      const u=unit(.5+a/tau),amp=v*(1-.88*s.damp);
      for(let j=0;j<5;j++)impact[j]=.21+.86*Math.exp(-15*(u-j/4)**2)+.26*Math.sin(j*5+4*r)**2;
      if(m){
        chirp=Math.min(1.3,chirp+amp);rest=root*s.pitch*(1+.5*Math.round(3*u));
        freq=rest*(.971-.055*r);phase=.1;call=0;
      }else{
        // Palm, fingers and heel contact over a few tens of milliseconds.
        for(let j=0;j<7;j++){
          const offset=j===0?0:Math.round(sr*(.004+.0047*j+.002*rand()));
          const f=j===0?1:(.71+.24*rand())*(1-j*.059);
          claps[(onset+offset)%slot]+=amp*f*(.7+.55*r);
        }
      }
    }
    const rumble=1-Math.exp(-tau*18/sr),decay=h=>Math.exp(-h/sr),clk=decay(420),fall=decay(16),high=1-decay(tau*12);
    const smooth=1-decay(6400);
    // Four stone paths scatter at a lossless junction. Two half-overlapping
    // read heads on each path lengthen the wavefronts reaching the undercroft.
    const span=Math.ceil(.75*sr),vault=Array.from({length:4},()=>new Float32Array(span));
    const scale=[.347,.516,.729,1],del=vec(4),shift=vec(4),phaseHead=[.14,.67,.41,.2],tone=vec(4),send=vec(4),dc=vec(4),shut=vec(4),opts=vec(4);
    let cursor=0;
    function read(buffer,delay){
      let p=cursor-delay;if(p<0)p+=span;
      const m=p|0;return buffer[m]+(p-m)*(buffer[m+1===span?0:m+1]-buffer[m]);
    }
    function process(L,R,n,s){
      const dt=n/sr,k=started?1-Math.exp(-dt*37):1;
      const u=unit(.5+s.angle/tau);
      x+=k*(u-x);z+=k*(s.radius-z);speed+=k*(s.rate-speed);
      brake+=k*(s.damp-brake);wet+=k*(s.wet-wet);
      pressure+=(1-Math.exp(-dt*19))*(s.rub*(1-s.damp)-pressure);
      motion+=dt*(.14+speed*1.43);
      flutter+=dt*1.2*(rand()-flutter);
      const unload=brake*(s.cloth?.26:.94),pole=1-Math.exp(-tau*(820+4500*(1-z)**2+550*speed)/sr);
      const wander=.006+.11*speed;
      for(let j=0;j<5;j++){
        const q=x-j*.25+wander*Math.sin(motion*(1+.074*j)+j*3.11);
        const focus=Math.exp(-q*q*(9+60*z));
        const pitch=ratios[j]*s.pitch*(1+.0036*Math.sin(.33*motion+j*4.2)+.008*flutter);
        const target=sr/(root*pitch)*(1+12/(tau*root*pitch))-(1-pole)/pole;
        if(!started)d[j]=target;
        dd[j]=(target-d[j])/n;
        const coupling=focus*(.86+.14*Math.sin(.83*motion+j))+.19*Math.sin(1.3*motion+j*.87)**4;
        feedback[j]=(.993-.001*j+Math.sqrt(pressure)*(.019+.129*coupling))*(1-unload);
        gain[j]=(.24+coupling)*(.5+.7*speed);
        pan[j]=.54*(j*.5-1)+.14*Math.sin(motion+j);
      }
      const kRoom=started?1-Math.exp(-dt*5):1;
      for(let j=0;j<4;j++)opts[j]+=kRoom*(s.c[j]-opts[j]);
      const bays=opts[0],crown=opts[1],louvres=opts[2],polish=opts[3];
      const tails=(.34+.64*polish)*(1-unload);
      const shine=1-Math.exp(-tau*(1100+4400*louvres)/sr),window=.106*sr;
      for(let j=0;j<4;j++){
        const target=sr*(.013+scale[j]*(.038+.476*bays*bays));
        if(!started)del[j]=target;
        shift[j]=(target-del[j])/n;
        shut[j]=1-louvres*(.53+.47*Math.sin(motion*(2+4*louvres)+j*2.1));
      }
      const slapPole=1-decay(tau*(3200+1800*x)),throat=1-decay(tau*(610+370*z));
      const color=tau*(810+980*x)/sr,roomTail=decay(17+brake*90),rel=decay(2.96+brake*(s.cloth?7:85));
      started=true;

      for(let i=0;i<n;i++){
        const noise=rand();
        phase+=freq/sr;if(phase>1)phase--;
        const testTone=Math.sin(tau*phase)+.33*Math.sin(2*tau*phase)+.16*Math.sin(3*tau*phase);
        shout+=claps[onset];tail+=.22*claps[onset];claps[onset]=0;
        bright+=slapPole*(noise-bright);fan+=throat*(bright-fan);
        const rasp=bright-fan;
        delta+=color*(rasp-shell-.45*delta);shell+=color*delta;
        const clap=1.02*shout*(rasp+.72*shell)+.62*tail*rasp;
        const page=chirp*(1-Math.exp(-23*call))*(.83+.17*Math.sin(13*call));
        band+=.091*(shell-band);
        const surge=page*(.21*testTone+.71*band+.26*rasp)+chirp*.071*rasp;
        const direct=clap+surge;
        const back=reflections[onset]*(1-unload);
        reflections[onset]=0;
        const ret=direct+.34*back;
        reflections[(onset+Math.floor(.032*sr))%slot]+=.57*ret;
        reflections[(onset+Math.floor(.071*sr))%slot]-=.41*ret;
        reflections[(onset+Math.floor(.107*sr))%slot]+=.31*ret;
        reflections[(onset+Math.floor(.173*sr))%slot]+=.18*ret;
        if(++onset===slot)onset=0;
        const ping=.44*clap+.32*surge+.18*back;
        shout*=clk;tail*=roomTail;chirp*=rel;freq=rest+(freq-rest)*fall;call+=1/sr;
        const air=pressure*(.046*noise+.007*rand())*(.59+.63*speed);
        let l=0,r=0;
        for(let j=0;j<5;j++){
          d[j]+=dd[j];const p=w-d[j]+len,idx=p|0;
          const cell=stone[j],sample=cell[idx%len]+(p-idx)*(cell[(idx+1)%len]-cell[idx%len]);
          lp[j]+=pole*(sample-lp[j]);hp[j]+=high*(lp[j]-hp[j]);
          const e=lp[j]-hp[j],drive=e*feedback[j]+impact[j]*ping+gain[j]*air;
          const y=drive/Math.sqrt(1+drive*drive*2.7);
          cell[w]=y;
          l+=y*(1-pan[j]);r+=y*(1+pan[j]);
        }
        if(++w===len)w=0;
        dryL+=smooth*(l-dryL);dryR+=smooth*(r-dryR);
        const micL=dryL+1.64*direct+.83*back,micR=dryR+1.39*direct+.94*back;
        let al=0,ar=0;
        for(let j=0;j<4;j++){
          const path=vault[j],f=phaseHead[j],g=f<.5?f+.5:f-.5;
          const hann=.5-.5*Math.cos(tau*f);
          const down=hann*read(path,del[j]+window*f)+(1-hann)*read(path,del[j]+window*g);
          const y=read(path,del[j])*(1-crown)+crown*down;
          del[j]+=shift[j];phaseHead[j]+= .5/window;if(phaseHead[j]>=1)phaseHead[j]--;
          tone[j]+=shine*(y-tone[j]);dc[j]+=high*(tone[j]-dc[j]);
          const e=tone[j]-dc[j];
          send[j]=e*tails;
          al+=e*shut[j]*(j%2?.14:.88);ar+=e*shut[j]*(j%2?.88:.14);
        }
        const half=.5*(send[0]+send[1]+send[2]+send[3]);
        for(let j=0;j<4;j++){
          const y=half-send[j]+(j%2?micR:micL)*(j<2?.65:-.47);
          vault[j][cursor]=y/Math.sqrt(1+.53*y*y);
        }
        if(++cursor===span)cursor=0;
        const level=.40-wet*(.12+.16*crown);
        const a=micL*level+wet*(.29+.28*crown)*al,b=micR*level+wet*(.29+.28*crown)*ar;
        residualL+=rumble*(a-residualL);residualR+=rumble*(b-residualR);
        L[i]=(a-residualL)/Math.sqrt(1+1.14*(a-residualL)**2);
        R[i]=(b-residualR)/Math.sqrt(1+1.14*(b-residualR)**2);
      }
    }
    return {hit,process};
  }
  function draw(g,s,t,e){
    g.save();
    const [bays,crown,slats,vault]=s.c,rail=400+600*s.angle/tau,h=212+176*s.radius;
    function line(x,y,X,Y,col,w=1){g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()}
    function disk(x,y,r,f,c,w=1){g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=f;g.fill();if(c){g.strokeStyle=c;g.lineWidth=w;g.stroke()}}
    function ramp(x,X,...cs){const gr=g.createLinearGradient(x,0,X,0);cs.forEach((c,i)=>gr.addColorStop(i/(cs.length-1),c));return gr}
    function arch(x,y,r,b,f,c,w){
      g.beginPath();g.moveTo(x-r,b);g.arc(x,y,r,Math.PI,tau);g.lineTo(x+r,b);
      if(f){g.fillStyle=f;g.fill()}g.strokeStyle=c;g.lineWidth=w;g.stroke();
    }
    const light=g.createRadialGradient(400,242,5,400,250,370);
    light.addColorStop(0,'#657774');light.addColorStop(.66,'#263942');light.addColorStop(1,'#10151b');
    g.fillStyle=light;g.fillRect(0,0,800,600);
    for(let j=-7;j<=7;j++)line(400,295,400+95*j,584,'#bbd4c823');
    for(let j=0;j<12;j++)line(25,342+j*j*1.85,775,342+j*j*1.85,'#bbd4c820');
    for(let j=4;j>=0;j--){
      const f=1/(1+j*(.18+.25*bays)),r=344*f,y=289-45*f,b=290+218*f;
      arch(400,y,r*.61,b,null,'#17222a',11*f);
      arch(400,y,r*.61,b,null,'#c7b6978c',1.6*f);
      for(const sign of [-1,1]){
        const u=400+sign*r;
        arch(400+sign*r*.80,y,r*.185,b,'#0a18239c','#64736e',3*f);
        const marble=ramp(u-20*f,u+20*f,'#142025','#546264','#a7a188','#444f4d','#16262b');
        g.fillStyle=marble;g.fillRect(u-18*f,y,36*f,b-y);
        for(let k=-2;k<3;k++)line(u+k*6*f,y,u+k*6*f,b,'#0c222ba3',1.6*f);
        for(let k=0;k<3;k++)for(const yy of [y-k*6*f,b+k*6*f])g.fillRect(u-(20+3*k)*f,yy,(40+6*k)*f,5*f);
      }
    }
    // Gilded acoustic shutters at the crown of the arch.
    const cy=127;
    disk(400,cy,64,'#1c2d36','#e0bb7d',2);
    disk(400,cy,56,'#80694f','#9e7857',1);
    for(let j=0;j<20;j++){
      const a=t*.035+tau*j/20+slats*.3*Math.sin(t*.36),u=a+.14+.18*crown;
      line(400+20*Math.cos(a),cy+20*Math.sin(a),400+55*Math.cos(u),cy+55*Math.sin(u),'#273c40',10);
      line(400+20*Math.cos(a),cy+20*Math.sin(a),400+55*Math.cos(u),cy+55*Math.sin(u),'#f1c991',1.3);
    }
    disk(400,cy,21,'#1c262a','#e0bb7d',2);
    disk(400,cy,7+5*vault+e*4,'#ffdc9d');
    const brass=ramp(57,748,'#654430','#e4ae6c','#fff2be','#a96735','#f9dc93');
    for(const yy of [209,391]){
      line(57,yy,743,yy,'#0c1117',10);line(57,yy,743,yy,brass,5);
      for(let k=0;k<=60;k++)line(100+k*10,yy,100+k*10,yy+(yy<300?-1:1)*(k%5?5:11),brass);
    }
    for(let j=0;j<5;j++){
      const x=100+j*150,r=52-3*j,near=Math.exp(-((x-rail)**2)/22300),f=near*(s.rub+e);
      const cone=g.createRadialGradient(x,300,3,x,300,r);
      cone.addColorStop(0,'#070e17');cone.addColorStop(.62,'#412e22');cone.addColorStop(.92,'#c58945');cone.addColorStop(1,'#482f23');
      for(const sign of [-1,1])line(x,300+sign*r,x,300+sign*90,'#be945e',6);
      disk(x,300,r+6,'#111b21','#957555',2);disk(x,300,r,cone,'#ffd38e',2);
      for(let k=0;k<7;k++)disk(x,300,r*(.29+.08*k),'#0000','#ffe19942');
      disk(x,300,r*(.21+.035*f*Math.sin(t*22)),'#18232a','#dcaa61',2);
      disk(x,300,4+f*2,'#f4ca85');
      for(let k=0;k<4;k++){
        const q=(k/4+t*(.2+.41*s.rate))%1;
        g.globalAlpha=unit(e*(1-q)*(.22+near*2));
        disk(x,300,r+7+q*59,'#0000','#f9da9b',2);
      }
      g.globalAlpha=1;
      line(x,428,x,473,'#131c22',16);
      for(let k=0;k<8;k++)line(x-6,469-k*5,x+6,469-k*5,k<e*(near*8+2)?'#ffda8c':'#364341',3);
    }
    g.lineCap='round';
    for(const x of [rail-18,rail+18]){
      line(x,206,x,394,'#1b1616',6);line(x,206,x,394,'#eac080',2);
      for(const y of [209,391])disk(x,y,8,'#2d3331','#d6a568',3);
    }
    line(rail,h-19,rail,h+19,'#ad794e',30);line(rail,h-19,rail,h+19,'#23343c',25);
    for(let k=-5;k<=5;k++)line(rail-9,h+k*4,rail+9,h+k*4,'#e1bf89',1.5);
    g.restore();
  }
  register({id:'34',name:'Nave',root,color:'#f1c991',create,draw,
    description:'Five loudspeakers hear their own return through moving microphones on a rail beneath a shuttered stone nave.',
    cue:'Hold Relay, sweep the rail slowly and lower the microphones to isolate a whistle.',
    actions:['Clap','Page','Relay','Cut','Curtain'],axes:['Gain','Traverse','Rail','Focus'],
    controls:[{name:'Bays',value:.42,hint:'Move the far stone walls farther apart.'},{name:'Crown',value:.64,hint:'Fold the ceiling return down an octave.'},{name:'Louvres',value:.31,hint:'Fan the rotating shutters across the returns.'},{name:'Vault',value:.64,hint:'Polish the stone to recirculate sound longer.'}],
    scenes:[{name:'Whisper door',c:[.04,.08,.06,.3]},{name:'Crypt choir',c:[.46,1,.24,.94]},{name:'Signal tower',c:[.96,.2,.99,.74]}],
    path:[[0,.08,.6,.7,.15],[.18,.24,.92,.88,.26],[.37,.4,.65,.56,.54],[.63,.82,.12,.78,.76],[.81,.95,.58,.95,.47],[1,.38,.83,.44,.2]]});
})();

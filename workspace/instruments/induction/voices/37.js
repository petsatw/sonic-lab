(()=>{
  const tau=2*Math.PI,root=110,notes=[1,1.5,2,2.25,2.5,3,4,4.5,5,6,8];
  function create(sr,seed){
    let rng=seed|1;
    function rand(){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return rng/2147483648}
    const keys=notes.length,K=6,N=K*keys,A=n=>new Float64Array(n);
    const u=A(N),w=A(N),omega=A(N),decay=A(N),cs=A(N),sn=A(N),g=A(N);
    const amp=[1,.42,.26,.11,.095,.21],rel=[1.27,2.75,4,9,23,2],partials=[1,2.004,3.018,4.48,6.18,1.006];
    for(let j=0;j<N;j++){
      const i=j%K,f=root*notes[j/K|0];
      omega[j]=tau*f*partials[i]/sr;
      decay[j]=(1+f/720)*rel[i]/sr;
      g[j]=amp[i]*(.94+.07*rand());
    }
    let thunk=0,knock=0,chest=0,torsion=0,clock=0,active=0,last=-1,dust=0,brake=0,idx=-1,wheel=0,hum=0,slip=0,scuff=0,mag=0,dc=0;
    const c=A(4);let wet=0,init=false;
    // A narrow coil magnetizes one tongue. A dragged pole triggers a rake.
    let pending=0,next=0,dir=1,amount=0,height=0;
    function key(i,v,r,wide){
      if(i<0||i>=keys)return;
      const load=.35+.83*r;
      for(let k=0;k<K;k++){
        const j=i*K+k;
        const q=(k===5?.9:k?load*(wide?1.34:1)*(.22+v):1);
        u[j]+=v*g[j]*q*(.36+.05*rand())*(k===3?-1:1);
      }
      dust+=v*(.07+.24*r);thunk+=v*(.25+.37*r);hum+=v*.23;
    }
    function hit(v,a,r,m,s){
      idx=Math.round((.5+a/tau)*(keys-1));dir=idx>5?-1:1;
      if(m){pending=4;amount=.74*v;height=r;next=0}
      else key(idx,v,r,false);
    }
    // The heads lie on the same strip. Two tapered sweeps share the shuttle
    // so neither has to jump back to its start at full level.
    const size=Math.ceil(sr*3),tape=new Float32Array(size),window=sr*.34;
    const erased=new Float64Array(size);let erase=0;
    let pos=0,phase=0,gap=0,soft=0,flux=0,scar=0,memory=0;
    function read(d){
      let z=pos-d;if(z<0)z+=size;
      const j=z|0;
      const sample=tape[j]+(z-j)*(tape[j+1===size?0:j+1]-tape[j]);
      return erase===erased[j]?sample:sample*Math.exp(erased[j]-erase);
    }
    function process(L,R,n,s){
      const dt=n/sr,b=init?1-Math.exp(-15*dt):1;init=true;
      for(let j=0;j<4;j++)c[j]+=b*(s.c[j]-c[j]);
      wet+=b*(s.wet-wet);
      const x=.5+s.angle/tau,r=s.radius,F=s.rub,rate=s.rate,k=Math.round(x*(keys-1));
      const mute=s.damp*(s.cloth?5:72);
      brake+=b*(mute-brake);
      if(s.damp>.75&&!s.cloth)pending=0;
      if(F&&s.damp<.75){
        if(last===-1||clock<=0||last!==k&&active>.056){
          const h=last===k&&rand()>.28?Math.round(rand()*(1+2*r)):0;
          key(Math.min(keys-1,Math.max(0,k+h)),F*(.74+.15*rand()),r,false);
          clock=(.88+.17*rand())/(.38+5*rate*rate);last=k;active=0;
        }
        clock-=dt;active+=dt;
      }else last=-1;
      slip+=dt*(rand()-slip)*3;
      wheel=(wheel+dt*(.17+rate*.48))%1;
      const drift=s.pitch*(1+.003*Math.sin(tau*wheel)+.009*slip);
      for(let j=0;j<N;j++){
        const a=omega[j]*drift,d=Math.exp(-decay[j]-brake/sr);
        cs[j]=Math.cos(a)*d;sn[j]=Math.sin(a)*d;
      }
      const oxide=c[3],shuttle=c[1];
      const target=sr*(.09+1.88*c[0]**1.3+.001*Math.sin(tau*wheel)+oxide*(.081*slip+.009*Math.sin(tau*wheel)));
      if(!gap)gap=target;
      const glide=(target-gap)*(1-Math.exp(-dt*5))/n;
      const shift=shuttle<.5?.5-shuttle*3:6*shuttle-4;
      const step=(1-shift)/window;
      const feedback=.18+.8*c[2],cut=1-Math.exp(-tau*(490+(1-oxide)**2*6250)/sr);
      const stop=Math.exp(-brake/sr);
      if(brake>.04)memory*=Math.exp(-dt*brake);
      else memory=Math.min(1,memory+dt*7);
      const tail=Math.exp(-270/sr),bleed=Math.exp(-(2.4+brake)/sr);
      for(let i=0;i<n;i++){
        if(pending&&--next<=0){
          key(idx,amount,height,true);
          idx+=dir;amount*=.89;pending--;next=sr*(.019+.105*(1-height))*(1+.14*rand());
        }
        let sum=0,side=0;
        for(let j=0;j<N;j++){
          const a=u[j],t=w[j];
          u[j]=a*cs[j]-t*sn[j];w[j]=a*sn[j]+t*cs[j];
          sum+=w[j];side+=w[j]*(j/N-.5);
        }
        mag=(mag+tau*55*drift/sr)%tau;
        scuff+=.29*(rand()-scuff);
        dust*=tail;hum*=bleed;
        const motor=hum*(.079*Math.sin(mag)+.039*Math.sin(2*mag+.1*Math.sin(7*mag))+.008*scuff);
        thunk*=1-119/sr;
        knock+=.31*(rand()*thunk-knock);
        chest+=(knock-chest)*.018-torsion*.029;
        torsion+=chest*.029;
        const source=sum+scuff*dust+motor+knock*.44+1.47*torsion;
        dc+=.003*(source-dc);
        const dry=.68*Math.tanh(1.42*(source-dc));
        let left=dry-.21*side,right=dry+.21*side;
        gap+=glide;
        const old=read(gap);
        phase+=step;phase-=Math.floor(phase);
        const p=phase,q=p<.5?p+.5:p-.5;
        const mix=.5-.5*Math.cos(tau*p);
        const shadow=mix*read(sr*.049+gap*.53+window*p)+
          (1-mix)*read(sr*.049+gap*.53+window*q);
        const blend=.16+.71*shuttle;
        const recall=(1-blend)*old+blend*shadow;
        soft+=cut*(recall-soft);
        flux+=.003*(soft-flux);
        const attrition=.9+.1*Math.sin(.013*pos+3*wheel);
        scar+=.004*((1-oxide*(1-attrition))-scar);
        const echo=(soft-flux)*scar*memory;
        const write=dry+feedback*echo;
        erase+=brake/sr;erased[pos]=erase;
        tape[pos]=stop*write/Math.sqrt(1+write*write*(.45+oxide));
        if(++pos===size)pos=0;
        const veil=wet*(.44+.29*c[2]);
        left=left*(1-veil*.67)+veil*(echo+memory*(.54*old-.18*shadow));
        right=right*(1-veil*.67)+veil*(echo+memory*(.54*shadow-.18*old));
        left/=Math.sqrt(1+left*left);
        right/=Math.sqrt(1+right*right);
        L[i]=left;R[i]=right;
      }
    }
    return {hit,process};
  }
   function draw(g,s,t,e){
    const [distance,shuttle,repeat,oxide]=s.c;
    const tool=400+300*s.angle/Math.PI,glow=Math.min(1,e*2+s.rub*.6);
    const line=(x,y,X,Y,c,w=1)=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()};
    const disk=(x,y,r,c,k,w=1)=>{g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=c;g.fill();if(k){g.lineWidth=w;g.strokeStyle=k;g.stroke()}};
    const bar=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
    const grain=(a,b,c,d,...stops)=>{const f=g.createLinearGradient(a,b,c,d);stops.forEach((v,i)=>f.addColorStop(i/(stops.length-1),v));return f};
    g.save();
    g.fillStyle='#10151b';g.fillRect(0,0,800,600);
    const nickel=grain(0,95,0,540,'#998979','#eadbb6','#5a5150','#312c2f','#b29d7b');
    bar(44,73,712,466,grain(48,0,740,0,'#4a271b','#a56c40','#633725','#995e38','#563222'));
    for(let j=0;j<19;j++)line(45+2*j,75,45+2*j,534,j%3?'#39201766':'#fed59533');
    bar(69,67,662,474,'#0b1016');bar(72,70,656,468,grain(74,75,643,541,'#645854','#352d2b','#19181b','#473f37'));
    for(let i=0;i<4;i++){
      const x=i&1?713:87,y=i&2?522:85;
      disk(x,y,6,nickel,'#241d20');line(x-3,y-2,x+3,y+2,'#19151a',2);
    }
    const tape=grain(0,257,0,306,'#592d22','#c78552','#723723','#341c1b');
    for(let j=0;j<2;j++){
      g.save();g.translate(j?565:235,158);
      const roll=88+(1-2*j)*19*Math.sin(1.1+distance*3+t*.03);
      disk(2,9,117,'#100e10aa');disk(0,0,117,nickel,'#dfbd9577',2);
      disk(0,0,111,'#1b1718');disk(0,0,roll,'#683a28','#bb885b',2);
      for(let i=44;i<roll;i+=4)disk(0,0,i,'#00000000','#e3c19c24');
      g.rotate(t*(.12+s.rate*.48)+j*.97);
      for(let i=0;i<6;i++){
        g.rotate(tau/6);
        g.beginPath();g.moveTo(-20,12);g.lineTo(-10,111);g.lineTo(14,111);g.lineTo(20,12);g.fillStyle=grain(-20,0,22,0,'#665644','#decaab','#a79678','#594d40');g.fill();
        line(2,49,3,91,'#45372c',4);
      }
      disk(0,0,41,nickel,'#f6e5cf');disk(0,0,34,'#211b19','#71594a',2);disk(0,0,22,'#8d5a34','#f6c184',2);
      for(let i=0;i<3;i++){g.rotate(tau/3);disk(0,13,5,'#191518')}
      disk(0,0,6,nickel);g.restore();
      const edge=j?687:113;
      line(edge,272,j?565+roll:235-roll,153,'#d39b63',5);
      disk(edge,267,17,nickel,'#1a1718',3);disk(edge,267,7,'#45281e');
    }
    bar(101,278,598,30,tape);
    for(let i=0;i<90;i++){
      const x=102+((i*73+42*t)%595);
      line(x,282,x+Math.sin(i*7)*2,305,'#f2c48942',.5+oxide);
    }
    const h=132+distance*410,q=176+shuttle*465;
    for(const [x,y,v] of [[h,270,1],[q,269,-1]]){
      bar(x-20,y-34,40,42,'#151216');bar(x-17,y-32,34,38,nickel);bar(x-10,y-25,20,22,'#35231e');
      for(let k=0;k<5;k++)line(x-8,y-21+k*4,x+8,y-21+k*4,'#e77e41',2);
      line(x,y+6,x,y+35,v>0?'#ffd5a2':'#ed957b',2+repeat*3);
    }
    bar(94,310,612,179,'#151213');bar(94,313,612,7,nickel);
    for(let k=0;k<11;k++){
      const x=101+54.7*k,lit=Math.exp(-(((x+25-tool)/44)**2))*(.2+glow),bottom=468-k*5+lit*7;
      bar(x,322,49,156,grain(x,325,x,485,'#6b3f28','#251c1a','#0a0a0b'));
      bar(x+7,330,34,44,'#191719');
      for(let j=0;j<12;j++)bar(x+9,334+j*3,30,2,grain(x+9,0,x+39,0,'#67331f','#dc9a60','#74301e'));
      bar(x+15,318,19,bottom-317,grain(x+14,0,x+33,0,'#8e7355','#f1e0b6','#ab9273','#d7c8af','#605341'));
      disk(x+24,329,4,'#352929','#efe4c6');
      bar(x+10,bottom-16,29,18,'#c3a785');
      bar(x+10,bottom-16,29,4,'#f7e6bf');
      g.globalAlpha=Math.min(1,lit);bar(x+4,320,42,156,'#ffb55773');g.globalAlpha=1;
    }
    for(let i=0;i<54;i++)bar(114+i*10.6,503,6,10,i<3+glow*49?(i>42?'#fb8954':'#f7cb85'):'#1c1716');
    bar(tool-4,274,8,42+s.radius*45,'#e7e0c7');disk(tool,280,9,'#8a3e2b','#ffbf85',2);
    g.restore();
  }
  register({draw,id:'37',name:'Afterword',root,create,color:'#ebb079',
    actions:['Punch','Rake','Ratchet','Brake','Felt'],axes:['Pull','Capstan','Key','Bite'],
    description:'A row of magnetically struck piano tongues feeds two wandering heads on a tape loop.',
    cue:'Punch two distant keys, then stretch the loop while the old notes are still returning.',
    controls:[
      {name:'Head gap',value:.47,hint:'Move the playback head away from the record head and pull falling pitches out of the delay.'},
      {name:'Shuttle',value:.28,hint:'Slide the second head from a low murmur through reversed scraps to a double-speed shimmer.'},
      {name:'Overdub',value:.65,hint:'Retain several generations of the previous gesture under a fresh one.'},
      {name:'Oxide',value:.29,hint:'Worn tape darkens, sways and loses contact with the heads.'}
    ],
    scenes:[{name:'Music box',c:[.08,.97,.38,.13]},{name:'Found letters',c:[.64,.53,.93,.26]},{name:'Sunken keys',c:[.82,.015,.89,.94]}],
    path:[[0,.18,.4,.31,.13],[.18,.18,.48,.63,.43],[.31,.43,.67,.73,.49],[.46,.53,.52,.48,.11],[.69,.96,.93,.67,.81],[.84,.67,.81,.71,.55],[1,.24,.22,.55,.18]]
  });
})();

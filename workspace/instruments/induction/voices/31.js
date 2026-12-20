// North Harp · a moving electromagnetic sustainer on a seven-wire monochord
(()=>{
  const tau=2*Math.PI, tuning=[88,132,176,220,264,330,396], nH=9;
  const vec=n=>new Float64Array(n);
  function create(sr,seed){
    let rand=seed|1;
    function stars(){rand^=rand<<13;rand^=rand>>>17;rand^=rand<<5;return rand/2147483648}
    const N=tuning.length*nH,x=vec(N),y=vec(N),cs=vec(N),sn=vec(N),current=vec(N),amp=vec(N);
    const wait=vec(7),force=vec(7),touch=vec(7),grain=vec(7),tap=vec(7),slip=vec(7),crown=vec(7),axis=vec(7);
    let px=.37,py=.64,time=0,freq=0,bow=0,swift=0,click=0,fluff=0,noise=0,lo=0,high=0,plate=0,edge=0;
    const damping=Math.exp(-146/sr),soft=Math.exp(-47/sr),g=1-Math.exp(-tau*670/sr),k=1-Math.exp(-tau*5500/sr);
    // Three revolving coils read remanent flux on a steel ribbon. Their
    // two antipodal heads overlap, so a note can survive a change of speed.
    const ring=vec(Math.ceil(sr*.8)),rotor=[.04,.39,.21],eddy=vec(3);
    let pos=0,film=0,level=0,gate=1;
    const mix=vec(4);
    function read(d){
      let at=pos-d;if(at<0)at+=ring.length;
      const j=at|0;
      return ring[j]+(ring[j+1===ring.length?0:j+1]-ring[j])*(at-j);
    }
    function hit(v,a,d,m,s){
      const pos=(.5+a/tau)*6;
      for(let j=0;j<7;j++){
        const u=Math.abs(pos-j),i=m?(pos>3?6-j:j):u;
        const level=m?(.24+.72*Math.exp(-.43*u*u)):.94*Math.exp(-2.1*u*u);
        if(level<.008)continue;
        wait[j]=Math.max(1,Math.round(sr*(m?.003+i*(.016+.066*(1-d)):u*.001)));
        force[j]=v*level*(1-.92*s.damp)*(m?-.84:1);
        touch[j]=d;
      }
    }
    function process(L,R,n,s){
      const dt=n/sr,follow=1-Math.exp(-dt/.043);
      if(!freq){freq=s.pitch;mix.set(s.c);level=s.wet;px=.5+s.angle/tau;py=s.radius}
      const dx=.5+s.angle/tau-px;
      px+=follow*dx;py+=follow*(s.radius-py);
      freq+=follow*(s.pitch-freq);
      swift+=follow*(Math.min(1,Math.abs(dx)*13)-swift);
      time+=dt;
      bow+=(1-Math.exp(-dt/.034))*(s.rub*(1-s.damp)-bow);
      for(let j=0;j<4;j++)mix[j]+=follow*(s.c[j]-mix[j]);
      const [gear,spacing,memory,patina]=mix;
      const span=.128*sr;
      const erase=Math.exp(-s.damp*(s.cloth?5:52)/sr);
      const cutoff=1-Math.exp(-tau*(240+7000*patina*patina)/sr);
      const settle=Math.exp(-(1.3+s.damp*(s.cloth?8:71))/sr);
      for(let j=0;j<7;j++){
        const u=6*px-j;
        const strength=Math.exp(-u*u*(2.85-1.6*s.rate));
        const breath=1+.065*Math.sin(1.74*time+j)+.094*Math.sin(.41*time+j*1.37);
        grain[j]+=.04*(stars()-grain[j]);
        const target=bow*strength*breath;
        const center=1+4.4*(1-py)**1.8+.07*Math.sin(time*1.07+j);
        const bridge=.08+.327*py;
        const w2=tau*tuning[j]*freq*(1.0036+.0017*Math.sin(j*2.4))/sr;
        crown[j]=Math.cos(w2)*settle;axis[j]=Math.sin(w2)*settle;
        for(let h=1;h<=nH;h++){
          const i=j*nH+h-1;
          const bend=1+.000105*h*h;
          const w=tau*tuning[j]*freq*h*bend/sr;
          const loss=Math.exp(-(.8+.141*h+.033*h*h+s.damp*(s.cloth?5+h:57))/sr);
          cs[i]=Math.cos(w)*loss;sn[i]=Math.sin(w)*loss;
          const mode=Math.exp(-((h-center)**2)*1.85);
          const energy=.108*mode+.091*Math.abs(Math.sin(Math.PI*bridge*h))/h+.015*s.rate;
          const level=target*energy*(1+.18*grain[j])*(.7+.55*s.rate);
          // Feed energy in phase with the selected mode. Limit the supply as
          // the vibrating wire approaches the pole faces.
          const size=Math.sqrt(x[i]*x[i]+y[i]*y[i]);
          const add=Math.max(0,level-size)*(7+9*s.rate+5*swift)/sr;
          amp[i]=Math.min(.003,add/(size+.00092));
          current[i]=add*.32;
        }
      }
      for(let t=0;t<n;t++){
        const f=stars();noise+=k*(f-noise);lo+=g*(noise-lo);
        let a=0,b=0;
        for(let j=0;j<7;j++){
          if(wait[j]>0&&--wait[j]===0){
            const d=touch[j],v=force[j],p=.064+.335*d;
            const pluck=v>0;
            for(let h=1;h<=nH;h++){
              const i=j*nH+h-1;
              const mag=.316*Math.sin(h*Math.PI*p)*v*Math.exp(-.024*h*h*(.23+d))/(.6+.47*h);
              x[i]+=pluck?.21*mag:mag*(.38+.07*h);
              y[i]+=pluck?mag:mag*.68*(h%2?-1:1);
            }
            tap[j]+=.047*v;
            click+=.221*Math.abs(v);fluff+=.18*v;
          }
          let wire=0;
          for(let i=j*nH;i<j*nH+nH;i++){
            const a0=x[i],b0=y[i],c=cs[i]+amp[i];
            x[i]=a0*c-b0*sn[i]+current[i];y[i]=b0*c+a0*sn[i];
            wire+=x[i];
          }
          const before=tap[j];
          tap[j]=before*crown[j]-slip[j]*axis[j]+.000007*x[j*nH];
          slip[j]=slip[j]*crown[j]+before*axis[j];
          wire+=tap[j];
          const pan=(j-3)*.13;
          a+=wire*(1-pan);b+=wire*(1+pan);
        }
        const hair=(noise-lo)*(click+.005*bow*(.36+swift))+fluff*lo;
        click*=damping;fluff*=soft;
        // Recoil of the common soundboard under a hard pull.
        const mid=.5*(a+b)+hair;
        edge=(edge+(mid-plate)*(tau*231/sr))*(1-420/sr);
        plate+=edge*(tau*231/sr);
        high+=k*(mid-high);
        const knock=.118*plate+.42*(mid-high);
        const left=.89*a+hair+knock,right=.89*b+hair+knock;
        let west=0,east=0;
        for(let j=0;j<3;j++){
          const ratio=j===0?.5+1.5*gear:j===1?1.5-gear:.75+.75*gear;
          let p=rotor[j]+(1-ratio)/span;if(p>=1)p--;if(p<0)p++;
          rotor[j]=p;
          const base=sr*(.009+(.09+.171*j)*spacing**2+.017*j);
          const u=read(base+span*p),w=read(base+span*(p<.5?p+.5:p-.5));
          const weight=1-Math.abs(2*p-1);
          eddy[j]+=cutoff*(w+(u-w)*weight*weight*(3-2*weight)-eddy[j]);
          if(s.damp)eddy[j]*=erase;
          const a=j===0?.94:j===1?.16:.56;
          west+=a*eddy[j];east+=(1-a)*eddy[j];
        }
        film+=.007*((east+west)/3-film);
        const cont=gate+=.005*(1-s.damp*(s.cloth?.46:1)-gate);
        ring[pos]=cont*.76*Math.tanh(1.56*mid+(1.12*memory+.08)*((east+west)/3-.91*film));
        if(++pos===ring.length)pos=0;
        level+=.003*(s.wet-level);
        const dry=1-.51*level,echo=level*cont*(.56+.33*patina);
        L[t]=.79*Math.tanh((dry*left+echo*west)*1.2);
        R[t]=.79*Math.tanh((dry*right+echo*east)*1.2);
      }
    }
    return {hit,process};
  }
  function draw(g,s,t,e){
    g.save();
    const [gear,reach,hold,light]=s.c;
    const PI=Math.PI;
    function line(x,y,u,v,c,w=1){
      g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=c;g.lineWidth=w;g.stroke();
    }
    function box(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
    function disc(x,y,r,c){
      g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=c;g.fill();
    }
    function metal(y,h,a,b,c){
      const f=g.createLinearGradient(0,y,0,y+h);
      f.addColorStop(0,a);f.addColorStop(.27,b);f.addColorStop(1,c);return f;
    }
    function pin(x,y,r=6){
      disc(x,y,r+2,'#11181a');disc(x,y,r,metal(y-r,2*r,'#695438','#e9d59d','#5a3d1e'));
      line(x-r*.57,y+r*.38,x+r*.57,y-r*.38,'#483428',1.6);
    }
    // A closed steel ribbon threads the three pickup crowns.
    const ribbon=metal(42,505,'#99845f','#454949','#927758');
    g.save();g.translate(400,300);g.scale(.83,1);g.translate(-400,-300);
    g.beginPath();g.arc(170,300,209,PI*.5,PI*1.5);g.arc(630,300,209,-PI*.5,PI*.5);g.closePath();
    g.lineWidth=13;g.strokeStyle='#090d0c';g.stroke();g.strokeStyle=ribbon;g.lineWidth=7;g.stroke();
    g.restore();
    for(let j=0;j<3;j++){
      const X=400+(j-1)*(166+62*reach),Y=j===1?470:127;
      g.save();g.translate(X,Y);
      disc(0,0,74,'#0b1015');
      disc(0,0,70,metal(-70,140,'#516262','#afc0af','#203132'));
      disc(0,0,64,'#23282b');
      for(let r=35;r<62;r+=3){
        g.beginPath();g.arc(0,0,r,0,tau);
        g.lineWidth=1.6;g.strokeStyle=r%2?'#986b43':'#be7d47';g.stroke();
      }
      g.rotate((j===1?-1:1)*t*(.08+.23*gear+.026*j));
      for(let i=0;i<6;i++){
        g.rotate(PI/3);
        box(-4,16,8,48,metal(16,48,'#514531','#e9ca94','#655035'));
        disc(0,55,3+2*hold,'rgba(127,255,226,'+(.18+s.wet*(.23+e*.56))+')');
      }
      disc(0,0,28,'#0f2b2c');pin(0,0,14);g.restore();
    }
    // Walnut key bed with bookmatched grain, bridges and seven oblique pairs.
    box(61,171,678,258,'#0c0f11');
    box(65,175,670,250,metal(175,250,'#a67544','#6b3923','#342221'));
    for(let j=0;j<74;j++){
      g.beginPath();g.moveTo(65,179+j*3.3);
      for(let i=0;i<=67;i++)g.lineTo(65+10*i,179+j*3.3+2*Math.sin(j*1.1+i*.3)+1.1*Math.sin(i*.82+j*.58));
      g.strokeStyle=j%2?'#a065394f':'#3c241e70';g.lineWidth=.9;g.stroke();
    }
    box(88,190,624,220,'#0a1719');box(92,194,616,212,metal(194,212,'#132023','#295054','#102628'));
    for(let j=0;j<7;j++){
      const X=119+93.67*j;
      for(let i=0;i<13;i++)line(X-35+i*6,201,X-35+i*6,399,'#12272985',3.2);
      for(const y of [188,412])pin(X,y,7);
      for(let k=-1;k<=1;k+=2){
        const x=X+4*k;
        g.beginPath();g.moveTo(X,188);g.lineTo(x,206);
        g.quadraticCurveTo(x+Math.sin(t*31+j)*e*6,300,x,394);g.lineTo(X,412);
        g.strokeStyle=k===1?'#f3dda8':'#c49463';g.lineWidth=2.1-.17*j;g.stroke();
      }
      for(const y of [204,396]){
        box(X-23,y-4,46,8,metal(y-4,8,'#74543b','#ebdbb1','#956037'));
        pin(X-17,y,2);pin(X+17,y,2);
      }
    }
    for(const y of [170,429]){
      box(73,y,654,2,'#f4cc90');box(75,y+3,650,1,'#715236');
    }
    // A brushed iron pole with fine copper windings and a radial pickup.
    const X=400+300*s.angle/PI,Y=200+200*s.radius;
    g.translate(X,Y);
    const halo=g.createRadialGradient(0,0,8,0,0,56+20*light);
    halo.addColorStop(0,'rgba(157,255,231,'+(.14+.6*s.rub)+')');halo.addColorStop(1,'#7dfad300');
    disc(0,0,82,halo);
    for(let i=1;i<=3;i++){
      g.beginPath();g.ellipse(0,0,22+i*(8+5*s.rate),29+i*6,0,0,tau);
      g.strokeStyle='rgba(168,255,228,'+(.12+.31*s.rub)+')';g.lineWidth=1;g.stroke();
    }
    for(const j of [-1,1]){
      const x=18*j;
      box(x-5,-25,10,50,metal(-25,50,'#7b7761','#decea5','#56564a'));
      for(let i=-14;i<=14;i+=3)box(x-8,i,16,2,metal(i,2,'#f2bd7c','#db8444','#4f230f'));
    }
    box(-23,-27,46,6,'#a3baa9');pin(0,-23,4);g.restore();
  }
  register({id:'31',name:'North Harp',color:'#e4c692',root:176,create,draw,
    actions:['Pull','Rake','Hover','Clamp','Felt'],axes:['Flux','Spread','Wire','Pole'],
    description:'A hovering magnet catches seven long piano wires while three revolving coils read their imprints on a steel ribbon.',
    cue:'Hover low over one pair, drift up for harmonics, then slide slowly across the wires.',
    controls:[
      {name:'Gearing',value:.29,hint:'Change the speed ratio of the three pickup crowns.'},
      {name:'Reach',value:.43,hint:'Lengthen the ribbon between the wires and the readers.'},
      {name:'Memory',value:.69,hint:'Keep earlier imprints on each new pass.'},
      {name:'Polish',value:.61,hint:'Bring out high detail in the imprints.'}],
    scenes:[{name:'Hearth',c:[0,.1,.46,.16]},{name:'Snowmelt',c:[1,.53,.92,.8]},{name:'Tilted canon',c:[.35,1,.76,.97]}],
    path:[[0,.05,.82,.14,.21],[.17,.17,.83,.67,.36],[.32,.17,.12,.74,.28],[.52,.5,.81,.8,.85],[.7,.67,.72,.46,.28],[.84,.83,.3,.68,.5],[1,.98,.95,.3,.23]]});
})();

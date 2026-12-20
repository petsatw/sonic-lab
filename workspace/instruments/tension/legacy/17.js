(() => {
  'use strict'
  const pi=Math.PI,tau=2*pi,root=176
  const config=[
    {name:'Ratchet',value:.56,hint:'Feed more of the tongue into the spring and wind a longer pattern.'},
    {name:'Governor',value:.44,hint:'Change the speed of the two interlocking peg wheels.'},
    {name:'Shuttle',value:.47,hint:'Slide from five low hammers to seven high ones.'},
    {name:'Mortise',value:.35,hint:'Slide the clamps to shorten the soundboards and spread their pitches.'}
  ]
  const scale=[.5,.75,1.25,1,.875, 1,1.5,1.125,1.875,1.25,1.75,1.333333]
  const ratios=[1,1.0097,2.078,2.19,3.89,4.58,6.27,6.45,8.99,11.56,15.22,19.08]
  const strengths=[1,.74,.49,.38,.42,.35,.34,.21,.2,.16,.14,.09]
  const loss=[.82,1.05,2.24,2.72,4.0,4.7,5.2,6.2,9,11,18,24]
  const cut=(i,c)=>scale[i]*2**((c-.35)*(.69+((i*3)%7)*.18))
  const speed=c=>.56+3.9*c*c
  function create(sr,seed) {
    let rng=seed|1
    function noise(){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return rng/2147483648}
    const N=36,vector=()=>new Float64Array(N)
    const x=vector(),y=vector(),cos=vector(),sin=vector(),dec=vector(),pan=vector()
    const b=vector(),g=vector(),scrape=vector(),imp=vector(),c=vector()
    let angle=0,r=0,damp=0,wet=0,pitch=0,bow=0,rate=0
    let crank=0,low=0,high=0,tank=0,spark=0,air=0,scuff=0
    let thump=0,snap=0,palm=0
    const bounce=new Float64Array(Math.ceil(sr*.018)),memory=bounce.length
    let head=0
    for(let i=0;i<N;i++)pan[i]=i<12?.29*Math.sin(i*4.71):.78*(2*((i-12)>>1)/11-1)
    function mode(i,a,depth) {
      const t=.5+a/tau,k=(i>>1)+1
      const grain=i%2?.65+.69*(1-depth):.66+.52*depth
      return grain*(i<2?.55+.45*Math.sin(pi*(.15+.73*t)):Math.sin((k+.18)*pi*t+.33*i+.2*depth))
    }
    function hit(v,a,depth,m,s){
      const level=v*(.61+.39*v)*(1-.94*s.damp)
      const u=.5+a/tau
      for(let i=0;i<12;i++){
        const velocity=mode(i,a,depth)
        const amplitude=.218*level*strengths[i]/Math.sqrt(1+13*(x[i]*x[i]+y[i]*y[i]))
        if(!m){
          // The bent tongue is released from displacement. Smooth onset with a short force pulse.
          imp[i]+=1.39*amplitude*velocity/(1+.083*i)
        }else{
          const broad=.67*velocity+.33*mode(i,Math.max(-pi,a-.27),depth*.55)
          y[i]+=amplitude*broad*(.9+.105*i)
        }
      }
      if(m){
        const t=(head+Math.floor(sr*(.005+.009*depth)))%memory
        bounce[t]+=.113*level;thump+=.15*level;palm=level
      }else snap+=.031*level
      if(tank<.018){low=Math.floor(4.99*u);high=Math.floor(6.99*(1-u));}
      tank=Math.min(2.3,tank+level*(.54+.75*m)*(.18+1.54*s.c[0])*s.wet)
    }
    const palmK=Math.exp(-16/sr),damping=Math.exp(-1/(sr*.003)),pluck=Math.exp(-1/(sr*.00043))
    const time=1-Math.exp(-1/(sr*.016))
    function process(L,R,n,s){
      const first=pitch===0,h=first?1:1-Math.exp(-n/(sr*.014))
      angle+=h*(s.angle-angle);r+=h*(s.radius-r);rate+=h*(s.rate-rate)
      pitch+=h*(s.pitch-pitch);damp+=h*(s.damp-damp)
      for(let i=0;i<4;i++)c[i]+=h*(s.c[i]-c[i])
      if(first)wet=s.wet
      const pressure=(.35+.65*Math.sqrt(rate))*(1-damp)
      const drive=speed(c[1]), ratio=1.4+.012*(c[3]-.5)
      const clutch=.41+.28*(angle/pi)+.18*(r-.5)
      for(let i=0;i<N;i++){
        let freq,fall
        if(i<12){
          const p=mode(i,angle,r),k=i>>1
          const weight=k===0?1:k===1?.34+.35*(1-r):k===2?.25+.23*rate:.18+.34*r
          freq=root*ratios[i]*(1+.0022*wet*crank*crank/(k+1));fall=loss[i]
          b[i]=(.28+.72*Math.abs(p))*weight*(48+33*rate)/sr
          g[i]=.232*strengths[i]*weight*(.51+.46*Math.abs(p))
          scrape[i]=strengths[i]*p*.00046
        }else{
          const plank=(i-12)>>1
          freq=root*cut(plank,c[3])*(i%2?3.76+.15*Math.cos(2.2*plank):1)
          fall=(i%2?10:3.5)*(1+.42*c[3])+.15*plank
        }
        const phase=tau*Math.min(.46,freq*pitch/sr)
        cos[i]=Math.cos(phase);sin[i]=Math.sin(phase)
        dec[i]=Math.exp(-(fall+damp*(s.cloth?3.1+.008*freq:54))/sr)
      }
      for(let j=0;j<n;j++){
        bow+=time*(s.rub-bow);wet+=time*(s.wet-wet)
        const pressureNow=pressure*bow
        const hiss=noise()
        scuff+=.2*(hiss-scuff)
        air+=.28*(scuff-air)
        const tick=bounce[head];bounce[head]=0;if(++head===memory)head=0
        palm*=palmK;thump+=tick*.47
        let l=(snap*(hiss-scuff)+thump*scuff)+pressureNow*.012*(scuff-air),right=l
        thump*=damping;snap*=damping
        for(let i=0;i<12;i++){
          const old=x[i],v=y[i]+tick*strengths[i]*(i%2?-.63:.8)
          const target=g[i]*pressureNow,sq=old*old+v*v
          const stick=b[i]*pressureNow*(target*target-sq)/(target*target+sq+1e-8)
          const f=imp[i]*(1-pluck)
          imp[i]*=pluck
          const contactLoss=dec[i]*(1-palm*(16-.94*i)/sr)
          x[i]=(old*cos[i]+v*sin[i])*contactLoss+f
          y[i]=(v*cos[i]-old*sin[i])*contactLoss+v*stick+scrape[i]*pressureNow*scuff
          l+=x[i]*(1-pan[i]);right+=x[i]*(1+pan[i])
        }
        // The governor slows under load. Each carriage advances only on a tooth crossing.
        tank+=((.66+2.22*c[0])*pressureNow*wet-(.53+1.3*(1-c[0])+damp*16)*tank)/sr
        const loaded=tank/(.115+tank)
        crank+=(loaded-crank)*(25/sr)
        const inc=drive*crank/sr
        low+=inc*5;high+=inc*5*ratio
        for(let k=0;k<2;k++){
          const f=k?high:low, tooth=k?7:5
          if(f-Math.floor(f)<inc*5*(k?ratio:1)){
            const board=(Math.floor(f)%tooth)+(k?5:0)
            const force=loaded*(.22+.78*(k?c[2]:1-c[2]))*(.64+.36*Math.cos(board*4.8+clutch*tau))
            const index=12+2*board
            const strike=.236*force*(.26+.74*c[0])
            y[index]+=strike;y[index+1]+=strike*(.27+.31*r)
            spark+=strike*.23
            tank*=.95
            y[4]+=strike*.05*wet
          }
          if(f>=tooth){if(k)high-=tooth;else low-=tooth}
        }
        let cl=spark*(hiss-air),cr=cl;spark*=damping
        for(let i=12;i<N;i++){
          const old=x[i],v=y[i]
          x[i]=(old*cos[i]+v*sin[i])*dec[i];y[i]=(v*cos[i]-old*sin[i])*dec[i]
          cl+=x[i]*(1-pan[i]);cr+=x[i]*(1+pan[i])
        }
        const direct=.82-.19*wet*c[0]
        L[j]=.79*Math.tanh((l*direct+cl*wet)/.79)
        R[j]=.79*Math.tanh((right*direct+cr*wet)/.79)
      }
    }
    return {hit,process}
  }
  function draw(g,s,t,energy){
    g.save()
    const [wind,drive,split,grip]=s.c
    const move=energy*(1-s.damp),phase=t*tau*speed(drive)
    function fill(x,y,w,h,f){g.fillStyle=f;g.fillRect(x,y,w,h)}
    function disc(x,y,r,f){g.fillStyle=f;g.beginPath();g.arc(x,y,r,0,tau);g.fill()}
    function stripe(x,y,h,colors){
      const gr=g.createLinearGradient(x,y,x,y+h)
      colors.forEach((f,i)=>gr.addColorStop(i/(colors.length-1),f))
      return gr
    }
    function line(x,y,u,v,color,width){
      g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.lineWidth=width;g.strokeStyle=color;g.stroke()
    }
    function screw(x,y){
      disc(x,y,5,'#4a2616');disc(x,y,4,'#d2aa6d');line(x-2,y-2,x+2,y+2,'#644827',1.6)
    }
    function casework(inset,color){
      const w=373-inset,h=245-inset
      g.beginPath()
      for(let i=0;i<8;i++){
        const x=400+[w-92,w,w,w-92,92-w,-w,-w,92-w][i]
        const y=300+[-h,76-h,h-76,h,h,h-76,76-h,-h][i]
        if(!i)g.moveTo(x,y);else g.lineTo(x,y)
      }
      g.closePath();g.fillStyle=color;g.fill()
    }
    casework(0,'#55301b')
    casework(3,stripe(400,60,475,['#d7ad70','#74492e','#4a2a23','#935439','#623b26']))
    casework(15,'#35211a');casework(17,'#9c6b3f');casework(19,'#111417')
    // Curved drive belts and distinct hammer banks, five over seven.
    for(let k=0;k<2;k++){
      const n=k?7:5,dx=490/n,sign=k?1:-1,yy=300+sign*128
      line(130,yy,670,yy,'#715039',8)
      line(130,yy-2,670,yy-2,'#e0bd7f',2)
      line(130,yy+sign*58,670,yy+sign*58,'#66462f',5)
      const f=phase*(k?-1:1)+.32
      for(let i=0;i<n;i++){
        const idx=i+k*5,x=155+dx*(i+.5),length=61+56/(.45+cut(idx,grip))
        const h=Math.min(126,length),w=dx*.48
        const flash=energy*s.wet*wind*(k?split:1-split)*Math.max(0,Math.cos(i*tau/n-f))**6
        g.save();g.translate(x,yy+sign*6);g.rotate(.028*Math.sin(31*t+idx)*flash)
        fill(-w/2,-h/2,w,h,stripe(0,-h/2,h,['#663821','#ca7f3a','#a8542d','#42211b']))
        fill(-w/2+1,-h/2,3,h,'#f7c48799')
        for(let j=0;j<4;j++)fill(-w*.4+w*j*.24,-h*.43,1,h*.85,'#411d1b77')
        fill(-w/2,-h/2,w,h,'rgba(255,219,136,'+flash+')')
        const y=sign*(h*.36-21*grip)
        fill(-w*.67,y-4,w*1.34,9,'#483c33');fill(-w*.67,y-3,w*1.34,3,'#dbbc83')
        screw(0,y)
        line(0,-75*sign,0,-sign*(32-21*flash),'#ddd29d',3)
        disc(0,-sign*(32-21*flash),8,'#281f1c');disc(-1,-sign*(33-21*flash),6,'#ffdb9d')
        g.restore()
      }
      const wx=k?689:111,wy=yy
      g.save();g.translate(wx,wy);g.rotate(f*(.12+.88*energy))
      disc(0,0,58,'#251c17')
      for(let i=0;i<n*4;i++){g.rotate(tau/(n*4));fill(-4,47,8,12,'#af8548')}
      disc(0,0,51,'#f0ca77');disc(0,0,48,'#78492b');disc(0,0,41,'#171817')
      for(let i=0;i<n;i++){
        g.rotate(tau/n);fill(-4,3,8,40,'#9c6034')
        disc(0,44,6,'#fecf83');disc(0,44,3,'#67431d')
      }
      disc(0,0,15,'#ce8349');disc(0,0,12,'#4c2f25');screw(0,0);g.restore()
    }
    // Two flexible cedar tongues, sibling splinters, brass bearing and bone bridge.
    fill(66,248,668,110,'#080a0b')
    for(let k=0;k<2;k++){
      const y=300+(k?2:-48)+move*Math.sin(34*t+3*k)*4
      const wood=stripe(0,y,47,k?['#ffd28a','#bf6a34','#8d4526','#6c3119']:['#ffdaa4','#d58b4c','#bd673b','#8e4329'])
      g.fillStyle=wood;g.beginPath();g.moveTo(80,y);g.lineTo(677,y)
      g.lineTo(710,y+6);g.lineTo(662,y+14);g.lineTo(721,y+14);g.lineTo(695,y+27)
      g.lineTo(601,y+32);g.lineTo(710,y+35);g.lineTo(688,y+45);g.lineTo(80,y+45);g.closePath();g.fill()
      for(let j=0;j<13;j++){
        const h=y+3+3.1*j
        g.beginPath();g.moveTo(87,h)
        g.bezierCurveTo(290,h+7*Math.sin(j),389,h+4*Math.cos(j*7),674,h+Math.sin(j)*2)
        g.lineWidth=j%2?1.6:.8;g.strokeStyle=j%3?'#57241360':'#ffda8755';g.stroke()
      }
      for(let i=0;i<6;i++){
        const x=185+i*88+13*Math.sin(i)
        line(x,y+43,x+40,y+37-13*Math.sin(i), '#512623',1.3)
      }
    }
    for(const x of [84,121]){
      fill(x,241,17,118,stripe(x,241,118,['#724722','#efc076','#aa662f','#edc57c','#452d20']))
      screw(x+8,250);screw(x+8,350)
    }
    const contact=400+s.angle*300/pi
    if(s.rub>0){
      g.save();g.translate(contact,300);g.rotate(-.24)
      const delta=32*Math.sin(t*(3+8*s.rate))
      fill(-8,-124+delta,16,248,'#281714');fill(-7,-123+delta,6,246,'#eed9a7')
      fill(1,-123+delta,5,246,'#ac7245')
      disc(0,0,8+8*s.rub,'#ffefb445');g.restore()
    }
    g.restore()
  }
  register({
    id:'17',name:'Cedar Mill',color:'#f7bd75',root,pluck:'Pluck',
    description:'A split cedar tongue winds a pair of clockwork hammer banks that answer in interlocking groups of five and seven.',
    cue:'Slap once, then move Shuttle across the two banks while the spring unwinds.',
    controls:config,scenes:[
      {name:'Dry split',c:[.09,.15,.15,.24]},
      {name:'Staircase',c:[.8,.36,.74,.34]},
      {name:'Woodpecker',c:[.99,.89,.49,.85]}
    ],create,draw
  })
})();
